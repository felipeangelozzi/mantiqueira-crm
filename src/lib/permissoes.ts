/**
 * O que cada pessoa alcança (ADM-64).
 *
 * Tudo aqui é função pura: a mesma regra vale na tela, no servidor e no MCP,
 * e dá para testar sem banco. Quem decide de verdade continua sendo o banco,
 * pelas policies e pela função `pode()`: isto aqui é a leitura do que o banco
 * respondeu em `minhas_permissoes()`, usada para montar o menu, esconder
 * botão e devolver o estado de "sem acesso" antes de bater numa consulta que
 * voltaria vazia.
 *
 * Esconder não é proteger. Nenhuma checagem deste arquivo substitui a policy.
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import {
  AREAS,
  NIVEIS,
  ehArea,
  ehNivel,
  type Area,
  type NivelAcesso,
} from "./rotulos.ts";

/** O perfil que a pessoa usa. Null em quem é só Super Admin, sem perfil. */
export interface PerfilDoMembro {
  id: string;
  nome: string;
}

/**
 * Um funil que a pessoa alcança, com o nível dela nele (ADM-65).
 *
 * O nível já vem cruzado com a área `negocios`: é o menor dos dois, como o
 * banco calcula em `nivel_no_funil()`. Funil que a pessoa não alcança não
 * aparece nesta lista.
 */
export interface FunilPermitido {
  id: string;
  nome: string;
  nivel: NivelAcesso;
  /** O funil mostra a cada pessoa só os negócios em que ela é responsável. */
  soPropriosNegocios: boolean;
}

/** A resposta de `minhas_permissoes()`, já conferida. */
export interface Permissoes {
  superAdmin: boolean;
  perfil: PerfilDoMembro | null;
  aprovarPropostas: boolean;
  /** Todas as áreas, sempre. Área que o banco não mandou vem `sem_acesso`. */
  areas: Record<Area, NivelAcesso>;
  /** Só os funis ativos que a pessoa alcança, na ordem do banco (ADM-65). */
  funis: FunilPermitido[];
}

/** Matriz de um perfil: o nível de cada área. É o que o editor edita. */
export type MatrizDePerfil = Record<Area, NivelAcesso>;

export function matrizVazia(): MatrizDePerfil {
  return Object.fromEntries(
    AREAS.map((area) => [area, "sem_acesso" as NivelAcesso]),
  ) as MatrizDePerfil;
}

export function matrizCheia(nivel: NivelAcesso = "edita"): MatrizDePerfil {
  return Object.fromEntries(AREAS.map((area) => [area, nivel])) as MatrizDePerfil;
}

/**
 * Quem não tem perfil nenhum não alcança nada. É o estado de quem foi criado
 * à mão no painel do Supabase e ainda não recebeu perfil: melhor não ver nada
 * e pedir acesso do que ver meia tela sem saber por quê.
 */
export const SEM_PERMISSAO: Permissoes = {
  superAdmin: false,
  perfil: null,
  aprovarPropostas: false,
  areas: matrizVazia(),
  funis: [],
};

/** Só no modo de demonstração, sem projeto Supabase configurado. */
export const PERMISSAO_TOTAL: Permissoes = {
  superAdmin: true,
  perfil: null,
  aprovarPropostas: true,
  areas: matrizCheia(),
  funis: [],
};

/* ------------------------------------------------------------- Níveis */

/** sem_acesso < visualiza < edita. A ordem é a de `NIVEIS`. */
export function nivelOrdem(nivel: string | null | undefined): number {
  const posicao = (NIVEIS as readonly string[]).indexOf(nivel ?? "");
  return posicao < 0 ? 0 : posicao;
}

export function nivelAlcanca(
  nivel: string | null | undefined,
  minimo: NivelAcesso,
): boolean {
  return nivelOrdem(nivel) >= nivelOrdem(minimo);
}

/** O nível que a pessoa tem numa área. Super Admin edita tudo, sempre. */
export function nivelNaArea(permissoes: Permissoes, area: Area): NivelAcesso {
  if (permissoes.superAdmin) return "edita";
  return permissoes.areas[area] ?? "sem_acesso";
}

export function podeVer(permissoes: Permissoes, area: Area): boolean {
  return nivelAlcanca(nivelNaArea(permissoes, area), "visualiza");
}

export function podeEditar(permissoes: Permissoes, area: Area): boolean {
  return nivelAlcanca(nivelNaArea(permissoes, area), "edita");
}

/** Área em `visualiza`: a página abre, mas sem botão de criar nem de editar. */
export function somenteLeitura(permissoes: Permissoes, area: Area): boolean {
  return nivelNaArea(permissoes, area) === "visualiza";
}

/**
 * Aprovar proposta é permissão à parte, e não o topo da área de propostas:
 * quem monta a proposta não é necessariamente quem aprova. Exige enxergar a
 * área, senão a pessoa aprovaria um documento que não pode abrir.
 */
export function podeAprovarPropostas(permissoes: Permissoes): boolean {
  if (permissoes.superAdmin) return true;
  return permissoes.aprovarPropostas && podeVer(permissoes, "propostas");
}

/* ------------------------------------------------- Leitura do que o banco deu */

function texto(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() !== "" ? valor.trim() : null;
}

/**
 * Converte o json de `minhas_permissoes()` em `Permissoes`.
 *
 * Nunca lança e nunca inventa acesso: o que não vier, ou vier estranho, cai
 * em `sem_acesso`. Um campo novo no banco não derruba a tela, e um campo
 * faltando não vira permissão de graça.
 */
export function lerPermissoes(bruto: unknown): Permissoes {
  if (!bruto || typeof bruto !== "object") return SEM_PERMISSAO;

  const dado = bruto as Record<string, unknown>;
  const areas = matrizVazia();

  const daBase = dado.areas;
  if (daBase && typeof daBase === "object") {
    for (const [chave, valor] of Object.entries(daBase as Record<string, unknown>)) {
      if (ehArea(chave) && ehNivel(typeof valor === "string" ? valor : null)) {
        areas[chave] = valor as NivelAcesso;
      }
    }
  }

  const perfilBruto = dado.perfil;
  let perfil: PerfilDoMembro | null = null;
  if (perfilBruto && typeof perfilBruto === "object") {
    const p = perfilBruto as Record<string, unknown>;
    const id = texto(p.id);
    const nome = texto(p.nome);
    if (id && nome) perfil = { id, nome };
  }

  return {
    superAdmin: dado.super_admin === true,
    perfil,
    aprovarPropostas: dado.aprovar_propostas === true,
    areas,
    funis: lerFunis(dado.funis),
  };
}

/** A lista de funis do json. Entrada estranha vira lista vazia, nunca acesso. */
function lerFunis(bruto: unknown): FunilPermitido[] {
  if (!Array.isArray(bruto)) return [];

  const funis: FunilPermitido[] = [];
  for (const item of bruto) {
    if (!item || typeof item !== "object") continue;
    const f = item as Record<string, unknown>;
    const id = texto(f.id);
    const nome = texto(f.nome);
    const nivel = typeof f.nivel === "string" ? f.nivel : null;
    if (!id || !nome || !ehNivel(nivel) || nivel === "sem_acesso") continue;
    funis.push({
      id,
      nome,
      nivel,
      soPropriosNegocios: f.so_proprios_negocios === true,
    });
  }
  return funis;
}

/* ------------------------------------------- Funis (ADM-65) */

/**
 * O nível desta pessoa neste funil.
 *
 * Funil que não está na lista é funil que ela não alcança. Super Admin edita
 * qualquer um, inclusive os que o banco não listou por estarem inativos.
 */
export function nivelNoFunil(
  permissoes: Permissoes,
  funilId: string | null | undefined,
): NivelAcesso {
  if (permissoes.superAdmin) return "edita";
  if (!funilId) return "sem_acesso";
  return permissoes.funis.find((f) => f.id === funilId)?.nivel ?? "sem_acesso";
}

export function podeVerFunil(
  permissoes: Permissoes,
  funilId: string | null | undefined,
): boolean {
  return nivelAlcanca(nivelNoFunil(permissoes, funilId), "visualiza");
}

export function podeEditarFunil(
  permissoes: Permissoes,
  funilId: string | null | undefined,
): boolean {
  return nivelAlcanca(nivelNoFunil(permissoes, funilId), "edita");
}

/** Funil em `visualiza`: o quadro abre, sem arrastar e sem botão de criar. */
export function funilSomenteLeitura(
  permissoes: Permissoes,
  funilId: string | null | undefined,
): boolean {
  return nivelNoFunil(permissoes, funilId) === "visualiza";
}

/**
 * Dos funis que a tela recebeu, os que a pessoa alcança.
 *
 * A policy do banco já esconde os outros, e esta função serve ao caso em que
 * a lista veio de outro lugar (um filtro guardado na URL, por exemplo). Para
 * o Super Admin, tudo passa.
 */
export function funisPermitidos<T extends { id: string }>(
  funis: readonly T[],
  permissoes: Permissoes,
): T[] {
  if (permissoes.superAdmin) return [...funis];
  return funis.filter((f) => podeVerFunil(permissoes, f.id));
}

/* --------------------------------------------------------- Grupos da matriz */

/**
 * As áreas agrupadas como no menu, que é onde a pessoa já sabe achar cada
 * tela. Os nomes dos grupos são os que `navegacao.ts` já usa, inclusive
 * "Início" (o grupo sem título, do Hoje) e "Sistema" (Configurações, que fica
 * no pé da barra). Um teste guarda que esta lista não se afaste do menu.
 *
 * A decisão de 21/10/2026 escreveu outro agrupamento (Hoje dentro de
 * Comercial, Empresas e Contatos dentro de Prospecção). Seguimos o menu real,
 * que é o que a decisão pede ao dizer "agrupada como o menu", e é o que a
 * Bíblia registrou em 15/10/2026. A diferença está no relatório da rodada.
 */
export const GRUPOS_DE_AREAS: { titulo: string; areas: Area[] }[] = [
  { titulo: "Início", areas: ["hoje"] },
  { titulo: "Cadastros", areas: ["empresas", "contatos"] },
  { titulo: "Comercial", areas: ["negocios", "tarefas", "propostas"] },
  {
    titulo: "Prospecção",
    areas: ["sequencias", "listas", "formularios", "descadastros"],
  },
  { titulo: "Sistema", areas: ["configuracoes"] },
];

/**
 * Áreas que nenhum perfil pode desligar.
 *
 * `hoje` é o fim da cadeia do login e o destino do botão da tela de bloqueio.
 * Em `sem_acesso` ela viraria um laço: a pessoa entra, é mandada para /hoje,
 * e /hoje a manda de volta para a tela de bloqueio, cujo botão aponta para
 * /hoje. O mínimo é `visualiza`, com trava no banco.
 *
 * `configuracoes` não entra aqui: ela pode ficar em `sem_acesso`. O que não
 * some do menu é o item Configurações, porque lá moram a senha, os aparelhos
 * aprovados e a revogação do acesso do Claude, que são do próprio usuário.
 */
export const AREAS_SEMPRE_VISIVEIS: Area[] = ["hoje"];

export function nivelMinimoDaArea(area: Area): NivelAcesso {
  return AREAS_SEMPRE_VISIVEIS.includes(area) ? "visualiza" : "sem_acesso";
}

/** Sobe o nível das áreas que não podem ficar desligadas. */
export function comMinimos(matriz: MatrizDePerfil): MatrizDePerfil {
  const saida = { ...matriz };
  for (const area of AREAS_SEMPRE_VISIVEIS) {
    if (!nivelAlcanca(saida[area], "visualiza")) saida[area] = "visualiza";
  }
  return saida;
}

/* ---------------------------------------------------------- Rotas e menu */

/**
 * A área de um endereço, ou null quando a rota não pertence a nenhuma.
 *
 * Ficam de fora de propósito: a raiz, a cadeia do login, `/seguranca`,
 * `/dispositivo`, `/oauth/consent`, `/sem-acesso` e a Demo molPay, que é um
 * portal estático de apresentação e não uma tela do Órbita.
 */
export function areaDaRota(caminho: string): Area | null {
  const limpo = (caminho || "").split("?")[0];
  for (const area of AREAS) {
    const raiz = `/${area}`;
    if (limpo === raiz || limpo.startsWith(`${raiz}/`)) return area;
  }
  return null;
}

/** Item de menu, do jeito que `navegacao.ts` entrega. */
interface ItemComHref {
  href: string;
}

/**
 * Se o item daquela área aparece no menu e na busca.
 *
 * Duas exceções à regra "sem_acesso some do menu":
 *
 * - item sem área, que hoje é só a Demo molPay. Ela é um portal estático
 *   servido de `public/`, não uma tela do Órbita, e esconder o link não
 *   esconderia o endereço. Fica para todo membro, e isso está registrado.
 * - `configuracoes`, porque dentro dela moram a senha, os aparelhos aprovados
 *   e a revogação do acesso do Claude, que são do próprio usuário e não de
 *   administração. O que a área governa são as abas de administração.
 */
export function apareceNoMenu(
  area: Area | null,
  permissoes: Permissoes,
): boolean {
  if (area === null) return true;
  if (area === "configuracoes") return true;
  return podeVer(permissoes, area);
}

/**
 * Uma página da busca Ctrl+K. A área e a marca de Super Admin vêm declaradas
 * em `navegacao.ts` quando o endereço sozinho não diz a qual área a página
 * pertence, que é o caso das abas de Configurações.
 */
interface PaginaComArea extends ItemComHref {
  area?: Area;
  superAdmin?: true;
}

export function paginaPermitida(
  pagina: PaginaComArea,
  permissoes: Permissoes,
): boolean {
  if (pagina.superAdmin) return permissoes.superAdmin;
  if (pagina.area) return podeVer(permissoes, pagina.area);
  return apareceNoMenu(areaDaRota(pagina.href), permissoes);
}

export function paginasPermitidas<T extends PaginaComArea>(
  paginas: readonly T[],
  permissoes: Permissoes,
): T[] {
  return paginas.filter((p) => paginaPermitida(p, permissoes));
}

/** Filtra itens de menu, de busca ou da barra do celular pelo que a pessoa alcança. */
export function itensPermitidos<T extends ItemComHref>(
  itens: readonly T[],
  permissoes: Permissoes,
): T[] {
  return itens.filter((item) => apareceNoMenu(areaDaRota(item.href), permissoes));
}

/**
 * A área que barra esta rota, ou null quando a pessoa pode seguir.
 *
 * `configuracoes` nunca barra a rota inteira: dentro dela ficam a senha, os
 * aparelhos aprovados e a revogação do acesso do Claude, que são do próprio
 * usuário. O que a área governa são as abas de administração, e isso a
 * própria tela resolve.
 */
export function areaBloqueada(
  caminho: string,
  permissoes: Permissoes,
): Area | null {
  const area = areaDaRota(caminho);
  if (area === null || area === "configuracoes") return null;
  return podeVer(permissoes, area) ? null : area;
}

/* --------------------------------------------------------- Resumo do perfil */

export interface ContagemDaMatriz {
  edita: number;
  visualiza: number;
  sem_acesso: number;
}

export function contarMatriz(matriz: MatrizDePerfil): ContagemDaMatriz {
  const contagem: ContagemDaMatriz = { edita: 0, visualiza: 0, sem_acesso: 0 };
  for (const area of AREAS) contagem[matriz[area] ?? "sem_acesso"] += 1;
  return contagem;
}

/**
 * "Edita 6 · Visualiza 2 · Sem acesso 3", como no cartão de perfil. Nível com
 * zero área some: contar zero não ajuda a decidir nada.
 */
export function resumoDaMatriz(matriz: MatrizDePerfil): string {
  const contagem = contarMatriz(matriz);
  const partes: string[] = [];
  if (contagem.edita) partes.push(`Edita ${contagem.edita}`);
  if (contagem.visualiza) partes.push(`Visualiza ${contagem.visualiza}`);
  if (contagem.sem_acesso) partes.push(`Sem acesso ${contagem.sem_acesso}`);
  return partes.join(" · ");
}

/* ------------------------------------------------------------ Validação */

export interface PerfilDigitado {
  nome: string;
  descricao: string;
  matriz: MatrizDePerfil;
  aprovarPropostas: boolean;
}

export type ValidacaoDoPerfil =
  | { ok: true; perfil: PerfilDigitado }
  | { ok: false; erro: string };

/**
 * O que a tela e a operação conferem antes de gravar. A unicidade do nome é
 * do banco (índice único): aqui só se recusa o que dá para ver sem consultar.
 */
export function validarPerfil(digitado: {
  nome: string;
  descricao?: string;
  matriz: Partial<Record<string, string>>;
  aprovarPropostas?: boolean;
}): ValidacaoDoPerfil {
  const nome = (digitado.nome ?? "").trim();
  if (!nome) return { ok: false, erro: "Dê um nome ao perfil." };
  if (nome.length > 60) {
    return { ok: false, erro: "O nome do perfil é longo demais." };
  }

  const matriz = matrizVazia();
  for (const area of AREAS) {
    const valor = digitado.matriz?.[area];
    if (valor != null && !ehNivel(valor)) {
      return { ok: false, erro: "Escolha um nível válido para cada área." };
    }
    if (ehNivel(valor)) matriz[area] = valor;
  }

  return {
    ok: true,
    perfil: {
      nome,
      descricao: (digitado.descricao ?? "").trim(),
      // Hoje nunca desce de `visualiza`, aqui e no banco. Ver AREAS_SEMPRE_VISIVEIS.
      matriz: comMinimos(matriz),
      aprovarPropostas: digitado.aprovarPropostas === true,
    },
  };
}

/**
 * Quantas pessoas mudam de acesso ao salvar um perfil em uso, para a frase da
 * confirmação: "Muda o acesso de 2 pessoas agora."
 */
export function avisoDeUso(pessoas: number): string | null {
  if (pessoas <= 0) return null;
  return pessoas === 1
    ? "Muda o acesso de 1 pessoa agora."
    : `Muda o acesso de ${pessoas} pessoas agora.`;
}
