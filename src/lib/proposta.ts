/**
 * Regras da proposta que não dependem do banco nem da tela: o que cada status
 * permite fazer, como o resumo de valores é montado e o que o PDF
 * institucional precisa ser.
 *
 * Quem decide de verdade é o banco, nas funções do fluxo e na trava que só
 * deixa rascunho ser editado (ADM-36). O que está aqui é o espelho dessas
 * regras, para a tela mostrar só o que vai funcionar e avisar antes de
 * gastar uma ida ao servidor.
 *
 * Tudo é função pura, como `produto.ts`, para ser testado sozinho.
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { formatarMoeda } from "./dinheiro.ts";
import { ROTULO_VALOR } from "./rotulos.ts";
import { normalizar } from "./texto.ts";

/** Cada ação que a tela da proposta pode oferecer. */
export type AcaoDaProposta =
  | "editar"
  | "enviar_aprovacao"
  | "aprovar"
  | "devolver"
  | "marcar_enviada"
  | "aceitar"
  | "recusar"
  | "nova_versao"
  | "cancelar";

/** Só rascunho aceita edição, e a trava de verdade está no banco. */
export function podeEditar(status: string): boolean {
  return status === "rascunho";
}

/**
 * O que está disponível para este status e para quem está olhando.
 *
 * Espelha as funções do banco: nova versão só sai de aprovada, enviada ou
 * recusada; cancelar vale enquanto a proposta não teve desfecho; aprovar e
 * devolver dependem da permissão de aprovar propostas.
 *
 * Até a ADM-64 o segundo parâmetro era "é admin". Virou "pode aprovar":
 * aprovar passou a ser permissão à parte do perfil, e não mais consequência
 * de um papel (BIBLIA.md, registro de 21/10/2026).
 */
export function acoesDaProposta(
  status: string,
  podeAprovar: boolean,
): AcaoDaProposta[] {
  const acoes: AcaoDaProposta[] = [];

  switch (status) {
    case "rascunho":
      acoes.push("editar", "enviar_aprovacao", "cancelar");
      break;
    case "aguardando_aprovacao":
      // Quem não aprova só acompanha: a proposta está fora das mãos dele.
      if (podeAprovar) acoes.push("aprovar", "devolver");
      acoes.push("cancelar");
      break;
    case "aprovada":
      acoes.push("marcar_enviada", "nova_versao", "cancelar");
      break;
    case "enviada":
      acoes.push("aceitar", "recusar", "nova_versao", "cancelar");
      break;
    case "recusada":
      acoes.push("nova_versao");
      break;
    // aceita e cancelada não têm ação: a proposta acabou.
  }

  return acoes;
}

export function temAcao(
  status: string,
  podeAprovar: boolean,
  acao: AcaoDaProposta,
): boolean {
  return acoesDaProposta(status, podeAprovar).includes(acao);
}

/**
 * Status que já saíram do rascunho e esperam alguém. Serve ao aviso da tela
 * Hoje, que é onde quem aprova vê que tem proposta parada com ele.
 */
export function aguardaAprovacao(status: string): boolean {
  return status === "aguardando_aprovacao";
}

/* ------------------------------------------------- Resumo de valores */

/** Uma linha do resumo de valores da proposta. */
export interface LinhaDoResumo {
  chave: "unico" | "mensal" | "anual" | "rap";
  rotulo: string;
  valor: number;
  texto: string;
  /**
   * Número de gestão: aparece na tela do time e nunca no PDF do cliente
   * (ADM-36, seção 3).
   */
  interno: boolean;
}

export interface TotaisDaProposta {
  total_unico?: number | null;
  total_mensal?: number | null;
  total_anual?: number | null;
  rap?: number | null;
}

function numero(valor: number | null | undefined): number {
  return Number.isFinite(valor as number) ? (valor as number) : 0;
}

/**
 * O resumo de valores, na ordem em que a tela mostra: o que o cliente vê
 * primeiro e, separado no fim, o número interno.
 *
 * Os totais vêm do banco, que os recalcula a cada mudança em item ou
 * cobrança. Esta função só os veste de rótulo e texto.
 */
export function resumoDaProposta(totais: TotaisDaProposta): LinhaDoResumo[] {
  const linhas: Array<Omit<LinhaDoResumo, "texto">> = [
    {
      chave: "unico",
      rotulo: "Pagamento único",
      valor: numero(totais.total_unico),
      interno: false,
    },
    {
      chave: "mensal",
      rotulo: ROTULO_VALOR.mensal,
      valor: numero(totais.total_mensal),
      interno: false,
    },
    {
      chave: "anual",
      rotulo: ROTULO_VALOR.anual,
      valor: numero(totais.total_anual),
      interno: false,
    },
    {
      chave: "rap",
      rotulo: ROTULO_VALOR.rap,
      valor: numero(totais.rap),
      interno: true,
    },
  ];

  return linhas.map((l) => ({ ...l, texto: formatarMoeda(l.valor) }));
}

/** O que o cliente vê, sem o número interno. Usado pela prévia do PDF. */
export function resumoParaOCliente(totais: TotaisDaProposta): LinhaDoResumo[] {
  return resumoDaProposta(totais).filter((l) => !l.interno);
}

/* --------------------------------------------- PDF institucional A4 */

/** A4 retrato em pontos, que é a unidade do PDF. */
export const A4_LARGURA = 595;
export const A4_ALTURA = 842;

/**
 * Tolerância de dois pontos: gerador de PDF arredonda a medida de jeitos
 * diferentes, e recusar por meio ponto seria implicância.
 */
export const A4_TOLERANCIA = 2;

export interface PaginaDoPdf {
  largura: number;
  altura: number;
}

function ehA4Retrato(pagina: PaginaDoPdf): boolean {
  return (
    Math.abs(pagina.largura - A4_LARGURA) <= A4_TOLERANCIA &&
    Math.abs(pagina.altura - A4_ALTURA) <= A4_TOLERANCIA
  );
}

/**
 * O problema do PDF institucional, ou null quando ele serve. Todas as
 * páginas precisam ser A4 retrato: o arquivo é juntado à proposta logo
 * depois da capa, e uma página fora do padrão quebraria o documento inteiro.
 *
 * A mensagem diz qual página está errada e o que ela tem, porque "PDF
 * inválido" não ajuda ninguém a consertar.
 */
export function problemaDoPdfInstitucional(
  paginas: readonly PaginaDoPdf[],
): string | null {
  if (!paginas.length) return "O PDF está vazio. Envie um arquivo com ao menos uma página.";

  const fora = paginas
    .map((pagina, i) => ({ pagina, numero: i + 1 }))
    .filter(({ pagina }) => !ehA4Retrato(pagina));

  if (!fora.length) return null;

  const primeira = fora[0];
  const quais =
    fora.length === 1
      ? `A página ${primeira.numero} não é A4 retrato`
      : `${fora.length} páginas não são A4 retrato (a primeira é a ${primeira.numero})`;

  return `${quais}: ela tem ${Math.round(primeira.pagina.largura)} × ${Math.round(
    primeira.pagina.altura,
  )} pt, e o esperado é ${A4_LARGURA} × ${A4_ALTURA} pt. Exporte o arquivo em A4 retrato e envie de novo.`;
}

/* ------------------------------------- Produtos para adicionar */

/**
 * O recorte do catálogo que o diálogo de "Adicionar produto" mostra. O
 * resumo das cobranças vem pronto do servidor, montado por
 * `resumoDaCobranca`, para esta lógica continuar pura.
 */
export interface ProdutoParaProposta {
  id: string;
  nome: string;
  linhaNome: string | null;
  /** Uma linha por cobrança ativa. Vazio quer dizer produto sem preço. */
  cobrancas: string[];
}

/**
 * Os produtos que ainda cabem nesta proposta: os que não estão nela e que
 * casam com o que a pessoa digitou.
 *
 * Produto repetido fica de fora porque o banco recusa com "Este produto já
 * está na proposta." Tirar da lista é melhor que deixar errar: a pessoa vê
 * só o que dá para escolher.
 *
 * A busca ignora acento e maiúscula, e alcança o nome e a linha de negócio,
 * que é como a pessoa lembra do produto ("consultoria", "molpay").
 */
export function produtosDisponiveis(
  produtos: readonly ProdutoParaProposta[],
  idsNaProposta: readonly string[],
  termo = "",
): ProdutoParaProposta[] {
  const jaTem = new Set(idsNaProposta);
  const disponiveis = produtos.filter((p) => !jaTem.has(p.id));

  const busca = normalizar(termo);
  if (!busca) return disponiveis;

  return disponiveis.filter((p) =>
    normalizar(`${p.nome} ${p.linhaNome ?? ""}`).includes(busca),
  );
}

/** Produto sem cobrança entra na proposta valendo zero: a tela avisa. */
export function semCobranca(produto: ProdutoParaProposta): boolean {
  return produto.cobrancas.length === 0;
}
