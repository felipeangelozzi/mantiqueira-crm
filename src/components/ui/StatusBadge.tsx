import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { STATUS_INSCRICAO, type StatusSelo, type Tom } from "@/lib/rotulos";

export interface StatusBadgeProps {
  /** Valores de inscricoes.status, mais agendado e enviado para a fila. */
  status?: StatusSelo;
  /** Sobrescreve o tom do status, ou define o tom de um selo livre. */
  tom?: Tom;
  /** Texto livre no lugar do rótulo padrão. */
  children?: ReactNode;
  className?: string;
}

export const SELO_BASE =
  "inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full px-[9px] text-xs font-semibold leading-none";

export const TONS: Record<Tom | "vazio", string> = {
  acento: "text-acento bg-acento-fundo",
  sucesso: "text-sucesso bg-sucesso-fundo",
  atencao: "text-atencao bg-atencao-fundo",
  erro: "text-erro bg-erro-fundo",
  neutro: "text-texto-2 bg-linha",
  vazio: "text-texto-suave bg-transparent border border-dashed border-texto-suave",
};

export function StatusBadge({ status, tom, children, className }: StatusBadgeProps) {
  const base = status ? STATUS_INSCRICAO[status] : undefined;
  const tomFinal = tom ?? base?.tom ?? "neutro";

  return (
    <span className={cn(SELO_BASE, TONS[tomFinal], className)}>
      <span className="size-1.5 flex-none rounded-full bg-current" aria-hidden="true" />
      {children ?? base?.rotulo ?? ""}
    </span>
  );
}
