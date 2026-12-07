import { notFound, redirect } from "next/navigation";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { BotaoExportar } from "@/components/listas/Ordem";
import { Banner, StatusBadge, Tag } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import {
  buscarSequencia,
  dadosDoFunil,
  listarInscricoes,
} from "@/lib/consultas/sequencias";
import {
  contarFiltrosInscricoes,
  lerFiltrosInscricoes,
  queryDeInscricoes,
} from "@/lib/filtros";
import { STATUS_SEQUENCIA, rotuloDe } from "@/lib/rotulos";
import { abreNoEditor } from "@/lib/sequencia";
import { AcoesDaSequencia } from "./AcoesDaSequencia";
import { FiltrosDasInscricoes } from "./FiltrosInscricoes";
import { Visoes } from "./Visoes";

export const metadata = { title: "Sequência · CRM Mantiqueira" };

export default async function PaginaDaSequencia({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, busca] = await Promise.all([params, searchParams]);
  const filtros = lerFiltrosInscricoes(busca);

  const [{ envio, iniciais, tema, comErro }, detalhe] = await Promise.all([
    contextoApp(),
    buscarSequencia(id),
  ]);

  if (detalhe.situacao === "erro") {
    return (
      <>
        <CabecalhoPagina titulo="Sequência" envio={envio} iniciais={iniciais} tema={tema} />
        <AvisosGlobais envio={envio} comErro />
        <Banner
          tom="erro"
          titulo="Não foi possível carregar a sequência."
          texto="Tente de novo em instantes."
        />
      </>
    );
  }

  if (detalhe.dados === null) notFound();

  const { sequencia, passos, lista, conta, inscritos } = detalhe.dados;

  if (abreNoEditor(sequencia.status, inscritos)) {
    redirect(`/sequencias/${id}/editar`);
  }

  // A Lista pagina no servidor; o funil usa tudo que passou nos filtros. As
  // duas consultas não dependem uma da outra.
  const [resultado, funil] = await Promise.all([
    listarInscricoes(id, filtros, passos.length),
    dadosDoFunil(id, filtros),
  ]);

  const tomDoStatus =
    sequencia.status in STATUS_SEQUENCIA
      ? STATUS_SEQUENCIA[sequencia.status as keyof typeof STATUS_SEQUENCIA].tom
      : "neutro";

  return (
    <>
      <CabecalhoPagina
        titulo={sequencia.nome}
        subtitulo="Sequências"
        envio={envio}
        iniciais={iniciais}
        tema={tema}
        acoes={
          <>
            <BotaoExportar
              href={`/sequencias/${id}/inscricoes/exportar${queryDeInscricoes(filtros)}`}
              desabilitado={
                resultado.situacao === "ok" ? resultado.dados.total === 0 : true
              }
            />
            <AcoesDaSequencia
              id={id}
              status={sequencia.status}
              nome={sequencia.nome}
            />
          </>
        }
      />

      {/* Status, lista e conta: o contexto da sequência, sem poluir o título. */}
      <div className="-mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] text-texto-suave">
        <StatusBadge tom={tomDoStatus}>
          {rotuloDe(STATUS_SEQUENCIA, sequencia.status, "—")}
        </StatusBadge>
        <span>
          Lista{" "}
          {lista ? (
            <a href={`/listas/${lista.id}`} className="text-texto-2">
              {lista.nome}
            </a>
          ) : (
            "não escolhida"
          )}
        </span>
        {lista?.teste ? <Tag>Lista de teste</Tag> : null}
        <span>Conta {conta?.email ?? "não conectada"}</span>
        <span>
          {passos.length} etapa{passos.length === 1 ? "" : "s"}
        </span>
      </div>

      <AvisosGlobais envio={envio} comErro={comErro} />

      {resultado.situacao === "erro" ? (
        <Banner
          tom="erro"
          titulo="Não foi possível carregar as inscrições."
          texto="Tente de novo em instantes. Se continuar assim, avise quem administra o sistema."
        />
      ) : (
        <>
          <FiltrosDasInscricoes
            sequenciaId={id}
            filtros={filtros}
            etapas={passos.length}
            contagens={resultado.dados.contagens}
          />

          <Visoes
            sequenciaId={id}
            etapas={passos.map((p) => ({
              assunto: p.assunto,
              tipo_envio: p.tipo_envio,
            }))}
            linhas={funil.situacao === "ok" ? funil.dados.linhas : []}
            respostas={funil.situacao === "ok" ? funil.dados.respostas : {}}
            pagina={resultado.dados.linhas}
            total={resultado.dados.total}
            numeroDaPagina={resultado.dados.pagina}
            porPagina={resultado.dados.porPagina}
            filtros={filtros}
            comFiltro={contarFiltrosInscricoes(filtros) > 0}
            hrefDaLista={`/sequencias/${id}${queryDeInscricoes(filtros)}`}
          />
        </>
      )}
    </>
  );
}
