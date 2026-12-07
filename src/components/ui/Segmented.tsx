"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface SegmentedOpcao {
  valor: string;
  rotulo: ReactNode;
  contagem?: number | string;
}

export interface SegmentedProps {
  /** De 2 a 5 opções. */
  opcoes: SegmentedOpcao[];
  valor?: string;
  valorInicial?: string;
  onChange?: (valor: string) => void;
  /** Rótulo do grupo, para leitor de tela. */
  rotulo: string;
  className?: string;
}

export function Segmented({
  opcoes,
  valor,
  valorInicial,
  onChange,
  rotulo,
  className,
}: SegmentedProps) {
  const [interno, setInterno] = useState(valorInicial ?? opcoes[0]?.valor ?? "");
  const atual = valor ?? interno;

  return (
    <div
      role="group"
      aria-label={rotulo}
      className={cn(
        "inline-flex gap-0.5 self-start rounded-full border border-linha p-[3px]",
        className,
      )}
    >
      {opcoes.map((o) => {
        const ativo = o.valor === atual;
        return (
          <button
            key={o.valor}
            type="button"
            aria-pressed={ativo}
            onClick={() => {
              setInterno(o.valor);
              onChange?.(o.valor);
            }}
            className={cn(
              "h-7 cursor-pointer whitespace-nowrap rounded-full border-0 px-3 text-[12.5px] font-semibold focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2",
              ativo ? "bg-tag-fundo text-tag-texto" : "bg-transparent text-texto-suave",
            )}
          >
            {o.rotulo}
            {o.contagem != null ? (
              <span className="ml-1 font-normal opacity-80 tabular-nums">{o.contagem}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
