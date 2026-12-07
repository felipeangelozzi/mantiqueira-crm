import { Banner, EmailQualityBadge, EmptyState, Tag } from "@/components/ui";
import { previaVazia } from "@/lib/listas";
import { BarraScore, Paginacao } from "@/components/listas/Paginacao";
import { BotaoExportar, ColunaOrdenavel } from "@/components/listas/Ordem";
import { previaDaLista } from "@/lib/consultas/listas";
import { queryDePrevia, type FiltrosPrevia } from "@/lib/filtros";
import { SEGMENTO_EMPRESA, rotuloDe, type QualidadeEmail } from "@/lib/rotulos";
import { FiltrosDaPrevia } from "./FiltrosPrevia";
import { BotaoTirar } from "./AcoesDoContato";

const COLUNAS = "grid-cols-[1.5fr_1.5fr_1.1fr_1.2fr_120px_90px_84px] gap-3";

export async function PreviaDaLista({
  listaId,
  filtros,
  teste,
}: {
  listaId: string;
  filtros: FiltrosPrevia;
  teste: boolean;
}) {
  const resultado = await previaDaLista(listaId, filtros);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível montar a prévia."
        texto="Tente de novo em instantes. Suas mudanças na lista continuam salvas."
      />
    );
  }

  const { linhas, total, totalNaLista, pelosFiltros, aMao, pagina, porPagina } =
    resultado.dados;

  const href = (p: number) =>
    `/listas/${listaId}${queryDePrevia({ ...filtros, pagina: p })}`;
  const hrefOrdem = (ordem: string, decrescente: boolean) =>
    `/listas/${listaId}${queryDePrevia({
      ...filtros,
      ordem: ordem as FiltrosPrevia["ordem"],
      decrescente,
      pagina: 1,
    })}`;

  const comum = {
    ordemAtual: filtros.ordem,
    decrescente: filtros.decrescente,
    href: hrefOrdem,
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold tabular-nums">
            {totalNaLista} contato{totalNaLista === 1 ? "" : "s"} nesta lista
          </h2>
          <p className="text-[12.5px] text-texto-suave tabular-nums">
            {teste
              ? `${aMao} à mão · lista de teste`
              : `${pelosFiltros} pelos filtros · ${aMao} à mão`}{" "}
            · prévia ao vivo
          </p>
        </div>
        <BotaoExportar
          href={`/listas/${listaId}/exportar${queryDePrevia(filtros)}`}
          desabilitado={total === 0}
        />
      </div>

      <FiltrosDaPrevia listaId={listaId} filtros={filtros} />

      <div className="overflow-hidden rounded-card border border-linha bg-superficie">
        {total === 0 ? (
          totalNaLista === 0 ? (
            <EmptyState icone="busca" {...previaVazia(teste)} />
          ) : (
            <EmptyState
              icone="busca"
              titulo="Nenhum contato com esses filtros"
              texto="Os filtros da prévia não trouxeram nenhuma linha. Tire algum para ver de novo."
            />
          )
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <div className="min-w-[940px]">
                <div
                  className={`grid ${COLUNAS} border-b border-linha px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}
                >
                  <div>
                    <ColunaOrdenavel chave="nome" {...comum}>
                      Nome
                    </ColunaOrdenavel>
                  </div>
                  <div>
                    <ColunaOrdenavel chave="empresa" {...comum}>
                      Empresa
                    </ColunaOrdenavel>
                  </div>
                  <div>Segmento</div>
                  <div>Qualidade</div>
                  <div>
                    <ColunaOrdenavel chave="score" comecaDecrescente {...comum}>
                      Score
                    </ColunaOrdenavel>
                  </div>
                  <div>Origem</div>
                  <div className="sr-only">Ações</div>
                </div>

                {linhas.map((c) => (
                  <div
                    key={c.id}
                    className={`grid ${COLUNAS} h-14 items-center border-b border-linha px-5 text-texto`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{c.nome}</div>
                      <div className="truncate text-xs text-texto-suave">
                        {c.email ?? "Sem e-mail"}
                      </div>
                    </div>
                    <div className="truncate text-texto-2">{c.empresa ?? "—"}</div>
                    <div className="truncate text-texto-2">
                      {rotuloDe(SEGMENTO_EMPRESA, c.segmento, "—")}
                    </div>
                    <div>
                      <EmailQualityBadge qualidade={c.qualidade_email as QualidadeEmail} />
                    </div>
                    <div>
                      <BarraScore score={c.score_molpay} />
                    </div>
                    <div>
                      <Tag variante={c.origem === "manual" ? "padrao" : "contorno"}>
                        {c.origem === "manual" ? "Manual" : "Filtro"}
                      </Tag>
                    </div>
                    <div className="justify-self-end">
                      <BotaoTirar
                        listaId={listaId}
                        contatoId={c.id}
                        nome={c.nome}
                        origem={c.origem}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <ul className="divide-y divide-linha md:hidden">
              {linhas.map((c) => (
                <li key={c.id} className="flex flex-col gap-2 px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-semibold">{c.nome}</span>
                    <span className="flex-none text-sm font-semibold tabular-nums text-texto-2">
                      {c.score_molpay ?? "—"}
                    </span>
                  </div>
                  <span className="text-[12.5px] text-texto-suave">
                    {c.empresa ?? "Sem empresa"}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <EmailQualityBadge qualidade={c.qualidade_email as QualidadeEmail} />
                    <Tag variante={c.origem === "manual" ? "padrao" : "contorno"}>
                      {c.origem === "manual" ? "Manual" : "Filtro"}
                    </Tag>
                    <BotaoTirar
                      listaId={listaId}
                      contatoId={c.id}
                      nome={c.nome}
                      origem={c.origem}
                    />
                  </div>
                </li>
              ))}
            </ul>

            <Paginacao
              pagina={pagina}
              porPagina={porPagina}
              total={total}
              href={href}
              nome="contatos"
            />
          </>
        )}
      </div>
    </div>
  );
}
