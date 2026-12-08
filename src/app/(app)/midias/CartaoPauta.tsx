"use client";

import Link from "next/link";
import { cn } from "@/lib/cn";
import { formatarHora } from "@/lib/datas";
import { ETAPA_MIDIA, FORMATO_MIDIA } from "@/lib/rotulos";
import type { PautaMidia } from "@/lib/midias";

/**
 * O cartão da pauta, no calendário e no kanban. A cor do pilar fica na borda
 * da esquerda, e o nome do pilar vem escrito: a cor nunca é o único sinal.
 */
export function CartaoPauta({
  pauta,
  compacto,
  mostrarEtapa = true,
  arrastavel,
  arrastando,
  aoComecar,
  aoTerminar,
}: {
  pauta: PautaMidia;
  compacto?: boolean;
  mostrarEtapa?: boolean;
  arrastavel?: boolean;
  arrastando?: boolean;
  aoComecar?: () => void;
  aoTerminar?: () => void;
}) {
  const cor = pauta.pilarCor ?? pauta.canalCor;
  return (
    <article
      draggable={arrastavel}
      onDragStart={(e) => {
        if (!arrastavel) return;
        e.dataTransfer.setData("text/plain", pauta.id);
        e.dataTransfer.effectAllowed = "move";
        aoComecar?.();
      }}
      onDragEnd={aoTerminar}
      style={{ borderLeftColor: cor }}
      className={cn(
        "rounded-[8px] border border-l-[3px] border-linha bg-superficie",
        compacto ? "px-1.5 py-1" : "p-2.5",
        arrastavel && "cursor-grab active:cursor-grabbing",
        arrastando && "opacity-60",
      )}
    >
      <Link
        href={`/midias/${pauta.id}`}
        className={cn(
          "block font-semibold text-texto no-underline hover:underline",
          compacto ? "truncate text-[11.5px]" : "text-[13px]",
        )}
        title={pauta.titulo}
      >
        {pauta.titulo}
      </Link>
      <p className={cn("flex flex-wrap items-center gap-x-1.5 text-texto-suave", compacto ? "text-[10.5px]" : "text-[11.5px]")}>
        {pauta.publicarEm ? <span className="tabular-nums">{formatarHora(pauta.publicarEm)}</span> : null}
        <span>{FORMATO_MIDIA[pauta.formato]}</span>
        {mostrarEtapa ? <span>· {ETAPA_MIDIA[pauta.etapa]}</span> : null}
      </p>
      {!compacto ? (
        <div className="mt-1.5 flex flex-col gap-0.5 text-[11.5px] text-texto-suave">
          <span>
            {pauta.pilarNome ?? "Sem pilar"} · {pauta.canalNome}
          </span>
          {pauta.checklistTotal ? (
            <span className="tabular-nums">
              Checklist {pauta.checklistOk}/{pauta.checklistTotal}
            </span>
          ) : null}
          {pauta.responsavelNome ? <span className="truncate">{pauta.responsavelNome}</span> : null}
        </div>
      ) : null}
      <SelosDaPauta pauta={pauta} compacto={compacto} />
    </article>
  );
}

export function SelosDaPauta({ pauta, compacto }: { pauta: PautaMidia; compacto?: boolean }) {
  if (!pauta.atrasada && !pauta.foraDoRodizio) return null;
  return (
    <div className={cn("flex flex-wrap gap-1", compacto ? "mt-0.5" : "mt-1.5")}>
      {pauta.atrasada ? (
        <span className="rounded-full bg-erro-fundo px-1.5 text-[10.5px] font-semibold text-erro">Atrasada</span>
      ) : null}
      {pauta.foraDoRodizio ? (
        <span
          className="rounded-full bg-atencao-fundo px-1.5 text-[10.5px] font-semibold text-atencao"
          title="O pilar desta pauta não segue o anterior no rodízio do canal"
        >
          Fora do rodízio
        </span>
      ) : null}
    </div>
  );
}
