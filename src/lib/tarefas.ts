/**
 * Regras das tarefas que não dependem do banco nem da tela: a ordem em que
 * elas aparecem e a data e hora que o formulário sugere. Função pura, como
 * `negocio.ts`, para serem testadas sozinhas.
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { diaSP } from "./datas.ts";
import { momentoSP, proximoDiaUtil } from "./motor.ts";

/** O que a ordenação precisa saber. É o recorte de `vw_tarefas_abertas`. */
export interface TarefaOrdenavel {
  vencida?: boolean | null;
  vence_em?: string | null;
  /** A Receita Anual Potencial. No banco a coluna tem o nome antigo. */
  rap?: number | null;
  titulo?: string | null;
}

/**
 * Ordem da seção Tarefas e da lista (critério 18):
 *
 * 1. Vencidas primeiro, porque são alerta, não próximo passo.
 * 2. Depois pelo dia do vencimento, do mais próximo ao mais distante.
 * 3. No mesmo dia, o negócio que vale mais vem antes, pelo Faturamento
 *    Anual Potencial. Desde a ADM-39 ele é o valor principal do negócio, e
 *    põe num número só o que antes era comparado em dois (mensal e,
 *    empatado, único).
 * 4. Dentro do mesmo dia e do mesmo valor, o horário manda, e o título
 *    desempata, para a lista não dançar a cada carregamento.
 */
export function ordenarTarefas<T extends TarefaOrdenavel>(tarefas: readonly T[]): T[] {
  // O dia sai de uma conversão de fuso, que não é barata: calcula uma vez.
  const chaves = new Map<T, { dia: string; momento: number }>();
  for (const t of tarefas) {
    chaves.set(t, {
      dia: t.vence_em ? diaSP(t.vence_em) : "9999-12-31",
      momento: t.vence_em ? new Date(t.vence_em).getTime() : Number.MAX_SAFE_INTEGER,
    });
  }

  return [...tarefas].sort((a, b) => {
    const venceA = a.vencida ? 0 : 1;
    const venceB = b.vencida ? 0 : 1;
    if (venceA !== venceB) return venceA - venceB;

    const ca = chaves.get(a)!;
    const cb = chaves.get(b)!;
    if (ca.dia !== cb.dia) return ca.dia < cb.dia ? -1 : 1;

    const ganho =
      (b.rap ?? 0) - (a.rap ?? 0);
    if (ganho !== 0) return ganho;

    if (ca.momento !== cb.momento) return ca.momento - cb.momento;
    return (a.titulo ?? "").localeCompare(b.titulo ?? "", "pt-BR");
  });
}

/** O que o corte da tela Hoje precisa saber. */
export interface TarefaDoDia {
  vencida?: boolean | null;
  hoje?: boolean | null;
}

/**
 * O corte da seção Tarefas da tela Hoje: só o que está vencido e o que vence
 * hoje. As duas colunas vêm de `vw_tarefas_abertas`, que o banco calcula no
 * fuso de São Paulo.
 *
 * Decisão do Felipe em 15/10/2026: a tela Hoje é o que fazer agora, e listar
 * semanas à frente ali enterra o que importa (lei de Miller). O que vence
 * depois continua inteiro em `/tarefas`.
 */
export function apenasVencidasEHoje<T extends TarefaDoDia>(
  tarefas: readonly T[],
): T[] {
  return tarefas.filter((t) => !!t.vencida || !!t.hoje);
}

/** Hora padrão da tarefa nova: 9h, começo do expediente. */
export const HORA_PADRAO = "09:00";

/**
 * Data e hora que o formulário já vem preenchido: próximo dia útil às 9h, no
 * formato do input datetime-local. Feriados entram quando a tela os tem; sem
 * eles, a conta ainda pula sábado e domingo.
 */
export function proximaTarefaPadrao(
  agora: Date = new Date(),
  feriados: ReadonlySet<string> = new Set(),
): string {
  const { dia } = momentoSP(agora);
  return `${proximoDiaUtil(dia, feriados)}T${HORA_PADRAO}`;
}
