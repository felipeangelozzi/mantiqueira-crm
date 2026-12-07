import "server-only";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import { formatarDataHora } from "@/lib/datas";
import { resolverCliente, type FonteDoCliente } from "@/lib/consultas/cliente";
import type { Tabela } from "@/lib/supabase/tipos";

/** Uma conexão de MCP autorizada em /oauth/consent (ADM-52). */
export type Conexao = Tabela<"conexoes_mcp">;

export type SituacaoConexao = "ativa" | "revogada";

export function situacaoDe(c: Conexao): SituacaoConexao {
  return c.revogado_em ? "revogada" : "ativa";
}

export type ListaDeConexoes =
  | { situacao: "erro" }
  | { situacao: "ok"; conexoes: Conexao[] };

/**
 * As conexões da própria pessoa.
 *
 * A regra de linha deixa o admin ver as dos outros, como em `dispositivos`,
 * mas esta primeira versão mostra só as suas: a tela não tem a agrupação por
 * pessoa, e aparelho e aplicativo não se misturam na mesma lista. O filtro
 * por `user_id` é explícito para a tela não mudar se a política mudar.
 */
export async function listarConexoes(
  meuUserId: string,
  fonte?: FonteDoCliente,
): Promise<ListaDeConexoes> {
  if (!supabaseConfigurado()) return { situacao: "ok", conexoes: [] };

  try {
    const supabase = await resolverCliente(fonte);

    const { data, error } = await supabase
      .from("conexoes_mcp")
      .select("*")
      .eq("user_id", meuUserId)
      .order("revogado_em", { ascending: true, nullsFirst: true })
      .order("autorizado_em", { ascending: false });

    if (error) {
      registrarFalha("conexoes_mcp.select", error);
      return { situacao: "erro" };
    }

    return { situacao: "ok", conexoes: data ?? [] };
  } catch (erro) {
    registrarFalha("listarConexoes", erro);
    return { situacao: "erro" };
  }
}

/** O nome que a lista mostra. Cliente sem nome cai no id, que sempre existe. */
export function nomeDaConexao(c: Conexao): string {
  return c.nome_cliente?.trim() || c.client_id;
}

/** Data e hora no fuso de Brasília, como na lista de aparelhos. */
export function quando(iso: string | null): string {
  return formatarDataHora(iso);
}

/**
 * O endereço que a pessoa cola no Claude. Vem do host da requisição, e não de
 * uma variável de ambiente, para HML, produção e prévia dizerem cada um o
 * seu, sem ninguém lembrar de trocar configuração.
 */
export function enderecoDoMcp(host: string): string {
  const limpo = host.trim();
  if (!limpo) return "";
  const protocolo = limpo.startsWith("localhost") || limpo.startsWith("127.")
    ? "http"
    : "https";
  return `${protocolo}://${limpo}/mcp`;
}
