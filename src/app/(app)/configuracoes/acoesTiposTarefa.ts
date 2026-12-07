"use server";

import { revalidatePath } from "next/cache";
import {
  ativarTipoDeTarefa,
  criarTipoDeTarefa,
  excluirTipoDeTarefa,
  salvarTipoDeTarefa,
  trocarOrdemDosTipos,
} from "@/lib/operacoes/tiposTarefa";
import type { TipoDigitado } from "@/lib/tiposTarefa";

/**
 * As ações de Configurações > Tipos de tarefa (19/11/2026, fechado em 30/11).
 *
 * Cascas finas: a regra mora em `src/lib/operacoes/tiposTarefa.ts` e, antes
 * dela, na policy de `tarefa_tipos` (`pode_editar_configuracao()`) e nos
 * gatilhos que não deixam excluir tipo de sistema nem tipo com tarefa.
 */

export interface EstadoTipo {
  erro?: string;
  aviso?: string;
}

/** Toda tela que mostra um tipo de tarefa: o seletor, as listas e a Hoje. */
function recarregar() {
  revalidatePath("/configuracoes");
  revalidatePath("/tarefas");
  revalidatePath("/negocios");
  revalidatePath("/hoje");
}

export async function salvarTipo(
  id: string | null,
  digitado: TipoDigitado,
): Promise<EstadoTipo> {
  const resultado = id
    ? await salvarTipoDeTarefa(id, digitado)
    : await criarTipoDeTarefa(digitado);
  if (resultado.erro) return { erro: resultado.erro };
  recarregar();
  return { aviso: id ? "Tipo de tarefa salvo." : "Tipo de tarefa criado. Ele já aparece ao criar uma tarefa." };
}

export async function alternarTipo(id: string, ativo: boolean): Promise<EstadoTipo> {
  const resultado = await ativarTipoDeTarefa(id, ativo);
  if (resultado.erro) return { erro: resultado.erro };
  recarregar();
  return {
    aviso: ativo
      ? "Tipo reativado. Ele volta a aparecer ao criar uma tarefa."
      : "Tipo inativado. As tarefas que já usam ele continuam com o nome e o ícone.",
  };
}

export async function excluirTipo(id: string): Promise<EstadoTipo> {
  const resultado = await excluirTipoDeTarefa(id);
  if (resultado.erro) return { erro: resultado.erro };
  recarregar();
  return { aviso: "Tipo de tarefa excluído." };
}

export async function moverTipo(
  a: { id: string; ordem: number },
  b: { id: string; ordem: number },
): Promise<EstadoTipo> {
  const resultado = await trocarOrdemDosTipos(a, b);
  if (resultado.erro) return { erro: resultado.erro };
  recarregar();
  return {};
}
