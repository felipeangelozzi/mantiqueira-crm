"use client";

/*
  eslint-disable react-hooks/refs --
  O `refs` do useFloating não é um ref do React: `setReference` e `setFloating`
  são callbacks estáveis de estado, e a documentação do floating-ui manda
  passá-los direto no atributo `ref` durante o render. A regra enxerga o nome
  `refs` vindo de um hook e acusa leitura de ref no render, que aqui não existe.
*/

import {
  FloatingFocusManager,
  FloatingPortal,
  autoUpdate,
  flip,
  offset,
  shift,
  size,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  useListNavigation,
  useRole,
} from "@floating-ui/react";
import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import { FolhaInferior } from "./FolhaInferior";
import { Icone } from "./Icone";

/*
  Menu suspenso e popover do sistema, num lugar só.

  O padrão antigo era uma `div absolute top-[calc(100%+6px)]` desenhada dentro
  do bloco do botão, mais um `button fixed inset-0` para fechar. Dois defeitos
  vinham de brinde:

  1. O Card, os contêineres das tabelas, a Paginação e o Kanban usam
     `overflow-hidden` para os cantos arredondados. Um filho `absolute` é
     recortado por eles. No detalhe do negócio, o "Mover para…" perdia as
     etapas de baixo, e elas não davam nem para clicar.
  2. Perto da borda de baixo ou da direita, o painel saía da tela.

  O floating-ui resolve os dois: o painel é desenhado num portal, em
  `position: fixed`, fora de qualquer `overflow-hidden`, e os middlewares
  cuidam da borda. No celular nada disso adianta — uma lista que desce do topo
  da tela fica longe do polegar —, então abaixo de 768 px o painel vira a
  folha de baixo, a mesma da BarraInferior.
*/

/**
 * Ligado dentro da folha "Filtros" do celular, onde um Popover abriria uma
 * segunda folha por cima da primeira. Com ele o Popover desenha o conteúdo
 * embutido, como um grupo com rótulo, e some o gatilho: a pessoa vê todos os
 * filtros de uma vez, que é o ponto de abrir a folha.
 */
const ContextoEmbutido = createContext(false);

/** Liga o modo embutido para os Popover que estiverem dentro. */
export function PopoverEmbutido({ children }: { children: ReactNode }) {
  return <ContextoEmbutido.Provider value={true}>{children}</ContextoEmbutido.Provider>;
}

/** Props que o gatilho precisa receber. Espalhe no seu `<button>`. */
export type PropsDoGatilho = Record<string, unknown> & {
  ref: (no: HTMLElement | null) => void;
};

/** Padrão da casa: `rounded-card border border-linha bg-superficie p-1.5`. */
const PAINEL =
  "flex flex-col gap-0.5 overflow-y-auto overscroll-contain rounded-card border border-linha bg-superficie p-1.5 shadow-flutuante focus-visible:outline-none";

/** Linha do menu. 44 px no dedo, 36 px no computador (MARCA.md). */
const ITEM =
  "flex h-toque w-full cursor-pointer items-center gap-2 rounded-sm px-3 text-left text-[12.5px] no-underline hover:bg-superficie-2 focus-visible:bg-superficie-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 md:h-9";

/**
 * Acima de 768 px é painel flutuante; abaixo, folha de baixo. O mesmo 768 do
 * `md:` do Tailwind, para a conta do JavaScript e a do CSS nunca discordarem.
 *
 * No servidor responde "computador": o flutuante só é desenhado depois de um
 * clique, que é cliente, então não existe HTML de servidor para divergir.
 */
function useEhComputador() {
  return useSyncExternalStore(
    useCallback((avisar: () => void) => {
      const consulta = window.matchMedia("(min-width: 768px)");
      consulta.addEventListener("change", avisar);
      return () => consulta.removeEventListener("change", avisar);
    }, []),
    () => window.matchMedia("(min-width: 768px)").matches,
    () => true,
  );
}

function useFlutuante({
  papel,
  alinhamento,
  ehComputador,
}: {
  papel: "menu" | "dialog";
  alinhamento: "inicio" | "fim";
  ehComputador: boolean;
}) {
  const [aberto, setAberto] = useState(false);

  const { refs, floatingStyles, context } = useFloating({
    open: aberto,
    onOpenChange: setAberto,
    placement: alinhamento === "fim" ? "bottom-end" : "bottom-start",
    whileElementsMounted: autoUpdate,
    // Na folha de baixo quem posiciona é o CSS. Sem middleware, o `size`
    // não escreve `max-height` por cima do `max-h-[85dvh]` dela.
    middleware: ehComputador
      ? [
          offset(6),
          // Falta espaço embaixo? Abre para cima.
          flip({ padding: 8 }),
          // Perto da borda direita? Desloca para dentro, sem sair da tela.
          shift({ padding: 8 }),
          // Limita a altura ao que sobra na tela; o resto rola dentro.
          size({
            padding: 8,
            apply({ availableHeight, elements }) {
              elements.floating.style.maxHeight = `${Math.max(160, availableHeight)}px`;
            },
          }),
        ]
      : [],
  });

  return { aberto, setAberto, refs, floatingStyles, context, papel };
}

/** Item do menu de ações. */
export interface ItemDoMenu {
  chave: string;
  /** O que aparece na linha. Pode ser um StatusBadge, um ícone com texto… */
  conteudo: ReactNode;
  aoEscolher?: () => void;
  /** Item que é link. Exclui `aoEscolher`. */
  href?: string;
  /** Abre em outra aba. Só faz sentido com `href`. */
  externo?: boolean;
  desativado?: boolean;
  /** Vermelho: tira, apaga, descadastra. */
  perigo?: boolean;
  /** Linha sem ação, só informando. Não entra na navegação por setas. */
  aviso?: boolean;
}

export interface MenuProps {
  /**
   * O botão que abre, como função: ele recebe o `ref` e as props do
   * floating-ui (`aria-haspopup`, `aria-expanded`, teclado) para espalhar.
   */
  gatilho: (props: PropsDoGatilho) => ReactNode;
  /**
   * Nome do menu. Vira o cabeçalho da folha no celular e o `aria-label` do
   * painel no computador, então é o mesmo texto do gatilho.
   */
  titulo: string;
  /** Itens de ação. Alternativa a `children`. */
  itens?: ItemDoMenu[];
  /** Conteúdo livre, quando `itens` não dá conta. */
  children?: ReactNode;
  /** Largura do painel no computador. Na folha é sempre a tela inteira. */
  largura?: number;
  /** De que lado o painel alinha com o gatilho. */
  alinhamento?: "inicio" | "fim";
  className?: string;
}

/**
 * Menu de ações. Fecha com Esc, com clique fora e ao escolher, e devolve o
 * foco ao botão que abriu. Setas andam pelos itens, Enter escolhe.
 */
export function Menu({
  gatilho,
  titulo,
  itens,
  children,
  largura = 240,
  alinhamento = "fim",
  className,
}: MenuProps) {
  const ehComputador = useEhComputador();
  const { aberto, setAberto, refs, floatingStyles, context } = useFlutuante({
    papel: "menu",
    alinhamento,
    ehComputador,
  });

  const listaRef = useRef<Array<HTMLElement | null>>([]);
  const [ativo, setAtivo] = useState<number | null>(null);

  // Só o que tem ação entra na navegação por setas. Linha de aviso fica de
  // fora da lista; item desativado entra, mas marcado como desativado, para a
  // seta pular em vez de parar num botão que não faz nada.
  const navegaveis = (itens ?? []).filter((i) => !i.aviso);
  const desativados = navegaveis.flatMap((item, i) => (item.desativado ? [i] : []));

  const clique = useClick(context);
  const dispensa = useDismiss(context);
  const papel = useRole(context, { role: "menu" });
  const navegacao = useListNavigation(context, {
    listRef: listaRef,
    activeIndex: ativo,
    onNavigate: setAtivo,
    disabledIndices: desativados,
    loop: true,
    // Na folha de baixo a navegação é o dedo; as setas não existem.
    enabled: ehComputador,
  });

  const { getReferenceProps, getFloatingProps, getItemProps } = useInteractions([
    clique,
    dispensa,
    papel,
    navegacao,
  ]);

  const propsGatilho: PropsDoGatilho = {
    ...getReferenceProps(),
    ref: refs.setReference as unknown as PropsDoGatilho["ref"],
  };

  function fechar() {
    setAberto(false);
  }

  const conteudo =
    children ??
    itens?.map((item) => {
      if (item.aviso) {
        return (
          <span key={item.chave} className="px-3 py-2 text-[12px] text-texto-suave">
            {item.conteudo}
          </span>
        );
      }

      const i = navegaveis.indexOf(item);
      // Na folha não existe navegação por setas: deixar todos em -1 tiraria os
      // itens do Tab, e quem usa teclado numa janela estreita não os alcança.
      const classe = cn(ITEM, item.perigo ? "text-erro" : "text-texto-2");

      const props = getItemProps({
        onClick() {
          fechar();
          item.aoEscolher?.();
        },
      });

      if (item.href) {
        return (
          <Link
            key={item.chave}
            href={item.href}
            role={ehComputador ? "menuitem" : undefined}
            target={item.externo ? "_blank" : undefined}
            rel={item.externo ? "noopener noreferrer" : undefined}
            className={classe}
            tabIndex={ehComputador ? (ativo === i ? 0 : -1) : undefined}
            ref={(no) => {
              listaRef.current[i] = no;
            }}
            {...props}
          >
            {item.conteudo}
          </Link>
        );
      }

      return (
        <button
          key={item.chave}
          type="button"
          role={ehComputador ? "menuitem" : undefined}
          disabled={item.desativado}
          className={classe}
          tabIndex={ehComputador ? (ativo === i ? 0 : -1) : undefined}
          ref={(no) => {
            listaRef.current[i] = no;
          }}
          {...props}
        >
          {item.conteudo}
        </button>
      );
    });

  return (
    <>
      {gatilho(propsGatilho)}

      {aberto ? (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={!ehComputador}>
            {ehComputador ? (
              <div
                ref={refs.setFloating}
                aria-label={titulo}
                style={{ ...floatingStyles, zIndex: "var(--camada-flutuante)", width: largura }}
                className={cn(PAINEL, className)}
                {...getFloatingProps()}
              >
                {conteudo}
              </div>
            ) : (
              <FolhaInferior
                titulo={titulo}
                aoFechar={fechar}
                refPainel={refs.setFloating}
                /*
                  Na folha o painel é um diálogo, e não um menu: ele carrega o
                  cabeçalho com título e botão de fechar, e `role="menu"` com
                  um botão que não é item dentro seria ARIA inválida. Os itens
                  acompanham, perdendo o `role="menuitem"` (ver `conteudo`).
                */
                propsPainel={{
                  ...getFloatingProps(),
                  role: "dialog",
                  "aria-modal": true,
                  "aria-label": titulo,
                }}
                className={className}
              >
                {conteudo}
              </FolhaInferior>
            )}
          </FloatingFocusManager>
        </FloatingPortal>
      ) : null}
    </>
  );
}

export interface PopoverProps {
  gatilho: (props: PropsDoGatilho) => ReactNode;
  /** Vira o cabeçalho da folha no celular e o nome do painel no computador. */
  titulo: string;
  /** Conteúdo livre. Recebe `fechar` para quem precisa fechar na mão. */
  children: ReactNode | ((fechar: () => void) => ReactNode);
  /** Largura mínima do painel no computador. */
  largura?: number;
  alinhamento?: "inicio" | "fim";
  className?: string;
}

/**
 * Painel de conteúdo livre. Mesmo posicionamento e mesmo fechar do Menu, sem
 * a lista de itens: é o que os filtros usam, onde cada linha é uma caixa de
 * seleção que não fecha o painel ao ser marcada.
 */
export function Popover({
  gatilho,
  titulo,
  children,
  largura = 220,
  alinhamento = "inicio",
  className,
}: PopoverProps) {
  const ehComputador = useEhComputador();
  const embutido = useContext(ContextoEmbutido);
  const { aberto, setAberto, refs, floatingStyles, context } = useFlutuante({
    papel: "dialog",
    alinhamento,
    ehComputador,
  });

  const clique = useClick(context);
  const dispensa = useDismiss(context);
  const papel = useRole(context, { role: "dialog" });

  const { getReferenceProps, getFloatingProps } = useInteractions([
    clique,
    dispensa,
    papel,
  ]);

  const propsGatilho: PropsDoGatilho = {
    ...getReferenceProps(),
    ref: refs.setReference as unknown as PropsDoGatilho["ref"],
  };

  function fechar() {
    setAberto(false);
  }

  const conteudo = typeof children === "function" ? children(fechar) : children;

  // Embutido: sem gatilho e sem painel, só o grupo com rótulo. Os hooks acima
  // continuam rodando — a ordem deles não pode depender do modo.
  if (embutido && !ehComputador) {
    return (
      <section className="flex flex-col gap-1" aria-label={titulo}>
        <span className="t-rotulo text-texto-suave">{titulo}</span>
        <div className="flex flex-col gap-0.5">{conteudo}</div>
      </section>
    );
  }

  return (
    <>
      {gatilho(propsGatilho)}

      {aberto ? (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={!ehComputador}>
            {ehComputador ? (
              <div
                ref={refs.setFloating}
                aria-label={titulo}
                style={{
                  ...floatingStyles,
                  zIndex: "var(--camada-flutuante)",
                  minWidth: largura,
                }}
                className={cn(PAINEL, className)}
                {...getFloatingProps()}
              >
                {conteudo}
              </div>
            ) : (
              <FolhaInferior
                titulo={titulo}
                aoFechar={fechar}
                refPainel={refs.setFloating}
                propsPainel={{
                  ...getFloatingProps(),
                  "aria-modal": true,
                  "aria-label": titulo,
                }}
                className={className}
              >
                {conteudo}
              </FolhaInferior>
            )}
          </FloatingFocusManager>
        </FloatingPortal>
      ) : null}
    </>
  );
}

export interface ItemDeEscolhaProps {
  marcado: boolean;
  aoAlternar: () => void;
  children: ReactNode;
}

/**
 * Linha de caixa de seleção dentro de um Popover. Cinco telas de filtro
 * repetiam estas vinte linhas; agora é uma só. `aria-pressed`, e não
 * `checkbox`, porque o alvo é um botão que liga e desliga um filtro.
 */
export function ItemDeEscolha({ marcado, aoAlternar, children }: ItemDeEscolhaProps) {
  return (
    <button
      type="button"
      aria-pressed={marcado}
      onClick={aoAlternar}
      className={cn(
        ITEM,
        "text-[13px]",
        marcado ? "bg-superficie-2 text-texto" : "text-texto-2",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-4 flex-none items-center justify-center rounded-sm border",
          marcado ? "border-acento bg-acento text-texto-sobre-acento" : "border-linha",
        )}
      >
        {marcado ? <Icone nome="check" tamanho={11} espessura={3} /> : null}
      </span>
      {children}
    </button>
  );
}

/** Linha simples de menu, para quem monta o conteúdo com `children`. */
export function ItemSimples({
  children,
  onClick,
  perigo,
}: {
  children: ReactNode;
  onClick: () => void;
  perigo?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(ITEM, perigo ? "text-erro" : "text-texto-2")}
    >
      {children}
    </button>
  );
}
