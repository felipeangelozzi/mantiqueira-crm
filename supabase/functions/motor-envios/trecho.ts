/**
 * Limpeza do trecho da resposta.
 *
 * O snippet do Gmail chega com entidades HTML e com o e-mail citado colado no
 * fim ("Oi, tudo bem? De: Felipe Angelozzi <felipe@…> Enviado: …"). Mostrar
 * isso na tela Hoje e no funil polui o que importa: o que a pessoa escreveu.
 *
 * Arquivo puro e sem Deno: o motor importa daqui e o app importa pelo
 * `src/lib/trecho.ts`, então a regra é uma só nos dois lados.
 */

export const SEM_TEXTO = "(resposta sem texto)";

/** Entidades que aparecem em snippet de e-mail. */
const NOMEADAS: Record<string, string> = {
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  amp: "&",
};

/**
 * Decodifica entidades nomeadas e numéricas. O `&amp;` fica por último, senão
 * "&amp;lt;" viraria "<" em vez de "&lt;".
 */
export function decodificarEntidades(texto: string): string {
  return (texto ?? "")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&(lt|gt|quot|apos|nbsp);/gi, (inteiro, nome: string) => {
      return NOMEADAS[nome.toLowerCase()] ?? inteiro;
    })
    .replace(/&amp;/gi, "&");
}

/**
 * Marcadores de onde começa o e-mail citado. O corte é no primeiro que
 * aparecer, então a ordem da lista não importa.
 */
const CITACAO: RegExp[] = [
  // Outlook e clientes em português: "De: Fulano <fulano@…>".
  /\bDe:\s+(?:[^\s@]+@|[A-ZÀ-Ý])/,
  /\bFrom:\s+(?:[^\s@]+@|[A-Za-zÀ-ÿ])/i,
  /-{2,}\s*original message\s*-{2,}/i,
  /-{2,}\s*mensagem original\s*-{2,}/i,
  // Gmail em português: "Em qua., 14 de out. de 2026 …, Fulano escreveu:".
  /\bEm\s+[\s\S]{0,200}?escreveu:/i,
  // Gmail em inglês: "On Wed, Oct 14 …, Fulano wrote:".
  /\bOn\s+[\s\S]{0,200}?wrote:/i,
  /\bEnviado do meu\b/i,
  /\bSent from my\b/i,
  // Linha citada. Só no começo de linha: ">" solto aparece em "<fulano@…>".
  /(?:^|\n)\s*>/,
];

/** Onde o texto da pessoa acaba e a citação começa. -1 quando não há citação. */
export function inicioDaCitacao(texto: string): number {
  let corte = -1;

  for (const padrao of CITACAO) {
    const achado = padrao.exec(texto);
    if (!achado) continue;
    if (corte === -1 || achado.index < corte) corte = achado.index;
  }

  return corte;
}

/**
 * O que a pessoa escreveu, sem entidades HTML e sem o e-mail citado.
 * Vazio vira "(resposta sem texto)", para a tela nunca mostrar um branco.
 */
export function limparTrecho(bruto: string | null | undefined): string {
  if (!bruto) return SEM_TEXTO;

  const decodificado = decodificarEntidades(bruto);
  const corte = inicioDaCitacao(decodificado);
  const semCitacao = corte === -1 ? decodificado : decodificado.slice(0, corte);

  // Sobra de pontuação da emenda com a citação ("Tudo bem? --").
  const limpo = semCitacao.trim().replace(/[\s\-_=]+$/, "").trim();

  return limpo || SEM_TEXTO;
}
