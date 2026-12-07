import { Suspense } from "react";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { EsqueletoDeLista } from "@/components/listas/Paginacao";
import { BotaoExportar } from "@/components/listas/Ordem";
import { contextoApp } from "@/lib/contextoApp";
import { somenteLeitura } from "@/lib/permissoes";
import { SeloSomenteLeitura } from "@/components/ui";
import { opcoesDeNegocios } from "@/lib/consultas/negocios";
import { getTiposTarefa } from "@/lib/consultas/tiposTarefa";
import {
  contarFiltrosTarefas,
  lerFiltrosTarefas,
  queryDeTarefas,
} from "@/lib/filtros";
import { FiltrosTarefas } from "./FiltrosTarefas";
import { TabelaTarefas } from "./TabelaTarefas";

export const metadata = { title: "Tarefas · CRM Mantiqueira" };

/**
 * Consulta das tarefas em aberto. Tarefa concluída deixa de ser tarefa e vira
 * histórico do negócio, então ela não entra aqui (BIBLIA.md, seção 5).
 */
export default async function PaginaTarefas({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filtros = lerFiltrosTarefas(params);

  const [{ envio, iniciais, tema, comErro, membro, permissoes }, opcoes, tiposDeTarefa] =
    await Promise.all([contextoApp(), opcoesDeNegocios(), getTiposTarefa()]);

  const meuId = membro?.userId ?? null;
  const comFiltro = contarFiltrosTarefas(filtros) > 0;

  return (
    <>
      <CabecalhoPagina
        titulo="Tarefas"
        subtitulo={
          comFiltro
            ? "Resultado dos filtros atuais"
            : "Tudo que está em aberto, em todos os negócios"
        }
        selo={somenteLeitura(permissoes, "tarefas") ? <SeloSomenteLeitura /> : null}
        acoes={<BotaoExportar href={`/tarefas/exportar${queryDeTarefas(filtros)}`} />}
        envio={envio}
        iniciais={iniciais}
        tema={tema}
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      <FiltrosTarefas
        filtros={filtros}
        funis={opcoes.funis}
        responsaveis={opcoes.responsaveis}
        tipos={tiposDeTarefa}
        meuId={meuId}
      />

      {/* A chave refaz o Suspense a cada mudança de filtro, para o esqueleto
          aparecer em vez da lista anterior congelada. */}
      <Suspense
        key={JSON.stringify(filtros)}
        fallback={<EsqueletoDeLista linhas={8} colunas={5} />}
      >
        <TabelaTarefas filtros={filtros} meuId={meuId} />
      </Suspense>
    </>
  );
}
