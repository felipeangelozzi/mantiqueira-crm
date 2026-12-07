"use server";

import { revalidatePath } from "next/cache";
import { dispensarRecado } from "@/lib/operacoes/recados";

/**
 * "Já li" na faixa de recados (ADM-66).
 *
 * Casca fina: a regra mora em `src/lib/operacoes/recados.ts` e, antes dela,
 * na policy de `recado_dispensas`, que amarra cada linha ao `auth.uid()`.
 */
export async function dispensar(recadoId: string): Promise<{ erro?: string }> {
  const resultado = await dispensarRecado(recadoId);
  if (resultado.erro) return { erro: resultado.erro };

  revalidatePath("/hoje");
  return {};
}
