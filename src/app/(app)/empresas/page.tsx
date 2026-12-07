import { Suspense } from "react";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { EsqueletoDeLista } from "@/components/listas/Paginacao";
import { BotaoExportar } from "@/components/listas/Ordem";
import { contextoApp } from "@/lib/contextoApp";
import { podeEditar, somenteLeitura } from "@/lib/permissoes";
import { SeloSomenteLeitura } from "@/components/ui";
import { lotesExistentes, opcoesDeFiltro } from "@/lib/consultas/empresas";
import {
  contarFiltrosEmpresas,
  lerFiltrosEmpresas,
  queryDeEmpresas,
} from "@/lib/filtros";
import { FormularioEmpresa } from "../contatos/FormularioEmpresa";
import { FiltrosEmpresas } from "./FiltrosEmpresas";
import { TabelaEmpresas } from "./TabelaEmpresas";

export const metadata = { title: "Empresas · CRM Mantiqueira" };

export default async function PaginaEmpresas({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filtros = lerFiltrosEmpresas(params);

  const [{ envio, iniciais, tema, comErro, permissoes }, opcoes, lotes] = await Promise.all([
    contextoApp(),
    opcoesDeFiltro(),
    lotesExistentes(),
  ]);

  const comFiltro = contarFiltrosEmpresas(filtros) > 0;

  return (
    <>
      <CabecalhoPagina
        titulo="Empresas"
        subtitulo={comFiltro ? "Resultado dos filtros atuais" : undefined}
        envio={envio}
        iniciais={iniciais}
        tema={tema}
        selo={somenteLeitura(permissoes, "empresas") ? <SeloSomenteLeitura /> : null}
        acoes={
          <div className="flex flex-wrap items-center gap-2">
            <BotaoExportar href={`/empresas/exportar${queryDeEmpresas(filtros)}`} />
            {podeEditar(permissoes, "empresas") ? (
              <FormularioEmpresa lotes={lotes} faixas={opcoes.faixas} />
            ) : null}
          </div>
        }
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      <FiltrosEmpresas filtros={filtros} opcoes={opcoes} />

      {/* A chave refaz o Suspense a cada mudança de filtro, para o esqueleto
          aparecer em vez da lista anterior congelada. */}
      <Suspense
        key={JSON.stringify(filtros)}
        fallback={<EsqueletoDeLista linhas={10} colunas={4} />}
      >
        <TabelaEmpresas filtros={filtros} />
      </Suspense>
    </>
  );
}
