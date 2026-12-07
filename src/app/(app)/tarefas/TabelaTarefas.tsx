import Link from "next/link";
import { Banner, Button, EmptyState, IconeTarefa, StatusBadge } from "@/components/ui";
import { Paginacao } from "@/components/listas/Paginacao";
import { ColunaOrdenavel } from "@/components/listas/Ordem";
import { listarTarefas } from "@/lib/consultas/tarefas";
import { getTiposTarefa } from "@/lib/consultas/tiposTarefa";
import { formatarDataHora } from "@/lib/datas";
import {
  contarFiltrosTarefas,
  queryDeTarefas,
  type FiltrosTarefas,
  type OrdemTarefas,
} from "@/lib/filtros";
import { SITUACAO_TAREFA, situacaoDaTarefa } from "@/lib/rotulos";
import { tipoNaTela } from "@/lib/tiposTarefa";

const COLUNAS = "grid-cols-[150px_2fr_1.6fr_1.1fr_1.1fr_150px_110px] gap-4";

/** Lista de consulta das tarefas em aberto, no padrão das outras telas. */
export async function TabelaTarefas({
  filtros,
  meuId,
}: {
  filtros: FiltrosTarefas;
  meuId: string | null;
}) {
  // Todos os tipos, inclusive os inativos: a lista é histórico e precisa
  // mostrar o nome e o ícone certos de uma tarefa antiga.
  const [resultado, tiposDeTarefa] = await Promise.all([
    listarTarefas(filtros, meuId),
    getTiposTarefa(),
  ]);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar as tarefas. Tente de novo em instantes."
        texto="Se continuar assim, avise quem administra o sistema."
      />
    );
  }

  const { linhas, total, pagina, porPagina } = resultado.dados;
  const comFiltro = contarFiltrosTarefas(filtros) > 0;

  if (total === 0) {
    return (
      <div className="overflow-hidden rounded-card border border-linha bg-superficie">
        {comFiltro ? (
          <EmptyState
            icone="busca"
            titulo="Nenhuma tarefa com esses filtros"
            texto="Tente um termo mais curto ou tire algum filtro."
            acao={
              <Button href="/tarefas" variante="fantasma">
                Limpar filtros
              </Button>
            }
          />
        ) : (
          <EmptyState
            icone="check"
            titulo="Nenhuma tarefa em aberto"
            texto="Todo negócio aberto precisa de um próximo passo com data. Crie no negócio."
            acao={
              <Button href="/negocios?sem_tarefa=1" variante="fantasma">
                Ver negócios sem tarefa
              </Button>
            }
          />
        )}
      </div>
    );
  }

  const href = (p: number) => `/tarefas${queryDeTarefas({ ...filtros, pagina: p })}`;
  const hrefOrdem = (ordem: string, decrescente: boolean) =>
    `/tarefas${queryDeTarefas({
      ...filtros,
      ordem: ordem as OrdemTarefas,
      decrescente,
      pagina: 1,
    })}`;

  return (
    <div className="overflow-hidden rounded-card border border-linha bg-superficie">
      {/* Computador: tabela. */}
      <div className="hidden overflow-x-auto md:block">
        <div className="min-w-[1040px]">
          <div
            className={`grid ${COLUNAS} border-b border-linha px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}
          >
            <div>Tipo</div>
            <div>
              <ColunaOrdenavel
                chave="titulo"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
              >
                Tarefa
              </ColunaOrdenavel>
            </div>
            <div>
              <ColunaOrdenavel
                chave="negocio"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
              >
                Negócio
              </ColunaOrdenavel>
            </div>
            <div>Etapa</div>
            <div>
              <ColunaOrdenavel
                chave="responsavel"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
              >
                Responsável
              </ColunaOrdenavel>
            </div>
            <div>
              <ColunaOrdenavel
                chave="vence"
                ordemAtual={filtros.ordem}
                decrescente={filtros.decrescente}
                href={hrefOrdem}
              >
                Vence em
              </ColunaOrdenavel>
            </div>
            <div>Situação</div>
          </div>

          {linhas.map((t) => {
            const situacao = situacaoDaTarefa(t);
            const tipo = tipoNaTela(tiposDeTarefa, t.tipo);
            return (
              <div
                key={t.id}
                className={`grid ${COLUNAS} min-h-14 items-center border-b border-linha px-5 py-2 text-texto`}
              >
                <div className="flex items-center gap-2 text-[12.5px] text-texto-2">
                  <IconeTarefa nome={tipo.icone} tamanho={15} cor={tipo.cor} />
                  {tipo.nome}
                </div>
                <div className="min-w-0 truncate font-semibold">{t.titulo}</div>
                <div className="min-w-0 truncate">
                  {t.negocio_id ? (
                    <Link
                      href={`/negocios/${t.negocio_id}`}
                      className="text-acento no-underline hover:underline"
                    >
                      {t.negocio_titulo}
                    </Link>
                  ) : (
                    "—"
                  )}
                </div>
                <div className="truncate text-texto-2">{t.etapa_nome ?? "—"}</div>
                <div className="truncate text-texto-2">
                  {t.responsavel_nome ?? "Sem responsável"}
                </div>
                <div className="whitespace-nowrap tabular-nums text-texto-2">
                  {formatarDataHora(t.vence_em)}
                </div>
                <div>
                  <StatusBadge tom={SITUACAO_TAREFA[situacao].tom}>
                    {SITUACAO_TAREFA[situacao].rotulo}
                  </StatusBadge>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Celular: cartões empilhados. */}
      <ul className="m-0 flex list-none flex-col divide-y divide-linha p-0 md:hidden">
        {linhas.map((t) => {
          const situacao = situacaoDaTarefa(t);
          const tipo = tipoNaTela(tiposDeTarefa, t.tipo);
          return (
            <li key={t.id} className="flex flex-col gap-1.5 px-4 py-3.5">
              <div className="flex items-start justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 font-semibold">
                  <IconeTarefa nome={tipo.icone} tamanho={15} cor={tipo.cor} />
                  <span className="truncate">{t.titulo}</span>
                </span>
                <StatusBadge tom={SITUACAO_TAREFA[situacao].tom}>
                  {SITUACAO_TAREFA[situacao].rotulo}
                </StatusBadge>
              </div>
              {t.negocio_id ? (
                <Link
                  href={`/negocios/${t.negocio_id}`}
                  className="truncate text-[12.5px] text-acento no-underline"
                >
                  {t.negocio_titulo}
                </Link>
              ) : null}
              <span className="text-[12px] text-texto-suave">
                {formatarDataHora(t.vence_em)} ·{" "}
                {t.responsavel_nome ?? "Sem responsável"}
              </span>
            </li>
          );
        })}
      </ul>

      <Paginacao
        pagina={pagina}
        porPagina={porPagina}
        total={total}
        href={href}
        nome="tarefas"
      />
    </div>
  );
}
