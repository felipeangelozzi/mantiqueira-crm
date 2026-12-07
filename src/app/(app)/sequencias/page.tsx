import { Suspense } from "react";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { EsqueletoDeLista } from "@/components/listas/Paginacao";
import { BotaoExportar } from "@/components/listas/Ordem";
import { Button } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { podeEditar, somenteLeitura } from "@/lib/permissoes";
import { SeloSomenteLeitura } from "@/components/ui";
import { listasParaSeletor } from "@/lib/consultas/listas";
import { lerFiltrosSequencias, queryDeSequencias } from "@/lib/filtros";
import { EsqueletoCartao } from "@/components/layout/EsqueletoPagina";
import { FiltrosSequencias } from "./FiltrosSequencias";
import { TabelaSequencias } from "./TabelaSequencias";
import { PainelDeEnvios } from "./painel/PainelDeEnvios";

export const metadata = { title: "Sequências · CRM Mantiqueira" };

export default async function PaginaSequencias({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filtros = lerFiltrosSequencias(params);

  const [{ envio, iniciais, tema, comErro, permissoes, membro }, listas] =
    await Promise.all([contextoApp(), listasParaSeletor()]);

  return (
    <>
      <CabecalhoPagina
        titulo="Sequências"
        subtitulo="Cada sequência é um funil de etapas, ativado para uma lista."
        envio={envio}
        iniciais={iniciais}
        tema={tema}
        selo={somenteLeitura(permissoes, "sequencias") ? <SeloSomenteLeitura /> : null}
        acoes={
          <>
            <BotaoExportar href={`/sequencias/exportar${queryDeSequencias(filtros)}`} />
            {podeEditar(permissoes, "sequencias") ? (
              <Button href="/sequencias/nova" variante="primario" icone="mais">
                Nova sequência
              </Button>
            ) : null}
          </>
        }
      />
      <AvisosGlobais envio={envio} mostrarLimite comErro={comErro} />

      {/*
        O painel de envios, que até a ADM-66 era a tela Hoje inteira. Ele é o
        dashboard desta função: o que saiu, o que falta, o que travou e o que
        precisa de confirmação. Fica acima da lista porque é o que se olha
        todo dia; a lista é para quando se vai mexer numa sequência.
      */}
      <Suspense fallback={<EsqueletoCartao altura={360} />}>
        <PainelDeEnvios
          meuId={membro?.userId ?? null}
          envio={envio}
          superAdmin={permissoes.superAdmin}
        />
      </Suspense>

      <h2 className="t-rotulo pt-2 text-texto-suave">Sequências</h2>

      <FiltrosSequencias filtros={filtros} listas={listas} />

      <Suspense
        key={JSON.stringify(filtros)}
        fallback={<EsqueletoDeLista linhas={5} colunas={6} />}
      >
        <TabelaSequencias filtros={filtros} />
      </Suspense>
    </>
  );
}
