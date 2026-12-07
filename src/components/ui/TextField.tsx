import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: ReactNode;
  ajuda?: ReactNode;
  /** Diga o que corrigir: "Falta o domínio do e-mail". */
  erro?: ReactNode;
}

export function TextField({ rotulo, ajuda, erro, className, ...resto }: TextFieldProps) {
  return (
    <label className={cn("flex flex-col gap-1.5 text-[12.5px] text-texto-suave", className)}>
      {rotulo}
      <input
        type="text"
        aria-invalid={erro ? true : undefined}
        className={cn(
          "h-[38px] rounded-controle border border-linha bg-fundo px-3 text-sm font-normal text-texto outline-none placeholder:text-texto-suave focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2",
          erro && "border-erro",
        )}
        {...resto}
      />
      {erro || ajuda ? (
        <span className={cn("text-xs", erro ? "text-erro" : "text-texto-suave")}>
          {erro || ajuda}
        </span>
      ) : null}
    </label>
  );
}
