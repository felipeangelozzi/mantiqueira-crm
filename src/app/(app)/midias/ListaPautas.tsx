import Link from "next/link";
import { ColunaOrdenavel } from "@/components/listas/Ordem";
import { Paginacao } from "@/components/listas/Paginacao";
import { EmptyState } from "@/components/ui";
import { SeletorDeOrdemMidia } from "./SeletorDeOrdemMidia";
import { formatarDataHora } from "@/lib/datas";
import { ETAPA_MIDIA, FORMATO_MIDIA } from "@/lib/rotulos";
import { POR_PAGINA_MIDIA, queryDeMidia, type FiltrosMidia, type OrdemMidia, type PautaMidia } from "@/lib/midias";
import { SelosDaPauta } from "./CartaoPauta";

const COLUNAS = "grid-cols-[minmax(220px,2fr)_110px_minmax(140px,1fr)_110px_150px_minmax(120px,1fr)_90px]";

/** Consulta das pautas: filtros, ordenação, paginação e Excel. */
export function ListaPautas({
  filtros,
  pautas,
  total,
}: {
  filtros: FiltrosMidia;
  pautas: PautaMidia[];
  total: number;
}) {
  if (!pautas.length) {
    return (
      <div className="overflow-hidden rounded-card border border-linha bg-superficie">
        <EmptyState
          icone="busca"
          titulo="Nenhuma pauta encontrada"
          texto="Mude os filtros, ou crie as pautas do período em Planejar período."
        />
      </div>
    );
  }

  const href = (p: number) => `/midias${queryDeMidia({ ...filtros, pagina: p })}`;
  const hrefOrdem = (ordem: string, decrescente: boolean) =>
    `/midias${queryDeMidia({ ...filtros, ordem: ordem as OrdemMidia, decrescente, pagina: 1 })}`;
  const coluna = (chave: OrdemMidia, rotulo: string) => (
    <ColunaOrdenavel chave={chave} ordemAtual={filtros.ordem} decrescente={filtros.decrescente} href={hrefOrdem}>
      {rotulo}
    </ColunaOrdenavel>
  );

  return (
    <div className="overflow-hidden rounded-card border border-linha bg-superficie">
      <div className="px-4 pt-3 md:hidden">
        <SeletorDeOrdemMidia filtros={filtros} />
      </div>
      <div className="hidden overflow-x-auto md:block">
        <div className="min-w-[1000px]">
          <div className={`grid ${COLUNAS} border-b border-linha px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}>
            <div>{coluna("titulo", "Pauta")}</div>
            <div>Formato</div>
            <div>{coluna("pilar", "Pilar")}</div>
            <div>{coluna("etapa", "Etapa")}</div>
            <div>{coluna("data", "Publicar em")}</div>
            <div>Responsável</div>
            <div>Checklist</div>
          </div>
          {pautas.map((p) => (
            <div key={p.id} className={`grid ${COLUNAS} min-h-14 items-center border-b border-linha px-5 py-2 text-texto`}>
              <div className="min-w-0">
                <Link href={`/midias/${p.id}`} className="block truncate font-semibold text-acento no-underline hover:underline">
                  {p.titulo}
                </Link>
                <span className="text-[12px] text-texto-suave">
                  {p.canalNome}
                  {p.ativo ? "" : " · inativa"}
                </span>
                <SelosDaPauta pauta={p} compacto />
              </div>
              <div className="text-texto-2">{FORMATO_MIDIA[p.formato]}</div>
              <div className="flex min-w-0 items-center gap-2 text-texto-2">
                {p.pilarCor ? <span aria-hidden className="size-2.5 flex-none rounded-full" style={{ background: p.pilarCor }} /> : null}
                <span className="truncate">{p.pilarNome ?? "Sem pilar"}</span>
              </div>
              <div className="text-texto-2">{ETAPA_MIDIA[p.etapa]}</div>
              <div className="whitespace-nowrap tabular-nums text-texto-2">{p.publicarEm ? formatarDataHora(p.publicarEm) : "Sem data"}</div>
              <div className="truncate text-texto-2">{p.responsavelNome ?? "Sem responsável"}</div>
              <div className="tabular-nums text-texto-2">{p.checklistTotal ? `${p.checklistOk}/${p.checklistTotal}` : "—"}</div>
            </div>
          ))}
        </div>
      </div>
      <ul className="m-0 flex list-none flex-col divide-y divide-linha p-0 md:hidden">
        {pautas.map((p) => (
          <li key={p.id} className="flex flex-col gap-1 px-4 py-3.5">
            <Link href={`/midias/${p.id}`} className="font-semibold text-acento no-underline">
              {p.titulo}
            </Link>
            <span className="text-[12px] text-texto-suave">
              {FORMATO_MIDIA[p.formato]} · {p.pilarNome ?? "Sem pilar"} · {ETAPA_MIDIA[p.etapa]}
            </span>
            <span className="text-[12px] text-texto-suave">
              {p.publicarEm ? formatarDataHora(p.publicarEm) : "Sem data"} · {p.responsavelNome ?? "Sem responsável"}
            </span>
            <SelosDaPauta pauta={p} compacto />
          </li>
        ))}
      </ul>
      <Paginacao pagina={filtros.pagina} porPagina={POR_PAGINA_MIDIA} total={total} href={href} nome="pautas" />
    </div>
  );
}
