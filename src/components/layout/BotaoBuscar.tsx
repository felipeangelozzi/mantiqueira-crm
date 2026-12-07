"use client";

import { Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { abrirBusca } from "@/lib/busca";

/**
 * Lupa que abre a busca de páginas. No celular ela fica no cabeçalho, onde
 * não existe barra lateral para o campo "Buscar… Ctrl K".
 */
export function BotaoBuscar({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={abrirBusca}
      aria-label="Buscar página"
      className={cn(
        "inline-flex h-controle w-controle cursor-pointer items-center justify-center rounded-controle border border-linha bg-superficie text-texto-suave transition-transform duration-75 hover:text-texto active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 motion-reduce:transition-none motion-reduce:active:scale-100",
        className,
      )}
    >
      <Search size={16} strokeWidth={1.8} />
    </button>
  );
}
