import "server-only";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";
import {
  formatarTamanho,
  montarUpsert,
  problemasDosCampos,
  tamanhoAceito,
  TAMANHO_MAXIMO_ANEXO,
  type CampoDaEtapa,
  type ValorDigitado,
} from "@/lib/campos";
import { BUCKET_ANEXOS } from "@/lib/consultas/campos";
import { moverEtapa } from "./negocios";
import { abrir, type FonteDoCliente, type ResultadoOperacao } from "./comum";

/**
 * Escrita dos campos da etapa e dos anexos.
 *
 * Saiu de `src/app/(app)/negocios/acoesCampos.ts` na etapa 3 do ADM-52, sem
 * mudar nada do que a tela fazia.
 */

export interface ResultadoDeAnexo extends ResultadoOperacao {
  /** Caminho no bucket, quando a operação gravou ou preparou um arquivo. */
  caminho?: string;
}

/**
 * Grava os valores dos campos. O upsert escreve todas as colunas de valor,
 * inclusive as nulas: sem isso, trocar um campo de data por texto deixaria o
 * valor antigo na coluna de data e a view mostraria os dois.
 */
export async function gravarValores(
  negocioId: string,
  campos: CampoDaEtapa[],
  valores: Record<string, ValorDigitado>,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  if (!negocioId) return { erro: "Negócio não encontrado." };

  // A tela já avisa, mas ela pode ser contornada. A trava final é do banco.
  const problemas = problemasDosCampos(campos, valores);
  if (problemas.length) return { erro: problemas[0] };

  const linhas = montarUpsert(negocioId, campos, valores);
  if (!linhas.length) return { ok: true };

  const { supabase, userId } = await abrir(fonte);

  const { error } = await supabase
    .from("negocio_valores")
    .upsert(
      linhas.map((l) => ({ ...l, atualizado_por: userId })),
      { onConflict: "negocio_id,campo_id" },
    );

  if (error) {
    registrarFalha("negocio_valores.upsert", error);
    return { erro: mensagemDoBanco(error, "Não foi possível salvar os campos.") };
  }

  return { ok: true };
}

/**
 * Gravar e só então mover. A trava do banco recusa a mudança de etapa se
 * faltar obrigatório, então a ordem importa: valores primeiro, etapa depois
 * (discovery, seção 10).
 */
export async function salvarCamposEMover(
  negocioId: string,
  etapaId: string,
  campos: CampoDaEtapa[],
  valores: Record<string, ValorDigitado>,
  motivoPerdaId?: string | null,
  motivoPerdaObs?: string | null,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  if (!etapaId) return { erro: "Escolha a etapa de destino." };

  const gravado = await gravarValores(negocioId, campos, valores, fonte);
  if (gravado.erro) return gravado;

  // A mensagem do gatilho já vem pronta e lista os campos que faltam.
  return moverEtapa(negocioId, etapaId, motivoPerdaId, motivoPerdaObs, fonte);
}

/* --------------------------------------------------------------- Anexos */

/** Nome de arquivo que o Storage aceita no caminho, sem perder a extensão. */
export function nomeSeguro(bruto: string): string {
  const limpo = bruto
    // "Relatório" vira "Relatorio": o caminho do bucket só aceita ASCII.
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
  return (limpo || "arquivo").slice(0, 80);
}

/**
 * O caminho do anexo no bucket: <negocio>/<campo>/<uuid>-<nome>. O uuid
 * mantém dois arquivos de mesmo nome sem um apagar o outro.
 */
export function caminhoDoAnexo(
  negocioId: string,
  campoId: string,
  nome: string,
): string {
  return `${negocioId}/${campoId}/${crypto.randomUUID()}-${nomeSeguro(nome)}`;
}

/** O arquivo, no formato que serve tanto ao `File` da tela quanto ao MCP. */
export interface ArquivoParaAnexar {
  nome: string;
  tipo: string | null;
  tamanho: number;
  conteudo: Blob;
}

export function problemaDeTamanho(tamanho: number): string | null {
  if (tamanho <= 0) return "Escolha um arquivo para enviar.";
  if (!tamanhoAceito(tamanho)) {
    return `O arquivo tem ${formatarTamanho(tamanho)} e o limite é ${formatarTamanho(
      TAMANHO_MAXIMO_ANEXO,
    )}. Envie um arquivo menor.`;
  }
  return null;
}

/**
 * Envia um anexo. O arquivo vai para o bucket privado e a linha para
 * `negocio_anexos`.
 */
export async function enviarAnexo(
  negocioId: string,
  campoId: string,
  arquivo: ArquivoParaAnexar,
  fonte?: FonteDoCliente,
): Promise<ResultadoDeAnexo> {
  const problema = problemaDeTamanho(arquivo.tamanho);
  if (problema) return { erro: problema };

  const { supabase, userId } = await abrir(fonte);
  const caminho = caminhoDoAnexo(negocioId, campoId, arquivo.nome);

  const { error: erroEnvio } = await supabase.storage
    .from(BUCKET_ANEXOS)
    .upload(caminho, arquivo.conteudo, {
      contentType: arquivo.tipo || "application/octet-stream",
      upsert: false,
    });

  if (erroEnvio) {
    registrarFalha("storage.upload (anexo)", erroEnvio);
    return { erro: "Não foi possível enviar o arquivo. Tente de novo em instantes." };
  }

  const gravado = await gravarLinhaDoAnexo(
    { negocioId, campoId, caminho, nome: arquivo.nome, tipo: arquivo.tipo, tamanho: arquivo.tamanho },
    supabase,
    userId,
  );

  if (gravado.erro) {
    // Sem a linha o arquivo fica órfão no bucket: tira ele de lá.
    await supabase.storage.from(BUCKET_ANEXOS).remove([caminho]);
    return gravado;
  }

  return { ok: true, caminho, id: gravado.id };
}

interface LinhaDeAnexo {
  negocioId: string;
  campoId: string;
  caminho: string;
  nome: string;
  tipo: string | null;
  tamanho: number;
}

/** O insert em `negocio_anexos`, um só para os dois caminhos de envio. */
async function gravarLinhaDoAnexo(
  linha: LinhaDeAnexo,
  supabase: Awaited<ReturnType<typeof abrir>>["supabase"],
  userId: string | null,
): Promise<ResultadoOperacao> {
  const { data, error } = await supabase
    .from("negocio_anexos")
    .insert({
      negocio_id: linha.negocioId,
      campo_id: linha.campoId,
      caminho: linha.caminho,
      nome: linha.nome,
      tamanho: linha.tamanho,
      tipo_mime: linha.tipo || null,
      enviado_por: userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    registrarFalha("negocio_anexos.insert", error);
    return { erro: mensagemDoBanco(error, "Não foi possível guardar o anexo.") };
  }

  return { ok: true, id: data.id };
}

export interface EnvioPreparado extends ResultadoDeAnexo {
  /** Endereço assinado para onde o arquivo deve ser enviado. */
  url?: string;
}

/**
 * Prepara o envio de um arquivo grande: devolve um endereço assinado do
 * Storage, para o arquivo subir direto, sem passar pelo corpo da requisição.
 *
 * É o caminho de quem não cabe no limite de uma chamada do MCP. A linha em
 * `negocio_anexos` só nasce depois, em `confirmarAnexo`, quando o arquivo já
 * estiver no lugar: assim nunca existe anexo na tela sem arquivo embaixo.
 */
export async function prepararEnvioDeAnexo(
  negocioId: string,
  campoId: string,
  nome: string,
  tamanho: number,
  fonte?: FonteDoCliente,
): Promise<EnvioPreparado> {
  const problema = problemaDeTamanho(tamanho);
  if (problema) return { erro: problema };

  const { supabase } = await abrir(fonte);
  const caminho = caminhoDoAnexo(negocioId, campoId, nome);

  const { data, error } = await supabase.storage
    .from(BUCKET_ANEXOS)
    .createSignedUploadUrl(caminho);

  if (error || !data?.signedUrl) {
    registrarFalha("storage.createSignedUploadUrl (anexo)", error);
    return { erro: "Não foi possível preparar o envio. Tente de novo em instantes." };
  }

  return { ok: true, caminho, url: data.signedUrl };
}

/**
 * Confirma que o arquivo chegou e grava a linha. Sem arquivo no caminho, não
 * grava nada: anexo que aparece na tela e não abre é pior que anexo nenhum.
 */
export async function confirmarAnexo(
  negocioId: string,
  campoId: string,
  caminho: string,
  nome: string,
  tipo: string | null,
  fonte?: FonteDoCliente,
): Promise<ResultadoDeAnexo> {
  if (!caminho.startsWith(`${negocioId}/${campoId}/`)) {
    return { erro: "O endereço do arquivo não é deste negócio." };
  }

  const { supabase, userId } = await abrir(fonte);

  // O list do Storage é por pasta, com o nome do arquivo no filtro.
  const barra = caminho.lastIndexOf("/");
  const pasta = caminho.slice(0, barra);
  const arquivo = caminho.slice(barra + 1);

  const { data, error } = await supabase.storage
    .from(BUCKET_ANEXOS)
    .list(pasta, { search: arquivo, limit: 1 });

  if (error) {
    registrarFalha("storage.list (confirmar anexo)", error);
    return { erro: "Não foi possível conferir o arquivo. Tente de novo em instantes." };
  }

  const achado = (data ?? []).find((a) => a.name === arquivo);
  if (!achado) {
    return {
      erro: "O arquivo ainda não chegou. Envie o arquivo para o endereço devolvido por preparar_envio_anexo e confirme de novo.",
    };
  }

  const tamanho = Number(achado.metadata?.size ?? 0);
  const problema = problemaDeTamanho(tamanho);
  if (problema) {
    await supabase.storage.from(BUCKET_ANEXOS).remove([caminho]);
    return { erro: problema };
  }

  const gravado = await gravarLinhaDoAnexo(
    {
      negocioId,
      campoId,
      caminho,
      nome,
      tipo: tipo || (achado.metadata?.mimetype as string | undefined) || null,
      tamanho,
    },
    supabase,
    userId,
  );

  if (gravado.erro) {
    await supabase.storage.from(BUCKET_ANEXOS).remove([caminho]);
    return gravado;
  }

  return { ok: true, caminho, id: gravado.id };
}

/** Tira o anexo: a linha e o arquivo, para o bucket não acumular lixo. */
export async function removerAnexo(
  negocioId: string,
  anexoId: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  const { supabase } = await abrir(fonte);

  const { data, error } = await supabase
    .from("negocio_anexos")
    .delete()
    .eq("id", anexoId)
    .eq("negocio_id", negocioId)
    .select("caminho");

  if (error) {
    registrarFalha("negocio_anexos.delete", error);
    return { erro: mensagemDoBanco(error, "Não foi possível remover o anexo.") };
  }
  if (!data?.length) {
    return { erro: "O anexo não foi encontrado, ou você não pode removê-lo." };
  }

  const { error: erroArquivo } = await supabase.storage
    .from(BUCKET_ANEXOS)
    .remove([data[0].caminho]);
  // A linha já saiu: o arquivo esquecido não aparece em lugar nenhum.
  if (erroArquivo) registrarFalha("storage.remove (anexo)", erroArquivo);

  return { ok: true };
}
