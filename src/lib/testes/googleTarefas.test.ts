import assert from "node:assert/strict";
import { test } from "node:test";
import {
  avisoAntesDeConectar,
  diaEmSaoPaulo,
  diaSeguinte,
  marcaDaConclusao,
  mensagemDoRetornoDoTarefas,
  mesEmSaoPaulo,
  precisaReconectar,
  resumoDoAtraso,
  tempoDesde,
  type StatusGoogleTarefas,
} from "../googleTarefas.ts";
import {
  listarTarefasConcluidasParams,
  pontualidadeTarefasParams,
} from "../mcp/parametros.ts";

const STATUS: StatusGoogleTarefas = {
  email: "felipe@orbitasolutions.com.br",
  conectado: true,
  temPermissao: true,
  listaCriada: true,
  ultimaSincronizacao: null,
  erro: null,
  sincronizadas: 31,
  comErro: 0,
  pendentes: 0,
  abertas: 31,
  abertasVencidas: 30,
};

test("o aviso antes de conectar diz quantas sobem e quantas estão atrasadas", () => {
  assert.equal(
    avisoAntesDeConectar(31, 30),
    "31 tarefas abertas vão para a lista Mantiqueira, incluindo 30 atrasadas.",
  );
  assert.equal(avisoAntesDeConectar(1, 0), "1 tarefa aberta vai para a lista Mantiqueira.");
  assert.match(avisoAntesDeConectar(0, 0), /não tem tarefas abertas/);
});

test("acesso expirado ou sem a permissão do Tarefas pede para reconectar", () => {
  assert.equal(precisaReconectar(null), false);
  assert.equal(precisaReconectar(STATUS), false);
  assert.equal(precisaReconectar({ ...STATUS, erro: "acesso_expirado" }), true);
  assert.equal(precisaReconectar({ ...STATUS, erro: "sem_permissao" }), true);
  assert.equal(precisaReconectar({ ...STATUS, temPermissao: false }), true);
  // Erro passageiro do Google não é motivo para reautorizar.
  assert.equal(precisaReconectar({ ...STATUS, erro: "falha" }), false);
});

test("a última sincronização aparece em tempo relativo", () => {
  const agora = new Date("2026-11-30T12:00:00Z");
  assert.equal(tempoDesde(null, agora), "ainda não sincronizou");
  assert.equal(tempoDesde("2026-11-30T11:59:40Z", agora), "agora há pouco");
  assert.equal(tempoDesde("2026-11-30T11:57:00Z", agora), "há 3 min");
  assert.equal(tempoDesde("2026-11-30T09:00:00Z", agora), "há 3 h");
  assert.equal(tempoDesde("2026-11-29T11:00:00Z", agora), "há 1 dia");
});

test("a volta do Google vira frase", () => {
  assert.deepEqual(mensagemDoRetornoDoTarefas("conectado", "", "31"), {
    tom: "acento",
    texto: "Google Tarefas conectado. Enviando 31 tarefas para a lista Mantiqueira.",
  });
  assert.equal(mensagemDoRetornoDoTarefas("erro", "sem_permissao_tarefas", "")?.tom, "erro");
  assert.match(
    mensagemDoRetornoDoTarefas("erro", "sem_permissao_tarefas", "")?.texto ?? "",
    /marque a caixa/,
  );
  assert.equal(mensagemDoRetornoDoTarefas("", "", ""), null);
});

test("a marca da conclusão segue o padrão do via Claude", () => {
  assert.equal(marcaDaConclusao("google_tarefas"), "via Google Tarefas");
  assert.equal(marcaDaConclusao("claude"), "via Claude");
  assert.equal(marcaDaConclusao("app"), null);
  assert.equal(marcaDaConclusao(null), null);
});

test("o atraso do mês arredonda e compara com a meta de 10%", () => {
  assert.deepEqual(resumoDoAtraso({ venceram: 40, atrasadas: 4, pct: 10 }), {
    valor: "10%",
    detalhe: "meta 10% · 4 de 40 tarefas que venceram",
    dentroDaMeta: true,
  });
  assert.equal(resumoDoAtraso({ venceram: 31, atrasadas: 30, pct: 96.8 }).dentroDaMeta, false);
  assert.equal(resumoDoAtraso({ venceram: 31, atrasadas: 30, pct: 96.8 }).valor, "97%");
});

test("datas de São Paulo: tarefa às 23h30 continua no mesmo dia", () => {
  // 24/11 23h30 em SP é 25/11 02h30 em UTC.
  assert.equal(diaEmSaoPaulo(new Date("2026-11-25T02:30:00Z")), "2026-11-24");
  assert.equal(diaEmSaoPaulo(new Date("2026-11-24T03:15:00Z")), "2026-11-24");
  assert.equal(mesEmSaoPaulo(new Date("2026-12-01T02:00:00Z")), "2026-11");
  assert.equal(diaSeguinte("2026-11-30"), "2026-12-01");
});

test("MCP: listar_tarefas_concluidas aceita só as três origens e datas AAAA-MM-DD", () => {
  assert.equal(listarTarefasConcluidasParams.safeParse({ via: "google_tarefas" }).success, true);
  assert.equal(listarTarefasConcluidasParams.safeParse({ via: "email" }).success, false);
  assert.equal(listarTarefasConcluidasParams.safeParse({ desde: "30/11/2026" }).success, false);
  assert.equal(listarTarefasConcluidasParams.parse({}).limite, 20);
});

test("MCP: pontualidade_tarefas aceita o mês como AAAA-MM", () => {
  assert.equal(pontualidadeTarefasParams.safeParse({ mes: "2026-11" }).success, true);
  assert.equal(pontualidadeTarefasParams.safeParse({ mes: "11/2026" }).success, false);
});
