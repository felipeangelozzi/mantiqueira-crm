import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { EsqueletoDeLista } from "@/components/listas/Paginacao";
import { Button, Tag } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { buscarLista, lotesDisponiveis } from "@/lib/consultas/listas";
import { lerFiltrosPrevia } from "@/lib/filtros";
import { AcoesDaLista } from "../AcoesDaLista";
import { EditorLista } from "../EditorLista";
import { PreviaDaLista } from "./PreviaDaLista";

export const metadata = { title: "Lista · CRM Mantiqueira" };

export default async function PaginaDaLista({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, busca] = await Promise.all([params, searchParams]);
  const filtros = lerFiltrosPrevia(busca);

  const [{ envio, iniciais, tema, comErro }, resultado, lotes] = await Promise.all([
    contextoApp(),
    buscarLista(id),
    lotesDisponiveis(),
  ]);

  if (resultado.situacao === "erro") {
    return (
      <>
        <CabecalhoPagina
          titulo="Lista"
          envio={envio}
          iniciais={iniciais}
          tema={tema}
        />
        <AvisosGlobais envio={envio} comErro />
      </>
    );
  }

  if (resultado.dados === null) notFound();

  const { lista, manuais, usos } = resultado.dados;

  return (
    <>
      <CabecalhoPagina
        titulo={lista.nome}
        subtitulo={
          <span className="flex flex-wrap items-center gap-2">
            Listas
            {lista.ativa ? null : <Tag>Inativa</Tag>}
            {lista.teste ? <Tag>Lista de teste</Tag> : null}
            {usos.length ? (
              <span className="text-texto-suave">
                Usada por {usos.map((u) => u.nome).join(", ")}
              </span>
            ) : null}
          </span>
        }
        envio={envio}
        iniciais={iniciais}
        tema={tema}
        acoes={
          <>
            <AcoesDaLista
              listaId={lista.id}
              nome={lista.nome}
              ativa={lista.ativa}
              sequenciasAtivas={usos
                .filter((u) => u.status === "ativa")
                .map((u) => ({ id: u.id, nome: u.nome }))}
            />
            <Button href="/listas" variante="secundario">
              Voltar para listas
            </Button>
          </>
        }
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <EditorLista
          id={lista.id}
          inicial={{
            nome: lista.nome,
            teste: lista.teste,
            segmentos: lista.segmentos ?? [],
            lotes: lista.lotes ?? [],
            qualidades: lista.qualidades ?? [],
            scoreMinimo: lista.score_minimo,
          }}
          manuais={manuais}
          usos={usos}
          lotes={lotes}
        />

        <Suspense
          key={JSON.stringify(filtros)}
          fallback={<EsqueletoDeLista linhas={8} colunas={5} />}
        >
          <PreviaDaLista listaId={lista.id} filtros={filtros} teste={lista.teste} />
        </Suspense>
      </div>
    </>
  );
}
