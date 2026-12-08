"use server";

import { revalidatePath } from "next/cache";
import * as midias from "@/lib/operacoes/midias";
import type { PautaDigitada } from "@/lib/midias";
import type { EtapaMidia } from "@/lib/rotulos";

/**
 * Ações da área Mídias. Cascas finas: a regra mora em
 * `src/lib/operacoes/midias.ts` e, antes dela, no banco.
 */

export interface EstadoMidia {
  erro?: string;
  aviso?: string;
  id?: string;
  quantas?: number;
}

function recarregar(id?: string) {
  revalidatePath("/midias");
  if (id) revalidatePath(`/midias/${id}`);
}

export async function salvarPautaAcao(id: string | null, dados: PautaDigitada): Promise<EstadoMidia> {
  const r = id ? await midias.salvarPauta(id, dados) : await midias.criarPauta(dados);
  if (r.erro) return { erro: r.erro };
  recarregar(r.id);
  return { id: r.id, aviso: id ? "Pauta salva." : "Pauta criada." };
}

export async function moverEtapaAcao(id: string, etapa: EtapaMidia): Promise<EstadoMidia> {
  const r = await midias.alterarPauta(id, { etapa });
  if (r.erro) return { erro: r.erro };
  recarregar(id);
  return {};
}

/** Arrasto no calendário: muda o dia e mantém o horário. */
export async function mudarDiaAcao(id: string, dataHoraLocal: string): Promise<EstadoMidia> {
  const r = await midias.alterarPauta(id, { publicarEm: dataHoraLocal });
  if (r.erro) return { erro: r.erro };
  recarregar(id);
  return {};
}

export async function ativarPautaAcao(id: string, ativo: boolean): Promise<EstadoMidia> {
  const r = await midias.alterarPauta(id, { ativo });
  if (r.erro) return { erro: r.erro };
  recarregar(id);
  return { aviso: ativo ? "Pauta reativada." : "Pauta inativada. Ela continua na Lista, no filtro Inativas." };
}

export async function planejarAcao(
  canalId: string,
  inicio: string,
  fim: string,
  simular: boolean,
): Promise<EstadoMidia> {
  const r = await midias.planejarPeriodo(canalId, inicio, fim, simular);
  if (r.erro) return { erro: r.erro };
  if (!simular) recarregar();
  return { quantas: r.quantas ?? 0 };
}

export async function salvarCanalAcao(id: string | null, c: midias.CanalDigitado): Promise<EstadoMidia> {
  const r = await midias.salvarCanal(id, c);
  if (r.erro) return { erro: r.erro };
  recarregar();
  revalidatePath("/midias/configurar");
  return { id: r.id, aviso: "Canal salvo." };
}

export async function salvarPilarAcao(id: string | null, p: midias.PilarDigitado): Promise<EstadoMidia> {
  const r = await midias.salvarPilar(id, p);
  if (r.erro) return { erro: r.erro };
  recarregar();
  revalidatePath("/midias/configurar");
  return { id: r.id, aviso: "Pilar salvo." };
}

export async function salvarMetaAcao(id: string | null, m: midias.MetaDigitada): Promise<EstadoMidia> {
  const r = await midias.salvarMeta(id, m);
  if (r.erro) return { erro: r.erro };
  recarregar();
  revalidatePath("/midias/configurar");
  return { id: r.id, aviso: "Ritmo salvo." };
}
