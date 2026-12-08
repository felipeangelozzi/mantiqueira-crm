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
