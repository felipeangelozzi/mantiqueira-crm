"use server";

import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { registrarFalha } from "@/lib/registro";

export interface EstadoConexao {
  erro?: string;
  aviso?: string;
}

const GENERICO = "Não foi possível carregar os dados. Tente de novo em instantes.";

/**
 * Revoga uma conexão do MCP (ADM-52).
 *
 * Duas coisas de uma vez: a linha em `conexoes_mcp` ganha `revogado_em`, e o
 * grant do OAuth é revogado no Supabase. A primeira corta o acesso na
 * requisição seguinte, porque `e_membro()` consulta a tabela; a segunda
 * derruba os tokens e faz o Claude pedir autorização de novo em vez de
 * reaproveitar um consentimento que a pessoa já tirou.
 */
export async function revogarConexao(
  _anterior: EstadoConexao,
  dados: FormData,
): Promise<EstadoConexao> {
  const id = String(dados.get("id") ?? "");
  const clientId = String(dados.get("client_id") ?? "").trim();
  if (!id) return { erro: GENERICO };

  const supabase = await clienteServidor();

  const { error } = await supabase.rpc("revogar_conexao_mcp", { p_id: id });

  if (error) {
    registrarFalha("revogar_conexao_mcp", error);
    return { erro: GENERICO };
  }

  if (clientId) {
    const { error: erroGrant } = await supabase.auth.oauth.revokeGrant({ clientId });
    // O acesso já caiu com o RPC acima. Falhar aqui só significa que o Claude
    // pode não pedir autorização de novo, então vale o registro, não o erro.
    if (erroGrant) registrarFalha("oauth.revokeGrant", erroGrant);
  }

  revalidatePath("/configuracoes");
  return { aviso: "Acesso revogado." };
}
