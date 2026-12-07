import { mcp } from "@/lib/mcp/servidor";

/**
 * O servidor MCP do CRM Mantiqueira (ADM-52).
 *
 * O endereço é exatamente `https://<host>/mcp`: é ele que o Felipe cola em
 * Configurações, Conectores, no Claude. A autenticação é o token Bearer do
 * OAuth 2.1 do Supabase, conferido a cada requisição, e por isso `/mcp` entra
 * em LIBERADAS no middleware: cookie nenhum passa por aqui.
 */

/** Nunca pré-renderizar: a resposta depende do token de quem chamou. */
export const dynamic = "force-dynamic";

export { mcp as GET, mcp as POST, mcp as DELETE };
