import assert from "node:assert/strict";
import { test } from "node:test";
import {
  TAMANHO_MAXIMO_ANEXO_PRODUTO,
  TAMANHO_MAXIMO_IMAGEM,
  calcularValoresDoNegocio,
  cobrancaPendente,
  formatarPorcentagem,
  problemaDaImagem,
  problemaDoAnexoProduto,
  resumoDaCobranca,
  valorDaCobranca,
} from "../produto.ts";
import { FORMA_COBRANCA, FREQUENCIA_COBRANCA, rotuloDe } from "../rotulos.ts";

/**
 * O formato de moeda do pt-BR separa "R$" do número com espaço fixo (U+00A0),
 * não com espaço comum. Deixar isso explícito evita teste que falha com duas
 * strings visualmente iguais.
 */
const RS = "R$\u00A0";

/* ----------------------------------------- Texto resumo da cobrança */

test("valor fixo sai como dinheiro mais a frequência", () => {
  assert.equal(
    resumoDaCobranca({ forma: "fixo", frequencia: "unica", valor: 5000 }),
    `${RS}5.000,00 · única`,
  );
  assert.equal(
    resumoDaCobranca({ forma: "fixo", frequencia: "mensal", valor: 1200.5 }),
    `${RS}1.200,50 · mensal`,
  );
});

test("percentual diz sobre o que incide e é sempre mensal", () => {
  assert.equal(
    resumoDaCobranca({ forma: "percentual", frequencia: "mensal", valor: 1.5 }),
    "1,5% do volume · mensal",
  );
});

test("por unidade usa a unidade como o admin digitou", () => {
  assert.equal(
    resumoDaCobranca({
      forma: "por_unidade",
      frequencia: "mensal",
      valor: 50,
      unidade: "loja",
    }),
    `${RS}50,00 por loja · mensal`,
  );
  // Baixar a caixa estragaria siglas, então a unidade sai como veio.
  assert.equal(
    resumoDaCobranca({
      forma: "por_unidade",
      frequencia: "mensal",
      valor: 3,
      unidade: "CNPJ",
    }),
    `${RS}3,00 por CNPJ · mensal`,
  );
});

test("por unidade sem unidade cadastrada ainda tem texto legível", () => {
  assert.equal(
    resumoDaCobranca({ forma: "por_unidade", frequencia: "anual", valor: 12 }),
    `${RS}12,00 por unidade · anual`,
  );
});

test("a descrição entra no fim, com o mesmo separador", () => {
  assert.equal(
    resumoDaCobranca({
      forma: "fixo",
      frequencia: "unica",
      valor: 5000,
      descricao: "Implantação",
    }),
    `${RS}5.000,00 · única · Implantação`,
  );
  // Descrição só com espaço não vira um ponto solto no fim.
  assert.equal(
    resumoDaCobranca({ forma: "fixo", frequencia: "unica", valor: 0, descricao: "  " }),
    `${RS}0,00 · única`,
  );
});

test("a porcentagem não inventa casas decimais", () => {
  assert.equal(formatarPorcentagem(10), "10%");
  assert.equal(formatarPorcentagem(1.5), "1,5%");
  assert.equal(formatarPorcentagem(0.25), "0,25%");
  assert.equal(formatarPorcentagem(null), "0%");
});

test("os rótulos de forma e frequência são os da ADM-39", () => {
  assert.equal(rotuloDe(FORMA_COBRANCA, "fixo"), "Valor fixo");
  assert.equal(rotuloDe(FORMA_COBRANCA, "percentual"), "Percentual");
  assert.equal(rotuloDe(FORMA_COBRANCA, "por_unidade"), "Por unidade");
  assert.equal(rotuloDe(FREQUENCIA_COBRANCA, "unica"), "Única");
  assert.equal(rotuloDe(FREQUENCIA_COBRANCA, "mensal"), "Mensal");
  assert.equal(rotuloDe(FREQUENCIA_COBRANCA, "anual"), "Anual");
});

/* ------------------------------------------- Valor em reais da cobrança */

test("valor fixo multiplica pela quantidade do item", () => {
  const cobranca = { forma: "fixo", frequencia: "unica", valor: 1000 };
  assert.equal(valorDaCobranca(cobranca, 3), 3000);
  // Item sem quantidade conta como um.
  assert.equal(valorDaCobranca(cobranca), 1000);
});

test("percentual incide sobre o volume mensal estimado", () => {
  assert.equal(
    valorDaCobranca({
      forma: "percentual",
      frequencia: "mensal",
      valor: 1.5,
      volume_mensal_estimado: 200_000,
    }),
    3000,
  );
});

test("percentual sem volume informado vale zero, não quebra a conta", () => {
  assert.equal(
    valorDaCobranca({ forma: "percentual", frequencia: "mensal", valor: 1.5 }),
    0,
  );
});

test("por unidade multiplica pela quantidade da cobrança, não do item", () => {
  assert.equal(
    valorDaCobranca(
      {
        forma: "por_unidade",
        frequencia: "mensal",
        valor: 50,
        unidade: "loja",
        quantidade: 40,
      },
      // A quantidade do item não entra nesta forma.
      7,
    ),
    2000,
  );
});

/* --------------------------------------------- Cobrança ainda pendente */

test("percentual sem volume e por unidade sem quantidade ficam pendentes", () => {
  assert.equal(
    cobrancaPendente({ forma: "percentual", frequencia: "mensal", valor: 1.5 }),
    true,
  );
  assert.equal(
    cobrancaPendente({ forma: "por_unidade", frequencia: "mensal", valor: 50 }),
    true,
  );
});

test("volume ou quantidade zero é resposta informada, não pendência", () => {
  assert.equal(
    cobrancaPendente({
      forma: "percentual",
      frequencia: "mensal",
      valor: 1.5,
      volume_mensal_estimado: 0,
    }),
    false,
  );
  assert.equal(
    cobrancaPendente({
      forma: "por_unidade",
      frequencia: "mensal",
      valor: 50,
      quantidade: 0,
    }),
    false,
  );
});

test("valor fixo nunca fica pendente", () => {
  assert.equal(cobrancaPendente({ forma: "fixo", frequencia: "unica", valor: 5000 }), false);
});

/* --------------------------- Espelho da Receita Anual Potencial */

test("Receita Anual Potencial é único + 12 × mensal + anual", () => {
  const valores = calcularValoresDoNegocio([
    {
      quantidade: 1,
      cobrancas: [
        { forma: "fixo", frequencia: "unica", valor: 5000 },
        { forma: "fixo", frequencia: "mensal", valor: 1000 },
        { forma: "fixo", frequencia: "anual", valor: 2400 },
      ],
    },
  ]);

  assert.deepEqual(valores, {
    unico: 5000,
    mensal: 1000,
    anual: 2400,
    rap: 5000 + 12 * 1000 + 2400,
  });
});

test("a prévia soma as três formas de cobrança juntas", () => {
  const valores = calcularValoresDoNegocio([
    {
      quantidade: 2,
      // Fixo entra duas vezes, porque o item tem quantidade 2.
      cobrancas: [{ forma: "fixo", frequencia: "unica", valor: 1500 }],
    },
    {
      quantidade: 1,
      cobrancas: [
        {
          forma: "percentual",
          frequencia: "mensal",
          valor: 1.5,
          volume_mensal_estimado: 100_000,
        },
        {
          forma: "por_unidade",
          frequencia: "mensal",
          valor: 50,
          unidade: "loja",
          quantidade: 10,
        },
      ],
    },
  ]);

  assert.equal(valores.unico, 3000);
  assert.equal(valores.mensal, 2000);
  assert.equal(valores.anual, 0);
  assert.equal(valores.rap, 3000 + 12 * 2000);
});

test("cobrança pendente conta como zero na prévia, sem quebrar", () => {
  const valores = calcularValoresDoNegocio([
    {
      quantidade: 1,
      cobrancas: [
        { forma: "percentual", frequencia: "mensal", valor: 2 },
        { forma: "fixo", frequencia: "unica", valor: 800 },
      ],
    },
  ]);

  assert.equal(valores.mensal, 0);
  assert.equal(valores.rap, 800);
});

test("negócio sem item nenhum vale zero em tudo", () => {
  assert.deepEqual(calcularValoresDoNegocio([]), {
    unico: 0,
    mensal: 0,
    anual: 0,
    rap: 0,
  });
});

test("a prévia arredonda em duas casas, como o banco", () => {
  const valores = calcularValoresDoNegocio([
    {
      quantidade: 3,
      cobrancas: [{ forma: "fixo", frequencia: "mensal", valor: 0.1 }],
    },
  ]);

  assert.equal(valores.mensal, 0.3);
  assert.equal(valores.rap, 3.6);
});

/* --------------------------------------------- Imagem do produto (2 MB) */

test("imagem dentro do limite e no formato certo passa", () => {
  assert.equal(
    problemaDaImagem({ nome: "molpay.png", tamanho: 500 * 1024, tipo: "image/png" }),
    null,
  );
  assert.equal(
    problemaDaImagem({ nome: "molpay.JPG", tamanho: 1024, tipo: null }),
    null,
  );
});

test("imagem acima de 2 MB é recusada com o tamanho na mensagem", () => {
  const problema = problemaDaImagem({
    nome: "banner.png",
    tamanho: TAMANHO_MAXIMO_IMAGEM + 1,
    tipo: "image/png",
  });

  assert.match(problema ?? "", /2 MB/);
  assert.match(problema ?? "", /menor/);
});

test("exatamente 2 MB ainda passa: o limite é o teto", () => {
  assert.equal(
    problemaDaImagem({
      nome: "capa.webp",
      tamanho: TAMANHO_MAXIMO_IMAGEM,
      tipo: "image/webp",
    }),
    null,
  );
});

test("arquivo que não é imagem é recusado pelo formato", () => {
  assert.equal(
    problemaDaImagem({ nome: "contrato.pdf", tamanho: 1024, tipo: "application/pdf" }),
    "A imagem precisa ser PNG, JPG ou WebP.",
  );
});

/* ------------------------------------ Anexo contratual (10 MB, PDF/DOCX) */

test("PDF e DOCX dentro do limite passam", () => {
  assert.equal(
    problemaDoAnexoProduto({
      nome: "contrato.pdf",
      tamanho: 3 * 1024 * 1024,
      tipo: "application/pdf",
    }),
    null,
  );
  assert.equal(
    problemaDoAnexoProduto({
      nome: "minuta.docx",
      tamanho: 1024,
      tipo: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    null,
  );
  // Sem tipo do navegador, a extensão resolve.
  assert.equal(
    problemaDoAnexoProduto({ nome: "MINUTA.DOC", tamanho: 1024, tipo: "" }),
    null,
  );
});

test("anexo acima de 10 MB é recusado antes de subir", () => {
  const problema = problemaDoAnexoProduto({
    nome: "contrato.pdf",
    tamanho: TAMANHO_MAXIMO_ANEXO_PRODUTO + 1,
    tipo: "application/pdf",
  });

  assert.match(problema ?? "", /10 MB/);
});

test("exatamente 10 MB ainda passa", () => {
  assert.equal(
    problemaDoAnexoProduto({
      nome: "contrato.pdf",
      tamanho: TAMANHO_MAXIMO_ANEXO_PRODUTO,
      tipo: "application/pdf",
    }),
    null,
  );
});

test("planilha e imagem não servem como anexo contratual", () => {
  assert.equal(
    problemaDoAnexoProduto({ nome: "precos.xlsx", tamanho: 1024, tipo: "" }),
    "O anexo precisa ser um PDF ou um arquivo do Word.",
  );
  assert.equal(
    problemaDoAnexoProduto({ nome: "foto.png", tamanho: 1024, tipo: "image/png" }),
    "O anexo precisa ser um PDF ou um arquivo do Word.",
  );
});
