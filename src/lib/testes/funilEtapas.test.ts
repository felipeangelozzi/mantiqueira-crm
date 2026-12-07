import assert from "node:assert/strict";
import { test } from "node:test";
import {
  etapaCobraAlgo,
  lerPrazoDigitado,
  PRAZO_MINIMO,
  resumoDaCobrancaDaEtapa,
  SEM_PRAZO,
} from "../funilEtapas.ts";

/* ------------------------------------------------- O resumo da etapa */

test("a etapa que cobra tudo diz as duas coisas", () => {
  assert.equal(
    resumoDaCobrancaDaEtapa({ pedeTarefa: true, diasLimite: 10 }),
    "Pede tarefa · prazo de 10 dias",
  );
});

test("etapa sem prazo diz sem prazo, e não um campo vazio", () => {
  assert.equal(
    resumoDaCobrancaDaEtapa({ pedeTarefa: true, diasLimite: null }),
    "Pede tarefa · sem prazo",
  );
});

test("a etapa congelada migrada diz que não cobra nada", () => {
  // É o retrato do que a migration deixa numa etapa de natureza congelada.
  assert.equal(
    resumoDaCobrancaDaEtapa({ pedeTarefa: false, diasLimite: null }),
    "Não pede tarefa · sem prazo",
  );
});

test("as duas configurações são independentes", () => {
  // Não pedir tarefa e ter prazo é combinação válida, e é o que prova que a
  // regra não virou um "liga/desliga a cobrança" só.
  assert.equal(
    resumoDaCobrancaDaEtapa({ pedeTarefa: false, diasLimite: 30 }),
    "Não pede tarefa · prazo de 30 dias",
  );
});

test("o resumo nunca fica mudo: etapa que não cobra parece configurada", () => {
  for (const pedeTarefa of [true, false]) {
    for (const diasLimite of [null, 1, 90]) {
      const texto = resumoDaCobrancaDaEtapa({ pedeTarefa, diasLimite });
      assert.ok(texto.includes("tarefa"), texto);
      assert.ok(texto.includes("prazo"), texto);
    }
  }
});

/* --------------------------------------------------- Cobra alguma coisa? */

test("etapa que não pede tarefa e não tem prazo não cobra nada", () => {
  assert.equal(etapaCobraAlgo({ pedeTarefa: false, diasLimite: null }), false);
});

test("basta uma das duas para a etapa cobrar", () => {
  assert.equal(etapaCobraAlgo({ pedeTarefa: true, diasLimite: null }), true);
  assert.equal(etapaCobraAlgo({ pedeTarefa: false, diasLimite: 5 }), true);
  assert.equal(etapaCobraAlgo({ pedeTarefa: true, diasLimite: 5 }), true);
});

/* --------------------------------------------------- O campo de prazo */

test("campo vazio é `Sem prazo`, e não erro", () => {
  // É a opção padrão e a mais comum: etapa nova nasce sem prazo.
  assert.deepEqual(lerPrazoDigitado(""), { ok: true, dias: null });
  assert.deepEqual(lerPrazoDigitado("   "), { ok: true, dias: null });
});

test("zero também vira sem prazo, em vez de ser recusado", () => {
  // Quem digita 0 está dizendo "não quero prazo aqui"; recusar seria cobrar
  // precisão que não ajuda ninguém.
  assert.deepEqual(lerPrazoDigitado("0"), { ok: true, dias: null });
});

test("número inteiro a partir de 1 passa", () => {
  assert.deepEqual(lerPrazoDigitado("1"), { ok: true, dias: PRAZO_MINIMO });
  assert.deepEqual(lerPrazoDigitado("10"), { ok: true, dias: 10 });
  assert.deepEqual(lerPrazoDigitado(" 45 "), { ok: true, dias: 45 });
});

test("negativo é recusado com mensagem que diz o que fazer", () => {
  const lido = lerPrazoDigitado("-3");
  assert.equal(lido.ok, false);
  if (!lido.ok) assert.match(lido.erro, /a partir de 1/);
});

test("fração e texto são recusados, e não viram NaN no banco", () => {
  for (const bruto of ["2,5", "2.5", "dez", "1e3x", "--4"]) {
    const lido = lerPrazoDigitado(bruto);
    assert.equal(lido.ok, false, `${bruto} devia ser recusado`);
  }
});

test("o rótulo de sem prazo é um só, para tela e resumo não divergirem", () => {
  assert.equal(SEM_PRAZO, "Sem prazo");
  assert.ok(
    resumoDaCobrancaDaEtapa({ pedeTarefa: true, diasLimite: null })
      .toLowerCase()
      .includes(SEM_PRAZO.toLowerCase()),
  );
});
