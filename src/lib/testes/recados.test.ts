import assert from "node:assert/strict";
import { test } from "node:test";
import { validarRecado } from "../recados.ts";
import { TONS_RECADO, TOM_RECADO, ehTomRecado } from "../rotulos.ts";

/* ----------------------------------------------------------------- Tom */

test("os três tons do recado, e o rótulo de cada um", () => {
  assert.deepEqual([...TONS_RECADO], ["informativo", "atencao", "comemoracao"]);
  for (const tom of TONS_RECADO) {
    assert.ok(TOM_RECADO[tom].rotulo.length > 0, tom);
  }
});

test("ehTomRecado recusa o que não está na lista", () => {
  assert.equal(ehTomRecado("informativo"), true);
  assert.equal(ehTomRecado("urgente"), false);
  assert.equal(ehTomRecado(""), false);
  assert.equal(ehTomRecado(null), false);
  assert.equal(ehTomRecado(undefined), false);
});

/* ------------------------------------------------------------ Validação */

test("recado completo passa, já aparado", () => {
  const r = validarRecado({
    titulo: "  Reunião na sexta  ",
    texto: "  Às 9h, na sala grande.  ",
    link: "https://orbitasolutions.com.br",
    tom: "atencao",
    fixado: true,
  });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.recado.titulo, "Reunião na sexta");
  assert.equal(r.recado.texto, "Às 9h, na sala grande.");
  assert.equal(r.recado.tom, "atencao");
  assert.equal(r.recado.fixado, true);
});

test("o título é obrigatório: é a única parte que a faixa sempre mostra", () => {
  const r = validarRecado({ titulo: "   " });
  assert.equal(r.ok, false);
  assert.match(r.ok === false ? r.erro : "", /título/i);
});

test("título longo demais não passa: a faixa é uma linha", () => {
  const r = validarRecado({ titulo: "a".repeat(121) });
  assert.equal(r.ok, false);
  assert.match(r.ok === false ? r.erro : "", /longo/i);
});

test("o texto é opcional, para o recado de uma linha não virar formulário", () => {
  const r = validarRecado({ titulo: "Sem texto" });
  assert.equal(r.ok, true);
  assert.equal(r.ok && r.recado.texto, "");
});

test("sem tom, vale informativo", () => {
  const r = validarRecado({ titulo: "Oi" });
  assert.equal(r.ok && r.recado.tom, "informativo");
});

test("tom fora da lista não passa", () => {
  const r = validarRecado({ titulo: "Oi", tom: "urgentíssimo" });
  assert.equal(r.ok, false);
  assert.match(r.ok === false ? r.erro : "", /tom/i);
});

test("o link precisa ser endereço de verdade", () => {
  for (const link of ["orbita.com", "javascript:alert(1)", "/interno"]) {
    const r = validarRecado({ titulo: "Oi", link });
    assert.equal(r.ok, false, link);
    assert.match(r.ok === false ? r.erro : "", /link/i);
  }
  assert.equal(validarRecado({ titulo: "Oi", link: "http://x.com" }).ok, true);
  assert.equal(validarRecado({ titulo: "Oi", link: "https://x.com" }).ok, true);
  assert.equal(validarRecado({ titulo: "Oi", link: "" }).ok, true);
});

test("o fim da exibição tem de ser depois do início", () => {
  const r = validarRecado({
    titulo: "Oi",
    inicioEm: "2026-10-21T10:00",
    fimEm: "2026-10-21T09:00",
  });
  assert.equal(r.ok, false);
  assert.match(r.ok === false ? r.erro : "", /depois do início/i);
});

test("período aberto dos dois lados passa: começa agora e não termina", () => {
  const r = validarRecado({ titulo: "Oi", inicioEm: "", fimEm: "" });
  assert.equal(r.ok, true);
  assert.equal(r.ok && r.recado.inicioEm, "");
  assert.equal(r.ok && r.recado.fimEm, "");
});

test("fixado só é verdade quando vem verdade", () => {
  assert.equal(validarRecado({ titulo: "Oi" }).ok && true, true);
  const semFixar = validarRecado({ titulo: "Oi" });
  assert.equal(semFixar.ok && semFixar.recado.fixado, false);
});
