import assert from "node:assert/strict";
import { test } from "node:test";
import {
  SEM_TEXTO,
  decodificarEntidades,
  limparTrecho,
} from "../trecho.ts";

test("decodifica as entidades que o snippet do Gmail traz", () => {
  assert.equal(
    decodificarEntidades("Felipe &lt;felipe@orbita.com.br&gt;"),
    "Felipe <felipe@orbita.com.br>",
  );
  assert.equal(decodificarEntidades("Peças &amp; Cia"), "Peças & Cia");
  assert.equal(decodificarEntidades("&quot;oi&quot;"), '"oi"');
  assert.equal(decodificarEntidades("n&#227;o &#39;vai&#39;"), "não 'vai'");
  assert.equal(decodificarEntidades("n&#xE3;o"), "não");
  assert.equal(decodificarEntidades("a&nbsp;b"), "a b");
});

test("o &amp; é o último a sair, para não decodificar duas vezes", () => {
  assert.equal(decodificarEntidades("&amp;lt;tag&amp;gt;"), "&lt;tag&gt;");
});

test("o caso real: corta no De: e tira as entidades", () => {
  const bruto =
    "Oi, Tudo bem? De: Felipe Angelozzi &lt;felipe@orbitasolutions.com.br&gt; " +
    "Enviado: quarta-feira, 14 de outubro de 2026 16:31 Para: Marcelo Antunes " +
    "Assunto: quem financia a sua revenda?";

  assert.equal(limparTrecho(bruto), "Oi, Tudo bem?");
});

test("resposta do Gmail em português", () => {
  const bruto =
    "Faz sentido sim, podemos falar quinta de manhã? " +
    "Em qua., 14 de out. de 2026 às 16:31, Felipe Angelozzi " +
    "&lt;felipe@orbitasolutions.com.br&gt; escreveu: Oi Marcelo, …";

  assert.equal(
    limparTrecho(bruto),
    "Faz sentido sim, podemos falar quinta de manhã?",
  );
});

test("resposta do Outlook", () => {
  const bruto =
    "Quem cuida disso é o meu sócio. " +
    "De: Felipe Angelozzi &lt;felipe@orbitasolutions.com.br&gt; " +
    "Enviado: quarta-feira, 14 de outubro de 2026 16:31 " +
    "Para: Mariana Toledo &lt;mariana@toledopneus.com.br&gt;";

  assert.equal(limparTrecho(bruto), "Quem cuida disso é o meu sócio.");
});

test("resposta em inglês", () => {
  const bruto =
    "Thanks, let's talk next week. " +
    "On Wed, Oct 14, 2026 at 4:31 PM Felipe Angelozzi " +
    "&lt;felipe@orbitasolutions.com.br&gt; wrote: Hi Marcelo, …";

  assert.equal(limparTrecho(bruto), "Thanks, let's talk next week.");
});

test("assinatura de celular corta junto", () => {
  assert.equal(
    limparTrecho("Pode ser quinta. Enviado do meu iPhone"),
    "Pode ser quinta.",
  );
  assert.equal(
    limparTrecho("Sounds good. Sent from my iPhone"),
    "Sounds good.",
  );
});

test("linha citada com > corta, mas o > de e-mail não", () => {
  assert.equal(limparTrecho("Combinado.\n> Oi Marcelo, tudo bem?"), "Combinado.");
  // Aqui o ">" faz parte do endereço, e quem corta é o "De:".
  assert.equal(
    limparTrecho("Ok. De: Felipe &lt;felipe@orbita.com.br&gt;"),
    "Ok.",
  );
});

test("mensagem original em dois idiomas", () => {
  assert.equal(
    limparTrecho("Vamos sim. -----Original Message----- From: Felipe"),
    "Vamos sim.",
  );
  assert.equal(
    limparTrecho("Vamos sim. -----Mensagem original----- De: Felipe"),
    "Vamos sim.",
  );
});

test("resposta sem texto antes da citação vira o aviso", () => {
  assert.equal(
    limparTrecho("De: Felipe Angelozzi &lt;felipe@orbitasolutions.com.br&gt;"),
    SEM_TEXTO,
  );
  assert.equal(limparTrecho(""), SEM_TEXTO);
  assert.equal(limparTrecho(null), SEM_TEXTO);
  assert.equal(limparTrecho("   "), SEM_TEXTO);
});

test("resposta sem citação nenhuma fica inteira", () => {
  const texto = "Podemos falar quinta às 10h? Meu telefone é 16 99999-0000.";
  assert.equal(limparTrecho(texto), texto);
});

test("De: no meio de uma frase comum não corta", () => {
  // "de:" minúsculo e sem nome próprio em seguida não é citação.
  const texto = "O custo de: frete, imposto e seguro ainda não entrou.";
  assert.equal(limparTrecho(texto), texto);
});
