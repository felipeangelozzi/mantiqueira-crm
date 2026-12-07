"use server";

import { revalidatePath } from "next/cache";
import { simularRap } from "@/lib/consultas/negocios";
import { salvarPremissas, type PremissasEnviadas } from "@/lib/operacoes/negocios";
import type { MesSimulado } from "@/lib/molpay";
import type { EstadoAcao } from "./acoes";

/**
 * Premissas de TPV e a simulação da Receita Anual Potencial (30/10/2026).
 *
 * As duas ações são cascas: a regra de escrita mora em
 * `src/lib/operacoes/negocios.ts`, que o MCP chama igual, e a conta inteira
 * mora na função `simular_rap` do banco. A tela nunca refaz o cálculo.
 */

/** O que o popup recebe de volta a cada simulação. */
export interface EstadoDaSimulacao {
  meses: MesSimulado[];
}

/**
 * Simula sem gravar. É o que roda a cada tecla do popup, com debounce: o
 * `p_premissas` sobrescreve o que está gravado só para esta resposta.
 *
 * Premissa que a pessoa não preencheu não entra no objeto: o banco completa
 * com o valor gravado e, na falta dele, com o padrão da linha.
 */
export async function simular(
  negocioId: string,
  premissas: Record<string, number>,
): Promise<EstadoDaSimulacao> {
  return { meses: await simularRap(negocioId, premissas) };
}

/**
 * Grava as premissas e devolve a simulação já com elas valendo.
 *
 * O gatilho `t_negocio_premissas_recalcular` recalcula a RAP do negócio no
 * mesmo instante, por isso a tela do negócio é revalidada: o número do
 * cabeçalho muda junto.
 */
export async function salvarPremissasDoNegocio(
  negocioId: string,
  dados: PremissasEnviadas,
): Promise<EstadoAcao> {
  const estado = await salvarPremissas(negocioId, dados);
  if (estado.erro) return { erro: estado.erro };

  revalidatePath(`/negocios/${negocioId}`);
  revalidatePath("/negocios");
  return { ok: true };
}
