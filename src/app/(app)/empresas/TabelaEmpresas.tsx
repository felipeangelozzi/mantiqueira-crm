import Link from "next/link";
import {
  Banner,
  Button,
  EmptyState,
  LogoEmpresa,
  StatusBadge,
} from "@/components/ui";
import { BarraScore, Paginacao, SeloLote } from "@/components/listas/Paginacao";
import { listarEmpresas } from "@/lib/consultas/empresas";
import { ultimaAtividade } from "@/lib/datas";
import { queryDeEmpresas, contarFiltrosEmpresas, type FiltrosEmpresas } from "@/lib/filtros";
import { ESTAGIO_EMPRESA, SEGMENTO_EMPRESA, rotuloDe } from "@/lib/rotulos";

/** Mesmas colunas do artboard Empresas. */
const COLUNAS =
  "grid-cols-[2.1fr_1.3fr_44px_1.15fr_56px_150px_150px_74px_1fr] gap-4";

function tomDoEstagio(estagio: string | null) {
  return estagio && estagio in ESTAGIO_EMPRESA
    ? ESTAGIO_EMPRESA[estagio as keyof typeof ESTAGIO_EMPRESA].tom
    : "neutro";
}

export async function TabelaEmpresas({ filtros }: { filtros: FiltrosEmpresas }) {
  const resultado = await listarEmpresas(filtros);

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
  const comFiltro = contarFiltrosEmpresas(filtros) > 0;

  if (total === 0) {
    return (
      <div className="overflow-hidden rounded-card border border-linha bg-superficie">
        {comFiltro ? (
          <EmptyState
            icone="busca"
            titulo="Nenhuma empresa com esses filtros"
            texto="Tente um termo mais curto ou tire algum filtro."
            acao={
              <Button href="/empresas" variante="fantasma">
                Limpar filtros
              </Button>
            }
          />
        ) : (
          <EmptyState
            icone="mais"
            titulo="Nenhuma empresa cadastrada"
            texto="As empresas aparecem aqui assim que entrarem no banco."
          />
        )}
      </div>
    );
  }

  const href = (p: number) => `/empresas${queryDeEmpresas({ ...filtros, pagina: p })}`;

  return (
    <div className="overflow-hidden rounded-card border border-linha bg-superficie">
      {/* Desktop: tabela. */}
      <div className="hidden overflow-x-auto md:block">
        <div className="min-w-[1040px]">
          <div
            className={`grid ${COLUNAS} border-b border-linha px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}
          >
            <div>Empresa</div>
            <div>Segmento</div>
            <div>UF</div>
            <div>Faturamento</div>
            <div>Lote</div>
            <div>Estágio</div>
            <div>Score molPay</div>
            <div>Contatos</div>
            <div>Última atividade</div>
          </div>

          {linhas.map((e) => (
            <Link
              key={e.id}
              href={`/empresas/${e.id}`}
              className={`grid ${COLUNAS} h-14 items-center border-b border-linha px-5 text-texto no-underline hover:bg-superficie-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <LogoEmpresa empresa={e} tamanho={32} />
                <div className="min-w-0">
                  <div className="truncate font-semibold">{e.nome}</div>
                  <div className="truncate text-xs text-texto-suave tabular-nums">
                    {e.cnpj ?? "Sem CNPJ"}
                  </div>
                </div>
              </div>
              <div className="truncate text-texto-2">
                {rotuloDe(SEGMENTO_EMPRESA, e.segmento, "—")}
              </div>
              <div className="text-texto-2">{e.uf ?? "—"}</div>
              <div className="whitespace-nowrap text-texto-2">
                {e.faixa_faturamento ?? "—"}
              </div>
              <div>
                <SeloLote lote={e.lote_grupo} />
              </div>
              <div>
                <StatusBadge tom={tomDoEstagio(e.estagio)}>
                  {rotuloDe(ESTAGIO_EMPRESA, e.estagio, "—")}
                </StatusBadge>
              </div>
              <div>
                <BarraScore score={e.score_molpay} />
              </div>
              <div className="text-texto-2 tabular-nums">{e.qtd_contatos ?? 0}</div>
              <div className="truncate text-[12.5px] text-texto-suave">
                {ultimaAtividade(e.ultima_atividade_em)}
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Celular: cartões empilhados. */}
      <ul className="divide-y divide-linha md:hidden">
        {linhas.map((e) => (
          <li key={e.id}>
            <Link
              href={`/empresas/${e.id}`}
              className="flex min-h-toque flex-col gap-2 px-4 py-3.5 no-underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-semibold text-texto">{e.nome}</span>
                <span className="flex-none text-sm font-semibold tabular-nums text-texto-2">
                  {e.score_molpay ?? "—"}
                </span>
              </div>
              <span className="text-[12.5px] text-texto-suave">
                {[e.cidade, e.uf].filter(Boolean).join(", ") || "Sem cidade"} ·{" "}
                {e.qtd_contatos ?? 0} contato{(e.qtd_contatos ?? 0) === 1 ? "" : "s"}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tom={tomDoEstagio(e.estagio)}>
                  {rotuloDe(ESTAGIO_EMPRESA, e.estagio, "—")}
                </StatusBadge>
                <SeloLote lote={e.lote_grupo} />
                <span className="text-xs text-texto-suave">
                  {ultimaAtividade(e.ultima_atividade_em)}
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
        nome="empresas"
      />
    </div>
  );
}
