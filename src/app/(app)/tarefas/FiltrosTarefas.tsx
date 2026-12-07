"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, SearchField, Tag } from "@/components/ui";
import { BarraDeFiltros } from "@/components/listas/BarraDeFiltros";
import { SeletorDeOrdem } from "@/components/listas/SeletorDeOrdem";
import {
  ORDENS_TAREFAS,
  SITUACOES_TAREFA,
  contarFiltrosTarefas,
  opcoesDeOrdem,
  queryDeTarefas,
  type FiltrosTarefas as Filtros,
} from "@/lib/filtros";
import { SITUACAO_TAREFA } from "@/lib/rotulos";
import type { TipoDeTarefa } from "@/lib/tiposTarefa";
import type { Funil } from "@/lib/consultas/negocios";

/** As mesmas chaves do cabeçalho da tabela. */
const ORDENS = opcoesDeOrdem(ORDENS_TAREFAS);

const ENTRADA =
  "h-controle w-full rounded-controle border border-linha bg-fundo px-3 text-[12.5px] text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

/**
 * Filtros da consulta de tarefas. Tudo vai para a URL, como nas outras
 * consultas, para o link ser compartilhável e o botão voltar funcionar.
 */
export function FiltrosTarefas({
  filtros,
  funis,
  responsaveis,
  tipos,
  meuId,
}: {
  filtros: Filtros;
  funis: Funil[];
  responsaveis: { id: string; nome: string }[];
  /**
   * Todos os tipos cadastrados, ativos e inativos. O filtro mostra os dois:
   * é por aqui que se acha a tarefa antiga de um tipo que saiu de circulação.
   */
  tipos: TipoDeTarefa[];
  meuId: string | null;
}) {
  const router = useRouter();
  const [busca, setBusca] = useState(filtros.busca);

  function ir(novos: Partial<Filtros>) {
    router.push(`/tarefas${queryDeTarefas({ ...filtros, ...novos, pagina: 1 })}`);
  }

  function alternar(campo: "tipo" | "situacao" | "responsavel", valor: string) {
    const atuais = filtros[campo];
    ir({
      [campo]: atuais.includes(valor)
        ? atuais.filter((v) => v !== valor)
        : [...atuais, valor],
    } as Partial<Filtros>);
  }

  const quantos = contarFiltrosTarefas(filtros);
  const minhas = meuId ? filtros.responsavel.includes(meuId) : false;

  return (
    <BarraDeFiltros
      rotulo="Filtros das tarefas"
      quantos={quantos}
      nome="tarefas"
      disposicao="bloco"
      className="rounded-card border border-linha bg-superficie px-4 py-3.5"
      aoLimpar={() => router.push("/tarefas")}
      sempreVisivel={
        <>
          <SearchField
            rotulo="Buscar tarefa"
            placeholder="Buscar por tarefa, negócio ou empresa"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") ir({ busca });
            }}
            className="min-w-[200px] flex-1"
          />

          <SeletorDeOrdem
            opcoes={ORDENS}
            ordemAtual={filtros.ordem}
            decrescente={filtros.decrescente}
            href={(ordem, decrescente) =>
              `/tarefas${queryDeTarefas({
                ...filtros,
                ordem: ordem as Filtros["ordem"],
                decrescente,
                pagina: 1,
              })}`
            }
          />

          {/* "Minhas tarefas" é o atalho que o time usa todo dia. */}
          {meuId ? (
            <Button
              variante={minhas ? "primario" : "secundario"}
              tamanho="toque"
              className="md:h-controle"
              onClick={() => ir({ responsavel: minhas ? [] : [meuId] })}
            >
              Minhas tarefas
            </Button>
          ) : null}

          {quantos ? (
            <Link
              href="/tarefas"
              className="hidden text-[12.5px] text-acento no-underline hover:underline md:inline"
            >
              Limpar filtros ({quantos})
            </Link>
          ) : null}
        </>
      }
    >
      <div className="grid gap-2 md:grid-cols-4">
        <label className="flex flex-col gap-1 text-[11.5px] text-texto-suave">
          Funil
          <select
            value={filtros.funil}
            onChange={(e) => ir({ funil: e.target.value })}
            className={ENTRADA}
          >
            <option value="">Todos os funis</option>
            {funis.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11.5px] text-texto-suave">
          Responsável
          <select
            value={filtros.responsavel[0] ?? ""}
            onChange={(e) =>
              ir({ responsavel: e.target.value ? [e.target.value] : [] })
            }
            className={ENTRADA}
          >
            <option value="">Todos</option>
            {responsaveis.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11.5px] text-texto-suave">
          Vence de
          <input
            type="date"
            value={filtros.venceDe}
            onChange={(e) => ir({ venceDe: e.target.value })}
            className={ENTRADA}
          />
        </label>

        <label className="flex flex-col gap-1 text-[11.5px] text-texto-suave">
          Vence até
          <input
            type="date"
            value={filtros.venceAte}
            onChange={(e) => ir({ venceAte: e.target.value })}
            className={ENTRADA}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11.5px] text-texto-suave">Tipo</span>
          {tipos.map((t) => (
            <button
              key={t.chave}
              type="button"
              aria-pressed={filtros.tipo.includes(t.chave)}
              onClick={() => alternar("tipo", t.chave)}
              className="cursor-pointer border-0 bg-transparent p-0"
            >
              <Tag variante={filtros.tipo.includes(t.chave) ? "padrao" : "contorno"}>
                {t.nome}
                {t.ativo ? "" : " (inativo)"}
              </Tag>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11.5px] text-texto-suave">Situação</span>
          {SITUACOES_TAREFA.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={filtros.situacao.includes(s)}
              onClick={() => alternar("situacao", s)}
              className="cursor-pointer border-0 bg-transparent p-0"
            >
              <Tag variante={filtros.situacao.includes(s) ? "padrao" : "contorno"}>
                {SITUACAO_TAREFA[s].rotulo}
              </Tag>
            </button>
          ))}
        </div>
      </div>
    </BarraDeFiltros>
  );
}
