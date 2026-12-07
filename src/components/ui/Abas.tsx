import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface Aba {
  /** Valor na URL. */
  valor: string;
  rotulo: ReactNode;
  href: string;
  contagem?: number | string;
}

export interface AbasProps {
  abas: Aba[];
  atual: string;
  /** Rótulo do grupo, para leitor de tela. */
  rotulo: string;
  className?: string;
}

/**
 * Abas em pílula, o mesmo desenho do `Segmented` do Design System, só que
 * navegando por link: a aba fica na URL e o link continua compartilhável.
 * Use `Segmented` quando a troca não mexe no endereço.
 */
export function Abas({ abas, atual, rotulo, className }: AbasProps) {
  return (
    <div
      role="tablist"
      aria-label={rotulo}
      className={cn(
        "inline-flex gap-0.5 self-start overflow-x-auto rounded-full border border-linha p-[3px]",
        className,
      )}
    >
      {abas.map((aba) => {
        const ativa = aba.valor === atual;
        return (
          <Link
            key={aba.valor}
            href={aba.href}
            role="tab"
            aria-selected={ativa}
            className={cn(
              "inline-flex h-7 flex-none items-center whitespace-nowrap rounded-full px-3 text-[12.5px] font-semibold no-underline focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2",
              ativa ? "bg-tag-fundo text-tag-texto" : "bg-transparent text-texto-suave",
            )}
          >
            {aba.rotulo}
            {aba.contagem != null ? (
              <span className="ml-1 font-normal opacity-80 tabular-nums">
                {aba.contagem}
              </span>
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}
