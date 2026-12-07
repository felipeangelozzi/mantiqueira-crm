import Link from "next/link";
import {
  Banner,
  Button,
  EmptyState,
  Explicacao,
  StatusBadge,
} from "@/components/ui";
import { Paginacao } from "@/components/listas/Paginacao";
import { ColunaOrdenavel } from "@/components/listas/Ordem";
import { listarPropostas } from "@/lib/consultas/propostas";
import { formatarData, formatarDataHora } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import {
  FILTROS_PROPOSTAS_PADRAO,
  contarFiltrosPropostas,
  queryDePropostas,
  type FiltrosPropostas,
  type OrdemPropostas,
} from "@/lib/filtros";
import {
  EXPLICACAO_RAP,
  FORMATO_PROPOSTA,
  ROTULO_VALOR,
  SIGLA_RAP,
  STATUS_PROPOSTA,
  rotuloDe,
} from "@/lib/rotulos";

/** Mesmas colunas das outras consultas, adaptadas à proposta. */
const COLUNAS =
  "grid-cols-[150px_1.4fr_1.3fr_110px_150px_120px_120px_120px_120px_1fr] gap-4";

export async function TabelaPropostas({
  filtros,
  meuId,
}: {
  filtros: FiltrosPropostas;
  meuId: string | null;
}) {
  const resultado = await listarPropostas(filtros, meuId);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar as propostas. Tente de novo em instantes."
        texto="Se continuar assim, avise quem administra o sistema."
      />
    );
  }

  const { linhas, total, pagina, porPagina } = resultado.dados;
  const comFiltro = contarFiltrosPropostas(filtros) > 0;

  if (total === 0) {
    return (
      <div className="overflow-hidden rounded-card border border-linha bg-superficie">
        {comFiltro ? (
          <EmptyState
            icone="busca"
            titulo="Nenhuma proposta com esses filtros"
            texto="Tente um termo mais curto ou tire algum filtro."
            acao={
              <Button
                href={`/propostas${queryDePropostas(FILTROS_PROPOSTAS_PADRAO)}`}
                variante="fantasma"
              >
                Limpar filtros
              </Button>
            }
          />
        ) : (
          <EmptyState
            icone="mais"
            titulo="Nenhuma proposta ainda"
            texto="A proposta nasce no negócio, pelo botão Gerar proposta."
            acao={
              <Button href="/negocios" variante="fantasma">
                Ver negócios
              </Button>
            }
          />
        )}
      </div>
    );
  }

  const href = (p: number) => `/propostas${queryDePropostas({ ...filtros, pagina: p })}`;
  const hrefOrdem = (ordem: string, decrescente: boolean) =>
    `/propostas${queryDePropostas({
      ...filtros,
      ordem: ordem as OrdemPropostas,
      decrescente,
      pagina: 1,
    })}`;

  return (
    <div className="overflow-hidden rounded-card border border-linha bg-superficie">
      {/* Desktop: tabela. */}
      <div className="hidden overflow-x-auto md:block">
        <div className="min-w-[1340px]">
          <div
            className={`grid ${COLUNAS} border-b border-linha px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}
          >
            <div>
              <ColunaOrdenavel
                chave="numero"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
              >
                Número
              </ColunaOrdenavel>
            </div>
            <div>
              <ColunaOrdenavel
                chave="cliente"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
              >
                Cliente
              </ColunaOrdenavel>
            </div>
            <div>Negócio</div>
            <div>Formato</div>
            <div>Status</div>
            <div>
              <ColunaOrdenavel
                chave="unico"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
                comecaDecrescente
              >
                Único
              </ColunaOrdenavel>
            </div>
            <div>
              <ColunaOrdenavel
                chave="mensal"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
                comecaDecrescente
              >
                Mensal
              </ColunaOrdenavel>
            </div>
            <div className="flex items-center gap-1">
              <ColunaOrdenavel
                chave="rap"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
                comecaDecrescente
              >
                {SIGLA_RAP}
              </ColunaOrdenavel>
              <Explicacao titulo={ROTULO_VALOR.rap} largura={320}>
                <p className="m-0">{EXPLICACAO_RAP.padrao}</p>
              </Explicacao>
            </div>
            <div>
              <ColunaOrdenavel
                chave="validade"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
              >
                Validade
              </ColunaOrdenavel>
            </div>
            <div>
              <ColunaOrdenavel
                chave="criado"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
                comecaDecrescente
              >
                Criada por
              </ColunaOrdenavel>
            </div>
          </div>

          {linhas.map((p) => (
            <Link
              key={p.id}
              href={`/propostas/${p.id}`}
              className={`grid ${COLUNAS} h-14 items-center border-b border-linha px-5 text-texto no-underline hover:bg-superficie-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento`}
            >
              <div className="whitespace-nowrap font-semibold tabular-nums">
                {p.numero_versao}
              </div>
              <div className="min-w-0 truncate text-texto-2">{p.cliente_nome ?? "—"}</div>
              <div className="min-w-0 truncate text-texto-2">
                {p.negocio_titulo ?? "—"}
              </div>
              <div className="text-[12.5px] text-texto-2">
                {rotuloDe(FORMATO_PROPOSTA, p.formato, "—")}
              </div>
              <div>
                <SeloDoStatus status={p.status} />
              </div>
              <div className="whitespace-nowrap tabular-nums text-texto-2">
                {formatarMoeda(p.total_unico)}
              </div>
              <div className="whitespace-nowrap tabular-nums text-texto-2">
                {formatarMoeda(p.total_mensal)}
              </div>
              <div className="whitespace-nowrap font-semibold tabular-nums text-texto">
                {formatarMoeda(p.rap)}
              </div>
              <div className="whitespace-nowrap tabular-nums">
                <Validade validade={p.validade} vencida={p.vencida} />
              </div>
              <div className="min-w-0 truncate text-[12.5px] text-texto-2">
                {p.criado_por_nome ?? "—"}
                {p.criado_em ? (
                  <span className="block text-[11.5px] text-texto-suave">
                    {formatarData(p.criado_em)}
                  </span>
                ) : null}
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Celular: cartões empilhados. */}
      <ul className="divide-y divide-linha md:hidden">
        {linhas.map((p) => (
          <li key={p.id}>
            <Link
              href={`/propostas/${p.id}`}
              className="flex min-h-toque flex-col gap-2 px-4 py-3.5 no-underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-semibold tabular-nums text-texto">
                  {p.numero_versao}
                </span>
                <span className="flex-none text-right text-xs tabular-nums text-texto-2">
                  <span className="block font-semibold text-texto">
                    {formatarMoeda(p.total_unico)}
                  </span>
                  <span className="text-texto-suave">
                    {formatarMoeda(p.total_mensal)}/mês
                  </span>
                </span>
              </div>
              <span className="text-[12.5px] text-texto-suave">
                {p.cliente_nome ?? p.negocio_titulo ?? "Sem cliente"}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <SeloDoStatus status={p.status} />
                <span className="text-xs text-texto-suave">
                  {rotuloDe(FORMATO_PROPOSTA, p.formato, "")}
                </span>
                <Validade validade={p.validade} vencida={p.vencida} />
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <Paginacao
        pagina={pagina}
        porPagina={porPagina}
        total={total}
        href={href}
        nome="propostas"
      />
    </div>
  );
}

/** Selo do status, reaproveitado pelo detalhe e pelo bloco do negócio. */
export function SeloDoStatus({ status }: { status: string | null }) {
  const item = status && status in STATUS_PROPOSTA
    ? STATUS_PROPOSTA[status as keyof typeof STATUS_PROPOSTA]
    : null;

  if (!item) return <span className="text-[12.5px] text-texto-suave">—</span>;
  return <StatusBadge tom={item.tom}>{item.rotulo}</StatusBadge>;
}

/**
 * Validade. Proposta vencida é alerta: a conta é do banco, que só marca
 * `vencida` quando ela está aprovada ou enviada.
 */
function Validade({
  validade,
  vencida,
}: {
  validade: string | null;
  vencida: boolean | null;
}) {
  if (!validade) return <span className="text-texto-suave">—</span>;
  if (vencida) {
    return (
      <span className="font-semibold text-erro">
        Venceu em {formatarData(validade)}
      </span>
    );
  }
  return <span className="text-texto-2">{formatarData(validade)}</span>;
}

/** Data e hora de uma coluna da view, para o histórico do detalhe. */
export function quando(valor: string | null): string {
  return valor ? formatarDataHora(valor) : "—";
}
