import Link from "next/link";
import { Banner, Button, EmptyState, Tag } from "@/components/ui";
import { Paginacao } from "@/components/listas/Paginacao";
import { ColunaOrdenavel } from "@/components/listas/Ordem";
import {
  listarListas,
  type ListaDaConsulta,
} from "@/lib/consultas/listas";
import { formatarDataHora } from "@/lib/datas";
import {
  contarFiltrosListas,
  queryDeListas,
  type FiltrosListas,
} from "@/lib/filtros";
import { QUALIDADE_EMAIL, SEGMENTO_EMPRESA, rotuloDe } from "@/lib/rotulos";

const COLUNAS = "grid-cols-[1.6fr_2fr_90px_1.3fr_120px_140px] gap-4";

/** Os filtros da lista em Tags curtas, como no artboard. */
export function resumoDosFiltros(linha: ListaDaConsulta): string[] {
  const { lista } = linha;

  if (lista.teste) {
    const manuais = linha.contatos;
    return [`${manuais} adicionado${manuais === 1 ? "" : "s"} à mão`];
  }

  const partes: string[] = [];
  for (const lote of lista.lotes ?? []) partes.push(lote);
  const segmentos = (lista.segmentos ?? []).map((s) => rotuloDe(SEGMENTO_EMPRESA, s));
  if (segmentos.length) partes.push(segmentos.join(" ou "));
  const qualidades = (lista.qualidades ?? []).map((q) => rotuloDe(QUALIDADE_EMAIL, q));
  if (qualidades.length) partes.push(qualidades.join(" ou "));
  if (lista.score_minimo != null) partes.push(`Score ${lista.score_minimo}+`);

  return partes.length ? partes : ["Sem filtros"];
}

export async function TabelaListas({ filtros }: { filtros: FiltrosListas }) {
  const resultado = await listarListas(filtros);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar as listas."
        texto="Tente de novo em instantes. Se continuar assim, avise quem administra o sistema."
      />
    );
  }

  const { linhas, total, pagina, porPagina } = resultado.dados;
  const comFiltro = contarFiltrosListas(filtros) > 0;

  if (total === 0) {
    return (
      <div className="overflow-hidden rounded-card border border-linha bg-superficie">
        {comFiltro ? (
          <EmptyState
            icone="busca"
            titulo="Nenhuma lista com esses filtros"
            texto="Tente um termo mais curto ou tire algum filtro."
            acao={
              <Button href="/listas" variante="fantasma">
                Limpar filtros
              </Button>
            }
          />
        ) : (
          <EmptyState
            icone="mais"
            titulo="Crie sua primeira lista"
            texto="Comece por uma lista de teste com os seus e-mails."
            acao={
              <Button href="/listas/nova" variante="primario">
                Nova lista
              </Button>
            }
          />
        )}
      </div>
    );
  }

  const href = (p: number) => `/listas${queryDeListas({ ...filtros, pagina: p })}`;
  const hrefOrdem = (ordem: string, decrescente: boolean) =>
    `/listas${queryDeListas({
      ...filtros,
      ordem: ordem as FiltrosListas["ordem"],
      decrescente,
      pagina: 1,
    })}`;

  const comum = { ordemAtual: filtros.ordem, decrescente: filtros.decrescente, href: hrefOrdem };

  return (
    <div className="overflow-hidden rounded-card border border-linha bg-superficie">
      <div className="hidden overflow-x-auto md:block">
        <div className="min-w-[980px]">
          <div
            className={`grid ${COLUNAS} border-b border-linha px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}
          >
            <div>
              <ColunaOrdenavel chave="nome" {...comum}>
                Nome
              </ColunaOrdenavel>
            </div>
            <div>Filtros</div>
            <div>
              <ColunaOrdenavel chave="contatos" comecaDecrescente {...comum}>
                Contatos
              </ColunaOrdenavel>
            </div>
            <div>Sequências que usam</div>
            <div>Tipo</div>
            <div>
              <ColunaOrdenavel chave="atualizado" comecaDecrescente {...comum}>
                Atualizada em
              </ColunaOrdenavel>
            </div>
          </div>

          {linhas.map((l) => (
            <Link
              key={l.lista.id}
              href={`/listas/${l.lista.id}`}
              className={`grid ${COLUNAS} min-h-14 items-center border-b border-linha px-5 py-2.5 text-texto no-underline hover:bg-superficie-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento`}
            >
              <div className="min-w-0 font-semibold">
                <div className="truncate">{l.lista.nome}</div>
                {l.lista.ativa ? null : (
                  <Tag variante="contorno">Inativa</Tag>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {resumoDosFiltros(l).map((texto) => (
                  <Tag key={texto} variante="contorno">
                    {texto}
                  </Tag>
                ))}
              </div>
              <div className="font-semibold tabular-nums">{l.contatos}</div>
              <div className="truncate text-[12.5px] text-texto-2">
                {l.usos.length
                  ? l.usos.map((u) => u.nome).join(", ")
                  : <span className="text-texto-suave">Nenhuma</span>}
              </div>
              <div>
                {l.lista.teste ? (
                  <Tag>Lista de teste</Tag>
                ) : (
                  <span className="text-[12.5px] text-texto-suave">Real</span>
                )}
              </div>
              <div className="text-[12.5px] text-texto-suave">
                {formatarDataHora(l.lista.atualizado_em)}
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Celular: cartões empilhados. */}
      <ul className="divide-y divide-linha md:hidden">
        {linhas.map((l) => (
          <li key={l.lista.id}>
            <Link
              href={`/listas/${l.lista.id}`}
              className="flex min-h-toque flex-col gap-2 px-4 py-3.5 no-underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-semibold text-texto">{l.lista.nome}</span>
                <span className="flex-none text-sm font-semibold tabular-nums text-texto-2">
                  {l.contatos}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {l.lista.teste ? <Tag>Lista de teste</Tag> : null}
                {resumoDosFiltros(l).map((texto) => (
                  <Tag key={texto} variante="contorno">
                    {texto}
                  </Tag>
                ))}
              </div>
              <span className="text-xs text-texto-suave">
                {l.usos.length ? `Usada por ${l.usos.length}` : "Sem uso"} ·{" "}
                {formatarDataHora(l.lista.atualizado_em)}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <Paginacao
        pagina={pagina}
        porPagina={porPagina}
        total={total}
        href={href}
        nome="listas"
      />
      <p className="border-t border-linha px-5 py-2.5 text-[12px] text-texto-suave">
        Exportar Excel leva o que está filtrado.
      </p>
    </div>
  );
}
