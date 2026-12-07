"use client";

import { useSyncExternalStore } from "react";
import { Segmented } from "@/components/ui";
import type { FiltrosInscricoes } from "@/lib/filtros";
import type {
  InscricaoDaConsulta,
  RespostaDaInscricao,
} from "@/lib/consultas/sequencias";
import { Funil } from "./Funil";
import { TabelaInscricoes } from "./TabelaInscricoes";

type Visao = "funil" | "lista";

const CHAVE = "orbita:inscricoes:visao";

/** Evento próprio: o "storage" do navegador só avisa as outras abas. */
const MUDOU = "orbita:visao-das-inscricoes";

function lerEscolha(): Visao {
  try {
    const guardada = window.localStorage.getItem(CHAVE);
    return guardada === "funil" || guardada === "lista" ? guardada : "funil";
  } catch {
    // Navegador anônimo ou armazenamento bloqueado: o padrão resolve.
    return "funil";
  }
}

function assinar(aoMudar: () => void) {
  window.addEventListener(MUDOU, aoMudar);
  window.addEventListener("storage", aoMudar);
  return () => {
    window.removeEventListener(MUDOU, aoMudar);
    window.removeEventListener("storage", aoMudar);
  };
}

/** No servidor não existe localStorage: a Lista é o que sai no HTML. */
function noServidor(): Visao {
  return "lista";
}

export interface VisoesProps {
  sequenciaId: string;
  etapas: { assunto: string; tipo_envio: string }[];
  linhas: InscricaoDaConsulta[];
  respostas: Record<string, RespostaDaInscricao>;
  /** Página atual da Lista, já paginada no servidor. */
  pagina: InscricaoDaConsulta[];
  total: number;
  numeroDaPagina: number;
  porPagina: number;
  filtros: FiltrosInscricoes;
  comFiltro: boolean;
  hrefDaLista: string;
}

/**
 * Funil ou Lista, com a mesma busca e os mesmos filtros. A escolha fica
 * guardada no navegador, então quem prefere uma das duas não precisa escolher
 * de novo a cada visita.
 */
export function Visoes(props: VisoesProps) {
  // O servidor renderiza a Lista e o navegador assume a escolha guardada. Com
  // useSyncExternalStore a troca não passa por efeito nem quebra a hidratação.
  const visao = useSyncExternalStore(assinar, lerEscolha, noServidor);

  function escolher(nova: Visao) {
    try {
      window.localStorage.setItem(CHAVE, nova);
    } catch {
      // Não poder guardar a preferência não pode quebrar a troca de visão.
    }
    window.dispatchEvent(new Event(MUDOU));
  }

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        rotulo="Como ver as inscrições"
        valor={visao}
        onChange={(v) => escolher(v as Visao)}
        opcoes={[
          { valor: "funil", rotulo: "Funil" },
          { valor: "lista", rotulo: "Lista" },
        ]}
      />

      {visao === "funil" ? (
        <Funil
          sequenciaId={props.sequenciaId}
          etapas={props.etapas}
          linhas={props.linhas}
          respostas={props.respostas}
          hrefDaLista={props.hrefDaLista}
        />
      ) : (
        <TabelaInscricoes
          sequenciaId={props.sequenciaId}
          linhas={props.pagina}
          total={props.total}
          pagina={props.numeroDaPagina}
          porPagina={props.porPagina}
          etapas={props.etapas.length}
          filtros={props.filtros}
          comFiltro={props.comFiltro}
        />
      )}
    </div>
  );
}
