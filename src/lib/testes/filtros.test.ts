import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ORDENS_CONTAS_ENVIO,
  ORDENS_EMPRESAS,
  ORDENS_INSCRICOES,
  ORDENS_LISTAS,
  ORDENS_MEMBROS,
  ORDENS_NEGOCIOS,
  ORDENS_PREVIA,
  ORDENS_PROPOSTAS,
  ORDENS_RECADOS,
  ORDENS_SEQUENCIAS,
  ORDENS_TAREFAS,
  ROTULO_ORDEM,
  contarFiltrosEmpresas,
  opcoesDeOrdem,
  lerFiltrosContatos,
  lerFiltrosEmpresas,
  montarQuery,
  normalizarCnpj,
  padraoCnpj,
  pareceCnpj,
  queryDeEmpresas,
  semValor,
  escaparFiltro,
} from "../filtros.ts";

test("sem nada na URL, os filtros vêm no padrão", () => {
  const f = lerFiltrosEmpresas({});
  assert.equal(f.busca, "");
  assert.deepEqual(f.lote, []);
  assert.equal(f.pagina, 1);
  assert.equal(f.ordem, "score");
  assert.equal(f.decrescente, true);
  assert.equal(contarFiltrosEmpresas(f), 0);
});

test("vírgula separa vários valores do mesmo filtro", () => {
  const f = lerFiltrosEmpresas({ estagio: "lead,cliente", uf: "sp,mg" });
  assert.deepEqual(f.estagio, ["lead", "cliente"]);
  assert.deepEqual(f.uf, ["SP", "MG"], "UF sobe para maiúscula");
  assert.equal(contarFiltrosEmpresas(f), 4);
});

test("aceita URLSearchParams e o objeto do Next", () => {
  const deParams = lerFiltrosEmpresas(new URLSearchParams("busca=casa&lote=Lote 2"));
  const deObjeto = lerFiltrosEmpresas({ busca: "casa", lote: "Lote 2" });
  assert.deepEqual(deParams, deObjeto);
});

test("página nunca é menor que 1", () => {
  assert.equal(lerFiltrosEmpresas({ pagina: "0" }).pagina, 1);
  assert.equal(lerFiltrosEmpresas({ pagina: "-5" }).pagina, 1);
  assert.equal(lerFiltrosEmpresas({ pagina: "banana" }).pagina, 1);
  assert.equal(lerFiltrosEmpresas({ pagina: "3" }).pagina, 3);
});

test("score fica preso entre 0 e 100", () => {
  const f = lerFiltrosEmpresas({ score_min: "-10", score_max: "500" });
  assert.equal(f.scoreMin, 0);
  assert.equal(f.scoreMax, 100);
  assert.equal(lerFiltrosEmpresas({}).scoreMin, null);
});

test("ordenação inválida cai no padrão", () => {
  assert.equal(lerFiltrosEmpresas({ ordem: "injecao" }).ordem, "score");
  assert.equal(lerFiltrosEmpresas({ ordem: "nome" }).ordem, "nome");
});

test("nome ordena crescente por padrão, score decrescente", () => {
  assert.equal(lerFiltrosEmpresas({ ordem: "nome" }).decrescente, false);
  assert.equal(lerFiltrosEmpresas({ ordem: "score" }).decrescente, true);
  assert.equal(lerFiltrosEmpresas({ ordem: "nome", dir: "desc" }).decrescente, true);
});

test("normalizarCnpj deixa só os dígitos", () => {
  assert.equal(normalizarCnpj("12.418.903/0001-55"), "12418903000155");
  assert.equal(normalizarCnpj("12418903"), "12418903");
  assert.equal(normalizarCnpj("Casa Forte"), "");
  assert.equal(normalizarCnpj(""), "");
});

test("pareceCnpj separa número de nome", () => {
  assert.equal(pareceCnpj("12.418.903/0001-55"), true);
  assert.equal(pareceCnpj("12418903"), true);
  assert.equal(pareceCnpj("124"), true);
  assert.equal(pareceCnpj("12"), false, "curto demais para ser CNPJ");
  assert.equal(pareceCnpj("Casa Forte"), false);
  assert.equal(pareceCnpj("Casa 2"), false, "tem letra, é nome");
});

test("padraoCnpj casa com o CNPJ formatado no banco", () => {
  const padrao = padraoCnpj("12418903");
  assert.equal(padrao, "%1%2%4%1%8%9%0%3%");

  // O mesmo padrão como expressão regular, para provar que casa.
  const comoRegex = new RegExp(padrao.replace(/%/g, ".*"));
  assert.ok(comoRegex.test("12.418.903/0001-55"));
  assert.ok(!comoRegex.test("08.771.245/0001-10"));
  assert.equal(padraoCnpj("sem numero"), "");
});

test("escaparFiltro tira o que quebraria o or do PostgREST", () => {
  assert.equal(escaparFiltro("Sá & Filhos, Ltda (ME)"), "Sá & Filhos  Ltda  ME");
  assert.equal(escaparFiltro("  Casa Forte  "), "Casa Forte");
});

test("montarQuery omite o que está no padrão", () => {
  assert.equal(montarQuery({ busca: "", lote: [], pagina: null }), "");
  assert.equal(montarQuery({ busca: "casa" }), "?busca=casa");
  assert.equal(montarQuery({ uf: ["SP", "MG"] }), "?uf=SP%2CMG");
});

test("ida e volta pela URL preserva os filtros", () => {
  const original = lerFiltrosEmpresas({
    busca: "casa",
    lote: "Lote 2",
    estagio: "lead,cliente",
    uf: "sp",
    score_min: "40",
    pagina: "3",
    ordem: "nome",
  });

  const query = queryDeEmpresas(original);
  const voltou = lerFiltrosEmpresas(new URLSearchParams(query));
  assert.deepEqual(voltou, original);
});

test("semValor tira um filtro e volta para a primeira página", () => {
  const f = lerFiltrosEmpresas({ estagio: "lead,cliente", pagina: "4" });
  const depois = semValor(f, "estagio", "lead");
  assert.deepEqual(depois.estagio, ["cliente"]);
  assert.equal(depois.pagina, 1);
});

test("filtros de contatos leem os campos próprios", () => {
  const f = lerFiltrosContatos({
    busca: "mariana",
    qualidade: "nominal,generico",
    situacao: "ativa",
    uf: "sp",
  });
  assert.equal(f.busca, "mariana");
  assert.deepEqual(f.qualidade, ["nominal", "generico"]);
  assert.deepEqual(f.situacao, ["ativa"]);
  assert.deepEqual(f.uf, ["SP"]);
});

test("toda chave de ordenação tem rótulo no seletor do celular", () => {
  const listas: Array<[string, readonly string[]]> = [
    ["empresas", ORDENS_EMPRESAS],
    ["listas", ORDENS_LISTAS],
    ["sequencias", ORDENS_SEQUENCIAS],
    ["inscricoes", ORDENS_INSCRICOES],
    ["previa", ORDENS_PREVIA],
    ["negocios", ORDENS_NEGOCIOS],
    ["propostas", ORDENS_PROPOSTAS],
    ["tarefas", ORDENS_TAREFAS],
    ["membros", ORDENS_MEMBROS],
    ["recados", ORDENS_RECADOS],
    ["contas de envio", ORDENS_CONTAS_ENVIO],
  ];

  for (const [nome, chaves] of listas) {
    for (const chave of chaves) {
      assert.ok(
        ROTULO_ORDEM[chave],
        `a ordem "${chave}" de ${nome} está sem rótulo em ROTULO_ORDEM`,
      );
    }
  }
});

test("opcoesDeOrdem marca a direção inicial de quem começa do maior", () => {
  const opcoes = opcoesDeOrdem(["titulo", "rap"], ["rap"]);
  assert.deepEqual(opcoes, [
    { chave: "titulo", rotulo: "Título", comecaDecrescente: false },
    { chave: "rap", rotulo: "RAP", comecaDecrescente: true },
  ]);
});
