"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { isoParaDataHoraLocal } from "@/lib/datas";
import { FORMATO_MIDIA } from "@/lib/rotulos";
import {
  DIAS_DA_SEMANA,
  diaCurto,
  diasDaSemana,
  inicioDaSemana,
  nomeDoMes,
  queryDeMidia,
  resumoDoRitmo,
  semanasDoMes,
  somarDias,
  somarMeses,
  trocarDia,
  type FiltrosMidia,
  type PautaMidia,
  type RitmoSemana,
} from "@/lib/midias";
import { CartaoPauta } from "./CartaoPauta";
import { mudarDiaAcao } from "./acoes";

/**
 * Calendário de mês e de semana. Arrastar a pauta para outro dia muda a
 * data e mantém o horário (lei de Doherty: a pauta muda na hora e volta se o
 * banco recusar). Cada semana mostra a meta do ritmo: "Carrossel 1 de 2".
 * No celular, a semana vira uma agenda em lista.
 */
export function Calendario({
  filtros,
  dia,
  hoje,
  pautas,
  ritmo,
  podeEditar,
}: {
  filtros: FiltrosMidia;
  dia: string;
  hoje: string;
  pautas: PautaMidia[];
  ritmo: RitmoSemana[];
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [, iniciar] = useTransition();
  const [movidas, setMovidas] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<string | null>(null);

  const porDia = useMemo(() => {
    const mapa = new Map<string, PautaMidia[]>();
    for (const p of pautas) {
      const d = movidas[p.id] ?? p.dia;
      if (!d) continue;
      mapa.set(d, [...(mapa.get(d) ?? []), p]);
    }
    for (const lista of mapa.values()) lista.sort((a, b) => (a.publicarEm ?? "").localeCompare(b.publicarEm ?? ""));
    return mapa;
  }, [pautas, movidas]);

  const ritmoPorSemana = useMemo(() => {
    const mapa = new Map<string, RitmoSemana[]>();
    for (const r of ritmo) {
      if (filtros.canal && r.canalId !== filtros.canal) continue;
      mapa.set(r.semana, [...(mapa.get(r.semana) ?? []), r]);
    }
    return mapa;
  }, [ritmo, filtros.canal]);

  function soltar(id: string, novoDia: string) {
    const pauta = pautas.find((p) => p.id === id);
    if (!pauta || (movidas[id] ?? pauta.dia) === novoDia) return;
    setErro(null);
    setMovidas((m) => ({ ...m, [id]: novoDia }));
    iniciar(async () => {
      const r = await mudarDiaAcao(id, trocarDia(isoParaDataHoraLocal(pauta.publicarEm), novoDia));
      setMovidas((m) => {
        const resto = { ...m };
        delete resto[id];
        return resto;
      });
      if (r.erro) setErro(r.erro);
      else router.refresh();
    });
  }

  const semana = filtros.escala === "semana";
  const anterior = semana ? somarDias(inicioDaSemana(dia), -7) : somarMeses(dia, -1);
  const proximo = semana ? somarDias(inicioDaSemana(dia), 7) : somarMeses(dia, 1);
  const link = (mudanca: Partial<FiltrosMidia>) => `/midias${queryDeMidia({ ...filtros, ...mudanca })}`;
  const linhas = semana ? [diasDaSemana(dia)] : semanasDoMes(dia);
  const titulo = semana
    ? `Semana de ${diaCurto(inicioDaSemana(dia))} a ${diaCurto(somarDias(inicioDaSemana(dia), 6))}`
    : nomeDoMes(dia);

  function celula(d: string, alta?: boolean) {
    const doMes = semana || d.slice(0, 7) === dia.slice(0, 7);
    const lista = porDia.get(d) ?? [];
    return (
      <div
        key={d}
        onDragOver={(e) => {
          if (!podeEditar) return;
          e.preventDefault();
          setAlvo(d);
        }}
        onDragLeave={() => setAlvo((a) => (a === d ? null : a))}
        onDrop={(e) => {
          if (!podeEditar) return;
          e.preventDefault();
          setAlvo(null);
          const id = e.dataTransfer.getData("text/plain") || arrastando;
          if (id) soltar(id, d);
        }}
        className={cn(
          "group flex min-w-0 flex-col gap-1 border-l border-t border-linha p-1.5",
          alta ? "min-h-[320px]" : "min-h-[112px]",
          !doMes && "bg-fundo opacity-60",
          alvo === d && "bg-tag-fundo",
        )}
      >
        <div className="flex items-center justify-between">
          <span
            className={cn(
              "inline-flex size-6 items-center justify-center rounded-full text-[12px] tabular-nums",
              d === hoje ? "bg-acento font-semibold text-texto-sobre-acento" : "text-texto-suave",
            )}
          >
            {Number(d.slice(8, 10))}
          </span>
          {podeEditar ? (
            <Link
              href={`/midias/nova?dia=${d}`}
              aria-label={`Nova pauta em ${diaCurto(d)}`}
              className="rounded px-1 text-[14px] leading-none text-texto-suave no-underline opacity-0 hover:text-texto focus-visible:opacity-100 group-hover:opacity-100"
            >
              +
            </Link>
          ) : null}
        </div>
        {lista.map((p) => (
          <CartaoPauta
            key={p.id}
            pauta={p}
            compacto
            arrastavel={podeEditar}
            arrastando={arrastando === p.id}
            aoComecar={() => setArrastando(p.id)}
            aoTerminar={() => setArrastando(null)}
          />
        ))}
      </div>
    );
  }

  return (
    <section aria-label="Calendário de mídias" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button href={link({ dia: anterior })} aria-label={semana ? "Semana anterior" : "Mês anterior"}>
            ‹
          </Button>
          <Button href={link({ dia: "" })} variante="fantasma">
            Hoje
          </Button>
          <Button href={link({ dia: proximo })} aria-label={semana ? "Próxima semana" : "Próximo mês"}>
            ›
          </Button>
          <h2 className="m-0 ml-1 text-[17px] font-semibold first-letter:uppercase">{titulo}</h2>
        </div>
        <div role="tablist" aria-label="Escala do calendário" className="hidden gap-0.5 rounded-full border border-linha p-[3px] md:inline-flex">
          {(["mes", "semana"] as const).map((e) => (
            <Link
              key={e}
              role="tab"
              aria-selected={filtros.escala === e}
              href={link({ escala: e })}
              className={cn(
                "inline-flex h-7 items-center rounded-full px-3 text-[12.5px] font-semibold no-underline",
                filtros.escala === e ? "bg-tag-fundo text-tag-texto" : "text-texto-suave",
              )}
            >
              {e === "mes" ? "Mês" : "Semana"}
            </Link>
          ))}
        </div>
      </div>

      {erro ? (
        <p role="alert" className="rounded-card border border-erro bg-erro-fundo px-3.5 py-2.5 text-[12.5px] text-erro">
          {erro}
        </p>
      ) : null}

      {/* Computador: grade de 7 colunas. */}
      <div className="hidden overflow-hidden rounded-card border-b border-r border-linha bg-superficie md:block">
        <div className="grid grid-cols-7">
          {DIAS_DA_SEMANA.map(([n, rotulo]) => (
            <div key={n} className="border-l border-t border-linha px-2 py-1.5 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
              {rotulo}
            </div>
          ))}
        </div>
        {linhas.map((dias) => (
          <div key={dias[0]}>
            <FaixaDoRitmo linhas={ritmoPorSemana.get(dias[0]) ?? []} />
            <div className="grid grid-cols-7">
              {dias.map((d) => celula(d, semana))}
            </div>
          </div>
        ))}
      </div>

      {/* Celular: agenda da semana em lista; arrastar no dedo não funciona bem. */}
      <div className="flex flex-col gap-3 md:hidden">
        {linhas.map((dias) => (
          <div key={dias[0]} className="flex flex-col gap-2">
            <FaixaDoRitmo linhas={ritmoPorSemana.get(dias[0]) ?? []} />
            {dias
              .filter((d) => (porDia.get(d) ?? []).length || d === hoje)
              .map((d) => (
                <div key={d} className="flex flex-col gap-1.5">
                  <h3 className={cn("m-0 text-[12.5px] font-semibold", d === hoje ? "text-acento" : "text-texto-suave")}>
                    {DIAS_DA_SEMANA[(new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7][1]} {diaCurto(d)}
                    {d === hoje ? " · hoje" : ""}
                  </h3>
                  {(porDia.get(d) ?? []).map((p) => (
                    <CartaoPauta key={p.id} pauta={p} />
                  ))}
                  {!(porDia.get(d) ?? []).length ? (
                    <p className="text-[12.5px] text-texto-suave">Nada planejado para hoje.</p>
                  ) : null}
                </div>
              ))}
          </div>
        ))}
      </div>

      {!pautas.length ? (
        <p className="text-center text-[12.5px] text-texto-suave">
          Nenhuma pauta neste período.{" "}
          {podeEditar ? "Use \"Planejar período\" para criar as pautas do ritmo, ou clique no + de um dia." : ""}
        </p>
      ) : null}
    </section>
  );
}

/** A meta da semana: verde quando fecha, atenção quando falta. */
function FaixaDoRitmo({ linhas }: { linhas: RitmoSemana[] }) {
  if (!linhas.length) return null;
  const variosCanais = new Set(linhas.map((l) => l.canalId)).size > 1;
  return (
    <div className="flex flex-wrap gap-1.5 border-l border-t border-linha bg-fundo px-2 py-1 max-md:rounded-card max-md:border">
      {linhas.map((l) => (
        <span
          key={`${l.canalId}-${l.formato}`}
          className={cn(
            "rounded-full px-2 text-[11px] font-semibold tabular-nums",
            l.falta === 0 ? "bg-sucesso-fundo text-sucesso" : "bg-atencao-fundo text-atencao",
          )}
          title={`${l.publicadas} publicada${l.publicadas === 1 ? "" : "s"}`}
        >
          {variosCanais ? `${l.canalNome} · ` : ""}
          {resumoDoRitmo(l, FORMATO_MIDIA[l.formato])}
        </span>
      ))}
    </div>
  );
}
