import assert from "node:assert/strict";
import { test } from "node:test";
import {
  dadosDaEmpresa,
  dadosDoContato,
  dominioDoEmail,
  dominioDoSite,
  empresaDuplicada,
  formatarCnpj,
  instagramParaGravar,
  instagramValido,
  mesmoCnpj,
  mesmoDominio,
  mesmoEmail,
  normalizarEmail,
  whatsappParaGravar,
  whatsappValido,
  type ContatoDigitado,
  type EmpresaDigitada,
} from "../cadastros.ts";

function contato(extra: Partial<ContatoDigitado> = {}): ContatoDigitado {
  return {
    nome: "Ana",
    sobrenome: "Souza",
    email: "ana@alfa.com.br",
    cargo: "Compras",
    telefone: "(16) 99123-4567",
    empresaId: null,
    papel: "fornecedor",
    origem: "prospeccao_b2b",
    qualidade: "nao_avaliado",
    ...extra,
  };
}

function empresa(extra: Partial<EmpresaDigitada> = {}): EmpresaDigitada {
  return {
    nome: "Rede Alfa",
    cnpj: "",
    site: "",
    cidade: "",
    uf: "",
    segmento: "",
    lote: "",
    faixaFaturamento: "",
    estagio: "lead",
    ...extra,
  };
}

/* ------------------------------------------------- Duplicado por e-mail */

test("e-mail comparável ignora espaço e maiúscula", () => {
  assert.equal(normalizarEmail("  Ana@Alfa.COM.br "), "ana@alfa.com.br");
  assert.equal(normalizarEmail(null), "");
});

test("mesmo e-mail casa sem diferenciar maiúscula", () => {
  assert.equal(mesmoEmail("Ana@Alfa.com.br", "ana@alfa.com.br"), true);
  assert.equal(mesmoEmail(" ana@alfa.com.br ", "ana@alfa.com.br"), true);
  assert.equal(mesmoEmail("ana@alfa.com.br", "bruno@alfa.com.br"), false);
});

test("e-mail vazio nunca conta como repetido", () => {
  // Dois contatos sem e-mail não são a mesma pessoa.
  assert.equal(mesmoEmail("", ""), false);
  assert.equal(mesmoEmail(null, null), false);
  assert.equal(mesmoEmail("  ", "ana@alfa.com.br"), false);
});

/* ------------------------------------------------- Domínio e duplicado */

test("domínio do site tira protocolo, www, porta e caminho", () => {
  assert.equal(dominioDoSite("https://www.Alfa.com.br/contato"), "alfa.com.br");
  assert.equal(dominioDoSite("http://alfa.com.br"), "alfa.com.br");
  assert.equal(dominioDoSite("alfa.com.br/sobre?a=1"), "alfa.com.br");
  assert.equal(dominioDoSite("alfa.com.br:8080"), "alfa.com.br");
  assert.equal(dominioDoSite("  WWW.ALFA.COM.BR  "), "alfa.com.br");
});

test("texto sem ponto não é domínio", () => {
  assert.equal(dominioDoSite("rede alfa"), "");
  assert.equal(dominioDoSite(""), "");
  assert.equal(dominioDoSite(null), "");
});

test("subdomínio diferente é site diferente", () => {
  // loja.alfa.com.br e alfa.com.br podem ser empresas diferentes.
  assert.equal(mesmoDominio("loja.alfa.com.br", "alfa.com.br"), false);
  assert.equal(mesmoDominio("www.alfa.com.br", "https://alfa.com.br/"), true);
});

test("domínio do e-mail sai da parte depois do arroba", () => {
  assert.equal(dominioDoEmail("Ana@Alfa.com.br"), "alfa.com.br");
  assert.equal(dominioDoEmail("ana"), "");
  assert.equal(dominioDoEmail(null), "");
});

test("CNPJ repetido ignora a pontuação", () => {
  assert.equal(mesmoCnpj("11.222.333/0001-81", "11222333000181"), true);
  assert.equal(mesmoCnpj("11222333000181", "11222333000182"), false);
});

test("CNPJ incompleto nunca conta como repetido", () => {
  assert.equal(mesmoCnpj("112223330001", "112223330001"), false);
  assert.equal(mesmoCnpj("", ""), false);
  assert.equal(mesmoCnpj(null, null), false);
});

/* ------------------------------------------- Qual empresa é a repetida */

const EXISTENTES = [
  { id: "a", nome: "Alfa Matriz", cnpj: "11.222.333/0001-81", site: "alfa.com.br" },
  { id: "b", nome: "Beta", cnpj: "11.444.777/0001-61", site: "beta.com.br" },
];

test("CNPJ igual aponta a empresa, com o motivo escrito", () => {
  const achada = empresaDuplicada({ cnpj: "11222333000181", site: "" }, EXISTENTES);
  assert.equal(achada?.id, "a");
  assert.equal(achada?.motivo, "o mesmo CNPJ");
});

test("site igual aponta a empresa quando o CNPJ não bate", () => {
  const achada = empresaDuplicada(
    { cnpj: "", site: "https://www.beta.com.br/contato" },
    EXISTENTES,
  );
  assert.equal(achada?.id, "b");
  assert.equal(achada?.motivo, "o mesmo site (beta.com.br)");
});

test("CNPJ vale mais que domínio: identidade ganha de indício", () => {
  const achada = empresaDuplicada(
    { cnpj: "11.444.777/0001-61", site: "alfa.com.br" },
    EXISTENTES,
  );
  assert.equal(achada?.id, "b");
  assert.equal(achada?.motivo, "o mesmo CNPJ");
});

test("sem CNPJ nem site parecido, nada é apontado", () => {
  assert.equal(empresaDuplicada({ cnpj: "", site: "" }, EXISTENTES), null);
  assert.equal(
    empresaDuplicada({ cnpj: "99.999.999/0001-99", site: "gama.com.br" }, EXISTENTES),
    null,
  );
});

/* --------------------------------------------- Dados do formulário */

test("campo em branco vira nulo, não string vazia", () => {
  const linha = dadosDoContato(
    contato({ sobrenome: "  ", cargo: "", telefone: "   " }),
  );
  assert.equal(linha.sobrenome, null);
  assert.equal(linha.cargo, null);
  assert.equal(linha.telefone, null);
});

test("o e-mail é gravado já normalizado", () => {
  const linha = dadosDoContato(contato({ email: "  Ana@ALFA.com.br " }));
  assert.equal(linha.email, "ana@alfa.com.br");
});

test("contato sem e-mail nasce como sem_email, não como não avaliado", () => {
  // É o que `podeInscrever` lê para barrar a inscrição.
  const linha = dadosDoContato(contato({ email: "", qualidade: "nominal" }));
  assert.equal(linha.email, null);
  assert.equal(linha.qualidade_email, "sem_email");
});

test("com e-mail, a qualidade escolhida é respeitada", () => {
  const linha = dadosDoContato(contato({ qualidade: "nominal_validado" }));
  assert.equal(linha.qualidade_email, "nominal_validado");
});

test("o nome perde o espaço sobrando", () => {
  assert.equal(dadosDoContato(contato({ nome: "  Ana  " })).nome, "Ana");
});

test("empresa sem escolha vira nulo, e com escolha vai o id", () => {
  assert.equal(dadosDoContato(contato({ empresaId: null })).empresa_id, null);
  assert.equal(dadosDoContato(contato({ empresaId: "e1" })).empresa_id, "e1");
});

/* ----------------------------------------------- Dados da empresa */

test("o CNPJ é gravado formatado, como o banco já guarda", () => {
  assert.equal(formatarCnpj("11222333000181"), "11.222.333/0001-81");
  assert.equal(formatarCnpj("11.222.333/0001-81"), "11.222.333/0001-81");
});

test("CNPJ de tamanho inesperado volta como veio, sem virar lixo", () => {
  assert.equal(formatarCnpj("123"), "123");
  assert.equal(formatarCnpj(""), null);
  assert.equal(formatarCnpj(null), null);
});

test("a UF é gravada em maiúscula, para o filtro casar", () => {
  assert.equal(dadosDaEmpresa(empresa({ uf: "sp" })).uf, "SP");
  assert.equal(dadosDaEmpresa(empresa({ uf: "  " })).uf, null);
});

test("estágio vazio cai no padrão lead", () => {
  assert.equal(dadosDaEmpresa(empresa({ estagio: "" })).estagio, "lead");
  assert.equal(dadosDaEmpresa(empresa({ estagio: "cliente" })).estagio, "cliente");
});

test("segmento e faixa em branco viram nulo", () => {
  const linha = dadosDaEmpresa(empresa({ segmento: "", faixaFaturamento: "  " }));
  assert.equal(linha.segmento, null);
  assert.equal(linha.faixa_faturamento, null);
});

test("o lote é texto livre e vai como foi digitado, sem espaço sobrando", () => {
  const linha = dadosDaEmpresa(empresa({ lote: "  Lote 2 - 138-170km de SJBV " }));
  assert.equal(linha.lote, "Lote 2 - 138-170km de SJBV");
});

test("Instagram vira @perfil em minúsculas, venha como vier", () => {
  assert.equal(instagramParaGravar("clinicabella"), "@clinicabella");
  assert.equal(instagramParaGravar(" @ClinicaBella "), "@clinicabella");
  assert.equal(instagramParaGravar("https://www.instagram.com/clinica.bella/"), "@clinica.bella");
  assert.equal(instagramParaGravar("instagram.com/clinica_bella?igsh=abc"), "@clinica_bella");
  assert.equal(instagramParaGravar(""), null);
});

test("Instagram que não parece perfil é barrado; vazio passa (apaga)", () => {
  assert.equal(instagramValido(""), true);
  assert.equal(instagramValido("clinica bella"), false);
  assert.equal(instagramValido("https://www.instagram.com/p/Cxyz/"), false);
});

test("WhatsApp grava só dígitos com 55, celular ou fixo", () => {
  assert.equal(whatsappParaGravar("(12) 99123-4567"), "5512991234567");
  assert.equal(whatsappParaGravar("+55 12 3921-0000"), "551239210000");
  assert.equal(whatsappParaGravar("5512991234567"), "5512991234567");
  assert.equal(whatsappParaGravar(""), null);
  assert.equal(whatsappValido("9123-4567"), false);
  assert.equal(whatsappValido(""), true);
});

test("Instagram e WhatsApp só entram na linha quando vieram", () => {
  const sem = dadosDaEmpresa(empresa());
  assert.equal("instagram" in sem, false);
  assert.equal("whatsapp" in sem, false);
  const com = dadosDaEmpresa(empresa({ instagram: "@Bella", whatsapp: "" }));
  assert.equal(com.instagram, "@bella");
  assert.equal(com.whatsapp, null);
});
