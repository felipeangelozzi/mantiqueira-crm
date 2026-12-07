import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LARGURA_EXPANDIDO,
  LARGURA_RECOLHIDO,
  MENU_RECOLHIDO_PADRAO,
  ehMenuRecolhido,
  mostraEtiquetaDeVersao,
} from "../menuRecolhido.ts";

/* --------------------------------------------- Cookie do menu */

test("só o valor 1 recolhe o menu", () => {
  assert.equal(ehMenuRecolhido("1"), true);
  assert.equal(ehMenuRecolhido("0"), false);
  assert.equal(ehMenuRecolhido(""), false);
  assert.equal(ehMenuRecolhido(undefined), false);
  assert.equal(ehMenuRecolhido(null), false);
});

test("quem nunca escolheu vê o menu aberto", () => {
  assert.equal(MENU_RECOLHIDO_PADRAO, false);
});

test("o menu recolhido é mais estreito que o aberto", () => {
  assert.ok(LARGURA_RECOLHIDO < LARGURA_EXPANDIDO);
});

/* ------------------------------------- Etiqueta de versão (ADM-56) */

test("recolhido, a etiqueta de versão não é renderizada", () => {
  assert.equal(mostraEtiquetaDeVersao(true), false);
});

test("aberto, a etiqueta de versão aparece", () => {
  assert.equal(mostraEtiquetaDeVersao(false), true);
});

test("o estado do menu é o único que decide a etiqueta", () => {
  // Sem exceção por ambiente: nem PROD nem HML mudam a regra. Se um dia
  // mudar, é aqui que o teste quebra primeiro.
  assert.equal(mostraEtiquetaDeVersao(ehMenuRecolhido("1")), false);
  assert.equal(mostraEtiquetaDeVersao(ehMenuRecolhido("0")), true);
  assert.equal(mostraEtiquetaDeVersao(MENU_RECOLHIDO_PADRAO), true);
});
