import { getPublicOrigin, metadataCorsOptionsRequestHandler } from "mcp-handler";
import { SUPABASE_URL } from "@/lib/supabase/config";
import { metadadosDoRecurso } from "@/lib/mcp/desafio";

/**
 * Descoberta do OAuth do servidor MCP (RFC 9728).
 *
 * O Claude busca este arquivo antes de ter token nenhum, para descobrir onde
 * fica o servidor de login. Daí `/.well-known` estar em LIBERADAS no
 * middleware: protegido, o Claude receberia o HTML de /entrar e desistiria.
 *
 * O servidor de autorização é o Supabase Auth do projeto, que publica a
 * própria descoberta em `/.well-known/oauth-authorization-server/auth/v1`.
 *
 * A origem sai dos cabeçalhos do proxy da Vercel, e não de uma variável de
 * ambiente: assim o mesmo código serve HML, produção e a prévia do PR sem
 * ninguém lembrar de trocar configuração.
 */

/** Nunca pré-renderizar: a origem vem dos cabeçalhos da requisição. */
export const dynamic = "force-dynamic";

export function GET(requisicao: Request) {
  const metadados = metadadosDoRecurso(getPublicOrigin(requisicao), SUPABASE_URL);

  return new Response(JSON.stringify(metadados), {
    headers: {
      "Content-Type": "application/json",
      // O conector roda no navegador em parte do fluxo e precisa ler daqui.
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "max-age=3600",
    },
  });
}

export const OPTIONS = metadataCorsOptionsRequestHandler();
