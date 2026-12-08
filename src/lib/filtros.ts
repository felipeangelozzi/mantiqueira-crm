/**
 * Filtros, busca, ordenação e página vivem na URL, para o link ser
 * compartilhável e o botão voltar funcionar. Tudo aqui é função pura.
 */

export const POR_PAGINA = 50;

/** Aceita URLSearchParams ou o objeto que o Next entrega em searchParams. */
export type Entrada =
  | URLSearchParams
  | Record<string, string | string[] | undefined>;

function ler(entrada: Entrada, chave: string): string[] {
  if (entrada instanceof URLSearchParams) return entrada.getAll(chave);
  const valor = entrada[chave];
  if (valor == null) return [];
  return Array.isArray(valor) ? valor : [valor];
}

function lerUm(entrada: Entrada, chave: string): string {
  return ler(entrada, chave)[0] ?? "";
}

/** Vírgula separa valores: ?estagio=lead,cliente */
function lerLista(entrada: Entrada, chave: string): string[] {
  return ler(entrada, chave)
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean);
}

function lerInteiro(entrada: Entrada, chave: string, padrao: number): number {
  const n = Number.parseInt(lerUm(entrada, chave), 10);
  return Number.isFinite(n) ? n : padrao;
}

function lerScore(entrada: Entrada, chave: string): number | null {
  const bruto = lerUm(entrada, chave);
  if (bruto === "") return null;
  const n = Number.parseInt(bruto, 10);
  if (!Number.isFinite(n)) return null;
  return Math.min(100, Math.max(0, n));
}

/* ------------------------------------------------------------------ CNPJ */

/** Só os dígitos do que a pessoa digitou. */
export function normalizarCnpj(texto: string): string {
  return (texto ?? "").replace(/\D/g, "");
}

/** A busca parece um CNPJ quando é quase só número. */
export function pareceCnpj(texto: string): boolean {
  const digitos = normalizarCnpj(texto);
  if (digitos.length < 3) return false;
  const outros = (texto ?? "").replace(/[\d.\-/\s]/g, "");
  return outros.length === 0;
}

/**
 * O banco guarda o CNPJ formatado ("12.418.903/0001-55"), e a pessoa digita
 * sem pontuação. Intercalar % entre os dígitos faz o ilike casar com qualquer
 * pontuação no meio: "12418903" vira "%1%2%4%1%8%9%0%3%".
 */
export function padraoCnpj(texto: string): string {
  const digitos = normalizarCnpj(texto);
  if (!digitos) return "";
  return `%${digitos.split("").join("%")}%`;
}

/** Escapa o que o PostgREST trataria como separador dentro de um `or`. */
export function escaparFiltro(texto: string): string {
  return (texto ?? "").replace(/[,()]/g, " ").trim();
}

/* -------------------------------------------------------------- Empresas */

export const ORDENS_EMPRESAS = ["score", "nome", "atividade", "contatos"] as const;
export type OrdemEmpresas = (typeof ORDENS_EMPRESAS)[number];

export interface FiltrosEmpresas {
  busca: string;
  lote: string[];
  segmento: string[];
  estagio: string[];
  uf: string[];
  faixa: string[];
  scoreMin: number | null;
  scoreMax: number | null;
  pagina: number;
  ordem: OrdemEmpresas;
  decrescente: boolean;
}

export const FILTROS_EMPRESAS_PADRAO: FiltrosEmpresas = {
  busca: "",
  lote: [],
  segmento: [],
  estagio: [],
  uf: [],
  faixa: [],
  scoreMin: null,
  scoreMax: null,
  pagina: 1,
  // Padrão: score decrescente, nulos por último, depois nome.
  ordem: "score",
  decrescente: true,
};

export function lerFiltrosEmpresas(entrada: Entrada): FiltrosEmpresas {
  const ordemBruta = lerUm(entrada, "ordem") as OrdemEmpresas;
  const ordem = ORDENS_EMPRESAS.includes(ordemBruta) ? ordemBruta : "score";
  const direcao = lerUm(entrada, "dir");

  return {
    busca: lerUm(entrada, "busca").trim(),
    lote: lerLista(entrada, "lote"),
    segmento: lerLista(entrada, "segmento"),
    estagio: lerLista(entrada, "estagio"),
    uf: lerLista(entrada, "uf").map((v) => v.toUpperCase()),
    faixa: lerLista(entrada, "faixa"),
    scoreMin: lerScore(entrada, "score_min"),
    scoreMax: lerScore(entrada, "score_max"),
    pagina: Math.max(1, lerInteiro(entrada, "pagina", 1)),
    ordem,
    decrescente: direcao ? direcao !== "asc" : ordem === "score",
  };
}

/* -------------------------------------------------------------- Contatos */

export interface FiltrosContatos {
  busca: string;
  qualidade: string[];
  papel: string[];
  origem: string[];
  uf: string[];
  situacao: string[];
  pagina: number;
}

export const FILTROS_CONTATOS_PADRAO: FiltrosContatos = {
  busca: "",
  qualidade: [],
  papel: [],
  origem: [],
  uf: [],
  situacao: [],
  pagina: 1,
};

export function lerFiltrosContatos(entrada: Entrada): FiltrosContatos {
  return {
    busca: lerUm(entrada, "busca").trim(),
    qualidade: lerLista(entrada, "qualidade"),
    papel: lerLista(entrada, "papel"),
    origem: lerLista(entrada, "origem"),
    uf: lerLista(entrada, "uf").map((v) => v.toUpperCase()),
    situacao: lerLista(entrada, "situacao"),
    pagina: Math.max(1, lerInteiro(entrada, "pagina", 1)),
  };
}

/* ------------------------------------------------------------ Serializar */

type Valor = string | string[] | number | boolean | null | undefined;

/**
 * Monta a query da URL omitindo tudo que está no padrão, para o endereço
 * ficar curto e legível.
 */
export function montarQuery(valores: Record<string, Valor>): string {
  const params = new URLSearchParams();

  for (const [chave, valor] of Object.entries(valores)) {
    if (valor == null || valor === "" || valor === false) continue;
    if (Array.isArray(valor)) {
      if (valor.length) params.set(chave, valor.join(","));
      continue;
    }
    params.set(chave, String(valor));
  }

  const texto = params.toString();
  return texto ? `?${texto}` : "";
}

export function queryDeEmpresas(f: FiltrosEmpresas): string {
  return montarQuery({
    busca: f.busca,
    lote: f.lote,
    segmento: f.segmento,
    estagio: f.estagio,
    uf: f.uf,
    faixa: f.faixa,
    score_min: f.scoreMin,
    score_max: f.scoreMax,
    pagina: f.pagina > 1 ? f.pagina : null,
    ordem: f.ordem === "score" ? null : f.ordem,
    dir: f.decrescente ? null : "asc",
  });
}

export function queryDeContatos(f: FiltrosContatos): string {
  return montarQuery({
    busca: f.busca,
    qualidade: f.qualidade,
    papel: f.papel,
    origem: f.origem,
    uf: f.uf,
    situacao: f.situacao,
    pagina: f.pagina > 1 ? f.pagina : null,
  });
}

/** Quantos filtros estão ligados, sem contar a página e a ordenação. */
export function contarFiltrosEmpresas(f: FiltrosEmpresas): number {
  return (
    (f.busca ? 1 : 0) +
    f.lote.length +
    f.segmento.length +
    f.estagio.length +
    f.uf.length +
    f.faixa.length +
    (f.scoreMin != null || f.scoreMax != null ? 1 : 0)
  );
}

export function contarFiltrosContatos(f: FiltrosContatos): number {
  return (
    (f.busca ? 1 : 0) +
    f.qualidade.length +
    f.papel.length +
    f.origem.length +
    f.uf.length +
    f.situacao.length
  );
}

/* --------------------------------------------------------------- Listas */

export const ORDENS_LISTAS = ["nome", "contatos", "atualizado"] as const;
export type OrdemListas = (typeof ORDENS_LISTAS)[number];

export interface FiltrosListas {
  busca: string;
  /** Em circulação, fora de circulação, ou as duas. Padrão: só as ativas. */
  status: "ativas" | "inativas" | "todas";
  /** todas, só as reais ou só as de teste. */
  tipo: "todas" | "reais" | "teste";
  /** qualquer uso, só em uso por alguma sequência, ou só sem uso. */
  uso: "qualquer" | "em_uso" | "sem_uso";
  pagina: number;
  ordem: OrdemListas;
  decrescente: boolean;
}

export const FILTROS_LISTAS_PADRAO: FiltrosListas = {
  busca: "",
  status: "ativas",
  tipo: "todas",
  uso: "qualquer",
  pagina: 1,
  ordem: "atualizado",
  decrescente: true,
};

export function lerFiltrosListas(entrada: Entrada): FiltrosListas {
  const ordemBruta = lerUm(entrada, "ordem") as OrdemListas;
  const ordem = ORDENS_LISTAS.includes(ordemBruta) ? ordemBruta : "atualizado";
  const tipo = lerUm(entrada, "tipo");
  const status = lerUm(entrada, "status");
  const uso = lerUm(entrada, "uso");
  const direcao = lerUm(entrada, "dir");

  return {
    busca: lerUm(entrada, "busca").trim(),
    // Sem nada na URL vale "ativas": lista inativa saiu de circulação, e quem
    // abre a tela está procurando com o que trabalhar.
    status: status === "inativas" || status === "todas" ? status : "ativas",
    tipo: tipo === "reais" || tipo === "teste" ? tipo : "todas",
    uso: uso === "em_uso" || uso === "sem_uso" ? uso : "qualquer",
    pagina: Math.max(1, lerInteiro(entrada, "pagina", 1)),
    ordem,
    decrescente: direcao ? direcao !== "asc" : ordem === "atualizado",
  };
}

export function queryDeListas(f: FiltrosListas): string {
  return montarQuery({
    busca: f.busca,
    status: f.status === "ativas" ? null : f.status,
    tipo: f.tipo === "todas" ? null : f.tipo,
    uso: f.uso === "qualquer" ? null : f.uso,
    pagina: f.pagina > 1 ? f.pagina : null,
    ordem: f.ordem === "atualizado" ? null : f.ordem,
    dir: f.decrescente ? null : "asc",
  });
}

export function contarFiltrosListas(f: FiltrosListas): number {
  return (
    (f.busca ? 1 : 0) +
    (f.status === "ativas" ? 0 : 1) +
    (f.tipo === "todas" ? 0 : 1) +
    (f.uso === "qualquer" ? 0 : 1)
  );
}

/* ----------------------------------------------------------- Sequências */

export const ORDENS_SEQUENCIAS = ["nome", "lista", "status", "ativos"] as const;
export type OrdemSequencias = (typeof ORDENS_SEQUENCIAS)[number];

export interface FiltrosSequencias {
  busca: string;
  status: string[];
  lista: string[];
  pagina: number;
  ordem: OrdemSequencias;
  decrescente: boolean;
}

export const FILTROS_SEQUENCIAS_PADRAO: FiltrosSequencias = {
  busca: "",
  status: [],
  lista: [],
  pagina: 1,
  ordem: "nome",
  decrescente: false,
};

export function lerFiltrosSequencias(entrada: Entrada): FiltrosSequencias {
  const ordemBruta = lerUm(entrada, "ordem") as OrdemSequencias;
  const ordem = ORDENS_SEQUENCIAS.includes(ordemBruta) ? ordemBruta : "nome";

  return {
    busca: lerUm(entrada, "busca").trim(),
    status: lerLista(entrada, "status"),
    lista: lerLista(entrada, "lista"),
    pagina: Math.max(1, lerInteiro(entrada, "pagina", 1)),
    ordem,
    decrescente: lerUm(entrada, "dir") === "desc",
  };
}

export function queryDeSequencias(f: FiltrosSequencias): string {
  return montarQuery({
    busca: f.busca,
    status: f.status,
    lista: f.lista,
    pagina: f.pagina > 1 ? f.pagina : null,
    ordem: f.ordem === "nome" ? null : f.ordem,
    dir: f.decrescente ? "desc" : null,
  });
}

export function contarFiltrosSequencias(f: FiltrosSequencias): number {
  return (f.busca ? 1 : 0) + f.status.length + f.lista.length;
}

/* ----------------------------------------------------------- Inscrições */

export const ORDENS_INSCRICOES = ["contato", "etapa", "status", "proximo"] as const;
export type OrdemInscricoes = (typeof ORDENS_INSCRICOES)[number];

export interface FiltrosInscricoes {
  busca: string;
  status: string[];
  /** Número da etapa, como texto, para caber na URL. */
  etapa: string[];
  pagina: number;
  ordem: OrdemInscricoes;
  decrescente: boolean;
}

export const FILTROS_INSCRICOES_PADRAO: FiltrosInscricoes = {
  busca: "",
  status: [],
  etapa: [],
  pagina: 1,
  ordem: "contato",
  decrescente: false,
};

export function lerFiltrosInscricoes(entrada: Entrada): FiltrosInscricoes {
  const ordemBruta = lerUm(entrada, "ordem") as OrdemInscricoes;
  const ordem = ORDENS_INSCRICOES.includes(ordemBruta) ? ordemBruta : "contato";

  return {
    busca: lerUm(entrada, "busca").trim(),
    status: lerLista(entrada, "status"),
    etapa: lerLista(entrada, "etapa").filter((v) => /^\d+$/.test(v)),
    pagina: Math.max(1, lerInteiro(entrada, "pagina", 1)),
    ordem,
    decrescente: lerUm(entrada, "dir") === "desc",
  };
}

export function queryDeInscricoes(f: FiltrosInscricoes): string {
  return montarQuery({
    busca: f.busca,
    status: f.status,
    etapa: f.etapa,
    pagina: f.pagina > 1 ? f.pagina : null,
    ordem: f.ordem === "contato" ? null : f.ordem,
    dir: f.decrescente ? "desc" : null,
  });
}

export function contarFiltrosInscricoes(f: FiltrosInscricoes): number {
  return (f.busca ? 1 : 0) + f.status.length + f.etapa.length;
}

/* ------------------------------------------------- Contatos de uma lista */

export const ORDENS_PREVIA = ["nome", "empresa", "score"] as const;
export type OrdemPrevia = (typeof ORDENS_PREVIA)[number];

export interface FiltrosPrevia {
  busca: string;
  segmento: string[];
  qualidade: string[];
  origem: "todos" | "filtro" | "manual";
  pagina: number;
  ordem: OrdemPrevia;
  decrescente: boolean;
}

export const FILTROS_PREVIA_PADRAO: FiltrosPrevia = {
  busca: "",
  segmento: [],
  qualidade: [],
  origem: "todos",
  pagina: 1,
  ordem: "score",
  decrescente: true,
};

export function lerFiltrosPrevia(entrada: Entrada): FiltrosPrevia {
  const ordemBruta = lerUm(entrada, "ordem") as OrdemPrevia;
  const ordem = ORDENS_PREVIA.includes(ordemBruta) ? ordemBruta : "score";
  const origem = lerUm(entrada, "origem");
  const direcao = lerUm(entrada, "dir");

  return {
    busca: lerUm(entrada, "busca").trim(),
    segmento: lerLista(entrada, "segmento"),
    qualidade: lerLista(entrada, "qualidade"),
    origem: origem === "filtro" || origem === "manual" ? origem : "todos",
    pagina: Math.max(1, lerInteiro(entrada, "pagina", 1)),
    ordem,
    decrescente: direcao ? direcao !== "asc" : ordem === "score",
  };
}

export function queryDePrevia(f: FiltrosPrevia): string {
  return montarQuery({
    busca: f.busca,
    segmento: f.segmento,
    qualidade: f.qualidade,
    origem: f.origem === "todos" ? null : f.origem,
    pagina: f.pagina > 1 ? f.pagina : null,
    ordem: f.ordem === "score" ? null : f.ordem,
    dir: f.decrescente ? null : "asc",
  });
}

export function contarFiltrosPrevia(f: FiltrosPrevia): number {
  return (
    (f.busca ? 1 : 0) +
    f.segmento.length +
    f.qualidade.length +
    (f.origem === "todos" ? 0 : 1)
  );
}

/* ------------------------------------------------------------- Negócios */

export const ORDENS_NEGOCIOS = [
  "titulo",
  "etapa",
  "rap",
  "anual",
  "setup",
  "mensal",
  "previsao",
  "dias",
] as const;
export type OrdemNegocios = (typeof ORDENS_NEGOCIOS)[number];

/**
 * Chaves de ordenação que saíram de circulação no rename de 30/10/2026, e
 * para onde elas vão. Link antigo e visão salva continuam abrindo na mesma
 * coluna, em vez de cair no padrão sem explicação.
 */
const ORDENS_NEGOCIOS_ANTIGAS: Record<string, OrdemNegocios> = {
  ganho: "rap",
  fap: "rap",
};

export const GRUPOS_DA_CLINICA = ["A", "B", "C", "sem"] as const;
export type GrupoDaClinica = (typeof GRUPOS_DA_CLINICA)[number];

export interface FiltrosNegocios {
  busca: string;
  funil: string;
  etapa: string[];
  natureza: string[];
  /** user_id do responsável. "eu" vira o id de quem está olhando. */
  responsavel: string[];
  produto: string[];
  previsaoDe: string;
  previsaoAte: string;
  /** todos, só abertos ou só fechados. */
  situacao: "todos" | "abertos" | "fechados";
  /** Só os negócios sem tarefa em aberto. */
  semTarefa: boolean;
  /** Microrregiões da carteira (nome), que viram a lista de cidades delas. */
  regiao: string[];
  /** Cidades da clínica, no formato "Cidade, UF". */
  cidade: string[];
  /** Grupo da clínica: A, B, C ou "sem". */
  grupo: string[];
  /** Filtro por um campo de etapa do tipo lista ou sim/não: id do campo. */
  campo: string;
  /** O valor procurado nesse campo. Em sim/não, "sim" ou "nao". */
  campoValor: string;
  pagina: number;
  ordem: OrdemNegocios;
  decrescente: boolean;
}

export const FILTROS_NEGOCIOS_PADRAO: FiltrosNegocios = {
  busca: "",
  funil: "",
  etapa: [],
  natureza: [],
  responsavel: [],
  produto: [],
  previsaoDe: "",
  previsaoAte: "",
  situacao: "abertos",
  semTarefa: false,
  regiao: [],
  cidade: [],
  grupo: [],
  campo: "",
  campoValor: "",
  pagina: 1,
  ordem: "etapa",
  decrescente: false,
};

/** Data do filtro: só aceita o formato que o input date manda. */
function lerData(entrada: Entrada, chave: string): string {
  const bruto = lerUm(entrada, chave).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(bruto) ? bruto : "";
}

export function lerFiltrosNegocios(entrada: Entrada): FiltrosNegocios {
  const ordemBruta = lerUm(entrada, "ordem") as OrdemNegocios;
  const ordem = ORDENS_NEGOCIOS.includes(ordemBruta)
    ? ordemBruta
    : (ORDENS_NEGOCIOS_ANTIGAS[ordemBruta] ?? "etapa");
  const situacao = lerUm(entrada, "situacao");

  return {
    busca: lerUm(entrada, "busca").trim(),
    funil: lerUm(entrada, "funil").trim(),
    etapa: lerLista(entrada, "etapa"),
    natureza: lerLista(entrada, "natureza"),
    responsavel: lerLista(entrada, "responsavel"),
    produto: lerLista(entrada, "produto"),
    previsaoDe: lerData(entrada, "previsao_de"),
    previsaoAte: lerData(entrada, "previsao_ate"),
    situacao:
      situacao === "todos" || situacao === "fechados" ? situacao : "abertos",
    semTarefa: lerUm(entrada, "sem_tarefa") === "1",
    regiao: lerLista(entrada, "regiao"),
    // Na URL a cidade vai como "Limeira/SP", porque a vírgula separa a lista.
    cidade: lerLista(entrada, "cidade").map((c) => c.replace(/\s*\/\s*/, ", ")),
    grupo: lerLista(entrada, "grupo").filter((g) => GRUPOS_DA_CLINICA.includes(g as GrupoDaClinica)),
    campo: lerUm(entrada, "campo").trim(),
    campoValor: lerUm(entrada, "campo_valor").trim(),
    pagina: Math.max(1, lerInteiro(entrada, "pagina", 1)),
    ordem,
    decrescente: lerUm(entrada, "dir") === "desc",
  };
}

export function queryDeNegocios(f: FiltrosNegocios): string {
  return montarQuery({
    busca: f.busca,
    funil: f.funil,
    etapa: f.etapa,
    natureza: f.natureza,
    responsavel: f.responsavel,
    produto: f.produto,
    previsao_de: f.previsaoDe,
    previsao_ate: f.previsaoAte,
    situacao: f.situacao === "abertos" ? null : f.situacao,
    sem_tarefa: f.semTarefa ? "1" : null,
    regiao: f.regiao,
    cidade: f.cidade.map((c) => c.replace(/,\s*/, "/")),
    grupo: f.grupo,
    campo: f.campo,
    campo_valor: f.campoValor,
    pagina: f.pagina > 1 ? f.pagina : null,
    ordem: f.ordem === "etapa" ? null : f.ordem,
    dir: f.decrescente ? "desc" : null,
  });
}

/** O funil escolhido não conta: ele é a visão, não um filtro. */
export function contarFiltrosNegocios(f: FiltrosNegocios): number {
  return (
    (f.busca ? 1 : 0) +
    f.etapa.length +
    f.natureza.length +
    f.responsavel.length +
    f.produto.length +
    (f.previsaoDe || f.previsaoAte ? 1 : 0) +
    (f.situacao === "abertos" ? 0 : 1) +
    (f.semTarefa ? 1 : 0) +
    f.regiao.length +
    f.cidade.length +
    f.grupo.length +
    (f.campo && f.campoValor ? 1 : 0)
  );
}

/* ------------------------------------------------------------- Propostas */

export const ORDENS_PROPOSTAS = [
  "criado",
  "numero",
  "cliente",
  "validade",
  "unico",
  "mensal",
  "rap",
] as const;
export type OrdemPropostas = (typeof ORDENS_PROPOSTAS)[number];

/** Mesmo cuidado dos negócios com o link antigo (rename de 30/10/2026). */
const ORDENS_PROPOSTAS_ANTIGAS: Record<string, OrdemPropostas> = { fap: "rap" };

export interface FiltrosPropostas {
  busca: string;
  status: string[];
  formato: string[];
  /** user_id de quem criou. "eu" vira o id de quem está olhando. */
  criadoPor: string[];
  criadoDe: string;
  criadoAte: string;
  /**
   * Só a versão mais nova de cada número. Vem ligado: a lista é de
   * propostas, não de rascunhos antigos de uma proposta só (ADM-36).
   */
  soVersaoAtual: boolean;
  pagina: number;
  ordem: OrdemPropostas;
  decrescente: boolean;
}

export const FILTROS_PROPOSTAS_PADRAO: FiltrosPropostas = {
  busca: "",
  status: [],
  formato: [],
  criadoPor: [],
  criadoDe: "",
  criadoAte: "",
  soVersaoAtual: true,
  pagina: 1,
  // A mais recente primeiro, que é o que se procura numa lista de propostas.
  ordem: "criado",
  decrescente: true,
};

export function lerFiltrosPropostas(entrada: Entrada): FiltrosPropostas {
  const ordemBruta = lerUm(entrada, "ordem") as OrdemPropostas;
  const ordem = ORDENS_PROPOSTAS.includes(ordemBruta)
    ? ordemBruta
    : (ORDENS_PROPOSTAS_ANTIGAS[ordemBruta] ?? "criado");
  // Sem `dir` na URL, a ordem padrão é a mais recente primeiro.
  const dir = lerUm(entrada, "dir");

  return {
    busca: lerUm(entrada, "busca").trim(),
    status: lerLista(entrada, "status"),
    formato: lerLista(entrada, "formato"),
    criadoPor: lerLista(entrada, "criado_por"),
    criadoDe: lerData(entrada, "criado_de"),
    criadoAte: lerData(entrada, "criado_ate"),
    // "todas" é o jeito de desligar: o padrão é mostrar só a versão atual.
    soVersaoAtual: lerUm(entrada, "versoes") !== "todas",
    pagina: Math.max(1, lerInteiro(entrada, "pagina", 1)),
    ordem,
    decrescente: dir ? dir === "desc" : ordem === "criado",
  };
}

export function queryDePropostas(f: FiltrosPropostas): string {
  const padraoDecrescente = f.ordem === "criado";
  return montarQuery({
    busca: f.busca,
    status: f.status,
    formato: f.formato,
    criado_por: f.criadoPor,
    criado_de: f.criadoDe,
    criado_ate: f.criadoAte,
    versoes: f.soVersaoAtual ? null : "todas",
    pagina: f.pagina > 1 ? f.pagina : null,
    ordem: f.ordem === "criado" ? null : f.ordem,
    dir: f.decrescente === padraoDecrescente ? null : f.decrescente ? "desc" : "asc",
  });
}

/** "Só versão atual" é o padrão, então ligado não conta como filtro. */
export function contarFiltrosPropostas(f: FiltrosPropostas): number {
  return (
    (f.busca ? 1 : 0) +
    f.status.length +
    f.formato.length +
    f.criadoPor.length +
    (f.criadoDe || f.criadoAte ? 1 : 0) +
    (f.soVersaoAtual ? 0 : 1)
  );
}

/* --------------------------------------------------------------- Tarefas */

export const ORDENS_TAREFAS = ["vence", "titulo", "negocio", "responsavel"] as const;
export type OrdemTarefas = (typeof ORDENS_TAREFAS)[number];

/** vencida, hoje e futura, como `vw_tarefas_abertas` calcula. */
export const SITUACOES_TAREFA = ["vencida", "hoje", "futura"] as const;

export interface FiltrosTarefas {
  busca: string;
  /** user_id do responsável. "eu" vira o id de quem está olhando. */
  responsavel: string[];
  tipo: string[];
  situacao: string[];
  funil: string;
  venceDe: string;
  venceAte: string;
  pagina: number;
  ordem: OrdemTarefas;
  decrescente: boolean;
}

export const FILTROS_TAREFAS_PADRAO: FiltrosTarefas = {
  busca: "",
  responsavel: [],
  tipo: [],
  situacao: [],
  funil: "",
  venceDe: "",
  venceAte: "",
  pagina: 1,
  // Padrão igual ao da tela Hoje: o que vence antes aparece antes.
  ordem: "vence",
  decrescente: false,
};

export function lerFiltrosTarefas(entrada: Entrada): FiltrosTarefas {
  const ordemBruta = lerUm(entrada, "ordem") as OrdemTarefas;
  const ordem = ORDENS_TAREFAS.includes(ordemBruta) ? ordemBruta : "vence";

  return {
    busca: lerUm(entrada, "busca").trim(),
    responsavel: lerLista(entrada, "responsavel"),
    tipo: lerLista(entrada, "tipo"),
    situacao: lerLista(entrada, "situacao").filter((v) =>
      (SITUACOES_TAREFA as readonly string[]).includes(v),
    ),
    funil: lerUm(entrada, "funil").trim(),
    venceDe: lerData(entrada, "vence_de"),
    venceAte: lerData(entrada, "vence_ate"),
    pagina: Math.max(1, lerInteiro(entrada, "pagina", 1)),
    ordem,
    decrescente: lerUm(entrada, "dir") === "desc",
  };
}

export function queryDeTarefas(f: FiltrosTarefas): string {
  return montarQuery({
    busca: f.busca,
    responsavel: f.responsavel,
    tipo: f.tipo,
    situacao: f.situacao,
    funil: f.funil,
    vence_de: f.venceDe,
    vence_ate: f.venceAte,
    pagina: f.pagina > 1 ? f.pagina : null,
    ordem: f.ordem === "vence" ? null : f.ordem,
    dir: f.decrescente ? "desc" : null,
  });
}

export function contarFiltrosTarefas(f: FiltrosTarefas): number {
  return (
    (f.busca ? 1 : 0) +
    f.responsavel.length +
    f.tipo.length +
    f.situacao.length +
    (f.funil ? 1 : 0) +
    (f.venceDe || f.venceAte ? 1 : 0)
  );
}

/** Tira um valor de um filtro de lista e volta para a página 1. */
export function semValor<T extends { pagina: number }>(
  filtros: T,
  campo: keyof T,
  valor: string,
): T {
  const atual = filtros[campo];
  if (!Array.isArray(atual)) return filtros;
  return {
    ...filtros,
    [campo]: atual.filter((v) => v !== valor),
    pagina: 1,
  };
}

/* ------------------------------------------------- Membros e acessos (ADM-64) */

export const ORDENS_MEMBROS = ["nome", "email", "perfil", "acesso"] as const;
export type OrdemMembros = (typeof ORDENS_MEMBROS)[number];

export interface FiltrosMembros {
  busca: string;
  /** Id do perfil, ou "" para todos. "sem" traz quem ainda não tem perfil. */
  perfil: string;
  /** todos, só Super Admin, ou só quem não é. */
  superAdmin: "todos" | "sim" | "nao";
  pagina: number;
  ordem: OrdemMembros;
  decrescente: boolean;
}

export const FILTROS_MEMBROS_PADRAO: FiltrosMembros = {
  busca: "",
  perfil: "",
  superAdmin: "todos",
  pagina: 1,
  ordem: "nome",
  decrescente: false,
};

export function lerFiltrosMembros(entrada: Entrada): FiltrosMembros {
  const ordemBruta = lerUm(entrada, "ordem") as OrdemMembros;
  const ordem = ORDENS_MEMBROS.includes(ordemBruta) ? ordemBruta : "nome";
  const superAdmin = lerUm(entrada, "super");
  const direcao = lerUm(entrada, "dir");

  return {
    busca: lerUm(entrada, "busca").trim(),
    perfil: lerUm(entrada, "perfil").trim(),
    superAdmin: superAdmin === "sim" || superAdmin === "nao" ? superAdmin : "todos",
    pagina: Math.max(1, lerInteiro(entrada, "pagina", 1)),
    ordem,
    // Último acesso começa pelo mais recente; o resto, em ordem alfabética.
    decrescente: direcao ? direcao !== "asc" : ordem === "acesso",
  };
}

export function queryDeMembros(f: FiltrosMembros): string {
  return montarQuery({
    busca: f.busca,
    perfil: f.perfil || null,
    super: f.superAdmin === "todos" ? null : f.superAdmin,
    pagina: f.pagina > 1 ? f.pagina : null,
    ordem: f.ordem === "nome" ? null : f.ordem,
    dir: f.decrescente === (f.ordem === "acesso") ? null : f.decrescente ? "desc" : "asc",
  });
}

export function contarFiltrosMembros(f: FiltrosMembros): number {
  return (
    (f.busca ? 1 : 0) + (f.perfil ? 1 : 0) + (f.superAdmin === "todos" ? 0 : 1)
  );
}

/* ------------------------------------------------- Recados (ADM-66) */

export const ORDENS_RECADOS = ["inicio", "titulo", "fim"] as const;
export type OrdemRecados = (typeof ORDENS_RECADOS)[number];

export interface FiltrosRecados {
  busca: string;
  /** vigentes (padrao), agendados, encerrados ou todos. */
  situacao: "vigentes" | "agendados" | "encerrados" | "todos";
  /** Vazio traz todos os tons. */
  tom: string;
  pagina: number;
  ordem: OrdemRecados;
  decrescente: boolean;
}

export const FILTROS_RECADOS_PADRAO: FiltrosRecados = {
  busca: "",
  situacao: "vigentes",
  tom: "",
  pagina: 1,
  ordem: "inicio",
  decrescente: true,
};

export function lerFiltrosRecados(entrada: Entrada): FiltrosRecados {
  const ordemBruta = lerUm(entrada, "ordem") as OrdemRecados;
  const ordem = ORDENS_RECADOS.includes(ordemBruta) ? ordemBruta : "inicio";
  const situacao = lerUm(entrada, "situacao");
  const direcao = lerUm(entrada, "dir");

  return {
    busca: lerUm(entrada, "busca").trim(),
    /*
      Sem nada na URL vale "vigentes": e o que esta no ar agora, e e por isso
      que alguem abre esta tela. O recado encerrado continua alcancavel pelo
      filtro, porque nada e excluido.
    */
    situacao:
      situacao === "agendados" || situacao === "encerrados" || situacao === "todos"
        ? situacao
        : "vigentes",
    tom: lerUm(entrada, "tom").trim(),
    pagina: Math.max(1, lerInteiro(entrada, "pagina", 1)),
    ordem,
    decrescente: direcao ? direcao !== "asc" : ordem !== "titulo",
  };
}

export function queryDeRecados(f: FiltrosRecados): string {
  return montarQuery({
    busca: f.busca,
    situacao: f.situacao === "vigentes" ? null : f.situacao,
    tom: f.tom || null,
    pagina: f.pagina > 1 ? f.pagina : null,
    ordem: f.ordem === "inicio" ? null : f.ordem,
    dir:
      f.decrescente === (f.ordem !== "titulo")
        ? null
        : f.decrescente
          ? "desc"
          : "asc",
  });
}

export function contarFiltrosRecados(f: FiltrosRecados): number {
  return (f.busca ? 1 : 0) + (f.situacao === "vigentes" ? 0 : 1) + (f.tom ? 1 : 0);
}

/* ------------------------------------------- Contas de envio (ADM-44) */

export const ORDENS_CONTAS_ENVIO = ["dono", "email", "enviados", "estado"] as const;
export type OrdemContasEnvio = (typeof ORDENS_CONTAS_ENVIO)[number];

export interface FiltrosContasEnvio {
  /** Casa com o e-mail da conta e com o nome e o e-mail do dono. */
  busca: string;
  /** todas, conectadas, desconectadas, desativadas ou pausadas. */
  estado: "todas" | "conectada" | "desconectada" | "desativada" | "pausada";
  pagina: number;
  ordem: OrdemContasEnvio;
  decrescente: boolean;
}

export const FILTROS_CONTAS_ENVIO_PADRAO: FiltrosContasEnvio = {
  busca: "",
  estado: "todas",
  pagina: 1,
  ordem: "dono",
  decrescente: false,
};

const ESTADOS_CONTA_ENVIO = [
  "conectada",
  "desconectada",
  "desativada",
  "pausada",
] as const;

export function lerFiltrosContasEnvio(entrada: Entrada): FiltrosContasEnvio {
  const ordemBruta = lerUm(entrada, "ordem") as OrdemContasEnvio;
  const ordem = ORDENS_CONTAS_ENVIO.includes(ordemBruta) ? ordemBruta : "dono";
  const estadoBruto = lerUm(entrada, "estado");
  const direcao = lerUm(entrada, "dir");

  return {
    busca: lerUm(entrada, "busca").trim(),
    estado: (ESTADOS_CONTA_ENVIO as readonly string[]).includes(estadoBruto)
      ? (estadoBruto as FiltrosContasEnvio["estado"])
      : "todas",
    pagina: Math.max(1, lerInteiro(entrada, "pagina", 1)),
    ordem,
    // Enviados começa pelo maior; o resto, em ordem alfabética.
    decrescente: direcao ? direcao !== "asc" : ordem === "enviados",
  };
}

export function queryDeContasEnvio(f: FiltrosContasEnvio): string {
  return montarQuery({
    busca: f.busca,
    estado: f.estado === "todas" ? null : f.estado,
    pagina: f.pagina > 1 ? f.pagina : null,
    ordem: f.ordem === "dono" ? null : f.ordem,
    dir:
      f.decrescente === (f.ordem === "enviados")
        ? null
        : f.decrescente
          ? "desc"
          : "asc",
  });
}

export function contarFiltrosContasEnvio(f: FiltrosContasEnvio): number {
  return (f.busca ? 1 : 0) + (f.estado === "todas" ? 0 : 1);
}

/* ------------------------------------------------- Rótulos da ordenação */

/**
 * Nome de cada chave de ordenação, para o seletor de ordem do celular
 * (ADM-74). Mora aqui, junto das `ORDENS_*`, e não na tela: a tabela do
 * computador e o seletor do celular ordenam pela mesma chave, e duas listas
 * de rótulos virariam dois nomes para a mesma coluna na primeira correção.
 *
 * Chave repetida entre consultas é de propósito: "etapa" é etapa do funil nos
 * negócios e etapa da sequência nas inscrições, e "Etapa" serve nas duas.
 * O teste `filtros.test.ts` garante que toda chave de toda `ORDENS_*` tem
 * rótulo aqui.
 */
export const ROTULO_ORDEM: Record<string, string> = {
  acesso: "Último acesso",
  anual: "Anual",
  ativos: "Ativos",
  atividade: "Última atividade",
  atualizado: "Atualizado em",
  cliente: "Cliente",
  contato: "Contato",
  contatos: "Contatos",
  criado: "Criado em",
  dias: "Dias na etapa",
  dono: "Dono",
  email: "E-mail",
  empresa: "Empresa",
  enviados: "Enviados",
  estado: "Estado",
  etapa: "Etapa",
  fim: "Fim",
  inicio: "Início",
  lista: "Lista",
  mensal: "Mensal",
  negocio: "Negócio",
  nome: "Nome",
  numero: "Número",
  perfil: "Perfil",
  previsao: "Previsão",
  proximo: "Próximo envio",
  rap: "RAP",
  responsavel: "Responsável",
  score: "Score",
  setup: "Único",
  status: "Status",
  titulo: "Título",
  unico: "Único",
  validade: "Validade",
  vence: "Vence em",
};

/** Monta as opções do seletor de ordem a partir de uma `ORDENS_*`. */
export function opcoesDeOrdem(
  chaves: readonly string[],
  comecamDecrescentes: readonly string[] = [],
): Array<{ chave: string; rotulo: string; comecaDecrescente: boolean }> {
  return chaves.map((chave) => ({
    chave,
    rotulo: ROTULO_ORDEM[chave] ?? chave,
    comecaDecrescente: comecamDecrescentes.includes(chave),
  }));
}
