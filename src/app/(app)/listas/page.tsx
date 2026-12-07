import { Suspense } from "react";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { EsqueletoDeLista } from "@/components/listas/Paginacao";
import { BotaoExportar } from "@/components/listas/Ordem";
import { Button } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { podeEditar, somenteLeitura } from "@/lib/permissoes";
import { SeloSomenteLeitura } from "@/components/ui";
import { lerFiltrosListas, queryDeListas } from "@/lib/filtros";
import { FiltrosListas } from "./FiltrosListas";
import { TabelaListas } from "./TabelaListas";

export const metadata = { title: "Listas · CRM Mantiqueira" };

export default async function PaginaListas({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filtros = lerFiltrosListas(params);
  const { envio, iniciais, tema, comErro, permissoes } = await contextoApp();

  return (
    <>
      <CabecalhoPagina
        titulo="Listas"
        subtitulo="Quem recebe cada sequência. A lista é viva: quem passa a bater nos filtros entra sozinho."
        envio={envio}
        iniciais={iniciais}
        tema={tema}
        selo={somenteLeitura(permissoes, "listas") ? <SeloSomenteLeitura /> : null}
        acoes={
          <>
            <BotaoExportar href={`/listas/exportar${queryDeListas(filtros)}`} />
            {podeEditar(permissoes, "listas") ? (
              <Button href="/listas/nova" variante="primario" icone="mais">
                Nova lista
              </Button>
            ) : null}
          </>
        }
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      <FiltrosListas filtros={filtros} />

      <Suspense
        key={JSON.stringify(filtros)}
        fallback={<EsqueletoDeLista linhas={6} colunas={5} />}
      >
        <TabelaListas filtros={filtros} />
      </Suspense>
    </>
  );
}
