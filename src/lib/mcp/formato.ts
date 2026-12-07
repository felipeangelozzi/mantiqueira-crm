import { formatarMoeda } from "@/lib/dinheiro";
import { formatarData, formatarDataHora } from "@/lib/datas";
import { urlDoLogo } from "@/lib/empresaLogo";
import { SUPABASE_URL } from "@/lib/supabase/config";
import {
  ESTAGIO_EMPRESA,
  FAIXA_SIMULACAO,
  FORMATO_PROPOSTA,
  NATUREZA_ETAPA,
  ORIGEM_CONSENTIMENTO,
  ORIGEM_PREMISSA,
  PAPEL_CONTATO,
  QUALIDADE_EMAIL,
  SEGMENTO_EMPRESA,
  STATUS_INSCRICAO,
  STATUS_PROPOSTA,
  STATUS_SEQUENCIA,
  TIPO_ATIVIDADE,
  TIPO_DE_CAMPO,
  TIPO_ENVIO,
  rotuloDe,
} from "@/lib/rotulos";

/**
 * Como o MCP devolve dado.
 *
 * JSON compacto dentro de um bloco de texto: é o que o Claude lê melhor e o
 * que gasta menos token. Os rótulos saem em português, pelos mesmos mapas de
 * `src/lib/rotulos.ts` que a tela usa, e o dinheiro sai em reais já
 * formatados, para o Claude não inventar a conversão.
 */

/**
 * O que uma ferramenta devolve. É `type`, não `interface`, de propósito: o
 * resultado do SDK tem índice aberto (`[x: string]: unknown`), e só um alias
 * de tipo recebe o índice implícito que a atribuição precisa.
 */
export type RespostaDaFerramenta = {
  content: { type: "text"; text: string }[];
  isError?: boolean;
};

/** Tira null, undefined, texto vazio e lista vazia, para a saída não inchar. */
export function limpar<T extends Record<string, unknown>>(objeto: T): T {
  const saida: Record<string, unknown> = {};
  for (const [chave, valor] of Object.entries(objeto)) {
    if (valor == null) continue;
    if (typeof valor === "string" && valor.trim() === "") continue;
    if (Array.isArray(valor) && valor.length === 0) continue;
    saida[chave] = valor;
  }
  return saida as T;
}

export function responder(dados: unknown): RespostaDaFerramenta {
  return { content: [{ type: "text", text: JSON.stringify(dados) }] };
}

/** Erro com mensagem simples, nas mesmas palavras que a tela usaria. */
export function responderErro(mensagem: string): RespostaDaFerramenta {
  return { content: [{ type: "text", text: mensagem }], isError: true };
}

export const ERRO_CONSULTA =
  "Não foi possível carregar os dados. Tente de novo em instantes.";

export function naoEncontrado(oQue: string): RespostaDaFerramenta {
  return responderErro(`${oQue} não encontrado, ou fora do seu acesso.`);
}

/* ------------------------------------------------------------- Valores */

export function dinheiro(valor: number | null | undefined): string {
  return formatarMoeda(valor);
}

/** "13/10/2026", ou nada quando a data é nula. */
export function data(valor: string | null | undefined): string | null {
  return valor ? formatarData(valor) : null;
}

/** "13/10/26 20:02", ou nada quando a data é nula. */
export function dataHora(valor: string | null | undefined): string | null {
  return valor ? formatarDataHora(valor) : null;
}

/** A URL pública do logo da empresa, ou nada quando ela não tem logo. */
export function logo(logoPath: string | null | undefined): string | null {
  return urlDoLogo(logoPath, SUPABASE_URL);
}

export function simNao(valor: boolean | null | undefined): string {
  return valor ? "sim" : "não";
}

/* ------------------------------------------------------------- Rótulos */

export const rotulo = {
  estagio: (v: string | null | undefined) => rotuloDe(ESTAGIO_EMPRESA, v),
  segmento: (v: string | null | undefined) => rotuloDe(SEGMENTO_EMPRESA, v),
  qualidadeEmail: (v: string | null | undefined) => rotuloDe(QUALIDADE_EMAIL, v),
  papelContato: (v: string | null | undefined) => rotuloDe(PAPEL_CONTATO, v),
  origem: (v: string | null | undefined) => rotuloDe(ORIGEM_CONSENTIMENTO, v),
  natureza: (v: string | null | undefined) => rotuloDe(NATUREZA_ETAPA, v),
  statusInscricao: (v: string | null | undefined) => rotuloDe(STATUS_INSCRICAO, v),
  statusSequencia: (v: string | null | undefined) => rotuloDe(STATUS_SEQUENCIA, v),
  statusProposta: (v: string | null | undefined) => rotuloDe(STATUS_PROPOSTA, v),
  formatoProposta: (v: string | null | undefined) => rotuloDe(FORMATO_PROPOSTA, v),
  tipoAtividade: (v: string | null | undefined) => rotuloDe(TIPO_ATIVIDADE, v),
  tipoDeCampo: (v: string | null | undefined) => rotuloDe(TIPO_DE_CAMPO, v),
  tipoDeEnvio: (v: string | null | undefined) => rotuloDe(TIPO_ENVIO, v),
  /** negocio_premissas.origem: de onde veio o número do TPV (30/10/2026). */
  origemDaPremissa: (v: string | null | undefined) => rotuloDe(ORIGEM_PREMISSA, v),
  /** A faixa de um mês em `simular_rap`: Piloto, Ativo ou Escala. */
  faixaDoMes: (v: string | null | undefined) => rotuloDe(FAIXA_SIMULACAO, v),
};
