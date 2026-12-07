"use server";

import { redirect } from "next/navigation";
import { clienteServidor } from "@/lib/supabase/servidor";
import { registrarFalha } from "@/lib/registro";
import { pedidoDeAutorizacao } from "@/lib/mcp/consentimento";

export interface EstadoConsentimento {
  erro?: string;
}

const GENERICO =
  "Não foi possível registrar a conexão. Tente de novo em instantes. Se continuar assim, avise quem administra o sistema.";

/**
 * Permitir.
 *
 * Quem é o aplicativo vem do servidor, nunca do formulário. Campo escondido é
 * texto que o navegador manda: com ele, uma página de fora poderia fazer a
 * pessoa gravar uma conexão para um `client_id` que não é o da tela que ela
 * acabou de ler, e autorizar o aplicativo errado não se desfaz. Por isso a
 * ação pergunta de novo ao Supabase e usa o id e o nome que vierem de lá.
 *
 * Sem pedido para aprovar, nada acontece: ou o consentimento já foi dado
 * antes (a resposta vem só com o destino) ou o pedido não vale mais.
 *
 * A ordem também importa: primeiro gravamos a conexão com a sessão normal do
 * app, e só depois aprovamos no Supabase. Se a gravação falhar, nada é
 * aprovado, e a pessoa vê o erro em vez de ganhar um token que o banco não
 * reconheceria.
 *
 * `registrar_conexao_mcp` recusa quem chega com token de cliente OAuth: é o
 * que impede uma conexão do Claude de autorizar outra sozinha.
 */
export async function permitir(
  _anterior: EstadoConsentimento,
  dados: FormData,
): Promise<EstadoConsentimento> {
  const pedido = String(dados.get("autorizacao") ?? "").trim();
  if (!pedido) return { erro: GENERICO };

  const supabase = await clienteServidor();

  const { data, error: erroPedido } =
    await supabase.auth.oauth.getAuthorizationDetails(pedido);

  if (erroPedido) {
    registrarFalha("oauth.getAuthorizationDetails (permitir)", erroPedido);
    return { erro: GENERICO };
  }

  const autorizacao = pedidoDeAutorizacao(data);
  if (!autorizacao) return { erro: GENERICO };

  const { error: erroConexao } = await supabase.rpc("registrar_conexao_mcp", {
    p_client_id: autorizacao.clientId,
    p_nome: autorizacao.nome ?? undefined,
  });

  if (erroConexao) {
    registrarFalha("registrar_conexao_mcp", erroConexao);
    return { erro: GENERICO };
  }

  const { data: aprovado, error } = await supabase.auth.oauth.approveAuthorization(
    autorizacao.autorizacao,
    // O redirecionamento é nosso: o navegador precisa sair daqui pelo destino
    // que o Supabase devolve, com o código e o state.
    { skipBrowserRedirect: true },
  );

  if (error || !aprovado?.redirect_url) {
    registrarFalha("oauth.approveAuthorization", error);
    return { erro: GENERICO };
  }

  redirect(aprovado.redirect_url);
}

/** Negar. O Supabase devolve o destino com o erro `access_denied` junto. */
export async function negar(
  _anterior: EstadoConsentimento,
  dados: FormData,
): Promise<EstadoConsentimento> {
  const autorizacao = String(dados.get("autorizacao") ?? "").trim();
  if (!autorizacao) return { erro: GENERICO };

  const supabase = await clienteServidor();
  const { data, error } = await supabase.auth.oauth.denyAuthorization(autorizacao, {
    skipBrowserRedirect: true,
  });

  if (error || !data?.redirect_url) {
    registrarFalha("oauth.denyAuthorization", error);
    return { erro: "Não foi possível responder agora. Tente de novo em instantes." };
  }

  redirect(data.redirect_url);
}
