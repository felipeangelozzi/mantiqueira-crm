/**
 * O lado de OAuth da rota /mcp: onde ficam os metadados do recurso e como é o
 * 401 que manda o Claude fazer login.
 *
 * Tudo aqui é função pura, sem Next e sem Supabase, para caber no teste de
 * unidade. Quem chama é `src/app/mcp/route.ts` e
 * `src/app/.well-known/oauth-protected-resource/route.ts`.
 */

/**
 * Onde o documento de descoberta mora (RFC 9728). É o mesmo caminho que o
 * `withMcpAuth` aponta no cabeçalho do 401, então os dois têm que combinar.
 */
export const CAMINHO_METADADOS = "/.well-known/oauth-protected-resource";

/** O recurso protegido é a rota do MCP, não a raiz do site. */
export const CAMINHO_MCP = "/mcp";

/** Sem barra no fim: o identificador do recurso é comparado como texto. */
function semBarraFinal(origem: string): string {
  return origem.replace(/\/+$/, "");
}

export function urlDosMetadados(origem: string): string {
  return `${semBarraFinal(origem)}${CAMINHO_METADADOS}`;
}

export function urlDoRecurso(origem: string): string {
  return `${semBarraFinal(origem)}${CAMINHO_MCP}`;
}

/**
 * O servidor de autorização é o Supabase Auth do projeto. Ele publica a
 * descoberta em `/.well-known/oauth-authorization-server/auth/v1`, e o
 * emissor que o cliente usa é a base `<projeto>/auth/v1`.
 */
export function servidorDeAutorizacao(urlDoSupabase: string): string {
  return `${semBarraFinal(urlDoSupabase)}/auth/v1`;
}

export interface MetadadosDoRecurso {
  resource: string;
  authorization_servers: string[];
  bearer_methods_supported: string[];
  resource_name: string;
}

/** O JSON de /.well-known/oauth-protected-resource. */
export function metadadosDoRecurso(
  origem: string,
  urlDoSupabase: string,
): MetadadosDoRecurso {
  return {
    resource: urlDoRecurso(origem),
    authorization_servers: [servidorDeAutorizacao(urlDoSupabase)],
    bearer_methods_supported: ["header"],
    resource_name: "CRM Mantiqueira",
  };
}

/** Aspas e barras invertidas quebrariam o cabeçalho; não entram nele. */
function limparValor(texto: string): string {
  return texto.replace(/[\\"]/g, "").replace(/[\r\n]+/g, " ").trim();
}

/**
 * O cabeçalho WWW-Authenticate do 401. É ele que diz ao Claude onde achar o
 * servidor de login; sem ele o conector pede usuário e senha e não acha nada.
 */
export function cabecalhoDesafio(origem: string, descricao: string): string {
  return [
    'Bearer error="invalid_token"',
    `error_description="${limparValor(descricao)}"`,
    `resource_metadata="${urlDosMetadados(origem)}"`,
  ].join(", ");
}

/** O 401 completo, com o corpo em JSON-RPC para o cliente não ficar mudo. */
export function respostaNaoAutorizado(
  origem: string,
  descricao: string,
): Response {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      error: { code: -32001, message: descricao },
      id: null,
    }),
    {
      status: 401,
      headers: {
        "Content-Type": "application/json",
        "WWW-Authenticate": cabecalhoDesafio(origem, descricao),
      },
    },
  );
}
