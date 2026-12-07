/**
 * Dinheiro sempre em real, no padrão brasileiro.
 *
 * Único e mensal continuam sendo mostrados separados: são coisas diferentes,
 * e somar um ao outro dá um número que não quer dizer nada. Quem junta os
 * dois numa régua só é a Receita Anual Potencial (RAP), o valor principal do
 * negócio. Na linha padrão o banco a calcula como único + 12 × mensal +
 * anual (ADM-39); nas linhas molPay ela vem da política comercial, com
 * piloto, faixas e comissão do adquirente (30/10/2026). No banco: `negocios.rap`.
 */

const MOEDA = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** R$ 1.234,56. Nulo vira R$ 0,00, porque valor em branco no banco é zero. */
export function formatarMoeda(valor: number | null | undefined): string {
  return MOEDA.format(Number.isFinite(valor as number) ? (valor as number) : 0);
}

/**
 * Lê o que a pessoa digitou num campo de dinheiro. Aceita "1.200,50",
 * "1200,50", "1200.50" e "R$ 1.200,50". Devolve 0 quando não dá para ler,
 * nunca NaN, para o insert não quebrar.
 */
export function lerMoeda(bruto: string | number | null | undefined): number {
  if (typeof bruto === "number") return Number.isFinite(bruto) ? bruto : 0;
  if (!bruto) return 0;

  let texto = String(bruto).replace(/[^\d,.-]/g, "").trim();
  if (!texto) return 0;

  // "1.200,50" é brasileiro; "1200.50" é o que um input number manda.
  const temVirgula = texto.includes(",");
  if (temVirgula) {
    texto = texto.replace(/\./g, "").replace(",", ".");
  }

  const numero = Number.parseFloat(texto);
  if (!Number.isFinite(numero)) return 0;

  // Duas casas: dinheiro no banco é numeric(14,2).
  return Math.round(numero * 100) / 100;
}
