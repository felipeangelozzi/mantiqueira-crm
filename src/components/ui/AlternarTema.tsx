"use client";

import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { COOKIE_TEMA, TEMA_PADRAO, ehTema, type Tema } from "@/lib/tema";

export interface AlternarTemaProps {
  /** Tema lido do cookie no servidor, para o primeiro render não piscar. */
  temaInicial?: Tema;
  className?: string;
}

export function AlternarTema({ temaInicial = TEMA_PADRAO, className }: AlternarTemaProps) {
  const [tema, setTema] = useState<Tema>(temaInicial);

  function alternar() {
    // O <html> é a fonte de verdade: o servidor já o renderizou com o cookie.
    const atual = document.documentElement.dataset.theme;
    const proximo: Tema = (ehTema(atual) ? atual : tema) === "escuro" ? "claro" : "escuro";

    document.documentElement.dataset.theme = proximo;
    document.cookie = `${COOKIE_TEMA}=${proximo}; path=/; max-age=31536000; samesite=lax`;
    setTema(proximo);
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-label="Alternar tema claro e escuro"
      className={cn(
        "inline-flex h-controle w-controle cursor-pointer items-center justify-center rounded-controle border border-linha bg-superficie text-texto-suave transition-transform duration-75 hover:text-texto active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 motion-reduce:transition-none motion-reduce:active:scale-100",
        className,
      )}
    >
      {tema === "escuro" ? (
        <Moon size={16} strokeWidth={1.8} />
      ) : (
        <Sun size={16} strokeWidth={1.8} />
      )}
    </button>
  );
}
