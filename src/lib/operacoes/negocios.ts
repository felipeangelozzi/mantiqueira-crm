import "server-only";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";

import type { TabelaUpdate } from "@/lib/supabase/tipos";
import { abrir, type FonteDoCliente, type ResultadoOperacao } from "./comum";

/**
 * Escrita de negócios: criar, salvar, mover de etapa e pôr produto.
 *
 * Saiu de `src/app/(app)/negocios/acoes.ts` na etapa 3 do ADM-52, sem mudar
 * nada do que a tela fazia. A action continua existindo; ela só perdeu o
 * miolo e ganhou o `revalidatePath`.
 */

/**
 * Um produto dentro do negócio, como o formulário manda. O item já gravado
 * vem com `id`: é por ele que o salvamento sabe o que manter.
 *
 * O preço não entra aqui. Desde a ADM-39 quem diz quanto o item vale são as
 * cobranças, que o banco copia do catálogo e o detalhe do negócio edita.
 */
export interface ItemEnviado {
  id?: string;
  produtoId: string;
  quantidade: number;
}

export interface DadosDoNegocio {
  titulo: string;
  funilId: string;
  etapaId: string;
  empresaId: string | null;
  contatoId: string | null;
  responsavelId: string | null;
  previsao: string | null;
  motivoPerdaId: string | null;
  motivoPerdaObs: string | null;
  itens: ItemEnviado[];
}

const NAO_ENCONTRADO = "O negócio não foi encontrado, ou você não pode acessá-lo.";

/**
 * Valida o que dá para checar antes de ir ao banco. As travas de verdade
 * estão no banco; isto só evita uma ida à toa e dá a mensagem na hora.
 */
function conferir(dados: DadosDoNegocio): string | null {
  if (!dados.titulo.trim()) return "Escreva um título para o negócio.";
  if (!dados.funilId) return "Escolha o funil.";
  if (!dados.etapaId) return "Escolha a etapa.";
  if (!dados.empresaId && !dados.contatoId) {
    return "Informe a empresa ou o contato do negócio.";
  }
  for (const item of dados.itens) {
    if (!item.produtoId) return "Um dos produtos ficou sem escolha.";
    if (!Number.isFinite(item.quantidade) || item.quantidade <= 0) {
      return "A quantidade de cada produto precisa ser maior que zero.";
    }
  }
  return null;
}

type Cliente = Awaited<ReturnType<typeof abrir>>["supabase"];

/**
 * Os produtos do negócio, item a item: tira os que saíram, atualiza a
 * quantidade dos que ficaram e insere os novos.
 *
 * Antes da ADM-39 isto apagava tudo e reinseria. Hoje não dá: `negocio_cobrancas`
 * cai junto com o item, e com ela o desconto, o volume e a quantidade que o
 * comercial já tinha informado. O item que fica, fica.
 */
async function gravarItens(
  supabase: Cliente,
  negocioId: string,
  itens: ItemEnviado[],
): Promise<string | null> {
  const { data: atuais, error: erroLer } = await supabase
    .from("negocio_produtos")
    .select("id, produto_id, quantidade")
    .eq("negocio_id", negocioId);

  if (erroLer) {
    registrarFalha("negocio_produtos.select (salvar)", erroLer);
    return mensagemDoBanco(erroLer, "Não foi possível salvar os produtos.");
  }

  const mantidos = new Set(itens.map((i) => i.id).filter((v): v is string => !!v));
  const saindo = (atuais ?? []).filter((a) => !mantidos.has(a.id)).map((a) => a.id);

  if (saindo.length) {
    const { error } = await supabase
      .from("negocio_produtos")
      .delete()
      .in("id", saindo);

    if (error) {
      registrarFalha("negocio_produtos.delete", error);
      return mensagemDoBanco(error, "Não foi possível tirar o produto do negócio.");
    }
  }

  const porId = new Map((atuais ?? []).map((a) => [a.id, a]));

  for (const item of itens) {
    if (!item.id) continue;
    const antes = porId.get(item.id);
    // Só vai ao banco o que mudou: cada update dispara o recálculo do negócio.
    if (!antes || antes.quantidade === item.quantidade) continue;

    const { error } = await supabase
      .from("negocio_produtos")
      .update({ quantidade: item.quantidade })
      .eq("id", item.id);

    if (error) {
      registrarFalha("negocio_produtos.update (quantidade)", error);
      return mensagemDoBanco(error, "Não foi possível salvar os produtos.");
    }
  }

  const novos = itens.filter((i) => !i.id);
  if (novos.length) {
    // O gatilho do banco copia as cobranças ativas do produto a cada insert.
    const { error } = await supabase.from("negocio_produtos").insert(
      novos.map((i) => ({
        negocio_id: negocioId,
        produto_id: i.produtoId,
        quantidade: i.quantidade,
      })),
    );

    if (error) {
      registrarFalha("negocio_produtos.insert", error);
      return mensagemDoBanco(error, "Não foi possível salvar os produtos.");
    }
  }

  return null;
}

export async function criarNegocio(
  dados: DadosDoNegocio,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  const problema = conferir(dados);
  if (problema) return { erro: problema };

  const { supabase, userId } = await abrir(fonte);

  const { data, error } = await supabase
    .from("negocios")
    .insert({
      titulo: dados.titulo.trim(),
      funil_id: dados.funilId,
      etapa_id: dados.etapaId,
      empresa_id: dados.empresaId,
      contato_id: dados.contatoId,
      // Quem cria é o responsável, a menos que escolha outro.
      responsavel_id: dados.responsavelId ?? userId,
      previsao_fechamento: dados.previsao || null,
      // valor_setup, valor_mensal, valor_anual e rap são
      // calculados pelo banco a partir das cobranças: nunca os gravamos.
      // `origem` também é do banco, por default de coluna (ADM-52, etapa 3).
      motivo_perda_id: dados.motivoPerdaId,
      motivo_perda_obs: dados.motivoPerdaObs?.trim() || null,
      criado_por: userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    registrarFalha("negocios.insert", error);
    return { erro: mensagemDoBanco(error) };
  }

  const erroItens = await gravarItens(supabase, data.id, dados.itens);
  if (erroItens) {
    // O negócio já existe: avisar é melhor que fingir que nada foi salvo.
    return { erro: `Negócio criado, mas os produtos não entraram. ${erroItens}`, id: data.id };
  }

  return { ok: true, id: data.id };
}

export async function salvarNegocio(
  id: string,
  dados: DadosDoNegocio,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  const problema = conferir(dados);
  if (problema) return { erro: problema };

  const { supabase } = await abrir(fonte);

  const { data, error } = await supabase
    .from("negocios")
    .update({
      titulo: dados.titulo.trim(),
      funil_id: dados.funilId,
      etapa_id: dados.etapaId,
      empresa_id: dados.empresaId,
      contato_id: dados.contatoId,
      responsavel_id: dados.responsavelId,
      previsao_fechamento: dados.previsao || null,
      motivo_perda_id: dados.motivoPerdaId,
      motivo_perda_obs: dados.motivoPerdaObs?.trim() || null,
    })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("negocios.update", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) {
    return { erro: "O negócio não foi encontrado, ou você não pode editá-lo." };
  }

  const erroItens = await gravarItens(supabase, id, dados.itens);
  if (erroItens) return { erro: erroItens, id };

  return { ok: true, id };
}

/**
 * Mover de etapa. O arrastar no kanban é otimista: a tela já mostra o cartão
 * na coluna nova e, se isto devolver erro, ela desfaz e mostra a mensagem
 * (critério 13).
 */
export async function moverEtapa(
  id: string,
  etapaId: string,
  motivoPerdaId?: string | null,
  motivoPerdaObs?: string | null,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  if (!etapaId) return { erro: "Escolha a etapa de destino." };

  const { supabase } = await abrir(fonte);

  const mudanca: TabelaUpdate<"negocios"> = { etapa_id: etapaId };
  // Só mexe no motivo quando quem chamou mandou: mover de volta para uma
  // etapa aberta mantém o que já estava gravado, e o negócio reabre pelo
  // gatilho.
  if (motivoPerdaId !== undefined) mudanca.motivo_perda_id = motivoPerdaId;
  if (motivoPerdaObs !== undefined) {
    mudanca.motivo_perda_obs = motivoPerdaObs?.trim() || null;
  }

  const { data, error } = await supabase
    .from("negocios")
    .update(mudanca)
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("negocios.update (etapa)", error);
    return { erro: mensagemDoBanco(error, "Não foi possível mover o negócio.") };
  }
  if (!data?.length) {
    return { erro: "O negócio não foi encontrado, ou você não pode movê-lo." };
  }

  return { ok: true, id };
}

/* ------------------------------------------------- Produto no negócio */

/**
 * Põe um produto no negócio. É o mesmo insert que `gravarItens` faz com os
 * itens novos, isolado para quem põe um de cada vez; o gatilho do banco copia
 * as cobranças ativas do catálogo logo depois.
 *
 * `volumeMensal` só vale para as cobranças em percentual, que são as que
 * precisam dele para o negócio valer alguma coisa. Nas outras o valor é
 * ignorado, e não zerado: inventar um volume onde ele não existe seria pior.
 */
export async function adicionarProduto(
  negocioId: string,
  produtoId: string,
  quantidade: number,
  volumeMensal: number | null,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  if (!negocioId) return { erro: NAO_ENCONTRADO };
  if (!produtoId) return { erro: "Escolha o produto." };
  if (!Number.isFinite(quantidade) || quantidade <= 0) {
    return { erro: "A quantidade precisa ser maior que zero." };
  }

  const { supabase } = await abrir(fonte);

  const { data, error } = await supabase
    .from("negocio_produtos")
    .insert({ negocio_id: negocioId, produto_id: produtoId, quantidade })
    .select("id")
    .single();

  if (error || !data) {
    registrarFalha("negocio_produtos.insert (avulso)", error);
    return {
      erro: mensagemDoBanco(error, "Não foi possível pôr o produto no negócio."),
    };
  }

  if (volumeMensal != null && volumeMensal >= 0) {
    const { error: erroVolume } = await supabase
      .from("negocio_cobrancas")
      .update({ volume_mensal_estimado: volumeMensal })
      .eq("negocio_produto_id", data.id)
      .eq("forma", "percentual");

    // O produto já entrou: falhar aqui só deixa o volume em branco, que é o
    // mesmo estado de quem põe o produto pela tela e preenche depois.
    if (erroVolume) {
      registrarFalha("negocio_cobrancas.update (volume)", erroVolume);
    }
  }

  return { ok: true, id: data.id };
}

