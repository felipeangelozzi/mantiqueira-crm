import { redirect } from "next/navigation";
import { MolduraAuth } from "@/components/auth/MolduraAuth";
import { BotaoSair } from "@/components/layout/BotaoSair";
import { clienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import { Botoes } from "./Botoes";

export const metadata = { title: "Permitir acesso · CRM Mantiqueira" };

/** Nunca pré-renderizar: cada visita traz um pedido de autorização diferente. */
export const dynamic = "force-dynamic";

/**
 * A tela que autoriza o Claude a consultar o CRM Mantiqueira (ADM-52).
 *
 * Não está em LIBERADAS do middleware, de propósito: exige sessão, MFA,
 * membro e aparelho aprovado, como qualquer outra página. É isso que faz a
 * conexão valer como aparelho para os tokens do MCP, lá no banco.
 *
 * Quem chega deslogado volta para cá depois do login: o middleware guarda o
 * endereço inteiro, com o `authorization_id`, num cookie curto. Ver
 * `src/lib/retorno.ts`.
 */
export default async function PaginaConsentimento({
  searchParams,
}: {
  searchParams: Promise<{ authorization_id?: string | string[] }>;
}) {
  if (!supabaseConfigurado()) redirect("/entrar");

  const params = await searchParams;
  const bruto = params.authorization_id;
  const autorizacao = (Array.isArray(bruto) ? bruto[0] : bruto)?.trim() ?? "";

  if (!autorizacao) return <PedidoInvalido />;

  const supabase = await clienteServidor();
  const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(autorizacao);

  if (error || !data) {
    registrarFalha("oauth.getAuthorizationDetails", error);
    return <PedidoInvalido />;
  }

  // Consentimento já dado antes: o Supabase devolve só o destino, sem pedido
  // para aprovar. Nada a registrar aqui, só seguir.
  if (!("authorization_id" in data)) redirect(data.redirect_url);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <MolduraAuth titulo="Permitir acesso ao CRM Mantiqueira" largura="larga">
      <div className="flex flex-col gap-5">
        <dl className="flex flex-col gap-3 rounded-card border border-linha bg-fundo px-4 py-3.5">
          <div className="flex flex-col gap-0.5">
            <dt className="t-rotulo text-texto-suave">Aplicativo que pede acesso</dt>
            <dd className="m-0 font-semibold">{data.client.name}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="t-rotulo text-texto-suave">Entrando como</dt>
            <dd className="m-0 text-[13px] text-texto-2">
              {user?.email ?? data.user.email}
            </dd>
          </div>
        </dl>

        <p className="text-[13px] text-texto-2">
          O Claude entra como você e enxerga só o que você enxerga. Ele pode
          consultar, criar negócios e tarefas, mover etapas, preencher campos,
          registrar anotações e anexar arquivos. Tudo que ele fizer fica
          registrado em seu nome, com a marca via Claude. Ele não exclui nada e
          não envia e-mail nem proposta. Você pode revogar este acesso em
          Configurações, Conexões.
        </p>

        <Botoes autorizacao={data.authorization_id} />

        <div className="border-t border-linha pt-4">
          <BotaoSair rotulo="Sair" />
        </div>
      </div>
    </MolduraAuth>
  );
}

/** O pedido expirou, já foi usado, ou veio sem o id. */
function PedidoInvalido() {
  return (
    <MolduraAuth
      titulo="Este pedido de acesso não vale mais"
      subtitulo="O pedido expirou ou já foi usado. Volte ao Claude e peça a conexão de novo."
    >
      <div className="flex flex-col gap-4">
        <p className="text-[13px] text-texto-2">
          Se o problema continuar, confira em Configurações, Conexões, se o acesso
          já está autorizado.
        </p>
        <div className="border-t border-linha pt-4">
          <BotaoSair rotulo="Sair" />
        </div>
      </div>
    </MolduraAuth>
  );
}
