import assert from "node:assert/strict";
import { test } from "node:test";
import {
  aplicarVariaveis,
  assuntoAnterior,
  assuntoExibido,
  assuntoParaGravar,
  diasAcumulados,
  duracaoEmDias,
  motivosParaNaoAtivar,
  primeiroNome,
  renumerar,
  variaveisVazias,
} from "../sequencia.ts";

const FUNIL = [
  { ordem: 1, espera_dias: 0, assunto: "quem financia a sua revenda?", corpo: "a", tipo_envio: "novo" },
  { ordem: 2, espera_dias: 3, assunto: "", corpo: "b", tipo_envio: "resposta" },
  { ordem: 3, espera_dias: 4, assunto: "", corpo: "c", tipo_envio: "resposta" },
  { ordem: 4, espera_dias: 7, assunto: "", corpo: "d", tipo_envio: "resposta" },
];

test("o dia de cada etapa é a soma das esperas, começando no zero", () => {
  assert.deepEqual(diasAcumulados(FUNIL), [0, 3, 7, 14]);
  assert.equal(duracaoEmDias(FUNIL), 14);
});

test("a espera da etapa 1 não conta, mesmo se vier preenchida", () => {
  const comEspera = [{ ...FUNIL[0], espera_dias: 5 }, FUNIL[1]];
  assert.deepEqual(diasAcumulados(comEspera), [0, 3]);
});

test("resposta mostra Re: com o assunto do último novo e-mail", () => {
  assert.equal(assuntoExibido(FUNIL, 1), "Re: quem financia a sua revenda?");
  // Resposta depois de resposta continua no mesmo assunto.
  assert.equal(assuntoExibido(FUNIL, 3), "Re: quem financia a sua revenda?");
});

test("um novo e-mail no meio vira o assunto das respostas seguintes", () => {
  const misto = [
    FUNIL[0],
    { ...FUNIL[1], tipo_envio: "novo", assunto: "o boleto que não volta" },
    FUNIL[2],
  ];
  assert.equal(assuntoExibido(misto, 1), "o boleto que não volta");
  assert.equal(assuntoExibido(misto, 2), "Re: o boleto que não volta");
  assert.equal(assuntoAnterior(misto, 2), "o boleto que não volta");
});

test("a etapa 1 é sempre novo e-mail, mesmo marcada como resposta", () => {
  const torta = [{ ...FUNIL[0], tipo_envio: "resposta" }];
  assert.equal(assuntoExibido(torta, 0), "quem financia a sua revenda?");
  assert.equal(renumerar(torta)[0].tipo_envio, "novo");
});

test("renumerar fecha os buracos da ordem", () => {
  const comBuraco = [
    { ordem: 1, tipo_envio: "novo" },
    { ordem: 5, tipo_envio: "resposta" },
    { ordem: 9, tipo_envio: "resposta" },
  ];
  assert.deepEqual(
    renumerar(comBuraco).map((e) => e.ordem),
    [1, 2, 3],
  );
});

test("o banco guarda assunto vazio na etapa de resposta", () => {
  assert.equal(assuntoParaGravar(FUNIL[0], 0), "quem financia a sua revenda?");
  assert.equal(assuntoParaGravar({ assunto: "sobra", tipo_envio: "resposta" }, 1), "");
});

test("variáveis usam o primeiro nome e a empresa do contato", () => {
  const contato = { nome: "Marcelo Antunes", empresa: "Antunes Autopeças", cargo: "" };
  assert.equal(primeiroNome("Marcelo Antunes"), "Marcelo");
  assert.equal(
    aplicarVariaveis("Oi {Nome}, tudo bem na {Empresa}?", contato),
    "Oi Marcelo, tudo bem na Antunes Autopeças?",
  );
});

test("variável sem valor fica visível e é apontada", () => {
  const contato = { nome: "Marcelo", empresa: "Antunes", cargo: "" };
  assert.equal(aplicarVariaveis("Olá {Cargo}", contato), "Olá {Cargo}");
  assert.deepEqual(variaveisVazias("{Nome} {Cargo}", contato), ["cargo"]);
});

test("os motivos de não ativar apontam a etapa certa", () => {
  const motivos = motivosParaNaoAtivar({
    temLista: false,
    temContaConectada: false,
    etapas: [
      { assunto: "oi", corpo: "texto", tipo_envio: "novo" },
      { assunto: "", corpo: "", tipo_envio: "novo" },
    ],
  });

  assert.ok(motivos.includes("Escolha uma lista."));
  assert.ok(motivos.includes("Conecte uma conta de envio."));
  assert.ok(motivos.includes("A etapa 2 está sem assunto."));
  assert.ok(motivos.includes("A etapa 2 está sem corpo."));
});

/* ----------------------------------------------------------------- Funil */

const INSCRICOES = [
  { id: "a", status: "ativa", passo_atual: 1, proximo_envio_em: "2026-10-16" },
  { id: "b", status: "pausada", passo_atual: 1, proximo_envio_em: "2026-10-15" },
  { id: "c", status: "ativa", passo_atual: 2, proximo_envio_em: "2026-10-17" },
  { id: "d", status: "concluida", passo_atual: 4, proximo_envio_em: null },
  { id: "e", status: "respondeu", passo_atual: 2, ultimo_envio_em: "2026-10-12" },
  { id: "f", status: "erro", passo_atual: 1, ultimo_envio_em: "2026-10-11" },
  // Não entram no funil:
  { id: "g", status: "ativa", passo_atual: 0, proximo_envio_em: "2026-10-15" },
  { id: "h", status: "descadastrou", passo_atual: 2 },
  { id: "i", status: "cancelada", passo_atual: 3 },
];

test("o funil tem uma coluna por toque, mais Respondeu e Erro", async () => {
  const { montarFunil } = await import("../sequencia.ts");
  const colunas = montarFunil(FUNIL, INSCRICOES);

  assert.deepEqual(
    colunas.map((c) => c.chave),
    ["toque-1", "toque-2", "toque-3", "toque-4", "respondeu", "erro"],
  );
  assert.equal(colunas[0].titulo, "Toque 1 · quem financia a sua revenda?");
  assert.equal(colunas[1].titulo, "Toque 2 · Re: quem financia a sua revenda?");
});

test("quem ainda não recebeu, descadastrou ou saiu fica fora do funil", async () => {
  const { entraNoFunil, montarFunil } = await import("../sequencia.ts");

  assert.equal(entraNoFunil({ id: "g", status: "ativa", passo_atual: 0 }), false);
  assert.equal(entraNoFunil({ id: "h", status: "descadastrou", passo_atual: 2 }), false);
  assert.equal(entraNoFunil({ id: "i", status: "cancelada", passo_atual: 3 }), false);

  const todos = montarFunil(FUNIL, INSCRICOES).flatMap((c) =>
    c.cartoes.map((i) => i.id),
  );
  assert.ok(!todos.includes("g"));
  assert.ok(!todos.includes("h"));
  assert.ok(!todos.includes("i"));
});

test("ativa e pausada entram na coluna do toque que já receberam", async () => {
  const { montarFunil } = await import("../sequencia.ts");
  const colunas = montarFunil(FUNIL, INSCRICOES);

  // Ordenado por próximo envio: b (15/10) antes de a (16/10).
  assert.deepEqual(
    colunas[0].cartoes.map((i) => i.id),
    ["b", "a"],
  );
  assert.deepEqual(
    colunas[1].cartoes.map((i) => i.id),
    ["c"],
  );
});

test("só a coluna do último toque mostra quem concluiu", async () => {
  const { montarFunil } = await import("../sequencia.ts");
  const colunas = montarFunil(FUNIL, INSCRICOES);

  assert.deepEqual(
    colunas[3].cartoes.map((i) => i.id),
    ["d"],
  );
  assert.equal(colunas[3].ultima, true);
  assert.equal(colunas[0].ultima, false);

  // Com a conclusão numa etapa que não é a última, ninguém a mostra.
  const fora = montarFunil(FUNIL, [
    { id: "x", status: "concluida", passo_atual: 2 },
  ]);
  assert.equal(
    fora.flatMap((c) => c.cartoes).length,
    0,
  );
});

test("Respondeu ordena pela resposta mais recente", async () => {
  const { montarFunil } = await import("../sequencia.ts");

  const colunas = montarFunil(
    FUNIL,
    [
      { id: "velha", status: "respondeu", passo_atual: 1 },
      { id: "nova", status: "respondeu", passo_atual: 2 },
    ],
    { velha: "2026-10-10T10:00:00Z", nova: "2026-10-14T10:00:00Z" },
  );

  const respondeu = colunas.find((c) => c.chave === "respondeu");
  assert.deepEqual(
    respondeu?.cartoes.map((i) => i.id),
    ["nova", "velha"],
  );
});

test("a coluna corta em 200 cartões mas guarda o total", async () => {
  const { MAX_POR_COLUNA, montarFunil } = await import("../sequencia.ts");

  const muitos = Array.from({ length: 250 }, (_, i) => ({
    id: `c${i}`,
    status: "ativa",
    passo_atual: 1,
    proximo_envio_em: `2026-10-${String((i % 28) + 1).padStart(2, "0")}`,
  }));

  const coluna = montarFunil(FUNIL, muitos)[0];
  assert.equal(coluna.total, 250);
  assert.equal(coluna.cartoes.length, MAX_POR_COLUNA);
});

test("etapa de resposta não exige assunto para ativar", () => {
  const motivos = motivosParaNaoAtivar({
    temLista: true,
    temContaConectada: true,
    etapas: FUNIL,
  });
  assert.deepEqual(motivos, []);
});
