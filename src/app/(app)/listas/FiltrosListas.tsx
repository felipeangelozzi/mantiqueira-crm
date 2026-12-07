"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SearchField, Segmented } from "@/components/ui";
import { BarraDeFiltros } from "@/components/listas/BarraDeFiltros";
import { SeletorDeOrdem } from "@/components/listas/SeletorDeOrdem";
import { cn } from "@/lib/cn";
import {
  ORDENS_LISTAS,
  contarFiltrosListas,
  opcoesDeOrdem,
  queryDeListas,
  type FiltrosListas,
} from "@/lib/filtros";

const ORDENS = opcoesDeOrdem(ORDENS_LISTAS, ["contatos", "atualizado"]);

export function FiltrosListas({ filtros }: { filtros: FiltrosListas }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [busca, setBusca] = useState(filtros.busca);

  function ir(novos: Partial<FiltrosListas>) {
    const proximos = { ...filtros, ...novos, pagina: 1 };
    iniciar(() => router.push(`/listas${queryDeListas(proximos)}`));
  }

  return (
    <BarraDeFiltros
      rotulo="Filtros das listas"
      quantos={contarFiltrosListas(filtros)}
      nome="listas"
      className={cn(pendente && "opacity-70")}
      aoLimpar={() => iniciar(() => router.push("/listas"))}
      sempreVisivel={
        <>
          <form
            className="min-w-[200px] flex-1 md:max-w-[320px]"
            action={() => ir({ busca })}
          >
            <SearchField
              rotulo="Buscar lista"
              name="busca"
              placeholder="Buscar por nome"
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
              `/listas${queryDeListas({
                ...filtros,
                ordem: ordem as FiltrosListas["ordem"],
                decrescente,
                pagina: 1,
              })}`
            }
          />
        </>
      }
    >
      <Segmented
        rotulo="Situação"
        valor={filtros.status}
        onChange={(status) => ir({ status: status as FiltrosListas["status"] })}
        opcoes={[
          { valor: "ativas", rotulo: "Ativas" },
          { valor: "inativas", rotulo: "Inativas" },
          { valor: "todas", rotulo: "Todas" },
        ]}
      />

      <Segmented
        rotulo="Tipo de lista"
        valor={filtros.tipo}
        onChange={(tipo) => ir({ tipo: tipo as FiltrosListas["tipo"] })}
        opcoes={[
          { valor: "todas", rotulo: "Todas" },
          { valor: "reais", rotulo: "Reais" },
          { valor: "teste", rotulo: "De teste" },
        ]}
      />

      <Segmented
        rotulo="Uso da lista"
        valor={filtros.uso}
        onChange={(uso) => ir({ uso: uso as FiltrosListas["uso"] })}
        opcoes={[
          { valor: "qualquer", rotulo: "Qualquer uso" },
          { valor: "em_uso", rotulo: "Em uso" },
          { valor: "sem_uso", rotulo: "Sem uso" },
        ]}
      />
    </BarraDeFiltros>
  );
}
