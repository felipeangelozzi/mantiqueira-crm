"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SearchField, Segmented } from "@/components/ui";
import { BarraDeFiltros } from "@/components/listas/BarraDeFiltros";
import { SeletorDeOrdem } from "@/components/listas/SeletorDeOrdem";
import { cn } from "@/lib/cn";
import { TONS_RECADO, TOM_RECADO } from "@/lib/rotulos";
import {
  ORDENS_RECADOS,
  contarFiltrosRecados,
  opcoesDeOrdem,
  queryDeRecados,
  type FiltrosRecados as Filtros,
} from "@/lib/filtros";

const ORDENS = opcoesDeOrdem(ORDENS_RECADOS, ["inicio", "fim"]);

/** Filtros da lista de recados. A regra da seção 8 da Bíblia vale aqui. */
export function FiltrosRecados({ filtros }: { filtros: Filtros }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [busca, setBusca] = useState(filtros.busca);

  function ir(novos: Partial<Filtros>) {
    const proximos = { ...filtros, ...novos, pagina: 1 };
    iniciar(() => router.push(`/configuracoes/recados${queryDeRecados(proximos)}`));
  }

  return (
    <BarraDeFiltros
      rotulo="Filtros dos recados"
      quantos={contarFiltrosRecados(filtros)}
      nome="recados"
      className={cn(pendente && "opacity-70")}
      aoLimpar={() => iniciar(() => router.push("/configuracoes/recados"))}
      sempreVisivel={
        <>
          <form
            className="min-w-[200px] flex-1 md:max-w-[320px]"
            action={() => ir({ busca })}
          >
            <SearchField
              rotulo="Buscar recado"
              name="busca"
              placeholder="Buscar no título ou no texto"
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
              `/configuracoes/recados${queryDeRecados({
                ...filtros,
                ordem: ordem as Filtros["ordem"],
                decrescente,
                pagina: 1,
              })}`
            }
          />
        </>
      }
    >
      <Segmented
        rotulo="Situação do recado"
        valor={filtros.situacao}
        onChange={(v) => ir({ situacao: v as Filtros["situacao"] })}
        opcoes={[
          { valor: "vigentes", rotulo: "No ar" },
          { valor: "agendados", rotulo: "Agendados" },
          { valor: "encerrados", rotulo: "Encerrados" },
          { valor: "todos", rotulo: "Todos" },
        ]}
      />

      <label className="flex items-center gap-2 text-[12.5px] text-texto-suave">
        Tom
        <select
          value={filtros.tom}
          onChange={(e) => ir({ tom: e.target.value })}
          className="h-controle rounded-controle border border-linha bg-fundo px-2.5 text-[13px] text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
        >
          <option value="">Todos</option>
          {TONS_RECADO.map((t) => (
            <option key={t} value={t}>
              {TOM_RECADO[t].rotulo}
            </option>
          ))}
        </select>
      </label>
    </BarraDeFiltros>
  );
}
