import "server-only";

/**
 * Cliente mínimo do Outscraper (Google Maps), só do lado do servidor: a chave
 * mora em OUTSCRAPER_API_KEY, na Vercel, e nunca vai para o navegador.
 *
 * O pedido é assíncrono. `criarPedido` devolve o id do Outscraper e
 * `lerPedido` consulta até a situação virar "Success". Uma raspagem de 500
 * lugares leva de 1 a 5 minutos.
 */

const BASE = "https://api.app.outscraper.com";

export function outscraperConfigurado(): boolean {
  return Boolean(process.env.OUTSCRAPER_API_KEY);
}

function cabecalhos() {
  const chave = process.env.OUTSCRAPER_API_KEY;
  if (!chave) throw new Error("OUTSCRAPER_API_KEY não configurada");
  return { "X-API-KEY": chave, Accept: "application/json" };
}

export interface PedidoCriado {
  id: string;
}

export async function criarPedido(consultas: string[], limitePorConsulta: number): Promise<PedidoCriado> {
  const params = new URLSearchParams();
  for (const c of consultas) params.append("query", c);
  params.set("limit", String(limitePorConsulta));
  params.set("language", "pt");
  params.set("region", "BR");
  params.set("dropDuplicates", "true");
  params.set("async", "true");
  const resposta = await fetch(`${BASE}/maps/search-v3?${params}`, { headers: cabecalhos(), cache: "no-store" });
  const corpo = (await resposta.json().catch(() => ({}))) as { id?: string; error?: string; errorMessage?: string };
  if (!resposta.ok || !corpo.id) {
    throw new Error(corpo.errorMessage || corpo.error || `Outscraper respondeu ${resposta.status}`);
  }
  return { id: corpo.id };
}

export type SituacaoDoPedido =
  | { situacao: "pendente" }
  | { situacao: "pronto"; dados: unknown }
  | { situacao: "erro"; mensagem: string };

export async function lerPedido(id: string): Promise<SituacaoDoPedido> {
  const resposta = await fetch(`${BASE}/requests/${encodeURIComponent(id)}`, {
    headers: cabecalhos(),
    cache: "no-store",
  });
  const corpo = (await resposta.json().catch(() => ({}))) as {
    status?: string;
    data?: unknown;
    error?: string;
    errorMessage?: string;
  };
  if (!resposta.ok) {
    return { situacao: "erro", mensagem: corpo.errorMessage || corpo.error || `Outscraper respondeu ${resposta.status}` };
  }
  const status = (corpo.status ?? "").toLowerCase();
  if (status === "success") return { situacao: "pronto", dados: corpo.data ?? [] };
  if (status === "failure" || status === "error") {
    return { situacao: "erro", mensagem: corpo.errorMessage || corpo.error || "O Outscraper não concluiu o pedido" };
  }
  return { situacao: "pendente" };
}
