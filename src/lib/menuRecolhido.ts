/**
 * Menu expandido ou recolhido. A escolha fica num cookie, como o tema e a
 * visão de Negócios, para voltar igual na próxima visita e para o servidor já
 * renderizar a barra do tamanho certo, sem piscar.
 */

export const COOKIE_MENU = "menu_recolhido";

/** Expandido é o padrão: quem nunca escolheu vê o menu com os nomes. */
export const MENU_RECOLHIDO_PADRAO = false;

export function ehMenuRecolhido(valor: string | undefined | null): boolean {
  return valor === "1";
}

/** Largura da barra em cada estado, em px. */
export const LARGURA_EXPANDIDO = 232;
export const LARGURA_RECOLHIDO = 64;

/**
 * Se a etiqueta de versão aparece na barra lateral (ADM-56).
 *
 * Recolhida, a barra tem 64 px: não cabe "HML · v1.0.1 · a1b2c3d", e o selo
 * sozinho não diz nem a versão nem o commit, só ocupa altura acima da busca.
 * Então a etiqueta inteira sai, sem deixar espaço reservado. Quem precisa do
 * dado abre o menu, ou olha o celular, onde ela fecha o menu Mais.
 */
export function mostraEtiquetaDeVersao(recolhido: boolean): boolean {
  return !recolhido;
}
