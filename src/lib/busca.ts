/**
 * Busca de páginas (Ctrl+K) e o atalho de recolher o menu (Ctrl+B).
 *
 * O modal mora uma vez só no layout, e quem quiser abri-lo dispara o evento
 * abaixo na janela. Assim o campo da barra lateral, a lupa do celular e o
 * atalho do teclado chamam a mesma tela, sem passar estado por todo lado.
 */

export const EVENTO_BUSCA = "orbita:buscar";

export function abrirBusca() {
  window.dispatchEvent(new Event(EVENTO_BUSCA));
}

/**
 * O atalho de recolher não pode roubar o Ctrl+B de quem está escrevendo. O
 * Ctrl+K, sim, vale em qualquer lugar: achar a tela é mais urgente que
 * qualquer coisa que o navegador faça com ele.
 */
export function ehCampoDeTexto(alvo: EventTarget | null): boolean {
  if (!(alvo instanceof HTMLElement)) return false;
  if (alvo.isContentEditable) return true;

  const etiqueta = alvo.tagName;
  return etiqueta === "INPUT" || etiqueta === "TEXTAREA" || etiqueta === "SELECT";
}

/** Ctrl no Windows e no Linux, Cmd no Mac. */
export function comTeclaDeComando(evento: KeyboardEvent): boolean {
  return evento.metaKey || evento.ctrlKey;
}

/* ------------------------------------------------------------ Recentes */

const CHAVE_RECENTES = "orbita:paginas-recentes";
export const MAX_RECENTES = 5;

/**
 * As últimas páginas abertas, guardadas no navegador de quem usa. Todo acesso
 * vai em try/catch: janela anônima, armazenamento cheio ou bloqueado pelo
 * navegador não podem derrubar a busca.
 */
export function lerRecentes(): string[] {
  try {
    const bruto = window.localStorage.getItem(CHAVE_RECENTES);
    if (!bruto) return [];
    const lido: unknown = JSON.parse(bruto);
    if (!Array.isArray(lido)) return [];
    return lido.filter((v): v is string => typeof v === "string").slice(0, MAX_RECENTES);
  } catch {
    return [];
  }
}

/** Põe o endereço na frente da lista, sem repetir, e corta no limite. */
export function guardarRecente(href: string): string[] {
  const atualizada = [href, ...lerRecentes().filter((v) => v !== href)].slice(
    0,
    MAX_RECENTES,
  );

  try {
    window.localStorage.setItem(CHAVE_RECENTES, JSON.stringify(atualizada));
  } catch {
    // Sem armazenamento a busca continua inteira, só sem a lista de recentes.
  }

  return atualizada;
}
