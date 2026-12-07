import assert from "node:assert/strict";
import { test } from "node:test";
import {
  apenasVencidasEHoje,
  ordenarTarefas,
  proximaTarefaPadrao,
} from "../tarefas.ts";
import { situacaoDaTarefa, TIPO_ATIVIDADE } from "../rotulos.ts";
import {
  COR_PADRAO,
  CORES_DE_TAREFA,
  ICONE_PADRAO,
  ehCorValida,
  nomeDoTipo,
  ordenarTiposDeTarefa,
  tipoNaTela,
  tiposAtivos,
  validarTipoDeTarefa,
} from "../tiposTarefa.ts";

/**
 * As datas abaixo são instantes UTC. Em São Paulo (UTC-3), "2026-10-16T12:00Z"
 * é dia 16 às 9h, que é o horário padrão da tarefa.
 */
const DIA_16_9H = "2026-10-16T12:00:00Z";
const DIA_16_15H = "2026-10-16T18:00:00Z";
const DIA_17_9H = "2026-10-17T12:00:00Z";

function tarefa(extra: Record<string, unknown> = {}) {
  return {
    titulo: "Tarefa",
    vencida: false,
    vence_em: DIA_16_9H,
    rap: 0,
    ...extra,
  };
}

/* ------------------------------------------------ Ordem: vencidas antes */

test("vencida vem antes de tudo, mesmo valendo menos", () => {
  const ordenadas = ordenarTarefas([
    tarefa({ titulo: "Nova e cara", rap: 120_000, vence_em: DIA_16_9H }),
    tarefa({ titulo: "Vencida e barata", vencida: true, vence_em: DIA_16_9H }),
  ]);

  assert.deepEqual(
    ordenadas.map((t) => t.titulo),
    ["Vencida e barata", "Nova e cara"],
  );
});

test("entre vencidas, a mais antiga vem antes", () => {
  const ordenadas = ordenarTarefas([
    tarefa({ titulo: "Dia 17", vencida: true, vence_em: DIA_17_9H }),
    tarefa({ titulo: "Dia 16", vencida: true, vence_em: DIA_16_9H }),
  ]);

  assert.deepEqual(
    ordenadas.map((t) => t.titulo),
    ["Dia 16", "Dia 17"],
  );
});

/* ------------------------------------------------------ Ordem: por data */

test("dia mais próximo vem antes, independente do valor", () => {
  const ordenadas = ordenarTarefas([
    tarefa({ titulo: "Dia 17, R$ 9.000", vence_em: DIA_17_9H, rap: 9000 }),
    tarefa({ titulo: "Dia 16, R$ 100", vence_em: DIA_16_9H, rap: 100 }),
  ]);

  assert.deepEqual(
    ordenadas.map((t) => t.titulo),
    ["Dia 16, R$ 100", "Dia 17, R$ 9.000"],
  );
});

test("tarefa sem data cai no fim da lista", () => {
  const ordenadas = ordenarTarefas([
    tarefa({ titulo: "Sem data", vence_em: null }),
    tarefa({ titulo: "Com data", vence_em: DIA_17_9H }),
  ]);

  assert.deepEqual(
    ordenadas.map((t) => t.titulo),
    ["Com data", "Sem data"],
  );
});

/* ----------------------------------------------------- Ordem: por valor */

test("no mesmo dia, o negócio de maior Receita Anual Potencial vem antes", () => {
  const ordenadas = ordenarTarefas([
    tarefa({ titulo: "Ganho 3.600", vence_em: DIA_16_15H, rap: 3600 }),
    tarefa({ titulo: "Ganho 14.400", vence_em: DIA_16_9H, rap: 14_400 }),
  ]);

  assert.deepEqual(
    ordenadas.map((t) => t.titulo),
    ["Ganho 14.400", "Ganho 3.600"],
  );
});

test("a ordem é pela Receita Anual Potencial, não pelo mensal do negócio", () => {
  // O de mensal menor ganha, porque tem uma cobrança única alta no ano.
  const ordenadas = ordenarTarefas([
    tarefa({ titulo: "Mensal alto", rap: 24_000 }),
    tarefa({ titulo: "Único alto", rap: 80_000 }),
  ]);

  assert.deepEqual(
    ordenadas.map((t) => t.titulo),
    ["Único alto", "Mensal alto"],
  );
});

test("tarefa de negócio sem valor calculado cai depois das que têm", () => {
  const ordenadas = ordenarTarefas([
    tarefa({ titulo: "Sem valor", rap: null }),
    tarefa({ titulo: "Com valor", rap: 10 }),
  ]);

  assert.deepEqual(
    ordenadas.map((t) => t.titulo),
    ["Com valor", "Sem valor"],
  );
});

test("mesmo dia, mesmo valor: o horário manda", () => {
  const ordenadas = ordenarTarefas([
    tarefa({ titulo: "15h", vence_em: DIA_16_15H }),
    tarefa({ titulo: "9h", vence_em: DIA_16_9H }),
  ]);

  assert.deepEqual(
    ordenadas.map((t) => t.titulo),
    ["9h", "15h"],
  );
});

test("dia, valor e horário iguais: o título desempata e a ordem é estável", () => {
  const entrada = [
    tarefa({ titulo: "Zebra" }),
    tarefa({ titulo: "Abacaxi" }),
  ];
  const uma = ordenarTarefas(entrada).map((t) => t.titulo);
  const outra = ordenarTarefas(entrada).map((t) => t.titulo);

  assert.deepEqual(uma, ["Abacaxi", "Zebra"]);
  assert.deepEqual(uma, outra);
});

test("ordenar não mexe na lista que recebeu", () => {
  const entrada = [tarefa({ titulo: "B" }), tarefa({ titulo: "A" })];
  ordenarTarefas(entrada);
  assert.deepEqual(
    entrada.map((t) => t.titulo),
    ["B", "A"],
  );
});

/* --------------------------------------- Corte da seção Tarefas em Hoje */

test("a tela Hoje mostra só o que está vencido e o que vence hoje", () => {
  const doDia = apenasVencidasEHoje([
    tarefa({ titulo: "Vencida", vencida: true, hoje: false }),
    tarefa({ titulo: "Hoje", vencida: false, hoje: true }),
    tarefa({ titulo: "Semana que vem", vencida: false, hoje: false }),
  ]);

  assert.deepEqual(
    doDia.map((t) => t.titulo),
    ["Vencida", "Hoje"],
  );
});

test("vencida que também é de hoje entra uma vez só", () => {
  const doDia = apenasVencidasEHoje([
    tarefa({ titulo: "Venceu hoje de manhã", vencida: true, hoje: true }),
  ]);

  assert.equal(doDia.length, 1);
});

test("coluna nula da view conta como futura e fica fora da tela Hoje", () => {
  const doDia = apenasVencidasEHoje([
    tarefa({ titulo: "Sem marca", vencida: null, hoje: null }),
    tarefa({ titulo: "Sem as colunas" }),
  ]);

  assert.deepEqual(doDia, []);
});

test("o corte não mexe na lista que recebeu", () => {
  const entrada = [
    tarefa({ titulo: "Hoje", hoje: true }),
    tarefa({ titulo: "Futura" }),
  ];
  apenasVencidasEHoje(entrada);
  assert.equal(entrada.length, 2);
});

test("cortar e ordenar juntos: vencida primeiro, futura fora", () => {
  // É o que a tela Hoje faz: a consulta corta, a lista ordena.
  const naTela = ordenarTarefas(
    apenasVencidasEHoje([
      tarefa({ titulo: "Futura e cara", rap: 900_000, vence_em: DIA_17_9H }),
      tarefa({ titulo: "Hoje, R$ 3.600", hoje: true, rap: 3600 }),
      tarefa({ titulo: "Vencida", vencida: true, vence_em: DIA_16_9H }),
      tarefa({ titulo: "Hoje, R$ 108.000", hoje: true, rap: 108_000 }),
    ]),
  );

  assert.deepEqual(
    naTela.map((t) => t.titulo),
    ["Vencida", "Hoje, R$ 108.000", "Hoje, R$ 3.600"],
  );
});

/* ------------------------------------------------ Data e hora sugeridas */

test("a tarefa nova cai no próximo dia útil às 9h", () => {
  // Quinta, 15/10/2026, 14h em São Paulo.
  const quinta = new Date("2026-10-15T17:00:00Z");
  assert.equal(proximaTarefaPadrao(quinta), "2026-10-16T09:00");
});

test("sexta joga a tarefa para segunda, pulando o fim de semana", () => {
  const sexta = new Date("2026-10-16T17:00:00Z");
  assert.equal(proximaTarefaPadrao(sexta), "2026-10-19T09:00");
});

test("feriado no caminho também é pulado", () => {
  const quinta = new Date("2026-10-15T17:00:00Z");
  const feriados = new Set(["2026-10-16", "2026-10-19"]);
  assert.equal(proximaTarefaPadrao(quinta, feriados), "2026-10-20T09:00");
});

/* ---------------------------------------------------------- Situação */

test("vencida ganha de hoje, e sem as duas a tarefa é futura", () => {
  assert.equal(situacaoDaTarefa({ vencida: true, hoje: true }), "vencida");
  assert.equal(situacaoDaTarefa({ vencida: false, hoje: true }), "hoje");
  assert.equal(situacaoDaTarefa({ vencida: false, hoje: false }), "futura");
  assert.equal(situacaoDaTarefa({}), "futura");
});

/* ------------------------------------- Tipos de tarefa (tarefa_tipos) */

const TIPOS = [
  { id: "1", chave: "whatsapp", nome: "WhatsApp", icone: "message-circle", cor: "#2FA37A", ordem: 40, ativo: true, sistema: true },
  { id: "2", chave: "ligacao", nome: "Ligação", icone: "phone", cor: "#3B5BFD", ordem: 10, ativo: true, sistema: true },
  { id: "3", chave: "visita", nome: "Visita", icone: "map-pin", cor: "#E2673C", ordem: 40, ativo: false, sistema: false },
];

test("os tipos aparecem pela ordem do cadastro e, no empate, pelo nome", () => {
  const ordem = ordenarTiposDeTarefa(TIPOS).map((t) => t.chave);
  assert.deepEqual(ordem, ["ligacao", "visita", "whatsapp"]);
});

test("o seletor de tarefa nova só oferece tipo ativo", () => {
  assert.deepEqual(tiposAtivos(TIPOS).map((t) => t.chave), ["whatsapp", "ligacao"]);
});

test("tipo cadastrado mostra o nome, o ícone e a cor do cadastro", () => {
  const tipo = tipoNaTela(TIPOS, "ligacao");
  assert.equal(tipo.nome, "Ligação");
  assert.equal(tipo.icone, "phone");
  assert.equal(tipo.conhecido, true);
});

test("tipo inativado continua com nome na tarefa antiga", () => {
  assert.equal(nomeDoTipo(TIPOS, "visita"), "Visita");
});

test("registro do sistema e tipo excluído não somem da tela", () => {
  assert.equal(tipoNaTela(TIPOS, "nota").nome, TIPO_ATIVIDADE.nota);
  assert.equal(tipoNaTela(TIPOS, "tarefa").nome, "Tarefa");
  const excluido = tipoNaTela(TIPOS, "demo");
  assert.equal(excluido.nome, "demo");
  assert.equal(excluido.icone, ICONE_PADRAO);
  assert.equal(excluido.conhecido, false);
  assert.equal(tipoNaTela(TIPOS, null).nome, "Tarefa");
});

test("validação do cadastro: nome obrigatório, cor da paleta", () => {
  assert.equal(validarTipoDeTarefa({ nome: "  ", icone: "", cor: "" }).ok, false);
  assert.equal(validarTipoDeTarefa({ nome: "Visita", icone: "", cor: "azul" }).ok, false);
  const ok = validarTipoDeTarefa({ nome: " Visita ", icone: "", cor: "" });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.tipo.nome, "Visita");
    assert.equal(ok.tipo.icone, ICONE_PADRAO);
    assert.equal(ok.tipo.cor, COR_PADRAO);
  }
});

test("a paleta de cores não usa as cores de estado nem o Azul Órbita", () => {
  const cores = CORES_DE_TAREFA.map((c) => c.valor.toUpperCase());
  assert.equal(cores.includes("#1F8FFF"), false);
  for (const c of cores) assert.equal(ehCorValida(c), true, c);
});
