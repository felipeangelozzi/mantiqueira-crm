"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, SearchField, Switch } from "@/components/ui";
import { BarraDeFiltros } from "@/components/listas/BarraDeFiltros";
import { SeletorDeOrdem } from "@/components/listas/SeletorDeOrdem";
import { cn } from "@/lib/cn";
import {
  ORDENS_PROPOSTAS,
  contarFiltrosPropostas,
  opcoesDeOrdem,
  queryDePropostas,
  type FiltrosPropostas as Filtros,
} from "@/lib/filtros";

const ORDENS = opcoesDeOrdem(ORDENS_PROPOSTAS, [
  "criado",
  "validade",
  "unico",
  "mensal",
  "rap",
]);
import {
  FORMATOS_PROPOSTA,
  FORMATO_PROPOSTA,
  STATUS_PROPOSTA,
  STATUS_PROPOSTAS,
} from "@/lib/rotulos";

const ENTRADA =
  "h-controle w-full rounded-controle border border-linha bg-fundo px-3 text-[12.5px] text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

/**
 * Filtros da consulta de propostas. Tudo vai para a URL, como nas outras
 * consultas, para o link ser compartilhável e o botão voltar funcionar.
 */
export function FiltrosPropostas({
  filtros,
  autores,
  meuId,
}: {
  filtros: Filtros;
  autores: { id: string; nome: string }[];
  meuId: string | null;
}) {
  const router = useRouter();
  const [busca, setBusca] = useState(filtros.busca);

  function ir(novos: Partial<Filtros>) {
    router.push(`/propostas${queryDePropostas({ ...filtros, ...novos, pagina: 1 })}`);
  }

  function alternarStatus(valor: string) {
    ir({
      status: filtros.status.includes(valor)
        ? filtros.status.filter((v) => v !== valor)
        : [...filtros.status, valor],
    });
  }

  const quantos = contarFiltrosPropostas(filtros);
  const minhas = meuId ? filtros.criadoPor.includes(meuId) : false;

  return (
    <BarraDeFiltros
      rotulo="Filtros das propostas"
      quantos={quantos}
      nome="propostas"
      disposicao="bloco"
      className="rounded-card border border-linha bg-superficie px-4 py-3.5"
      aoLimpar={() => router.push("/propostas")}
      sempreVisivel={
        <>
          <SearchField
            rotulo="Buscar proposta"
            placeholder="Buscar por número, cliente ou negócio"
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
              `/propostas${queryDePropostas({
                ...filtros,
                ordem: ordem as Filtros["ordem"],
                decrescente,
                pagina: 1,
              })}`
            }
          />

          {meuId ? (
            <Button
              variante={minhas ? "primario" : "secundario"}
              tamanho="toque"
              className="md:h-controle"
              onClick={() => ir({ criadoPor: minhas ? [] : [meuId] })}
            >
              Minhas propostas
            </Button>
          ) : null}

          {quantos ? (
            <Link
              href="/propostas"
              className="hidden text-[12.5px] text-acento no-underline hover:underline md:inline"
            >
              Limpar filtros ({quantos})
            </Link>
          ) : null}
        </>
      }
    >
      {/* Status é o filtro mais usado: fica como botões, sem abrir seletor. */}
      <div className="flex flex-wrap items-center gap-1.5">
        {STATUS_PROPOSTAS.map((status) => {
          const marcado = filtros.status.includes(status);
          return (
            <button
              key={status}
              type="button"
              aria-pressed={marcado}
              onClick={() => alternarStatus(status)}
              className={cn(
                "inline-flex h-toque flex-none cursor-pointer items-center rounded-full border px-3 text-[12px] font-semibold md:h-8",
                marcado
                  ? "border-acento bg-acento-fundo text-acento"
                  : "border-linha bg-superficie text-texto-2 hover:bg-superficie-2",
              )}
            >
              {STATUS_PROPOSTA[status].rotulo}
            </button>
          );
        })}
      </div>

      <div className="grid gap-2 md:grid-cols-4">
        <label className="flex flex-col gap-1 text-[11.5px] text-texto-suave">
          Formato
          <select
            value={filtros.formato[0] ?? ""}
            onChange={(e) => ir({ formato: e.target.value ? [e.target.value] : [] })}
            className={ENTRADA}
          >
            <option value="">Todos</option>
            {FORMATOS_PROPOSTA.map((f) => (
              <option key={f} value={f}>
                {FORMATO_PROPOSTA[f]}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11.5px] text-texto-suave">
          Criada por
          <select
            value={filtros.criadoPor[0] ?? ""}
            onChange={(e) => ir({ criadoPor: e.target.value ? [e.target.value] : [] })}
            className={ENTRADA}
          >
            <option value="">Todos</option>
            {autores.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11.5px] text-texto-suave">
          Criada de
          <input
            type="date"
            value={filtros.criadoDe}
            onChange={(e) => ir({ criadoDe: e.target.value })}
            className={ENTRADA}
          />
        </label>

        <label className="flex flex-col gap-1 text-[11.5px] text-texto-suave">
          Criada até
          <input
            type="date"
            value={filtros.criadoAte}
            onChange={(e) => ir({ criadoAte: e.target.value })}
            className={ENTRADA}
          />
        </label>
      </div>

      {/*
        A lista é de propostas, não de rascunhos antigos: por padrão mostra
        só a versão mais nova de cada número (ADM-36).
      */}
      <Switch
        texto="Só a versão atual de cada proposta"
        ligado={filtros.soVersaoAtual}
        onChange={(ligado) => ir({ soVersaoAtual: ligado })}
      />
    </BarraDeFiltros>
  );
}
