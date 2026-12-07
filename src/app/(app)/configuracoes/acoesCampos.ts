"use server";

import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { limparOpcoes, problemaDaDefinicao } from "@/lib/campos";
import { ehTipoDeCampo, exigeOpcoes } from "@/lib/rotulos";

export interface EstadoAcao {
  erro?: string;
  ok?: boolean;
}

/**
 * Campos de etapa são configuração: só admin escreve, e a trava está na regra
 * de linha. No `update` a regra não dá erro, ela só não acha a linha, então
 * toda escrita pede o `select` de volta.
 */
const SEM_PERMISSAO = "Só quem é admin pode mudar os campos da etapa.";

function atualizarTelas() {
  revalidatePath("/configuracoes");
  revalidatePath("/negocios");
}

export async function criarCampo(
  etapaId: string,
  nome: string,
  tipo: string,
  obrigatorio: boolean,
  opcoes: string[],
): Promise<EstadoAcao> {
  if (!etapaId) return { erro: "Escolha a etapa do campo." };
  if (!ehTipoDeCampo(tipo)) return { erro: "Escolha o tipo do campo." };

  const limpas = limparOpcoes(opcoes);
  const problema = problemaDaDefinicao(nome, tipo, limpas);
  if (problema) return { erro: problema };

  const supabase = await clienteServidor();

  // Entra no fim da etapa.
  const { data: ultimo } = await supabase
    .from("etapa_campos")
    .select("ordem")
    .eq("etapa_id", etapaId)
    .order("ordem", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("etapa_campos").insert({
    etapa_id: etapaId,
    nome: nome.trim(),
    tipo,
    obrigatorio,
    opcoes: exigeOpcoes(tipo) ? limpas : [],
    ordem: (ultimo?.ordem ?? 0) + 1,
  });

  if (error) {
    registrarFalha("etapa_campos.insert", error);
    return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
  }

  atualizarTelas();
  return { ok: true };
}

/**
 * Tipo e etapa não mudam depois de criado: o valor já gravado está numa
 * coluna que combina com o tipo, e mudar de tipo deixaria o valor órfão. A
 * tela diz "Inative e crie outro", e o update nem manda os dois campos.
 */
export async function salvarCampo(
  id: string,
  nome: string,
  obrigatorio: boolean,
  opcoes: string[],
  tipo: string,
): Promise<EstadoAcao> {
  const limpas = limparOpcoes(opcoes);
  const problema = problemaDaDefinicao(nome, tipo, limpas);
  if (problema) return { erro: problema };

  const supabase = await clienteServidor();
  const { data, error } = await supabase
    .from("etapa_campos")
    .update({
      nome: nome.trim(),
      obrigatorio,
      ...(exigeOpcoes(tipo) ? { opcoes: limpas } : {}),
    })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("etapa_campos.update", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas();
  return { ok: true };
}

/**
 * Nada é excluído, só inativado. Campo inativo sai da tela e deixa de ser
 * obrigatório, e o valor já gravado continua no banco e no Excel
 * (critério 23).
 */
export async function ativarCampo(id: string, ativo: boolean): Promise<EstadoAcao> {
  const supabase = await clienteServidor();
  const { data, error } = await supabase
    .from("etapa_campos")
    .update({ ativo })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("etapa_campos.update (ativo)", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas();
  return { ok: true };
}

/** Troca a ordem de dois campos, que é como a tela sobe e desce um item. */
export async function trocarOrdemCampos(
  a: { id: string; ordem: number },
  b: { id: string; ordem: number },
): Promise<EstadoAcao> {
  const supabase = await clienteServidor();

  const primeiro = await supabase
    .from("etapa_campos")
    .update({ ordem: b.ordem })
    .eq("id", a.id)
    .select("id");

  if (primeiro.error) {
    registrarFalha("etapa_campos.update (ordem)", primeiro.error);
    return { erro: mensagemDoBanco(primeiro.error) };
  }
  if (!primeiro.data?.length) return { erro: SEM_PERMISSAO };

  const segundo = await supabase
    .from("etapa_campos")
    .update({ ordem: a.ordem })
    .eq("id", b.id)
    .select("id");

  if (segundo.error) {
    registrarFalha("etapa_campos.update (ordem)", segundo.error);
    return { erro: mensagemDoBanco(segundo.error) };
  }

  atualizarTelas();
  return { ok: true };
}
