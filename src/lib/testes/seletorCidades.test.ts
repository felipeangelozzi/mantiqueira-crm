import { test } from "node:test";
import assert from "node:assert/strict";
import { CIDADES_DA_CARTEIRA } from "../carteiraCidades.ts";
import { montarConsultas } from "../raspagem.ts";
import { agruparCidades, cidadesJaRaspadas, populacaoCurta, rotuloDaCidade } from "../seletorCidades.ts";

test("carteira tem as 144 cidades do Censo, sem código repetido", () => {
  assert.equal(CIDADES_DA_CARTEIRA.length, 144);
  assert.equal(new Set(CIDADES_DA_CARTEIRA.map((c) => c.codigo)).size, 144);
  assert.ok(CIDADES_DA_CARTEIRA.every((c) => c.uf === "SP" || c.uf === "MG"));
});

test("agrupa por microrregião, maiores primeiro", () => {
  const grupos = agruparCidades(CIDADES_DA_CARTEIRA);
  assert.equal(grupos.reduce((s, g) => s + g.cidades.length, 0), 144);
  for (let i = 1; i < grupos.length; i++) assert.ok(grupos[i - 1].populacao >= grupos[i].populacao);
  const pa = grupos.find((g) => g.microrregiao === "Pouso Alegre");
  assert.equal(pa?.cidades[0].nome, "Pouso Alegre");
});

test("busca ignora acento e acha pela microrregião", () => {
  const pocos = agruparCidades(CIDADES_DA_CARTEIRA, "pocos de caldas");
  assert.ok(pocos.some((g) => g.cidades.some((c) => c.nome === "Poços de Caldas")));
  assert.equal(agruparCidades(CIDADES_DA_CARTEIRA, "xyzw").length, 0);
});

test("cidade já raspada sai das consultas gravadas", () => {
  const consultas = montarConsultas(["clínica de estética", "biomedicina estética"], [rotuloDaCidade({ nome: "Pouso Alegre", uf: "MG" })]);
  assert.deepEqual([...cidadesJaRaspadas(consultas)], ["Pouso Alegre, MG"]);
  assert.equal(cidadesJaRaspadas(["consulta solta"]).size, 0);
});

test("população curta", () => {
  assert.equal(populacaoCurta(697054), "697 mil");
  assert.equal(populacaoCurta(8412), "8,4 mil");
});

import { lerFiltrosNegocios, queryDeNegocios, contarFiltrosNegocios, FILTROS_NEGOCIOS_PADRAO } from "../filtros.ts";
import { locaisDoFiltro, microrregiaoDoLocal, MICRORREGIOES_DA_CARTEIRA } from "../seletorCidades.ts";

test("cidade da clínica acha a microrregião, com ou sem acento", () => {
  assert.equal(microrregiaoDoLocal("Limeira, SP"), "Limeira");
  assert.equal(microrregiaoDoLocal("pocos de caldas, mg"), "Poços de Caldas");
  assert.equal(microrregiaoDoLocal("Curitiba, PR"), null);
  assert.equal(MICRORREGIOES_DA_CARTEIRA.length, 14);
});

test("filtro regional junta cidades soltas e as da microrregião, sem repetir", () => {
  const locais = locaisDoFiltro(["Pouso Alegre"], ["Pouso Alegre, MG", "Limeira, SP"]);
  assert.equal(locais.filter((l) => l === "Pouso Alegre, MG").length, 1);
  assert.ok(locais.includes("Limeira, SP"));
  assert.equal(locais.length, 21);
  assert.deepEqual(locaisDoFiltro([], []), []);
});

test("região, cidade e grupo vão e voltam pela URL", () => {
  const f = { ...FILTROS_NEGOCIOS_PADRAO, regiao: ["Poços de Caldas"], cidade: ["Limeira, SP"], grupo: ["A", "sem"] };
  const q = queryDeNegocios(f);
  assert.ok(q.includes("cidade=Limeira%2FSP"));
  const lido = lerFiltrosNegocios(new URLSearchParams(q.slice(1)));
  assert.deepEqual(lido.regiao, ["Poços de Caldas"]);
  assert.deepEqual(lido.cidade, ["Limeira, SP"]);
  assert.deepEqual(lido.grupo, ["A", "sem"]);
  assert.equal(contarFiltrosNegocios(lido), 4);
  assert.deepEqual(lerFiltrosNegocios(new URLSearchParams("grupo=Z,B")).grupo, ["B"]);
});

import { cidadeDaCarteira } from "../seletorCidades.ts";
import { dadosDaEmpresa } from "../cadastros.ts";

test("cidade digitada sem acento vira a da carteira, com a UF certa", () => {
  assert.equal(cidadeDaCarteira("pocos de caldas")?.nome, "Poços de Caldas");
  assert.equal(cidadeDaCarteira("Limeira", "MG"), null);
  assert.equal(cidadeDaCarteira("", "SP"), null);
  const d = dadosDaEmpresa({
    nome: "Clínica Teste", cnpj: "", site: "", cidade: " sao jose dos campos ", uf: "",
    segmento: "", lote: "", faixaFaturamento: "", estagio: "lead",
  });
  assert.equal(d.cidade, "São José dos Campos");
  assert.equal(d.uf, "SP");
  const fora = dadosDaEmpresa({
    nome: "X", cnpj: "", site: "", cidade: "Curitiba", uf: "pr",
    segmento: "", lote: "", faixaFaturamento: "", estagio: "lead",
  });
  assert.equal(fora.cidade, "Curitiba");
  assert.equal(fora.uf, "PR");
});

import { segmentosDaEmpresa, textoDosSegmentos } from "../rotulos.ts";

test("mais de um segmento: o primeiro é o principal e valor estranho sai", () => {
  const base = { nome: "X", cnpj: "", site: "", cidade: "", uf: "", segmento: "", lote: "", faixaFaturamento: "", estagio: "lead" };
  const d = dadosDaEmpresa({ ...base, segmentos: ["harmonizacao", "spa", "harmonizacao", "inventado"] });
  assert.equal(d.segmento, "harmonizacao");
  assert.deepEqual(d.segmentos, ["harmonizacao", "spa"]);
  const nenhum = dadosDaEmpresa({ ...base, segmentos: [] });
  assert.equal(nenhum.segmento, null);
  assert.deepEqual(nenhum.segmentos, []);
  const antigo = dadosDaEmpresa({ ...base, segmento: "spa" });
  assert.equal(antigo.segmento, "spa");
  assert.equal("segmentos" in antigo, false);
  assert.deepEqual(segmentosDaEmpresa({ segmentos: [], segmento: "spa" }), ["spa"]);
  assert.equal(textoDosSegmentos({ segmentos: ["clinica_estetica", "spa"] }), "Clínica de estética, Spa");
  assert.equal(textoDosSegmentos({ segmentos: null, segmento: null }), "—");
});
