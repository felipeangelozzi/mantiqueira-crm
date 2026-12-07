import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { Icone } from "./Icone";

export interface SearchFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Rótulo para leitor de tela. Sempre passe. */
  rotulo?: string;
}

export function SearchField({ rotulo = "Buscar", className, ...resto }: SearchFieldProps) {
  return (
    <label
      className={cn(
        "flex h-controle items-center gap-2 rounded-full border border-linha bg-superficie px-3.5 text-texto-suave focus-within:outline-2 focus-within:outline-acento focus-within:outline-offset-2",
        className,
      )}
    >
      <Icone nome="busca" tamanho={15} className="flex-none" />
      <span className="sr-only">{rotulo}</span>
      <input
        type="search"
        className="min-w-0 flex-1 border-0 bg-transparent text-[13.5px] font-normal text-texto outline-none placeholder:text-texto-suave"
        {...resto}
      />
    </label>
  );
}
