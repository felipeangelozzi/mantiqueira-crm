import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AVISO_DE_VAZAMENTO,
  conferirRegras,
  lerLinkDeAuth,
  mensagemDoErroDeSenha,
  MINIMO_DA_SENHA,
  senhaCumpreAsRegras,
  TIPOS_DE_LINK,
  validarSenha,
  type ChaveDaRegra,
} from "../senha.ts";

/** Uma senha que cumpre as cinco exigências, para os testes de outra coisa. */
const BOA = "Orbita2026!x";

function faltando(senha: string): ChaveDaRegra[] {
  return conferirRegras(senha)
    .filter((r) => !r.cumprida)
    .map((r) => r.chave);
}

/* ---------------------------------------------------------- Regras */

test("o mínimo da senha é 10, acima dos 6 de fábrica do Supabase", () => {
  assert.equal(MINIMO_DA_SENHA, 10);
});

test("são cinco exigências, nesta ordem", () => {
  assert.deepEqual(
    conferirRegras("").map((r) => r.chave),
    ["tamanho", "minuscula", "maiuscula", "numero", "simbolo"],
  );
});

test("a lista vem inteira mesmo com a senha vazia, para a tela mostrar antes", () => {
  const regras = conferirRegras("");
  assert.equal(regras.length, 5);
  assert.ok(regras.every((r) => !r.cumprida));
  // O texto de cada uma é o que a tela imprime: nenhum fica vazio.
  assert.ok(regras.every((r) => r.texto.length > 0));
});

test("o texto do tamanho sai da constante, para não divergir da validação", () => {
  const tamanho = conferirRegras("").find((r) => r.chave === "tamanho");
  assert.ok(tamanho?.texto.includes(String(MINIMO_DA_SENHA)));
});

test("uma senha completa cumpre as cinco", () => {
  assert.deepEqual(faltando(BOA), []);
  assert.equal(senhaCumpreAsRegras(BOA), true);
});

test("cada exigência que falta é apontada sozinha", () => {
  // Em cada caso falta exatamente uma, e é a que o nome do caso diz.
  assert.deepEqual(faltando("Orbita2026"), ["simbolo"]);
  assert.deepEqual(faltando("ORBITA2026!"), ["minuscula"]);
  assert.deepEqual(faltando("orbita2026!"), ["maiuscula"]);
  assert.deepEqual(faltando("OrbitaOrbita!"), ["numero"]);
  assert.deepEqual(faltando("Orb2026!"), ["tamanho"]);
});

test("senha vazia não cumpre nenhuma", () => {
  assert.deepEqual(faltando(""), [
    "tamanho",
    "minuscula",
    "maiuscula",
    "numero",
    "simbolo",
  ]);
  assert.equal(senhaCumpreAsRegras(""), false);
});

/*
  OS CONJUNTOS SÃO OS DO SUPABASE, E A TELA NÃO PODE SER MAIS GENEROSA.

  Se "ç" contasse como minúscula aqui e não lá, a pessoa veria as cinco
  regras marcadas e o servidor recusaria mesmo assim. Os casos abaixo
  guardam justamente a estreiteza.
*/

test("letra acentuada NÃO conta: o Supabase trabalha em ASCII", () => {
  // O único caractere minúsculo seria o "ç", e ele não conta.
  assert.deepEqual(faltando("ABCDEF2026!ç"), ["minuscula"]);
  // O único caractere maiúsculo seria o "Á", e ele não conta.
  assert.deepEqual(faltando("abcdef2026!Á"), ["maiuscula"]);
});

test("uma senha toda em maiúsculas não tem minúscula", () => {
  assert.deepEqual(faltando("SENHACAO2026!"), ["minuscula"]);
});

test("acento é PERMITIDO na senha, só não cumpre regra nenhuma", () => {
  // Nada aqui recusa caractere: as regras só perguntam se existe ao menos um
  // de cada grupo. O "ç" entra na senha e quem cumpre a minúscula é o resto.
  assert.deepEqual(faltando("Senhaç2026!"), []);
  assert.deepEqual(validarSenha("Senhaç2026!", "Senhaç2026!"), { ok: true });
});

test("os 32 símbolos da documentação do Supabase contam", () => {
  // A lista literal de guides/auth/password-security.
  const aceitos = "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~";
  assert.equal(aceitos.length, 32);
  for (const simbolo of aceitos) {
    assert.deepEqual(faltando(`Orbita2026${simbolo}`), [], simbolo);
  }
});

test("símbolo fora da lista do Supabase NÃO conta", () => {
  // £ e § são símbolos para o Unicode e não para o Supabase. Contá-los aqui
  // deixaria a lista verde e o servidor recusando.
  for (const fora of ["£", "§", "€", "±", "¢", "°"]) {
    assert.deepEqual(faltando(`Orbita2026${fora}`), ["simbolo"], fora);
  }
});

test("espaço não conta como símbolo", () => {
  // Senão "Orbita 2026" passaria sem nenhum símbolo de verdade.
  assert.deepEqual(faltando("Orbita 2026"), ["simbolo"]);
});

test("número de outro alfabeto NÃO conta como número", () => {
  // ٢٠٢٦ são dígitos para o Unicode e não para o Supabase.
  assert.deepEqual(faltando("Orbitaxyz٢٠٢٦!"), ["numero"]);
});

test("o texto de cada regra diz o conjunto aceito", () => {
  const porChave = Object.fromEntries(conferirRegras("").map((r) => [r.chave, r.texto]));
  assert.match(porChave.minuscula, /a-z/);
  assert.match(porChave.maiuscula, /A-Z/);
  assert.match(porChave.numero, /0-9/);
  // O símbolo mostra uma amostra legível, não os 32: aspas, barra invertida e
  // crase numa linha de ajuda viram ruído.
  assert.match(porChave.simbolo, /!/);
  assert.match(porChave.simbolo, /@/);
});

test("o aviso de vazamento existe e fala de vazamento", () => {
  // Fica fora das cinco de propósito: quem decide é o HaveIBeenPwned, no
  // servidor, e a tela não tem como marcá-lo enquanto a pessoa digita.
  assert.match(AVISO_DE_VAZAMENTO, /vazamento/i);
});

/* --------------------------------------------------------- Validação */

test("senha boa com confirmação igual passa", () => {
  assert.deepEqual(validarSenha(BOA, BOA), { ok: true });
});

test("senha vazia não passa", () => {
  const r = validarSenha("", "");
  assert.equal(r.ok, false);
  assert.match(r.ok === false ? r.erro : "", /informe a senha/i);
});

test("a mensagem lista o que falta, com as mesmas palavras da tela", () => {
  const r = validarSenha("orbita2026", "orbita2026");
  assert.equal(r.ok, false);
  const erro = r.ok === false ? r.erro : "";
  assert.match(erro, /ainda precisa de/i);
  assert.match(erro, /mai(ú|u)scula/i);
  assert.match(erro, /s(í|i)mbolo/i);
  // O que já está cumprido não aparece na frase.
  assert.ok(!/min(ú|u)scula/i.test(erro));
});

test("senha curta não passa, e a mensagem diz o número", () => {
  const r = validarSenha("Orb2026!", "Orb2026!");
  assert.equal(r.ok, false);
  assert.ok(r.ok === false && r.erro.includes(String(MINIMO_DA_SENHA)));
});

test("exatamente o mínimo passa, se cumprir o resto", () => {
  const dez = "Orbita26!a";
  assert.equal(dez.length, MINIMO_DA_SENHA);
  assert.deepEqual(validarSenha(dez, dez), { ok: true });
});

test("um caractere abaixo do mínimo não passa", () => {
  const nove = "Orbita26!";
  assert.equal(nove.length, MINIMO_DA_SENHA - 1);
  assert.equal(validarSenha(nove, nove).ok, false);
});

test("confirmação vazia não passa", () => {
  const r = validarSenha(BOA, "");
  assert.equal(r.ok, false);
  assert.match(r.ok === false ? r.erro : "", /repita/i);
});

test("confirmação diferente não passa", () => {
  const r = validarSenha(BOA, BOA + "x");
  assert.equal(r.ok, false);
  assert.match(r.ok === false ? r.erro : "", /n(ã|a)o conferem/i);
});

test("as regras são conferidas antes da confirmação", () => {
  // Senão a pessoa corrigiria a confirmação para descobrir, só então, que a
  // senha não servia.
  const r = validarSenha("orbita", "outracoisa");
  assert.equal(r.ok, false);
  assert.match(r.ok === false ? r.erro : "", /ainda precisa de/i);
});

test("espaço conta como caractere: a senha não é aparada", () => {
  // Aparar mudaria a senha sem avisar, e a pessoa não entraria na vez seguinte.
  const comEspaco = "  Orbita2026!  ";
  assert.deepEqual(validarSenha(comEspaco, comEspaco), { ok: true });
});

/* -------------------------------------------------------------- O link */

test("os tipos aceitos são invite e recovery", () => {
  assert.deepEqual([...TIPOS_DE_LINK], ["invite", "recovery"]);
});

test("link do convite é lido", () => {
  assert.deepEqual(lerLinkDeAuth("abc123", "invite"), {
    ok: true,
    tokenHash: "abc123",
    tipo: "invite",
  });
});

test("link de recuperação é lido", () => {
  assert.deepEqual(lerLinkDeAuth("xyz", "recovery"), {
    ok: true,
    tokenHash: "xyz",
    tipo: "recovery",
  });
});

test("sem token_hash ou sem type, o motivo é faltando", () => {
  assert.deepEqual(lerLinkDeAuth(null, "invite"), { ok: false, motivo: "faltando" });
  assert.deepEqual(lerLinkDeAuth("abc", null), { ok: false, motivo: "faltando" });
  assert.deepEqual(lerLinkDeAuth("", ""), { ok: false, motivo: "faltando" });
  assert.deepEqual(lerLinkDeAuth("   ", "invite"), { ok: false, motivo: "faltando" });
});

test("outro type não é desta tela", () => {
  // signup, magiclink e email_change existem no Supabase e não terminam em
  // senha nenhuma: aceitar levaria a pessoa a uma tela que não resolve nada.
  for (const tipo of ["signup", "magiclink", "email_change", "INVITE"]) {
    assert.deepEqual(lerLinkDeAuth("abc", tipo), { ok: false, motivo: "tipo" }, tipo);
  }
});

/* ------------------------------------------------------- Erro do Supabase */

test("o erro de senha curta do Supabase vira a frase do projeto", () => {
  const m = mensagemDoErroDeSenha("Password should be at least 8 characters");
  assert.ok(m.includes(String(MINIMO_DA_SENHA)));
  assert.ok(!m.toLowerCase().includes("password"));
});

test("senha igual à anterior tem mensagem própria", () => {
  assert.match(
    mensagemDoErroDeSenha("New password should be different from the old password."),
    /diferente da anterior/i,
  );
});

test("senha vazada tem mensagem própria, e não mostra o texto técnico", () => {
  // É o caso que a tela não consegue antecipar: as cinco regras podem estar
  // todas marcadas e o Supabase recusar mesmo assim.
  for (const bruto of [
    "Password is known to be weak and easy to guess",
    "weak_password: password found in a data breach",
    "This password has been pwned",
  ]) {
    const m = mensagemDoErroDeSenha(bruto);
    assert.match(m, /vazamento/i, bruto);
    assert.ok(!m.toLowerCase().includes("password"), bruto);
    assert.ok(!m.toLowerCase().includes("pwned"), bruto);
  }
});

test("erro de complexidade manda conferir a lista do campo", () => {
  // A tela e a ação não deixam chegar aqui. Se chegar, é porque a exigência
  // do Supabase mudou e a nossa lista ficou para trás.
  for (const bruto of [
    "Password should contain at least one of the following: lowercase",
    "Password must have uppercase, digits and symbols",
  ]) {
    assert.match(mensagemDoErroDeSenha(bruto), /lista/i, bruto);
  }
});

test("link vencido manda pedir outro", () => {
  assert.match(mensagemDoErroDeSenha("Token has expired or is invalid"), /venceu/i);
});

test("erro desconhecido não vaza o texto do servidor", () => {
  const m = mensagemDoErroDeSenha("some internal failure 0x80");
  assert.ok(!m.includes("0x80"));
  assert.match(m, /tente de novo/i);
});

test("erro nulo também tem frase", () => {
  assert.match(mensagemDoErroDeSenha(null), /tente de novo/i);
  assert.match(mensagemDoErroDeSenha(undefined), /tente de novo/i);
});
