/**
 * Kanban ou Lista em /negocios. A escolha fica num cookie, como o tema, para
 * voltar igual na próxima visita.
 *
 * Sem cookie, o padrão depende do tamanho da tela: no computador o kanban, no
 * celular a lista (discovery, seção 8). O servidor não sabe o tamanho da tela,
 * então nesse caso a página manda as duas visões e o CSS mostra a certa. Na
 * primeira escolha o cookie passa a existir e só uma delas é montada.
 */

export const VISOES_NEGOCIOS = ["kanban", "lista"] as const;
export type VisaoNegocios = (typeof VISOES_NEGOCIOS)[number];

export const COOKIE_VISAO = "negocios_visao";

export function ehVisaoNegocios(
  valor: string | undefined | null,
): valor is VisaoNegocios {
  return valor === "kanban" || valor === "lista";
}
