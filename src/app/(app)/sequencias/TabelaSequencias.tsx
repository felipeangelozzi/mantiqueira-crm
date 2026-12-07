import Link from "next/link";
import { Banner, Button, EmptyState, StatusBadge, Tag } from "@/components/ui";
import { Paginacao } from "@/components/listas/Paginacao";
import { ColunaOrdenavel } from "@/components/listas/Ordem";
import { listarSequencias } from "@/lib/consultas/sequencias";
import {
  contarFiltrosSequencias,
  queryDeSequencias,
  type FiltrosSequencias,
} from "@/lib/filtros";
import { STATUS_SEQUENCIA, rotuloDe } from "@/lib/rotulos";
import { AcoesSequencia } from "./AcoesSequencia";

const COLUNAS = "grid-cols-[1.9fr_1.3fr_110px_80px_80px_110px_100px_250px] gap-3";

function tomDoStatus(status: string) {
  return status in STATUS_SEQUENCIA
    ? STATUS_SEQUENCIA[status as keyof typeof STATUS_SEQUENCIA].tom
    : "neutro";
}

export async function TabelaSequencias({ filtros }: { filtros: FiltrosSequencias }) {
  const resultado = await listarSequencias(filtros);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar as sequências."
        texto="Tente de novo em instantes. Se continuar assim, avise quem administra o sistema."
      />
    );
  }

  const { linhas, total, pagina, porPagina } = resultado.dados;
  const comFiltro = contarFiltrosSequencias(filtros) > 0;

  if (total === 0) {
    return (
      <div className="overflow-hidden rounded-card border border-linha bg-superficie">
        {comFiltro ? (
          <EmptyState
            icone="busca"
            titulo="Nenhuma sequência com esses filtros"
            texto="Tente um termo mais curto ou tire algum filtro."
            acao={
              <Button href="/sequencias" variante="fantasma">
                Limpar filtros
              </Button>
            }
          />
        ) : (
          <EmptyState
            icone="mais"
            titulo="Nenhuma sequência ainda"
            texto="Monte as etapas e ative para uma lista."
            acao={
              <Button href="/sequencias/nova" variante="primario">
                Nova sequência
              </Button>
            }
          />
        )}
      </div>
    );
  }

  const href = (p: number) =>
    `/sequencias${queryDeSequencias({ ...filtros, pagina: p })}`;
  const hrefOrdem = (ordem: string, decrescente: boolean) =>
    `/sequencias${queryDeSequencias({
      ...filtros,
      ordem: ordem as FiltrosSequencias["ordem"],
      decrescente,
      pagina: 1,
    })}`;

  const comum = {
    ordemAtual: filtros.ordem,
    decrescente: filtros.decrescente,
    href: hrefOrdem,
  };

  return (
    <div className="overflow-hidden rounded-card border border-linha bg-superficie">
      <div className="hidden overflow-x-auto md:block">
        <div className="min-w-[1140px]">
          <div
            className={`grid ${COLUNAS} border-b border-linha px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}
          >
            <div>
              <ColunaOrdenavel chave="nome" {...comum}>
                Nome
              </ColunaOrdenavel>
            </div>
            <div>
              <ColunaOrdenavel chave="lista" {...comum}>
                Lista ativa
              </ColunaOrdenavel>
            </div>
            <div>
              <ColunaOrdenavel chave="status" {...comum}>
                Status
              </ColunaOrdenavel>
            </div>
            <div>Etapas</div>
            <div>
              <ColunaOrdenavel chave="ativos" comecaDecrescente {...comum}>
                Ativos
              </ColunaOrdenavel>
            </div>
            <div>Responderam</div>
            <div>Concluíram</div>
            <div className="sr-only">Ações</div>
          </div>

          {linhas.map((s) => (
            <div
              key={s.sequencia.id}
              className={`grid ${COLUNAS} min-h-16 items-center border-b border-linha px-5 py-2.5 text-texto`}
            >
              <div className="min-w-0">
                <Link
                  href={`/sequencias/${s.sequencia.id}`}
                  className="truncate font-semibold text-texto no-underline hover:underline"
                >
                  {s.sequencia.nome}
                </Link>
                <div className="truncate text-xs text-texto-suave">
                  {s.etapas
                    ? `${s.etapas} toque${s.etapas === 1 ? "" : "s"} em ${s.dias} dia${s.dias === 1 ? "" : "s"}`
                    : "Sem etapas"}
                </div>
              </div>
              <div className="min-w-0 truncate text-[12.5px] text-texto-2">
                {s.lista ? (
                  <Link
                    href={`/listas/${s.lista.id}`}
                    className="text-texto-2 no-underline hover:underline"
                  >
                    {s.lista.nome}
                  </Link>
                ) : (
                  <span className="text-texto-suave">Sem lista</span>
                )}
                {s.lista?.teste ? <Tag>Teste</Tag> : null}
              </div>
              <div>
                <StatusBadge tom={tomDoStatus(s.sequencia.status)}>
                  {rotuloDe(STATUS_SEQUENCIA, s.sequencia.status, "—")}
                </StatusBadge>
              </div>
              <div className="tabular-nums text-texto-2">{s.etapas}</div>
              <div className="tabular-nums text-texto-2">
                <Link
                  href={`/sequencias/${s.sequencia.id}`}
                  className="text-texto-2 no-underline hover:underline"
                >
                  {s.ativos}
                </Link>
              </div>
              <div className="tabular-nums text-texto-2">{s.responderam}</div>
              <div className="tabular-nums text-texto-2">{s.concluiram}</div>
              <div>
                <AcoesSequencia
                  id={s.sequencia.id}
                  status={s.sequencia.status}
                  nome={s.sequencia.nome}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <ul className="divide-y divide-linha md:hidden">
        {linhas.map((s) => (
          <li key={s.sequencia.id} className="flex flex-col gap-2 px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <Link
                href={`/sequencias/${s.sequencia.id}`}
                className="font-semibold text-texto no-underline"
              >
                {s.sequencia.nome}
              </Link>
              <StatusBadge tom={tomDoStatus(s.sequencia.status)}>
                {rotuloDe(STATUS_SEQUENCIA, s.sequencia.status, "—")}
              </StatusBadge>
            </div>
            <span className="text-[12.5px] text-texto-suave">
              {s.lista?.nome ?? "Sem lista"} · {s.etapas} etapa
              {s.etapas === 1 ? "" : "s"} · {s.ativos} ativo
              {s.ativos === 1 ? "" : "s"}
            </span>
            <AcoesSequencia
              id={s.sequencia.id}
              status={s.sequencia.status}
              nome={s.sequencia.nome}
            />
          </li>
        ))}
      </ul>

      <Paginacao
        pagina={pagina}
        porPagina={porPagina}
        total={total}
        href={href}
        nome="sequências"
      />
      <p className="border-t border-linha px-5 py-2.5 text-[12px] text-texto-suave">
        Exportar Excel leva o que está filtrado.
      </p>
    </div>
  );
}
