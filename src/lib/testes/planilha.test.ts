import assert from "node:assert/strict";
import { test } from "node:test";
import { inflateRawSync } from "node:zlib";
import { colunaExcel, gerarXlsx, nomeDoArquivo } from "../planilha.ts";

/** Lê uma entrada do zip pelo nome, só para conferir o conteúdo no teste. */
function lerDoZip(arquivo: Buffer, nome: string): string {
  const alvo = Buffer.from(nome, "utf8");
  let posicao = 0;

  while (posicao < arquivo.length - 4) {
    if (arquivo.readUInt32LE(posicao) !== 0x04034b50) {
      posicao += 1;
      continue;
    }
    const tamanhoComprimido = arquivo.readUInt32LE(posicao + 18);
    const tamanhoNome = arquivo.readUInt16LE(posicao + 26);
    const extra = arquivo.readUInt16LE(posicao + 28);
    const inicioNome = posicao + 30;
    const inicioDados = inicioNome + tamanhoNome + extra;

    if (arquivo.subarray(inicioNome, inicioNome + tamanhoNome).equals(alvo)) {
      const dados = arquivo.subarray(inicioDados, inicioDados + tamanhoComprimido);
      return inflateRawSync(dados).toString("utf8");
    }

    posicao = inicioDados + tamanhoComprimido;
  }

  throw new Error(`entrada ${nome} não encontrada no zip`);
}

test("as colunas seguem a contagem do Excel", () => {
  assert.equal(colunaExcel(0), "A");
  assert.equal(colunaExcel(25), "Z");
  assert.equal(colunaExcel(26), "AA");
  assert.equal(colunaExcel(27), "AB");
});

test("o arquivo gerado é um zip com as partes que o Excel espera", () => {
  const arquivo = gerarXlsx({
    aba: "Listas",
    cabecalho: ["Nome", "Contatos"],
    linhas: [["Segmento B · Piloto", 20]],
  });

  assert.equal(arquivo.readUInt32LE(0), 0x04034b50);

  const tipos = lerDoZip(arquivo, "[Content_Types].xml");
  assert.ok(tipos.includes("/xl/worksheets/sheet1.xml"));

  const pasta = lerDoZip(arquivo, "xl/workbook.xml");
  assert.ok(pasta.includes('name="Listas"'));
});

test("texto vai como inline string e número vai como número", () => {
  const arquivo = gerarXlsx({
    aba: "Dados",
    cabecalho: ["Nome", "Contatos"],
    linhas: [["Segmento B", 20]],
  });

  const planilha = lerDoZip(arquivo, "xl/worksheets/sheet1.xml");
  assert.ok(planilha.includes("<t xml:space=\"preserve\">Segmento B</t>"));
  assert.ok(planilha.includes('<c r="B2"><v>20</v></c>'));
});

test("caracteres de XML são escapados e célula vazia some", () => {
  const arquivo = gerarXlsx({
    aba: "Dados",
    cabecalho: ["A", "B"],
    linhas: [["Peças & Cia <Ltda>", null]],
  });

  const planilha = lerDoZip(arquivo, "xl/worksheets/sheet1.xml");
  assert.ok(planilha.includes("Peças &amp; Cia &lt;Ltda&gt;"));
  assert.ok(!planilha.includes('r="B2"'));
});

test("o nome do arquivo leva a data de São Paulo", () => {
  const nome = nomeDoArquivo("listas", new Date("2026-10-14T12:00:00Z"));
  assert.equal(nome, "listas-2026-10-14.xlsx");
});
