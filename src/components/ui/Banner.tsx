import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icone, type NomeIcone } from "./Icone";

export type TomBanner = "acento" | "atencao" | "erro";

export interface BannerProps {
  tom?: TomBanner;
  titulo: ReactNode;
  texto?: ReactNode;
  acao?: ReactNode;
  className?: string;
}

const ICONE: Record<TomBanner, NomeIcone> = {
  erro: "alerta",
  atencao: "relogio",
  acento: "info",
};

const BORDA: Record<TomBanner, string> = {
  erro: "border-erro-fundo text-erro",
  atencao: "border-atencao-fundo text-atencao",
  acento: "border-acento-fundo text-acento",
};

export function Banner({ tom = "acento", titulo, texto, acao, className }: BannerProps) {
  return (
    <div
      role={tom === "erro" ? "alert" : "status"}
      className={cn(
        "flex items-center gap-3 rounded-xl border px-4 py-3",
        BORDA[tom],
        className,
      )}
    >
      <Icone nome={ICONE[tom]} tamanho={18} className="flex-none" />
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-texto">{titulo}</div>
        {texto ? <div className="text-[12.5px] text-texto-2">{texto}</div> : null}
      </div>
      {acao ?? null}
    </div>
  );
}
