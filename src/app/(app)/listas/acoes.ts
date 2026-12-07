"use server";

import { revalidatePath } from "next/cache";
import { buscarContatosParaLista, type ContatoDaLista } from "@/lib/consultas/listas";
import * as listas from "@/lib/operacoes/listas";
import type { DadosDaLista } from "@/lib/operacoes/listas";

/**
 * As ações da tela de Listas.
 *
 * Cascas: a regra toda está em `src/lib/operacoes/listas.ts`, que o MCP
 * também chama. Aqui só se recarrega a tela depois da escrita.
 *
 * O que saiu daqui na ADM-62: o salvamento automático. Até 20/10/2026 o
 * editor chamava `salvarLista` a cada mudança, com uma pausa de 700 ms, e
 * com isso digitar o nome de uma lista nova já a criava no banco. Agora
 * quem cria é o botão.
 */

export type { DadosDaLista };

export interface EstadoLista {
  erro?: string;
  /** Id da lista, que a tela usa para ir de /listas/nova para /listas/<id>. */
  id?: string;
  salvoEm?: string;
  /** Sequências ativas que seguraram a inativação, para o aviso citar quais. */
  sequencias?: { id: string; nome: string }[];
}

function recarregar(id?: string) {
  revalidatePath("/listas");
  if (id) revalidatePath(`/listas/${id}`);
}

/** Cria a lista. Só pelo botão, e só com nome e ao menos um critério. */
export async function criarLista(dados: DadosDaLista): Promise<EstadoLista> {
  const feito = await listas.criarLista(dados);
  if (feito.erro) return { erro: feito.erro };

  recarregar(feito.id);
  return { id: feito.id, salvoEm: new Date().toISOString() };
}

/** Grava as mudanças de uma lista que já existe. */
export async function salvarLista(
  id: string,
  dados: DadosDaLista,
): Promise<EstadoLista> {
  const feito = await listas.atualizarLista(id, dados);
  if (feito.erro) return { erro: feito.erro };

  recarregar(id);
  return { id, salvoEm: new Date().toISOString() };
}

/** Tira a lista de circulação. Sequência ativa segura. */
export async function inativarLista(id: string): Promise<EstadoLista> {
  const feito = await listas.inativarLista(id);
  if (feito.erro) return { erro: feito.erro, sequencias: feito.sequencias };

  recarregar(id);
  return { id };
}

/** Devolve a lista à circulação. */
export async function reativarLista(id: string): Promise<EstadoLista> {
  const feito = await listas.reativarLista(id);
  if (feito.erro) return { erro: feito.erro };

  recarregar(id);
  return { id };
}

/* -------------------------------------------------------- Ajustes à mão */

export async function incluirContato(
  listaId: string,
  contatoId: string,
): Promise<EstadoLista> {
  const feito = await listas.incluirContato(listaId, contatoId);
  if (feito.erro) return { erro: feito.erro };

  recarregar(listaId);
  return { id: listaId };
}

export async function excluirContato(
  listaId: string,
  contatoId: string,
  motivo?: string,
): Promise<EstadoLista> {
  const feito = await listas.excluirContato(listaId, contatoId, motivo);
  if (feito.erro) return { erro: feito.erro };

  recarregar(listaId);
  return { id: listaId };
}

export async function desfazerManual(
  listaId: string,
  contatoId: string,
): Promise<EstadoLista> {
  const feito = await listas.desfazerManual(listaId, contatoId);
  if (feito.erro) return { erro: feito.erro };

  recarregar(listaId);
  return { id: listaId };
}

/** Busca do campo "Adicionados à mão". */
export async function procurarContatos(termo: string): Promise<ContatoDaLista[]> {
  return buscarContatosParaLista(termo);
}
