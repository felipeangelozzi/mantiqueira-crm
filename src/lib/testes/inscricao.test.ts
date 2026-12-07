import assert from "node:assert/strict";
import { test } from "node:test";
import { emailValido, podeInscrever, resumirSelecao } from "../inscricao.ts";

test("nominal validado entra sem aviso", () => {
  const r = podeInscrever({ qualidade_email: "nominal_validado", email: "a@b.com.br" });
  assert.equal(r.pode, true);
  assert.equal(r.pode && r.aviso, undefined);
});

test("quem descadastrou é bloqueado", () => {
  const porFlag = podeInscrever({
    descadastrado: true,
    qualidade_email: "nominal",
    email: "a@b.com.br",
  });
  assert.equal(porFlag.pode, false);

  const porData = podeInscrever({
    descadastrado_em: "2026-10-01T00:00:00Z",
    qualidade_email: "nominal",
    email: "a@b.com.br",
  });
  assert.equal(porData.pode, false);
});

test("sem e-mail é bloqueado, pelo campo ou pela qualidade", () => {
  assert.equal(podeInscrever({ qualidade_email: "sem_email" }).pode, false);
  assert.equal(podeInscrever({ qualidade_email: "nominal", email: null }).pode, false);
  assert.equal(podeInscrever({ qualidade_email: "nominal", email: "" }).pode, false);
});

test("genérico e não avaliado avisam, mas não bloqueiam", () => {
  const generico = podeInscrever({ qualidade_email: "generico", email: "sac@b.com.br" });
  assert.equal(generico.pode, true);
  assert.ok(generico.pode && generico.aviso);

  const naoAvaliado = podeInscrever({ qualidade_email: "nao_avaliado", email: "a@b.com.br" });
  assert.equal(naoAvaliado.pode, true);
  assert.ok(naoAvaliado.pode && naoAvaliado.aviso);
});

test("descadastro vence a qualidade do e-mail", () => {
  const r = podeInscrever({
    descadastrado: true,
    qualidade_email: "nominal_validado",
    email: "a@b.com.br",
  });
  assert.equal(r.pode, false);
  assert.match(r.pode === false ? r.motivo : "", /descadastro/i);
});

test("qualidade ausente é tratada como não avaliada", () => {
  const r = podeInscrever({ email: "a@b.com.br" });
  assert.equal(r.pode, true);
  assert.ok(r.pode && r.aviso);
});

test("resumo de uma seleção em massa", () => {
  const resumo = resumirSelecao([
    { qualidade_email: "nominal_validado", email: "a@b.com.br" },
    { qualidade_email: "generico", email: "sac@b.com.br" },
    { qualidade_email: "sem_email" },
    { descadastrado: true, qualidade_email: "nominal", email: "c@b.com.br" },
  ]);
  assert.deepEqual(resumo, { liberados: 2, bloqueados: 2, comAviso: 1 });
});

test("e-mail precisa ter domínio com ponto", () => {
  assert.equal(emailValido("mariana@casaforte.com.br"), true);
  assert.equal(emailValido("a@b.co"), true);
  assert.equal(emailValido("mariana@casaforte"), false, "falta o domínio");
  assert.equal(emailValido("mariana"), false);
  assert.equal(emailValido("mariana @casaforte.com.br"), false);
  assert.equal(emailValido("a@@b.com"), false);
  assert.equal(emailValido(""), false);
});
