import "server-only";
import { clienteServidor } from "@/lib/supabase/servidor";

/**
 * O cliente do Supabase que as consultas usam.
 *
 * Antes do ADM-52 cada consulta abria o seu com `clienteServidor()`, que lê os
 * cookies da requisição. O MCP não tem cookie: ele entra com o token do OAuth,
 * no cabeçalho. Para a tela e o MCP chamarem a mesma consulta, a consulta
 * passou a receber de onde vem o cliente, em vez de decidir sozinha.
 */
export type ClienteOrbita = Awaited<ReturnType<typeof clienteServidor>>;

/**
 * De onde a consulta tira o cliente. Três formas, nesta ordem de preferência:
 *
 * - não passar nada: é a tela, e vale o cliente de cookies de sempre;
 * - um cliente pronto: é o MCP, que já montou o dele com o token da requisição;
 * - uma fábrica: para quem só quer abrir o cliente se a consulta realmente rodar.
 */
export type FonteDoCliente =
  | ClienteOrbita
  | (() => ClienteOrbita | Promise<ClienteOrbita>);

export async function resolverCliente(
  fonte?: FonteDoCliente,
): Promise<ClienteOrbita> {
  if (!fonte) return clienteServidor();
  return typeof fonte === "function" ? fonte() : fonte;
}
