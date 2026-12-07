"use client";

import { useState } from "react";
import Link from "next/link";
import { EmptyState, StatusBadge, ToqueMeter } from "@/components/ui";
import { Paginacao } from "@/components/listas/Paginacao";
import { ColunaOrdenavel } from "@/components/listas/Ordem";
import { formatarDataCurta } from "@/lib/datas";
import { queryDeInscricoes, type FiltrosInscricoes } from "@/lib/filtros";
import { STATUS_INSCRICAO, rotuloDe, type StatusSelo } from "@/lib/rotulos";
import type { InscricaoDaConsulta } from "@/lib/consultas/sequencias";
import { AcoesInscricao, PausarSelecionados } from "./AcoesInscricao";

const COLUNAS = "grid-cols-[32px_1.7fr_110px_120px_130px_110px_1.3fr_230px] gap-3";

function tomDoStatus(status: string) {
  return status in STATUS_INSCRICAO
    ? STATUS_INSCRICAO[status as StatusSelo].tom
    : "neutro";
}

/** "Hoje · na fila" quando o próximo envio é hoje, como no artboard. */
function proximoEnvio(valor: string | null, status: string) {
  if (!valor) return "—";
  if (status !== "ativa") return "—";

  const dia = new Date(valor);
  const hoje = new Date();
  const mesmoDia =
    dia.getFullYear() === hoje.getFullYear() &&
    dia.getMonth() === hoje.getMonth() &&
    dia.getDate() === hoje.getDate();

  return mesmoDia ? "Hoje · na fila" : formatarDataCurta(valor);
}

export interface TabelaInscricoesProps {
  sequenciaId: string;
  linhas: InscricaoDaConsulta[];
  total: number;
  pagina: number;
  porPagina: number;
  etapas: number;
  filtros: FiltrosInscricoes;
  comFiltro: boolean;
}

export function TabelaInscricoes({
  sequenciaId,
  linhas,
  total,
  pagina,
  porPagina,
  etapas,
  filtros,
  comFiltro,
}: TabelaInscricoesProps) {
  const [selecionadas, setSelecionadas] = useState<string[]>([]);

  const base = `/sequencias/${sequenciaId}`;
  const href = (p: number) => `${base}${queryDeInscricoes({ ...filtros, pagina: p })}`;
  const hrefOrdem = (ordem: string, decrescente: boolean) =>
    `${base}${queryDeInscricoes({
      ...filtros,
      ordem: ordem as FiltrosInscricoes["ordem"],
      decrescente,
      pagina: 1,
    })}`;

  const comum = {
    ordemAtual: filtros.ordem,
    decrescente: filtros.decrescente,
    href: hrefOrdem,
  };

  const podemPausar = linhas.filter((l) => l.status === "ativa").map((l) => l.id);
  const todasMarcadas =
    podemPausar.length > 0 && podemPausar.every((id) => selecionadas.includes(id));

  if (total === 0) {
    return (
      <div className="overflow-hidden rounded-card border border-linha bg-superficie">
        {comFiltro ? (
          <EmptyState
            icone="busca"
            titulo="Nenhuma inscrição com esses filtros"
            texto="Tire algum filtro para ver as outras."
          />
        ) : (
          <EmptyState
            icone="relogio"
            titulo="Ninguém inscrito ainda"
            texto="Ative a sequência para uma lista."
          />
        )}
      </div>
    );
  }

  function alternar(id: string) {
    setSelecionadas((atuais) =>
      atuais.includes(id) ? atuais.filter((v) => v !== id) : [...atuais, id],
    );
  }

  return (
    <div className="overflow-hidden rounded-card border border-linha bg-superficie">
      <PausarSelecionados
        sequenciaId={sequenciaId}
        ids={selecionadas}
        aoLimpar={() => setSelecionadas([])}
      />

      <div className="hidden overflow-x-auto md:block">
        <div className="min-w-[1180px]">
          <div
            className={`grid ${COLUNAS} border-b border-linha px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}
          >
            <div>
              <input
                type="checkbox"
                aria-label="Selecionar todas as ativas desta página"
                checked={todasMarcadas}
                onChange={() =>
                  setSelecionadas(todasMarcadas ? [] : podemPausar)
                }
              />
            </div>
            <div>
              <ColunaOrdenavel chave="contato" {...comum}>
                Contato
              </ColunaOrdenavel>
            </div>
            <div>
              <ColunaOrdenavel chave="etapa" {...comum}>
                Etapa
              </ColunaOrdenavel>
            </div>
            <div>
              <ColunaOrdenavel chave="status" {...comum}>
                Status
              </ColunaOrdenavel>
            </div>
            <div>
              <ColunaOrdenavel chave="proximo" {...comum}>
                Próximo envio
              </ColunaOrdenavel>
            </div>
            <div>Último envio</div>
            <div>Motivo de encerramento</div>
            <div className="sr-only">Ações</div>
          </div>

          {linhas.map((i) => (
            <div
              key={i.id}
              className={`grid ${COLUNAS} min-h-16 items-center border-b border-linha px-5 py-2.5 text-texto`}
            >
              <div>
                <input
                  type="checkbox"
                  aria-label={`Selecionar ${i.nome}`}
                  disabled={i.status !== "ativa"}
                  checked={selecionadas.includes(i.id)}
                  onChange={() => alternar(i.id)}
                />
              </div>
              <div className="min-w-0">
                <Link
                  href={`/empresas?busca=${encodeURIComponent(i.empresa ?? i.nome)}`}
                  className="truncate font-semibold text-texto no-underline hover:underline"
                >
                  {i.nome}
                </Link>
                <div className="truncate text-xs text-texto-suave">
                  {[i.empresa, i.cidade].filter(Boolean).join(" · ") || "Sem empresa"}
                </div>
              </div>
              <div>
                <ToqueMeter atual={i.passo_atual} total={etapas} />
              </div>
              <div>
                <StatusBadge tom={tomDoStatus(i.status)}>
                  {rotuloDe(STATUS_INSCRICAO, i.status, "—")}
                </StatusBadge>
              </div>
              <div className="text-[12.5px] text-texto-2">
                {proximoEnvio(i.proximo_envio_em, i.status)}
              </div>
              <div className="text-[12.5px] text-texto-2">
                {i.ultimo_envio_em ? formatarDataCurta(i.ultimo_envio_em) : "—"}
              </div>
              <div className="truncate text-[12.5px] text-texto-suave">
                {i.motivo_encerramento ?? "—"}
              </div>
              <div>
                <AcoesInscricao
                  sequenciaId={sequenciaId}
                  inscricaoId={i.id}
                  status={i.status}
                  nome={i.nome}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <ul className="divide-y divide-linha md:hidden">
        {linhas.map((i) => (
          <li key={i.id} className="flex flex-col gap-2 px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <span className="font-semibold">{i.nome}</span>
              <StatusBadge tom={tomDoStatus(i.status)}>
                {rotuloDe(STATUS_INSCRICAO, i.status, "—")}
              </StatusBadge>
            </div>
            <span className="text-[12.5px] text-texto-suave">
              {i.empresa ?? "Sem empresa"}
            </span>
            <ToqueMeter atual={i.passo_atual} total={etapas} />
            <AcoesInscricao
              sequenciaId={sequenciaId}
              inscricaoId={i.id}
              status={i.status}
              nome={i.nome}
            />
          </li>
        ))}
      </ul>

      <Paginacao
        pagina={pagina}
        porPagina={porPagina}
        total={total}
        href={href}
        nome="inscrições"
      />
      <p className="border-t border-linha px-5 py-2.5 text-[12px] text-texto-suave">
        Exportar Excel leva o que está filtrado.
      </p>
    </div>
  );
}
