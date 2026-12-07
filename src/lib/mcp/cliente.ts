import "server-only";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import type { Database } from "@/lib/supabase/database.types";
import type { ClienteOrbita } from "@/lib/consultas/cliente";

/**
 * O cliente do Supabase da rota /mcp.
 *
 * Diferença para `clienteServidor()`: não há cookie nenhum, nem de sessão nem
 * de aparelho. A identidade é o token do OAuth, que vai no cabeçalho
 * Authorization e manda tanto no PostgREST quanto no Auth. A chave continua
 * sendo a pública: o que a conexão alcança é o que o RLS deixar, nunca mais
 * que isso. Service role não entra aqui, em hipótese nenhuma.
 */
export function clienteDoToken(token: string): ClienteOrbita {
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    cookies: {
      // Sem cookie: nada para ler e nada para gravar. O token é a sessão.
      getAll() {
        return [];
      },
      setAll() {},
    },
  });
}

export interface ConexaoDoMcp {
  supabase: ClienteOrbita;
  userId: string;
  email: string;
  /** O `client_id` do token, que é a conexão autorizada em /oauth/consent. */
  clientId: string;
}

/**
 * Confere o token e a conexão, nesta ordem:
 *
 * 1. `auth.getUser(token)` pergunta ao Supabase se o token vale. Decodificar
 *    sem perguntar aceitaria um token forjado.
 * 2. `tocar_conexao_mcp()` diz se a conexão daquele `client_id` continua
 *    autorizada, e marca o último uso. Revogar em Configurações derruba o
 *    acesso na requisição seguinte, mesmo com o token ainda dentro da validade.
 *
 * null quer dizer 401: token inválido, conexão revogada ou pessoa sem acesso.
 */
export async function autenticarConexao(
  token: string,
): Promise<ConexaoDoMcp | null> {
  if (!token) return null;

  try {
    const supabase = clienteDoToken(token);

    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) {
      // Token vencido é o caminho normal de quem ficou tempo sem usar.
      if (error && error.status !== 401 && error.status !== 403) {
        registrarFalha("mcp auth.getUser", error);
      }
      return null;
    }

    const { data: valida, error: erroConexao } =
      await supabase.rpc("tocar_conexao_mcp");

    if (erroConexao) {
      registrarFalha("tocar_conexao_mcp", erroConexao);
      return null;
    }
    if (!valida) return null;

    return {
      supabase,
      userId: data.user.id,
      email: data.user.email ?? "",
      clientId: clientIdDoToken(token),
    };
  } catch (erro) {
    registrarFalha("autenticarConexao", erro);
    return null;
  }
}

/**
 * O `client_id` do corpo do token, só para o relatório de uso. A decisão de
 * deixar entrar nunca sai daqui: quem decide é `tocar_conexao_mcp()`, no
 * banco, que lê a mesma claim pelo `auth.jwt()`.
 */
function clientIdDoToken(token: string): string {
  try {
    const corpo = token.split(".")[1];
    if (!corpo) return "";
    const json = Buffer.from(corpo, "base64url").toString("utf8");
    const claims = JSON.parse(json) as { client_id?: unknown };
    return typeof claims.client_id === "string" ? claims.client_id : "";
  } catch {
    return "";
  }
}
