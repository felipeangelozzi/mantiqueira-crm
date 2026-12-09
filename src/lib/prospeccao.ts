// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
/**
 * Placar de prospecção (09/12/2026), inspirado no Receita Previsível: a
 * atividade do dia (seguir, mandar a primeira mensagem, ligar) separada do
 * resultado (clínica passada à Cromatic), e as duas ligadas pela matemática
 * do funil. Só contas puras aqui; a leitura mora em `consultas/prospeccao.ts`.
 *
 * Tudo é contado pelo movimento do card no funil "Prospecção Instagram"
 * (decisão do Felipe, 09/12): um movimento conta para toda etapa que cruzou.
 */

export const NOME_FUNIL_PROSPECCAO = "Prospecção Instagram";

/** Ordem das etapas do funil, como o SQL `6-prospeccao-instagram.sql` criou. */
export const ORDEM = {
  raspada: 1,
  seguindo: 2,
  aquecendo: 3,
  direct: 4,
  respondeu: 5,
  ligacao: 6,
  simulacao: 7,
  preAnalise: 8,
  demonstracao: 9,
  passada: 10,
} as const;

/** Abaixo disso a taxa real ainda é ruído, e a conta usa a hipótese. */
export const AMOSTRA_MINIMA = 20;

/** Dias aquecendo antes do direct (5 a 7, pelo processo). */
export const DIAS_DE_AQUECIMENTO = 5;

/** Quando a fila de clínicas A/B não tocadas acaba antes disso, é hora de raspar. */
export const DIAS_DE_FILA_ALERTA = 10;

export const PERIODOS_FUNIL = [7, 30, 90] as const;
export type PeriodoFunil = (typeof PERIODOS_FUNIL)[number];

export interface EtapaPainel {
  id: string;
  nome: string;
  ordem: number;
  natureza: string;
  diasLimite: number | null;
}

export interface Passagem {
  dia: string;
  ordem: number;
  qtd: number;
}

export interface EstoqueEtapa {
  ordem: number;
  total: number;
  atrasados: number;
  ha5Dias: number;
  grupoA: number;
  grupoB: number;
}

export interface TempoEtapa {
  ordem: number;
  dias: number;
  amostra: number;
}

export interface Descarte {
  motivo: string;
  qtd: number;
}

export interface DadosPainel {
  funilId: string | null;
  etapas: EtapaPainel[];
  passagens: Passagem[];
  estoque: EstoqueEtapa[];
  tempos: TempoEtapa[];
  descartes: Descarte[];
}

export const PAINEL_VAZIO: DadosPainel = {
  funilId: null,
  etapas: [],
  passagens: [],
  estoque: [],
  tempos: [],
  descartes: [],
};

export interface ConfigProspeccao {
  etapaQualificada: string;
  /** Dia em que a conta do Instagram começou a seguir (semana 1 da rampa). */
  inicioConta: string;
  /** Seguidas por dia em cada semana de vida da conta; a última vale dali em diante. */
  rampaSeguidas: number[];
  tetoDirects: number;
  corteBloqueioPct: number;
  diasBloqueio: number;
  /** 0 = domingo ... 6 = sábado. */
  diasProspeccao: number[];
  /** Taxa-meta (%) de chegar a cada etapa vindo da anterior, pelo nome da etapa. */
  taxasMeta: Record<string, number>;
}

export const CONFIG_PADRAO: ConfigProspeccao = {
  etapaQualificada: "Pré-análise",
  inicioConta: "",
  rampaSeguidas: [25, 25, 40, 40, 60, 60, 80, 100],
  tetoDirects: 40,
  corteBloqueioPct: 50,
  diasBloqueio: 3,
  diasProspeccao: [1, 2, 3, 4, 5],
  taxasMeta: {
    Aquecendo: 100,
    "Direct enviado": 90,
    Respondeu: 15,
    Ligação: 60,
    Simulação: 40,
    "Pré-análise": 60,
    Demonstração: 70,
    "Passada à Cromatic": 60,
  },
};

/* ------------------------------------------------------------------ Datas */

function utc(dia: string): number {
  const [a, m, d] = dia.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}

function paraDia(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function somarDias(dia: string, n: number): string {
  return paraDia(utc(dia) + n * 86_400_000);
}

export function diasEntre(de: string, ate: string): number {
  return Math.round((utc(ate) - utc(de)) / 86_400_000);
}

export function diaDaSemana(dia: string): number {
  return new Date(utc(dia)).getUTCDay();
}

export function inicioDoMes(dia: string): string {
  return `${dia.slice(0, 7)}-01`;
}

export function fimDoMes(dia: string): string {
  const [a, m] = dia.split("-").map(Number);
  return paraDia(Date.UTC(a, m, 0));
}

/** Segunda-feira da semana do dia. */
export function inicioDaSemana(dia: string): string {
  const dow = diaDaSemana(dia);
  return somarDias(dia, dow === 0 ? -6 : 1 - dow);
}

export function ehDiaDeProspeccao(dia: string, config: ConfigProspeccao): boolean {
  return config.diasProspeccao.includes(diaDaSemana(dia));
}

/** Dias de prospecção entre duas datas, as duas incluídas. */
export function diasDeProspeccao(de: string, ate: string, config: ConfigProspeccao): number {
  let n = 0;
  for (let d = de; d <= ate; d = somarDias(d, 1)) if (ehDiaDeProspeccao(d, config)) n++;
  return n;
}

/* ------------------------------------------------------------ Instagram */

/** Semana de vida da conta (1 na primeira). Antes do início, 1. */
export function semanaDaConta(dia: string, config: ConfigProspeccao): number {
  if (!config.inicioConta) return 1;
  return Math.max(0, Math.floor(diasEntre(config.inicioConta, dia) / 7)) + 1;
}

/** Bloqueio que ainda corta a meta naquele dia, se houver. */
export function bloqueioVigente(
  dia: string,
  bloqueios: readonly string[],
  config: ConfigProspeccao,
): string | null {
  if (config.diasBloqueio <= 0) return null;
  const vigentes = bloqueios
    .filter((b) => b <= dia && diasEntre(b, dia) < config.diasBloqueio)
    .sort();
  return vigentes.length ? vigentes[vigentes.length - 1] : null;
}

/** Quantas seguidas a conta aguenta no dia, pela rampa e pelos bloqueios. */
export function tetoSeguidas(
  dia: string,
  config: ConfigProspeccao,
  bloqueios: readonly string[] = [],
): number {
  const rampa = config.rampaSeguidas.length ? config.rampaSeguidas : CONFIG_PADRAO.rampaSeguidas;
  const semana = semanaDaConta(dia, config);
  const base = rampa[Math.min(semana, rampa.length) - 1];
  if (!bloqueioVigente(dia, bloqueios, config)) return base;
  return Math.max(0, Math.round((base * (100 - config.corteBloqueioPct)) / 100));
}

/* -------------------------------------------------------------- Contagens */

/** Quantos cruzaram a etapa num dia, ou num intervalo [de, ate]. */
export function contar(passagens: readonly Passagem[], ordem: number, de: string, ate = de): number {
  let n = 0;
  for (const p of passagens) if (p.ordem === ordem && p.dia >= de && p.dia <= ate) n += p.qtd;
  return n;
}

export function ordemDaEtapa(etapas: readonly EtapaPainel[], nome: string): number | null {
  return etapas.find((e) => e.nome === nome)?.ordem ?? null;
}

/** As etapas do caminho (sem a de perda), na ordem. */
export function etapasDoCaminho(etapas: readonly EtapaPainel[]): EtapaPainel[] {
  return etapas.filter((e) => e.natureza !== "perdido").sort((a, b) => a.ordem - b.ordem);
}

/* ---------------------------------------------------------- Conversões */

export interface TaxaEtapa {
  ordem: number;
  nome: string;
  /** Quantos chegaram a esta etapa no período. */
  chegaram: number;
  /** Quantos chegaram à anterior no período (base da taxa). */
  base: number;
  /** De 0 a 1, ou null sem amostra suficiente. */
  real: number | null;
  /** De 0 a 1, a hipótese dos ajustes. */
  meta: number | null;
  /** A que a conta reversa usa: a real com amostra, senão a meta. */
  usada: number | null;
}

/**
 * Taxa de cada passo do funil no período, por fluxo: quem chegou à etapa
 * dividido por quem chegou à anterior. A primeira etapa e Seguindo (que vem
 * da importação) ficam sem taxa.
 */
export function taxasDoFunil(
  passagens: readonly Passagem[],
  etapas: readonly EtapaPainel[],
  config: ConfigProspeccao,
  amostraMinima = AMOSTRA_MINIMA,
): TaxaEtapa[] {
  const caminho = etapasDoCaminho(etapas);
  const total = (ordem: number) =>
    passagens.reduce((s, p) => (p.ordem === ordem ? s + p.qtd : s), 0);

  return caminho.map((e, i) => {
    const chegaram = total(e.ordem);
    const anterior = caminho[i - 1];
    const comTaxa = !!anterior && e.ordem > ORDEM.seguindo;
    const base = anterior ? total(anterior.ordem) : 0;
    const real = comTaxa && base >= amostraMinima ? Math.min(1, chegaram / base) : null;
    const pct = comTaxa ? config.taxasMeta[e.nome] : undefined;
    const meta = typeof pct === "number" && pct > 0 ? pct / 100 : null;
    return { ordem: e.ordem, nome: e.nome, chegaram, base, real, meta, usada: real ?? meta };
  });
}

/** A etapa que mais fica abaixo da meta (o gargalo), entre as que têm taxa real. */
export function gargalo(taxas: readonly TaxaEtapa[]): TaxaEtapa | null {
  let pior: TaxaEtapa | null = null;
  let piorRazao = 1;
  for (const t of taxas) {
    if (t.real === null || !t.meta) continue;
    const razao = t.real / t.meta;
    if (razao < piorRazao) {
      pior = t;
      piorRazao = razao;
    }
  }
  return pior;
}

/** Produto das taxas usadas para ir da etapa `de` (exclusive) até `ate` (inclusive). */
export function probabilidade(taxas: readonly TaxaEtapa[], de: number, ate: number): number | null {
  let p = 1;
  for (const t of taxas) {
    if (t.ordem <= de || t.ordem > ate) continue;
    if (t.usada === null) return null;
    p *= t.usada;
  }
  return p;
}

/* ------------------------------------------------------- Conta reversa */

export interface ContaReversa {
  metaPassadas: number;
  diasNoMes: number;
  /** De cada direct, a chance de virar clínica passada à Cromatic. */
  chancePorDirect: number;
  directsPorPassada: number;
  directsNoMes: number;
  directsPorDia: number;
  seguidasPorDia: number;
}

/**
 * De trás para frente: a meta de clínicas passadas no mês vira directs e
 * seguidas por dia de prospecção, com as taxas do funil.
 */
export function contaReversa(
  metaPassadas: number,
  taxas: readonly TaxaEtapa[],
  diasNoMes: number,
): ContaReversa | null {
  if (!(metaPassadas > 0) || diasNoMes <= 0) return null;
  const porDirect = probabilidade(taxas, ORDEM.direct, ORDEM.passada);
  const ateDirect = probabilidade(taxas, ORDEM.seguindo, ORDEM.direct);
  if (!porDirect || !ateDirect) return null;
  const directsNoMes = Math.ceil(metaPassadas / porDirect);
  const directsPorDia = Math.ceil(directsNoMes / diasNoMes);
  return {
    metaPassadas,
    diasNoMes,
    chancePorDirect: porDirect,
    directsPorPassada: Math.round(1 / porDirect),
    directsNoMes,
    directsPorDia,
    seguidasPorDia: Math.ceil(directsPorDia / ateDirect),
  };
}

/* --------------------------------------------------------- Metas do dia */

export interface MetaDoDia {
  seguidas: number;
  directs: number;
  tetoSeguidas: number;
  tetoDirects: number;
  /** O que a conta reversa pede, antes do teto (null sem meta do mês). */
  pedeSeguidas: number | null;
  pedeDirects: number | null;
  /** A meta do mês pede mais do que o Instagram deixa. */
  limitadoPeloInstagram: boolean;
}

export function metaDoDia(
  dia: string,
  config: ConfigProspeccao,
  bloqueios: readonly string[],
  conta: ContaReversa | null,
): MetaDoDia {
  const teto = tetoSeguidas(dia, config, bloqueios);
  const pedeSeguidas = conta?.seguidasPorDia ?? null;
  const pedeDirects = conta?.directsPorDia ?? null;
  return {
    tetoSeguidas: teto,
    tetoDirects: config.tetoDirects,
    pedeSeguidas,
    pedeDirects,
    seguidas: pedeSeguidas === null ? teto : Math.min(teto, pedeSeguidas),
    directs: pedeDirects === null ? config.tetoDirects : Math.min(config.tetoDirects, pedeDirects),
    limitadoPeloInstagram:
      (pedeSeguidas !== null && pedeSeguidas > teto) ||
      (pedeDirects !== null && pedeDirects > config.tetoDirects),
  };
}

/**
 * Dias de prospecção seguidos batendo a meta de seguidas. Hoje só entra se já
 * bateu: o dia ainda não acabou, e não quebra a corrente.
 */
export function sequenciaBatendoMeta(
  hoje: string,
  passagens: readonly Passagem[],
  config: ConfigProspeccao,
  bloqueios: readonly string[],
  conta: ContaReversa | null,
  limiteDias = 90,
): number {
  const bateu = (d: string) =>
    contar(passagens, ORDEM.seguindo, d) >= Math.max(1, metaDoDia(d, config, bloqueios, conta).seguidas);
  let n = bateu(hoje) && ehDiaDeProspeccao(hoje, config) ? 1 : 0;
  for (let i = 1; i <= limiteDias; i++) {
    const d = somarDias(hoje, -i);
    if (config.inicioConta && d < config.inicioConta) break;
    if (!ehDiaDeProspeccao(d, config)) continue;
    if (!bateu(d)) break;
    n++;
  }
  return n;
}

/* ------------------------------------------------------------------ Mês */

export interface ResumoMes {
  passadas: number;
  qualificadas: number;
  directs: number;
  seguidas: number;
  diasPassados: number;
  diasNoMes: number;
  /** Passadas no fim do mês, no ritmo de hoje (null antes do primeiro dia útil). */
  projecao: number | null;
}

export function resumoDoMes(
  hoje: string,
  passagens: readonly Passagem[],
  config: ConfigProspeccao,
  ordemQualificada: number | null,
): ResumoMes {
  const inicio = inicioDoMes(hoje);
  const fim = fimDoMes(hoje);
  const passadas = contar(passagens, ORDEM.passada, inicio, hoje);
  const diasPassados = diasDeProspeccao(inicio, hoje, config);
  const diasNoMes = diasDeProspeccao(inicio, fim, config);
  return {
    passadas,
    qualificadas: ordemQualificada ? contar(passagens, ordemQualificada, inicio, hoje) : 0,
    directs: contar(passagens, ORDEM.direct, inicio, hoje),
    seguidas: contar(passagens, ORDEM.seguindo, inicio, hoje),
    diasPassados,
    diasNoMes,
    projecao: diasPassados > 0 ? Math.round((passadas / diasPassados) * diasNoMes) : null,
  };
}

export interface Semana {
  inicio: string;
  seguidas: number;
  directs: number;
  respostas: number;
  qualificadas: number;
}

/** As últimas `n` semanas (segunda a domingo), da mais antiga para a atual. */
export function semanas(
  hoje: string,
  passagens: readonly Passagem[],
  ordemQualificada: number | null,
  n = 8,
): Semana[] {
  const atual = inicioDaSemana(hoje);
  return Array.from({ length: n }, (_, i) => {
    const inicio = somarDias(atual, -7 * (n - 1 - i));
    const fim = somarDias(inicio, 6);
    return {
      inicio,
      seguidas: contar(passagens, ORDEM.seguindo, inicio, fim),
      directs: contar(passagens, ORDEM.direct, inicio, fim),
      respostas: contar(passagens, ORDEM.respondeu, inicio, fim),
      qualificadas: ordemQualificada ? contar(passagens, ordemQualificada, inicio, fim) : 0,
    };
  });
}

/* ------------------------------------------------------------ Combustível */

export interface Combustivel {
  naoTocadasA: number;
  naoTocadasB: number;
  /** Dias de prospecção até a fila A/B acabar no ritmo da meta (null sem meta). */
  diasDeFila: number | null;
  acabando: boolean;
}

export function combustivel(estoque: readonly EstoqueEtapa[], seguidasPorDia: number): Combustivel {
  const raspada = estoque.find((e) => e.ordem === ORDEM.raspada);
  const a = raspada?.grupoA ?? 0;
  const b = raspada?.grupoB ?? 0;
  const diasDeFila = seguidasPorDia > 0 ? Math.floor((a + b) / seguidasPorDia) : null;
  return {
    naoTocadasA: a,
    naoTocadasB: b,
    diasDeFila,
    acabando: diasDeFila !== null && diasDeFila < DIAS_DE_FILA_ALERTA,
  };
}

/* ------------------------------------------------------------- Ajustes */

/** "25, 25, 40" vira [25, 25, 40]. Vazio ou inválido devolve null. */
export function lerRampa(texto: string): number[] | null {
  const partes = texto
    .split(/[,;\s]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!partes.length || partes.length > 52) return null;
  const numeros = partes.map(Number);
  if (numeros.some((n) => !Number.isInteger(n) || n < 0 || n > 1000)) return null;
  return numeros;
}

export function lerPeriodoFunil(valor: string | string[] | undefined): PeriodoFunil {
  const n = Number(Array.isArray(valor) ? valor[0] : valor);
  return (PERIODOS_FUNIL as readonly number[]).includes(n) ? (n as PeriodoFunil) : 30;
}

export function formatarPct(v: number | null, casas = 0): string {
  if (v === null || !Number.isFinite(v)) return "–";
  return `${(v * 100).toFixed(casas).replace(".", ",")}%`;
}
