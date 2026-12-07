import assert from "node:assert/strict";
import { test } from "node:test";
import {
  diaSP,
  formatarData,
  formatarDataCurta,
  formatarDataHora,
  formatarHora,
  formatarRelativo,
  ultimaAtividade,
} from "../datas.ts";

// 14/10/2026 às 02:02 UTC é 13/10/2026 às 23:02 em Brasília. Era esse o bug
// da lista de Dispositivos: mostrava o dia seguinte.
const MADRUGADA_UTC = "2026-10-14T02:02:00.000Z";

test("data usa o fuso de Brasília, não UTC", () => {
  assert.equal(formatarData(MADRUGADA_UTC), "13/10/2026");
  assert.equal(formatarHora(MADRUGADA_UTC), "23:02");
  assert.equal(formatarDataHora(MADRUGADA_UTC), "13/10/26, 23:02");
});

test("meio-dia UTC cai no mesmo dia em Brasília", () => {
  assert.equal(formatarData("2026-10-13T12:00:00.000Z"), "13/10/2026");
  assert.equal(formatarHora("2026-10-13T12:00:00.000Z"), "09:00");
});

test("nulo e data inválida viram travessão", () => {
  assert.equal(formatarData(null), "—");
  assert.equal(formatarData(undefined), "—");
  assert.equal(formatarData(""), "—");
  assert.equal(formatarData("não é data"), "—");
  assert.equal(formatarDataHora(null), "—");
});

/* ------------------------------------------- Dia sem horário (coluna date) */

// `new Date("2026-10-17")` é meia-noite em UTC, que em São Paulo ainda é
// 16/10 às 21h. Era assim que a previsão de fechamento do negócio e a
// validade da proposta apareciam um dia antes do que estava no banco.
test("dia sem horário sai no próprio dia, sem conversão de fuso", () => {
  assert.equal(formatarData("2026-10-17"), "17/10/2026");
  assert.equal(formatarDataCurta("2026-10-17"), "17/10");
});

test("primeiro e último dia do ano não escorregam", () => {
  assert.equal(formatarData("2026-01-01"), "01/01/2026");
  assert.equal(formatarData("2026-12-31"), "31/12/2026");
});

test("timestamp continua convertido para o fuso de Brasília", () => {
  // 01:00 UTC é 22:00 do dia anterior em São Paulo: aqui o dia muda mesmo.
  assert.equal(formatarData("2026-10-17T01:00:00Z"), "16/10/2026");
  assert.equal(formatarDataHora("2026-10-17T01:00:00Z"), "16/10/26, 22:00");
  assert.equal(formatarHora("2026-10-17T01:00:00Z"), "22:00");
});

test("dia sem horário vale como meia-noite de São Paulo, não de Londres", () => {
  assert.equal(formatarDataHora("2026-10-17"), "17/10/26, 00:00");
  assert.equal(diaSP("2026-10-17"), "2026-10-17");
});

test("nulo e vazio continuam travessão também no dia sem horário", () => {
  assert.equal(formatarData(null), "—");
  assert.equal(formatarData(""), "—");
  assert.equal(formatarDataCurta(null), "—");
  assert.equal(formatarDataCurta(""), "—");
});

test("só o formato exato AAAA-MM-DD entra pelo caminho do dia", () => {
  // Com horário junto é timestamp, e aí o fuso vale: 00:00Z é 21h do dia
  // anterior em São Paulo.
  assert.equal(formatarData("2026-10-17T00:00:00Z"), "16/10/2026");
  // O que não é data nenhuma continua travessão.
  assert.equal(formatarData("17/10/2026"), "—");
  assert.equal(formatarData("não é data"), "—");
});

test("relativo fala em português", () => {
  const agora = new Date("2026-10-13T12:00:00.000Z");
  const atras = (ms: number) => new Date(agora.getTime() - ms).toISOString();

  assert.equal(formatarRelativo(atras(10_000), agora), "agora");
  assert.equal(formatarRelativo(atras(5 * 60_000), agora), "há 5 minutos");
  assert.equal(formatarRelativo(atras(3 * 3_600_000), agora), "há 3 horas");
  assert.equal(formatarRelativo(atras(24 * 3_600_000), agora), "ontem");
  // numeric: "auto" dá nomes a 1 e 2 dias, que é como se fala.
  assert.equal(formatarRelativo(atras(2 * 24 * 3_600_000), agora), "anteontem");
  assert.equal(formatarRelativo(atras(3 * 24 * 3_600_000), agora), "há 3 dias");
});

test("passado distante mostra a data em vez de relativo", () => {
  const agora = new Date("2026-10-13T12:00:00.000Z");
  const antigo = new Date("2026-01-05T12:00:00.000Z").toISOString();
  assert.equal(formatarRelativo(antigo, agora), "05/01/2026");
});

test("lista sem atividade diz isso, não um travessão", () => {
  const agora = new Date("2026-10-13T12:00:00.000Z");
  assert.equal(ultimaAtividade(null, agora), "Sem atividade");
  assert.equal(
    ultimaAtividade(new Date(agora.getTime() - 3 * 24 * 3_600_000).toISOString(), agora),
    "há 3 dias",
  );
});
