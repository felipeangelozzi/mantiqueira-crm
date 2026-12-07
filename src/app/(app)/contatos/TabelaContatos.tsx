import Link from "next/link";
import {
  Banner,
  Button,
  EmailQualityBadge,
  EmptyState,
  StatusBadge,
  Tag,
} from "@/components/ui";
import { Paginacao } from "@/components/listas/Paginacao";
import { listarContatos } from "@/lib/consultas/contatos";
import {
  contarFiltrosContatos,
  queryDeContatos,
  type FiltrosContatos,
} from "@/lib/filtros";
import { podeInscrever } from "@/lib/inscricao";
import {
  ORIGEM_CONSENTIMENTO,
  PAPEL_CONTATO,
  STATUS_INSCRICAO,
  rotuloDe,
  type QualidadeEmail,
  type StatusSelo,
} from "@/lib/rotulos";

/** Mesmas colunas do artboard Contatos. */
const COLUNAS = "grid-cols-[1.3fr_1.6fr_100px_1.2fr_130px] gap-3.5";

const AVISO_SEQUENCIA = "Disponível quando as sequências estiverem prontas (etapa 05)";

function SeloSequencia({ status }: { status: string | null }) {
  if (!status) {
    return <span className="text-[12.5px] text-texto-suave">Sem sequência</span>;
  }
  return status in STATUS_INSCRICAO ? (
    <StatusBadge status={status as StatusSelo} />
  ) : (
    <StatusBadge tom="neutro">{status}</StatusBadge>
  );
}

export async function TabelaContatos({ filtros }: { filtros: FiltrosContatos }) {
  const resultado = await listarContatos(filtros);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar os dados. Tente de novo em instantes."
        texto="Se continuar assim, avise quem administra o sistema."
      />
    );
  }

  const { linhas, total, pagina, porPagina } = resultado.dados;
  const comFiltro = contarFiltrosContatos(filtros) > 0;

  if (total === 0) {
    return (
      <div className="overflow-hidden rounded-card border border-linha bg-superficie">
        {comFiltro ? (
          <EmptyState
            icone="busca"
            titulo="Nenhum contato com esses filtros"
            texto="Tente um termo mais curto ou tire algum filtro."
            acao={
              <Button href="/contatos" variante="fantasma">
                Limpar filtros
              </Button>
            }
          />
        ) : (
          <EmptyState
            icone="mais"
            titulo="Nenhum contato cadastrado"
            texto="Use o botão “+ Contato” no topo, ou cadastre pelo detalhe de uma empresa."
          />
        )}
      </div>
    );
  }

  const href = (p: number) => `/contatos${queryDeContatos({ ...filtros, pagina: p })}`;

  return (
    <div className="overflow-hidden rounded-card border border-linha bg-superficie">
      <div className="hidden overflow-x-auto md:block">
        <div className="min-w-[780px]">
          <div
            className={`grid ${COLUNAS} border-b border-linha px-[18px] py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}
          >
            <div>Contato</div>
            <div>E-mail</div>
            <div>Papel</div>
            <div>Consentimento</div>
            <div>Sequência</div>
          </div>

          {linhas.map((c) => {
            const inscricao = podeInscrever(c);
            return (
              <div
                key={c.id}
                className={`grid ${COLUNAS} min-h-[60px] items-center border-b border-linha px-[18px] py-2.5`}
              >
                <div className="min-w-0">
                  {/* O nome abre o contato; a empresa continua link próprio. */}
                  <Link
                    href={`/contatos/${c.id}`}
                    className="block truncate font-semibold text-texto no-underline hover:underline focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
                  >
                    {c.nome_completo?.trim() || c.email || "Sem nome"}
                  </Link>
                  {c.empresa_id ? (
                    <Link
                      href={`/empresas/${c.empresa_id}`}
                      className="block truncate text-xs text-texto-suave underline-offset-4 hover:text-acento hover:underline"
                    >
                      {c.empresa}
                    </Link>
                  ) : (
                    <span className="block truncate text-xs text-texto-suave">
                      Sem empresa
                    </span>
                  )}
                </div>

                <div className="flex min-w-0 flex-col items-start gap-1">
                  <span className="max-w-full truncate text-[13px] text-texto-2">
                    {c.email ?? "Sem e-mail"}
                  </span>
                  <EmailQualityBadge
                    qualidade={(c.qualidade_email ?? "nao_avaliado") as QualidadeEmail}
                  />
                </div>

                <div>
                  <Tag variante="contorno">{rotuloDe(PAPEL_CONTATO, c.papel, "—")}</Tag>
                </div>

                <div className="truncate text-[12.5px] text-texto-2">
                  {rotuloDe(ORIGEM_CONSENTIMENTO, c.origem_consentimento, "—")}
                </div>

                <div className="flex flex-col items-start gap-1">
                  {c.descadastrado ? (
                    <StatusBadge status="descadastrou" />
                  ) : (
                    <SeloSequencia status={c.ultima_inscricao_status} />
                  )}
                  {!inscricao.pode ? (
                    <span className="text-[11px] text-texto-suave">Não pode inscrever</span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Celular: cartões empilhados. */}
      <ul className="divide-y divide-linha md:hidden">
        {linhas.map((c) => (
          <li key={c.id} className="flex flex-col gap-2 px-4 py-3.5">
            <Link
              href={`/contatos/${c.id}`}
              className="font-semibold text-texto no-underline focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
            >
              {c.nome_completo?.trim() || c.email || "Sem nome"}
            </Link>
            {c.empresa_id ? (
              <Link
                href={`/empresas/${c.empresa_id}`}
                className="text-[12.5px] text-texto-suave underline-offset-4"
              >
                {c.empresa}
              </Link>
            ) : (
              <span className="text-[12.5px] text-texto-suave">
                {c.cidade ? `${c.cidade}, ${c.uf ?? ""}` : "Sem empresa"}
              </span>
            )}
            <span className="break-all text-[12.5px] text-texto-2">
              {c.email ?? "Sem e-mail"}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <EmailQualityBadge
                qualidade={(c.qualidade_email ?? "nao_avaliado") as QualidadeEmail}
              />
              {c.descadastrado ? (
                <StatusBadge status="descadastrou" />
              ) : (
                <SeloSequencia status={c.ultima_inscricao_status} />
              )}
            </div>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linha">
        <span className="px-5 py-3 text-[12.5px] text-texto-suave" title={AVISO_SEQUENCIA}>
          A inscrição em sequência chega na etapa 05.
        </span>
      </div>

      <Paginacao
        pagina={pagina}
        porPagina={porPagina}
        total={total}
        href={href}
        nome="contatos"
      />
    </div>
  );
}
