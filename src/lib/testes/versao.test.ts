import assert from "node:assert/strict";
import { test } from "node:test";
import {
  REPOSITORIO,
  ambienteDaBranch,
  detalheDaVersao,
  resumoDaVersao,
  urlDoCommit,
  type InfoDaVersao,
} from "../versao.ts";

/* ------------------------------------------- Branch vira ambiente */

test("main é produção", () => {
  assert.equal(ambienteDaBranch("main", true), "PROD");
});

test("hml é homologação", () => {
  assert.equal(ambienteDaBranch("hml", true), "HML");
});

test("branch de trabalho é prévia, e prévia não é ambiente", () => {
  assert.equal(ambienteDaBranch("feat/ADM-52-mcp-escrita", true), "DEV");
  assert.equal(ambienteDaBranch("fix/alguma-coisa", true), "DEV");
});

test("fora da Vercel é sempre DEV, mesmo na main", () => {
  assert.equal(ambienteDaBranch("main", false), "DEV");
  assert.equal(ambienteDaBranch("hml", false), "DEV");
});

test("sem branch nenhuma é DEV", () => {
  assert.equal(ambienteDaBranch("", true), "DEV");
  assert.equal(ambienteDaBranch(null, true), "DEV");
  assert.equal(ambienteDaBranch(undefined, true), "DEV");
});

test("maiúscula e espaço na branch não atrapalham", () => {
  assert.equal(ambienteDaBranch("  MAIN  ", true), "PROD");
  assert.equal(ambienteDaBranch("Hml", true), "HML");
});

test("branch parecida com main não vira produção", () => {
  assert.equal(ambienteDaBranch("mainline", true), "DEV");
  assert.equal(ambienteDaBranch("hotfix/main", true), "DEV");
  assert.equal(ambienteDaBranch("hml-teste", true), "DEV");
});

/* ------------------------------------------------ Link do commit */

test("o commit vira link do GitHub", () => {
  assert.equal(
    urlDoCommit("71e7bd9453475e0a3afe07a9371fcbb2975aaf5b"),
    `https://github.com/${REPOSITORIO}/commit/71e7bd9453475e0a3afe07a9371fcbb2975aaf5b`,
  );
});

test("sem commit não há link", () => {
  assert.equal(urlDoCommit(""), "");
  assert.equal(urlDoCommit("   "), "");
});

/* ------------------------------------------------------- Textos */

const INFO: InfoDaVersao = {
  versao: "1.0.0",
  ambiente: "HML",
  commit: "71e7bd9453475e0a3afe07a9371fcbb2975aaf5b",
  commitCurto: "71e7bd9",
  branch: "hml",
  buildEm: "2026-10-17T18:30:00.000Z",
};

test("o resumo de uma linha traz ambiente, versão e commit", () => {
  assert.equal(resumoDaVersao(INFO), "HML · v1.0.0 · 71e7bd9");
});

test("sem commit, o resumo não fica com separador solto", () => {
  assert.equal(
    resumoDaVersao({ ...INFO, commit: "", commitCurto: "" }),
    "HML · v1.0.0",
  );
});

test("a dica traz branch, SHA inteiro e a hora do build em São Paulo", () => {
  const detalhe = detalheDaVersao(INFO);
  assert.match(detalhe, /Branch: hml/);
  assert.match(detalhe, /Commit: 71e7bd9453475e0a3afe07a9371fcbb2975aaf5b/);
  // 18:30 UTC é 15:30 em São Paulo.
  assert.match(detalhe, /Build: 17\/10\/26, 15:30/);
});

test("rodando local, a dica diz isso em vez de ficar vazia", () => {
  assert.equal(
    detalheDaVersao({
      versao: "1.0.0",
      ambiente: "DEV",
      commit: "",
      commitCurto: "",
      branch: "",
      buildEm: "",
    }),
    "Rodando fora da Vercel.",
  );
});
