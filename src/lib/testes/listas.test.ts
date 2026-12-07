import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chaveDoNome,
  nomeRepetido,
  previaVazia,
  problemaDaLista,
  problemaDaListaNoMcp,
  temCriterio,
} from "../listas.ts";

const SEM_CRITERIO = {
  segmentos: [],
  lotes: [],
  qualidades: [],
  scoreMinimo: null,
};

function lista(mudancas: Partial<Parameters<typeof problemaDaLista>[0]> = {}) {
  return {
    nome: "Empresas Tintas",
    teste: false,
    criterios: SEM_CRITERIO,
    manuaisIncluidos: 0,
    ...mudancas,
  };
}

/* ------------------------------------------------------- Tem critério */

test("cada um dos quatro critérios conta sozinho", () => {
  assert.equal(temCriterio({ ...SEM_CRITERIO, segmentos: ["industria"] }), true);
  assert.equal(temCriterio({ ...SEM_CRITERIO, lotes: ["Lote 3"] }), true);
  assert.equal(temCriterio({ ...SEM_CRITERIO, qualidades: ["valido"] }), true);
  assert.equal(temCriterio({ ...SEM_CRITERIO, scoreMinimo: 0 }), true);
});

test("os quatro vazios é lista sem critério", () => {
  assert.equal(temCriterio(SEM_CRITERIO), false);
});

test("score zero é critério, e não ausência de critério", () => {
  // `0` é falsy em JavaScript, e um `if (score)` aqui diria "sem critério"
  // para uma lista que pede score 0 ou mais. Daria a base inteira de novo.
  assert.equal(temCriterio({ ...SEM_CRITERIO, scoreMinimo: 0 }), true);
});

/* ------------------------------------------------------ Pode salvar? */

test("lista sem nome não salva", () => {
  assert.equal(problemaDaLista(lista({ nome: "   " })), "Dê um nome para a lista.");
});

test("o defeito de 20/10: sem critério e sem contato não salva", () => {
  assert.equal(
    problemaDaLista(lista()),
    "Para salvar, escolha ao menos um critério ou adicione um contato.",
  );
});

test("um critério basta", () => {
  assert.equal(
    problemaDaLista(lista({ criterios: { ...SEM_CRITERIO, lotes: ["Lote 3"] } })),
    null,
  );
});

test("um contato à mão basta, mesmo sem critério", () => {
  assert.equal(problemaDaLista(lista({ manuaisIncluidos: 1 })), null);
});

test("critério e contato à mão convivem", () => {
  assert.equal(
    problemaDaLista(
      lista({
        criterios: { ...SEM_CRITERIO, segmentos: ["industria"] },
        manuaisIncluidos: 3,
      }),
    ),
    null,
  );
});

/* ---------------------------------------------------- Lista de teste */

test("lista de teste não aceita critério", () => {
  const problema = problemaDaLista(
    lista({
      teste: true,
      criterios: { ...SEM_CRITERIO, segmentos: ["industria"] },
      manuaisIncluidos: 2,
    }),
  );
  assert.match(String(problema), /não usa critérios/);
});

test("lista de teste sem contato não salva, e o texto não fala em critério", () => {
  const problema = problemaDaLista(lista({ teste: true }));
  assert.equal(problema, "Para salvar, adicione ao menos um contato.");
  assert.doesNotMatch(String(problema), /critério/);
});

test("lista de teste com contato salva", () => {
  assert.equal(problemaDaLista(lista({ teste: true, manuaisIncluidos: 1 })), null);
});

/* ------------------------------------------------------------- Textos */

test("o estado vazio muda conforme a lista aceita critério ou não", () => {
  assert.match(previaVazia(false).texto, /critério/);
  assert.match(previaVazia(true).texto, /não usa critérios/);
  assert.equal(previaVazia(false).titulo, previaVazia(true).titulo);
});

test("no MCP a recusa diz o problema e a saída numa frase só", () => {
  const problema = problemaDaListaNoMcp(lista());
  assert.equal(
    problema,
    "Lista sem critério e sem contatos não pode ser salva. Escolha ao menos um critério ou adicione um contato.",
  );
});

test("no MCP a lista de teste mantém o texto dela", () => {
  assert.equal(
    problemaDaListaNoMcp(lista({ teste: true })),
    "Para salvar, adicione ao menos um contato.",
  );
});

test("o que passa na tela passa no MCP", () => {
  assert.equal(problemaDaListaNoMcp(lista({ manuaisIncluidos: 1 })), null);
});

/* ------------------------------------------------------ Nome repetido */

test("o nome repetido ignora maiúscula e espaço nas pontas", () => {
  assert.equal(chaveDoNome("  Empresas Tintas  "), chaveDoNome("empresas tintas"));
  assert.equal(chaveDoNome("EMPRESAS TINTAS"), "empresas tintas");
});

test("nomes diferentes continuam diferentes", () => {
  assert.notEqual(chaveDoNome("Empresas Tintas"), chaveDoNome("Empresas Tintas 2"));
});

test("a recusa de repetido mostra o nome, já aparado", () => {
  assert.equal(
    nomeRepetido("  Empresas Tintas  "),
    'Já existe uma lista ativa chamada "Empresas Tintas". Escolha outro nome.',
  );
});
