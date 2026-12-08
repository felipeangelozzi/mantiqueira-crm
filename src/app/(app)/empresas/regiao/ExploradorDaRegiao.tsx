"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Card, KpiCard } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { Tema } from "@/lib/tema";
import {
  COR_DO_GRUPO,
  FILTRO_PADRAO,
  filtrarPontos,
  resumirPorCidade,
  type FiltroDaRegiao,
  type Grupo,
  type PontoDaRegiao,
} from "@/lib/regiao";
import { MapaDaRegiao } from "./MapaDaRegiao";

const GRUPOS: Grupo[] = ["A", "B", "C"];

export function ExploradorDaRegiao({
  pontos,
  semCoordenada,
  tema,
}: {
  pontos: PontoDaRegiao[];
  semCoordenada: number;
  tema: Tema;
}) {
  const [filtro, setFiltro] = useState<FiltroDaRegiao>(FILTRO_PADRAO);
  const [foco, setFoco] = useState<{ lat: number; lng: number; chave: string } | null>(null);

  const etapas = useMemo(() => {
    const vistas = new Set<string>();
    for (const p of pontos) if (p.etapa) vistas.add(p.etapa);
    return [...vistas];
  }, [pontos]);

  const visiveis = useMemo(() => filtrarPontos(pontos, filtro), [pontos, filtro]);
  const cidades = useMemo(() => resumirPorCidade(visiveis), [visiveis]);
  const noFunil = visiveis.filter((p) => p.etapa !== null).length;
  const grupoA = visiveis.filter((p) => p.grupo === "A").length;

  function alternarGrupo(g: Grupo) {
    setFiltro((f) => {
      const tem = f.grupos.includes(g);
      const grupos = tem ? f.grupos.filter((x) => x !== g) : [...f.grupos, g];
      return { ...f, grupos: grupos.length ? grupos : [g] };
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard rotulo="Clínicas no mapa" valor={visiveis.length.toLocaleString("pt-BR")} />
        <KpiCard rotulo="Grupo A" valor={grupoA.toLocaleString("pt-BR")} />
        <KpiCard rotulo="No funil" valor={noFunil.toLocaleString("pt-BR")} />
        <KpiCard rotulo="Cidades" valor={cidades.length.toLocaleString("pt-BR")} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-texto-suave">Grupo</span>
        {GRUPOS.map((g) => {
          const ativo = filtro.grupos.includes(g);
          return (
            <button
              key={g}
              type="button"
              aria-pressed={ativo}
              onClick={() => alternarGrupo(g)}
              className={cn(
                "inline-flex h-8 items-center gap-2 rounded-full border px-3 text-sm",
                ativo ? "border-acento text-texto" : "border-linha text-texto-suave",
              )}
            >
              <span className="size-2.5 rounded-full" style={{ background: COR_DO_GRUPO[g] }} />
              {g}
            </button>
          );
        })}
        <label className="ml-2 flex items-center gap-2 text-sm text-texto-suave">
          Etapa
          <select
            value={filtro.etapa}
            onChange={(e) => setFiltro((f) => ({ ...f, etapa: e.target.value }))}
            className="h-8 rounded-lg border border-linha bg-superficie px-2 text-sm text-texto"
          >
            <option value="todas">Todas</option>
            <option value="fora">Fora do funil</option>
            {etapas.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        </label>
        {semCoordenada > 0 ? (
          <span className="ml-auto text-xs text-texto-suave">
            {semCoordenada.toLocaleString("pt-BR")} empresa{semCoordenada === 1 ? "" : "s"} sem localização fora do mapa
          </span>
        ) : null}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="h-[62vh] min-h-[380px] overflow-hidden rounded-card border border-linha">
          <MapaDaRegiao pontos={visiveis} tema={tema} foco={foco} />
        </div>

        <Card titulo="Por cidade" subtitulo="Da que tem mais clínicas A para a que tem menos" semPadding>
          <div className="max-h-[56vh] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-superficie text-left text-xs uppercase tracking-[0.06em] text-texto-suave">
                <tr>
                  <th className="px-4 py-2 font-semibold">Cidade</th>
                  <th className="px-2 py-2 text-right font-semibold">Total</th>
                  <th className="px-2 py-2 text-right font-semibold">A</th>
                  <th className="px-4 py-2 text-right font-semibold">Funil</th>
                </tr>
              </thead>
              <tbody>
                {cidades.map((c) => (
                  <tr
                    key={c.chave}
                    className={cn(
                      "cursor-pointer border-t border-linha hover:bg-superficie-2",
                      foco?.chave === c.chave && "bg-superficie-2",
                    )}
                    onClick={() => setFoco({ lat: c.latitude, lng: c.longitude, chave: c.chave })}
                  >
                    <td className="px-4 py-2">
                      {c.cidade}
                      {c.uf ? <span className="text-texto-suave"> · {c.uf}</span> : null}
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums">{c.total}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{c.a}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{c.noFunil}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      <p className="text-xs text-texto-suave">
        Clique numa cidade para centralizar o mapa. Clique num ponto para abrir a clínica.{" "}
        <Link href="/empresas" className="underline">
          Ver todas as empresas
        </Link>
      </p>
    </div>
  );
}
