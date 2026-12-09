import assert from "node:assert/strict";
import { test } from "node:test";
import {
  agruparPaginas,
  buscarPaginas,
  CONFIGURACOES,
  GRUPOS,
  GRUPOS_MAIS,
  MENU,
  MENU_CELULAR,
  MENU_MAIS,
  normalizar,
  paginaDoHref,
  PAGINAS,
} from "../navegacao.ts";

/* ----------------------------------------------------- Grupos do menu */

test("os grupos vêm na ordem combinada: Hoje, Cadastros, Comercial, Prospecção, Marketing", () => {
  assert.deepEqual(
    GRUPOS.map((g) => g.titulo),
    [null, "Cadastros", "Comercial", "Prospecção", "Marketing"],
  );
});

test("o primeiro grupo é só o Hoje, e sem título", () => {
  assert.equal(GRUPOS[0].titulo, null);
  assert.deepEqual(
    GRUPOS[0].itens.map((i) => i.href),
    ["/hoje"],
  );
});

test("cada grupo tem os itens certos, na ordem certa", () => {
  const porGrupo = Object.fromEntries(
    GRUPOS.map((g) => [g.titulo ?? "inicio", g.itens.map((i) => i.rotulo)]),
  );

  assert.deepEqual(porGrupo["Cadastros"], ["Empresas", "Contatos"]);
  assert.deepEqual(porGrupo["Comercial"], [
    "Negócios",
    "Tarefas",
  ]);
  assert.deepEqual(porGrupo["Prospecção"], [
    "Placar",
    "Raspagem",
    "Região",
    "Sequências",
    "Listas",
    "Formulários",
    "Descadastros",
  ]);
});

test("todo item do menu pertence a exatamente um grupo", () => {
  const vistos = new Map<string, number>();
  for (const grupo of GRUPOS) {
    for (const item of grupo.itens) {
      vistos.set(item.href, (vistos.get(item.href) ?? 0) + 1);
    }
  }

  for (const [href, quantos] of vistos) {
    assert.equal(quantos, 1, `${href} aparece em ${quantos} grupos`);
  }
  // O achatado não perde nem repete ninguém.
  assert.equal(MENU.length, vistos.size);
});

test("nenhum grupo passa de 7 itens (lei de Miller)", () => {
  for (const grupo of GRUPOS) {
    assert.ok(
      grupo.itens.length <= 7,
      `${grupo.titulo ?? "o grupo do topo"} tem ${grupo.itens.length} itens`,
    );
  }
});

test("Configurações fica fora dos grupos", () => {
  const nosGrupos = MENU.some((i) => i.href === CONFIGURACOES.href);
  assert.equal(nosGrupos, false);
});

test("nenhuma rota se repete no menu", () => {
  const rotas = MENU.map((i) => i.href);
  assert.equal(new Set(rotas).size, rotas.length);
});

/* --------------------------------------------- Itens que abrem fora */

/*
 * Item com novaAba (a Demo molPay do Sistema Órbita era um) não é rota do Next, então nenhum dos três lugares que usam o menu pode
 * navegar para ela por dentro: a barra lateral usa âncora crua em vez de
 * next/link, e a busca Ctrl+K usa window.open em vez de router.push. O que
 * dá para medir daqui é o dado de que esses dois dependem.
 */

test("item com novaAba não usa navegação interna: a marca chega à busca", () => {
  const noMenu = MENU.filter((i) => i.novaAba).map((i) => i.href);
  const naBusca = PAGINAS.filter((p) => p.novaAba).map((p) => p.href);

  // Perder a marca no caminho faria a busca cair no router.push e dar 404.
  assert.deepEqual(naBusca, noMenu);
});

test("quem não abre em nova aba não recebe a marca por engano", () => {
  for (const pagina of PAGINAS) {
    assert.equal(pagina.novaAba, undefined, pagina.rotulo);
  }
});

test("novaAba é sempre true, nunca false: o campo é opcional, não um sim/não", () => {
  for (const item of MENU) {
    if ("novaAba" in item && item.novaAba !== undefined) {
      assert.equal(item.novaAba, true, item.rotulo);
    }
  }
});

test("item com semCelular some do celular por inteiro", () => {
  const some = MENU.filter((i) => i.semCelular).map((i) => i.href);

  for (const href of some) {
    // Nem na barra inferior, nem na folha "Mais": 24 MB e de 12 a 17 s na
    // primeira abertura não se oferecem num aparelho.
    assert.equal(MENU_CELULAR.some((i) => i.href === href), false, href);
    assert.equal(MENU_MAIS.some((i) => i.href === href), false, href);
  }
});

test("semCelular e noCelular nunca convivem no mesmo item", () => {
  for (const item of MENU) {
    assert.equal(
      Boolean(item.noCelular && item.semCelular),
      false,
      item.rotulo,
    );
  }
});

/* ------------------------------------------------------ Celular: Mais */

test('o "Mais" do celular usa os mesmos títulos e a mesma ordem', () => {
  const doMenu = GRUPOS.map((g) => g.titulo).filter(
    (t): t is string => t !== null,
  );
  const doMais = GRUPOS_MAIS.map((g) => g.titulo).filter(
    (t): t is string => t !== null && t !== "Sistema",
  );

  // Só os grupos que ainda têm item fora da barra inferior aparecem, mas a
  // ordem relativa entre eles é a mesma.
  assert.deepEqual(doMais, doMenu.filter((t) => doMais.includes(t)));
});

test('o "Mais" não repete quem já está na barra inferior', () => {
  const naBarra = new Set(MENU_CELULAR.map((i) => i.href));
  for (const grupo of GRUPOS_MAIS) {
    for (const item of grupo.itens) {
      assert.equal(naBarra.has(item.href), false, `${item.href} aparece duas vezes`);
    }
  }
});

test('Configurações entra no "Mais", em Sistema', () => {
  const sistema = GRUPOS_MAIS.find((g) => g.titulo === "Sistema");
  assert.deepEqual(
    sistema?.itens.map((i) => i.href),
    ["/configuracoes"],
  );
});

/* ------------------------------------------------------ Normalização */

test("normalizar tira acento e maiúscula", () => {
  assert.equal(normalizar("Negócios"), "negocios");
  assert.equal(normalizar("Prospecção"), "prospeccao");
  assert.equal(normalizar("  Sequências  "), "sequencias");
});

/* ------------------------------------------------------------ Busca */

test("busca sem acento acha a página acentuada", () => {
  assert.equal(buscarPaginas("negocio")[0].rotulo, "Negócios");
  assert.equal(buscarPaginas("sequencias")[0].rotulo, "Sequências");
  assert.equal(buscarPaginas("formularios")[0].rotulo, "Formulários");
});

test("busca não diferencia maiúscula de minúscula", () => {
  assert.equal(buscarPaginas("EMPRESAS")[0].rotulo, "Empresas");
  assert.equal(buscarPaginas("eMpReSaS")[0].rotulo, "Empresas");
});

test("busca por sinônimo acha a página", () => {
  assert.equal(buscarPaginas("pipeline")[0].rotulo, "Negócios");
  assert.equal(buscarPaginas("follow-up")[0].rotulo, "Tarefas");
  assert.equal(buscarPaginas("LGPD")[0].rotulo, "Descadastros");
  assert.equal(buscarPaginas("cadencia")[0].rotulo, "Sequências");
  assert.equal(buscarPaginas("CNPJ")[0].rotulo, "Empresas");
});

test("sinônimo também vale sem acento", () => {
  assert.equal(buscarPaginas("pendencias")[0].rotulo, "Tarefas");
  assert.equal(buscarPaginas("cadência")[0].rotulo, "Sequências");
});

test("começo do nome vem antes de quem só contém o termo", () => {
  const paginas = [
    { href: "/a", rotulo: "Contatos", icone: null as never, grupo: "X", sinonimos: [] },
    { href: "/b", rotulo: "Descontatos", icone: null as never, grupo: "X", sinonimos: [] },
  ];
  assert.deepEqual(
    buscarPaginas("contato", paginas).map((p) => p.href),
    ["/a", "/b"],
  );
});

test("nome vem antes de sinônimo", () => {
  const paginas = [
    { href: "/sinonimo", rotulo: "Outra", icone: null as never, grupo: "X", sinonimos: ["funil"] },
    { href: "/nome", rotulo: "Funil de vendas", icone: null as never, grupo: "X", sinonimos: [] },
  ];
  assert.deepEqual(
    buscarPaginas("funil", paginas).map((p) => p.href),
    ["/nome", "/sinonimo"],
  );
});

test("empate no peso mantém a ordem do menu", () => {
  const paginas = [
    { href: "/1", rotulo: "Alfa", icone: null as never, grupo: "X", sinonimos: [] },
    { href: "/2", rotulo: "Alface", icone: null as never, grupo: "X", sinonimos: [] },
  ];
  assert.deepEqual(
    buscarPaginas("alf", paginas).map((p) => p.href),
    ["/1", "/2"],
  );
});

test("termo vazio devolve todas as páginas, sem mexer na lista original", () => {
  const todas = buscarPaginas("   ");
  assert.equal(todas.length, PAGINAS.length);
  assert.notEqual(todas, PAGINAS);
});

test("termo sem resultado devolve lista vazia", () => {
  assert.deepEqual(buscarPaginas("xyzw"), []);
});

test("a mesma página não aparece duas vezes num resultado", () => {
  // "funil" casa com o nome da subpágina e com o sinônimo de Negócios: cada
  // uma entra uma vez só, no peso em que casou primeiro.
  const achados = buscarPaginas("funil");
  const hrefs = achados.map((p) => p.rotulo);
  assert.equal(new Set(hrefs).size, hrefs.length);
});

/* ------------------------------------------------- Páginas buscáveis */

test("a busca alcança o menu, Configurações e as subpáginas úteis", () => {
  const rotas = PAGINAS.map((p) => p.href);
  for (const item of MENU) assert.ok(rotas.includes(item.href), item.href);
  assert.ok(rotas.includes("/configuracoes"));
  assert.ok(rotas.includes("/configuracoes?aba=funil"));
});

test("toda página buscável tem grupo", () => {
  for (const pagina of PAGINAS) {
    assert.ok(pagina.grupo.length > 0, pagina.rotulo);
  }
});

test("agrupar junta na ordem em que os resultados chegaram", () => {
  const agrupado = agruparPaginas(buscarPaginas(""));
  assert.deepEqual(
    agrupado.map((g) => g.grupo),
    ["Início", "Cadastros", "Comercial", "Prospecção", "Marketing", "Sistema"],
  );
});

test("a lista de recentes vira item de novo pelo endereço", () => {
  assert.equal(paginaDoHref("/negocios")?.rotulo, "Negócios");
  assert.equal(paginaDoHref("/rota-que-nao-existe"), undefined);
});

test("Região e Raspagem marcam só a si mesmas, não Empresas", async () => {
  const { ehRotaAtiva } = await import("../navegacao.ts");
  assert.equal(ehRotaAtiva("/empresas/regiao", "/empresas/regiao"), true);
  assert.equal(ehRotaAtiva("/empresas", "/empresas/regiao"), false);
  assert.equal(ehRotaAtiva("/empresas", "/empresas/123"), true);
});
