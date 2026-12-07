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
import { listarNegocios } from "@/lib/consultas/negocios";
import { negociosComValor } from "@/lib/consultas/campos";
import { formatarData } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import {
  contarFiltrosNegocios,
  queryDeNegocios,
  type FiltrosNegocios,
  type OrdemNegocios,
} from "@/lib/filtros";
import {
  EXPLICACAO_RAP,
  NATUREZA_ETAPA,
  ROTULO_VALOR,
  SIGLA_RAP,
  rotuloDe,
  tomDaNatureza,
} from "@/lib/rotulos";

/**
 * Mesmas colunas do artboard de consulta, adaptadas ao negócio. Desde a
 * ADM-39 entram Anual e a Receita Anual Potencial (RAP), que é o valor
 * principal. Desde 30/10/2026 a RAP vem quebrada em cliente e adquirente.
 * Na tabela o indicador cabe como sigla, com a explicação na dica.
 */
const COLUNAS =
  "grid-cols-[1.8fr_1fr_120px_1.2fr_1fr_140px_120px_120px_110px_110px_110px_105px_80px_1.1fr] gap-4";

export async function TabelaNegocios({
  filtros,
  meuId,
}: {
  filtros: FiltrosNegocios;
  meuId: string | null;
}) {
  // Filtro por campo de etapa: os ids saem de `negocio_valores` antes, porque
  // o PostgREST não junta a tabela com a view.
  const idsDoCampo =
    filtros.campo && filtros.campoValor
      ? await negociosComValor(
          filtros.campo,
          filtros.campoValor === "sim" || filtros.campoValor === "nao"
            ? "sim_nao"
            : "lista",
          filtros.campoValor,
        )
      : null;

  const resultado = await listarNegocios(filtros, meuId, idsDoCampo);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar os negócios. Tente de novo em instantes."
        texto="Se continuar assim, avise quem administra o sistema."
      />
    );
  }

  const { linhas, total, pagina, porPagina } = resultado.dados;
  const comFiltro = contarFiltrosNegocios(filtros) > 0;

  if (total === 0) {
    return (
      <div className="overflow-hidden rounded-card border border-linha bg-superficie">
        {comFiltro ? (
          <EmptyState
            icone="busca"
            titulo="Nenhum negócio com esses filtros"
            texto="Tente um termo mais curto ou tire algum filtro."
            acao={
              <Button href={`/negocios${queryDeNegocios({ ...filtros, busca: "", etapa: [], natureza: [], responsavel: [], produto: [], previsaoDe: "", previsaoAte: "", semTarefa: false, campo: "", campoValor: "", situacao: "abertos", pagina: 1 })}`} variante="fantasma">
                Limpar filtros
              </Button>
            }
          />
        ) : (
          <EmptyState
            icone="mais"
            titulo="Nenhum negócio neste funil"
            texto="Comece pelo primeiro: título, empresa ou contato, e o valor."
          />
        )}
      </div>
    );
  }

  const href = (p: number) => `/negocios${queryDeNegocios({ ...filtros, pagina: p })}`;
  const hrefOrdem = (ordem: string, decrescente: boolean) =>
    `/negocios${queryDeNegocios({
      ...filtros,
      ordem: ordem as OrdemNegocios,
      decrescente,
      pagina: 1,
    })}`;

  return (
    <div className="overflow-hidden rounded-card border border-linha bg-superficie">
      {/* Desktop: tabela. */}
      <div className="hidden overflow-x-auto md:block">
        <div className="min-w-[1420px]">
          <div
            className={`grid ${COLUNAS} border-b border-linha px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}
          >
            <div>
              <ColunaOrdenavel
                chave="titulo"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
              >
                Negócio
              </ColunaOrdenavel>
            </div>
            <div>Funil</div>
            <div>
              <ColunaOrdenavel
                chave="etapa"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
              >
                Etapa
              </ColunaOrdenavel>
            </div>
            <div>Empresa ou contato</div>
            <div>Responsável</div>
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
            {/* A quebra da RAP sai sempre, inclusive na linha padrão, onde
                cliente é a RAP inteira e adquirente é zero: coluna que some
                quebra ordenação, link e leitura de planilha. */}
            <div>{ROTULO_VALOR.rapCliente}</div>
            <div>{ROTULO_VALOR.rapAdquirente}</div>
            <div>
              <ColunaOrdenavel
                chave="setup"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
                comecaDecrescente
              >
                {ROTULO_VALOR.unico}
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
            <div>
              <ColunaOrdenavel
                chave="anual"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
                comecaDecrescente
              >
                Anual
              </ColunaOrdenavel>
            </div>
            <div>
              <ColunaOrdenavel
                chave="previsao"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
              >
                Previsão
              </ColunaOrdenavel>
            </div>
            <div>
              <ColunaOrdenavel
                chave="dias"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
                comecaDecrescente
              >
                Dias
              </ColunaOrdenavel>
            </div>
            <div>Próxima tarefa</div>
          </div>

          {linhas.map((n) => (
            <Link
              key={n.id}
              href={`/negocios/${n.id}`}
              className={`grid ${COLUNAS} h-14 items-center border-b border-linha px-5 text-texto no-underline hover:bg-superficie-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento`}
            >
              <div className="min-w-0">
                <div className="truncate font-semibold">{n.titulo}</div>
                {n.produtos ? (
                  <div className="truncate text-xs text-texto-suave">{n.produtos}</div>
                ) : null}
              </div>
              <div className="truncate text-texto-2">{n.funil_nome ?? "—"}</div>
              <div>
                <StatusBadge tom={tomDaNatureza(n.natureza)}>
                  {n.etapa_nome ?? "—"}
                </StatusBadge>
              </div>
              <div className="min-w-0 truncate text-texto-2">
                {n.empresa_nome ?? n.contato_nome ?? "—"}
              </div>
              <div className="truncate text-texto-2">{n.responsavel_nome ?? "—"}</div>
              <div className="whitespace-nowrap font-semibold tabular-nums text-texto">
                {formatarMoeda(n.rap)}
              </div>
              <div className="whitespace-nowrap tabular-nums text-texto-2">
                {formatarMoeda(n.rap_cliente)}
              </div>
              <div className="whitespace-nowrap tabular-nums text-texto-2">
                {formatarMoeda(n.rap_adquirente)}
              </div>
              <div className="whitespace-nowrap tabular-nums text-texto-2">
                {formatarMoeda(n.valor_setup)}
              </div>
              <div className="whitespace-nowrap tabular-nums text-texto-2">
                {formatarMoeda(n.valor_mensal)}
              </div>
              <div className="whitespace-nowrap tabular-nums text-texto-2">
                {formatarMoeda(n.valor_anual)}
              </div>
              <div className="whitespace-nowrap tabular-nums text-texto-2">
                {n.previsao_fechamento ? formatarData(n.previsao_fechamento) : "—"}
              </div>
              <div className="tabular-nums text-texto-2">{n.dias_na_etapa ?? 0}</div>
              <div className="min-w-0 truncate text-[12.5px]">
                {(n.tarefas_vencidas ?? 0) > 0 ? (
                  <span className="font-semibold text-erro">
                    {n.tarefas_vencidas} vencida{n.tarefas_vencidas === 1 ? "" : "s"}
                  </span>
                ) : n.sem_tarefa ? (
                  <span className="text-atencao">Sem tarefa</span>
                ) : (
                  <span className="text-texto-suave">
                    {n.proxima_tarefa_titulo ?? "—"}
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Celular: cartões empilhados. */}
      <ul className="divide-y divide-linha md:hidden">
        {linhas.map((n) => (
          <li key={n.id}>
            <Link
              href={`/negocios/${n.id}`}
              className="flex min-h-toque flex-col gap-2 px-4 py-3.5 no-underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-semibold text-texto">{n.titulo}</span>
                <span className="flex-none text-right text-xs tabular-nums text-texto-2">
                  <span className="block font-semibold text-texto">
                    {formatarMoeda(n.rap)}
                  </span>
                  <span className="text-texto-suave">
                    {formatarMoeda(n.valor_mensal)}/mês
                  </span>
                </span>
              </div>
              <span className="text-[12.5px] text-texto-suave">
                {n.empresa_nome ?? n.contato_nome ?? "Sem empresa"}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tom={tomDaNatureza(n.natureza)}>
                  {n.etapa_nome ?? "—"}
                </StatusBadge>
                {(n.tarefas_vencidas ?? 0) > 0 ? (
                  <span className="text-xs font-semibold text-erro">
                    {n.tarefas_vencidas} vencida{n.tarefas_vencidas === 1 ? "" : "s"}
                  </span>
                ) : null}
                {n.sem_tarefa ? (
                  <span className="text-xs font-semibold text-atencao">Sem tarefa</span>
                ) : null}
                <span className="text-xs text-texto-suave">
                  {n.dias_na_etapa ?? 0} dia{(n.dias_na_etapa ?? 0) === 1 ? "" : "s"} na etapa
                </span>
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
        nome="negócios"
      />
    </div>
  );
}

/** Rótulo da natureza, usado também pelo Excel. */
export function rotuloNatureza(natureza: string | null): string {
  return rotuloDe(NATUREZA_ETAPA, natureza, "—");
}
