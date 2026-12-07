"use client";

import type { HTMLAttributes, ReactNode, Ref } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export interface FolhaInferiorProps {
  /** Título do cabeçalho. É o mesmo texto do gatilho que abriu a folha. */
  titulo: ReactNode;
  /** Fechar pelo X e pelo toque fora. */
  aoFechar: () => void;
  children: ReactNode;
  /**
   * Classe de camada do tokens.css. O padrão é a camada dos flutuantes, que
   * fica ACIMA da barra inferior; a folha "Mais" da própria barra passa
   * `z-folha-mais` para continuar POR BAIXO dela, que é como ela já era.
   */
  camada?: string;
  /** Classes extras do painel. Útil para trocar o padding de baixo. */
  className?: string;
  /**
   * Quem posiciona a folha por fora. O Flutuante entrega aqui o nó e as props
   * do floating-ui, para a folha ser o mesmo elemento flutuante do computador
   * e herdar o fechar com Esc, o clique fora e a devolução do foco.
   */
  refPainel?: Ref<HTMLDivElement>;
  propsPainel?: HTMLAttributes<HTMLDivElement>;
}

/**
 * Tira as reticências do fim do título da folha. O gatilho mantém as dele
 * ("Mover para…"), porque ali elas anunciam que algo vai abrir; no cabeçalho
 * da folha o que ia abrir já abriu, e "MOVER PARA…" em caixa alta fica com
 * cara de frase cortada. Decisão do Felipe em 16/11/2026 (ADM-74).
 *
 * Só o que aparece muda: o `aria-label` do painel continua sendo o título
 * inteiro, igual ao rótulo do botão, que é o que o leitor de tela anuncia.
 */
function semReticencias(titulo: ReactNode): ReactNode {
  if (typeof titulo !== "string") return titulo;
  return titulo.replace(/(…|\.\.\.)\s*$/, "");
}

/**
 * Folha de baixo do celular (bottom sheet). Nasceu dentro da BarraInferior,
 * como a folha "Mais", e virou componente quando o menu flutuante passou a
 * precisar do mesmo visual: no dedo, uma lista que desce do topo da tela é
 * pior que uma que sobe do polegar.
 *
 * Só aparece abaixo de 768 px. Acima disso quem chama mostra o painel
 * flutuante comum.
 *
 * Alvos de 44 px (`h-toque`), altura no máximo 85dvh — `dvh`, não `vh`,
 * porque no celular a barra do navegador entra e sai — e padding de baixo
 * somando a área segura do aparelho.
 */
export function FolhaInferior({
  titulo,
  aoFechar,
  children,
  camada = "z-flutuante",
  className,
  refPainel,
  propsPainel,
}: FolhaInferiorProps) {
  return (
    <div className={cn("fixed inset-0 md:hidden", camada)}>
      {/*
        O véu é um botão de verdade, e não uma div com onClick: quem navega
        pelo teclado precisa de um alvo focável, e o leitor de tela precisa do
        nome. Quando o Flutuante passa `propsPainel`, o clique fora já é
        tratado pelo floating-ui, e este botão vira a segunda via.
      */}
      <button
        type="button"
        aria-label="Fechar"
        onClick={aoFechar}
        className="absolute inset-0 w-full cursor-default bg-espaco-profundo/70"
      />

      <div
        ref={refPainel}
        {...propsPainel}
        className={cn(
          "absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col gap-1 overflow-y-auto overscroll-contain rounded-t-painel border-t border-linha bg-superficie p-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))] shadow-flutuante",
          className,
          propsPainel?.className,
        )}
      >
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="t-rotulo truncate text-texto-suave">{semReticencias(titulo)}</span>
          <button
            type="button"
            aria-label="Fechar"
            onClick={aoFechar}
            className="-mr-2 inline-flex h-toque w-toque flex-none items-center justify-center rounded-controle text-texto-suave focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
          >
            <X size={18} strokeWidth={1.8} />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
