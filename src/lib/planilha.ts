/**
 * Gera o arquivo .xlsx do "Exportar Excel" de toda página de consulta
 * (BIBLIA.md, seção 8, e docs/design/BOT-SEQUENCIAS.md, 4.5).
 *
 * Um .xlsx é um zip com alguns XMLs dentro. São poucas linhas por exportação,
 * então sai mais barato montar o zip aqui do que carregar uma biblioteca só
 * para isso. Os textos vão como "inline string", o que dispensa a tabela de
 * textos compartilhados e deixa o arquivo legível.
 */
import { deflateRawSync } from "node:zlib";

export type Celula = string | number | null | undefined;

export interface Planilha {
  /** Nome da aba. O Excel não aceita : \ / ? * [ ] nem mais de 31 letras. */
  aba: string;
  cabecalho: string[];
  linhas: Celula[][];
}

/* ------------------------------------------------------------------ XML */

function escaparXml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** O Excel recusa o arquivo se houver caractere de controle no XML. */
function limpar(texto: string): string {
  return texto.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ");
}

/** 0 vira A, 25 vira Z, 26 vira AA. */
export function colunaExcel(indice: number): string {
  let n = indice;
  let letras = "";
  do {
    letras = String.fromCharCode(65 + (n % 26)) + letras;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return letras;
}

function celulaXml(valor: Celula, coluna: number, linha: number): string {
  const ref = `${colunaExcel(coluna)}${linha}`;
  if (valor == null || valor === "") return "";
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return `<c r="${ref}"><v>${valor}</v></c>`;
  }
  const texto = escaparXml(limpar(String(valor)));
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${texto}</t></is></c>`;
}

function planilhaXml(dados: Planilha): string {
  const linhas: string[] = [];

  linhas.push(
    `<row r="1">${dados.cabecalho.map((v, c) => celulaXml(v, c, 1)).join("")}</row>`,
  );

  dados.linhas.forEach((linha, i) => {
    const numero = i + 2;
    linhas.push(
      `<row r="${numero}">${linha.map((v, c) => celulaXml(v, c, numero)).join("")}</row>`,
    );
  });

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<sheetData>${linhas.join("")}</sheetData>` +
    "</worksheet>"
  );
}

/** Nome de aba que o Excel aceita. */
function nomeDaAba(bruto: string): string {
  const limpo = (bruto || "Dados").replace(/[:\\/?*[\]]/g, " ").trim();
  return (limpo || "Dados").slice(0, 31);
}

/* ------------------------------------------------------------------ Zip */

const TABELA_CRC = (() => {
  const tabela = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabela[i] = c >>> 0;
  }
  return tabela;
})();

function crc32(dados: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < dados.length; i++) {
    c = TABELA_CRC[(c ^ dados[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

interface Entrada {
  nome: string;
  conteudo: Buffer;
}

/**
 * Zip no formato que o Excel abre: um arquivo por entrada, comprimido com
 * deflate, mais o diretório central no fim.
 */
function zipar(entradas: Entrada[]): Buffer {
  const locais: Buffer[] = [];
  const central: Buffer[] = [];
  let deslocamento = 0;

  for (const entrada of entradas) {
    const nome = Buffer.from(entrada.nome, "utf8");
    const comprimido = deflateRawSync(entrada.conteudo, { level: 9 });
    const soma = crc32(entrada.conteudo);

    const cabecalho = Buffer.alloc(30);
    cabecalho.writeUInt32LE(0x04034b50, 0);
    cabecalho.writeUInt16LE(20, 4); // versão necessária
    cabecalho.writeUInt16LE(0x0800, 6); // nome em UTF-8
    cabecalho.writeUInt16LE(8, 8); // deflate
    cabecalho.writeUInt16LE(0, 10); // hora
    cabecalho.writeUInt16LE(0x21, 12); // data: 1/1/1980, para o arquivo ser estável
    cabecalho.writeUInt32LE(soma, 14);
    cabecalho.writeUInt32LE(comprimido.length, 18);
    cabecalho.writeUInt32LE(entrada.conteudo.length, 22);
    cabecalho.writeUInt16LE(nome.length, 26);
    cabecalho.writeUInt16LE(0, 28);

    locais.push(cabecalho, nome, comprimido);

    const registro = Buffer.alloc(46);
    registro.writeUInt32LE(0x02014b50, 0);
    registro.writeUInt16LE(20, 4); // feito por
    registro.writeUInt16LE(20, 6); // versão necessária
    registro.writeUInt16LE(0x0800, 8);
    registro.writeUInt16LE(8, 10);
    registro.writeUInt16LE(0, 12);
    registro.writeUInt16LE(0x21, 14);
    registro.writeUInt32LE(soma, 16);
    registro.writeUInt32LE(comprimido.length, 20);
    registro.writeUInt32LE(entrada.conteudo.length, 24);
    registro.writeUInt16LE(nome.length, 28);
    registro.writeUInt32LE(deslocamento, 42);

    central.push(registro, nome);

    deslocamento += cabecalho.length + nome.length + comprimido.length;
  }

  const corpoCentral = Buffer.concat(central);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0);
  fim.writeUInt16LE(entradas.length, 8);
  fim.writeUInt16LE(entradas.length, 10);
  fim.writeUInt32LE(corpoCentral.length, 12);
  fim.writeUInt32LE(deslocamento, 16);

  return Buffer.concat([...locais, corpoCentral, fim]);
}

/* --------------------------------------------------------------- Pacote */

export function gerarXlsx(dados: Planilha): Buffer {
  const aba = nomeDaAba(dados.aba);

  const tipos =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    "</Types>";

  const raiz =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    "</Relationships>";

  const pasta =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    `<sheets><sheet name="${escaparXml(aba)}" sheetId="1" r:id="rId1"/></sheets>` +
    "</workbook>";

  const ligacoes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    "</Relationships>";

  return zipar([
    { nome: "[Content_Types].xml", conteudo: Buffer.from(tipos, "utf8") },
    { nome: "_rels/.rels", conteudo: Buffer.from(raiz, "utf8") },
    { nome: "xl/workbook.xml", conteudo: Buffer.from(pasta, "utf8") },
    { nome: "xl/_rels/workbook.xml.rels", conteudo: Buffer.from(ligacoes, "utf8") },
    {
      nome: "xl/worksheets/sheet1.xml",
      conteudo: Buffer.from(planilhaXml(dados), "utf8"),
    },
  ]);
}

export const TIPO_XLSX =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** "listas-2026-10-14.xlsx", como em EstadosBot. */
export function nomeDoArquivo(base: string, quando = new Date()): string {
  const dia = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(quando);
  return `${base}-${dia}.xlsx`;
}

/** Resposta pronta de download, usada pelas rotas de exportação. */
export function respostaXlsx(base: string, dados: Planilha): Response {
  const arquivo = gerarXlsx(dados);
  const nome = nomeDoArquivo(base);

  return new Response(new Uint8Array(arquivo), {
    headers: {
      "Content-Type": TIPO_XLSX,
      "Content-Disposition": `attachment; filename="${nome}"`,
      "Content-Length": String(arquivo.length),
      "Cache-Control": "no-store",
    },
  });
}
