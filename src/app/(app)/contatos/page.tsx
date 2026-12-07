import { Suspense } from "react";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { EsqueletoDeLista } from "@/components/listas/Paginacao";
import { BotaoExportar } from "@/components/listas/Ordem";
import { Button } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { podeEditar, somenteLeitura } from "@/lib/permissoes";
import { SeloSomenteLeitura } from "@/components/ui";
import { contagemPorQualidade, opcoesDeContatos } from "@/lib/consultas/contatos";
import { lotesExistentes, opcoesDeFiltro } from "@/lib/consultas/empresas";
import { lerFiltrosContatos, queryDeContatos } from "@/lib/filtros";
import { FiltrosContatos } from "./FiltrosContatos";
import { FormularioContato } from "./FormularioContato";
import { TabelaContatos } from "./TabelaContatos";

export const metadata = { title: "Contatos · CRM Mantiqueira" };

const AVISO_SEQUENCIA = "Disponível quando as sequências estiverem prontas (etapa 05)";

export default async function PaginaContatos({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filtros = lerFiltrosContatos(params);

  const [
    { envio, iniciais, tema, comErro, permissoes },
    contagem,
    opcoes,
    opcoesEmpresa,
    lotes,
  ] =
    await Promise.all([
      contextoApp(),
      contagemPorQualidade(),
      opcoesDeContatos(),
      opcoesDeFiltro(),
      lotesExistentes(),
    ]);

  return (
    <>
      <CabecalhoPagina
        titulo="Contatos"
        subtitulo={contagem.todos ? `${contagem.todos} contatos` : undefined}
        envio={envio}
        iniciais={iniciais}
        tema={tema}
        acoes={
          <div className="flex flex-wrap items-center gap-2">
            <BotaoExportar href={`/contatos/exportar${queryDeContatos(filtros)}`} />
            {/* Fica no lugar do design, desabilitado, até a etapa 05. */}
            <span title={AVISO_SEQUENCIA}>
              <Button icone="enviar" disabled>
                Inscrever em sequência
              </Button>
            </span>
            {podeEditar(permissoes, "contatos") ? (
              <FormularioContato lotes={lotes} faixas={opcoesEmpresa.faixas} />
            ) : null}
          </div>
        }
        selo={somenteLeitura(permissoes, "contatos") ? <SeloSomenteLeitura /> : null}
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      <FiltrosContatos filtros={filtros} ufs={opcoes.ufs} contagem={contagem} />

      <Suspense
        key={JSON.stringify(filtros)}
        fallback={<EsqueletoDeLista linhas={10} colunas={4} />}
      >
        <TabelaContatos filtros={filtros} />
      </Suspense>
    </>
  );
}
