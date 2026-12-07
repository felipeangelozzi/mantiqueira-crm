"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SearchField, Segmented } from "@/components/ui";
import { BarraDeFiltros } from "@/components/listas/BarraDeFiltros";
import { SeletorDeOrdem } from "@/components/listas/SeletorDeOrdem";
import { cn } from "@/lib/cn";
import {
  ORDENS_INSCRICOES,
  contarFiltrosInscricoes,
  opcoesDeOrdem,
  queryDeInscricoes,
  type FiltrosInscricoes,
} from "@/lib/filtros";
import { STATUS_INSCRICAO, type StatusSelo } from "@/lib/rotulos";

const STATUS = ["ativa", "pausada", "respondeu", "concluida"] as const;

const ORDENS = opcoesDeOrdem(ORDENS_INSCRICOES);

export function FiltrosDasInscricoes({
  sequenciaId,
  filtros,
  etapas,
  contagens,
}: {
  sequenciaId: string;
  filtros: FiltrosInscricoes;
  etapas: number;
  contagens: Record<string, number>;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [busca, setBusca] = useState(filtros.busca);

  const base = `/sequencias/${sequenciaId}`;

  function ir(novos: Partial<FiltrosInscricoes>) {
    const proximos = { ...filtros, ...novos, pagina: 1 };
    iniciar(() => router.push(`${base}${queryDeInscricoes(proximos)}`));
  }

  const statusAtual = filtros.status.length === 1 ? filtros.status[0] : "todas";
  const etapaAtual = filtros.etapa.length === 1 ? filtros.etapa[0] : "todas";

  return (
    <BarraDeFiltros
      rotulo="Filtros das inscrições"
      quantos={contarFiltrosInscricoes(filtros)}
      nome="inscrições"
      className={cn(pendente && "opacity-70")}
      aoLimpar={() => iniciar(() => router.push(base))}
      sempreVisivel={
        <>
          <form
            className="min-w-[200px] flex-1 md:max-w-[280px]"
            action={() => ir({ busca })}
          >
            <SearchField
              rotulo="Buscar inscrição"
              name="busca"
              placeholder="Buscar por contato ou empresa"
              defaultValue={filtros.busca}
              onChange={(e) => setBusca(e.target.value)}
              className="h-toque md:h-controle"
            />
          </form>

          <SeletorDeOrdem
            opcoes={ORDENS}
            ordemAtual={filtros.ordem}
            decrescente={filtros.decrescente}
            href={(ordem, decrescente) =>
              `${base}${queryDeInscricoes({
                ...filtros,
                ordem: ordem as FiltrosInscricoes["ordem"],
                decrescente,
                pagina: 1,
              })}`
            }
          />
        </>
      }
    >
      <Segmented
        rotulo="Status da inscrição"
        valor={statusAtual}
        onChange={(valor) => ir({ status: valor === "todas" ? [] : [valor] })}
        opcoes={[
          { valor: "todas", rotulo: "Todas", contagem: contagens.todas ?? 0 },
          ...STATUS.map((s) => ({
            valor: s,
            rotulo: STATUS_INSCRICAO[s as StatusSelo].rotulo,
            contagem: contagens[s] ?? 0,
          })),
        ]}
      />

      {etapas > 0 ? (
        <label className="flex items-center gap-2 text-[12px] text-texto-suave">
          Etapa
          <select
            value={etapaAtual}
            onChange={(e) =>
              ir({ etapa: e.target.value === "todas" ? [] : [e.target.value] })
            }
            className="h-controle rounded-controle border border-linha bg-superficie px-2.5 text-[13px] text-texto"
          >
            <option value="todas">Todas</option>
            {Array.from({ length: etapas }, (_, i) => (
              <option key={i + 1} value={String(i + 1)}>
                Etapa {i + 1}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </BarraDeFiltros>
  );
}
