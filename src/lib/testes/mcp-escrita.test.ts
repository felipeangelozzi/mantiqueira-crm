import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MAXIMO_ANEXO_DIRETO,
  adicionarProdutoParams,
  anexarArquivoParams,
  concluirTarefaParams,
  confirmarEnvioAnexoParams,
  criarContatoParams,
  criarEmpresaParams,
  criarNegocioParams,
  criarTarefaParams,
  moverNegocioParams,
  preencherCamposParams,
  registrarAnotacaoParams,
} from "../mcp/parametros.ts";
import {
  CONFIRMACAO,
  etapaEhDeGanho,
  etapaEhDePerda,
  etapaEhFechada,
  negocioAbertoRepetido,
  primeiraEtapaAberta,
  problemaDeConfirmacao,
} from "../mcp/regras.ts";

const ID = "1f1bd4b2-0a2b-4a1e-9c1a-2b3c4d5e6f70";

/* --------------------------------------------------- criar_negocio */

test("criar_negocio exige funil e título", () => {
  assert.equal(criarNegocioParams.safeParse({ funil: ID }).success, false);
  assert.equal(criarNegocioParams.safeParse({ titulo: "Colli Bike" }).success, false);
  assert.equal(
    criarNegocioParams.safeParse({ funil: ID, titulo: "Colli Bike" }).success,
    true,
  );
});

test("criar_negocio não permite duplicado sem alguém pedir", () => {
  assert.equal(
    criarNegocioParams.parse({ funil: ID, titulo: "x" }).permitirDuplicado,
    false,
  );
});

test("criar_negocio aceita produtos, e recusa quantidade zero", () => {
  assert.equal(
    criarNegocioParams.safeParse({
      funil: ID,
      titulo: "x",
      produtos: [{ produtoId: ID, quantidade: 2 }],
    }).success,
    true,
  );
  assert.equal(
    criarNegocioParams.safeParse({
      funil: ID,
      titulo: "x",
      produtos: [{ produtoId: ID, quantidade: 0 }],
    }).success,
    false,
  );
});

test("criar_negocio só aceita previsão no formato do banco", () => {
  const base = { funil: ID, titulo: "x" };
  assert.equal(
    criarNegocioParams.safeParse({ ...base, previsaoFechamento: "2026-10-18" }).success,
    true,
  );
  assert.equal(
    criarNegocioParams.safeParse({ ...base, previsaoFechamento: "18/10/2026" }).success,
    false,
  );
});

/* ------------------------------------------ Regra do negócio repetido */

const ABERTO = { id: ID, titulo: "Colli Bike · Programa", funil_id: "f1", aberto: true };
const FECHADO = { id: "x", titulo: "Antigo", funil_id: "f1", aberto: false };
const DE_OUTRO_FUNIL = { id: "y", titulo: "Outro", funil_id: "f2", aberto: true };

test("acha o negócio aberto do mesmo funil", () => {
  assert.equal(negocioAbertoRepetido([ABERTO], "f1")?.id, ID);
});

test("negócio fechado não conta como repetido", () => {
  assert.equal(negocioAbertoRepetido([FECHADO], "f1"), null);
});

test("negócio aberto de outro funil não conta", () => {
  assert.equal(negocioAbertoRepetido([DE_OUTRO_FUNIL], "f1"), null);
});

test("sem negócio nenhum, não há repetido", () => {
  assert.equal(negocioAbertoRepetido([], "f1"), null);
});

test("entre vários, devolve o aberto do funil certo, com o título junto", () => {
  const achado = negocioAbertoRepetido([FECHADO, DE_OUTRO_FUNIL, ABERTO], "f1");
  assert.equal(achado?.id, ID);
  assert.equal(achado?.titulo, "Colli Bike · Programa");
});

/* ------------------------------------------- Etapa de entrada do funil */

const ETAPAS = [
  { id: "e3", nome: "Ganho", ordem: 9, natureza: "ganho" },
  { id: "e1", nome: "Planejando", ordem: 2, natureza: "andamento" },
  { id: "e0", nome: "Aguardando", ordem: 1, natureza: "novo" },
];

test("a etapa de entrada é a primeira aberta, na ordem", () => {
  assert.equal(primeiraEtapaAberta(ETAPAS)?.id, "e0");
});

test("congelado conta como aberta, porque não fecha o negócio", () => {
  assert.equal(
    primeiraEtapaAberta([
      { id: "c", nome: "Congelado", ordem: 1, natureza: "congelado" },
    ])?.id,
    "c",
  );
});

test("funil só com etapa fechada não tem entrada", () => {
  assert.equal(
    primeiraEtapaAberta([
      { id: "a", nome: "Ganho", ordem: 1, natureza: "ganho" },
      { id: "b", nome: "Perdido", ordem: 2, natureza: "perdido" },
    ]),
    null,
  );
});

test("as quatro naturezas que fecham o negócio, e só elas", () => {
  for (const natureza of ["finalizado", "cancelado", "ganho", "perdido"]) {
    assert.equal(etapaEhFechada(natureza), true, natureza);
  }
  for (const natureza of ["novo", "andamento", "congelado", "", null, undefined]) {
    assert.equal(etapaEhFechada(natureza), false, String(natureza));
  }
});

test("só perdido é etapa de perda", () => {
  assert.equal(etapaEhDePerda("perdido"), true);
  assert.equal(etapaEhDePerda("ganho"), false);
  assert.equal(etapaEhDePerda(null), false);
});

/* ------------------------- Confirmação para fechar o negócio */

test("ganho sem confirmação não move, e diz o que fazer", () => {
  const problema = problemaDeConfirmacao("ganho", "Ganho", undefined);
  assert.equal(
    problema,
    "Mover para Ganho fecha o negócio. Confirme com a pessoa e chame de novo com confirmacao: 'confirmo'.",
  );
});

test("perda com confirmação move", () => {
  assert.equal(problemaDeConfirmacao("perdido", "Perdido", CONFIRMACAO), null);
});

test("etapa aberta não pede confirmação", () => {
  for (const natureza of ["novo", "andamento", "congelado", null, undefined]) {
    assert.equal(
      problemaDeConfirmacao(natureza, "Planejando", undefined),
      null,
      String(natureza),
    );
  }
});

test("a confirmação não diferencia maiúscula nem espaço nas pontas", () => {
  assert.equal(problemaDeConfirmacao("ganho", "Ganho", "  Confirmo "), null);
  assert.equal(problemaDeConfirmacao("ganho", "Ganho", "CONFIRMO"), null);
});

test("qualquer outra palavra não confirma", () => {
  for (const palavra of ["sim", "ok", "confirmado", "", "   "]) {
    assert.notEqual(
      problemaDeConfirmacao("ganho", "Ganho", palavra),
      null,
      palavra,
    );
  }
});

test("a mensagem nomeia a etapa de destino", () => {
  const problema = problemaDeConfirmacao("perdido", "Perdido sem resposta", "");
  assert.equal(problema?.includes("Mover para Perdido sem resposta"), true);
});

test("só ganho é etapa de ganho", () => {
  assert.equal(etapaEhDeGanho("ganho"), true);
  assert.equal(etapaEhDeGanho("perdido"), false);
  assert.equal(etapaEhDeGanho("finalizado"), false);
});

test("mover_negocio aceita a confirmação como parâmetro", () => {
  assert.equal(
    moverNegocioParams.safeParse({ negocio: ID, etapa: ID, confirmacao: "confirmo" })
      .success,
    true,
  );
  // O schema não exige: quem exige é a regra, que depende da etapa.
  assert.equal(moverNegocioParams.safeParse({ negocio: ID, etapa: ID }).success, true);
});

/* ----------------------------------------- mover e preencher campos */

test("mover_negocio exige negócio e etapa", () => {
  assert.equal(moverNegocioParams.safeParse({ negocio: ID }).success, false);
  assert.equal(moverNegocioParams.safeParse({ negocio: ID, etapa: ID }).success, true);
});

test("mover_negocio aceita valores de campo e motivo de perda juntos", () => {
  assert.equal(
    moverNegocioParams.safeParse({
      negocio: ID,
      etapa: ID,
      campos: [{ campoId: ID, valor: "sim" }],
      motivoPerda: ID,
      observacaoDaPerda: "preço",
    }).success,
    true,
  );
});

test("preencher_campos exige ao menos um campo", () => {
  assert.equal(
    preencherCamposParams.safeParse({ negocio: ID, campos: [] }).success,
    false,
  );
  assert.equal(
    preencherCamposParams.safeParse({
      negocio: ID,
      campos: [{ campoId: ID, valor: "a" }],
    }).success,
    true,
  );
});

test("campo de seleção múltipla aceita a lista de marcados", () => {
  assert.equal(
    preencherCamposParams.safeParse({
      negocio: ID,
      campos: [{ campoId: ID, valores: ["um", "dois"] }],
    }).success,
    true,
  );
});

test("adicionar_produto abre em quantidade 1 e recusa volume negativo", () => {
  assert.equal(adicionarProdutoParams.parse({ negocio: ID, produto: ID }).quantidade, 1);
  assert.equal(
    adicionarProdutoParams.safeParse({
      negocio: ID,
      produto: ID,
      volumeMensalEstimado: -1,
    }).success,
    false,
  );
});

/* ------------------------------------------------ tarefa e anotação */

test("criar_tarefa pede um tipo; quem confere se ele existe e está ativo é o banco", () => {
  const base = { negocio: ID, titulo: "Ligar", venceEm: "2026-10-18T10:00" };
  assert.equal(criarTarefaParams.safeParse({ ...base, tipo: "plano" }).success, true);
  assert.equal(criarTarefaParams.safeParse({ ...base, tipo: "visita" }).success, true);
  // Vazio barra aqui; tipo inexistente ou inativo é recusado por atividade_preparar.
  assert.equal(criarTarefaParams.safeParse({ ...base, tipo: " " }).success, false);
});

test("criar_tarefa exige data e hora, não só a data", () => {
  const base = { negocio: ID, titulo: "Ligar", tipo: "ligacao" };
  assert.equal(
    criarTarefaParams.safeParse({ ...base, venceEm: "2026-10-18T10:00" }).success,
    true,
  );
  assert.equal(criarTarefaParams.safeParse({ ...base, venceEm: "2026-10-18" }).success, false);
  assert.equal(criarTarefaParams.safeParse({ ...base, venceEm: "18/10/2026 10:00" }).success, false);
});

test("concluir_tarefa conclui por padrão, e sabe reabrir", () => {
  assert.equal(concluirTarefaParams.parse({ tarefa: ID }).concluida, true);
  assert.equal(concluirTarefaParams.parse({ tarefa: ID, concluida: false }).concluida, false);
});

test("registrar_anotacao recusa texto vazio", () => {
  assert.equal(
    registrarAnotacaoParams.safeParse({ negocio: ID, texto: "   " }).success,
    false,
  );
  assert.equal(
    registrarAnotacaoParams.safeParse({ negocio: ID, texto: "liguei" }).success,
    true,
  );
});

/* --------------------------------------------------------- anexos */

test("o limite do envio direto é 3 MB, bem menor que o do sistema", () => {
  assert.equal(MAXIMO_ANEXO_DIRETO, 3 * 1024 * 1024);
  assert.equal(MAXIMO_ANEXO_DIRETO < 10 * 1024 * 1024, true);
});

test("o que vale para o limite é o tamanho depois de decodificar", () => {
  const noLimite = Buffer.alloc(MAXIMO_ANEXO_DIRETO);
  const umByteAcima = Buffer.alloc(MAXIMO_ANEXO_DIRETO + 1);

  assert.equal(noLimite.byteLength > MAXIMO_ANEXO_DIRETO, false);
  assert.equal(umByteAcima.byteLength > MAXIMO_ANEXO_DIRETO, true);

  // O base64 de 3 MB passa de 4 MB: é por isso que o limite do envio direto
  // não pode ser o mesmo do corpo da requisição.
  assert.equal(noLimite.toString("base64").length > MAXIMO_ANEXO_DIRETO, true);
});

test("base64 vazio ou ausente é recusado antes de qualquer envio", () => {
  assert.equal(anexarArquivoParams.safeParse({ negocio: ID, nome: "a.pdf" }).success, false);
  assert.equal(
    anexarArquivoParams.safeParse({ negocio: ID, nome: "a.pdf", conteudo: "" }).success,
    false,
  );
  assert.equal(
    anexarArquivoParams.safeParse({ negocio: ID, nome: "a.pdf", conteudo: "YWJj" }).success,
    true,
  );
});

test("anexar_arquivo exige o nome do arquivo", () => {
  assert.equal(anexarArquivoParams.safeParse({ negocio: ID, conteudo: "YWJj" }).success, false);
});

test("confirmar_envio_anexo exige o caminho devolvido antes", () => {
  assert.equal(
    confirmarEnvioAnexoParams.safeParse({ negocio: ID, nome: "a.pdf" }).success,
    false,
  );
  assert.equal(
    confirmarEnvioAnexoParams.safeParse({
      negocio: ID,
      caminho: `${ID}/${ID}/abc-a.pdf`,
      nome: "a.pdf",
    }).success,
    true,
  );
});

/* ------------------------------------------------------- cadastros */

test("criar_empresa exige nome e abre em lead", () => {
  assert.equal(criarEmpresaParams.safeParse({}).success, false);
  assert.equal(criarEmpresaParams.parse({ nome: "Colli Bike" }).estagio, "lead");
});

test("criar_empresa só aceita segmento e estágio da lista do banco", () => {
  assert.equal(criarEmpresaParams.safeParse({ nome: "x", segmento: "industria" }).success, true);
  assert.equal(criarEmpresaParams.safeParse({ nome: "x", segmento: "fabrica" }).success, false);
  assert.equal(criarEmpresaParams.safeParse({ nome: "x", estagio: "cliente" }).success, true);
  assert.equal(criarEmpresaParams.safeParse({ nome: "x", estagio: "quente" }).success, false);
});

test("o score molPay vai de 0 a 100, e é inteiro", () => {
  for (const score of [0, 50, 100]) {
    assert.equal(criarEmpresaParams.safeParse({ nome: "x", scoreMolpay: score }).success, true);
  }
  for (const score of [-1, 101, 10.5]) {
    assert.equal(
      criarEmpresaParams.safeParse({ nome: "x", scoreMolpay: score }).success,
      false,
      String(score),
    );
  }
});

test("a UF sai em maiúscula e tem duas letras", () => {
  assert.equal(criarEmpresaParams.parse({ nome: "x", uf: "sp" }).uf, "SP");
  assert.equal(criarEmpresaParams.safeParse({ nome: "x", uf: "São Paulo" }).success, false);
  assert.equal(criarEmpresaParams.safeParse({ nome: "x", uf: "S" }).success, false);
});

test("criar_contato exige nome, papel e origem do consentimento", () => {
  assert.equal(criarContatoParams.safeParse({ nome: "Ana" }).success, false);
  assert.equal(criarContatoParams.safeParse({ nome: "Ana", papel: "revenda" }).success, false);
  assert.equal(
    criarContatoParams.safeParse({
      nome: "Ana",
      papel: "revenda",
      origemConsentimento: "prospeccao_b2b",
    }).success,
    true,
  );
});

test("criar_contato abre em não avaliado e recusa qualidade inventada", () => {
  const base = { nome: "Ana", papel: "revenda", origemConsentimento: "evento" };
  assert.equal(criarContatoParams.parse(base).qualidadeEmail, "nao_avaliado");
  assert.equal(criarContatoParams.safeParse({ ...base, qualidadeEmail: "otimo" }).success, false);
  assert.equal(
    criarContatoParams.safeParse({ ...base, qualidadeEmail: "nominal_validado" }).success,
    true,
  );
});

test("criar_contato só aceita papel do banco", () => {
  const base = { nome: "Ana", origemConsentimento: "evento" };
  assert.equal(criarContatoParams.safeParse({ ...base, papel: "fornecedor" }).success, true);
  assert.equal(criarContatoParams.safeParse({ ...base, papel: "parceiro" }).success, false);
});
