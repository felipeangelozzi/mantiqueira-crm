import { Suspense } from "react";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { EsqueletoDeLista } from "@/components/listas/Paginacao";
import { BotaoExportar } from "@/components/listas/Ordem";
import { contextoApp } from "@/lib/contextoApp";
import { somenteLeitura } from "@/lib/permissoes";
import { SeloSomenteLeitura } from "@/components/ui";
import { opcoesDeNegocios } from "@/lib/consultas/negocios";
import {
  contarFiltrosPropostas,
  lerFiltrosPropostas,
  queryDePropostas,
} from "@/lib/filtros";
import { FiltrosPropostas } from "./FiltrosPropostas";
import { TabelaPropostas } from "./TabelaPropostas";

export const metadata = { title: "Propostas · CRM Mantiqueira" };

/**
 * Consulta das propostas. A proposta nasce no negócio, pelo botão "Gerar
 * proposta": não há "+ Proposta" aqui, porque sem negócio não há o que
 * propor (ADM-36, seção 3).
 */
export default async function PaginaPropostas({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filtros = lerFiltrosPropostas(params);

  const [{ envio, iniciais, tema, comErro, membro, permissoes }, opcoes] = await Promise.all([
    contextoApp(),
    opcoesDeNegocios(),
  ]);

  const meuId = membro?.userId ?? null;
  const comFiltro = contarFiltrosPropostas(filtros) > 0;

  return (
    <>
      <CabecalhoPagina
        titulo="Propostas"
        subtitulo={
          comFiltro
            ? "Resultado dos filtros atuais"
            : "As propostas geradas a partir dos negócios"
        }
        selo={somenteLeitura(permissoes, "propostas") ? <SeloSomenteLeitura /> : null}
        acoes={
          <BotaoExportar href={`/propostas/exportar${queryDePropostas(filtros)}`} />
        }
        envio={envio}
        iniciais={iniciais}
        tema={tema}
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      <FiltrosPropostas
        filtros={filtros}
        autores={opcoes.responsaveis}
        meuId={meuId}
      />

      {/* A chave refaz o Suspense a cada mudança de filtro, para o esqueleto
          aparecer em vez da lista anterior congelada. */}
      <Suspense
        key={JSON.stringify(filtros)}
        fallback={<EsqueletoDeLista linhas={8} colunas={6} />}
      >
        <TabelaPropostas filtros={filtros} meuId={meuId} />
      </Suspense>
    </>
  );
}
