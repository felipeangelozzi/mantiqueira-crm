/**
 * A cobrança de cada etapa do funil (ADM-73).
 *
 * Duas perguntas independentes, e nenhuma delas é a natureza da etapa:
 *
 *   1. `pedeTarefa`  a etapa cobra próximo passo?
 *   2. `diasLimite`  em quantos dias ela alerta? `null` é "Sem prazo".
 *
 * Até a ADM-73 quem decidia isso era a natureza, e por isso negócio em etapa
 * CONGELADA continuava cobrado na tela Hoje — congelado é exatamente quem não
 * quer ser cobrado agora. Em vez de abrir uma exceção para `congelado`, a
 * cobrança virou configuração, que serve a qualquer etapa de espera que
 * apareça depois, com a natureza que for.
 *
 * QUEM CALCULA O ALERTA É O BANCO: `vw_negocios_lista.sem_tarefa` e
 * `vw_negocios_atencao`. Este arquivo é só o texto e a leitura do formulário,
 * e é função pura de propósito — dá para testar sem banco e sem tela.
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.

export interface CobrancaDaEtapa {
  /** A etapa cobra próximo passo? */
  pedeTarefa: boolean;
  /** Prazo em dias, ou null para "Sem prazo". */
  diasLimite: number | null;
}

/** O menor prazo que o banco aceita: `check (dias_limite is null or > 0)`. */
export const PRAZO_MINIMO = 1;

export const SEM_PRAZO = "Sem prazo";

/**
 * A linha de resumo da etapa, na lista de Configurações.
 *
 * Diz as duas coisas sempre, inclusive quando a resposta é "nada": uma etapa
 * que não cobra precisa parecer configurada, e não esquecida (heurística 1).
 */
export function resumoDaCobrancaDaEtapa({ pedeTarefa, diasLimite }: CobrancaDaEtapa): string {
  const tarefa = pedeTarefa ? "Pede tarefa" : "Não pede tarefa";
  const prazo = diasLimite == null ? "sem prazo" : `prazo de ${diasLimite} dias`;
  return `${tarefa} · ${prazo}`;
}

/** A etapa cobra alguma coisa? Falso quer dizer que ela nunca vira alerta. */
export function etapaCobraAlgo({ pedeTarefa, diasLimite }: CobrancaDaEtapa): boolean {
  return pedeTarefa || diasLimite != null;
}

export type PrazoLido =
  | { ok: true; dias: number | null }
  | { ok: false; erro: string };

/**
 * Lê o campo de prazo do formulário.
 *
 * VAZIO É "SEM PRAZO", e não erro: é a opção padrão, e a mais comum. Zero
 * também cai em "sem prazo" em vez de recusar — quem digita 0 está dizendo
 * "não quero prazo aqui", e recusar seria cobrar precisão que não ajuda
 * ninguém (heurística 5, prevenção de erros).
 *
 * O que é recusado é o que não dá para interpretar: texto, fração, negativo.
 */
export function lerPrazoDigitado(bruto: string): PrazoLido {
  const limpo = bruto.trim();
  if (limpo === "") return { ok: true, dias: null };

  const dias = Number(limpo);
  if (!Number.isInteger(dias)) {
    return { ok: false, erro: "O prazo da etapa é um número inteiro de dias." };
  }
  if (dias === 0) return { ok: true, dias: null };
  if (dias < PRAZO_MINIMO) {
    return { ok: false, erro: "O prazo da etapa é um número de dias, a partir de 1." };
  }

  return { ok: true, dias };
}
