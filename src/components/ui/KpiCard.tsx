import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface KpiCardProps {
  rotulo: string;
  valor: ReactNode;
  sufixo?: string;
  detalhe?: ReactNode;
  /** De 0 a 1. */
  progresso?: number;
  tom?: "acento" | "atencao";
  className?: string;
}

export function KpiCard({
  rotulo,
  valor,
  sufixo,
  detalhe,
  progresso,
  tom = "acento",
  className,
}: KpiCardProps) {
  const p =
    typeof progresso === "number" ? Math.max(0, Math.min(1, progresso)) : null;

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2.5 rounded-card border border-linha bg-superficie px-5 py-[18px]",
        className,
      )}
    >
      <div className="text-xs font-semibold uppercase leading-4 tracking-[0.06em] text-texto-suave">
        {rotulo}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-[30px] font-semibold leading-[34px] tracking-[-0.02em] tabular-nums">
          {valor}
        </span>
        {sufixo ? <span className="text-base text-texto-suave">{sufixo}</span> : null}
      </div>
      {p !== null ? (
        <div
          role="progressbar"
          aria-label={rotulo}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(p * 100)}
          className="h-1.5 overflow-hidden rounded-[3px] bg-linha"
        >
          <span
            className={cn(
              "block h-full rounded-[3px]",
              tom === "atencao" ? "bg-atencao" : "bg-acento",
            )}
            style={{ width: `${p * 100}%` }}
          />
        </div>
      ) : null}
      {detalhe ? <div className="text-[12.5px] text-texto-suave">{detalhe}</div> : null}
    </div>
  );
}
