"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Popover } from "./Flutuante";
import { Icone } from "./Icone";

export interface ExplicacaoProps {
  /**
   * Do que é a explicação, em poucas palavras. Vira o cabeçalho da folha no
   * celular e entra no `aria-label` do botão ("Sobre a receita anual
   * potencial"), que é o que o leitor de tela anuncia.
   */
  titulo: string;
  /** O texto, ou o que mais a explicação precisar (link, lista, exemplo). */
  children: ReactNode;
  /** Largura do painel no computador. */
  largura?: number;
  className?: string;
}

/**
 * Botão "i" que abre uma explicação.
 *
 * Existe porque a `Dica` não serve para isto. A `Dica` aparece no hover e no
 * foco, e em tela de toque não há hover: ela é boa para repetir o NOME de um
 * botão só com ícone, onde o `aria-label` já carrega o significado e o balão é
 * reforço. Quando o balão carrega CONTEÚDO — a explicação da RAP é o caso —,
 * sumir no celular é perder a informação, não o reforço (heurística 10).
 *
 * Então: nome curto de botão continua na `Dica`; explicação vira este botão,
 * com alvo de 44 px no dedo e 28 px no computador, abrindo um `Popover` que no
 * celular é folha de baixo. Decidido com o Felipe em 16/11/2026 (ADM-74).
 */
export function Explicacao({
  titulo,
  children,
  largura = 300,
  className,
}: ExplicacaoProps) {
  return (
    <Popover
      titulo={titulo}
      largura={largura}
      alinhamento="inicio"
      gatilho={(p) => (
        <button
          {...p}
          type="button"
          aria-label={`Sobre ${titulo}`}
          className={cn(
            "inline-flex h-toque w-toque flex-none cursor-pointer items-center justify-center rounded-controle text-texto-suave hover:text-texto focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 md:size-7",
            className,
          )}
        >
          <Icone nome="info" tamanho={15} />
        </button>
      )}
    >
      <div className="flex flex-col gap-2 px-3 py-2 text-[12.5px] leading-relaxed text-texto-2">
        {children}
      </div>
    </Popover>
  );
}
