import type { ReactNode } from "react";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { EmptyState } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";

/** Data por extenso, como no cabeçalho das telas de referência: "Terça, 13 de outubro". */
export function dataDeHoje(quando = new Date()) {
  const texto = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  })
    .format(quando)
    .replace("-feira", "");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export interface PaginaEmBreveProps {
  titulo: string;
  subtitulo?: ReactNode;
  etapa: string;
  texto: string;
  /** A faixa de limite diário só aparece na tela Hoje. */
  mostrarLimite?: boolean;
}

/**
 * Casca das telas que chegam nas etapas 03 a 06. Já traz o cabeçalho, as faixas
 * globais e o espaçamento certos, então cada etapa só troca o miolo.
 */
export async function PaginaEmBreve({
  titulo,
  subtitulo,
  etapa,
  texto,
  mostrarLimite,
}: PaginaEmBreveProps) {
  const { envio, iniciais, tema, comErro } = await contextoApp();

  return (
    <>
      <CabecalhoPagina
        titulo={titulo}
        subtitulo={subtitulo}
        envio={envio}
        iniciais={iniciais}
        tema={tema}
      />
      <AvisosGlobais envio={envio} mostrarLimite={mostrarLimite} comErro={comErro} />
      <EmptyState icone="relogio" titulo={`${titulo} chega na etapa ${etapa}`} texto={texto} />
    </>
  );
}
