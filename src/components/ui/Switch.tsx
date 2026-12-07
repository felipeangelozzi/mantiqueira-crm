"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface SwitchProps {
  ligado?: boolean;
  ligadoInicial?: boolean;
  onChange?: (ligado: boolean) => void;
  /** Rótulo para leitor de tela, quando não há texto visível. */
  rotulo?: string;
  /** Diz o que fica ligado, não a pergunta. */
  texto?: ReactNode;
  className?: string;
}

export function Switch({
  ligado,
  ligadoInicial,
  onChange,
  rotulo,
  texto,
  className,
}: SwitchProps) {
  const [interno, setInterno] = useState(!!ligadoInicial);
  const on = ligado ?? interno;

  const botao = (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={texto ? undefined : rotulo}
      onClick={() => {
        setInterno(!on);
        onChange?.(!on);
      }}
      className={cn(
        "inline-flex h-6 w-10 cursor-pointer rounded-full border-0 p-0.5 focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2",
        on ? "justify-end bg-acento" : "justify-start bg-linha",
        !texto && className,
      )}
    >
      <span className="size-5 rounded-full bg-branco-estelar" />
    </button>
  );

  if (!texto) return botao;

  return (
    <label className={cn("inline-flex items-center gap-2.5 text-[13px] text-texto-2", className)}>
      {botao}
      {texto}
    </label>
  );
}
