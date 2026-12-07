/**
 * Política comercial molPay: como ela é dita em linguagem de gente, o que a
 * composição de produtos sugere e como a simulação de 12 meses se resume.
 *
 * Quem CALCULA é o banco, sempre. `simular_rap` devolve os 12 meses e
 * `recalcular_valores_negocio` grava a Receita Anual Potencial do negócio.
 * Nada aqui refaz a conta: estas funções só vestem de texto o que o banco
 * devolveu, e somam colunas que já vieram prontas.
 *
 * Por isso nenhum número da política está escrito aqui. Piso, percentual,
 * prazo do piloto: tudo vem de `linha_politica`, que o admin edita em
 * Configurações. Fixar qualquer um deles no código faria a tela mentir no dia
 * em que a política mudasse.
 *
 * Tudo é função pura, como `produto.ts`, para ser testado sozinho.
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { formatarMoeda } from "./dinheiro.ts";
import { formatarPorcentagem } from "./produto.ts";

/** O recorte de `linha_politica` que as telas usam. */
export interface PoliticaDaLinha {
  piloto_tpv_acumulado: number;
  piloto_dias: number;
  escala_tpv_mensal: number;
  devolucao_meses: number;
  devolucao_pct_fatura: number;
  comissao_tpv_pct: number;
  comissao_por_revenda: number;
  desconto_max_unico: number;
  adesao_padrao_pct: number;
  rampa_padrao_meses: number;
  /**
   * O % splitado que vale quando o negócio não informou o dele (30/10/2026).
   * Fica no padrão até haver dados de clientes reais.
   */
  pct_splitado_padrao: number;
}

/** Uma linha de `simular_rap`, como a RPC devolve. */
export interface MesSimulado {
  mes: number;
  revendas_aderidas: number;
  tpv_total: number;
  tpv_splitado: number;
  faixa: string;
  unico: number;
  anual: number;
  mensalidade: number;
  abatimento: number;
  receita_cliente: number;
  comissao_adquirente: number;
  total_mes: number;
}

function numero(valor: number | null | undefined): number {
  return Number.isFinite(valor as number) ? (valor as number) : 0;
}

/** Duas casas, para a soma não acumular erro de ponto flutuante. */
function arredondar(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/* ------------------------------------------------- A política em palavras */

/**
 * A nota que acompanha a mensalidade na proposta. Diz os dois marcos do
 * piloto e quando a cobrança começa, para "isenta durante o piloto" não virar
 * promessa sem prazo.
 */
export function notaDoPiloto(politica: PoliticaDaLinha): string {
  return (
    `Isenta durante o piloto, que termina ao atingir ` +
    `${formatarMoeda(politica.piloto_tpv_acumulado)} de TPV acumulado ou em ` +
    `${politica.piloto_dias} dias, o que vier primeiro. ` +
    `A cobrança começa no mês seguinte ao fim do piloto.`
  );
}

/** A conta da comissão do adquirente, no rodapé do popup da RAP. */
export function contaDaComissao(politica: PoliticaDaLinha): string {
  return (
    `Comissão = ${formatarPorcentagem(politica.comissao_tpv_pct)} do TPV + ` +
    `${formatarMoeda(politica.comissao_por_revenda)} por revenda aderida por mês`
  );
}

/**
 * A política inteira em frases curtas, para a seção de Configurações. Cada
 * linha é um parâmetro, dito como o comercial diria, com o número que está
 * gravado hoje.
 */
export function politicaEmFrases(politica: PoliticaDaLinha): string[] {
  return [
    `Piloto termina em ${formatarMoeda(politica.piloto_tpv_acumulado)} de TPV acumulado ou ${politica.piloto_dias} dias, o que vier primeiro.`,
    `A faixa Escala começa acima de ${formatarMoeda(politica.escala_tpv_mensal)} de TPV no mês.`,
    `O setup volta como abatimento a partir do primeiro mês de Escala, por até ${politica.devolucao_meses} meses, limitado a ${formatarPorcentagem(politica.devolucao_pct_fatura)} de cada fatura.`,
    `${contaDaComissao(politica)}.`,
    `Desconto no único do Completo até ${formatarMoeda(politica.desconto_max_unico)}; acima disso o negócio ganha aviso e a proposta precisa de aprovação.`,
    `Sem número informado, a conta usa ${formatarPorcentagem(politica.adesao_padrao_pct)} de adesão da carteira em ${politica.rampa_padrao_meses} meses de rampa, e ${formatarPorcentagem(politica.pct_splitado_padrao)} de TPV splitado.`,
  ];
}

/* --------------------------------------------------- Cobrança da Escala */

/**
 * Como a cobrança da faixa Escala aparece para o cliente: ela não entra no
 * total mensal, então precisa dizer quando passa a valer. O banco já exclui a
 * faixa `escala` de `propostas.total_mensal`.
 */
export function textoDaCobrancaEscala(cobranca: {
  forma: string;
  valor: number;
}): string {
  if (cobranca.forma === "percentual") {
    return `Na faixa Escala: + ${formatarPorcentagem(cobranca.valor)} do TPV splitado`;
  }
  return `Na faixa Escala: + ${formatarMoeda(cobranca.valor)} por mês`;
}

/* ------------------------------------------------- Totais da simulação */

export interface TotaisSimulados {
  cliente: number;
  adquirente: number;
  /** cliente + adquirente, que é a Receita Anual Potencial do negócio. */
  rap: number;
}

export const TOTAIS_ZERADOS: TotaisSimulados = {
  cliente: 0,
  adquirente: 0,
  rap: 0,
};

/**
 * O rodapé do popup. Soma as colunas que `simular_rap` já devolveu: não é
 * recálculo, é totalização, e é a mesma soma que
 * `recalcular_valores_negocio` grava em `rap_cliente` e `rap_adquirente`.
 */
export function totaisDaSimulacao(meses: readonly MesSimulado[]): TotaisSimulados {
  let cliente = 0;
  let adquirente = 0;

  for (const mes of meses) {
    cliente += numero(mes.receita_cliente);
    adquirente += numero(mes.comissao_adquirente);
  }

  return {
    cliente: arredondar(cliente),
    adquirente: arredondar(adquirente),
    rap: arredondar(cliente + adquirente),
  };
}

/* ------------------------------------------------- Composição molPay */

/** O recorte do catálogo que a sugestão de composição precisa. */
export interface ProdutoDaComposicao {
  id: string;
  nome: string;
  /** produtos.papel: base, adicional ou pacote. Null fora do molPay. */
  papel?: string | null;
  /** Se a linha do produto calcula pela política molPay. */
  molpay: boolean;
}

export interface OpcaoDeProduto extends ProdutoDaComposicao {
  /** O Completo vem primeiro e marcado, porque é o que a política prefere. */
  recomendado: boolean;
}

/**
 * Os produtos que fazem sentido oferecer agora, na ordem em que a política
 * quer que apareçam.
 *
 * Três regras, todas do discovery da política molPay:
 *   1. o Completo (pacote) vem primeiro, marcado como Recomendado;
 *   2. Marketplace e Contratos (adicionais) só aparecem depois que o negócio
 *      já tem o Programa de Mercado (base) ou o Completo, porque são
 *      adicionais dele;
 *   3. produto fora do molPay não é afetado por nada disto.
 *
 * Esconder o adicional cedo demais é melhor do que deixar escolher e avisar
 * depois: o aviso do banco existe para o que escapar, não para o caminho
 * comum (heurística 5, prevenção de erros).
 */
export function produtosDaComposicao(
  produtos: readonly ProdutoDaComposicao[],
  /** Ids dos produtos que já estão no negócio. */
  jaEscolhidos: readonly string[],
): OpcaoDeProduto[] {
  const escolhidos = new Set(jaEscolhidos);
  const temBase = produtos.some(
    (p) => p.molpay && escolhidos.has(p.id) && (p.papel === "base" || p.papel === "pacote"),
  );

  const visiveis = produtos.filter((p) => {
    if (!p.molpay) return true;
    // O adicional continua à vista enquanto estiver no negócio: escondê-lo
    // esconderia também o jeito de tirá-lo.
    if (p.papel === "adicional" && !temBase) return escolhidos.has(p.id);
    return true;
  });

  return visiveis
    .map((p) => ({ ...p, recomendado: p.molpay && p.papel === "pacote" }))
    .sort((a, b) => {
      if (a.recomendado !== b.recomendado) return a.recomendado ? -1 : 1;
      return 0;
    });
}


/* ------------------------------------------- Gravar premissas de TPV */

/**
 * As premissas como o chamador as manda. Cada campo tem TRÊS estados, e os
 * três querem dizer coisas diferentes:
 *
 *   - `undefined`: não mandei. Mantém o que já estava gravado.
 *   - `null`: limpa. O campo volta a valer o padrão da política da linha.
 *   - número: é este valor.
 *
 * A diferença entre os dois primeiros é o que o dossiê precisa: ele manda só
 * revendas, ticket, origem e observação, e não pode apagar o % splitado que
 * alguém informou à mão numa conversa (ADM-71).
 *
 * `null` não é zero. Vazio quer dizer "use o padrão da linha", e quem faz
 * esse `coalesce` é `simular_rap`, no banco.
 */
export interface PremissasEnviadas {
  revendasCarteira?: number | null;
  ticketMedioMensal?: number | null;
  pctSplitado?: number | null;
  pctAdesao?: number | null;
  mesesRampa?: number | null;
  origem: string;
  observacao?: string | null;
}

/** As colunas de `negocio_premissas`, como o banco as nomeia. */
export interface ColunasDePremissas {
  negocio_id: string;
  origem: string;
  revendas_carteira?: number | null;
  ticket_medio_mensal?: number | null;
  pct_splitado?: number | null;
  pct_adesao?: number | null;
  meses_rampa?: number | null;
  observacao?: string | null;
}

/**
 * O que vai para o `upsert`: só as colunas que o chamador de fato mandou.
 *
 * Coluna de fora do objeto não entra no `ON CONFLICT DO UPDATE SET`, então
 * ela mantém o valor gravado. Na primeira gravação, ela nasce com o padrão
 * da coluna, que é null, e o banco cai no padrão da política.
 *
 * Mora aqui, e não em `operacoes/`, porque é regra pura: é a linha que
 * separa "não mandei" de "limpa", e precisa ser testável sem banco nenhum.
 */
export function colunasDePremissas(
  negocioId: string,
  dados: PremissasEnviadas,
): ColunasDePremissas {
  const colunas: ColunasDePremissas = {
    negocio_id: negocioId,
    origem: dados.origem,
  };

  if (dados.revendasCarteira !== undefined) {
    colunas.revendas_carteira = dados.revendasCarteira;
  }
  if (dados.ticketMedioMensal !== undefined) {
    colunas.ticket_medio_mensal = dados.ticketMedioMensal;
  }
  if (dados.pctSplitado !== undefined) colunas.pct_splitado = dados.pctSplitado;
  if (dados.pctAdesao !== undefined) colunas.pct_adesao = dados.pctAdesao;
  if (dados.mesesRampa !== undefined) colunas.meses_rampa = dados.mesesRampa;
  if (dados.observacao !== undefined) {
    colunas.observacao = dados.observacao?.trim() || null;
  }

  return colunas;
}

/* --------------------------------------------------------- Premissas */

/** As cinco premissas que o popup simula, como a pessoa digitou. */
export interface PremissasDigitadas {
  revendasCarteira: string;
  ticketMedioMensal: string;
  pctSplitado: string;
  pctAdesao: string;
  mesesRampa: string;
}

/**
 * O `p_premissas` de `simular_rap`: só o que a pessoa de fato preencheu.
 *
 * Campo vazio sai do objeto de propósito. A função do banco faz
 * `coalesce(informado, gravado, padrão da linha)`, então mandar `null` seria
 * diferente de não mandar: apagaria o padrão da linha em vez de usá-lo.
 */
export function premissasParaSimular(
  digitadas: PremissasDigitadas,
  lerNumero: (texto: string) => number,
): Record<string, number> {
  const campos: Array<[string, string]> = [
    ["revendas_carteira", digitadas.revendasCarteira],
    ["ticket_medio_mensal", digitadas.ticketMedioMensal],
    ["pct_splitado", digitadas.pctSplitado],
    ["pct_adesao", digitadas.pctAdesao],
    ["meses_rampa", digitadas.mesesRampa],
  ];

  const premissas: Record<string, number> = {};
  for (const [chave, texto] of campos) {
    if (!texto.trim()) continue;
    premissas[chave] = lerNumero(texto);
  }
  return premissas;
}

/**
 * Sem revendas e sem ticket médio não há TPV, e sem TPV a RAP molPay fica só
 * com único e mensalidades. O banco avisa a mesma coisa em
 * `negocios.rap_alertas`; aqui é só para a tela saber quando pedir o número.
 */
export function premissasVazias(premissas: {
  revendas_carteira?: number | null;
  ticket_medio_mensal?: number | null;
} | null): boolean {
  if (!premissas) return true;
  return (
    numero(premissas.revendas_carteira) <= 0 || numero(premissas.ticket_medio_mensal) <= 0
  );
}
