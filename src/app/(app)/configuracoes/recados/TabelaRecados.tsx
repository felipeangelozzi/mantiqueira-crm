import { Banner, Card, EmptyState, StatusBadge } from "@/components/ui";
import { ColunaOrdenavel } from "@/components/listas/Ordem";
import { Paginacao } from "@/components/listas/Paginacao";
import { formatarDataHora } from "@/lib/datas";
import { TOM_RECADO } from "@/lib/rotulos";
import { listarRecados, SITUACAO_RECADO } from "@/lib/consultas/recados";
import { POR_PAGINA, queryDeRecados, type FiltrosRecados } from "@/lib/filtros";
import { AcoesDoRecado } from "./AcoesDoRecado";

const COLUNAS =
  "grid grid-cols-[1.6fr_1fr] gap-4 md:grid-cols-[1.8fr_140px_150px_150px_190px]";

/**
 * A lista de recados, em Configurações > Recados (ADM-66).
 *
 * É página de consulta, e por isso tem filtros, ordenação, paginação e
 * Exportar Excel, como manda a seção 8 da Bíblia. O editor fica acima dela,
 * porque publicar é o que se vem fazer aqui.
 */
export async function TabelaRecados({
  filtros,
  editando,
}: {
  filtros: FiltrosRecados;
  /** Id do recado aberto no editor, para a linha aparecer marcada. */
  editando: string | null;
}) {
  const resultado = await listarRecados(filtros);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar os recados."
        texto="Tente de novo em instantes."
      />
    );
  }

  const { linhas, total } = resultado.dados;

  const href = (campo: string, decrescente: boolean) =>
    `/configuracoes/recados${queryDeRecados({
      ...filtros,
      ordem: campo as FiltrosRecados["ordem"],
      decrescente,
      pagina: 1,
    })}`;

  return (
    <Card titulo="Recados" semPadding>
      <div
        className={`${COLUNAS} border-y border-linha px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}
      >
        <ColunaOrdenavel
          chave="titulo"
          ordemAtual={filtros.ordem}
          decrescente={filtros.decrescente}
          href={href}
        >
          Recado
        </ColunaOrdenavel>
        <div className="hidden md:block">Tom</div>
        <div className="hidden md:block">
          <ColunaOrdenavel
            chave="inicio"
            ordemAtual={filtros.ordem}
            decrescente={filtros.decrescente}
            href={href}
            comecaDecrescente
          >
            Começa
          </ColunaOrdenavel>
        </div>
        <div className="hidden md:block">
          <ColunaOrdenavel
            chave="fim"
            ordemAtual={filtros.ordem}
            decrescente={filtros.decrescente}
            href={href}
          >
            Termina
          </ColunaOrdenavel>
        </div>
        <div>Situação</div>
      </div>

      {linhas.length === 0 ? (
        <EmptyState
          icone="busca"
          titulo="Nenhum recado com esses filtros."
          texto="Mude a situação para Todos, ou publique o primeiro acima."
        />
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-linha p-0">
          {linhas.map((recado) => (
            <li
              key={recado.id}
              className={`${COLUNAS} items-center px-5 py-3.5 ${
                editando === recado.id ? "bg-acento-fundo" : ""
              }`}
            >
              <div className="flex min-w-0 flex-col">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-semibold">{recado.titulo}</span>
                  {recado.fixado ? (
                    <span className="flex-none text-[11px] text-texto-suave">fixado</span>
                  ) : null}
                </span>
                {recado.texto ? (
                  <span className="truncate text-[12px] text-texto-suave">
                    {recado.texto}
                  </span>
                ) : null}

                {/* No celular as colunas de tom e vigência somem; voltam
                    aqui, debaixo do título (ADM-74). */}
                <span className="flex flex-wrap items-center gap-2 pt-1.5 md:hidden">
                  <StatusBadge tom={TOM_RECADO[recado.tom].tom}>
                    {TOM_RECADO[recado.tom].rotulo}
                  </StatusBadge>
                  <span className="text-[12px] text-texto-suave">
                    {formatarDataHora(recado.inicioEm)} ·{" "}
                    {recado.fimEm ? formatarDataHora(recado.fimEm) : "sem fim"}
                  </span>
                </span>
              </div>

              <div className="hidden md:block">
                <StatusBadge tom={TOM_RECADO[recado.tom].tom}>
                  {TOM_RECADO[recado.tom].rotulo}
                </StatusBadge>
              </div>

              <div className="hidden text-[12.5px] text-texto-2 md:block">
                {formatarDataHora(recado.inicioEm)}
              </div>
              <div className="hidden text-[12.5px] text-texto-2 md:block">
                {recado.fimEm ? formatarDataHora(recado.fimEm) : "Sem fim"}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <StatusBadge
                  tom={
                    recado.situacao === "vigente"
                      ? "sucesso"
                      : recado.situacao === "agendado"
                        ? "acento"
                        : "neutro"
                  }
                >
                  {SITUACAO_RECADO[recado.situacao]}
                </StatusBadge>
                <AcoesDoRecado
                  id={recado.id}
                  ativo={recado.ativo}
                  filtros={queryDeRecados(filtros)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="border-t border-linha">
        <Paginacao
          pagina={filtros.pagina}
          porPagina={POR_PAGINA}
          total={total}
          nome="recados"
          href={(pagina) =>
            `/configuracoes/recados${queryDeRecados({ ...filtros, pagina })}`
          }
        />
      </div>
    </Card>
  );
}
