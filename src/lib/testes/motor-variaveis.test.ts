/**
 * O editor (src/lib/sequencia.ts) e o motor
 * (supabase/functions/motor-envios/variaveis.ts) renderizam o toque em mundos
 * diferentes: Next e Deno. Este teste roda os mesmos casos nos dois, para a
 * prévia do editor nunca mostrar uma coisa e o e-mail sair com outra.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  RODAPE_RESPOSTA as RODAPE_RESPOSTA_NO_APP,
  aplicarVariaveis as aplicarNoEditor,
  assuntoExibido,
  primeiroNome as primeiroNomeNoEditor,
} from "../sequencia.ts";
import {
  RODAPE_RESPOSTA as RODAPE_RESPOSTA_NO_MOTOR,
  aplicarVariaveis as aplicarNoMotor,
  assuntoDoEnvio,
  montarCorpo,
  primeiroNome as primeiroNomeNoMotor,
} from "../../../supabase/functions/motor-envios/variaveis.ts";

const CONTATOS = [
  { nome: "Marcelo Antunes", empresa: "Antunes Autopeças", cargo: "Comprador" },
  { nome: "  Renata  ", empresa: "Sapucaí Pneus", cargo: "" },
  { nome: "", empresa: "Distribuidora Mogiana", cargo: "Sócio" },
  { nome: null, empresa: null, cargo: null },
];

const TEXTOS = [
  "Oi {Nome}, tudo bem?",
  "A {Empresa} compra no boleto?",
  "{Nome}, como {Cargo} da {Empresa}, você decide isso?",
  "Sem variável nenhuma.",
  "{Nome}{Empresa}{Cargo}",
];

test("primeiroNome é igual no editor e no motor", () => {
  for (const contato of CONTATOS) {
    assert.equal(
      primeiroNomeNoEditor(contato.nome),
      primeiroNomeNoMotor(contato.nome),
      `primeiro nome divergiu para ${JSON.stringify(contato.nome)}`,
    );
  }
  assert.equal(primeiroNomeNoMotor("  Renata  "), "Renata");
});

test("as variáveis rendem igual no editor e no motor", () => {
  for (const contato of CONTATOS) {
    for (const texto of TEXTOS) {
      assert.equal(
        aplicarNoEditor(texto, contato),
        aplicarNoMotor(texto, contato),
        `divergiu em "${texto}" com ${JSON.stringify(contato)}`,
      );
    }
  }
});

test("variável sem valor fica visível nos dois", () => {
  const contato = { nome: "Marcelo", empresa: "Antunes", cargo: "" };
  assert.equal(aplicarNoEditor("Olá {Cargo}", contato), "Olá {Cargo}");
  assert.equal(aplicarNoMotor("Olá {Cargo}", contato), "Olá {Cargo}");
});

test("o Re: do motor bate com o que o editor mostra", () => {
  const etapas = [
    { assunto: "quem financia a sua revenda?", tipo_envio: "novo" },
    { assunto: "", tipo_envio: "resposta" },
    { assunto: "", tipo_envio: "resposta" },
  ];

  for (let i = 1; i < etapas.length; i++) {
    const noEditor = assuntoExibido(etapas, i);
    const noMotor = assuntoDoEnvio("resposta", "", "quem financia a sua revenda?");
    assert.equal(noEditor, noMotor, `assunto divergiu na etapa ${i + 1}`);
  }
});

test("o motor não empilha Re: quando o assunto anterior já tem", () => {
  assert.equal(assuntoDoEnvio("resposta", "", "Re: o boleto"), "Re: o boleto");
  assert.equal(assuntoDoEnvio("resposta", "", "RE: o boleto"), "RE: o boleto");
  assert.equal(assuntoDoEnvio("resposta", "", ""), "Re:");
});

test("novo e-mail usa o assunto da própria etapa, com as variáveis", () => {
  assert.equal(
    assuntoDoEnvio("novo", "{Empresa} compra no boleto?", null, {
      empresa: "Antunes Autopeças",
    }),
    "Antunes Autopeças compra no boleto?",
  );
});

test("o rodapé leva a assinatura e o convite a responder", () => {
  const corpo = montarCorpo({
    corpo: "Oi {Nome},\n\nTudo certo?",
    contato: { nome: "Marcelo Antunes" },
    assinatura: "Felipe Angelozzi · Órbita Solutions",
  });

  assert.equal(
    corpo,
    "Oi Marcelo,\n\nTudo certo?\n\n--\nFelipe Angelozzi · Órbita Solutions\n\n" +
      "Se não fizer sentido para você, é só me responder e eu não envio mais.",
  );
});

test("o e-mail não leva link nenhum", () => {
  const corpo = montarCorpo({
    corpo: "Oi {Nome}, tudo certo?",
    contato: { nome: "Marcelo" },
    assinatura: "Felipe Angelozzi · Órbita Solutions",
  });

  assert.ok(!corpo.includes("http"));
  assert.ok(!corpo.toLowerCase().includes("descadastr"));
  assert.ok(!corpo.includes("clique aqui"));
});

test("a prévia do editor mostra o mesmo rodapé que o motor escreve", () => {
  // Mesma constante nos dois lados: se um mudar sozinho, este teste quebra.
  assert.equal(RODAPE_RESPOSTA_NO_APP, RODAPE_RESPOSTA_NO_MOTOR);
  assert.ok(
    montarCorpo({ corpo: "oi", assinatura: "Felipe" }).endsWith(
      RODAPE_RESPOSTA_NO_APP,
    ),
  );
});
