"use server";

import { revalidatePath } from "next/cache";
import * as prospeccao from "@/lib/operacoes/prospeccao";
import { diaSP } from "@/lib/datas";

/** Ações do placar de prospecção. Cascas finas sobre `operacoes/prospeccao.ts`. */

export interface EstadoPlacar {
  erro?: string;
  aviso?: string;
}

function recarregar() {
  revalidatePath("/negocios/prospeccao");
}

export async function salvarMetaAcao(passadas: number): Promise<EstadoPlacar> {
  const r = await prospeccao.salvarMetaDoMes(diaSP(new Date()), passadas);
  if (r.erro) return { erro: r.erro };
  recarregar();
  return { aviso: "Meta do mês salva." };
}

export async function salvarAjustesAcao(a: prospeccao.AjustesDigitados): Promise<EstadoPlacar> {
  const r = await prospeccao.salvarAjustes(a);
  if (r.erro) return { erro: r.erro };
  recarregar();
  return { aviso: "Ajustes salvos." };
}

export async function registrarBloqueioAcao(obs: string): Promise<EstadoPlacar> {
  const r = await prospeccao.registrarBloqueio(diaSP(new Date()), obs);
  if (r.erro) return { erro: r.erro };
  recarregar();
  return { aviso: "Bloqueio registrado. A meta de seguidas fica menor nos próximos dias." };
}

export async function desfazerBloqueioAcao(id: string): Promise<EstadoPlacar> {
  const r = await prospeccao.desfazerBloqueio(id);
  if (r.erro) return { erro: r.erro };
  recarregar();
  return {};
}
