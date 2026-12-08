"use server";

import { revalidatePath } from "next/cache";
import { atualizarRaspagem, importarItens, iniciarRaspagem } from "@/lib/operacoes/raspagem";

/** Cascas: a regra mora em `src/lib/operacoes/raspagem.ts` e na função do banco. */

export interface EstadoRaspagem {
  erro?: string;
  ok?: boolean;
  id?: string;
  importados?: number;
}

export async function novaRaspagem(dados: {
  termos: string[];
  cidades: string[];
  limite: number;
}): Promise<EstadoRaspagem> {
  const r = await iniciarRaspagem(dados);
  if (r.erro) return { erro: r.erro };
  revalidatePath("/empresas/raspagem");
  return { ok: true, id: r.id };
}

export async function verificarRaspagem(id: string): Promise<EstadoRaspagem & { situacao?: string }> {
  const r = await atualizarRaspagem(id);
  if (r.erro) return { erro: r.erro };
  if (r.situacao !== "pendente") revalidatePath("/empresas/raspagem");
  return { ok: true, situacao: r.situacao };
}

export async function importarSelecionadas(raspagemId: string, itens: string[]): Promise<EstadoRaspagem> {
  const r = await importarItens(raspagemId, itens);
  if (r.erro) return { erro: r.erro };
  revalidatePath("/empresas/raspagem");
  revalidatePath("/empresas");
  revalidatePath("/empresas/regiao");
  revalidatePath("/negocios");
  return { ok: true, importados: r.importados };
}
