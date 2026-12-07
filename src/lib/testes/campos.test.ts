import assert from "node:assert/strict";
import { test } from "node:test";
import {
  campoPreenchido,
  limparOpcoes,
  montarUpsert,
  montarValor,
  obrigatoriosVazios,
  problemaDaDefinicao,
  problemaDoCampo,
  problemasDosCampos,
  tamanhoAceito,
  TAMANHO_MAXIMO_ANEXO,
  valorGravado,
  type CampoDaEtapa,
} from "../campos.ts";

function campo(extra: Partial<CampoDaEtapa> = {}): CampoDaEtapa {
  return {
    id: "c1",
    nome: "Campo",
    tipo: "texto_curto",
    opcoes: [],
    obrigatorio: false,
    ...extra,
  };
}

/* ------------------------------------- Upsert: a coluna certa por tipo */

test("texto, e-mail, telefone, CPF/CNPJ e lista vão para valor_texto", () => {
  for (const tipo of ["texto_curto", "texto_longo", "email", "telefone", "cpf_cnpj", "lista"]) {
    const colunas = montarValor(tipo, { texto: "abc" });
    assert.equal(colunas?.valor_texto, "abc", tipo);
    assert.equal(colunas?.valor_numero, null, tipo);
  }
});

test("número e moeda vão para valor_numero, lendo o padrão brasileiro", () => {
  assert.equal(montarValor("numero", { texto: "42" })?.valor_numero, 42);
  assert.equal(montarValor("moeda", { texto: "1.200,50" })?.valor_numero, 1200.5);
  assert.equal(montarValor("moeda", { texto: "R$ 300,00" })?.valor_numero, 300);
});

test("data vai para valor_data, sem passar por fuso", () => {
  const colunas = montarValor("data", { texto: "2026-10-16" });
  assert.equal(colunas?.valor_data, "2026-10-16");
  assert.equal(colunas?.valor_data_hora, null);
});

test("data e hora vira instante de São Paulo, não de UTC", () => {
  const colunas = montarValor("data_hora", { texto: "2026-10-16T09:00" });
  // 9h em São Paulo (UTC-3) é meio-dia em UTC.
  assert.equal(colunas?.valor_data_hora, "2026-10-16T12:00:00.000Z");
});

test("sim/não vira booleano, e qualquer outro texto limpa o valor", () => {
  assert.equal(montarValor("sim_nao", { texto: "sim" })?.valor_bool, true);
  assert.equal(montarValor("sim_nao", { texto: "nao" })?.valor_bool, false);
  assert.equal(montarValor("sim_nao", { texto: "" })?.valor_bool, null);
  assert.equal(montarValor("sim_nao", { texto: "talvez" })?.valor_bool, null);
});

test("seleção múltipla vai para valor_lista, sem marcados vazios", () => {
  const colunas = montarValor("multipla", { marcados: ["A", "", "B"] });
  assert.deepEqual(colunas?.valor_lista, ["A", "B"]);
  assert.equal(montarValor("multipla", { marcados: [] })?.valor_lista, null);
});

test("anexo não entra em negocio_valores: o arquivo mora em negocio_anexos", () => {
  assert.equal(montarValor("anexo", { anexos: 2 }), null);
});

test("campo apagado grava a linha com todas as colunas nulas", () => {
  const colunas = montarValor("texto_curto", { texto: "   " });
  assert.deepEqual(colunas, {
    valor_texto: null,
    valor_numero: null,
    valor_data: null,
    valor_data_hora: null,
    valor_bool: null,
    valor_lista: null,
  });
});

test("trocar o valor zera as colunas dos outros tipos, sem deixar lixo", () => {
  // Um campo de data que passa a ser preenchido como texto não pode manter o
  // que estava em valor_data, senão a view mostraria os dois.
  const colunas = montarValor("texto_curto", { texto: "agora é texto" });
  assert.equal(colunas?.valor_texto, "agora é texto");
  assert.equal(colunas?.valor_data, null);
  assert.equal(colunas?.valor_numero, null);
  assert.equal(colunas?.valor_bool, null);
  assert.equal(colunas?.valor_lista, null);
});

/* ----------------------------------------------- Upsert de uma tela */

test("o upsert leva uma linha por campo, menos os de anexo", () => {
  const campos = [
    campo({ id: "a", tipo: "texto_curto" }),
    campo({ id: "b", tipo: "moeda" }),
    campo({ id: "c", tipo: "anexo" }),
  ];
  const linhas = montarUpsert("neg-1", campos, {
    a: { texto: "Contrato 42" },
    b: { texto: "1.500,00" },
    c: { anexos: 1 },
  });

  assert.equal(linhas.length, 2);
  assert.deepEqual(
    linhas.map((l) => l.campo_id),
    ["a", "b"],
  );
  assert.equal(linhas[0].negocio_id, "neg-1");
  assert.equal(linhas[1].valor_numero, 1500);
});

test("campo sem valor na tela ainda gera linha, toda nula", () => {
  const linhas = montarUpsert("neg-1", [campo({ id: "a" })], {});
  assert.equal(linhas.length, 1);
  assert.equal(linhas[0].valor_texto, null);
});

test("o mesmo campo não entra duas vezes: a chave é negócio mais campo", () => {
  const linhas = montarUpsert("neg-1", [campo({ id: "a" }), campo({ id: "a" })], {
    a: { texto: "x" },
  });
  assert.equal(linhas.length, 1);
});

/* ------------------------------------------------------- Preenchido */

test("preenchido por tipo, na mesma régua do banco", () => {
  assert.equal(campoPreenchido("texto_curto", { texto: "x" }), true);
  assert.equal(campoPreenchido("texto_curto", { texto: "  " }), false);
  assert.equal(campoPreenchido("sim_nao", { texto: "nao" }), true);
  assert.equal(campoPreenchido("sim_nao", { texto: "" }), false);
  assert.equal(campoPreenchido("multipla", { marcados: ["A"] }), true);
  assert.equal(campoPreenchido("multipla", { marcados: [] }), false);
  // Um arquivo basta para o anexo obrigatório.
  assert.equal(campoPreenchido("anexo", { anexos: 1 }), true);
  assert.equal(campoPreenchido("anexo", { anexos: 0 }), false);
  assert.equal(campoPreenchido("anexo", {}), false);
});

test("sim/não marcado como Não conta como preenchido", () => {
  // O erro clássico seria tratar false como vazio e pedir o campo de novo.
  const obrigatorio = campo({ tipo: "sim_nao", obrigatorio: true, nome: "Assinou" });
  assert.equal(problemaDoCampo(obrigatorio, { texto: "nao" }), null);
});

/* -------------------------------------------------------- Validação */

test("obrigatório vazio avisa antes do formato", () => {
  const email = campo({ tipo: "email", obrigatorio: true, nome: "E-mail do contrato" });
  assert.equal(problemaDoCampo(email, {}), "Preencha E-mail do contrato.");
  assert.equal(
    problemaDoCampo(campo({ tipo: "anexo", obrigatorio: true, nome: "Contrato" }), {}),
    "Envie o arquivo de Contrato.",
  );
});

test("campo opcional vazio não reclama de formato", () => {
  assert.equal(problemaDoCampo(campo({ tipo: "email" }), { texto: "" }), null);
  assert.equal(problemaDoCampo(campo({ tipo: "cpf_cnpj" }), {}), null);
});

test("formato inválido avisa, com o nome do campo na frente", () => {
  assert.equal(
    problemaDoCampo(campo({ tipo: "email", nome: "E-mail" }), { texto: "sem-arroba" }),
    "E-mail: e-mail inválido.",
  );
  assert.equal(
    problemaDoCampo(campo({ tipo: "telefone", nome: "Telefone" }), { texto: "123" }),
    "Telefone: telefone inválido. Use DDD mais o número.",
  );
  assert.equal(
    problemaDoCampo(campo({ tipo: "cpf_cnpj", nome: "CNPJ" }), { texto: "11111111111" }),
    "CNPJ: CPF ou CNPJ inválido.",
  );
  assert.equal(
    problemaDoCampo(campo({ tipo: "numero", nome: "Parcelas" }), { texto: "abc" }),
    "Parcelas: número inválido.",
  );
  assert.equal(
    problemaDoCampo(campo({ tipo: "moeda", nome: "Desconto" }), { texto: "muito" }),
    "Desconto: valor inválido.",
  );
});

test("valor fora das opções da lista é recusado", () => {
  const lista = campo({ tipo: "lista", nome: "Porte", opcoes: ["Pequeno", "Grande"] });
  assert.equal(problemaDoCampo(lista, { texto: "Grande" }), null);
  assert.equal(
    problemaDoCampo(lista, { texto: "Médio" }),
    "Porte: escolha uma das opções.",
  );

  const multipla = campo({ tipo: "multipla", nome: "Canais", opcoes: ["A", "B"] });
  assert.equal(problemaDoCampo(multipla, { marcados: ["A", "B"] }), null);
  assert.equal(
    problemaDoCampo(multipla, { marcados: ["A", "C"] }),
    "Canais: escolha uma das opções.",
  );
});

test("a tela junta os problemas na ordem dos campos", () => {
  const campos = [
    campo({ id: "a", nome: "Nome", obrigatorio: true }),
    campo({ id: "b", nome: "E-mail", tipo: "email" }),
  ];
  assert.deepEqual(problemasDosCampos(campos, { b: { texto: "errado" } }), [
    "Preencha Nome.",
    "E-mail: e-mail inválido.",
  ]);
  assert.deepEqual(
    problemasDosCampos(campos, { a: { texto: "Ok" }, b: { texto: "a@b.com" } }),
    [],
  );
});

/* -------------------------------------------- Formulário da mudança */

test("o formulário curto mostra só os obrigatórios que estão vazios", () => {
  const campos = [
    campo({ id: "a", nome: "Preenchido", obrigatorio: true }),
    campo({ id: "b", nome: "Vazio", obrigatorio: true }),
    campo({ id: "c", nome: "Opcional" }),
  ];
  const faltando = obrigatoriosVazios(campos, { a: { texto: "ok" } });

  assert.deepEqual(
    faltando.map((c) => c.nome),
    ["Vazio"],
  );
});

/* ------------------------------------------------- Volta do banco */

test("o valor gravado volta no formato que o formulário usa", () => {
  assert.deepEqual(valorGravado("texto_curto", { valor_texto: "x" }), { texto: "x" });
  assert.deepEqual(valorGravado("moeda", { valor_numero: 1500 }), { texto: "1500" });
  assert.deepEqual(valorGravado("sim_nao", { valor_bool: false }), { texto: "nao" });
  assert.deepEqual(valorGravado("sim_nao", { valor_bool: null }), {});
  assert.deepEqual(valorGravado("multipla", { valor_lista: ["A"] }), { marcados: ["A"] });
  assert.deepEqual(valorGravado("anexo", null, 3), { anexos: 3 });
  assert.deepEqual(valorGravado("texto_curto", null), {});
});

/* -------------------------------------------- Definição do campo */

test("lista e seleção múltipla exigem pelo menos uma opção", () => {
  assert.equal(problemaDaDefinicao("Porte", "lista", []), "Escreva ao menos uma opção.");
  assert.equal(problemaDaDefinicao("Porte", "lista", ["  "]), "Escreva ao menos uma opção.");
  assert.equal(problemaDaDefinicao("Porte", "lista", ["Grande"]), null);
  // Os outros tipos não têm opções, e isso não é problema.
  assert.equal(problemaDaDefinicao("Contrato", "texto_curto", []), null);
});

test("campo sem nome não é salvo", () => {
  assert.equal(problemaDaDefinicao("   ", "texto_curto", []), "Escreva o nome do campo.");
});

test("as opções perdem espaço, vazias e repetidas", () => {
  assert.deepEqual(limparOpcoes([" A ", "", "B", "A", "  "]), ["A", "B"]);
});

/* ------------------------------------------------------- Anexos */

test("o anexo respeita o limite de 10 MB e recusa arquivo vazio", () => {
  assert.equal(TAMANHO_MAXIMO_ANEXO, 10 * 1024 * 1024);
  assert.equal(tamanhoAceito(1), true);
  assert.equal(tamanhoAceito(TAMANHO_MAXIMO_ANEXO), true);
  assert.equal(tamanhoAceito(TAMANHO_MAXIMO_ANEXO + 1), false);
  assert.equal(tamanhoAceito(0), false);
});
