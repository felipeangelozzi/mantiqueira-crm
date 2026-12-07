import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface CardProps {
  titulo?: ReactNode;
  subtitulo?: ReactNode;
  acao?: ReactNode;
  /** Barra azul de 2px no topo. No máximo um por tela, sempre no que pede ação. */
  destaque?: boolean;
  /** Para tabelas, que colam na borda do card. */
  semPadding?: boolean;
  children?: ReactNode;
  className?: string;
  "aria-label"?: string;
}

export function Card({
  titulo,
  subtitulo,
  acao,
  destaque,
  semPadding,
  children,
  className,
  "aria-label": rotuloAria,
}: CardProps) {
  const temCabecalho = Boolean(titulo || acao);
  return (
    <section
      aria-label={titulo ? undefined : rotuloAria}
      className={cn(
        "overflow-hidden rounded-card border border-linha bg-superficie",
        destaque && "shadow-destaque",
        className,
      )}
    >
      {temCabecalho ? (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3.5 pt-[18px]">
          <div>
            {titulo ? (
              <h2 className="m-0 text-[17px] font-semibold leading-[22px] tracking-[-0.01em]">
                {titulo}
              </h2>
            ) : null}
            {subtitulo ? (
              <div className="text-[12.5px] text-texto-suave">{subtitulo}</div>
            ) : null}
          </div>
          {acao ?? null}
        </div>
      ) : null}
      {semPadding ? (
        children
      ) : (
        // Sem cabeçalho não há o `pt-[18px]` dele para afastar o conteúdo da
        // borda de cima, então o corpo leva padding nos quatro lados.
        <div className={temCabecalho ? "px-5 pb-5" : "p-5"}>{children}</div>
      )}
    </section>
  );
}
