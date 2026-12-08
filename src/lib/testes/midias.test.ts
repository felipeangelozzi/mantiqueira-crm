import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aderenciaAoRitmo,
  diaDaSemana,
  fimDoMes,
  inicioDaSemana,
  lerFiltrosMidia,
  nomeDoMes,
  normalizarLink,
  periodoDaVisao,
  problemaDaPauta,
  queryDeMidia,
  semanasDoMes,
  somarMeses,
  trocarDia,
  type RitmoSemana,
} from "../midias.ts";
import { AREAS } from "../rotulos.ts";

test("a área Mídias entra na matriz de perfis", () => {
  assert.ok((AREAS as readonly string[]).includes("midias"));
});

test("semana começa na segunda, como o isodow do banco", () => {
  assert.equal(diaDaSemana("2027-01-04"), 1);
  assert.equal(diaDaSemana("2027-01-10"), 7);
  assert.equal(inicioDaSemana("2027-01-01"), "2026-12-28");
  assert.equal(inicioDaSemana("2027-01-04"), "2027-01-04");
});

test("grade do mês cobre o mês inteiro em semanas cheias", () => {
  const s = semanasDoMes("2027-01-15");
  assert.equal(s[0][0], "2026-12-28");
  assert.equal(s[s.length - 1][6], "2027-01-31");
  assert.ok(s.every((linha) => linha.length === 7));
  assert.equal(fimDoMes("2028-02-10"), "2028-02-29");
  assert.equal(somarMeses("2027-01-31", 1), "2027-02-01");
  assert.equal(nomeDoMes("2027-03-02"), "março de 2027");
});

test("período da visão de semana e de mês", () => {
  assert.deepEqual(periodoDaVisao("semana", "2027-01-06"), { inicio: "2027-01-04", fim: "2027-01-10" });
  assert.deepEqual(periodoDaVisao("mes", "2027-01-06"), { inicio: "2026-12-28", fim: "2027-01-31" });
});

test("arrastar para outro dia mantém o horário", () => {
  assert.equal(trocarDia("2027-01-04T19:00", "2027-01-07"), "2027-01-07T19:00");
  assert.equal(trocarDia(null, "2027-01-07"), "2027-01-07T11:30");
});

test("filtros: valores inválidos caem no padrão e a query só leva o que muda", () => {
  const f = lerFiltrosMidia({ visao: "xx", formato: "tiktok", dia: "2027-13-40", canal: "abc", pagina: "-2" });
  assert.equal(f.visao, "calendario");
  assert.equal(f.formato, "");
  assert.equal(f.dia, "");
  assert.equal(f.canal, "");
  assert.equal(f.pagina, 1);
  assert.equal(queryDeMidia(f), "");
  const g = lerFiltrosMidia(new URLSearchParams("visao=lista&etapa=revisao&ordem=titulo&dir=desc"));
  assert.equal(queryDeMidia(g), "?visao=lista&etapa=revisao&ordem=titulo&dir=desc");
});

test("pauta: título, data para agendar e números inteiros", () => {
  const base = { titulo: "Quanto custa a sessão", canalId: "c", formato: "carrossel", etapa: "ideia", publicarEm: "", metricas: {} };
  assert.equal(problemaDaPauta(base), null);
  assert.equal(problemaDaPauta({ ...base, titulo: "  " }), "Dê um título à pauta.");
  assert.equal(
    problemaDaPauta({ ...base, etapa: "agendado" }),
    "Informe a data de publicação antes de mover para Agendado.",
  );
  assert.equal(problemaDaPauta({ ...base, metricas: { salvamentos: "1,5" } }), "Salvamentos: use só números inteiros.");
});

test("link sem protocolo ganha https", () => {
  assert.equal(normalizarLink("drive.google.com/x"), "https://drive.google.com/x");
  assert.equal(normalizarLink(" "), null);
});

test("aderência conta só semanas encerradas e pelo publicado", () => {
  const l = (semana: string, formato: "carrossel" | "story", meta: number, publicadas: number): RitmoSemana => ({
    canalId: "c", canalNome: "Instagram", formato, semana, meta, previstas: meta, publicadas, falta: 0,
  });
  const r = aderenciaAoRitmo(
    [
      l("2027-01-04", "carrossel", 2, 2),
      l("2027-01-04", "story", 4, 4),
      l("2027-01-11", "carrossel", 2, 1),
      l("2027-01-11", "story", 4, 4),
      l("2027-01-18", "carrossel", 2, 0),
    ],
    "2027-01-20",
  );
  assert.deepEqual(r, { semanas: 2, cumpridas: 1 });
});
