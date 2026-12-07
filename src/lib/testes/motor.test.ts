import assert from "node:assert/strict";
import { test } from "node:test";
import {
  dentroDaJanela,
  ehDiaUtil,
  haQuantoTempo,
  horaCurta,
  momentoSP,
  proximaExecucao,
  proximoDiaUtil,
  rotuloDoAviso,
} from "../motor.ts";

// 14/10/2026 é uma quarta-feira.
const QUARTA = "2026-10-14";
const SABADO = "2026-10-17";
const DOMINGO = "2026-10-18";
const FINADOS = new Set(["2026-11-02"]);

test("o fuso de São Paulo manda, não o do servidor", () => {
  // 14/10 às 02:00 UTC ainda é dia 13 em São Paulo (UTC-3).
  const momento = momentoSP(new Date("2026-10-14T02:00:00Z"));
  assert.equal(momento.dia, "2026-10-13");
  assert.equal(momento.minutos, 23 * 60);
});

test("dia útil é de segunda a sexta, fora dos feriados", () => {
  assert.equal(ehDiaUtil(QUARTA, new Set()), true);
  assert.equal(ehDiaUtil(SABADO, new Set()), false);
  assert.equal(ehDiaUtil(DOMINGO, new Set()), false);
  assert.equal(ehDiaUtil("2026-11-02", FINADOS), false);
});

test("o próximo dia útil pula fim de semana e feriado", () => {
  assert.equal(proximoDiaUtil("2026-10-16", new Set()), "2026-10-19"); // sexta → segunda
  // 2026-11-02 é segunda e feriado: de sexta 30/10 vai para terça 03/11.
  assert.equal(proximoDiaUtil("2026-10-30", FINADOS), "2026-11-03");
});

test("a janela vai de 8h30 a 17h30 em dia útil", () => {
  const dentro = { dia: QUARTA, minutos: 10 * 60, diaDaSemana: 3 };
  const cedo = { dia: QUARTA, minutos: 8 * 60, diaDaSemana: 3 };
  const tarde = { dia: QUARTA, minutos: 18 * 60, diaDaSemana: 3 };
  const fimDeSemana = { dia: SABADO, minutos: 10 * 60, diaDaSemana: 6 };

  assert.equal(dentroDaJanela(dentro), true);
  assert.equal(dentroDaJanela(cedo), false);
  assert.equal(dentroDaJanela(tarde), false);
  assert.equal(dentroDaJanela(fimDeSemana), false);
});

test("a próxima execução é o próximo múltiplo de 15 min", () => {
  const proxima = proximaExecucao({ dia: QUARTA, minutos: 10 * 60 + 38, diaDaSemana: 3 });
  assert.equal(proxima.hora, "10h45");
  assert.equal(proxima.outroDia, false);
});

test("antes da janela, a próxima execução é às 8h30 do mesmo dia", () => {
  const proxima = proximaExecucao({ dia: QUARTA, minutos: 7 * 60, diaDaSemana: 3 });
  assert.equal(proxima.hora, "8h30");
  assert.equal(proxima.dia, QUARTA);
  assert.equal(proxima.outroDia, false);
});

test("depois da janela, a próxima execução é no próximo dia útil", () => {
  const proxima = proximaExecucao({ dia: "2026-10-16", minutos: 18 * 60, diaDaSemana: 5 });
  assert.equal(proxima.dia, "2026-10-19");
  assert.equal(proxima.hora, "8h30");
  assert.equal(proxima.outroDia, true);
});

test("em feriado a próxima execução cai no dia útil seguinte", () => {
  const proxima = proximaExecucao(
    { dia: "2026-11-02", minutos: 10 * 60, diaDaSemana: 1 },
    FINADOS,
  );
  assert.equal(proxima.dia, "2026-11-03");
  assert.equal(proxima.outroDia, true);
});

test("17h30 ainda cabe, 17h31 já não", () => {
  const ultima = proximaExecucao({ dia: QUARTA, minutos: 17 * 60 + 20, diaDaSemana: 3 });
  assert.equal(ultima.hora, "17h30");
  assert.equal(ultima.outroDia, false);

  const passou = proximaExecucao({ dia: QUARTA, minutos: 17 * 60 + 31, diaDaSemana: 3 });
  assert.equal(passou.outroDia, true);
});

test("a hora curta segue o formato das telas", () => {
  assert.equal(horaCurta(8 * 60 + 30), "8h30");
  assert.equal(horaCurta(17 * 60 + 30), "17h30");
  assert.equal(horaCurta(10 * 60), "10h");
  assert.equal(horaCurta(9 * 60 + 5), "9h05");
});

test("os avisos viram o texto do handoff", () => {
  assert.equal(rotuloDoAviso("ja_passou"), "Já passou por esta sequência");
  assert.equal(
    rotuloDoAviso("outra_sequencia:molPay · Revendas de pneus"),
    "Está em outra sequência ativa: molPay · Revendas de pneus",
  );
  assert.equal(rotuloDoAviso("saiu_da_lista"), "Saiu da lista");
  assert.equal(rotuloDoAviso("variavel_vazia:nome"), "Variável vazia: nome");
});

test("aviso desconhecido não quebra a tela", () => {
  assert.equal(rotuloDoAviso("algo_novo"), "algo_novo");
  assert.equal(rotuloDoAviso("algo_novo:detalhe"), "algo_novo: detalhe");
});

test("o dia começa à meia-noite de São Paulo, não à de UTC", async () => {
  const { inicioDoDiaSP } = await import("../motor.ts");
  // 14/10 às 02:00 UTC é 13/10 às 23h em São Paulo: o dia começou às 03:00 UTC
  // do dia 13.
  assert.equal(
    inicioDoDiaSP(new Date("2026-10-14T02:00:00Z")).toISOString(),
    "2026-10-13T03:00:00.000Z",
  );
  assert.equal(
    inicioDoDiaSP(new Date("2026-10-14T15:30:00Z")).toISOString(),
    "2026-10-14T03:00:00.000Z",
  );
});

test("a fila mostra quem tem aviso primeiro, depois os erros", async () => {
  const { ordenarFila } = await import("../motor.ts");

  const fila = [
    { id: "normal", status: "pendente", avisos: [], criado_em: "1" },
    { id: "erro", status: "erro", avisos: [], criado_em: "2" },
    { id: "aviso", status: "pendente", avisos: ["ja_passou"], criado_em: "3" },
    { id: "normal2", status: "pendente", avisos: null, criado_em: "0" },
  ];

  assert.deepEqual(
    ordenarFila(fila).map((i) => i.id),
    ["aviso", "erro", "normal2", "normal"],
  );
});

test("ordenarFila não mexe na lista original", async () => {
  const { ordenarFila } = await import("../motor.ts");
  const fila = [
    { id: "a", status: "pendente", avisos: [], criado_em: "1" },
    { id: "b", status: "pendente", avisos: ["saiu_da_lista"], criado_em: "2" },
  ];

  ordenarFila(fila);
  assert.deepEqual(
    fila.map((i) => i.id),
    ["a", "b"],
  );
});

test("há quanto tempo foi a última execução", () => {
  const agora = new Date("2026-10-14T13:00:00Z");
  assert.equal(haQuantoTempo("2026-10-14T12:54:00Z", agora), "há 6 min");
  assert.equal(haQuantoTempo("2026-10-14T12:59:40Z", agora), "agora");
  assert.equal(haQuantoTempo("2026-10-14T10:00:00Z", agora), "há 3 h");
  assert.equal(haQuantoTempo(null, agora), "sem execução ainda");
});
