import { buscarNegocio, simularRap } from "@/lib/consultas/negocios";
import { respostaXlsx } from "@/lib/planilha";
import { FAIXA_SIMULACAO, rotuloDe } from "@/lib/rotulos";

const CABECALHO = [
  "Mês",
  "Revendas aderidas",
  "TPV total",
  "TPV splitado",
  "Faixa",
  "Único",
  "Anual",
  "Mensalidade",
  "Abatimento do setup",
  "Receita do cliente",
  "Comissão do adquirente",
  "Total do mês",
];

/**
 * Exportar Excel do popup "Como chegamos na RAP" (regra das telas de
 * consulta, BIBLIA.md seção 8).
 *
 * Leva exatamente o que está na tela: as premissas simuladas viajam na URL e
 * são repassadas a `simular_rap` sem gravar nada, como no popup. Quem calcula
 * continua sendo o banco.
 *
 * A planilha é interna, como a de Negócios: por isso leva a comissão do
 * adquirente, que nunca vai para material de cliente.
 */
export async function GET(
  requisicao: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const busca = new URL(requisicao.url).searchParams;

  // A regra de linha do banco decide o acesso: negócio que a pessoa não
  // alcança não volta, e a planilha não é gerada.
  const negocio = await buscarNegocio(id);
  if (negocio.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }
  if (!negocio.dados) {
    return new Response("Negócio não encontrado.", { status: 404 });
  }

  const premissas: Record<string, number> = {};
  for (const chave of [
    "revendas_carteira",
    "ticket_medio_mensal",
    "pct_splitado",
    "pct_adesao",
    "meses_rampa",
  ]) {
    const bruto = busca.get(chave);
    if (bruto == null || bruto === "") continue;
    const numero = Number(bruto);
    if (Number.isFinite(numero)) premissas[chave] = numero;
  }

  const meses = await simularRap(id, premissas);

  return respostaXlsx("rap", {
    aba: "RAP mês a mês",
    cabecalho: CABECALHO,
    linhas: meses.map((m) => [
      m.mes,
      m.revendas_aderidas,
      m.tpv_total,
      m.tpv_splitado,
      rotuloDe(FAIXA_SIMULACAO, m.faixa, m.faixa),
      m.unico,
      m.anual,
      m.mensalidade,
      m.abatimento,
      m.receita_cliente,
      m.comissao_adquirente,
      m.total_mes,
    ]),
  });
}
