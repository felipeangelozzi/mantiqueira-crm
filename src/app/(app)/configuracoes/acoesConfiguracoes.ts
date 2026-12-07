"use server";

import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { BUCKET_PROPOSTA } from "@/lib/consultas/propostas";
import type { EstadoAcao } from "./acoesFunil";

/**
 * Configurações das propostas (ADM-36): o PDF institucional "Sobre a Mantiqueira",
 * os próximos passos de cada linha de negócio e a validade padrão.
 *
 * Escrever é só para admin, e a trava está na regra de linha do banco. Como
 * no resto das configurações, o `update` não dá erro para quem não pode: ele
 * simplesmente não acha a linha, então toda escrita pede o `select` de volta.
 */
const SEM_PERMISSAO = "Só quem é admin pode mudar esta configuração.";

async function cliente() {
  return clienteServidor();
}

function atualizarTelas() {
  revalidatePath("/configuracoes");
  revalidatePath("/propostas");
}

/* ------------------------------------------ PDF institucional */

/** O que a linha `sobre_orbita_pdf` guarda. */
export interface SobreOrbita {
  caminho: string;
  nome: string;
  paginas: number;
}

async function gravarConfiguracao(
  chave: string,
  valor: unknown,
): Promise<EstadoAcao> {
  const supabase = await cliente();
  const { data, error } = await supabase
    .from("configuracoes")
    .update({ valor: valor as never })
    .eq("chave", chave)
    .select("chave");

  if (error) {
    registrarFalha(`configuracoes.update (${chave})`, error);
    return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas();
  return { ok: true };
}

/** Apaga o arquivo antigo do bucket. Falhar aqui não desfaz a troca. */
async function apagarDoBucket(
  supabase: Awaited<ReturnType<typeof clienteServidor>>,
  caminho: string | null | undefined,
) {
  if (!caminho) return;
  const { error } = await supabase.storage.from(BUCKET_PROPOSTA).remove([caminho]);
  if (error) registrarFalha("storage.remove (institucional)", error);
}

/**
 * Envia o PDF institucional. A tela já conferiu, com pdf-lib, que todas as
 * páginas são A4 retrato, e manda a contagem junto: é ela que a proposta usa
 * para numerar as páginas na etapa B.
 *
 * O arquivo sobe primeiro e a linha é gravada depois, para a configuração
 * nunca apontar para um arquivo que não subiu.
 */
export async function enviarSobreOrbita(
  dados: FormData,
  paginas: number,
): Promise<EstadoAcao> {
  const arquivo = dados.get("arquivo");
  if (!(arquivo instanceof File) || !arquivo.size) {
    return { erro: "Escolha um PDF para enviar." };
  }
  if (arquivo.type && arquivo.type !== "application/pdf") {
    return { erro: "O arquivo precisa ser um PDF." };
  }
  if (!Number.isFinite(paginas) || paginas < 1) {
    return { erro: "Não foi possível ler as páginas do PDF. Tente outro arquivo." };
  }

  const supabase = await cliente();
  const { data: antes } = await supabase
    .from("configuracoes")
    .select("valor")
    .eq("chave", "sobre_orbita_pdf")
    .maybeSingle();

  const caminho = `institucional/sobre-orbita-${crypto.randomUUID()}.pdf`;

  const { error: erroEnvio } = await supabase.storage
    .from(BUCKET_PROPOSTA)
    .upload(caminho, arquivo, { contentType: "application/pdf", upsert: false });

  if (erroEnvio) {
    registrarFalha("storage.upload (institucional)", erroEnvio);
    return {
      erro: "Não foi possível enviar o PDF. Só admin pode, e o limite é 20 MB.",
    };
  }

  const gravado = await gravarConfiguracao("sobre_orbita_pdf", {
    caminho,
    nome: arquivo.name,
    paginas: Math.round(paginas),
  });

  if (gravado.erro) {
    // A configuração não entrou: tira o arquivo órfão do bucket.
    await apagarDoBucket(supabase, caminho);
    return gravado;
  }

  const anterior = antes?.valor as { caminho?: string } | null;
  await apagarDoBucket(supabase, anterior?.caminho);
  return { ok: true };
}

export async function removerSobreOrbita(): Promise<EstadoAcao> {
  const supabase = await cliente();
  const { data: antes } = await supabase
    .from("configuracoes")
    .select("valor")
    .eq("chave", "sobre_orbita_pdf")
    .maybeSingle();

  const limpo = await gravarConfiguracao("sobre_orbita_pdf", {});
  if (limpo.erro) return limpo;

  const anterior = antes?.valor as { caminho?: string } | null;
  await apagarDoBucket(supabase, anterior?.caminho);
  return { ok: true };
}

/** URL assinada curta, para a tela abrir ou baixar o PDF institucional. */
export async function linkDoInstitucional(
  caminho: string,
): Promise<{ url?: string; erro?: string }> {
  if (!caminho) return { erro: "Arquivo não encontrado." };

  const supabase = await cliente();
  const { data, error } = await supabase.storage
    .from(BUCKET_PROPOSTA)
    .createSignedUrl(caminho, 60);

  if (error || !data?.signedUrl) {
    registrarFalha("storage.createSignedUrl (institucional)", error);
    return { erro: "Não foi possível abrir o arquivo. Tente de novo." };
  }

  return { url: data.signedUrl };
}

/* --------------------------------------------- Validade padrão */

export async function salvarValidadePadrao(dias: string): Promise<EstadoAcao> {
  const numero = Number.parseInt(dias, 10);
  if (!Number.isFinite(numero) || numero < 1 || numero > 365) {
    return { erro: "A validade precisa ser um número de 1 a 365 dias." };
  }

  return gravarConfiguracao("proposta_validade_dias", numero);
}

/* ----------------------------------- Próximos passos por linha */

/**
 * As etapas que a proposta Completa mostra em "Próximos passos", por linha
 * de negócio. Lista ordenada: a ordem da tela é a ordem do PDF.
 */
export async function salvarProximosPassos(
  linhaId: string,
  passos: string[],
): Promise<EstadoAcao> {
  const supabase = await cliente();
  const { data, error } = await supabase
    .from("linhas_negocio")
    .update({ proximos_passos: passos.map((p) => p.trim()).filter(Boolean) })
    .eq("id", linhaId)
    .select("id");

  if (error) {
    registrarFalha("linhas_negocio.update (próximos passos)", error);
    return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
  }
  if (!data?.length) return { erro: SEM_PERMISSAO };

  atualizarTelas();
  return { ok: true };
}
