"use server";

import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { lerMoeda } from "@/lib/dinheiro";
import { ehFormatoProposta } from "@/lib/rotulos";
import type { TabelaUpdate } from "@/lib/supabase/tipos";

/**
 * A proposta (ADM-36). Quase tudo aqui é chamada a uma função do banco: o
 * fluxo de status, a numeração, as versões e o desfecho moram lá, com as
 * travas de papel e de transição.
 *
 * As funções levantam a mensagem pronta em português, então a tela repete o
 * que o banco disse em vez de inventar texto próprio.
 */

export interface EstadoProposta {
  erro?: string;
  ok?: boolean;
  /** Id da proposta recém-criada, para a tela abrir o rascunho. */
  id?: string;
}

async function cliente() {
  return clienteServidor();
}

function atualizarTelas(propostaId?: string, negocioId?: string) {
  revalidatePath("/propostas");
  revalidatePath("/hoje");
  if (propostaId) revalidatePath(`/propostas/${propostaId}`);
  if (negocioId) revalidatePath(`/negocios/${negocioId}`);
  revalidatePath("/negocios");
}

/* ------------------------------------------------ Criar e versionar */

export async function gerarProposta(
  negocioId: string,
  formato: string,
): Promise<EstadoProposta> {
  if (!negocioId) return { erro: "Negócio não encontrado." };
  if (!ehFormatoProposta(formato)) return { erro: "Escolha o formato da proposta." };

  const supabase = await cliente();
  const { data, error } = await supabase.rpc("criar_proposta", {
    p_negocio: negocioId,
    p_formato: formato,
  });

  if (error || !data) {
    registrarFalha("criar_proposta", error);
    return { erro: mensagemDoBanco(error, "Não foi possível gerar a proposta.") };
  }

  atualizarTelas(data, negocioId);
  return { ok: true, id: data };
}

export async function novaVersao(propostaId: string): Promise<EstadoProposta> {
  const supabase = await cliente();
  const { data, error } = await supabase.rpc("nova_versao_proposta", {
    p_proposta: propostaId,
  });

  if (error || !data) {
    registrarFalha("nova_versao_proposta", error);
    return { erro: mensagemDoBanco(error, "Não foi possível criar a nova versão.") };
  }

  atualizarTelas(data);
  revalidatePath(`/propostas/${propostaId}`);
  return { ok: true, id: data };
}

/**
 * Põe um produto do catálogo no rascunho (ADM-43). O banco copia nome,
 * linha, descrição, texto, incluso, imagem, condições padrão e as cobranças
 * ativas, recusa produto repetido e recalcula os totais.
 *
 * Devolve o id do item novo, para a tela abrir a seção dele e rolar até lá.
 */
export async function adicionarProduto(
  propostaId: string,
  produtoId: string,
  quantidade: string,
): Promise<EstadoProposta> {
  if (!produtoId) return { erro: "Escolha o produto." };

  const quantos = lerMoeda(quantidade);
  if (quantos <= 0) return { erro: "A quantidade precisa ser maior que zero." };

  const supabase = await cliente();
  const { data, error } = await supabase.rpc("adicionar_produto_proposta", {
    p_proposta: propostaId,
    p_produto: produtoId,
    p_quantidade: quantos,
  });

  if (error || !data) {
    registrarFalha("adicionar_produto_proposta", error);
    return {
      erro: mensagemDoBanco(error, "Não foi possível adicionar o produto."),
    };
  }

  atualizarTelas(propostaId);
  return { ok: true, id: data };
}

/* ----------------------------------------------------------- Fluxo */

/** Chama uma função do fluxo e devolve a mensagem do banco quando falha. */
async function chamarFluxo(
  nome:
    | "enviar_proposta_para_aprovacao"
    | "aprovar_proposta"
    | "marcar_proposta_enviada"
    | "registrar_aceite_proposta"
    | "cancelar_proposta",
  propostaId: string,
  padrao: string,
): Promise<EstadoProposta> {
  const supabase = await cliente();
  const { error } = await supabase.rpc(nome, { p_proposta: propostaId });

  if (error) {
    registrarFalha(nome, error);
    return { erro: mensagemDoBanco(error, padrao) };
  }

  const negocioId = await negocioDaProposta(supabase, propostaId);
  atualizarTelas(propostaId, negocioId);
  return { ok: true, id: propostaId };
}

async function negocioDaProposta(
  supabase: Awaited<ReturnType<typeof clienteServidor>>,
  propostaId: string,
): Promise<string | undefined> {
  const { data } = await supabase
    .from("propostas")
    .select("negocio_id")
    .eq("id", propostaId)
    .maybeSingle();
  return data?.negocio_id ?? undefined;
}

export async function enviarParaAprovacao(
  propostaId: string,
): Promise<EstadoProposta> {
  return chamarFluxo(
    "enviar_proposta_para_aprovacao",
    propostaId,
    "Não foi possível enviar a proposta para aprovação.",
  );
}

export async function aprovarProposta(propostaId: string): Promise<EstadoProposta> {
  return chamarFluxo(
    "aprovar_proposta",
    propostaId,
    "Não foi possível aprovar a proposta.",
  );
}

export async function marcarComoEnviada(
  propostaId: string,
): Promise<EstadoProposta> {
  return chamarFluxo(
    "marcar_proposta_enviada",
    propostaId,
    "Não foi possível marcar a proposta como enviada.",
  );
}

export async function cancelarProposta(propostaId: string): Promise<EstadoProposta> {
  return chamarFluxo(
    "cancelar_proposta",
    propostaId,
    "Não foi possível cancelar a proposta.",
  );
}

export async function devolverProposta(
  propostaId: string,
  comentario: string,
): Promise<EstadoProposta> {
  const texto = comentario.trim();
  if (!texto) return { erro: "Escreva o motivo da devolução." };

  const supabase = await cliente();
  const { error } = await supabase.rpc("devolver_proposta", {
    p_proposta: propostaId,
    p_comentario: texto,
  });

  if (error) {
    registrarFalha("devolver_proposta", error);
    return { erro: mensagemDoBanco(error, "Não foi possível devolver a proposta.") };
  }

  atualizarTelas(propostaId);
  return { ok: true, id: propostaId };
}

/** Aceite: o banco move o negócio para a etapa de Ganho do funil. */
export async function registrarAceite(propostaId: string): Promise<EstadoProposta> {
  return chamarFluxo(
    "registrar_aceite_proposta",
    propostaId,
    "Não foi possível registrar o aceite.",
  );
}

/**
 * Recusa. Mover o negócio para Perdido é escolha de quem registra, e aí o
 * motivo vem junto, como na mudança de etapa pelo kanban.
 */
export async function registrarRecusa(
  propostaId: string,
  moverParaPerdido: boolean,
  motivoId: string | null,
  observacao: string,
): Promise<EstadoProposta> {
  if (moverParaPerdido && !motivoId) {
    return { erro: "Escolha o motivo da perda." };
  }

  const supabase = await cliente();
  const { error } = await supabase.rpc("registrar_recusa_proposta", {
    p_proposta: propostaId,
    p_mover_para_perdido: moverParaPerdido,
    // Os parâmetros são opcionais na função: ausente é o mesmo que nulo.
    p_motivo: moverParaPerdido ? (motivoId ?? undefined) : undefined,
    p_obs: moverParaPerdido ? observacao.trim() || undefined : undefined,
  });

  if (error) {
    registrarFalha("registrar_recusa_proposta", error);
    return { erro: mensagemDoBanco(error, "Não foi possível registrar a recusa.") };
  }

  const negocioId = await negocioDaProposta(supabase, propostaId);
  atualizarTelas(propostaId, negocioId);
  return { ok: true, id: propostaId };
}

/* -------------------------------------------------- Edição do rascunho */

export interface DadosDaProposta {
  formato: string;
  titulo: string;
  clienteNome: string;
  contatoNome: string;
  contatoEmail: string;
  validade: string;
}

/**
 * O cabeçalho do rascunho. Condições e observações têm ação própria: os dois
 * blocos salvam sozinhos, e mandar a linha inteira de cada um faria o último
 * a salvar apagar o que o outro escreveu.
 *
 * A trava de "só rascunho edita" é do banco, que recusa com a mensagem
 * pronta se a proposta já saiu do rascunho.
 */
export async function salvarDadosDaProposta(
  propostaId: string,
  dados: DadosDaProposta,
): Promise<EstadoProposta> {
  if (!dados.titulo.trim()) return { erro: "Escreva o título da proposta." };
  if (!ehFormatoProposta(dados.formato)) {
    return { erro: "Escolha o formato da proposta." };
  }

  return atualizarProposta(propostaId, {
    formato: dados.formato,
    titulo: dados.titulo.trim(),
    cliente_nome: dados.clienteNome.trim() || null,
    contato_nome: dados.contatoNome.trim() || null,
    contato_email: dados.contatoEmail.trim() || null,
    validade: dados.validade || null,
  });
}

/** Condições gerais e observações internas, do bloco de baixo. */
export async function salvarCondicoes(
  propostaId: string,
  condicoesGerais: string,
  observacoes: string,
): Promise<EstadoProposta> {
  return atualizarProposta(propostaId, {
    condicoes_gerais: condicoesGerais.trim() || null,
    observacoes: observacoes.trim() || null,
  });
}

async function atualizarProposta(
  propostaId: string,
  mudanca: TabelaUpdate<"propostas">,
): Promise<EstadoProposta> {
  const supabase = await cliente();
  const { data, error } = await supabase
    .from("propostas")
    .update(mudanca)
    .eq("id", propostaId)
    .select("id");

  if (error) {
    registrarFalha("propostas.update", error);
    return { erro: mensagemDoBanco(error, "Não foi possível salvar a proposta.") };
  }
  if (!data?.length) {
    return { erro: "A proposta não foi encontrada, ou você não pode editá-la." };
  }

  atualizarTelas(propostaId);
  return { ok: true, id: propostaId };
}

export interface DadosDoItem {
  nome: string;
  descricao: string;
  textoProposta: string;
  incluso: string[];
  condicoes: string;
  quantidade: string;
}

/**
 * Um item da proposta. Editar aqui não toca no negócio nem no catálogo: o
 * item é um retrato, tirado quando a proposta nasceu (ADM-36, seção 3).
 */
export async function salvarItem(
  itemId: string,
  propostaId: string,
  dados: DadosDoItem,
): Promise<EstadoProposta> {
  if (!dados.nome.trim()) return { erro: "Escreva o nome do produto." };

  const quantidade = lerMoeda(dados.quantidade);
  if (quantidade <= 0) return { erro: "A quantidade precisa ser maior que zero." };

  const supabase = await cliente();
  const { data, error } = await supabase
    .from("proposta_itens")
    .update({
      nome: dados.nome.trim(),
      descricao: dados.descricao.trim() || null,
      texto_proposta: dados.textoProposta.trim() || null,
      incluso: dados.incluso.map((i) => i.trim()).filter(Boolean),
      condicoes: dados.condicoes.trim() || null,
      quantidade,
    })
    .eq("id", itemId)
    .select("id");

  if (error) {
    registrarFalha("proposta_itens.update", error);
    return { erro: mensagemDoBanco(error, "Não foi possível salvar o produto.") };
  }
  if (!data?.length) return { erro: "O produto não foi encontrado." };

  atualizarTelas(propostaId);
  return { ok: true, id: propostaId };
}

export async function removerItem(
  itemId: string,
  propostaId: string,
): Promise<EstadoProposta> {
  const supabase = await cliente();
  const { error } = await supabase.from("proposta_itens").delete().eq("id", itemId);

  if (error) {
    registrarFalha("proposta_itens.delete", error);
    return { erro: mensagemDoBanco(error, "Não foi possível tirar o produto.") };
  }

  atualizarTelas(propostaId);
  return { ok: true, id: propostaId };
}

/** Troca a ordem de dois itens, que é como a tela sobe e desce um produto. */
export async function trocarOrdemItens(
  a: { id: string; ordem: number },
  b: { id: string; ordem: number },
  propostaId: string,
): Promise<EstadoProposta> {
  const supabase = await cliente();

  const primeiro = await supabase
    .from("proposta_itens")
    .update({ ordem: b.ordem })
    .eq("id", a.id)
    .select("id");

  if (primeiro.error) {
    registrarFalha("proposta_itens.update (ordem)", primeiro.error);
    return { erro: mensagemDoBanco(primeiro.error, "Não foi possível reordenar.") };
  }
  if (!primeiro.data?.length) return { erro: "O produto não foi encontrado." };

  const segundo = await supabase
    .from("proposta_itens")
    .update({ ordem: a.ordem })
    .eq("id", b.id)
    .select("id");

  if (segundo.error) {
    registrarFalha("proposta_itens.update (ordem)", segundo.error);
    return { erro: mensagemDoBanco(segundo.error, "Não foi possível reordenar.") };
  }

  atualizarTelas(propostaId);
  return { ok: true, id: propostaId };
}

export interface DadosDaCobrancaDaProposta {
  valor: string;
  volumeMensal: string;
  quantidade: string;
  descricao: string;
}

/**
 * Lê um campo que pode ficar em branco. Branco vira null, e não zero: é a
 * diferença entre "ainda não informei" e "informei que é zero".
 */
function numeroOuNulo(bruto: string): number | null {
  if (!bruto.trim()) return null;
  const valor = lerMoeda(bruto);
  return valor < 0 ? 0 : valor;
}

/**
 * Uma cobrança da proposta. Forma, frequência e unidade não mudam: vieram do
 * negócio, que as copiou do catálogo. O que muda aqui é o valor, o volume, a
 * quantidade e a descrição.
 */
export async function salvarCobranca(
  cobrancaId: string,
  propostaId: string,
  dados: DadosDaCobrancaDaProposta,
): Promise<EstadoProposta> {
  const valor = lerMoeda(dados.valor);
  if (valor < 0) return { erro: "O valor da cobrança não pode ser negativo." };

  const supabase = await cliente();
  const { data, error } = await supabase
    .from("proposta_cobrancas")
    .update({
      valor,
      volume_mensal_estimado: numeroOuNulo(dados.volumeMensal),
      quantidade: numeroOuNulo(dados.quantidade),
      descricao: dados.descricao.trim() || null,
    })
    .eq("id", cobrancaId)
    .select("id");

  if (error) {
    registrarFalha("proposta_cobrancas.update", error);
    return { erro: mensagemDoBanco(error, "Não foi possível salvar a cobrança.") };
  }
  if (!data?.length) return { erro: "A cobrança não foi encontrada." };

  atualizarTelas(propostaId);
  return { ok: true, id: propostaId };
}

export async function removerCobranca(
  cobrancaId: string,
  propostaId: string,
): Promise<EstadoProposta> {
  const supabase = await cliente();
  const { error } = await supabase
    .from("proposta_cobrancas")
    .delete()
    .eq("id", cobrancaId);

  if (error) {
    registrarFalha("proposta_cobrancas.delete", error);
    return { erro: mensagemDoBanco(error, "Não foi possível tirar a cobrança.") };
  }

  atualizarTelas(propostaId);
  return { ok: true, id: propostaId };
}
