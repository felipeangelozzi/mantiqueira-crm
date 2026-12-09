"use client";

import type { ReactNode } from "react";
import { linkDoInstagram } from "@/lib/regiao";

/** Nome fixo: todo clique reaproveita a mesma janelinha, em vez de abrir outra. */
const JANELA = "instagram-mantiqueira";
const LARGURA = 440;

/**
 * Abre o perfil numa janelinha do navegador encostada à direita da tela, para
 * curtir e comentar sem sair do funil. O Instagram não deixa ser embutido na
 * página (bloqueia iframe), então janela própria é o caminho.
 *
 * No celular, ou com Ctrl/Cmd/Shift/botão do meio, o link segue normal: abre o
 * app ou uma aba nova.
 */
export function LinkInstagram({
  instagram,
  className,
  children,
}: {
  instagram: string | null | undefined;
  className?: string;
  children?: ReactNode;
}) {
  const url = linkDoInstagram(instagram);
  if (!url) return null;

  function abrir(e: React.MouseEvent<HTMLAnchorElement>) {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (window.matchMedia("(max-width: 767px), (pointer: coarse)").matches) return;

    const altura = Math.min(900, window.screen.availHeight - 40);
    const esquerda = Math.max(0, window.screen.availWidth - LARGURA - 16);
    const janela = window.open(
      url!,
      JANELA,
      `popup,width=${LARGURA},height=${altura},left=${esquerda},top=20`,
    );
    // Bloqueador de pop-up: deixa o link seguir e abrir em aba nova.
    if (!janela) return;
    e.preventDefault();
    e.stopPropagation();
    janela.focus();
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={abrir}
      draggable={false}
      title="Abre o Instagram numa janela ao lado"
      className={className}
    >
      {children ?? instagram}
    </a>
  );
}
