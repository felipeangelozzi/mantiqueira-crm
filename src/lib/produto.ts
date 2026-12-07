/**
 * Catálogo de produtos: como uma cobrança é escrita em linguagem simples,
 * quanto ela vale em reais e qual a Receita Anual Potencial de um
 * negócio.
 *
 * Quem calcula de verdade os valores do negócio é o banco, a cada mudança em
 * item ou cobrança (ADM-39). O cálculo daqui é espelho do de lá e serve só
 * para a tela mostrar a prévia antes de gravar: nada disto vira update.
 *
 * Tudo é função pura, como `negocio.ts`, para ser testado sozinho.
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { formatarMoeda } from "./dinheiro.ts";
import { FREQUENCIA_COBRANCA, ehFrequenciaCobranca } from "./rotulos.ts";

/** O recorte de `produto_cobrancas` ou `negocio_cobrancas` que basta aqui. */
export interface CobrancaResumivel {
  forma: string;
  frequencia: string;
  valor: number;
  unidade?: string | null;
  descricao?: string | null;
  /**
   * `todas` ou `escala`, nas linhas que calculam pela política molPay
   * (30/10/2026). Sem faixa, a cobrança vale sempre, que é o caso de todo
   * produto fora da molPay.
   */
  faixa?: string | null;
}

const PORCENTAGEM = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** "1,5%" e "10%": sem casas à toa, que é como o comercial escreve. */
export function formatarPorcentagem(valor: number | null | undefined): string {
  const numero = Number.isFinite(valor as number) ? (valor as number) : 0;
  return `${PORCENTAGEM.format(numero)}%`;
}

/** "única", "mensal", "anual": o rótulo do mapa, em caixa baixa. */
function frequenciaEmTexto(frequencia: string): string {
  if (!ehFrequenciaCobranca(frequencia)) return frequencia;
  return FREQUENCIA_COBRANCA[frequencia].toLocaleLowerCase("pt-BR");
}

/**
 * A cobrança em linguagem simples, como a tela mostra:
 * "R$ 5.000,00 · única", "1,5% do volume · mensal", "R$ 50,00 por loja · mensal".
 * A descrição, quando existe, entra no fim, separada pelo mesmo ponto.
 */
export function resumoDaCobranca(cobranca: CobrancaResumivel): string {
  const partes = [
    `${valorEmTexto(cobranca)} · ${frequenciaEmTexto(cobranca.frequencia)}`,
  ];
  // A cobrança da Escala só vale numa fase do contrato, e não soma no total
  // mensal: dizer isso no próprio resumo evita ler o número como se já
  // estivesse valendo.
  if (cobranca.faixa === "escala") partes.push("só na Escala");
  const descricao = cobranca.descricao?.trim();
  if (descricao) partes.push(descricao);
  return partes.join(" · ");
}

/** Só o valor da cobrança, sem a frequência. */
export function valorEmTexto(cobranca: CobrancaResumivel): string {
  switch (cobranca.forma) {
    case "percentual":
      return `${formatarPorcentagem(cobranca.valor)} do volume`;
    case "por_unidade": {
      // A unidade sai como o admin digitou: baixar a caixa estragaria
      // "CNPJ" e "NF-e". O placeholder do campo é que orienta o jeito.
      const unidade = cobranca.unidade?.trim();
      return `${formatarMoeda(cobranca.valor)} por ${unidade || "unidade"}`;
    }
    default:
      return formatarMoeda(cobranca.valor);
  }
}

/* ------------------------------------------------- Valor em reais */

/** Uma cobrança já dentro do negócio, com o que a pessoa informou. */
export interface CobrancaDoNegocio extends CobrancaResumivel {
  /** Só em Percentual: a base sobre a qual o percentual incide. */
  volume_mensal_estimado?: number | null;
  /** Só em Por unidade: quantas unidades. */
  quantidade?: number | null;
}

function numero(valor: number | null | undefined): number {
  return Number.isFinite(valor as number) ? (valor as number) : 0;
}

/** Duas casas, para a soma não acumular erro de ponto flutuante. */
function arredondar(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/**
 * Quanto a cobrança vale em reais, por ocorrência. É o espelho da função
 * `valor_cobranca` do banco:
 * fixo = valor × quantidade do item; percentual = valor% × volume mensal
 * estimado; por unidade = valor × quantidade da cobrança.
 */
export function valorDaCobranca(
  cobranca: CobrancaDoNegocio,
  /** Quantidade do item de produto no negócio. */
  quantidadeDoItem = 1,
): number {
  switch (cobranca.forma) {
    case "fixo":
      return numero(cobranca.valor) * (numero(quantidadeDoItem) || 1);
    case "percentual":
      return (numero(cobranca.valor) / 100) * numero(cobranca.volume_mensal_estimado);
    case "por_unidade":
      return numero(cobranca.valor) * numero(cobranca.quantidade);
    default:
      return 0;
  }
}

/**
 * Cobrança que ainda não dá para calcular: percentual sem volume mensal
 * estimado, ou por unidade sem quantidade. A tela mostra o aviso
 * "Informe o volume / a quantidade para calcular" (ADM-39).
 */
export function cobrancaPendente(cobranca: CobrancaDoNegocio): boolean {
  if (cobranca.forma === "percentual") return cobranca.volume_mensal_estimado == null;
  if (cobranca.forma === "por_unidade") return cobranca.quantidade == null;
  return false;
}

/** Um item de produto do negócio, com as cobranças dele. */
export interface ItemComCobrancas {
  quantidade: number;
  cobrancas: readonly CobrancaDoNegocio[];
}

export interface ValoresDoNegocio {
  /** Soma das cobranças de frequência única. */
  unico: number;
  mensal: number;
  anual: number;
  /** único + 12 × mensal + anual. */
  rap: number;
}

export const VALORES_ZERADOS: ValoresDoNegocio = {
  unico: 0,
  mensal: 0,
  anual: 0,
  rap: 0,
};

/**
 * Prévia dos valores do negócio, espelho de `recalcular_valores_negocio` no
 * banco. A Receita Anual Potencial põe num número só o que o negócio
 * traz em doze meses: o que entra uma vez, mais doze mensalidades, mais o
 * anual. Ele é interno: nunca aparece na proposta do cliente.
 */
export function calcularValoresDoNegocio(
  itens: readonly ItemComCobrancas[],
): ValoresDoNegocio {
  let unico = 0;
  let mensal = 0;
  let anual = 0;

  for (const item of itens) {
    for (const cobranca of item.cobrancas) {
      const valor = valorDaCobranca(cobranca, item.quantidade);
      if (cobranca.frequencia === "unica") unico += valor;
      else if (cobranca.frequencia === "mensal") mensal += valor;
      else if (cobranca.frequencia === "anual") anual += valor;
    }
  }

  return {
    unico: arredondar(unico),
    mensal: arredondar(mensal),
    anual: arredondar(anual),
    rap: arredondar(unico + 12 * mensal + anual),
  };
}

/* ------------------------------------------------- Imagem e anexo */

/** Imagem do produto: quadrada e leve, porque aparece em lista. */
export const TAMANHO_MAXIMO_IMAGEM = 2 * 1024 * 1024;

/** Anexo contratual: o bucket do Storage recusa acima disto. */
export const TAMANHO_MAXIMO_ANEXO_PRODUTO = 10 * 1024 * 1024;

export const TIPOS_DE_IMAGEM: readonly string[] = [
  "image/png",
  "image/jpeg",
  "image/webp",
];

/** PDF ou Word, que é o que o contratual costuma ser. */
export const TIPOS_DE_ANEXO_PRODUTO: readonly string[] = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const EXTENSOES_DE_IMAGEM = [".png", ".jpg", ".jpeg", ".webp"];
const EXTENSOES_DE_ANEXO = [".pdf", ".doc", ".docx"];

/** "2 MB", "840 KB". Mesmo formato do anexo de campo de etapa. */
export function formatarTamanho(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb >= 10 ? Math.round(mb) : Math.round(mb * 10) / 10} MB`;
}

/** O que a tela precisa saber de um arquivo escolhido. */
export interface ArquivoEscolhido {
  nome: string;
  tamanho: number;
  tipo?: string | null;
}

function temExtensao(nome: string, extensoes: readonly string[]): boolean {
  const limpo = (nome ?? "").toLocaleLowerCase("pt-BR");
  return extensoes.some((e) => limpo.endsWith(e));
}

/**
 * O problema da imagem escolhida, ou null quando ela serve. Mensagem pronta
 * para a tela: diz o que houve e o que fazer.
 */
export function problemaDaImagem(arquivo: ArquivoEscolhido): string | null {
  const tipoOk =
    (arquivo.tipo && TIPOS_DE_IMAGEM.includes(arquivo.tipo)) ||
    temExtensao(arquivo.nome, EXTENSOES_DE_IMAGEM);

  if (!tipoOk) return "A imagem precisa ser PNG, JPG ou WebP.";

  if (arquivo.tamanho > TAMANHO_MAXIMO_IMAGEM) {
    return `A imagem tem ${formatarTamanho(arquivo.tamanho)} e o limite é ${formatarTamanho(
      TAMANHO_MAXIMO_IMAGEM,
    )}. Envie uma imagem menor.`;
  }

  return null;
}

/** O mesmo para o anexo contratual: PDF ou Word, até 10 MB. */
export function problemaDoAnexoProduto(arquivo: ArquivoEscolhido): string | null {
  const tipoOk =
    (arquivo.tipo && TIPOS_DE_ANEXO_PRODUTO.includes(arquivo.tipo)) ||
    temExtensao(arquivo.nome, EXTENSOES_DE_ANEXO);

  if (!tipoOk) return "O anexo precisa ser um PDF ou um arquivo do Word.";

  if (arquivo.tamanho > TAMANHO_MAXIMO_ANEXO_PRODUTO) {
    return `O arquivo tem ${formatarTamanho(arquivo.tamanho)} e o limite é ${formatarTamanho(
      TAMANHO_MAXIMO_ANEXO_PRODUTO,
    )}. Envie um arquivo menor.`;
  }

  return null;
}

/* ------------------------------------------- Texto da proposta */

/**
 * O texto da proposta aceita formatação simples, escrita em marcação: duas
 * estrelas para negrito, uma para itálico e "- " no começo da linha para
 * lista. É o mesmo tipo de marcação que o editor de sequências já usa no
 * corpo do e-mail, sem trazer um editor rico novo para o sistema.
 *
 * A prévia é montada a partir desta estrutura, nunca de HTML cru: assim o
 * que o admin digita não vira marcação de verdade na tela.
 */
export interface TrechoDaProposta {
  texto: string;
  negrito?: boolean;
  italico?: boolean;
}

export type BlocoDaProposta =
  | { tipo: "paragrafo"; trechos: TrechoDaProposta[] }
  | { tipo: "lista"; itens: TrechoDaProposta[][] };

const MARCACAO = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;

/** Quebra uma linha nos trechos em negrito e itálico. */
export function trechosDaLinha(linha: string): TrechoDaProposta[] {
  const trechos: TrechoDaProposta[] = [];

  for (const pedaco of linha.split(MARCACAO)) {
    if (!pedaco) continue;
    if (pedaco.startsWith("**") && pedaco.endsWith("**") && pedaco.length > 4) {
      trechos.push({ texto: pedaco.slice(2, -2), negrito: true });
    } else if (pedaco.startsWith("*") && pedaco.endsWith("*") && pedaco.length > 2) {
      trechos.push({ texto: pedaco.slice(1, -1), italico: true });
    } else {
      trechos.push({ texto: pedaco });
    }
  }

  return trechos;
}

/** O texto da proposta em blocos, prontos para a prévia desenhar. */
export function lerProposta(texto: string | null | undefined): BlocoDaProposta[] {
  const blocos: BlocoDaProposta[] = [];
  if (!texto?.trim()) return blocos;

  for (const bruta of texto.replace(/\r\n/g, "\n").split("\n")) {
    const linha = bruta.trim();
    if (!linha) continue;

    const item = /^[-*]\s+(.*)$/.exec(linha);
    if (item) {
      const ultimo = blocos[blocos.length - 1];
      // Linhas de lista seguidas viram uma lista só.
      if (ultimo?.tipo === "lista") ultimo.itens.push(trechosDaLinha(item[1]));
      else blocos.push({ tipo: "lista", itens: [trechosDaLinha(item[1])] });
      continue;
    }

    blocos.push({ tipo: "paragrafo", trechos: trechosDaLinha(linha) });
  }

  return blocos;
}
