/**
 * Calendário de mídias (08/12/2026, discovery `calendario-midias.md`).
 *
 * Funções puras: tipos, leitura dos filtros da URL e as contas de calendário.
 * Servem à tela, ao Excel e ao MCP, e dá para testar sem banco. As regras de
 * gravação (título, data para agendar, rodízio, ritmo) moram no banco.
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import {
  ETAPAS_MIDIA,
  FORMATOS_MIDIA,
  ehEtapaMidia,
  ehFormatoMidia,
  type EtapaMidia,
  type FormatoMidia,
} from "./rotulos.ts";
import { isoParaDataHoraLocal } from "./datas.ts";

export interface CanalMidia {
  id: string;
  nome: string;
  cor: string;
  ordem: number;
  ativo: boolean;
  checklist: string[];
  rotacaoPilares: string[];
}

export interface PilarMidia {
  id: string;
  nome: string;
  pergunta: string | null;
  cor: string;
  peso: number | null;
  ordem: number;
  ativo: boolean;
}

export interface MetaMidia {
  id: string;
  canalId: string;
  formato: FormatoMidia;
  porSemana: number;
  diasSemana: number[];
  hora: string;
  segueRotacao: boolean;
  ativo: boolean;
}

/** Uma linha de `vw_midia_pautas`. */
export interface PautaMidia {
  id: string;
  titulo: string;
  canalId: string;
  canalNome: string;
  canalCor: string;
  pilarId: string | null;
  pilarNome: string | null;
  pilarCor: string | null;
  formato: FormatoMidia;
  etapa: EtapaMidia;
  publicarEm: string | null;
  /** "2027-01-04", em São Paulo. */
  dia: string | null;
  semana: string | null;
  responsavelId: string | null;
  responsavelNome: string | null;
  roteiro: string | null;
  legenda: string | null;
  linkArquivos: string | null;
  linkPublicado: string | null;
  checklistFeito: string[];
  checklistTotal: number;
  checklistOk: number;
  alcance: number | null;
  salvamentos: number | null;
  compartilhamentos: number | null;
  comentarios: number | null;
  curtidas: number | null;
  conversas: number | null;
  seguidores: number | null;
  metricasEm: string | null;
  publicadoEm: string | null;
  ativo: boolean;
  criadoVia: "app" | "claude";
  atualizadoVia: "app" | "claude";
  atrasada: boolean;
  foraDoRodizio: boolean;
}

/** Uma linha de `midia_ritmo()`. */
export interface RitmoSemana {
  canalId: string;
  canalNome: string;
  formato: FormatoMidia;
  semana: string;
  meta: number;
  previstas: number;
  publicadas: number;
  falta: number;
}

/** Os números do post, na ordem em que aparecem na tela e no Excel. */
export const METRICAS_MIDIA = [
  ["alcance", "Alcance"],
  ["salvamentos", "Salvamentos"],
  ["compartilhamentos", "Compartilhamentos"],
  ["comentarios", "Comentários"],
  ["curtidas", "Curtidas"],
  ["conversas", "Conversas iniciadas"],
  ["seguidores", "Seguidores ganhos"],
] as const;
export type MetricaMidia = (typeof METRICAS_MIDIA)[number][0];

export const DIAS_DA_SEMANA = [
  [1, "Seg"],
  [2, "Ter"],
  [3, "Qua"],
  [4, "Qui"],
  [5, "Sex"],
  [6, "Sáb"],
  [7, "Dom"],
] as const;

/* -------------------------------------------------------------- Datas */

/** "2027-01-04" é dia, não instante: as contas aqui nunca passam por fuso. */
export function ehDia(texto: string | null | undefined): texto is string {
  return !!texto && /^\d{4}-\d{2}-\d{2}$/.test(texto) && !Number.isNaN(Date.parse(`${texto}T00:00:00Z`));
}

function paraUtc(dia: string): Date {
  return new Date(`${dia}T00:00:00Z`);
}

function deUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function somarDias(dia: string, dias: number): string {
  const d = paraUtc(dia);
  d.setUTCDate(d.getUTCDate() + dias);
  return deUtc(d);
}

/** 1 = segunda ... 7 = domingo, como o `isodow` do Postgres. */
export function diaDaSemana(dia: string): number {
  const n = paraUtc(dia).getUTCDay();
  return n === 0 ? 7 : n;
}

/** A segunda-feira da semana do dia. */
export function inicioDaSemana(dia: string): string {
  return somarDias(dia, 1 - diaDaSemana(dia));
}

export function inicioDoMes(dia: string): string {
  return `${dia.slice(0, 7)}-01`;
}

export function fimDoMes(dia: string): string {
  const d = paraUtc(inicioDoMes(dia));
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return deUtc(d);
}

export function somarMeses(dia: string, meses: number): string {
  const d = paraUtc(inicioDoMes(dia));
  d.setUTCMonth(d.getUTCMonth() + meses);
  return deUtc(d);
}

/**
 * As semanas que a grade do mês mostra: de segunda a domingo, da semana do
 * dia 1 à semana do último dia. Sempre de 4 a 6 linhas de 7 dias.
 */
export function semanasDoMes(dia: string): string[][] {
  const primeiro = inicioDaSemana(inicioDoMes(dia));
  const ultimo = fimDoMes(dia);
  const semanas: string[][] = [];
  for (let inicio = primeiro; inicio <= ultimo; inicio = somarDias(inicio, 7)) {
    semanas.push(Array.from({ length: 7 }, (_, i) => somarDias(inicio, i)));
  }
  return semanas;
}

export function diasDaSemana(dia: string): string[] {
  const inicio = inicioDaSemana(dia);
  return Array.from({ length: 7 }, (_, i) => somarDias(inicio, i));
}

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

/** "janeiro de 2027". */
export function nomeDoMes(dia: string): string {
  return `${MESES[Number(dia.slice(5, 7)) - 1]} de ${dia.slice(0, 4)}`;
}

/** "04/01". */
export function diaCurto(dia: string): string {
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
}

/** O período que a visão do calendário cobre, para a consulta. */
export function periodoDaVisao(visao: "mes" | "semana", dia: string): { inicio: string; fim: string } {
  if (visao === "semana") {
    const inicio = inicioDaSemana(dia);
    return { inicio, fim: somarDias(inicio, 6) };
  }
  const semanas = semanasDoMes(dia);
  return { inicio: semanas[0][0], fim: semanas[semanas.length - 1][6] };
}

/**
 * Troca o dia de um instante e mantém o horário, como no arrasto do
 * calendário. O horário é o de São Paulo: "2027-01-04T11:30" vai para
 * "2027-01-07T11:30". Sem horário, a pauta nasce às 11h30 (o horário do manual).
 */
export function trocarDia(dataHoraLocal: string | null, novoDia: string): string {
  const hora = dataHoraLocal && /T\d{2}:\d{2}/.test(dataHoraLocal) ? dataHoraLocal.slice(11, 16) : "11:30";
  return `${novoDia}T${hora}`;
}

/* ------------------------------------------------------------ Filtros */

export const VISOES_MIDIA = ["calendario", "producao", "lista"] as const;
export type VisaoMidia = (typeof VISOES_MIDIA)[number];

export const ORDENS_MIDIA = ["data", "titulo", "etapa", "pilar"] as const;
export type OrdemMidia = (typeof ORDENS_MIDIA)[number];
export const ROTULO_ORDEM_MIDIA: Record<OrdemMidia, string> = {
  data: "Data de publicação",
  titulo: "Título",
  etapa: "Etapa",
  pilar: "Pilar",
};

export const POR_PAGINA_MIDIA = 50;

export interface FiltrosMidia {
  visao: VisaoMidia;
  /** Calendário: mês ou semana. */
  escala: "mes" | "semana";
  /** Dia de referência do calendário ("2027-01-04"). Vazio é hoje. */
  dia: string;
  canal: string;
  pilar: string;
  formato: FormatoMidia | "";
  etapa: EtapaMidia | "";
  responsavel: string;
  /** Lista: inclui as inativas. */
  inativas: boolean;
  busca: string;
  ordem: OrdemMidia;
  decrescente: boolean;
  pagina: number;
}

type Parametros = Record<string, string | string[] | undefined> | URLSearchParams;

function ler(params: Parametros, chave: string): string {
  if (params instanceof URLSearchParams) return params.get(chave)?.trim() ?? "";
  const v = params[chave];
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function uuidOuVazio(v: string): string {
  return UUID.test(v) ? v : "";
}

export function lerFiltrosMidia(params: Parametros): FiltrosMidia {
  const visao = ler(params, "visao");
  const ordem = ler(params, "ordem");
  const formato = ler(params, "formato");
  const etapa = ler(params, "etapa");
  const dia = ler(params, "dia");
  const pagina = Number.parseInt(ler(params, "pagina"), 10);
  return {
    visao: (VISOES_MIDIA as readonly string[]).includes(visao) ? (visao as VisaoMidia) : "calendario",
    escala: ler(params, "escala") === "semana" ? "semana" : "mes",
    dia: ehDia(dia) ? dia : "",
    canal: uuidOuVazio(ler(params, "canal")),
    pilar: uuidOuVazio(ler(params, "pilar")),
    formato: ehFormatoMidia(formato) ? formato : "",
    etapa: ehEtapaMidia(etapa) ? etapa : "",
    responsavel: uuidOuVazio(ler(params, "responsavel")),
    inativas: ler(params, "inativas") === "1",
    busca: ler(params, "busca").slice(0, 80),
    ordem: (ORDENS_MIDIA as readonly string[]).includes(ordem) ? (ordem as OrdemMidia) : "data",
    decrescente: ler(params, "dir") === "desc",
    pagina: Number.isFinite(pagina) && pagina > 0 ? pagina : 1,
  };
}

export function contarFiltrosMidia(f: FiltrosMidia): number {
  return [f.canal, f.pilar, f.formato, f.etapa, f.responsavel, f.busca, f.inativas ? "1" : ""].filter(Boolean).length;
}

/** O endereço com os filtros, só com o que difere do padrão. */
export function queryDeMidia(f: Partial<FiltrosMidia>): string {
  const q = new URLSearchParams();
  if (f.visao && f.visao !== "calendario") q.set("visao", f.visao);
  if (f.escala === "semana") q.set("escala", "semana");
  if (f.dia) q.set("dia", f.dia);
  if (f.canal) q.set("canal", f.canal);
  if (f.pilar) q.set("pilar", f.pilar);
  if (f.formato) q.set("formato", f.formato);
  if (f.etapa) q.set("etapa", f.etapa);
  if (f.responsavel) q.set("responsavel", f.responsavel);
  if (f.inativas) q.set("inativas", "1");
  if (f.busca) q.set("busca", f.busca);
  if (f.ordem && f.ordem !== "data") q.set("ordem", f.ordem);
  if (f.decrescente) q.set("dir", "desc");
  if (f.pagina && f.pagina > 1) q.set("pagina", String(f.pagina));
  const texto = q.toString();
  return texto ? `?${texto}` : "";
}

/* -------------------------------------------------------------- Ritmo */

/** "Carrossel 1 de 2". */
export function resumoDoRitmo(r: Pick<RitmoSemana, "previstas" | "meta">, rotuloFormato: string): string {
  return `${rotuloFormato} ${r.previstas} de ${r.meta}`;
}

/** Semana fechada: tudo o que a meta pede está previsto. */
export function semanaFechada(linhas: Pick<RitmoSemana, "falta">[]): boolean {
  return linhas.every((l) => l.falta === 0);
}

/**
 * A meta do manual mede o que saiu: das semanas que já terminaram, em quantas
 * o publicado alcançou a meta de todos os formatos. Semana sem meta não conta.
 */
export function aderenciaAoRitmo(linhas: RitmoSemana[], hoje: string): { semanas: number; cumpridas: number } {
  const porSemana = new Map<string, RitmoSemana[]>();
  for (const l of linhas) {
    if (somarDias(l.semana, 6) >= hoje) continue;
    porSemana.set(l.semana, [...(porSemana.get(l.semana) ?? []), l]);
  }
  let cumpridas = 0;
  for (const ls of porSemana.values()) if (ls.every((l) => l.publicadas >= l.meta)) cumpridas += 1;
  return { semanas: porSemana.size, cumpridas };
}

/* ---------------------------------------------------------- Validação */

export interface PautaDigitada {
  titulo: string;
  canalId: string;
  pilarId: string;
  formato: string;
  etapa: string;
  /** "2027-01-04T11:30" (São Paulo) ou vazio. */
  publicarEm: string;
  responsavelId: string;
  roteiro: string;
  legenda: string;
  linkArquivos: string;
  linkPublicado: string;
  checklistFeito: string[];
  metricas: Partial<Record<MetricaMidia, string>>;
}

/**
 * Confere o que dá para conferir antes de ir ao banco. O banco confere de
 * novo (gatilho `midia_pauta_preparar`), com as mesmas frases.
 */
export function problemaDaPauta(p: Pick<PautaDigitada, "titulo" | "canalId" | "formato" | "etapa" | "publicarEm" | "metricas">): string | null {
  if (!p.titulo.trim()) return "Dê um título à pauta.";
  if (!p.canalId) return "Escolha o canal.";
  if (!ehFormatoMidia(p.formato)) return "Escolha o formato.";
  if (!ehEtapaMidia(p.etapa)) return "Escolha a etapa.";
  if ((p.etapa === "agendado" || p.etapa === "publicado") && !p.publicarEm.trim()) {
    return `Informe a data de publicação antes de mover para ${p.etapa === "agendado" ? "Agendado" : "Publicado"}.`;
  }
  for (const [chave, rotulo] of METRICAS_MIDIA) {
    const v = p.metricas[chave]?.trim();
    if (v && !/^\d+$/.test(v)) return `${rotulo}: use só números inteiros.`;
  }
  return null;
}

/** Número digitado vira inteiro ou null. */
export function numeroOuNulo(v: string | undefined): number | null {
  const t = (v ?? "").trim();
  return /^\d+$/.test(t) ? Number(t) : null;
}

/** Link sem protocolo ganha https://, para o clique abrir. */
export function normalizarLink(v: string): string | null {
  const t = v.trim();
  if (!t) return null;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

/** O formulário da pauta a partir do que veio do banco. */
export function digitadoDaPauta(p: PautaMidia): PautaDigitada {
  return {
    titulo: p.titulo,
    canalId: p.canalId,
    pilarId: p.pilarId ?? "",
    formato: p.formato,
    etapa: p.etapa,
    publicarEm: p.publicarEm ? isoParaDataHoraLocal(p.publicarEm) : "",
    responsavelId: p.responsavelId ?? "",
    roteiro: p.roteiro ?? "",
    legenda: p.legenda ?? "",
    linkArquivos: p.linkArquivos ?? "",
    linkPublicado: p.linkPublicado ?? "",
    checklistFeito: p.checklistFeito,
    metricas: Object.fromEntries(METRICAS_MIDIA.map(([k]) => [k, p[k] == null ? "" : String(p[k])])),
  };
}

export { ETAPAS_MIDIA, FORMATOS_MIDIA };
