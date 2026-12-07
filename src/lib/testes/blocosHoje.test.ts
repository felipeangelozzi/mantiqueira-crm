import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BLOCOS_DA_HOJE,
  VISAO_PADRAO,
  blocosVisiveis,
  lerVisaoDoDia,
  mostraDeQuem,
  responsavelDaVisao,
  separarParados,
  temBloco,
  valorDaVisao,
} from "../blocosHoje.ts";
import { AREAS, type Area, type MotivoAtencao } from "../rotulos.ts";

/** Permite só as áreas listadas. */
function so(...areas: Area[]) {
  return (area: Area) => areas.includes(area);
}

const TUDO = () => true;
const NADA = () => false;

/* ------------------------------------------------------------- Blocos */

test("todo bloco declara uma área que existe, ou nenhuma", () => {
  for (const bloco of BLOCOS_DA_HOJE) {
    if (bloco.area === null) continue;
    assert.ok(AREAS.includes(bloco.area), `${bloco.chave} aponta para ${bloco.area}`);
  }
});

test("a chave de cada bloco é única", () => {
  const chaves = BLOCOS_DA_HOJE.map((b) => b.chave);
  assert.equal(new Set(chaves).size, chaves.length);
});

test("quem alcança tudo vê todos os blocos, na ordem da tela", () => {
  assert.deepEqual(
    blocosVisiveis(TUDO).map((b) => b.chave),
    ["recados", "tarefas", "negocios", "parados", "pendencias"],
  );
});

test("os parados vêm depois de tarefas e de negócios, nunca antes", () => {
  // É o ponto da ADM-72: o bloco existe para informar, não para disputar a
  // frente da tela com o que pede decisão hoje.
  const ordem = BLOCOS_DA_HOJE.map((b) => b.chave);
  assert.ok(ordem.indexOf("parados") > ordem.indexOf("tarefas"));
  assert.ok(ordem.indexOf("parados") > ordem.indexOf("negocios"));
});

test("quem não alcança nada ainda vê os blocos sem área", () => {
  // Recados e pendências não pertencem a área nenhuma: recado é comunicação
  // do Super Admin, e pendências é um atalho que já chega filtrado.
  assert.deepEqual(
    blocosVisiveis(NADA).map((b) => b.chave),
    ["recados", "pendencias"],
  );
});

test("o João, sem prospecção, vê tarefas e negócios", () => {
  const permite = so("hoje", "negocios", "tarefas", "propostas", "empresas", "contatos");
  const chaves = blocosVisiveis(permite).map((b) => b.chave);
  assert.deepEqual(chaves, ["recados", "tarefas", "negocios", "parados", "pendencias"]);
});

test("sem a área tarefas, o bloco de tarefas some", () => {
  const permite = so("hoje", "negocios");
  assert.equal(temBloco("tarefas", permite), false);
  assert.equal(temBloco("negocios", permite), true);
  assert.equal(temBloco("recados", permite), true);
});

test("sem a área negocios, os parados somem junto com os negócios", () => {
  // Os dois blocos saem da mesma `vw_negocios_atencao`: um sem o outro seria
  // mostrar o prazo da etapa a quem não alcança o funil.
  const permite = so("hoje", "tarefas");
  assert.equal(temBloco("negocios", permite), false);
  assert.equal(temBloco("parados", permite), false);
});

/* --------------------------------------------- Os parados à parte */

/** Grupos como a `vw_negocios_atencao` entrega, na ordem da consulta. */
function grupo(motivo: MotivoAtencao, quantos: number) {
  return {
    motivo,
    negocios: Array.from({ length: quantos }, (_, i) => ({ id: `${motivo}-${i}` })),
  };
}

test("o grupo dos parados sai do bloco de atenção, e os outros ficam", () => {
  const { atencao, parados } = separarParados([
    grupo("sem_tarefa", 2),
    grupo("parado", 4),
    grupo("fecha_semana", 1),
  ]);

  assert.deepEqual(
    atencao.map((g) => g.motivo),
    ["sem_tarefa", "fecha_semana"],
  );
  assert.deepEqual(
    parados.map((g) => g.motivo),
    ["parado"],
  );
});

test("separar não perde nem inventa negócio nenhum", () => {
  // O ajuste é de apresentação: a mesma linha que entrou tem de sair.
  const entrada = [grupo("sem_tarefa", 2), grupo("parado", 4), grupo("fecha_semana", 1)];
  const { atencao, parados } = separarParados(entrada);

  const conta = (gs: { negocios: unknown[] }[]) =>
    gs.reduce((soma, g) => soma + g.negocios.length, 0);

  assert.equal(conta(atencao) + conta(parados), conta(entrada));
  assert.equal(conta(parados), 4);
});

test("a ordem de urgência dos que sobram é preservada", () => {
  // `negociosQuePedemAtencao` já entrega na ordem certa, e separar não
  // reordena: sem próximo passo continua antes de fecham esta semana.
  const { atencao } = separarParados([grupo("sem_tarefa", 1), grupo("fecha_semana", 1)]);
  assert.deepEqual(
    atencao.map((g) => g.motivo),
    ["sem_tarefa", "fecha_semana"],
  );
});

test("sem parados, o bloco recolhido fica vazio e o de atenção inteiro", () => {
  const { atencao, parados } = separarParados([grupo("sem_tarefa", 3)]);
  assert.equal(parados.length, 0);
  assert.equal(atencao.length, 1);
});

test("só parados: o bloco de atenção fica vazio, e é ele que mostra o vazio", () => {
  const { atencao, parados } = separarParados([grupo("parado", 5)]);
  assert.equal(atencao.length, 0);
  assert.equal(parados[0].negocios.length, 5);
});

test("nada vindo do banco não vira grupo nenhum", () => {
  const { atencao, parados } = separarParados([]);
  assert.deepEqual(atencao, []);
  assert.deepEqual(parados, []);
});

/* ------------------------------------------------- O seletor do dia */

test("quem não é Super Admin cai sempre em `meu`", () => {
  assert.deepEqual(lerVisaoDoDia("time", false), VISAO_PADRAO);
  assert.deepEqual(lerVisaoDoDia("algum-id", false), VISAO_PADRAO);
  assert.deepEqual(lerVisaoDoDia(null, false), VISAO_PADRAO);
});

test("Super Admin escolhe entre o próprio dia e o do time, e nada mais", () => {
  assert.deepEqual(lerVisaoDoDia(null, true), { tipo: "meu" });
  assert.deepEqual(lerVisaoDoDia("", true), { tipo: "meu" });
  assert.deepEqual(lerVisaoDoDia("meu", true), { tipo: "meu" });
  assert.deepEqual(lerVisaoDoDia("time", true), { tipo: "time" });
});

test("id de pessoa num link antigo vira `meu`, e não um terceiro estado", () => {
  // O filtro por pessoa saiu em 21/10/2026. Link guardado não pode deixar a
  // tela num estado que ela não sabe mais desenhar.
  assert.deepEqual(lerVisaoDoDia("u-123", true), VISAO_PADRAO);
  assert.deepEqual(lerVisaoDoDia("  ", true), VISAO_PADRAO);
});

test("o valor do seletor volta igual ao que entrou", () => {
  assert.equal(valorDaVisao({ tipo: "meu" }), "meu");
  assert.equal(valorDaVisao({ tipo: "time" }), "time");
});

test("`time` não filtra por responsável; `meu` filtra por mim", () => {
  assert.equal(responsavelDaVisao({ tipo: "time" }, "eu"), null);
  assert.equal(responsavelDaVisao({ tipo: "meu" }, "eu"), "eu");
});

test("sem id de usuário, `meu` não vira `time` por acidente", () => {
  // null aqui quer dizer "sem sessão", e não "todo mundo". A regra de linha
  // continua decidindo, mas a tela não deve pedir o time sem querer.
  assert.equal(responsavelDaVisao({ tipo: "meu" }, null), null);
});

test("de quem é cada item só aparece no dia do time", () => {
  assert.equal(mostraDeQuem({ tipo: "meu" }), false);
  assert.equal(mostraDeQuem({ tipo: "time" }), true);
});
