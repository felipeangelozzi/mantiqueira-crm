/**
 * As regras puras de recado (ADM-66).
 *
 * Mesmo desenho de `listas.ts` e `convite.ts`: função pura, sem banco e sem
 * Next, para valer nos dois lados e ter teste sozinha. A tela avisa na hora,
 * a operação confere de novo antes de gravar, e o banco é a trava final
 * (policy de `recados` e os `check` das colunas).
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { ehTomRecado } from "./rotulos.ts";

export interface RecadoDigitado {
  titulo: string;
  texto: string;
  link: string;
  tom: string;
  inicioEm: string;
  fimEm: string;
  fixado: boolean;
}

export type ValidacaoDoRecado =
  | { ok: true; recado: RecadoDigitado }
  | { ok: false; erro: string };

/** O título cabe numa linha da faixa. Acima disso ele seria cortado na tela. */
export const TAMANHO_MAXIMO_DO_TITULO = 120;

/**
 * O que a tela e a operação conferem antes de gravar.
 *
 * O título é obrigatório porque é a única parte que sempre aparece na faixa;
 * o texto é opcional, para o recado de uma linha não virar formulário.
 */
export function validarRecado(digitado: {
  titulo: string;
  texto?: string;
  link?: string;
  tom?: string;
  inicioEm?: string;
  fimEm?: string;
  fixado?: boolean;
}): ValidacaoDoRecado {
  const titulo = (digitado.titulo ?? "").trim();
  if (!titulo) return { ok: false, erro: "Escreva o título do recado." };
  if (titulo.length > TAMANHO_MAXIMO_DO_TITULO) {
    return {
      ok: false,
      erro: `O título é longo demais para a faixa. Use até ${TAMANHO_MAXIMO_DO_TITULO} letras.`,
    };
  }

  const tom = (digitado.tom ?? "informativo").trim();
  if (!ehTomRecado(tom)) return { ok: false, erro: "Escolha o tom do recado." };

  /*
    Só http e https. Sem isto, um `javascript:` colado no campo viraria link
    clicável na tela de todo mundo, publicado por quem tem acesso a publicar
    recado — que é justamente quem mais pode estragar.
  */
  const link = (digitado.link ?? "").trim();
  if (link && !/^https?:\/\//i.test(link)) {
    return { ok: false, erro: "O link precisa começar com http:// ou https://." };
  }

  const inicioEm = (digitado.inicioEm ?? "").trim();
  const fimEm = (digitado.fimEm ?? "").trim();

  if (inicioEm && fimEm && new Date(fimEm) <= new Date(inicioEm)) {
    return { ok: false, erro: "O fim da exibição tem de ser depois do início." };
  }

  return {
    ok: true,
    recado: {
      titulo,
      texto: (digitado.texto ?? "").trim(),
      link,
      tom,
      inicioEm,
      fimEm,
      fixado: digitado.fixado === true,
    },
  };
}
