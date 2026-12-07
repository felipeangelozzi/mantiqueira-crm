"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Icone,
  ItemDeEscolha,
  ItemSimples,
  Popover,
  SearchField,
  Segmented,
} from "@/components/ui";
import { BarraDeFiltros } from "@/components/listas/BarraDeFiltros";
import { SeletorDeOrdem } from "@/components/listas/SeletorDeOrdem";
import { cn } from "@/lib/cn";
import {
  ORDENS_SEQUENCIAS,
  contarFiltrosSequencias,
  opcoesDeOrdem,
  queryDeSequencias,
  type FiltrosSequencias,
} from "@/lib/filtros";

const ORDENS = opcoesDeOrdem(ORDENS_SEQUENCIAS, ["ativos"]);
import type { ListaNoSeletor } from "@/lib/consultas/listas";

export function FiltrosSequencias({
  filtros,
  listas,
}: {
  filtros: FiltrosSequencias;
  listas: ListaNoSeletor[];
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [busca, setBusca] = useState(filtros.busca);

  function ir(novos: Partial<FiltrosSequencias>) {
    const proximos = { ...filtros, ...novos, pagina: 1 };
    iniciar(() => router.push(`/sequencias${queryDeSequencias(proximos)}`));
  }

  // O Segmented é de escolha única: "Todas" limpa o filtro de status.
  const statusAtual = filtros.status.length === 1 ? filtros.status[0] : "todas";

  return (
    <BarraDeFiltros
      rotulo="Filtros das sequências"
      quantos={contarFiltrosSequencias(filtros)}
      nome="sequências"
      className={cn(pendente && "opacity-70")}
      aoLimpar={() => iniciar(() => router.push("/sequencias"))}
      sempreVisivel={
        <>
          <form
            className="min-w-[200px] flex-1 md:max-w-[300px]"
            action={() => ir({ busca })}
          >
            <SearchField
              rotulo="Buscar sequência"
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
              `/sequencias${queryDeSequencias({
                ...filtros,
                ordem: ordem as FiltrosSequencias["ordem"],
                decrescente,
                pagina: 1,
              })}`
            }
          />
        </>
      }
    >
      <Segmented
        rotulo="Status da sequência"
        valor={statusAtual}
        onChange={(valor) => ir({ status: valor === "todas" ? [] : [valor] })}
        opcoes={[
          { valor: "todas", rotulo: "Todas" },
          { valor: "ativa", rotulo: "Ativas" },
          { valor: "pausada", rotulo: "Pausadas" },
          { valor: "rascunho", rotulo: "Rascunhos" },
        ]}
      />

      <Popover
        titulo="Lista"
        largura={240}
        gatilho={(p) => (
          <button
            {...p}
            type="button"
            className={cn(
              "inline-flex h-toque cursor-pointer items-center gap-2 rounded-controle border px-3 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 md:h-controle",
              filtros.lista.length
                ? "border-acento bg-tag-fundo text-tag-texto"
                : "border-linha bg-superficie text-texto-2",
            )}
          >
            Lista
            {filtros.lista.length ? (
              <span className="tabular-nums">{filtros.lista.length}</span>
            ) : null}
            <Icone nome="seta" tamanho={14} />
          </button>
        )}
      >
        {(fechar) => (
          <>
            <ItemSimples
              onClick={() => {
                fechar();
                ir({ lista: [] });
              }}
            >
              Todas as listas
            </ItemSimples>

            {listas.length === 0 ? (
              <span className="px-3 py-2 text-[12.5px] text-texto-suave">
                Nenhuma lista criada ainda
              </span>
            ) : null}

            {listas.map((l) => {
              const marcado = filtros.lista.includes(l.id);
              return (
                <ItemDeEscolha
                  key={l.id}
                  marcado={marcado}
                  aoAlternar={() =>
                    ir({
                      lista: marcado
                        ? filtros.lista.filter((v) => v !== l.id)
                        : [...filtros.lista, l.id],
                    })
                  }
                >
                  <span className="truncate">{l.nome}</span>
                </ItemDeEscolha>
              );
            })}
          </>
        )}
      </Popover>
    </BarraDeFiltros>
  );
}
