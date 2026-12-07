import assert from "node:assert/strict";
import { test } from "node:test";
import { caminhoCompleto, destinoSeguro } from "../retorno.ts";

/* ------------------------------------------- Destino de volta com query */

test("aceita caminho interno simples", () => {
  assert.equal(destinoSeguro("/negocios"), "/negocios");
});

test("aceita o caminho com a query junto, que é o caso do /oauth/consent", () => {
  assert.equal(
    destinoSeguro("/oauth/consent?authorization_id=abc123"),
    "/oauth/consent?authorization_id=abc123",
  );
});

test("aceita query com mais de um valor", () => {
  assert.equal(
    destinoSeguro("/configuracoes?aba=conexoes&linha=1"),
    "/configuracoes?aba=conexoes&linha=1",
  );
});

test("aceita âncora no fim", () => {
  assert.equal(destinoSeguro("/hoje?aba=x#tarefas"), "/hoje?aba=x#tarefas");
});

test("recusa endereço de fora e volta para o padrão", () => {
  assert.equal(destinoSeguro("https://exemplo.com/roubo"), "/hoje");
  assert.equal(destinoSeguro("http://exemplo.com"), "/hoje");
});

test("recusa //host, que o navegador trata como endereço de fora", () => {
  assert.equal(destinoSeguro("//exemplo.com/roubo"), "/hoje");
});

test("recusa /\\host, o outro jeito de sair do site", () => {
  assert.equal(destinoSeguro("/\\exemplo.com"), "/hoje");
});

test("recusa caminho sem barra no começo", () => {
  assert.equal(destinoSeguro("negocios"), "/hoje");
  assert.equal(destinoSeguro("javascript:alert(1)"), "/hoje");
});

test("recusa vazio, nulo e indefinido", () => {
  assert.equal(destinoSeguro(""), "/hoje");
  assert.equal(destinoSeguro(null), "/hoje");
  assert.equal(destinoSeguro(undefined), "/hoje");
  assert.equal(destinoSeguro("   "), "/hoje");
});

test("recusa caminho com quebra de linha, que é injeção de cabeçalho", () => {
  assert.equal(destinoSeguro("/hoje\nLocation: https://exemplo.com"), "/hoje");
  assert.equal(destinoSeguro("/hoje\r\nSet-Cookie: a=1"), "/hoje");
});

test("recusa caminho com espaço no meio", () => {
  assert.equal(destinoSeguro("/oauth/consent?id=a b"), "/hoje");
});

test("recusa caminho absurdamente longo", () => {
  assert.equal(destinoSeguro(`/hoje?x=${"a".repeat(600)}`), "/hoje");
});

test("o padrão pode ser trocado por quem chama", () => {
  assert.equal(destinoSeguro("fora", "/entrar"), "/entrar");
});

/* --------------------------------------------------- Caminho + query */

test("junta caminho e query, e não inventa ? quando não há query", () => {
  assert.equal(caminhoCompleto("/oauth/consent", "?authorization_id=1"), "/oauth/consent?authorization_id=1");
  assert.equal(caminhoCompleto("/hoje", ""), "/hoje");
});

test("o que o caminhoCompleto monta, o destinoSeguro aceita de volta", () => {
  const origem = caminhoCompleto("/oauth/consent", "?authorization_id=xyz");
  assert.equal(destinoSeguro(origem), origem);
});
