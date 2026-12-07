import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cnpjValido,
  cpfOuCnpjValido,
  cpfValido,
  emailValido,
  formatarCpfCnpj,
  formatarTelefone,
  lerNumero,
  telefoneValido,
} from "../validadores.ts";

/* -------------------------------------------------------------- CPF */

test("CPF válido passa, com e sem pontuação", () => {
  assert.equal(cpfValido("529.982.247-25"), true);
  assert.equal(cpfValido("52998224725"), true);
});

test("CPF com dígito verificador errado é recusado", () => {
  // Último dígito trocado de 5 para 6.
  assert.equal(cpfValido("529.982.247-26"), false);
  assert.equal(cpfValido("111.444.777-36"), false);
});

test("CPF de dígitos repetidos é recusado, mesmo passando na conta", () => {
  assert.equal(cpfValido("111.111.111-11"), false);
  assert.equal(cpfValido("00000000000"), false);
});

test("CPF com tamanho errado é recusado", () => {
  assert.equal(cpfValido("5299822472"), false);
  assert.equal(cpfValido("529982247250"), false);
  assert.equal(cpfValido(""), false);
  assert.equal(cpfValido(null), false);
});

/* ------------------------------------------------------------- CNPJ */

test("CNPJ válido passa, com e sem pontuação", () => {
  assert.equal(cnpjValido("11.222.333/0001-81"), true);
  assert.equal(cnpjValido("11222333000181"), true);
});

test("CNPJ com dígito verificador errado é recusado", () => {
  assert.equal(cnpjValido("11.222.333/0001-82"), false);
  assert.equal(cnpjValido("11.222.333/0001-91"), false);
});

test("CNPJ de dígitos repetidos é recusado", () => {
  assert.equal(cnpjValido("11.111.111/1111-11"), false);
});

test("CNPJ com tamanho errado é recusado", () => {
  assert.equal(cnpjValido("1122233300018"), false);
  assert.equal(cnpjValido("112223330001811"), false);
});

test("o campo CPF/CNPJ aceita os dois e recusa o resto", () => {
  assert.equal(cpfOuCnpjValido("529.982.247-25"), true);
  assert.equal(cpfOuCnpjValido("11.222.333/0001-81"), true);
  // 12 dígitos não é nem um nem outro.
  assert.equal(cpfOuCnpjValido("112223330001"), false);
  assert.equal(cpfOuCnpjValido(""), false);
});

test("CPF e CNPJ saem formatados como o brasileiro escreve", () => {
  assert.equal(formatarCpfCnpj("52998224725"), "529.982.247-25");
  assert.equal(formatarCpfCnpj("11222333000181"), "11.222.333/0001-81");
  // Tamanho inesperado volta como veio, em vez de virar lixo.
  assert.equal(formatarCpfCnpj("123"), "123");
});

/* ---------------------------------------------------------- E-mail */

test("e-mail precisa de usuário, arroba e domínio com ponto", () => {
  assert.equal(emailValido("felipe@orbitasolutions.com.br"), true);
  assert.equal(emailValido("a@b.co"), true);
  assert.equal(emailValido("felipe@orbitasolutions"), false);
  assert.equal(emailValido("felipe.orbitasolutions.com.br"), false);
  assert.equal(emailValido("@orbita.com.br"), false);
  assert.equal(emailValido("com espaço@orbita.com.br"), false);
  assert.equal(emailValido(""), false);
});

/* -------------------------------------------------------- Telefone */

test("celular com 11 dígitos e nono dígito 9 passa", () => {
  assert.equal(telefoneValido("(16) 99123-4567"), true);
  assert.equal(telefoneValido("16991234567"), true);
});

test("fixo com 10 dígitos passa", () => {
  assert.equal(telefoneValido("(16) 3123-4567"), true);
  assert.equal(telefoneValido("1631234567"), true);
});

test("número copiado do WhatsApp, com o 55 na frente, também passa", () => {
  assert.equal(telefoneValido("5516991234567"), true);
  assert.equal(telefoneValido("+55 (16) 3123-4567"), true);
});

test("DDD inválido é recusado", () => {
  assert.equal(telefoneValido("(01) 99123-4567"), false);
  assert.equal(telefoneValido("(10) 99123-4567"), false);
});

test("celular de 11 dígitos sem o 9 é recusado", () => {
  assert.equal(telefoneValido("16891234567"), false);
});

test("fixo começando com 0 ou 1 é recusado", () => {
  assert.equal(telefoneValido("1601234567"), false);
  assert.equal(telefoneValido("1611234567"), false);
});

test("tamanho fora de 10 e 11 dígitos é recusado", () => {
  assert.equal(telefoneValido("991234567"), false);
  assert.equal(telefoneValido("169912345678"), false);
  assert.equal(telefoneValido(""), false);
  assert.equal(telefoneValido(null), false);
});

test("telefone sai formatado conforme o tamanho", () => {
  assert.equal(formatarTelefone("16991234567"), "(16) 99123-4567");
  assert.equal(formatarTelefone("1631234567"), "(16) 3123-4567");
  assert.equal(formatarTelefone("123"), "123");
});

/* ---------------------------------------------------------- Número */

test("número aceita o padrão brasileiro e o do input", () => {
  assert.equal(lerNumero("1.200,50"), 1200.5);
  assert.equal(lerNumero("1200.50"), 1200.5);
  assert.equal(lerNumero("42"), 42);
  assert.equal(lerNumero("-3,5"), -3.5);
  assert.equal(lerNumero(7), 7);
});

test("número vazio ou sem dígito devolve nulo, para separar vazio de zero", () => {
  assert.equal(lerNumero(""), null);
  assert.equal(lerNumero("   "), null);
  assert.equal(lerNumero("abc"), null);
  assert.equal(lerNumero(null), null);
  assert.equal(lerNumero(Number.NaN), null);
  // Zero digitado é zero, não vazio.
  assert.equal(lerNumero("0"), 0);
});
