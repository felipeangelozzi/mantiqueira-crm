"use server";

import { revalidatePath } from "next/cache";
import {
  ativarRecado,
  criarRecado,
  editarRecado,
} from "@/lib/operacoes/recados";

/**
 * As ações de Configurações > Recados (ADM-66).
 *
 * Cascas finas: a regra mora em `src/lib/operacoes/recados.ts` e, antes
 * dela, na policy de `recados`, que só aceita Super Admin.
 */

export interface EstadoRecado {
  erro?: string;
  aviso?: string;
}

function lerFormulario(dados: FormData) {
  return {
    titulo: String(dados.get("titulo") ?? ""),
    texto: String(dados.get("texto") ?? ""),
    link: String(dados.get("link") ?? ""),
    tom: String(dados.get("tom") ?? "informativo"),
    inicioEm: String(dados.get("inicioEm") ?? ""),
    fimEm: String(dados.get("fimEm") ?? ""),
    fixado: String(dados.get("fixado") ?? "") === "1",
  };
}

/** Recarrega as duas telas que mostram recado: a lista e a faixa da Hoje. */
function recarregar() {
  revalidatePath("/configuracoes/recados");
  revalidatePath("/hoje");
}

export async function salvarRecado(
  _anterior: EstadoRecado,
  dados: FormData,
): Promise<EstadoRecado> {
  const id = String(dados.get("id") ?? "").trim();
  const digitado = lerFormulario(dados);

  const resultado = id
    ? await editarRecado(id, digitado)
    : await criarRecado(digitado);

  if (resultado.erro) return { erro: resultado.erro };

  recarregar();
  return {
    aviso: id
      ? "Recado salvo. Quem abrir a tela Hoje já vê o novo texto."
      : "Recado publicado. Ele aparece na tela Hoje de quem estiver no período.",
  };
}

export async function alternarAtivoDoRecado(
  _anterior: EstadoRecado,
  dados: FormData,
): Promise<EstadoRecado> {
  const id = String(dados.get("id") ?? "");
  const ativar = String(dados.get("ativar") ?? "") === "1";

  const resultado = await ativarRecado(id, ativar);
  if (resultado.erro) return { erro: resultado.erro };

  recarregar();
  return {
    aviso: ativar
      ? "Recado de volta à circulação."
      : "Recado fora de circulação. Ele some da tela Hoje.",
  };
}
