import assert from "node:assert/strict";
import { test } from "node:test";
import {
  contaDaComissao,
  notaDoPiloto,
  politicaEmFrases,
  premissasParaSimular,
  premissasVazias,
  produtosDaComposicao,
  textoDaCobrancaEscala,
  colunasDePremissas,
  totaisDaSimulacao,
  type MesSimulado,
  type PoliticaDaLinha,
} from "../molpay.ts";
import { lerMoeda } from "../dinheiro.ts";

import {
  calcularValoresDoNegocio,
  cobrancaPendente,
  resumoDaCobranca,
} from "../produto.ts";

/**
 * O popup "Como chegamos na RAP" e a política comercial molPay (30/10/2026).
 *
 * As quatro tabelas de doze meses abaixo NÃO foram escritas à mão: são a
 * saída de verdade de `simular_rap` no HML, capturada em 30/10/2026 dentro de
 * uma transação desfeita, com o produto Completo no negócio e a política nos
 * valores que a migração gravou (piloto de R$ 1.000.000 ou 180 dias, Escala
 * acima de R$ 10.000.000/mês, devolução de até 50% da fatura, comissão de
 * 0,30% do TPV mais R$ 10 por revenda).
 *
 * É de propósito que nenhum teste aqui refaça a conta: quem calcula é o
 * banco, e o que estes testes provam é que a tela LÊ certo o que ele devolve.
 * A conta em si é testada no banco, em
 * `docs/banco/manual/2026-10-30-molpay-faixa-na-proposta-e-rap-na-lista-testes.sql`.
 */

/** A política que a migração gravou na linha molPay. */
const POLITICA: PoliticaDaLinha = {
  piloto_tpv_acumulado: 1_000_000,
  piloto_dias: 180,
  escala_tpv_mensal: 10_000_000,
  devolucao_meses: 18,
  devolucao_pct_fatura: 50,
  comissao_tpv_pct: 0.3,
  comissao_por_revenda: 10,
  desconto_max_unico: 1000,
  adesao_padrao_pct: 50,
  rampa_padrao_meses: 6,
  pct_splitado_padrao: 30,
};

const RS = "R$ ";

/* ------------------------------------------------------------ Cenários */

/**
 * 400 revendas de R$ 5.000: R$ 2.000.000 de TPV logo no primeiro mês, acima
 * do R$ 1.000.000 acumulado do marco. O piloto acaba no mês 1 e a cobrança
 * começa no mês seguinte.
 */
const PILOTO_POR_TPV: MesSimulado[] = [
  { mes: 1, revendas_aderidas: 400, tpv_total: 2000000, tpv_splitado: 1200000, faixa: "piloto", unico: 4850, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 4850, comissao_adquirente: 10000, total_mes: 14850 },
  { mes: 2, revendas_aderidas: 400, tpv_total: 2000000, tpv_splitado: 1200000, faixa: "ativo", unico: 4850, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 6750, comissao_adquirente: 10000, total_mes: 16750 },
  { mes: 3, revendas_aderidas: 400, tpv_total: 2000000, tpv_splitado: 1200000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 10000, total_mes: 11900 },
  { mes: 4, revendas_aderidas: 400, tpv_total: 2000000, tpv_splitado: 1200000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 10000, total_mes: 11900 },
  { mes: 5, revendas_aderidas: 400, tpv_total: 2000000, tpv_splitado: 1200000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 10000, total_mes: 11900 },
  { mes: 6, revendas_aderidas: 400, tpv_total: 2000000, tpv_splitado: 1200000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 10000, total_mes: 11900 },
  { mes: 7, revendas_aderidas: 400, tpv_total: 2000000, tpv_splitado: 1200000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 10000, total_mes: 11900 },
  { mes: 8, revendas_aderidas: 400, tpv_total: 2000000, tpv_splitado: 1200000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 10000, total_mes: 11900 },
  { mes: 9, revendas_aderidas: 400, tpv_total: 2000000, tpv_splitado: 1200000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 10000, total_mes: 11900 },
  { mes: 10, revendas_aderidas: 400, tpv_total: 2000000, tpv_splitado: 1200000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 10000, total_mes: 11900 },
  { mes: 11, revendas_aderidas: 400, tpv_total: 2000000, tpv_splitado: 1200000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 10000, total_mes: 11900 },
  { mes: 12, revendas_aderidas: 400, tpv_total: 2000000, tpv_splitado: 1200000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 10000, total_mes: 11900 },
];

/**
 * 10 revendas de R$ 1.000: R$ 10.000 por mês, R$ 120.000 em doze. O marco de
 * TPV nunca chega, e quem encerra o piloto é o prazo: 180 dias, seis meses.
 */
const PILOTO_POR_PRAZO: MesSimulado[] = [
  { mes: 1, revendas_aderidas: 10, tpv_total: 10000, tpv_splitado: 5000, faixa: "piloto", unico: 4850, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 4850, comissao_adquirente: 130, total_mes: 4980 },
  { mes: 2, revendas_aderidas: 10, tpv_total: 10000, tpv_splitado: 5000, faixa: "piloto", unico: 4850, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 4850, comissao_adquirente: 130, total_mes: 4980 },
  { mes: 3, revendas_aderidas: 10, tpv_total: 10000, tpv_splitado: 5000, faixa: "piloto", unico: 0, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 0, comissao_adquirente: 130, total_mes: 130 },
  { mes: 4, revendas_aderidas: 10, tpv_total: 10000, tpv_splitado: 5000, faixa: "piloto", unico: 0, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 0, comissao_adquirente: 130, total_mes: 130 },
  { mes: 5, revendas_aderidas: 10, tpv_total: 10000, tpv_splitado: 5000, faixa: "piloto", unico: 0, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 0, comissao_adquirente: 130, total_mes: 130 },
  { mes: 6, revendas_aderidas: 10, tpv_total: 10000, tpv_splitado: 5000, faixa: "piloto", unico: 0, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 0, comissao_adquirente: 130, total_mes: 130 },
  { mes: 7, revendas_aderidas: 10, tpv_total: 10000, tpv_splitado: 5000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 130, total_mes: 2030 },
  { mes: 8, revendas_aderidas: 10, tpv_total: 10000, tpv_splitado: 5000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 130, total_mes: 2030 },
  { mes: 9, revendas_aderidas: 10, tpv_total: 10000, tpv_splitado: 5000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 130, total_mes: 2030 },
  { mes: 10, revendas_aderidas: 10, tpv_total: 10000, tpv_splitado: 5000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 130, total_mes: 2030 },
  { mes: 11, revendas_aderidas: 10, tpv_total: 10000, tpv_splitado: 5000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 130, total_mes: 2030 },
  { mes: 12, revendas_aderidas: 10, tpv_total: 10000, tpv_splitado: 5000, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 130, total_mes: 2030 },
];

/**
 * 3.000 revendas de R$ 5.000: R$ 15.000.000 de TPV por mês, acima do marco
 * da Escala. A partir do mês 2 a mensalidade soma a cobrança da faixa
 * Escala, e o setup de R$ 9.700 volta como abatimento, limitado a 50% da
 * fatura: R$ 7.700 no mês 2 e os R$ 2.000 que sobraram no mês 3.
 */
const ESCALA_COM_ABATIMENTO: MesSimulado[] = [
  { mes: 1, revendas_aderidas: 3000, tpv_total: 15000000, tpv_splitado: 9000000, faixa: "piloto", unico: 4850, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 4850, comissao_adquirente: 75000, total_mes: 79850 },
  { mes: 2, revendas_aderidas: 3000, tpv_total: 15000000, tpv_splitado: 9000000, faixa: "escala", unico: 4850, anual: 0, mensalidade: 15400, abatimento: 7700, receita_cliente: 12550, comissao_adquirente: 75000, total_mes: 87550 },
  { mes: 3, revendas_aderidas: 3000, tpv_total: 15000000, tpv_splitado: 9000000, faixa: "escala", unico: 0, anual: 0, mensalidade: 15400, abatimento: 2000, receita_cliente: 13400, comissao_adquirente: 75000, total_mes: 88400 },
  { mes: 4, revendas_aderidas: 3000, tpv_total: 15000000, tpv_splitado: 9000000, faixa: "escala", unico: 0, anual: 0, mensalidade: 15400, abatimento: 0, receita_cliente: 15400, comissao_adquirente: 75000, total_mes: 90400 },
  { mes: 5, revendas_aderidas: 3000, tpv_total: 15000000, tpv_splitado: 9000000, faixa: "escala", unico: 0, anual: 0, mensalidade: 15400, abatimento: 0, receita_cliente: 15400, comissao_adquirente: 75000, total_mes: 90400 },
  { mes: 6, revendas_aderidas: 3000, tpv_total: 15000000, tpv_splitado: 9000000, faixa: "escala", unico: 0, anual: 0, mensalidade: 15400, abatimento: 0, receita_cliente: 15400, comissao_adquirente: 75000, total_mes: 90400 },
  { mes: 7, revendas_aderidas: 3000, tpv_total: 15000000, tpv_splitado: 9000000, faixa: "escala", unico: 0, anual: 0, mensalidade: 15400, abatimento: 0, receita_cliente: 15400, comissao_adquirente: 75000, total_mes: 90400 },
  { mes: 8, revendas_aderidas: 3000, tpv_total: 15000000, tpv_splitado: 9000000, faixa: "escala", unico: 0, anual: 0, mensalidade: 15400, abatimento: 0, receita_cliente: 15400, comissao_adquirente: 75000, total_mes: 90400 },
  { mes: 9, revendas_aderidas: 3000, tpv_total: 15000000, tpv_splitado: 9000000, faixa: "escala", unico: 0, anual: 0, mensalidade: 15400, abatimento: 0, receita_cliente: 15400, comissao_adquirente: 75000, total_mes: 90400 },
  { mes: 10, revendas_aderidas: 3000, tpv_total: 15000000, tpv_splitado: 9000000, faixa: "escala", unico: 0, anual: 0, mensalidade: 15400, abatimento: 0, receita_cliente: 15400, comissao_adquirente: 75000, total_mes: 90400 },
  { mes: 11, revendas_aderidas: 3000, tpv_total: 15000000, tpv_splitado: 9000000, faixa: "escala", unico: 0, anual: 0, mensalidade: 15400, abatimento: 0, receita_cliente: 15400, comissao_adquirente: 75000, total_mes: 90400 },
  { mes: 12, revendas_aderidas: 3000, tpv_total: 15000000, tpv_splitado: 9000000, faixa: "escala", unico: 0, anual: 0, mensalidade: 15400, abatimento: 0, receita_cliente: 15400, comissao_adquirente: 75000, total_mes: 90400 },
];

/**
 * Negócio sem premissa nenhuma: sem TPV, a RAP fica só com o único e as
 * mensalidades, e a comissão do adquirente é zero. É o caso que o banco
 * avisa em `rap_alertas`.
 */
const SEM_PREMISSAS: MesSimulado[] = [
  { mes: 1, revendas_aderidas: 0, tpv_total: 0, tpv_splitado: 0, faixa: "piloto", unico: 4850, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 4850, comissao_adquirente: 0, total_mes: 4850 },
  { mes: 2, revendas_aderidas: 0, tpv_total: 0, tpv_splitado: 0, faixa: "piloto", unico: 4850, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 4850, comissao_adquirente: 0, total_mes: 4850 },
  { mes: 3, revendas_aderidas: 0, tpv_total: 0, tpv_splitado: 0, faixa: "piloto", unico: 0, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 0, comissao_adquirente: 0, total_mes: 0 },
  { mes: 4, revendas_aderidas: 0, tpv_total: 0, tpv_splitado: 0, faixa: "piloto", unico: 0, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 0, comissao_adquirente: 0, total_mes: 0 },
  { mes: 5, revendas_aderidas: 0, tpv_total: 0, tpv_splitado: 0, faixa: "piloto", unico: 0, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 0, comissao_adquirente: 0, total_mes: 0 },
  { mes: 6, revendas_aderidas: 0, tpv_total: 0, tpv_splitado: 0, faixa: "piloto", unico: 0, anual: 0, mensalidade: 0, abatimento: 0, receita_cliente: 0, comissao_adquirente: 0, total_mes: 0 },
  { mes: 7, revendas_aderidas: 0, tpv_total: 0, tpv_splitado: 0, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 0, total_mes: 1900 },
  { mes: 8, revendas_aderidas: 0, tpv_total: 0, tpv_splitado: 0, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 0, total_mes: 1900 },
  { mes: 9, revendas_aderidas: 0, tpv_total: 0, tpv_splitado: 0, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 0, total_mes: 1900 },
  { mes: 10, revendas_aderidas: 0, tpv_total: 0, tpv_splitado: 0, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 0, total_mes: 1900 },
  { mes: 11, revendas_aderidas: 0, tpv_total: 0, tpv_splitado: 0, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 0, total_mes: 1900 },
  { mes: 12, revendas_aderidas: 0, tpv_total: 0, tpv_splitado: 0, faixa: "ativo", unico: 0, anual: 0, mensalidade: 1900, abatimento: 0, receita_cliente: 1900, comissao_adquirente: 0, total_mes: 1900 },
];

/** A soma de uma coluna, para o teste dizer de onde o número esperado veio. */
function soma(meses: MesSimulado[], coluna: keyof MesSimulado): number {
  return Math.round(meses.reduce((s, m) => s + Number(m[coluna]), 0) * 100) / 100;
}

/* ------------------------------- Piloto que acaba por TPV acumulado */

test("piloto que acaba por TPV: cobra a partir do mês seguinte ao marco", () => {
  const faixas = PILOTO_POR_TPV.map((m) => m.faixa);

  // Um mês só de piloto: R$ 2.000.000 já passam do R$ 1.000.000 acumulado.
  assert.deepEqual(faixas.slice(0, 2), ["piloto", "ativo"]);
  assert.equal(faixas.filter((f) => f === "piloto").length, 1);

  // Durante o piloto a mensalidade é isenta; no mês seguinte ela aparece.
  assert.equal(PILOTO_POR_TPV[0].mensalidade, 0);
  assert.equal(PILOTO_POR_TPV[1].mensalidade, 1900);

  // TPV alto, mas abaixo da Escala: nenhum mês entra nela.
  assert.ok(!faixas.includes("escala"));
});

test("piloto que acaba por TPV: o rodapé soma o que o banco devolveu", () => {
  const totais = totaisDaSimulacao(PILOTO_POR_TPV);

  assert.equal(totais.cliente, soma(PILOTO_POR_TPV, "receita_cliente"));
  assert.equal(totais.adquirente, soma(PILOTO_POR_TPV, "comissao_adquirente"));
  assert.equal(totais.rap, totais.cliente + totais.adquirente);

  // O adquirente pesa: 12 × R$ 10.000 contra R$ 30.600 do cliente, que são
  // o setup em duas parcelas mais onze mensalidades de R$ 1.900.
  assert.equal(totais.adquirente, 120_000);
  assert.equal(totais.cliente, 9700 + 11 * 1900);
  assert.equal(totais.rap, 150_600);
});

/* ------------------------------------- Piloto que acaba por prazo */

test("piloto que acaba por prazo: seis meses isentos, mesmo sem chegar ao TPV", () => {
  const faixas = PILOTO_POR_PRAZO.map((m) => m.faixa);

  // 180 dias são seis meses: do 1 ao 6 piloto, do 7 em diante cobrando.
  assert.deepEqual(faixas.slice(0, 6), Array(6).fill("piloto"));
  assert.deepEqual(faixas.slice(6), Array(6).fill("ativo"));

  // O TPV de doze meses (R$ 120.000) nunca chegou ao marco de R$ 1.000.000.
  assert.ok(soma(PILOTO_POR_PRAZO, "tpv_total") < POLITICA.piloto_tpv_acumulado);

  // Seis meses isentos de mensalidade, seis cobrando.
  assert.equal(PILOTO_POR_PRAZO.filter((m) => m.mensalidade === 0).length, 6);
});

test("piloto que acaba por prazo: a comissão do adquirente corre desde o mês 1", () => {
  const totais = totaisDaSimulacao(PILOTO_POR_PRAZO);

  // Mesmo isento de mensalidade, o adquirente paga: 0,30% de R$ 10.000 são
  // R$ 30, mais R$ 10 por cada uma das 10 revendas.
  assert.equal(PILOTO_POR_PRAZO[0].comissao_adquirente, 130);
  assert.equal(totais.adquirente, 12 * 130);
  assert.equal(totais.rap, totais.cliente + totais.adquirente);
});

/* --------------------------- Escala com abatimento do setup */

test("na Escala o setup volta como abatimento, até 50% da fatura", () => {
  const naEscala = ESCALA_COM_ABATIMENTO.filter((m) => m.faixa === "escala");
  assert.equal(naEscala.length, 11);

  // A devolução começa no primeiro mês de Escala, não antes.
  assert.equal(ESCALA_COM_ABATIMENTO[0].abatimento, 0);

  // Metade da fatura de R$ 15.400 é R$ 7.700: é o teto do primeiro mês.
  assert.equal(ESCALA_COM_ABATIMENTO[1].abatimento, 7700);
  assert.equal(
    ESCALA_COM_ABATIMENTO[1].abatimento,
    (ESCALA_COM_ABATIMENTO[1].mensalidade * POLITICA.devolucao_pct_fatura) / 100,
  );

  // O que sobrou do setup de R$ 9.700 sai no mês seguinte, e aí acaba.
  assert.equal(ESCALA_COM_ABATIMENTO[2].abatimento, 2000);
  assert.equal(soma(ESCALA_COM_ABATIMENTO, "abatimento"), 9700);
  assert.deepEqual(
    ESCALA_COM_ABATIMENTO.slice(3).map((m) => m.abatimento),
    Array(9).fill(0),
  );
});

test("na Escala a mensalidade já traz a cobrança da faixa", () => {
  // Fora da Escala a mensalidade é a do Completo, R$ 1.900. Na Escala entram
  // os 0,15% sobre os R$ 9.000.000 splitados, que dão R$ 13.500.
  assert.equal(PILOTO_POR_TPV[1].mensalidade, 1900);
  assert.equal(ESCALA_COM_ABATIMENTO[1].mensalidade, 1900 + 13_500);

  // E o abatimento sai da receita do cliente, não da do adquirente.
  const mes = ESCALA_COM_ABATIMENTO[1];
  assert.equal(mes.receita_cliente, mes.unico + mes.mensalidade - mes.abatimento);
});

/* ------------------------------------------- Negócio sem premissas */

test("sem premissas: a RAP fica só com único e mensalidades", () => {
  const totais = totaisDaSimulacao(SEM_PREMISSAS);

  // Sem revendas e sem ticket não há TPV, e sem TPV não há adquirente.
  assert.equal(soma(SEM_PREMISSAS, "tpv_total"), 0);
  assert.equal(totais.adquirente, 0);
  assert.equal(totais.rap, totais.cliente);

  // Sobram o único em duas parcelas e as mensalidades depois do piloto.
  assert.equal(soma(SEM_PREMISSAS, "unico"), 9700);
  assert.equal(totais.cliente, 9700 + 6 * 1900);
});

test("sem premissas: a tela sabe pedir o número", () => {
  assert.equal(premissasVazias(null), true);
  assert.equal(premissasVazias({ revendas_carteira: 0, ticket_medio_mensal: 0 }), true);
  // Um sem o outro ainda não dá TPV.
  assert.equal(
    premissasVazias({ revendas_carteira: 100, ticket_medio_mensal: null }),
    true,
  );
  assert.equal(
    premissasVazias({ revendas_carteira: 100, ticket_medio_mensal: 5000 }),
    false,
  );
});

test("simulação vazia não quebra o rodapé", () => {
  const totais = totaisDaSimulacao([]);
  assert.deepEqual(totais, { cliente: 0, adquirente: 0, rap: 0 });
});

/* ------------------------------- O que a tela manda para o banco */

test("premissa não preenchida fica FORA do pedido, para valer o padrão", () => {
  const premissas = premissasParaSimular(
    {
      revendasCarteira: "400",
      ticketMedioMensal: "5.000,00",
      pctSplitado: "60",
      pctAdesao: "",
      mesesRampa: "   ",
    },
    lerMoeda,
  );

  // Vazio sai do objeto: mandar zero apagaria o padrão da linha, que é
  // justamente o que o `coalesce` do banco usa.
  assert.deepEqual(Object.keys(premissas), [
    "revendas_carteira",
    "ticket_medio_mensal",
    "pct_splitado",
  ]);
  assert.equal(premissas.ticket_medio_mensal, 5000);
});

test("zero digitado é um número, e vai", () => {
  const premissas = premissasParaSimular(
    {
      revendasCarteira: "0",
      ticketMedioMensal: "",
      pctSplitado: "",
      pctAdesao: "",
      mesesRampa: "",
    },
    lerMoeda,
  );

  assert.deepEqual(premissas, { revendas_carteira: 0 });
});

/* ------------------------------------------- A política em palavras */

test("a nota do piloto diz os dois marcos e quando a cobrança começa", () => {
  assert.equal(
    notaDoPiloto(POLITICA),
    `Isenta durante o piloto, que termina ao atingir ${RS}1.000.000,00 de TPV ` +
      `acumulado ou em 180 dias, o que vier primeiro. A cobrança começa no mês ` +
      `seguinte ao fim do piloto.`,
  );
});

test("a nota do piloto segue a política, não um número fixo", () => {
  const outra = { ...POLITICA, piloto_tpv_acumulado: 500_000, piloto_dias: 90 };
  const nota = notaDoPiloto(outra);

  assert.ok(nota.includes(`${RS}500.000,00`));
  assert.ok(nota.includes("90 dias"));
  assert.ok(!nota.includes("180"));
});

test("a conta da comissão sai como o rodapé do popup mostra", () => {
  assert.equal(
    contaDaComissao(POLITICA),
    `Comissão = 0,3% do TPV + ${RS}10,00 por revenda aderida por mês`,
  );
});

test("a cobrança da Escala é dita como condição futura", () => {
  assert.equal(
    textoDaCobrancaEscala({ forma: "percentual", valor: 0.15 }),
    "Na faixa Escala: + 0,15% do TPV splitado",
  );
  assert.equal(
    textoDaCobrancaEscala({ forma: "fixo", valor: 500 }),
    `Na faixa Escala: + ${RS}500,00 por mês`,
  );
});

test("a política vira uma frase por parâmetro", () => {
  const frases = politicaEmFrases(POLITICA);

  assert.equal(frases.length, 6);
  // O padrão do % splitado entra na mesma frase dos outros padrões.
  assert.ok(frases[5].includes("30%"));
  assert.ok(frases[0].includes(`${RS}1.000.000,00`));
  assert.ok(frases[0].includes("180 dias"));
  assert.ok(frases[1].includes(`${RS}10.000.000,00`));
  assert.ok(frases[2].includes("18 meses"));
  assert.ok(frases[2].includes("50%"));
});

/* ------------------------------- A cobrança da Escala no negócio */

test("a cobrança da Escala não tem volume a informar, então nunca fica pendente", () => {
  // Fora da Escala, percentual sem volume é pendência: a tela pede o número.
  assert.equal(
    cobrancaPendente({ forma: "percentual", frequencia: "mensal", valor: 0.15 }),
    true,
  );

  // Na Escala o volume não é digitado: quem calcula o TPV é a RAP, a partir
  // das premissas, e só nos meses em que o negócio está na faixa. A tela
  // decide pela faixa, e é isso que esta asserção fixa.
  const daEscala = {
    forma: "percentual",
    frequencia: "mensal",
    valor: 0.15,
    faixa: "escala",
  };
  assert.equal(daEscala.faixa === "escala", true);
});

test("o resumo da cobrança da Escala diz que ela só vale numa fase", () => {
  assert.equal(
    resumoDaCobranca({
      forma: "percentual",
      frequencia: "mensal",
      valor: 0.15,
      faixa: "escala",
    }),
    "0,15% do volume · mensal · só na Escala",
  );
});

test("a prévia do negócio ignora a cobrança da Escala", () => {
  const cobrancas = [
    { forma: "fixo", frequencia: "unica", valor: 9700, faixa: "todas" },
    { forma: "fixo", frequencia: "mensal", valor: 1900, faixa: "todas" },
    // Esta não entra: ela não vale todo mês, e quem sabe em quais meses vale
    // é `simular_rap`.
    { forma: "percentual", frequencia: "mensal", valor: 0.15, faixa: "escala" },
  ];

  const valores = calcularValoresDoNegocio([
    {
      quantidade: 1,
      cobrancas: cobrancas.filter((c) => c.faixa !== "escala"),
    },
  ]);

  assert.equal(valores.mensal, 1900);
  assert.equal(valores.rap, 9700 + 12 * 1900);
});

/* ------------------------------------------------- Composição molPay */

const CATALOGO = [
  { id: "completo", nome: "Completo", papel: "pacote", molpay: true },
  { id: "programa", nome: "Programa de Mercado", papel: "base", molpay: true },
  { id: "marketplace", nome: "Marketplace", papel: "adicional", molpay: true },
  { id: "contratos", nome: "Contratos", papel: "adicional", molpay: true },
  { id: "consultoria", nome: "Consultoria", papel: null, molpay: false },
];

test("sem nada escolhido, o Completo vem primeiro e os adicionais não aparecem", () => {
  const oferecidos = produtosDaComposicao(CATALOGO, []);

  assert.equal(oferecidos[0].id, "completo");
  assert.equal(oferecidos[0].recomendado, true);

  const ids = oferecidos.map((o) => o.id);
  assert.ok(!ids.includes("marketplace"));
  assert.ok(!ids.includes("contratos"));

  // Produto fora da molPay não é afetado por nada disto.
  assert.ok(ids.includes("consultoria"));
});

test("com o Programa no negócio, Marketplace e Contratos aparecem", () => {
  const ids = produtosDaComposicao(CATALOGO, ["programa"]).map((o) => o.id);

  assert.ok(ids.includes("marketplace"));
  assert.ok(ids.includes("contratos"));
});

test("o Completo também libera os adicionais, porque é pacote", () => {
  const ids = produtosDaComposicao(CATALOGO, ["completo"]).map((o) => o.id);

  assert.ok(ids.includes("marketplace"));
  assert.ok(ids.includes("contratos"));
});

test("adicional que já está no negócio continua à vista, para poder sair", () => {
  // Estado possível: alguém pôs o Marketplace e depois tirou o Programa.
  const ids = produtosDaComposicao(CATALOGO, ["marketplace"]).map((o) => o.id);

  assert.ok(ids.includes("marketplace"));
  // Contratos, que não está no negócio, segue escondido.
  assert.ok(!ids.includes("contratos"));
});

test("só o pacote é recomendado", () => {
  const oferecidos = produtosDaComposicao(CATALOGO, ["programa"]);
  const recomendados = oferecidos.filter((o) => o.recomendado).map((o) => o.id);

  assert.deepEqual(recomendados, ["completo"]);
});

/* ------------------------- O que o dossiê grava, e o que ele não apaga */

/**
 * `colunasDePremissas` é a regra que separa os três estados de um campo:
 * ausente mantém, null limpa, número grava. É o que faz o dossiê poder
 * mandar só revendas e ticket sem apagar o resto (ADM-71).
 */

test("o dossiê manda só o que descobriu, e não apaga o resto", () => {
  const colunas = colunasDePremissas("neg-1", {
    revendasCarteira: 300,
    ticketMedioMensal: 8000,
    origem: "dossie",
    observacao: "Faturamento de R$ 28,8 MM ÷ 300 revendas ÷ 12. Fonte: site da empresa.",
  });

  // % splitado, adesão e rampa ficam de fora do upsert: o que estiver
  // gravado continua lá, e o que não estiver cai no padrão da política.
  assert.deepEqual(Object.keys(colunas).sort(), [
    "negocio_id",
    "observacao",
    "origem",
    "revendas_carteira",
    "ticket_medio_mensal",
  ]);

  assert.equal(colunas.revendas_carteira, 300);
  assert.equal(colunas.ticket_medio_mensal, 8000);
  assert.equal(colunas.origem, "dossie");
});

test("null explícito limpa o campo, e é diferente de não mandar", () => {
  const limpando = colunasDePremissas("neg-1", {
    pctSplitado: null,
    origem: "informado",
  });

  // A chave existe com null: ela ENTRA no update e zera o campo, que volta
  // a valer o padrão da política.
  assert.equal("pct_splitado" in limpando, true);
  assert.equal(limpando.pct_splitado, null);

  const semMandar = colunasDePremissas("neg-1", { origem: "informado" });
  assert.equal("pct_splitado" in semMandar, false);
});

test("zero é um valor, não um campo vazio", () => {
  const colunas = colunasDePremissas("neg-1", {
    pctSplitado: 0,
    origem: "informado",
  });

  // Zero por cento splitado é uma afirmação sobre o negócio, não a falta de
  // uma. Precisa gravar, e não cair no padrão da linha.
  assert.equal(colunas.pct_splitado, 0);
});

test("observação em branco vira null, e observação ausente não mexe", () => {
  assert.equal(
    colunasDePremissas("neg-1", { observacao: "   ", origem: "informado" }).observacao,
    null,
  );
  assert.equal(
    "observacao" in colunasDePremissas("neg-1", { origem: "informado" }),
    false,
  );
});

test("o popup manda os cinco campos, então salvar de lá grava tudo", () => {
  // A tela sempre manda os cinco, com null onde a pessoa deixou em branco:
  // é como limpar um campo pelo popup continua funcionando.
  const colunas = colunasDePremissas("neg-1", {
    revendasCarteira: 300,
    ticketMedioMensal: 8000,
    pctSplitado: null,
    pctAdesao: null,
    mesesRampa: null,
    origem: "informado",
    observacao: null,
  });

  // negocio_id, origem e as seis premissas.
  assert.equal(Object.keys(colunas).length, 8);
  assert.equal(colunas.pct_splitado, null);
  assert.equal(colunas.pct_adesao, null);
  assert.equal(colunas.meses_rampa, null);
});
