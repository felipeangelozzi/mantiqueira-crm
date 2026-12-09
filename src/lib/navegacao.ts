// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { normalizar } from "./texto.ts";
import type { Area } from "./rotulos.ts";
import {
  Ban,
  CalendarDays,
  Megaphone,
  Building2,
  CircleCheckBig,
  House,
  Inbox,
  KanbanSquare,
  ListFilter,
  Map as IconeMapa,
  ScanSearch,
  Plug,
  Send,
  Smartphone,
  SlidersVertical,
  Target,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface ItemMenu {
  href: string;
  rotulo: string;
  icone: LucideIcon;
  /** Aparece na barra inferior do celular. */
  noCelular?: boolean;
  /**
   * Some do celular por inteiro: nem na barra inferior, nem na folha "Mais".
   * É o contrário de `noCelular`, e não o simples ausência dele: sem este
   * campo, quem não está na barra inferior cai automaticamente no "Mais".
   *
   * Existe para a Demo molPay, que são 24 MB e de 12 a 17 segundos na
   * primeira abertura. Oferecer isso num aparelho, em dado móvel e na frente
   * do cliente, seria pior do que não oferecer (lei de Doherty, seção 7.2).
   */
  semCelular?: boolean;
  /**
   * Abre em nova aba, por não ser uma página do Next. Quem usa o menu
   * precisa respeitar: link comum em vez de next/link na barra lateral, e
   * window.open em vez de router.push na busca Ctrl+K.
   */
  novaAba?: true;
  /**
   * Outras palavras que levam a esta página na busca Ctrl+K. São os termos
   * que o time usa no dia a dia, que nem sempre são o nome da tela.
   */
  sinonimos?: string[];
}

/**
 * Grupos do menu, nesta ordem. Hoje fica sozinho e sem título: é a tela de
 * abrir o dia, e dar um título a um item só seria ruído.
 *
 * Nenhum grupo passa de 7 itens (lei de Miller, BIBLIA.md seção 7.2). O teste
 * em src/lib/testes/navegacao.test.ts guarda essa regra.
 */
export interface GrupoMenu {
  /** null no grupo do topo, que não leva título. */
  titulo: string | null;
  itens: ItemMenu[];
}

export const GRUPOS: GrupoMenu[] = [
  {
    titulo: null,
    itens: [
      {
        href: "/hoje",
        rotulo: "Hoje",
        icone: House,
        noCelular: true,
        sinonimos: ["fila", "do dia", "inicio", "agenda", "painel"],
      },
    ],
  },
  {
    titulo: "Cadastros",
    itens: [
      {
        href: "/empresas",
        rotulo: "Empresas",
        icone: Building2,
        noCelular: true,
        sinonimos: ["clientes", "contas", "CNPJ", "organizacoes"],
      },
      {
        href: "/contatos",
        rotulo: "Contatos",
        icone: Users,
        noCelular: true,
        sinonimos: ["pessoas", "leads", "e-mails"],
      },
    ],
  },
  {
    titulo: "Comercial",
    itens: [
      {
        href: "/negocios",
        rotulo: "Negócios",
        icone: KanbanSquare,
        noCelular: true,
        sinonimos: ["pipeline", "funil", "oportunidades", "deals", "kanban"],
      },
      {
        href: "/tarefas",
        rotulo: "Tarefas",
        icone: CircleCheckBig,
        sinonimos: ["follow-up", "atividades", "pendencias", "proximo passo"],
      },
    ],
  },
  {
    titulo: "Prospecção",
    itens: [
      {
        href: "/negocios/prospeccao",
        rotulo: "Placar",
        icone: Target,
        sinonimos: [
          "placar de prospeccao",
          "receita previsivel",
          "meta do dia",
          "metas",
          "dashboard",
          "seguidas",
          "primeira mensagem",
          "direct",
          "conversao",
        ],
      },
      {
        href: "/empresas/raspagem",
        rotulo: "Raspagem",
        icone: ScanSearch,
        semCelular: true,
        sinonimos: ["outscraper", "google maps", "importar", "datlo", "base", "captar"],
      },
      {
        href: "/empresas/regiao",
        rotulo: "Região",
        icone: IconeMapa,
        sinonimos: ["mapa", "cidades", "territorio", "atuacao", "geografia"],
      },
      {
        href: "/sequencias",
        rotulo: "Sequências",
        icone: Send,
        sinonimos: ["cadencia", "bot", "e-mails", "disparos", "toques"],
      },
      {
        href: "/listas",
        rotulo: "Listas",
        icone: ListFilter,
        sinonimos: ["segmentos", "publico", "filtros"],
      },
      {
        href: "/formularios",
        rotulo: "Formulários",
        icone: Inbox,
        sinonimos: ["site", "leads do site", "envios do site"],
      },
      {
        href: "/descadastros",
        rotulo: "Descadastros",
        icone: Ban,
        sinonimos: ["LGPD", "saida", "opt-out", "bloqueados"],
      },
    ],
  },
  {
    titulo: "Marketing",
    itens: [
      {
        href: "/midias",
        rotulo: "Mídias",
        icone: CalendarDays,
        sinonimos: [
          "calendario",
          "calendario de midias",
          "instagram",
          "posts",
          "conteudo",
          "pautas",
          "kanban de producao",
          "carrossel",
          "stories",
          "redes sociais",
        ],
      },
    ],
  },
];

/**
 * Configurações fica fora dos grupos, no pé da barra: é onde se mexe no
 * sistema, não no trabalho do dia.
 */
export const CONFIGURACOES: ItemMenu = {
  href: "/configuracoes",
  rotulo: "Configurações",
  icone: SlidersVertical,
  sinonimos: ["ajustes", "preferencias", "admin", "sistema"],
};

/** Todos os itens dos grupos, achatados, na ordem em que aparecem. */
export const MENU: ItemMenu[] = GRUPOS.flatMap((g) => g.itens);

/** Itens da barra inferior do celular. */
export const MENU_CELULAR = MENU.filter((i) => i.noCelular);

/**
 * O que o "Mais" do celular mostra: os mesmos grupos da barra lateral, sem os
 * itens que já estão na barra inferior e sem os que não valem no celular,
 * mais Configurações no fim.
 */
export const GRUPOS_MAIS: GrupoMenu[] = [
  ...GRUPOS.map((g) => ({
    titulo: g.titulo,
    itens: g.itens.filter((i) => !i.noCelular && !i.semCelular),
  })).filter((g) => g.itens.length > 0),
  { titulo: "Sistema", itens: [CONFIGURACOES] },
];

/** Mesma lista achatada, para quem só precisa saber se a rota está ali. */
export const MENU_MAIS = GRUPOS_MAIS.flatMap((g) => g.itens);

/**
 * Colunas da barra inferior: os itens do celular mais o botão "Mais". Fica
 * calculado para a barra não quebrar quando o menu mudar; acima de 4 itens
 * os rótulos ficam apertados num aparelho estreito.
 */
export const COLUNAS_BARRA_INFERIOR = MENU_CELULAR.length + 1;

/** Marca o item do menu que corresponde à rota atual. */
export function ehRotaAtiva(href: string, caminho: string) {
  if (!casaComRota(href, caminho)) return false;
  // Região e Raspagem moram dentro de /empresas: quando um item mais
  // específico casa com a rota, só ele fica marcado.
  return !TODOS_OS_HREFS.some(
    (outro) => outro.length > href.length && casaComRota(outro, caminho),
  );
}

function casaComRota(href: string, caminho: string) {
  return caminho === href || caminho.startsWith(`${href}/`);
}

const TODOS_OS_HREFS = [...GRUPOS.flatMap((g) => g.itens.map((i) => i.href)), CONFIGURACOES.href];

/* ------------------------------------------------------ Busca de páginas */

/**
 * Uma página na busca Ctrl+K. São os itens do menu mais as abas e subpáginas
 * que valem a pena alcançar direto, sem passar pela tela pai.
 */
export interface PaginaBuscavel {
  href: string;
  rotulo: string;
  icone: LucideIcon;
  /** Título do grupo no menu, ou "Sistema" para o que está fora deles. */
  grupo: string;
  sinonimos: string[];
  /** Vem do item do menu: a busca precisa abrir em nova aba, não navegar. */
  novaAba?: true;
  /**
   * A área que governa esta página, quando o endereço não basta para dizer
   * (ADM-64). As abas de Configurações moram todas em `/configuracoes`, mas
   * nem todas são da mesma área: Dispositivos e Conexões são do próprio
   * usuário, Funil e Propostas são da área `configuracoes`, e Acessos é só do
   * Super Admin. Sem este campo a busca ofereceria tela que não abre.
   */
  area?: Area;
  /** Só o Super Admin alcança. */
  superAdmin?: true;
}

/** Abas e subpáginas que não são itens de menu, mas valem um atalho. */
const SUBPAGINAS: PaginaBuscavel[] = [
  {
    href: "/configuracoes",
    rotulo: "Configurações · Dispositivos",
    icone: Smartphone,
    grupo: "Sistema",
    sinonimos: ["aparelhos", "aprovar", "celular", "acesso", "MFA"],
  },
  {
    href: "/configuracoes?aba=conexoes",
    rotulo: "Configurações · Conexões",
    icone: Plug,
    grupo: "Sistema",
    sinonimos: [
      "MCP",
      "Claude",
      "conector",
      "integracao",
      "autorizar",
      "revogar",
      "API",
    ],
  },
  {
    href: "/configuracoes/acessos",
    rotulo: "Configurações · Acessos",
    icone: Users,
    grupo: "Sistema",
    superAdmin: true,
    sinonimos: [
      "membros",
      "convidar",
      "convite",
      "equipe",
      "usuarios",
      "perfil",
      "perfis",
      "permissao",
      "permissoes",
      "super admin",
      "acesso",
    ],
  },
  {
    href: "/configuracoes/contas-envio",
    rotulo: "Configurações · Contas de envio",
    icone: Send,
    grupo: "Sistema",
    superAdmin: true,
    sinonimos: [
      "gmail",
      "conta de envio",
      "remetente",
      "caixa",
      "limite diario",
      "envio",
      "conectar",
      "reconectar",
      "token",
    ],
  },
  {
    href: "/configuracoes/recados",
    rotulo: "Configurações · Recados",
    icone: Megaphone,
    grupo: "Sistema",
    superAdmin: true,
    sinonimos: [
      "recado",
      "aviso",
      "comunicado",
      "mural",
      "faixa",
      "anuncio",
      "tela hoje",
    ],
  },
  {
    href: "/configuracoes?aba=funil",
    rotulo: "Configurações · Funil de negócios",
    icone: SlidersVertical,
    grupo: "Sistema",
    area: "configuracoes",
    sinonimos: [
      "funis",
      "etapas",
      "campos da etapa",
      "produtos",
      "catalogo",
      "motivos de perda",
      "linhas de negocio",
      "cobrancas",
    ],
  },
  {
    href: "/configuracoes?aba=propostas",
    rotulo: "Configurações · Propostas",
    icone: SlidersVertical,
    grupo: "Sistema",
    area: "configuracoes",
    sinonimos: [
      "sobre a orbita",
      "institucional",
      "proximos passos",
      "validade da proposta",
      "condicoes padrao",
    ],
  },
];

/** A normalização da busca mora em `texto.ts`; aqui ela só é repassada. */
export { normalizar };

/** Tudo que a busca alcança, na ordem dos grupos do menu. */
export const PAGINAS: PaginaBuscavel[] = [
  ...GRUPOS.flatMap((grupo) =>
    grupo.itens.map((item) => ({
      href: item.href,
      rotulo: item.rotulo,
      icone: item.icone,
      grupo: grupo.titulo ?? "Início",
      sinonimos: item.sinonimos ?? [],
      novaAba: item.novaAba,
    })),
  ),
  {
    href: CONFIGURACOES.href,
    rotulo: CONFIGURACOES.rotulo,
    icone: CONFIGURACOES.icone,
    grupo: "Sistema",
    sinonimos: CONFIGURACOES.sinonimos ?? [],
  },
  ...SUBPAGINAS,
];


/**
 * Busca as páginas pelo que foi digitado. A ordem diz o quanto o resultado
 * casa: começo do nome primeiro, depois nome que contém o termo, depois
 * sinônimo. Dentro do mesmo peso, a ordem do menu manda.
 */
export function buscarPaginas(
  termo: string,
  paginas: readonly PaginaBuscavel[] = PAGINAS,
): PaginaBuscavel[] {
  const procurado = normalizar(termo);
  if (!procurado) return [...paginas];

  const achados: { pagina: PaginaBuscavel; peso: number; ordem: number }[] = [];

  paginas.forEach((pagina, ordem) => {
    const nome = normalizar(pagina.rotulo);

    if (nome.startsWith(procurado)) {
      achados.push({ pagina, peso: 0, ordem });
      return;
    }
    if (nome.includes(procurado)) {
      achados.push({ pagina, peso: 1, ordem });
      return;
    }
    if (pagina.sinonimos.some((s) => normalizar(s).includes(procurado))) {
      achados.push({ pagina, peso: 2, ordem });
    }
  });

  return achados
    .sort((a, b) => (a.peso !== b.peso ? a.peso - b.peso : a.ordem - b.ordem))
    .map((a) => a.pagina);
}

/** Os resultados juntados por grupo, na ordem em que apareceram. */
export function agruparPaginas(
  paginas: readonly PaginaBuscavel[],
): { grupo: string; paginas: PaginaBuscavel[] }[] {
  const grupos: { grupo: string; paginas: PaginaBuscavel[] }[] = [];

  for (const pagina of paginas) {
    const atual = grupos.find((g) => g.grupo === pagina.grupo);
    if (atual) atual.paginas.push(pagina);
    else grupos.push({ grupo: pagina.grupo, paginas: [pagina] });
  }

  return grupos;
}

/** A página de um endereço, para a lista de recentes virar item de novo. */
export function paginaDoHref(href: string): PaginaBuscavel | undefined {
  return PAGINAS.find((p) => p.href === href);
}
