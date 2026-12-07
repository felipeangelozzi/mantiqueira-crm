import assert from "node:assert/strict";
import { test } from "node:test";
import {
  A4_ALTURA,
  A4_LARGURA,
  acoesDaProposta,
  aguardaAprovacao,
  podeEditar,
  problemaDoPdfInstitucional,
  produtosDisponiveis,
  resumoDaProposta,
  resumoParaOCliente,
  semCobranca,
  temAcao,
} from "../proposta.ts";
import {
  FORMATO_PROPOSTA,
  STATUS_PROPOSTA,
  STATUS_PROPOSTAS,
  ehFormatoProposta,
  ehStatusProposta,
  rotuloDe,
} from "../rotulos.ts";

/* -------------------------------------------------------- Rótulos */

test("cada status da proposta tem rótulo e tom", () => {
  assert.equal(rotuloDe(STATUS_PROPOSTA, "rascunho"), "Rascunho");
  assert.equal(rotuloDe(STATUS_PROPOSTA, "aguardando_aprovacao"), "Aguardando aprovação");
  assert.equal(rotuloDe(STATUS_PROPOSTA, "aprovada"), "Aprovada");
  assert.equal(rotuloDe(STATUS_PROPOSTA, "enviada"), "Enviada");
  assert.equal(rotuloDe(STATUS_PROPOSTA, "aceita"), "Aceita");
  assert.equal(rotuloDe(STATUS_PROPOSTA, "recusada"), "Recusada");
  assert.equal(rotuloDe(STATUS_PROPOSTA, "cancelada"), "Cancelada");

  assert.equal(STATUS_PROPOSTA.aguardando_aprovacao.tom, "atencao");
  assert.equal(STATUS_PROPOSTA.aceita.tom, "sucesso");
  assert.equal(STATUS_PROPOSTA.recusada.tom, "erro");
});

test("os dois formatos têm rótulo", () => {
  assert.equal(rotuloDe(FORMATO_PROPOSTA, "completa"), "Completa");
  assert.equal(rotuloDe(FORMATO_PROPOSTA, "simples"), "Simples");
});

test("as listas de status e formato são fechadas", () => {
  assert.equal(ehStatusProposta("rascunho"), true);
  assert.equal(ehStatusProposta("arquivada"), false);
  assert.equal(ehStatusProposta(null), false);
  assert.equal(ehFormatoProposta("simples"), true);
  assert.equal(ehFormatoProposta("resumida"), false);
});

test("todo status da lista tem entrada no mapa de rótulos", () => {
  for (const status of STATUS_PROPOSTAS) {
    assert.ok(STATUS_PROPOSTA[status], `faltou rótulo de ${status}`);
  }
});

/* ------------------------------------------- Ações por status e papel */

test("só rascunho aceita edição", () => {
  assert.equal(podeEditar("rascunho"), true);
  for (const status of STATUS_PROPOSTAS.filter((s) => s !== "rascunho")) {
    assert.equal(podeEditar(status), false, `${status} não devia editar`);
  }
});

test("rascunho envia para aprovação e cancela, e não aprova a si mesmo", () => {
  const doAdmin = acoesDaProposta("rascunho", true);
  assert.deepEqual(doAdmin, ["editar", "enviar_aprovacao", "cancelar"]);
  // Mesmo sendo admin, aprovar só existe depois de enviar para aprovação.
  assert.equal(doAdmin.includes("aprovar"), false);
  assert.deepEqual(acoesDaProposta("rascunho", false), doAdmin);
});

test("aguardando aprovação: só admin aprova e devolve", () => {
  assert.equal(temAcao("aguardando_aprovacao", true, "aprovar"), true);
  assert.equal(temAcao("aguardando_aprovacao", true, "devolver"), true);
  assert.equal(temAcao("aguardando_aprovacao", false, "aprovar"), false);
  assert.equal(temAcao("aguardando_aprovacao", false, "devolver"), false);
  // Quem não é admin ainda pode desistir da proposta.
  assert.deepEqual(acoesDaProposta("aguardando_aprovacao", false), ["cancelar"]);
});

test("aguardando aprovação não volta a ser editável", () => {
  assert.equal(temAcao("aguardando_aprovacao", true, "editar"), false);
});

test("aprovada marca como enviada e abre nova versão", () => {
  assert.deepEqual(acoesDaProposta("aprovada", true), [
    "marcar_enviada",
    "nova_versao",
    "cancelar",
  ]);
});

test("enviada tem os dois desfechos e nova versão", () => {
  const acoes = acoesDaProposta("enviada", false);
  assert.equal(acoes.includes("aceitar"), true);
  assert.equal(acoes.includes("recusar"), true);
  assert.equal(acoes.includes("nova_versao"), true);
});

test("recusada só permite nova versão, como o banco", () => {
  assert.deepEqual(acoesDaProposta("recusada", true), ["nova_versao"]);
});

test("aceita e cancelada são ponto final, nem para admin", () => {
  assert.deepEqual(acoesDaProposta("aceita", true), []);
  assert.deepEqual(acoesDaProposta("cancelada", true), []);
  // Nova versão não sai de aceita nem de cancelada: a função do banco recusa.
  assert.equal(temAcao("aceita", true, "nova_versao"), false);
  assert.equal(temAcao("cancelada", true, "nova_versao"), false);
});

test("cancelar vale até a proposta ter desfecho", () => {
  for (const status of ["rascunho", "aguardando_aprovacao", "aprovada", "enviada"]) {
    assert.equal(temAcao(status, false, "cancelar"), true, `${status} devia cancelar`);
  }
  for (const status of ["aceita", "recusada", "cancelada"]) {
    assert.equal(temAcao(status, true, "cancelar"), false, `${status} não devia cancelar`);
  }
});

test("status desconhecido não oferece nada, em vez de quebrar", () => {
  assert.deepEqual(acoesDaProposta("sei_la", true), []);
});

test("só aguardando aprovação conta para o aviso da tela Hoje", () => {
  assert.equal(aguardaAprovacao("aguardando_aprovacao"), true);
  assert.equal(aguardaAprovacao("rascunho"), false);
  assert.equal(aguardaAprovacao("aprovada"), false);
});

/* --------------------------------------------- Resumo de valores */

test("o resumo sai na ordem da tela, com a RAP no fim e marcado", () => {
  const resumo = resumoDaProposta({
    total_unico: 12_000,
    total_mensal: 2_000,
    total_anual: 1_200,
    rap: 37_200,
  });

  assert.deepEqual(
    resumo.map((l) => l.chave),
    ["unico", "mensal", "anual", "rap"],
  );
  assert.deepEqual(
    resumo.map((l) => l.rotulo),
    ["Pagamento único", "Mensal", "Anual", "Receita anual potencial"],
  );
  assert.deepEqual(
    resumo.map((l) => l.interno),
    [false, false, false, true],
  );
});

test("o resumo formata cada valor em real", () => {
  const resumo = resumoDaProposta({ total_unico: 1234.5 });
  // Espaço fixo entre "R$" e o número, como o pt-BR formata.
  assert.equal(resumo[0].texto, `R$ 1.234,50`);
});

test("total ausente vale zero, não quebra o resumo", () => {
  const resumo = resumoDaProposta({});
  assert.deepEqual(
    resumo.map((l) => l.valor),
    [0, 0, 0, 0],
  );
  assert.equal(resumo[3].texto, `R$ 0,00`);
});

test("o que vai para o cliente não leva o RAP", () => {
  const doCliente = resumoParaOCliente({
    total_unico: 12_000,
    total_mensal: 2_000,
    rap: 37_200,
  });

  assert.equal(doCliente.length, 3);
  assert.equal(
    doCliente.some((l) => l.chave === "rap"),
    false,
  );
});

/* ------------------------------------------- PDF institucional A4 */

function pagina(largura = A4_LARGURA, altura = A4_ALTURA) {
  return { largura, altura };
}

test("PDF com todas as páginas em A4 retrato passa", () => {
  assert.equal(problemaDoPdfInstitucional([pagina()]), null);
  assert.equal(problemaDoPdfInstitucional([pagina(), pagina(), pagina()]), null);
});

test("a tolerância de 2 pt aceita o arredondamento do gerador", () => {
  assert.equal(problemaDoPdfInstitucional([pagina(594, 841)]), null);
  assert.equal(problemaDoPdfInstitucional([pagina(597, 844)]), null);
  // Três pontos já é outro tamanho de papel.
  assert.notEqual(problemaDoPdfInstitucional([pagina(598, 842)]), null);
});

test("página em paisagem é recusada, mesmo sendo A4", () => {
  const problema = problemaDoPdfInstitucional([pagina(A4_ALTURA, A4_LARGURA)]);
  assert.match(problema ?? "", /A4 retrato/);
  assert.match(problema ?? "", /842 × 595 pt/);
});

test("a mensagem diz qual página está fora", () => {
  const problema = problemaDoPdfInstitucional([pagina(), pagina(612, 792), pagina()]);
  assert.match(problema ?? "", /página 2/);
  assert.match(problema ?? "", /612 × 792 pt/);
});

test("com várias páginas fora, a mensagem diz quantas e aponta a primeira", () => {
  const problema = problemaDoPdfInstitucional([
    pagina(),
    pagina(612, 792),
    pagina(612, 792),
  ]);
  assert.match(problema ?? "", /2 páginas não são A4 retrato/);
  assert.match(problema ?? "", /a primeira é a 2/);
});

test("PDF sem página nenhuma é recusado com mensagem própria", () => {
  assert.match(problemaDoPdfInstitucional([]) ?? "", /vazio/);
});

/* --------------------------------- Produtos para adicionar */

const CATALOGO = [
  {
    id: "molpay",
    nome: "molPay",
    linhaNome: "SaaS",
    cobrancas: ["R$ 12.000,00 · única", "1,5% do volume · mensal"],
  },
  { id: "consultoria", nome: "Consultoria de crédito", linhaNome: "Consultoria", cobrancas: ["R$ 450,00 por hora · única"] },
  { id: "integracao", nome: "Integração sob medida", linhaNome: "Desenvolvimento", cobrancas: [] },
];

test("produto que já está na proposta sai da lista", () => {
  const disponiveis = produtosDisponiveis(CATALOGO, ["molpay"]);

  assert.deepEqual(
    disponiveis.map((p) => p.id),
    ["consultoria", "integracao"],
  );
});

test("sem nada na proposta, o catálogo inteiro aparece", () => {
  assert.equal(produtosDisponiveis(CATALOGO, []).length, CATALOGO.length);
});

test("com tudo já na proposta, não sobra nada para adicionar", () => {
  const disponiveis = produtosDisponiveis(
    CATALOGO,
    CATALOGO.map((p) => p.id),
  );
  assert.deepEqual(disponiveis, []);
});

test("a busca ignora acento e maiúscula", () => {
  assert.deepEqual(
    produtosDisponiveis(CATALOGO, [], "INTEGRACAO").map((p) => p.id),
    ["integracao"],
  );
  assert.deepEqual(
    produtosDisponiveis(CATALOGO, [], "crédito").map((p) => p.id),
    ["consultoria"],
  );
});

test("a busca também alcança a linha de negócio", () => {
  assert.deepEqual(
    produtosDisponiveis(CATALOGO, [], "saas").map((p) => p.id),
    ["molpay"],
  );
});

test("a busca respeita quem já está na proposta", () => {
  // "molPay" casa com o termo, mas já está lá: não volta.
  assert.deepEqual(produtosDisponiveis(CATALOGO, ["molpay"], "molpay"), []);
});

test("termo só com espaço devolve tudo que está disponível", () => {
  assert.equal(produtosDisponiveis(CATALOGO, [], "   ").length, 3);
});

test("termo sem resultado devolve lista vazia", () => {
  assert.deepEqual(produtosDisponiveis(CATALOGO, [], "xyzw"), []);
});

test("filtrar não mexe na lista que recebeu", () => {
  const copia = [...CATALOGO];
  produtosDisponiveis(CATALOGO, ["molpay"], "con");
  assert.deepEqual(CATALOGO, copia);
});

test("produto sem cobrança é reconhecido, para a tela avisar", () => {
  assert.equal(semCobranca(CATALOGO[2]), true);
  assert.equal(semCobranca(CATALOGO[0]), false);
});
