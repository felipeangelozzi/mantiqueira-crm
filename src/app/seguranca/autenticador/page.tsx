import { redirect } from "next/navigation";
import { MolduraAuth } from "@/components/auth/MolduraAuth";
import { BotaoSair } from "@/components/layout/BotaoSair";
import { clienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { passoDoLogin } from "@/lib/mfa";
import { CadastroAutenticador } from "./CadastroAutenticador";

export const metadata = { title: "Configurar autenticador · CRM Mantiqueira" };

/** Nunca pré-renderizar nem pré-carregar: a tela tem efeito no servidor. */
export const dynamic = "force-dynamic";

/**
 * A página só confere quem pode entrar e monta a moldura. Criar o fator é
 * ação explícita do componente cliente: renderizar não cria nem apaga nada.
 */
export default async function PaginaAutenticador() {
  if (!supabaseConfigurado()) redirect("/entrar");

  const supabase = await clienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Esta rota passa pelo middleware sem checagem, então confere aqui.
  if (!user) redirect("/entrar");

  const passo = await passoDoLogin(supabase);
  if (passo === "pronto") redirect("/hoje");
  if (passo === "codigo") redirect("/entrar/codigo");

  return (
    <MolduraAuth
      titulo="Configurar o autenticador"
      subtitulo="O acesso ao CRM Mantiqueira pede um código que muda a cada 30 segundos."
      largura="larga"
    >
      <div className="flex flex-col gap-5">
        <CadastroAutenticador />
        <div className="flex flex-col gap-2 border-t border-linha pt-4">
          <p className="text-xs text-texto-suave">
            Perdeu o acesso ao autenticador? Fale com o administrador.
          </p>
          <BotaoSair rotulo="Sair" />
        </div>
      </div>
    </MolduraAuth>
  );
}
