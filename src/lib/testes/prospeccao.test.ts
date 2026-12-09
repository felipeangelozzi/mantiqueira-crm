import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONFIG_PADRAO,
  ORDEM,
  bloqueioVigente,
  combustivel,
  contaReversa,
  contar,
  diasDeProspeccao,
  gargalo,
  inicioDaSemana,
  lerPeriodoFunil,
  lerRampa,
  metaDoDia,
  resumoDoMes,
  semanaDaConta,
  semanas,
  sequenciaBatendoMeta,
  taxasDoFunil,
  tetoSeguidas,
  type ConfigProspeccao,
  type EtapaPainel,
  type Passagem,
} from "../prospeccao.ts";

const NOMES = [
  "Raspada",
  "Seguindo",
  "Aquecendo",
  "Direct enviado",
  "Respondeu",
  "Ligação",
  "Simulação",
  "Pré-análise",
  "Demonstração",
  "Passada à Cromatic",
  "Descartada",
];

const ETAPAS: EtapaPainel[] = NOMES.map((nome, i) => ({
  id: `e${i + 1}`,
  nome,
  ordem: i + 1,
  natureza: i === 0 ? "novo" : i === 9 ? "ganho" : i === 10 ? "perdido" : "andamento",
  diasLimite: null,
}));

const CONFIG: ConfigProspeccao = { ...CONFIG_PADRAO, inicioConta: "2026-12-07" };

test("rampa do Instagram sobe por semana e a última vale dali em diante", () => {
  assert.equal(semanaDaConta("2026-12-07", CONFIG), 1);
  assert.equal(semanaDaConta("2026-12-13", CONFIG), 1);
  assert.equal(semanaDaConta("2026-12-14", CONFIG), 2);
  assert.equal(tetoSeguidas("2026-12-09", CONFIG), 25);
  assert.equal(tetoSeguidas("2026-12-21", CONFIG), 40);
  assert.equal(tetoSeguidas("2027-06-01", CONFIG), 100);
  // Antes do início conta como semana 1.
  assert.equal(tetoSeguidas("2026-12-01", CONFIG), 25);
});

test("bloqueio corta a meta pelos dias configurados", () => {
  assert.equal(bloqueioVigente("2026-12-10", ["2026-12-09"], CONFIG), "2026-12-09");
  assert.equal(bloqueioVigente("2026-12-11", ["2026-12-09"], CONFIG), "2026-12-09");
  assert.equal(bloqueioVigente("2026-12-12", ["2026-12-09"], CONFIG), null);
  assert.equal(bloqueioVigente("2026-12-08", ["2026-12-09"], CONFIG), null);
  assert.equal(tetoSeguidas("2026-12-10", CONFIG, ["2026-12-09"]), 13);
});

test("dias de prospecção contam só segunda a sexta por padrão", () => {
  assert.equal(diasDeProspeccao("2026-12-01", "2026-12-31", CONFIG), 23);
  assert.equal(diasDeProspeccao("2026-12-12", "2026-12-13", CONFIG), 0);
});

test("contar soma as passagens da etapa no intervalo", () => {
  const p: Passagem[] = [
    { dia: "2026-12-08", ordem: 2, qtd: 10 },
    { dia: "2026-12-09", ordem: 2, qtd: 5 },
    { dia: "2026-12-09", ordem: 4, qtd: 3 },
  ];
  assert.equal(contar(p, 2, "2026-12-09"), 5);
  assert.equal(contar(p, 2, "2026-12-01", "2026-12-31"), 15);
  assert.equal(contar(p, 4, "2026-12-08"), 0);
});

test("sem amostra a taxa usada é a meta; com amostra é a real", () => {
  const poucas: Passagem[] = [
    { dia: "2026-12-09", ordem: 4, qtd: 10 },
    { dia: "2026-12-09", ordem: 5, qtd: 4 },
  ];
  const t = taxasDoFunil(poucas, ETAPAS, CONFIG);
  const respondeu = t.find((x) => x.ordem === ORDEM.respondeu)!;
  assert.equal(respondeu.real, null);
  assert.equal(respondeu.usada, 0.15);
  // A etapa de perda nunca entra no caminho.
  assert.equal(t.some((x) => x.nome === "Descartada"), false);
  // Raspada e Seguindo ficam sem taxa.
  assert.equal(t.find((x) => x.ordem === ORDEM.seguindo)!.usada, null);

  const muitas: Passagem[] = [
    { dia: "2026-12-09", ordem: 4, qtd: 100 },
    { dia: "2026-12-09", ordem: 5, qtd: 8 },
  ];
  const t2 = taxasDoFunil(muitas, ETAPAS, CONFIG);
  const r2 = t2.find((x) => x.ordem === ORDEM.respondeu)!;
  assert.equal(r2.real, 0.08);
  assert.equal(r2.usada, 0.08);
  assert.equal(gargalo(t2)?.nome, "Respondeu");
});

test("conta reversa: 8 passadas pedem ~42 directs e ~47 seguidas por dia (exemplo da proposta)", () => {
  const taxas = taxasDoFunil([], ETAPAS, CONFIG);
  const c = contaReversa(8, taxas, 21)!;
  assert.equal(c.directsPorPassada, 110);
  assert.equal(c.directsNoMes, 882);
  assert.equal(c.directsPorDia, 42);
  assert.equal(c.seguidasPorDia, 47);
  assert.equal(contaReversa(0, taxas, 21), null);
});

test("meta do dia respeita o teto do Instagram e avisa quando a meta pede mais", () => {
  const taxas = taxasDoFunil([], ETAPAS, CONFIG);
  const c = contaReversa(8, taxas, 21);
  const m = metaDoDia("2026-12-09", CONFIG, [], c);
  assert.equal(m.seguidas, 25);
  assert.equal(m.pedeSeguidas, 47);
  assert.equal(m.directs, 40);
  assert.equal(m.limitadoPeloInstagram, true);
  const semMeta = metaDoDia("2026-12-09", CONFIG, [], null);
  assert.equal(semMeta.seguidas, 25);
  assert.equal(semMeta.limitadoPeloInstagram, false);
});

test("sequência conta dias úteis batendo a meta e pula o fim de semana", () => {
  const p: Passagem[] = [
    { dia: "2026-12-07", ordem: 2, qtd: 30 }, // seg
    { dia: "2026-12-08", ordem: 2, qtd: 25 }, // ter
    { dia: "2026-12-09", ordem: 2, qtd: 10 }, // qua, ainda não bateu
  ];
  assert.equal(sequenciaBatendoMeta("2026-12-09", p, CONFIG, [], null), 2);
  p.push({ dia: "2026-12-09", ordem: 2, qtd: 20 });
  assert.equal(sequenciaBatendoMeta("2026-12-09", p, CONFIG, [], null), 3);
});

test("resumo do mês projeta pelo ritmo dos dias de prospecção", () => {
  const p: Passagem[] = [{ dia: "2026-12-02", ordem: ORDEM.passada, qtd: 2 }];
  const r = resumoDoMes("2026-12-09", p, CONFIG, ORDEM.preAnalise);
  assert.equal(r.passadas, 2);
  assert.equal(r.diasPassados, 7);
  assert.equal(r.diasNoMes, 23);
  assert.equal(r.projecao, 7);
});

test("semanas começam na segunda e terminam na atual", () => {
  assert.equal(inicioDaSemana("2026-12-09"), "2026-12-07");
  assert.equal(inicioDaSemana("2026-12-13"), "2026-12-07");
  const s = semanas("2026-12-09", [{ dia: "2026-12-08", ordem: 2, qtd: 4 }], null, 3);
  assert.deepEqual(s.map((x) => x.inicio), ["2026-11-23", "2026-11-30", "2026-12-07"]);
  assert.equal(s[2].seguidas, 4);
});

test("combustível avisa quando a fila A/B acaba em menos de 10 dias", () => {
  const e = [{ ordem: 1, total: 251, atrasados: 0, ha5Dias: 0, grupoA: 115, grupoB: 136 }];
  const c = combustivel(e, 25);
  assert.equal(c.diasDeFila, 10);
  assert.equal(c.acabando, false);
  assert.equal(combustivel(e, 40).acabando, true);
});

test("leitura da rampa e do período", () => {
  assert.deepEqual(lerRampa("25, 25 40;60"), [25, 25, 40, 60]);
  assert.equal(lerRampa(""), null);
  assert.equal(lerRampa("25, x"), null);
  assert.equal(lerPeriodoFunil("7"), 7);
  assert.equal(lerPeriodoFunil("15"), 30);
  assert.equal(lerPeriodoFunil(undefined), 30);
});
