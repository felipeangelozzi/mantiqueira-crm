import { redirect } from "next/navigation";
import { MolduraAuth } from "@/components/auth/MolduraAuth";
import { BotaoSair } from "@/components/layout/BotaoSair";
import { Banner } from "@/components/ui";
import { clienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { passoDoLogin } from "@/lib/mfa";
import {
  nomeSugerido,
  tokenDoDispositivo,
  userAgentAtual,
} from "@/lib/dispositivoServidor";
import { registrarFalha } from "@/lib/registro";
import { FormularioConferir, FormularioRegistro } from "./Formularios";

export const metadata = { title: "Aprovar aparelho · CRM Mantiqueira" };

/** Nunca pré-renderizar nem pré-carregar: a tela tem efeito no servidor. */
export const dynamic = "force-dynamic";

export default async function PaginaDispositivo() {
  if (!supabaseConfigurado()) redirect("/entrar");

  const supabase = await clienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Esta rota passa pelo middleware sem checagem, então confere aqui.
  if (!user) redirect("/entrar");

  const passo = await passoDoLogin(supabase);
  if (passo === "autenticador") redirect("/seguranca/autenticador");
  if (passo === "codigo") redirect("/entrar/codigo");

  const token = await tokenDoDispositivo();

  // Sem cookie ainda: a ação de registro cria o token e o pedido.
  if (!token) {
    return (
      <MolduraAuth
        titulo="Registrar este aparelho"
        subtitulo="O CRM Mantiqueira só abre em aparelhos aprovados."
      >
        <div className="flex flex-col gap-4">
          <FormularioRegistro nomeSugerido={await nomeSugerido()} />
          <div className="border-t border-linha pt-4">
            <BotaoSair rotulo="Sair" />
          </div>
        </div>
      </MolduraAuth>
    );
  }

  // Com cookie: o RPC é idempotente e devolve o pedido que já existe.
  const { data, error } = await supabase.rpc("registrar_dispositivo", {
    p_token: token,
    p_nome: await nomeSugerido(),
    p_user_agent: (await userAgentAtual()).slice(0, 400),
  });

  if (error) {
    registrarFalha("registrar_dispositivo (página)", error);
    return (
      <MolduraAuth titulo="Registrar este aparelho">
        <div className="flex flex-col gap-4">
          <Banner
            tom="erro"
            titulo="Não foi possível carregar os dados. Tente de novo em instantes."
          />
          <BotaoSair rotulo="Sair" />
        </div>
      </MolduraAuth>
    );
  }

  const pedido = data?.[0];
  if (pedido?.aprovado) redirect("/hoje");

  return (
    <MolduraAuth
      titulo="Este aparelho ainda não foi aprovado"
      largura="larga"
      subtitulo="Falta um passo, e ele é feito uma vez só por aparelho."
    >
      <div className="flex flex-col gap-5">
        <p className="text-[13px] text-texto-2">
          Abra o CRM Mantiqueira num aparelho já aprovado e vá em Configurações,
          Dispositivos. Aprove o código abaixo. Se não tiver outro aparelho, peça ao
          administrador.
        </p>

        <div className="flex flex-col items-center gap-1 rounded-card border border-linha bg-fundo px-4 py-5">
          <span className="t-rotulo text-texto-suave">Código deste aparelho</span>
          <strong className="text-[40px] font-bold leading-tight tracking-[0.18em] tabular-nums text-texto">
            {pedido?.codigo ?? "······"}
          </strong>
        </div>

        <FormularioConferir />

        <div className="border-t border-linha pt-4">
          <BotaoSair rotulo="Sair" />
        </div>
      </div>
    </MolduraAuth>
  );
}
