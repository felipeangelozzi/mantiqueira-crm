import assert from "node:assert/strict";
import { test } from "node:test";
import {
  convitesPendentes,
  nomeNaLista,
  normalizarEmail,
  PAPEIS,
  PAPEL_PADRAO,
  papelValido,
  validarConvite,
  type ConviteDaLista,
  type MembroDaLista,
} from "../convite.ts";

/* ----------------------------------------------------------------- Papel */

test("os papéis são os dois de membros.papel, comercial primeiro", () => {
  assert.deepEqual([...PAPEIS], ["comercial", "admin"]);
});

test("o papel padrão é comercial, como o default da coluna", () => {
  assert.equal(PAPEL_PADRAO, "comercial");
});

test("papelValido aceita só os dois", () => {
  assert.equal(papelValido("admin"), true);
  assert.equal(papelValido("comercial"), true);
  assert.equal(papelValido("Admin"), false);
  assert.equal(papelValido("gerente"), false);
  assert.equal(papelValido(""), false);
  assert.equal(papelValido(null), false);
  assert.equal(papelValido(undefined), false);
  assert.equal(papelValido(3), false);
});

/* --------------------------------------------------------------- E-mail */

test("o e-mail vira minúsculas e perde o espaço das pontas", () => {
  assert.equal(normalizarEmail("  Felipe@Orbita.COM.br "), "felipe@orbita.com.br");
  assert.equal(normalizarEmail("ja@minusculo.com"), "ja@minusculo.com");
});

test("normalizarEmail aguenta nulo e indefinido", () => {
  assert.equal(normalizarEmail(null), "");
  assert.equal(normalizarEmail(undefined), "");
});

/* ------------------------------------------------------------- Convite */

const PERFIL = "3f1d6b0a-0f8e-4a7c-9f2e-1b2c3d4e5f60";

test("convite completo passa, já normalizado", () => {
  const r = validarConvite({
    nome: "  Ana Lima ",
    email: " ANA@orbita.com ",
    perfilId: PERFIL,
  });
  assert.equal(r.ok, true);
  assert.deepEqual(r.ok && r.convite, {
    nome: "Ana Lima",
    email: "ana@orbita.com",
    perfilId: PERFIL,
  });
});

test("sem nome não passa: o nome é o que vira membros.nome pelo gatilho", () => {
  const r = validarConvite({ nome: "   ", email: "ana@orbita.com", perfilId: PERFIL });
  assert.equal(r.ok, false);
  assert.match(r.ok === false ? r.erro : "", /nome/i);
});

test("sem e-mail não passa", () => {
  const r = validarConvite({ nome: "Ana", email: "", perfilId: PERFIL });
  assert.equal(r.ok, false);
  assert.match(r.ok === false ? r.erro : "", /e-mail/i);
});

test("e-mail malformado não passa", () => {
  for (const email of ["ana", "ana@", "@orbita.com", "ana orbita.com"]) {
    const r = validarConvite({ nome: "Ana", email, perfilId: PERFIL });
    assert.equal(r.ok, false, email);
  }
});

test("sem perfil não passa: entrar sem perfil é entrar sem alcançar nada", () => {
  const r = validarConvite({ nome: "Ana", email: "ana@orbita.com", perfilId: "  " });
  assert.equal(r.ok, false);
  assert.match(r.ok === false ? r.erro : "", /perfil/i);
});

/* --------------------------------------------------- Convites pendentes */

const CONVITES: ConviteDaLista[] = [
  { email: "ana@orbita.com", nome: "Ana", papel: "comercial", criadoEm: "2026-10-18T10:00:00Z" },
  { email: "bruno@orbita.com", nome: "Bruno", papel: "admin", criadoEm: "2026-10-19T10:00:00Z" },
];

const MEMBROS: MembroDaLista[] = [
  { userId: "u1", email: "ana@orbita.com", nome: "Ana", papel: "comercial" },
];

test("pendente é quem ainda não virou membro", () => {
  const pendentes = convitesPendentes(CONVITES, MEMBROS);
  assert.deepEqual(pendentes.map((c) => c.email), ["bruno@orbita.com"]);
});

test("o convite some da lista de pendentes pelo e-mail, não por coluna", () => {
  // A tabela `convites` não é limpa quando a pessoa entra: a linha da Ana
  // continua lá, e é a existência do membro que a tira dos pendentes.
  const pendentes = convitesPendentes(CONVITES, []);
  assert.equal(pendentes.length, 2);
});

test("maiúscula no e-mail do membro não deixa o convite preso em pendente", () => {
  const pendentes = convitesPendentes(CONVITES, [
    { userId: "u1", email: "ANA@Orbita.com", nome: "Ana", papel: "comercial" },
  ]);
  assert.deepEqual(pendentes.map((c) => c.email), ["bruno@orbita.com"]);
});

test("sem convite nenhum, a lista de pendentes é vazia", () => {
  assert.deepEqual(convitesPendentes([], MEMBROS), []);
});

/* ------------------------------------------------------------ Nome */

test("sem nome, a lista mostra o e-mail", () => {
  assert.equal(nomeNaLista({ nome: null, email: "ana@orbita.com" }), "ana@orbita.com");
  assert.equal(nomeNaLista({ nome: "   ", email: "ana@orbita.com" }), "ana@orbita.com");
  assert.equal(nomeNaLista({ nome: "Ana", email: "ana@orbita.com" }), "Ana");
});
