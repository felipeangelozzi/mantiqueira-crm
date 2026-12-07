"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Icone,
  ItemDeEscolha,
  Popover,
  SearchField,
  Segmented,
} from "@/components/ui";
import { BarraDeFiltros } from "@/components/listas/BarraDeFiltros";
import { SeletorDeOrdem } from "@/components/listas/SeletorDeOrdem";
import { cn } from "@/lib/cn";
import {
  ORDENS_PREVIA,
  contarFiltrosPrevia,
  opcoesDeOrdem,
  queryDePrevia,
  type FiltrosPrevia,
} from "@/lib/filtros";

const ORDENS = opcoesDeOrdem(ORDENS_PREVIA, ["score"]);
import { QUALIDADE_EMAIL, SEGMENTO_EMPRESA, rotuloDe } from "@/lib/rotulos";

const SEGMENTOS = Object.keys(SEGMENTO_EMPRESA);
const QUALIDADES = Object.keys(QUALIDADE_EMAIL);

function Seletor({
  rotulo,
  opcoes,
  valores,
  aoTrocar,
  formatar,
}: {
  rotulo: string;
  opcoes: string[];
  valores: string[];
  aoTrocar: (valores: string[]) => void;
  formatar: (valor: string) => string;
}) {
  return (
    <Popover
      titulo={rotulo}
      largura={210}
      gatilho={(p) => (
        <button
          {...p}
          type="button"
          className={cn(
            "inline-flex h-toque cursor-pointer items-center gap-2 rounded-controle border px-3 text-[12.5px] font-semibold focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 md:h-controle",
            valores.length
              ? "border-acento bg-tag-fundo text-tag-texto"
              : "border-linha bg-superficie text-texto-2",
          )}
        >
          {rotulo}
          {valores.length ? <span className="tabular-nums">{valores.length}</span> : null}
          <Icone nome="seta" tamanho={13} />
        </button>
      )}
    >
      {opcoes.map((opcao) => {
        const marcado = valores.includes(opcao);
        return (
          <ItemDeEscolha
            key={opcao}
            marcado={marcado}
            aoAlternar={() =>
              aoTrocar(
                marcado ? valores.filter((v) => v !== opcao) : [...valores, opcao],
              )
            }
          >
            {formatar(opcao)}
          </ItemDeEscolha>
        );
      })}
    </Popover>
  );
}

export function FiltrosDaPrevia({
  listaId,
  filtros,
}: {
  listaId: string;
  filtros: FiltrosPrevia;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [busca, setBusca] = useState(filtros.busca);

  function ir(novos: Partial<FiltrosPrevia>) {
    const proximos = { ...filtros, ...novos, pagina: 1 };
    iniciar(() => router.push(`/listas/${listaId}${queryDePrevia(proximos)}`));
  }

  return (
    <BarraDeFiltros
      rotulo="Filtros da prévia"
      quantos={contarFiltrosPrevia(filtros)}
      nome="contatos"
      className={cn(pendente && "opacity-70")}
      aoLimpar={() => iniciar(() => router.push(`/listas/${listaId}`))}
      sempreVisivel={
        <>
          <form
            className="min-w-[180px] flex-1 md:max-w-[260px]"
            action={() => ir({ busca })}
          >
            <SearchField
              rotulo="Buscar na prévia"
              name="busca"
              placeholder="Buscar contato"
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
              `/listas/${listaId}${queryDePrevia({
                ...filtros,
                ordem: ordem as FiltrosPrevia["ordem"],
                decrescente,
                pagina: 1,
              })}`
            }
          />
        </>
      }
    >
      <Segmented
        rotulo="Origem do contato"
        valor={filtros.origem}
        onChange={(origem) => ir({ origem: origem as FiltrosPrevia["origem"] })}
        opcoes={[
          { valor: "todos", rotulo: "Todos" },
          { valor: "filtro", rotulo: "Pelo filtro" },
          { valor: "manual", rotulo: "À mão" },
        ]}
      />

      <Seletor
        rotulo="Segmento"
        opcoes={SEGMENTOS}
        valores={filtros.segmento}
        aoTrocar={(segmento) => ir({ segmento })}
        formatar={(v) => rotuloDe(SEGMENTO_EMPRESA, v)}
      />
      <Seletor
        rotulo="Qualidade"
        opcoes={QUALIDADES}
        valores={filtros.qualidade}
        aoTrocar={(qualidade) => ir({ qualidade })}
        formatar={(v) => rotuloDe(QUALIDADE_EMAIL, v)}
      />
    </BarraDeFiltros>
  );
}
