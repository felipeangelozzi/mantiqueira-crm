import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icone, type NomeIcone } from "./Icone";

export interface EmptyStateProps {
  titulo: ReactNode;
  texto?: ReactNode;
  /** null para a versão compacta, sem ícone. */
  icone?: NomeIcone | null;
  acao?: ReactNode;
  className?: string;
}

export function EmptyState({
  titulo,
  texto,
  icone = "enviar",
  acao,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2.5 px-6 py-9 text-center",
        className,
      )}
    >
      {icone === null ? null : (
        <span className="inline-flex size-11 items-center justify-center rounded-xl bg-acento-fundo text-acento">
          <Icone nome={icone} tamanho={20} />
        </span>
      )}
      <div className="text-base font-semibold">{titulo}</div>
      {texto ? (
        <div className="max-w-[360px] text-[13px] text-texto-suave">{texto}</div>
      ) : null}
      {acao ?? null}
    </div>
  );
}
