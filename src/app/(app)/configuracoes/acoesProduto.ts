"use server";

import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { lerMoeda } from "@/lib/dinheiro";
import {
  ehCalculoLinha,
  ehFaixaCobranca,
  ehFormaCobranca,
  ehFrequenciaCobranca,
  ehPapelProduto,
} from "@/lib/rotulos";
import {
  problemaDaImagem,
  problemaDoAnexoProduto,
} from "@/lib/produto";
import { BUCKET_PRODUTO } from "@/lib/consultas/negocios";
import type { EstadoAcao } from "./acoesFunil";

/**
 * Catálogo de produtos (ADM-39): linhas de negócio, o produto em si, as
 * cobranças e os arquivos. Escrever é só para admin, e a trava está na regra
 * de linha do banco. No `update` a regra não dá erro: ela simplesmente não
 * acha a linha, então toda escrita pede o `select` de volta e trata "nenhuma
 * linha" como falta de permissão, igual a `acoesFunil.ts`.
 */
const SEM_PERMISSAO = "Só quem é admin pode mudar esta configuração.";

async function cliente() {
  return clienteServidor();
}

function atualizarTelas(produtoId?: string) {
  revalidatePath("/configuracoes");
  revalidatePath("/negocios");
  if (produtoId) revalidatePath(`/configuracoes/produtos/${produtoId}`);
}

/** Estado das ações que criam algo e precisam devolver o id. */
export interface EstadoComId extends EstadoAcao {
  id?: string;
}

/* ------------------------------------------------ Linhas de negócio */

export async function criarLinha(nome: string): Promise<EstadoAcao> {
  const limpo = nome.trim();
  if (!limpo) return { erro: "Escreva o nome da linha de negócio." };

  const supabase = await cliente();
  const { data: ultima } = await supabase
    .from("linhas_negocio")
    .select("ordem")
    .order("ordem", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase
    .from("linhas_negocio")
    .insert({ nome: limpo, ordem: (ultima?.ordem ?? 0) + 1 });

  if (error) {
    registrarFalha("linhas_negocio.insert", error);
    return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
  }

  atualizarTelas();
  return { ok: true };
}

export async function salvarLinha(id: string, nome: string): Promise<EstadoAcao> {
  const limpo = nome.trim();
  if (!limpo) return { erro: "Escreva o nome da linha de negócio." };

  const supabase = await cliente();
  const { data, error } = await supabase
    .from("linhas_negocio")
    .update({ nome: limpo })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("linhas_negocio.update", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas();
  return { ok: true };
}

export async function ativarLinha(id: string, ativo: boolean): Promise<EstadoAcao> {
  const supabase = await cliente();
  const { data, error } = await supabase
    .from("linhas_negocio")
    .update({ ativo })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("linhas_negocio.update (ativo)", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas();
  return { ok: true };
}

export async function trocarOrdemLinhas(
  a: { id: string; ordem: number },
  b: { id: string; ordem: number },
): Promise<EstadoAcao> {
  return trocarOrdem("linhas_negocio", a, b);
}

/**
 * Como a linha calcula a Receita Anual Potencial: Padrão ou Política molPay
 * (30/10/2026).
 *
 * Só o Super Admin troca, e a trava de verdade é do banco: o gatilho
 * `t_linha_calculo_validar` recusa a troca enquanto houver negócio ABERTO
 * com produto da linha, porque trocar recalcularia todos eles de uma vez e o
 * número combinado com o cliente mudaria sozinho. A mensagem do gatilho
 * chega aqui pronta, por `mensagemDoBanco`.
 */
export async function trocarCalculoDaLinha(
  id: string,
  calculo: string,
): Promise<EstadoAcao> {
  if (!ehCalculoLinha(calculo)) return { erro: "Escolha como a linha calcula." };

  const supabase = await cliente();
  const { data, error } = await supabase
    .from("linhas_negocio")
    .update({ calculo })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("linhas_negocio.update (calculo)", error);
    return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  // Trocar para molPay sem política deixaria a linha sem parâmetro nenhum, e
  // o banco só calcula quando acha a linha_politica. A linha nasce com os
  // padrões da tabela, que o admin ajusta na seção Política comercial.
  if (calculo === "molpay") {
    const { error: erroPolitica } = await supabase
      .from("linha_politica")
      .upsert({ linha_negocio_id: id }, { onConflict: "linha_negocio_id", ignoreDuplicates: true });
    if (erroPolitica) registrarFalha("linha_politica.upsert", erroPolitica);
  }

  atualizarTelas();
  return { ok: true };
}

/** Os parâmetros da política comercial, como a tela mandou. */
export interface DadosDaPolitica {
  pilotoTpvAcumulado: string;
  pilotoDias: string;
  escalaTpvMensal: string;
  devolucaoMeses: string;
  devolucaoPctFatura: string;
  comissaoTpvPct: string;
  comissaoPorRevenda: string;
  descontoMaxUnico: string;
  adesaoPadraoPct: string;
  rampaPadraoMeses: string;
  pctSplitadoPadrao: string;
}

function inteiro(texto: string): number {
  const n = Number.parseInt(texto, 10);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Salvar a política recalcula todos os negócios da linha: quem faz isso é o
 * gatilho `t_linha_politica_recalcular`, no banco. A tela só grava e espera.
 */
export async function salvarPolitica(
  linhaId: string,
  dados: DadosDaPolitica,
): Promise<EstadoAcao> {
  const colunas = {
    linha_negocio_id: linhaId,
    piloto_tpv_acumulado: lerMoeda(dados.pilotoTpvAcumulado),
    piloto_dias: inteiro(dados.pilotoDias),
    escala_tpv_mensal: lerMoeda(dados.escalaTpvMensal),
    devolucao_meses: inteiro(dados.devolucaoMeses),
    devolucao_pct_fatura: lerMoeda(dados.devolucaoPctFatura),
    comissao_tpv_pct: lerMoeda(dados.comissaoTpvPct),
    comissao_por_revenda: lerMoeda(dados.comissaoPorRevenda),
    desconto_max_unico: lerMoeda(dados.descontoMaxUnico),
    adesao_padrao_pct: lerMoeda(dados.adesaoPadraoPct),
    rampa_padrao_meses: inteiro(dados.rampaPadraoMeses),
    pct_splitado_padrao: lerMoeda(dados.pctSplitadoPadrao),
  };

  // O que dá para conferir antes de ir ao banco; os `check` da tabela são a
  // trava, e a mensagem deles chegaria em inglês.
  if (colunas.piloto_dias < 0) return { erro: "O prazo do piloto não pode ser negativo." };
  if (colunas.devolucao_meses < 0) {
    return { erro: "Os meses de devolução do setup não podem ser negativos." };
  }
  if (colunas.rampa_padrao_meses < 1 || colunas.rampa_padrao_meses > 12) {
    return { erro: "A rampa padrão precisa estar entre 1 e 12 meses." };
  }
  for (const [nome, valor] of [
    ["A devolução por fatura", colunas.devolucao_pct_fatura],
    ["A comissão sobre o TPV", colunas.comissao_tpv_pct],
    ["A adesão padrão", colunas.adesao_padrao_pct],
    ["O % splitado padrão", colunas.pct_splitado_padrao],
  ] as const) {
    if (valor < 0 || valor > 100) return { erro: `${nome} precisa estar entre 0% e 100%.` };
  }

  const supabase = await cliente();
  const { data, error } = await supabase
    .from("linha_politica")
    .upsert(colunas, { onConflict: "linha_negocio_id" })
    .select("linha_negocio_id");

  if (error) {
    registrarFalha("linha_politica.upsert", error);
    return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  // A política mexe no valor de todo negócio da linha.
  atualizarTelas();
  revalidatePath("/negocios", "layout");
  return { ok: true };
}

/* -------------------------------------------------------- Produtos */

export interface DadosDoProduto {
  nome: string;
  linhaNegocioId: string | null;
  descricao: string;
}

/**
 * Cria o produto com o mínimo e devolve o id: a página de edição é que
 * recebe imagem, cobranças, proposta e anexo, porque o caminho do arquivo no
 * bucket precisa do id do produto.
 */
export async function criarProduto(dados: DadosDoProduto): Promise<EstadoComId> {
  const nome = dados.nome.trim();
  if (!nome) return { erro: "Escreva o nome do produto." };

  const supabase = await cliente();
  const { data: ultimo } = await supabase
    .from("produtos")
    .select("ordem")
    .order("ordem", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await supabase
    .from("produtos")
    .insert({
      nome,
      linha_negocio_id: dados.linhaNegocioId || null,
      descricao: dados.descricao.trim() || null,
      ordem: (ultimo?.ordem ?? 0) + 1,
    })
    .select("id")
    .single();

  if (error || !data) {
    registrarFalha("produtos.insert", error);
    return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
  }

  atualizarTelas(data.id);
  return { ok: true, id: data.id };
}

export interface DadosDeEdicaoDoProduto extends DadosDoProduto {
  ativo: boolean;
  ordem: string;
  /**
   * produtos.papel: Base, Adicional ou Pacote. Só vale nas linhas que
   * calculam pela política molPay; nas outras o campo nem aparece, e vazio
   * grava null (30/10/2026).
   */
  papel: string;
}

/**
 * A seção Dados da página do produto. `valor_setup` e `valor_mensal` ficaram
 * obsoletos na ADM-39 e não são mais gravados: quem diz o preço são as
 * cobranças.
 */
export async function salvarProduto(
  id: string,
  dados: DadosDeEdicaoDoProduto,
): Promise<EstadoAcao> {
  const nome = dados.nome.trim();
  if (!nome) return { erro: "Escreva o nome do produto." };

  const ordem = Number.parseInt(dados.ordem, 10);

  const supabase = await cliente();
  const { data, error } = await supabase
    .from("produtos")
    .update({
      nome,
      linha_negocio_id: dados.linhaNegocioId || null,
      descricao: dados.descricao.trim() || null,
      ativo: dados.ativo,
      ordem: Number.isFinite(ordem) ? ordem : 0,
      papel: ehPapelProduto(dados.papel) ? dados.papel : null,
    })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("produtos.update", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas(id);
  return { ok: true };
}

export async function ativarProduto(id: string, ativo: boolean): Promise<EstadoAcao> {
  const supabase = await cliente();
  const { data, error } = await supabase
    .from("produtos")
    .update({ ativo })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("produtos.update (ativo)", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas(id);
  return { ok: true };
}

/**
 * A seção Proposta: o texto com marcação simples, a lista "O que está
 * incluso" e as condições padrão, que a proposta copia para cada item
 * (ADM-36).
 */
export async function salvarProposta(
  id: string,
  texto: string,
  incluso: string[],
  condicoesPadrao: string,
): Promise<EstadoAcao> {
  const supabase = await cliente();
  const { data, error } = await supabase
    .from("produtos")
    .update({
      texto_proposta: texto.trim() || null,
      incluso: incluso.map((i) => i.trim()).filter(Boolean),
      condicoes_padrao: condicoesPadrao.trim() || null,
    })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("produtos.update (proposta)", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas(id);
  return { ok: true };
}

/* ------------------------------------------------------- Cobranças */

export interface DadosDaCobranca {
  forma: string;
  frequencia: string;
  /** Como a pessoa digitou: R$ em fixo e por unidade, % em percentual. */
  valor: string;
  unidade: string;
  descricao: string;
  /**
   * produto_cobrancas.faixa: `todas` vale assim que o piloto acaba,
   * `escala` só na faixa Escala. A da Escala não entra no total mensal da
   * proposta: o banco a exclui em `recalcular_totais_proposta`.
   */
  faixa: string;
}

/**
 * O que a tela consegue conferir antes de ir ao banco. As travas de verdade
 * são as restrições de `produto_cobrancas`; isto evita uma ida à toa e dá a
 * mensagem na hora.
 */
function conferirCobranca(dados: DadosDaCobranca): string | null {
  if (!ehFormaCobranca(dados.forma)) return "Escolha como o produto cobra.";
  if (!ehFrequenciaCobranca(dados.frequencia)) {
    return "Escolha a frequência da cobrança.";
  }

  const valor = lerMoeda(dados.valor);
  if (valor < 0) return "O valor da cobrança não pode ser negativo.";

  if (dados.forma === "percentual") {
    if (dados.frequencia !== "mensal") return "Cobrança em percentual é sempre mensal.";
    if (valor > 100) return "O percentual não pode passar de 100%.";
  }

  if (dados.forma === "por_unidade" && !dados.unidade.trim()) {
    return 'Escreva a unidade da cobrança, por exemplo "loja" ou "usuário".';
  }

  if (!ehFaixaCobranca(dados.faixa)) return "Escolha a faixa da cobrança.";

  // A cobrança da Escala é mensal por natureza: ela incide sobre o TPV do
  // mês, como o percentual.
  if (dados.faixa === "escala" && dados.frequencia !== "mensal") {
    return "Cobrança da faixa Escala é sempre mensal.";
  }

  return null;
}

/** As colunas da cobrança, com os campos que não valem para a forma zerados. */
function colunasDaCobranca(dados: DadosDaCobranca) {
  return {
    forma: dados.forma,
    // O banco recusa percentual que não seja mensal; a tela também trava o
    // seletor, e aqui a conta fecha de novo.
    frequencia: dados.forma === "percentual" ? "mensal" : dados.frequencia,
    valor: lerMoeda(dados.valor),
    unidade: dados.forma === "por_unidade" ? dados.unidade.trim() : null,
    descricao: dados.descricao.trim() || null,
    faixa: ehFaixaCobranca(dados.faixa) ? dados.faixa : "todas",
  };
}

export async function criarCobranca(
  produtoId: string,
  dados: DadosDaCobranca,
): Promise<EstadoAcao> {
  const problema = conferirCobranca(dados);
  if (problema) return { erro: problema };

  const supabase = await cliente();
  const { data: ultima } = await supabase
    .from("produto_cobrancas")
    .select("ordem")
    .eq("produto_id", produtoId)
    .order("ordem", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("produto_cobrancas").insert({
    produto_id: produtoId,
    ...colunasDaCobranca(dados),
    ordem: (ultima?.ordem ?? 0) + 1,
  });

  if (error) {
    registrarFalha("produto_cobrancas.insert", error);
    return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
  }

  atualizarTelas(produtoId);
  return { ok: true };
}

export async function salvarCobranca(
  id: string,
  produtoId: string,
  dados: DadosDaCobranca,
): Promise<EstadoAcao> {
  const problema = conferirCobranca(dados);
  if (problema) return { erro: problema };

  const supabase = await cliente();
  const { data, error } = await supabase
    .from("produto_cobrancas")
    .update(colunasDaCobranca(dados))
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("produto_cobrancas.update", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas(produtoId);
  return { ok: true };
}

/**
 * Cobrança inativa some do cadastro e deixa de ser copiada para negócio novo.
 * Os negócios que já a copiaram não mudam: lá a cobrança é cópia, como o
 * preço do produto sempre foi.
 */
export async function ativarCobranca(
  id: string,
  produtoId: string,
  ativo: boolean,
): Promise<EstadoAcao> {
  const supabase = await cliente();
  const { data, error } = await supabase
    .from("produto_cobrancas")
    .update({ ativo })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("produto_cobrancas.update (ativo)", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas(produtoId);
  return { ok: true };
}

export async function trocarOrdemCobrancas(
  a: { id: string; ordem: number },
  b: { id: string; ordem: number },
  produtoId: string,
): Promise<EstadoAcao> {
  const estado = await trocarOrdem("produto_cobrancas", a, b);
  if (estado.ok) atualizarTelas(produtoId);
  return estado;
}

/* --------------------------------------------- Imagem e anexo */

/** Nome de arquivo que o Storage aceita no caminho, sem perder a extensão. */
function nomeSeguro(bruto: string): string {
  const limpo = (bruto ?? "")
    // "Proposta Órbita" vira "Proposta-Orbita": o caminho só aceita ASCII.
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
  return (limpo || "arquivo").slice(0, 80);
}

function extensaoDe(nome: string): string {
  const achado = /\.([A-Za-z0-9]{1,8})$/.exec(nome ?? "");
  return achado ? achado[1].toLowerCase() : "png";
}

/** Apaga o arquivo antigo do bucket. Falhar aqui não desfaz a troca. */
async function apagarDoBucket(
  supabase: Awaited<ReturnType<typeof clienteServidor>>,
  caminho: string | null | undefined,
) {
  if (!caminho) return;
  const { error } = await supabase.storage.from(BUCKET_PRODUTO).remove([caminho]);
  if (error) registrarFalha("storage.remove (produto)", error);
}

/**
 * Imagem do produto: quadrada e até 2 MB. Sobe com nome novo e só então a
 * linha é atualizada, para o produto nunca apontar para um arquivo que não
 * subiu.
 */
export async function enviarImagem(
  produtoId: string,
  dados: FormData,
): Promise<EstadoAcao> {
  const arquivo = dados.get("arquivo");
  if (!(arquivo instanceof File) || !arquivo.size) {
    return { erro: "Escolha uma imagem para enviar." };
  }

  const problema = problemaDaImagem({
    nome: arquivo.name,
    tamanho: arquivo.size,
    tipo: arquivo.type,
  });
  if (problema) return { erro: problema };

  const supabase = await cliente();
  const { data: antes } = await supabase
    .from("produtos")
    .select("imagem_caminho")
    .eq("id", produtoId)
    .maybeSingle();

  const caminho = `produtos/${produtoId}/imagem-${crypto.randomUUID()}.${extensaoDe(
    arquivo.name,
  )}`;

  const { error: erroEnvio } = await supabase.storage
    .from(BUCKET_PRODUTO)
    .upload(caminho, arquivo, {
      contentType: arquivo.type || "application/octet-stream",
      upsert: false,
    });

  if (erroEnvio) {
    registrarFalha("storage.upload (imagem do produto)", erroEnvio);
    return { erro: "Não foi possível enviar a imagem. Tente de novo em instantes." };
  }

  const { data, error } = await supabase
    .from("produtos")
    .update({ imagem_caminho: caminho })
    .eq("id", produtoId)
    .select("id");

  if (error || !data?.length) {
    // A linha não entrou: tira o arquivo órfão do bucket.
    await apagarDoBucket(supabase, caminho);
    registrarFalha("produtos.update (imagem)", error);
    return { erro: error ? mensagemDoBanco(error) : SEM_PERMISSAO };
  }

  await apagarDoBucket(supabase, antes?.imagem_caminho);
  atualizarTelas(produtoId);
  return { ok: true };
}

export async function removerImagem(produtoId: string): Promise<EstadoAcao> {
  const supabase = await cliente();
  const { data, error } = await supabase
    .from("produtos")
    .update({ imagem_caminho: null })
    .eq("id", produtoId)
    .select("id, imagem_caminho");

  if (error) {
    registrarFalha("produtos.update (tirar imagem)", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  // O select devolve a linha depois do update, então o caminho antigo vem de
  // uma leitura própria: aqui basta varrer a pasta do produto.
  await limparArquivosSoltos(supabase, produtoId, "imagem-");
  atualizarTelas(produtoId);
  return { ok: true };
}

/** Anexo contratual padrão: PDF ou Word, até 10 MB. */
export async function enviarAnexo(
  produtoId: string,
  dados: FormData,
): Promise<EstadoAcao> {
  const arquivo = dados.get("arquivo");
  if (!(arquivo instanceof File) || !arquivo.size) {
    return { erro: "Escolha um arquivo para enviar." };
  }

  const problema = problemaDoAnexoProduto({
    nome: arquivo.name,
    tamanho: arquivo.size,
    tipo: arquivo.type,
  });
  if (problema) return { erro: problema };

  const supabase = await cliente();
  const { data: antes } = await supabase
    .from("produtos")
    .select("anexo_caminho")
    .eq("id", produtoId)
    .maybeSingle();

  const caminho = `produtos/${produtoId}/anexo-${crypto.randomUUID()}-${nomeSeguro(
    arquivo.name,
  )}`;

  const { error: erroEnvio } = await supabase.storage
    .from(BUCKET_PRODUTO)
    .upload(caminho, arquivo, {
      contentType: arquivo.type || "application/octet-stream",
      upsert: false,
    });

  if (erroEnvio) {
    registrarFalha("storage.upload (anexo do produto)", erroEnvio);
    return { erro: "Não foi possível enviar o arquivo. Tente de novo em instantes." };
  }

  const { data, error } = await supabase
    .from("produtos")
    .update({ anexo_caminho: caminho, anexo_nome: arquivo.name })
    .eq("id", produtoId)
    .select("id");

  if (error || !data?.length) {
    await apagarDoBucket(supabase, caminho);
    registrarFalha("produtos.update (anexo)", error);
    return { erro: error ? mensagemDoBanco(error) : SEM_PERMISSAO };
  }

  await apagarDoBucket(supabase, antes?.anexo_caminho);
  atualizarTelas(produtoId);
  return { ok: true };
}

export async function removerAnexo(produtoId: string): Promise<EstadoAcao> {
  const supabase = await cliente();
  const { data, error } = await supabase
    .from("produtos")
    .update({ anexo_caminho: null, anexo_nome: null })
    .eq("id", produtoId)
    .select("id");

  if (error) {
    registrarFalha("produtos.update (tirar anexo)", error);
    return { erro: mensagemDoBanco(error) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  await limparArquivosSoltos(supabase, produtoId, "anexo-");
  atualizarTelas(produtoId);
  return { ok: true };
}

/**
 * Tira do bucket os arquivos do produto que ninguém mais aponta. Roda depois
 * de remover a imagem ou o anexo; se falhar, o arquivo fica lá sem aparecer
 * em tela, o que é melhor que travar a remoção.
 */
async function limparArquivosSoltos(
  supabase: Awaited<ReturnType<typeof clienteServidor>>,
  produtoId: string,
  prefixo: "imagem-" | "anexo-",
) {
  const { data, error } = await supabase.storage
    .from(BUCKET_PRODUTO)
    .list(`produtos/${produtoId}`);

  if (error) {
    registrarFalha("storage.list (produto)", error);
    return;
  }

  const alvos = (data ?? [])
    .filter((a) => a.name.startsWith(prefixo))
    .map((a) => `produtos/${produtoId}/${a.name}`);

  if (alvos.length) await apagarVarios(supabase, alvos);
}

async function apagarVarios(
  supabase: Awaited<ReturnType<typeof clienteServidor>>,
  caminhos: string[],
) {
  const { error } = await supabase.storage.from(BUCKET_PRODUTO).remove(caminhos);
  if (error) registrarFalha("storage.remove (produto)", error);
}

/** URL assinada curta, para a tela abrir ou baixar o arquivo. */
export async function linkDoArquivo(
  caminho: string,
): Promise<{ url?: string; erro?: string }> {
  if (!caminho) return { erro: "Arquivo não encontrado." };

  const supabase = await cliente();
  const { data, error } = await supabase.storage
    .from(BUCKET_PRODUTO)
    .createSignedUrl(caminho, 60);

  if (error || !data?.signedUrl) {
    registrarFalha("storage.createSignedUrl (produto)", error);
    return { erro: "Não foi possível abrir o arquivo. Tente de novo." };
  }

  return { url: data.signedUrl };
}

/* ------------------------------------------------------------ Ordem */

/** Troca a ordem de dois itens, que é como a tela sobe e desce um. */
async function trocarOrdem(
  tabela: "linhas_negocio" | "produto_cobrancas",
  a: { id: string; ordem: number },
  b: { id: string; ordem: number },
): Promise<EstadoAcao> {
  const supabase = await cliente();

  const primeiro = await supabase
    .from(tabela)
    .update({ ordem: b.ordem })
    .eq("id", a.id)
    .select("id");

  if (primeiro.error) {
    registrarFalha(`${tabela}.update (ordem)`, primeiro.error);
    return { erro: mensagemDoBanco(primeiro.error) };
  }
  if (!primeiro.data?.length) return { erro: SEM_PERMISSAO };

  const segundo = await supabase
    .from(tabela)
    .update({ ordem: a.ordem })
    .eq("id", b.id)
    .select("id");

  if (segundo.error) {
    registrarFalha(`${tabela}.update (ordem)`, segundo.error);
    return { erro: mensagemDoBanco(segundo.error) };
  }

  atualizarTelas();
  return { ok: true };
}
