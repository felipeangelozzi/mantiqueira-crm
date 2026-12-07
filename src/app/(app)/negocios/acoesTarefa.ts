"use server";

import { revalidatePath } from "next/cache";
import * as operacao from "@/lib/operacoes/tarefas";

/**
 * As ações da tela de tarefas do negócio.
 *
 * Desde a etapa 3 do ADM-52 o miolo mora em `src/lib/operacoes/tarefas.ts`,
 * que a tela e o MCP chamam igual. Aqui fica o que é só da tela.
 */

export interface EstadoTarefa {
  erro?: string;
  ok?: boolean;
  /** Id da tarefa criada, para a tela ligar o "Desfazer" nela. */
  id?: string;
}

export type { DadosDaTarefa } from "@/lib/operacoes/tarefas";
type DadosDaTarefa = operacao.DadosDaTarefa;

/**
 * Tarefa aparece no negócio, na tela Hoje, na lista e no cartão do kanban:
 * tudo isso recarrega junto.
 */
function atualizarTelas(negocioId?: string | null) {
  revalidatePath("/hoje");
  revalidatePath("/tarefas");
  revalidatePath("/negocios");
  if (negocioId) revalidatePath(`/negocios/${negocioId}`);
}

export async function criarTarefa(dados: DadosDaTarefa): Promise<EstadoTarefa> {
  const feito = await operacao.criarTarefa(dados);
  if (feito.ok) atualizarTelas(dados.negocioId);
  return { erro: feito.erro, ok: feito.ok, id: feito.id };
}

export async function salvarTarefa(
  id: string,
  dados: DadosDaTarefa,
): Promise<EstadoTarefa> {
  const feito = await operacao.salvarTarefa(id, dados);
  if (feito.ok) atualizarTelas(feito.negocioId);
  return { erro: feito.erro, ok: feito.ok, id: feito.id };
}

export async function concluirTarefa(
  id: string,
  concluida = true,
): Promise<EstadoTarefa> {
  const feito = await operacao.concluirTarefa(id, concluida);
  if (feito.ok) atualizarTelas(feito.negocioId);
  return { erro: feito.erro, ok: feito.ok, id: feito.id };
}

/** Anotação no negócio. Hoje só o MCP chama; a tela ganha o botão depois. */
export async function registrarAnotacao(
  negocioId: string,
  texto: string,
): Promise<EstadoTarefa> {
  const feito = await operacao.registrarAnotacao(negocioId, texto);
  if (feito.ok) atualizarTelas(negocioId);
  return { erro: feito.erro, ok: feito.ok, id: feito.id };
}
