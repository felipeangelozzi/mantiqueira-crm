import { Suspense } from "react";
import Link from "next/link";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { AreaSemAcesso } from "@/components/layout/AreaSemAcesso";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { EsqueletoCartao } from "@/components/layout/EsqueletoPagina";
import { BotaoExportar } from "@/components/listas/Ordem";
import { contextoApp } from "@/lib/contextoApp";
import { buscarRecado } from "@/lib/consultas/recados";
import { lerFiltrosRecados, queryDeRecados } from "@/lib/filtros";
import { EditorRecado } from "./EditorRecado";
import { FiltrosRecados } from "./FiltrosRecados";
import { TabelaRecados } from "./TabelaRecados";

export const metadata = { title: "Recados · CRM Mantiqueira" };

/**
 * Configurações > Recados (ADM-66).
 *
 * Página própria, pelo mesmo motivo de Acessos: ela tem editor e lista, e
 * empilhar isso dentro da barra de abas de Configurações daria dois níveis
 * de navegação na mesma tela.
 *
 * Exclusiva do Super Admin, porque recado é comunicação dele para o time.
 * A trava é o banco: a policy de escrita de `recados` só aceita Super
 * Admin, e a de leitura entrega aos outros apenas o que está vigente.
 */
export default async function PaginaRecados({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filtros = lerFiltrosRecados(params);
  const editarId = (Array.isArray(params.editar) ? params.editar[0] : params.editar) ?? "";

  const { envio, iniciais, tema, comErro, permissoes } = await contextoApp();

  const cabecalho = (
    <CabecalhoPagina
      titulo="Recados"
      subtitulo={
        <Link
          href="/configuracoes"
          className="text-texto-suave no-underline hover:text-texto"
        >
          ← Configurações
        </Link>
      }
      envio={envio}
      iniciais={iniciais}
      tema={tema}
      acoes={
        permissoes.superAdmin ? (
          <BotaoExportar
            href={`/configuracoes/recados/exportar${queryDeRecados(filtros)}`}
          />
        ) : null
      }
    />
  );

  if (!permissoes.superAdmin) {
    return (
      <>
        {cabecalho}
        <AreaSemAcesso area="Recados" />
      </>
    );
  }

  const emEdicao = editarId ? await buscarRecado(editarId) : null;

  return (
    <>
      {cabecalho}
      <AvisosGlobais envio={envio} comErro={comErro} dentroDeConfiguracoes />

      <p className="max-w-[560px] text-[13px] text-texto-suave">
        O recado aparece na faixa do topo da tela Hoje, para todo mundo, durante
        o período que você escolher. Fora dele, some sozinho. Quem não quiser
        mais ver um recado pode dispensá-lo, e isso vale só para a pessoa, a não
        ser que ele esteja fixado.
      </p>

      <EditorRecado recado={emEdicao} />

      <FiltrosRecados filtros={filtros} />

      <Suspense
        key={JSON.stringify(filtros)}
        fallback={<EsqueletoCartao altura={280} />}
      >
        <TabelaRecados filtros={filtros} editando={emEdicao?.id ?? null} />
      </Suspense>
    </>
  );
}
