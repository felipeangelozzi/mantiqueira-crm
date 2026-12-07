"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SearchField, Segmented } from "@/components/ui";
import { BarraDeFiltros } from "@/components/listas/BarraDeFiltros";
import { SeletorDeOrdem } from "@/components/listas/SeletorDeOrdem";
import { cn } from "@/lib/cn";
import {
  ORDENS_CONTAS_ENVIO,
  contarFiltrosContasEnvio,
  opcoesDeOrdem,
  queryDeContasEnvio,
  type FiltrosContasEnvio as Filtros,
} from "@/lib/filtros";

const ORDENS = opcoesDeOrdem(ORDENS_CONTAS_ENVIO, ["enviados"]);

/**
 * Filtros da página Contas de envio. A regra da seção 8 da Bíblia vale aqui
 * como em qualquer consulta: busca, filtro, ordem, página e Excel.
 */
export function FiltrosContas({
  filtros,
  contagens,
}: {
  filtros: Filtros;
  contagens: {
    todas: number;
    conectada: number;
    desconectada: number;
    desativada: number;
    pausada: number;
  };
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [busca, setBusca] = useState(filtros.busca);

  function ir(novos: Partial<Filtros>) {
    const proximos = { ...filtros, ...novos, pagina: 1 };
    iniciar(() =>
      router.push(`/configuracoes/contas-envio${queryDeContasEnvio(proximos)}`),
    );
  }

  return (
    <BarraDeFiltros
      rotulo="Filtros das contas de envio"
      quantos={contarFiltrosContasEnvio(filtros)}
      nome="contas"
      className={cn(pendente && "opacity-70")}
      aoLimpar={() => iniciar(() => router.push("/configuracoes/contas-envio"))}
      sempreVisivel={
        <>
          <form
            className="min-w-[200px] flex-1 md:max-w-[320px]"
            action={() => ir({ busca })}
          >
            <SearchField
              rotulo="Buscar conta"
              name="busca"
              placeholder="Buscar por e-mail ou pessoa"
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
              `/configuracoes/contas-envio${queryDeContasEnvio({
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
        rotulo="Estado da conta"
        valor={filtros.estado}
        onChange={(v) => ir({ estado: v as Filtros["estado"] })}
        opcoes={[
          { valor: "todas", rotulo: "Todas", contagem: contagens.todas },
          {
            valor: "conectada",
            rotulo: "Conectadas",
            contagem: contagens.conectada,
          },
          {
            valor: "desconectada",
            rotulo: "Desconectadas",
            contagem: contagens.desconectada,
          },
          { valor: "pausada", rotulo: "Pausadas", contagem: contagens.pausada },
          {
            valor: "desativada",
            rotulo: "Desativadas",
            contagem: contagens.desativada,
          },
        ]}
      />
    </BarraDeFiltros>
  );
}
