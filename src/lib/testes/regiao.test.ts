import { test } from "node:test";
import assert from "node:assert/strict";
import { coordenadaValida, filtrarPontos, linkDoInstagram, resumirPorCidade, type PontoDaRegiao } from "../regiao.ts";

const p = (x: Partial<PontoDaRegiao>): PontoDaRegiao => ({
  empresaId: "e", nome: "n", cidade: "Pouso Alegre", uf: "MG", grupo: "A", score: 80, instagram: null,
  latitude: -22.2, longitude: -45.9, etapa: null, ...x,
});

test("resumo por cidade conta grupos e funil, com mais A primeiro", () => {
  const r = resumirPorCidade([
    p({ grupo: "B", cidade: "Leme", uf: "SP" }),
    p({ etapa: "Raspada" }),
    p({ grupo: "A" }),
    p({ grupo: "C", cidade: "pouso alegre", uf: "mg" }),
  ]);
  assert.equal(r[0].cidade, "Pouso Alegre");
  assert.equal(r[0].total, 3);
  assert.equal(r[0].a, 2);
  assert.equal(r[0].noFunil, 1);
  assert.equal(r[1].cidade, "Leme");
});

test("filtro por grupo e por etapa", () => {
  const pts = [p({ grupo: "A", etapa: "Raspada" }), p({ grupo: "B" }), p({ grupo: "C", etapa: "Seguindo" })];
  assert.equal(filtrarPontos(pts, { grupos: ["A", "B"], etapa: "todas" }).length, 2);
  assert.equal(filtrarPontos(pts, { grupos: ["A", "B", "C"], etapa: "fora" }).length, 1);
  assert.equal(filtrarPontos(pts, { grupos: ["A", "B", "C"], etapa: "Seguindo" }).length, 1);
});

test("coordenada fora do Brasil ou vazia não entra", () => {
  assert.equal(coordenadaValida(-22.2, -45.9), true);
  assert.equal(coordenadaValida(null, -45.9), false);
  assert.equal(coordenadaValida(40.7, -74.0), false);
});

test("link do Instagram", () => {
  assert.equal(linkDoInstagram("@bela"), "https://www.instagram.com/bela/");
  assert.equal(linkDoInstagram("bela estetica"), null);
  assert.equal(linkDoInstagram(null), null);
});
