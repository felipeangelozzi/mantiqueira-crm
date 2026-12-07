import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AREAS_SEMPRE_VISIVEIS,
  GRUPOS_DE_AREAS,
  PERMISSAO_TOTAL,
  SEM_PERMISSAO,
  apareceNoMenu,
  areaBloqueada,
  areaDaRota,
  avisoDeUso,
  comMinimos,
  contarMatriz,
  itensPermitidos,
  lerPermissoes,
  matrizCheia,
  matrizVazia,
  nivelAlcanca,
  nivelMinimoDaArea,
  nivelNaArea,
  nivelOrdem,
  paginasPermitidas,
  podeAprovarPropostas,
  podeEditar,
  podeVer,
  resumoDaMatriz,
  somenteLeitura,
  validarPerfil,
  funilSomenteLeitura,
  funisPermitidos,
  nivelNoFunil,
  podeEditarFunil,
  podeVerFunil,
  type FunilPermitido,
  type Permissoes,
} from "../permissoes.ts";
import { AREAS } from "../rotulos.ts";
import { CONFIGURACOES, GRUPOS } from "../navegacao.ts";

/** Um perfil de mentira, para não repetir o objeto inteiro em cada teste. */
function comPerfil(
  areas: Partial<Record<string, string>>,
  funis: FunilPermitido[] = [],
): Permissoes {
  return {
    superAdmin: false,
    perfil: { id: "p1", nome: "Teste" },
    aprovarPropostas: false,
    areas: { ...matrizVazia(), ...(areas as Record<string, never>) },
    funis,
  };
}

const FUNIL_EDITA: FunilPermitido = {
  id: "f-edita",
  nome: "Comercial",
  nivel: "edita",
  soPropriosNegocios: false,
};

const FUNIL_LEITURA: FunilPermitido = {
  id: "f-leitura",
  nome: "Parcerias",
  nivel: "visualiza",
  soPropriosNegocios: true,
};

/* ------------------------------------------------------------- Níveis */

test("a ordem dos níveis é sem_acesso, visualiza, edita", () => {
  assert.equal(nivelOrdem("sem_acesso"), 0);
  assert.equal(nivelOrdem("visualiza"), 1);
  assert.equal(nivelOrdem("edita"), 2);
});

test("nível desconhecido vale sem acesso, nunca o contrário", () => {
  assert.equal(nivelOrdem("gerente"), 0);
  assert.equal(nivelOrdem(""), 0);
  assert.equal(nivelOrdem(null), 0);
  assert.equal(nivelOrdem(undefined), 0);
});

test("nivelAlcanca compara do menor para o maior", () => {
  assert.equal(nivelAlcanca("edita", "visualiza"), true);
  assert.equal(nivelAlcanca("visualiza", "visualiza"), true);
  assert.equal(nivelAlcanca("visualiza", "edita"), false);
  assert.equal(nivelAlcanca("sem_acesso", "visualiza"), false);
});

/* -------------------------------------------------------- Quem alcança */

test("quem visualiza lê e não edita", () => {
  const p = comPerfil({ negocios: "visualiza" });
  assert.equal(podeVer(p, "negocios"), true);
  assert.equal(podeEditar(p, "negocios"), false);
  assert.equal(somenteLeitura(p, "negocios"), true);
});

test("quem edita lê, e não está em somente leitura", () => {
  const p = comPerfil({ negocios: "edita" });
  assert.equal(podeVer(p, "negocios"), true);
  assert.equal(podeEditar(p, "negocios"), true);
  assert.equal(somenteLeitura(p, "negocios"), false);
});

test("sem acesso não lê nem edita, e não mostra selo de leitura", () => {
  const p = comPerfil({});
  assert.equal(podeVer(p, "listas"), false);
  assert.equal(podeEditar(p, "listas"), false);
  assert.equal(somenteLeitura(p, "listas"), false);
});

test("Super Admin edita tudo, qualquer que seja o perfil", () => {
  const p: Permissoes = { ...comPerfil({}), superAdmin: true };
  for (const area of AREAS) {
    assert.equal(nivelNaArea(p, area), "edita", area);
    assert.equal(podeEditar(p, area), true, area);
  }
});

test("sem permissão nenhuma é o estado de quem ainda não tem perfil", () => {
  for (const area of AREAS) assert.equal(podeVer(SEM_PERMISSAO, area), false, area);
  assert.equal(podeAprovarPropostas(SEM_PERMISSAO), false);
});

test("a permissão total é só do modo de demonstração", () => {
  for (const area of AREAS) assert.equal(podeEditar(PERMISSAO_TOTAL, area), true, area);
});

/* --------------------------------------------------- Aprovar propostas */

test("aprovar proposta exige a permissão à parte E enxergar a área", () => {
  const semArea: Permissoes = { ...comPerfil({}), aprovarPropostas: true };
  assert.equal(podeAprovarPropostas(semArea), false);

  const comArea: Permissoes = {
    ...comPerfil({ propostas: "visualiza" }),
    aprovarPropostas: true,
  };
  assert.equal(podeAprovarPropostas(comArea), true);
});

test("editar propostas sem a permissão à parte não aprova", () => {
  const p = comPerfil({ propostas: "edita" });
  assert.equal(podeAprovarPropostas(p), false);
});

test("Super Admin aprova sempre", () => {
  const p: Permissoes = { ...comPerfil({}), superAdmin: true };
  assert.equal(podeAprovarPropostas(p), true);
});

/* ------------------------------------------- Leitura do que o banco deu */

test("lerPermissoes monta as onze áreas a partir do json do banco", () => {
  const p = lerPermissoes({
    super_admin: false,
    perfil: { id: "abc", nome: "Comercial" },
    aprovar_propostas: true,
    areas: { negocios: "edita", listas: "visualiza" },
  });

  assert.equal(p.perfil?.nome, "Comercial");
  assert.equal(p.aprovarPropostas, true);
  assert.equal(p.areas.negocios, "edita");
  assert.equal(p.areas.listas, "visualiza");
  // A área que o banco não mandou não vira permissão de graça.
  assert.equal(p.areas.configuracoes, "sem_acesso");
  assert.equal(Object.keys(p.areas).length, AREAS.length);
});

test("lerPermissoes nunca inventa acesso com entrada estranha", () => {
  for (const bruto of [null, undefined, 7, "texto", [], {}]) {
    const p = lerPermissoes(bruto);
    assert.equal(p.superAdmin, false);
    assert.equal(p.perfil, null);
    for (const area of AREAS) assert.equal(p.areas[area], "sem_acesso");
  }
});

test("área ou nível que o código não conhece é ignorado", () => {
  const p = lerPermissoes({
    areas: { negocios: "mandachuva", financeiro: "edita", listas: "edita" },
  });
  assert.equal(p.areas.negocios, "sem_acesso");
  assert.equal(p.areas.listas, "edita");
  assert.equal("financeiro" in p.areas, false);
});

test("perfil sem id ou sem nome vira sem perfil, não meio perfil", () => {
  assert.equal(lerPermissoes({ perfil: { id: "x" } }).perfil, null);
  assert.equal(lerPermissoes({ perfil: { nome: "Y" } }).perfil, null);
});

/* -------------------------------------------------------- Rotas e menu */

test("cada área responde pela rota de mesmo nome, com subpáginas", () => {
  assert.equal(areaDaRota("/negocios"), "negocios");
  assert.equal(areaDaRota("/negocios/abc"), "negocios");
  assert.equal(areaDaRota("/configuracoes?aba=funil"), "configuracoes");
});

test("rota fora das áreas não é barrada por área nenhuma", () => {
  for (const caminho of ["/", "/entrar", "/dispositivo", "/oauth/consent", "/molpay-demo/"]) {
    assert.equal(areaDaRota(caminho), null, caminho);
  }
});

test("rota de área sem acesso é barrada, e com acesso passa", () => {
  const p = comPerfil({ negocios: "visualiza" });
  assert.equal(areaBloqueada("/negocios", p), null);
  assert.equal(areaBloqueada("/listas", p), "listas");
});

test("Configurações nunca barra a rota: lá moram senha, aparelhos e conexões", () => {
  const p = comPerfil({});
  assert.equal(areaBloqueada("/configuracoes", p), null);
  assert.equal(apareceNoMenu("configuracoes", p), true);
});

test("item sem área fica no menu: a Demo molPay não é tela do Órbita", () => {
  assert.equal(apareceNoMenu(null, comPerfil({})), true);
});

test("o menu some o que o perfil não alcança e mantém o que não tem área", () => {
  const p = comPerfil({ negocios: "visualiza" });
  const itens = itensPermitidos(
    [{ href: "/negocios" }, { href: "/listas" }, { href: "/molpay-demo/" }],
    p,
  );
  assert.deepEqual(itens.map((i) => i.href), ["/negocios", "/molpay-demo/"]);
});

test("a busca respeita a área declarada e a marca de Super Admin", () => {
  const p = comPerfil({ configuracoes: "visualiza" });

  const achadas = paginasPermitidas(
    [
      { href: "/configuracoes", area: undefined },
      { href: "/configuracoes?aba=funil", area: "configuracoes" as const },
      { href: "/configuracoes/acessos", superAdmin: true as const },
      { href: "/listas" },
    ],
    p,
  );

  assert.deepEqual(achadas.map((a) => a.href), [
    "/configuracoes",
    "/configuracoes?aba=funil",
  ]);
});

/* -------------------------------------------------- Grupos e mínimos */

test("os grupos da matriz cobrem as onze áreas, sem repetir", () => {
  const areas = GRUPOS_DE_AREAS.flatMap((g) => g.areas);
  assert.equal(areas.length, AREAS.length);
  assert.deepEqual([...areas].sort(), [...AREAS].sort());
});

test("os grupos da matriz seguem o menu, na ordem do menu", () => {
  const doMenu = GRUPOS.map((grupo) => ({
    titulo: grupo.titulo ?? "Início",
    // A Demo molPay não é área: ela não entra na matriz.
    areas: grupo.itens.map((i) => areaDaRota(i.href)).filter((a) => a !== null),
  }));

  assert.deepEqual(
    GRUPOS_DE_AREAS.filter((g) => g.titulo !== "Sistema"),
    doMenu,
  );

  // Configurações fica fora dos grupos do menu, no pé da barra.
  assert.deepEqual(GRUPOS_DE_AREAS.at(-1), {
    titulo: "Sistema",
    areas: [areaDaRota(CONFIGURACOES.href)],
  });
});

test("Hoje nunca fica sem acesso: é a tela de entrada do sistema", () => {
  assert.deepEqual(AREAS_SEMPRE_VISIVEIS, ["hoje"]);
  assert.equal(nivelMinimoDaArea("hoje"), "visualiza");
  assert.equal(nivelMinimoDaArea("listas"), "sem_acesso");

  const subida = comMinimos(matrizVazia());
  assert.equal(subida.hoje, "visualiza");
  assert.equal(subida.listas, "sem_acesso");
});

test("comMinimos não rebaixa quem já estava acima", () => {
  const matriz = comMinimos({ ...matrizVazia(), hoje: "edita" });
  assert.equal(matriz.hoje, "edita");
});

/* -------------------------------------------------- Resumo e validação */

test("a contagem da matriz bate com as onze áreas", () => {
  const contagem = contarMatriz(matrizCheia("edita"));
  assert.deepEqual(contagem, { edita: AREAS.length, visualiza: 0, sem_acesso: 0 });
});

test("o resumo do cartão esconde o nível que tem zero área", () => {
  assert.equal(resumoDaMatriz(matrizCheia("edita")), `Edita ${AREAS.length}`);

  const misto = { ...matrizVazia(), negocios: "edita" as const };
  assert.equal(
    resumoDaMatriz(comMinimos(misto)),
    `Edita 1 · Visualiza 1 · Sem acesso ${AREAS.length - 2}`,
  );
});

test("perfil sem nome não passa", () => {
  const r = validarPerfil({ nome: "  ", matriz: {} });
  assert.equal(r.ok, false);
  assert.match(r.ok === false ? r.erro : "", /nome/i);
});

test("nível inválido na matriz não passa", () => {
  const r = validarPerfil({ nome: "Comercial", matriz: { negocios: "mandachuva" } });
  assert.equal(r.ok, false);
  assert.match(r.ok === false ? r.erro : "", /nível/i);
});

test("o perfil validado já sai com Hoje em visualiza", () => {
  const r = validarPerfil({ nome: " Comercial ", matriz: { negocios: "edita" } });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.perfil.nome, "Comercial");
  assert.equal(r.perfil.matriz.hoje, "visualiza");
  assert.equal(r.perfil.matriz.negocios, "edita");
  assert.equal(r.perfil.matriz.listas, "sem_acesso");
});

test("o aviso de uso fala no singular e no plural, e some com zero", () => {
  assert.equal(avisoDeUso(0), null);
  assert.equal(avisoDeUso(1), "Muda o acesso de 1 pessoa agora.");
  assert.equal(avisoDeUso(2), "Muda o acesso de 2 pessoas agora.");
});

/* ------------------------------------------------- Funis (ADM-65) */

test("funil que não está na lista é funil que a pessoa não alcança", () => {
  const p = comPerfil({ negocios: "edita" }, [FUNIL_EDITA]);
  assert.equal(nivelNoFunil(p, FUNIL_EDITA.id), "edita");
  assert.equal(nivelNoFunil(p, "f-privado"), "sem_acesso");
  assert.equal(podeVerFunil(p, "f-privado"), false);
  assert.equal(podeEditarFunil(p, "f-privado"), false);
});

test("sem funil nenhum no endereço, não se alcança nada", () => {
  const p = comPerfil({ negocios: "edita" }, [FUNIL_EDITA]);
  assert.equal(nivelNoFunil(p, null), "sem_acesso");
  assert.equal(nivelNoFunil(p, undefined), "sem_acesso");
  assert.equal(nivelNoFunil(p, ""), "sem_acesso");
});

test("funil em visualiza abre o quadro e não deixa editar", () => {
  const p = comPerfil({ negocios: "edita" }, [FUNIL_EDITA, FUNIL_LEITURA]);
  assert.equal(podeVerFunil(p, FUNIL_LEITURA.id), true);
  assert.equal(podeEditarFunil(p, FUNIL_LEITURA.id), false);
  assert.equal(funilSomenteLeitura(p, FUNIL_LEITURA.id), true);
  assert.equal(funilSomenteLeitura(p, FUNIL_EDITA.id), false);
});

test("Super Admin edita qualquer funil, inclusive o que não veio na lista", () => {
  const p: Permissoes = { ...comPerfil({}), superAdmin: true };
  assert.equal(nivelNoFunil(p, "f-que-ninguem-ve"), "edita");
  assert.equal(podeEditarFunil(p, "f-que-ninguem-ve"), true);
});

test("a lista de funis da tela é filtrada pelo que a pessoa alcança", () => {
  const p = comPerfil({ negocios: "edita" }, [FUNIL_EDITA]);
  const todos = [{ id: FUNIL_EDITA.id }, { id: "f-privado" }];
  assert.deepEqual(funisPermitidos(todos, p), [{ id: FUNIL_EDITA.id }]);

  const superAdmin: Permissoes = { ...comPerfil({}), superAdmin: true };
  assert.deepEqual(funisPermitidos(todos, superAdmin), todos);
});

test("lerPermissoes lê os funis, e descarta o que vier torto", () => {
  const p = lerPermissoes({
    super_admin: false,
    areas: { negocios: "edita" },
    funis: [
      { id: "f1", nome: "Comercial", nivel: "edita", so_proprios_negocios: true },
      { id: "f2", nome: "Parcerias", nivel: "visualiza" },
      // Descartados: sem id, sem nome, nível inválido, e `sem_acesso`, que
      // não deveria sequer ter vindo.
      { nome: "Sem id", nivel: "edita" },
      { id: "f3", nivel: "edita" },
      { id: "f4", nome: "Nível torto", nivel: "mandachuva" },
      { id: "f5", nome: "Sem acesso", nivel: "sem_acesso" },
      "nem objeto é",
    ],
  });

  assert.deepEqual(p.funis, [
    { id: "f1", nome: "Comercial", nivel: "edita", soPropriosNegocios: true },
    { id: "f2", nome: "Parcerias", nivel: "visualiza", soPropriosNegocios: false },
  ]);
});

test("sem a chave funis, a lista vem vazia e não trava nada", () => {
  assert.deepEqual(lerPermissoes({ areas: { negocios: "edita" } }).funis, []);
  assert.deepEqual(lerPermissoes({ funis: "nem lista é" }).funis, []);
  assert.deepEqual(SEM_PERMISSAO.funis, []);
});
