"use client";

/*
  eslint-disable react-hooks/refs --
  O `refs` do useFloating não é um ref do React: `setReference` e `setFloating`
  são callbacks estáveis de estado, e a documentação do floating-ui manda
  passá-los direto no atributo `ref` durante o render. A regra enxerga o nome
  `refs` vindo de um hook e acusa leitura de ref no render, que aqui não existe.
*/

import {
  FloatingPortal,
  autoUpdate,
  flip,
  offset,
  shift,
  useDismiss,
  useFloating,
  useFocus,
  useHover,
  useInteractions,
} from "@floating-ui/react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface DicaProps {
  /** O texto que aparece ao lado. Curto: é um nome, não uma explicação. */
  texto: string;
  /** De que lado do elemento a dica aparece. */
  lado?: "direita" | "cima";
  children: ReactNode;
  className?: string;
}

/**
 * Dica curta ao passar o mouse ou ao chegar pelo teclado. Nasceu para o menu
 * recolhido, onde só o ícone aparece e o nome precisa estar a um hover de
 * distância (ADM-33 não; menu agrupado, 15/10/2026).
 *
 * Desde a rodada dos menus flutuantes o balão é desenhado num portal, com o
 * mesmo floating-ui do Menu: antes era um filho `absolute`, e qualquer
 * `overflow-hidden` no caminho o cortava. `flip` e `shift` mantêm o balão na
 * tela perto das bordas.
 *
 * Em tela de toque não existe hover, e `useHover` com `mouseOnly` não dispara
 * no dedo: a dica simplesmente não aparece lá. Por isso o botão só com ícone
 * precisa do seu próprio `aria-label` — a dica não é rótulo, é reforço.
 *
 * `aria-hidden` no balão de propósito: quem usa leitor de tela já ouve o
 * nome pelo `aria-label` do próprio item, e repetir seria ouvir duas vezes.
 */
export function Dica({ texto, lado = "direita", children, className }: DicaProps) {
  const [aberta, setAberta] = useState(false);

  const { refs, floatingStyles, context } = useFloating({
    open: aberta,
    onOpenChange: setAberta,
    placement: lado === "direita" ? "right" : "top",
    whileElementsMounted: autoUpdate,
    middleware: [offset(8), flip({ padding: 8 }), shift({ padding: 8 })],
  });

  const hover = useHover(context, { mouseOnly: true, delay: { open: 120, close: 0 } });
  const foco = useFocus(context, { visibleOnly: true });
  // Sem `useRole("tooltip")`: ele ligaria um `aria-describedby` do gatilho
  // para um balão que marcamos `aria-hidden`, e o leitor de tela já tem o
  // `aria-label` do botão.
  const dispensa = useDismiss(context);

  const { getReferenceProps, getFloatingProps } = useInteractions([
    hover,
    foco,
    dispensa,
  ]);

  return (
    <>
      <span
        ref={refs.setReference}
        className={cn("flex", className)}
        {...getReferenceProps()}
      >
        {children}
      </span>

      {aberta ? (
        <FloatingPortal>
          <span
            ref={refs.setFloating}
            aria-hidden="true"
            style={{ ...floatingStyles, zIndex: "var(--camada-flutuante)" }}
            className="pointer-events-none whitespace-nowrap rounded-controle border border-linha bg-superficie px-2.5 py-1.5 text-[12.5px] font-semibold text-texto shadow-flutuante"
            {...getFloatingProps()}
          >
            {texto}
          </span>
        </FloatingPortal>
      ) : null}
    </>
  );
}
