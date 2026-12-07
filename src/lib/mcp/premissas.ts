import "server-only";

/**
 * A tradução entre o jeito do Claude e o jeito do banco nas premissas de TPV
 * (30/10/2026).
 *
 * Fica fora de `ferramentas.ts` e de `ferramentasEscrita.ts` porque as duas
 * precisam dela: `simular_rap` só lê, `atualizar_premissas_negocio` grava, e
 * as duas recebem os mesmos cinco campos.
 */

/** Os cinco campos, como os parâmetros do MCP os nomeiam. */
export interface PremissasDoMcp {
  revendasCarteira?: number;
  ticketMedioMensal?: number;
  pctSplitado?: number;
  pctAdesao?: number;
  mesesRampa?: number;
}

/**
 * O `p_premissas` de `simular_rap`: só o que o Claude de fato mandou.
 *
 * Campo ausente fica FORA do objeto de propósito. A função do banco faz
 * `coalesce(informado, gravado, padrão da linha)`, então mandar zero por um
 * campo não informado apagaria o padrão da linha em vez de usá-lo.
 */
export function premissasDoPedido(
  entrada: PremissasDoMcp,
): Record<string, number> {
  const campos: Array<[string, number | undefined]> = [
    ["revendas_carteira", entrada.revendasCarteira],
    ["ticket_medio_mensal", entrada.ticketMedioMensal],
    ["pct_splitado", entrada.pctSplitado],
    ["pct_adesao", entrada.pctAdesao],
    ["meses_rampa", entrada.mesesRampa],
  ];

  const premissas: Record<string, number> = {};
  for (const [chave, valor] of campos) {
    if (valor == null) continue;
    premissas[chave] = valor;
  }
  return premissas;
}
