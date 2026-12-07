"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Icone } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { NegocioEmAtencao } from "@/lib/consultas/painelHoje";

export interface NegociosParadosProps {
  negocios: NegocioEmAtencao[];
  /** Em "Dia do time", cada linha diz de quem é. */
  mostraDeQuem: boolean;
  /**
   * Para a preferência ser de cada pessoa, e não da máquina. Sem sessão cai
   * num apelido, que é melhor que não guardar nada.
   */
  usuarioId: string | null;
}

const PREFIXO = "orbita:hoje:parados";

function chaveDe(usuarioId: string | null): string {
  return `${PREFIXO}:${usuarioId ?? "anonimo"}`;
}

/** Evento próprio: o "storage" do navegador só avisa as outras abas. */
const MUDOU = "orbita:hoje-parados-aberto";

/**
 * A escolha quando o `localStorage` não responde. Sem isto, navegador
 * anônimo ou armazenamento bloqueado deixariam o bloco preso em recolhido:
 * a gravação falha, a leitura seguinte volta ao padrão e o clique não faz
 * nada (heurística 3, controle e liberdade). Vale só enquanto a aba vive.
 */
let naMemoria = false;

/**
 * O bloco nasce recolhido, e por isso só "aberto" é lido como aberto.
 * Qualquer outro valor — nada guardado, ou lixo de uma versão antiga — cai
 * no padrão.
 */
function lerAberto(usuarioId: string | null): boolean {
  try {
    return window.localStorage.getItem(chaveDe(usuarioId)) === "aberto";
  } catch {
    return naMemoria;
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

/** No servidor não existe localStorage, e o padrão é recolhido. */
function noServidor(): boolean {
  return false;
}

/**
 * "Negócios parados" (ADM-72).
 *
 * Os parados além do prazo da etapa saíram de dentro de "Negócios que pedem
 * atenção" e viraram este bloco, recolhido, abaixo de Tarefas e de Negócios.
 * Eles são DÍVIDA ACUMULADA, não o trabalho de hoje: um negócio parado há
 * três semanas não fica pior por esperar até a tarde, e enquanto ele ocupava
 * a altura de um cartão inteiro, com selo vermelho, empurrava para baixo o
 * que a tela existe para mostrar (heurística 8, e a lei de Miller).
 *
 * Recolhido o bloco é uma linha: o título, o contador e a seta. Quem quer a
 * lista abre, e a escolha fica guardada por pessoa — abrir todo dia a mesma
 * gaveta seria trabalho repetido (heurística 7).
 *
 * QUEM DECIDE QUEM ESTÁ PARADO É O BANCO. A `vw_negocios_atencao` usa o
 * `dias_limite` da etapa, e nada aqui recalcula ou refiltra nada: este
 * arquivo só escolhe quando mostrar a lista que recebeu.
 */
export function NegociosParados({
  negocios,
  mostraDeQuem,
  usuarioId,
}: NegociosParadosProps) {
  /*
    Com useSyncExternalStore o servidor manda o bloco recolhido e o navegador
    assume a preferência guardada, sem passar por efeito e sem quebrar a
    hidratação. É o mesmo arranjo de `sequencias/[id]/Visoes.tsx`.
  */
  const aberto = useSyncExternalStore(
    assinar,
    () => lerAberto(usuarioId),
    noServidor,
  );

  // Sem nenhum parado o bloco não existe: cartão vazio é ruído.
  if (negocios.length === 0) return null;

  function alternar() {
    naMemoria = !aberto;
    try {
      window.localStorage.setItem(chaveDe(usuarioId), naMemoria ? "aberto" : "recolhido");
    } catch {
      // Não poder guardar a preferência não pode impedir de abrir o bloco:
      // `naMemoria` segura a escolha até a aba fechar.
    }
    window.dispatchEvent(new Event(MUDOU));
  }

  return (
    <section className="overflow-hidden rounded-card border border-linha bg-superficie">
      {/*
        O cabeçalho é um `h2` com o botão dentro, como manda o padrão de
        seção recolhível: quem navega por títulos continua achando o bloco,
        e quem navega por teclado recebe o estado pelo `aria-expanded`.
        A tipografia é a mesma do cabeçalho do Card, para ele ler como irmão
        dos outros blocos da tela (heurística 4).
      */}
      <h2 className="m-0">
        <button
          type="button"
          onClick={alternar}
          aria-expanded={aberto}
          className="flex w-full cursor-pointer items-center justify-between gap-3 bg-transparent px-5 pb-3.5 pt-[18px] text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento"
        >
          <span className="min-w-0">
            <span className="block text-[17px] font-semibold leading-[22px] tracking-[-0.01em]">
              Negócios parados{" "}
              <span className="font-normal tabular-nums text-texto-suave">
                ({negocios.length})
              </span>
            </span>
            <span className="block text-[12.5px] font-normal text-texto-suave">
              Passaram do prazo que a etapa aceita.
            </span>
          </span>
          <Icone
            nome="seta"
            tamanho={15}
            className={cn("flex-none text-texto-suave", aberto && "rotate-180")}
          />
        </button>
      </h2>

      {aberto ? (
        <ul className="m-0 flex list-none flex-col divide-y divide-linha border-t border-linha p-0">
          {negocios.map((negocio) => (
            <li
              key={negocio.negocioId}
              className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
            >
              <span className="flex min-w-0 flex-col">
                <Link
                  href={`/negocios/${negocio.negocioId}`}
                  className="truncate text-[13.5px] font-semibold text-texto no-underline hover:text-acento"
                >
                  {negocio.titulo}
                </Link>
                <span className="truncate text-[12px] text-texto-suave">
                  {[negocio.empresaNome, negocio.funilNome].filter(Boolean).join(" · ")}
                  {mostraDeQuem && negocio.responsavelNome
                    ? ` · ${negocio.responsavelNome}`
                    : ""}
                </span>
              </span>
              <span className="flex-none text-[12px] text-texto-2 tabular-nums">
                {detalheDoParado(negocio)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/**
 * "23 dias em Proposta, prazo de 10". É o mesmo texto que a linha já tinha
 * dentro de "Negócios que pedem atenção", de propósito: o bloco mudou de
 * lugar, não de conteúdo.
 *
 * Sem plural de um dia porque ele não existe: `dias_limite` é sempre maior
 * que zero, e parado quer dizer que os dias na etapa passaram dele.
 */
function detalheDoParado(negocio: NegocioEmAtencao): string {
  const etapa = negocio.etapaNome ?? "etapa";
  const prazo = negocio.diasLimite ? `, prazo de ${negocio.diasLimite}` : "";
  return `${negocio.diasNaEtapa ?? 0} dias em ${etapa}${prazo}`;
}
