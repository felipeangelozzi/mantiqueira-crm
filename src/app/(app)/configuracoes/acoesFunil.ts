"use server";

import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { NATUREZA_ETAPA } from "@/lib/rotulos";

export interface EstadoAcao {
  erro?: string;
  ok?: boolean;
}

/* O catálogo de produtos (produtos, cobranças e linhas) fica em acoesProduto.ts. */

/**
 * Escrever em funis, etapas e motivos é só para admin, e a trava
 * está na regra de linha do banco. No `update`, a regra não dá erro: ela
 * simplesmente não acha a linha. Por isso toda escrita aqui pede o `select`
 * de volta e trata "nenhuma linha" como falta de permissão.
 */
const SEM_PERMISSAO = "Só quem é admin pode mudar esta configuração.";

async function cliente() {
  return clienteServidor();
}

function atualizarTelas() {
  revalidatePath("/configuracoes");
  revalidatePath("/negocios");
}

/* ----------------------------------------------------------------- Funis */

export async function criarFunil(nome: string, descricao: string): Promise<EstadoAcao> {
  const limpo = nome.trim();
  if (!limpo) return { erro: "Escreva o nome do funil." };

  const supabase = await cliente();
  const { error } = await supabase
    .from("funis")
    .insert({ nome: limpo, descricao: descricao.trim() || null });

  if (error) {
    registrarFalha("funis.insert", error);
    return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
  }

  atualizarTelas();
  return { ok: true };
}

export async function salvarFunil(
  id: string,
  nome: string,
  descricao: string,
): Promise<EstadoAcao> {
  const limpo = nome.trim();
  if (!limpo) return { erro: "Escreva o nome do funil." };

  const supabase = await cliente();
  const { data, error } = await supabase
    .from("funis")
    .update({ nome: limpo, descricao: descricao.trim() || null })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("funis.update", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas();
  return { ok: true };
}

export async function ativarFunil(id: string, ativo: boolean): Promise<EstadoAcao> {
  const supabase = await cliente();
  const { data, error } = await supabase
    .from("funis")
    .update({ ativo })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("funis.update (ativo)", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas();
  return { ok: true };
}

/** Troca a ordem de dois funis, que é como a tela sobe e desce um item. */
export async function trocarOrdemFunis(
  a: { id: string; ordem: number },
  b: { id: string; ordem: number },
): Promise<EstadoAcao> {
  const supabase = await cliente();

  const primeiro = await supabase
    .from("funis")
    .update({ ordem: b.ordem })
    .eq("id", a.id)
    .select("id");

  if (primeiro.error) {
    registrarFalha("funis.update (ordem)", primeiro.error);
    return { erro: mensagemDoBanco(primeiro.error) };
  }
  if (!primeiro.data?.length) return { erro: SEM_PERMISSAO };

  const segundo = await supabase
    .from("funis")
    .update({ ordem: a.ordem })
    .eq("id", b.id)
    .select("id");

  if (segundo.error) {
    registrarFalha("funis.update (ordem)", segundo.error);
    return { erro: mensagemDoBanco(segundo.error) };
  }

  atualizarTelas();
  return { ok: true };
}

/* ---------------------------------------------------------------- Etapas */

export async function criarEtapa(
  funilId: string,
  nome: string,
  natureza: string,
): Promise<EstadoAcao> {
  const limpo = nome.trim();
  if (!limpo) return { erro: "Escreva o nome da etapa." };
  if (!(natureza in NATUREZA_ETAPA)) return { erro: "Escolha a natureza da etapa." };

  const supabase = await cliente();

  // Entra no fim do funil.
  const { data: ultima } = await supabase
    .from("funil_etapas")
    .select("ordem")
    .eq("funil_id", funilId)
    .order("ordem", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("funil_etapas").insert({
    funil_id: funilId,
    nome: limpo,
    natureza,
    ordem: (ultima?.ordem ?? 0) + 1,
  });

  if (error) {
    registrarFalha("funil_etapas.insert", error);
    return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
  }

  atualizarTelas();
  return { ok: true };
}

export async function salvarEtapa(
  id: string,
  nome: string,
  natureza: string,
  /**
   * "Prazo na etapa" (ADM-66, renomeado na ADM-73). Null é "Sem prazo": o
   * negócio fica nela o tempo que precisar e nunca aparece como parado.
   */
  diasLimite: number | null = null,
  /**
   * "Pede tarefa?" (ADM-73). Desligado, negócio nesta etapa nunca aparece
   * como sem tarefa — nem na Hoje, nem no kanban, nem na lista.
   *
   * A NATUREZA NÃO MANDA MAIS NISSO. Até a ADM-73 era ela quem decidia, e
   * por isso etapa congelada cobrava próximo passo de um negócio que foi
   * congelado justamente para não ser cobrado. Quem calcula continua sendo
   * a `vw_negocios_lista`; esta ação só grava a configuração.
   */
  pedeTarefa: boolean = true,
): Promise<EstadoAcao> {
  const limpo = nome.trim();
  if (!limpo) return { erro: "Escreva o nome da etapa." };
  if (!(natureza in NATUREZA_ETAPA)) return { erro: "Escolha a natureza da etapa." };
  if (diasLimite !== null && (!Number.isInteger(diasLimite) || diasLimite < 1)) {
    return { erro: "O prazo da etapa é um número de dias, a partir de 1." };
  }

  const supabase = await cliente();
  const { data, error } = await supabase
    .from("funil_etapas")
    .update({
      nome: limpo,
      natureza,
      dias_limite: diasLimite,
      pede_tarefa: pedeTarefa,
    })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("funil_etapas.update", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas();
  return { ok: true };
}

/**
 * Inativar etapa com negócio é recusado pelo banco, com a mensagem "A etapa
 * precisa estar vazia para ser inativada." (critério 3). A tela repete essa
 * mensagem em vez de inventar outra.
 */
export async function ativarEtapa(id: string, ativa: boolean): Promise<EstadoAcao> {
  const supabase = await cliente();
  const { data, error } = await supabase
    .from("funil_etapas")
    .update({ ativa })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("funil_etapas.update (ativa)", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas();
  return { ok: true };
}

export async function trocarOrdemEtapas(
  a: { id: string; ordem: number },
  b: { id: string; ordem: number },
): Promise<EstadoAcao> {
  const supabase = await cliente();

  const primeiro = await supabase
    .from("funil_etapas")
    .update({ ordem: b.ordem })
    .eq("id", a.id)
    .select("id");

  if (primeiro.error) {
    registrarFalha("funil_etapas.update (ordem)", primeiro.error);
    return { erro: mensagemDoBanco(primeiro.error) };
  }
  if (!primeiro.data?.length) return { erro: SEM_PERMISSAO };

  const segundo = await supabase
    .from("funil_etapas")
    .update({ ordem: a.ordem })
    .eq("id", b.id)
    .select("id");

  if (segundo.error) {
    registrarFalha("funil_etapas.update (ordem)", segundo.error);
    return { erro: mensagemDoBanco(segundo.error) };
  }

  atualizarTelas();
  return { ok: true };
}

/* ------------------------------------------------------- Motivos de perda */

export async function criarMotivo(
  nome: string,
  exigeObservacao: boolean,
): Promise<EstadoAcao> {
  const limpo = nome.trim();
  if (!limpo) return { erro: "Escreva o motivo." };

  const supabase = await cliente();
  const { data: ultimo } = await supabase
    .from("motivos_perda")
    .select("ordem")
    .order("ordem", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("motivos_perda").insert({
    nome: limpo,
    exige_observacao: exigeObservacao,
    ordem: (ultimo?.ordem ?? 0) + 1,
  });

  if (error) {
    registrarFalha("motivos_perda.insert", error);
    return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
  }

  atualizarTelas();
  return { ok: true };
}

export async function salvarMotivo(
  id: string,
  nome: string,
  exigeObservacao: boolean,
): Promise<EstadoAcao> {
  const limpo = nome.trim();
  if (!limpo) return { erro: "Escreva o motivo." };

  const supabase = await cliente();
  const { data, error } = await supabase
    .from("motivos_perda")
    .update({ nome: limpo, exige_observacao: exigeObservacao })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("motivos_perda.update", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas();
  return { ok: true };
}

export async function ativarMotivo(id: string, ativo: boolean): Promise<EstadoAcao> {
  const supabase = await cliente();
  const { data, error } = await supabase
    .from("motivos_perda")
    .update({ ativo })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("motivos_perda.update (ativo)", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas();
  return { ok: true };
}
