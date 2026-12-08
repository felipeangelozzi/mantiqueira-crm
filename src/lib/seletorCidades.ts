import { normalizar } from "./texto.ts";
import { CIDADES_DA_CARTEIRA, type CidadeDaCarteira } from "./carteiraCidades.ts";

/** Como a cidade vai para a consulta do Outscraper: "Pouso Alegre, MG". */
export function rotuloDaCidade(c: Pick<CidadeDaCarteira, "nome" | "uf">): string {
  return `${c.nome}, ${c.uf}`;
}

export interface GrupoDeCidades {
  microrregiao: string;
  uf: CidadeDaCarteira["uf"];
  populacao: number;
  cidades: CidadeDaCarteira[];
}

/**
 * Agrupa por microrregião, com as maiores primeiro (grupos e cidades).
 * A busca olha nome da cidade, microrregião e mesorregião, sem acento.
 */
export function agruparCidades(cidades: readonly CidadeDaCarteira[], busca = ""): GrupoDeCidades[] {
  const termo = normalizar(busca.trim());
  const filtradas = termo
    ? cidades.filter((c) => normalizar(`${c.nome} ${c.uf} ${c.microrregiao} ${c.mesorregiao}`).includes(termo))
    : cidades;
  const mapa = new Map<string, GrupoDeCidades>();
  for (const c of filtradas) {
    const chave = `${c.uf}|${c.microrregiao}`;
    const g = mapa.get(chave) ?? { microrregiao: c.microrregiao, uf: c.uf, populacao: 0, cidades: [] };
    g.populacao += c.populacao;
    g.cidades.push(c);
    mapa.set(chave, g);
  }
  const grupos = [...mapa.values()];
  for (const g of grupos) g.cidades.sort((a, b) => b.populacao - a.populacao);
  return grupos.sort((a, b) => b.populacao - a.populacao);
}

/**
 * Quais cidades já apareceram em raspagens anteriores.
 * As consultas ficam gravadas como "termo, Cidade, UF, Brasil".
 */
export function cidadesJaRaspadas(consultas: readonly string[]): Set<string> {
  const saida = new Set<string>();
  for (const consulta of consultas) {
    const partes = consulta.split(",").map((p) => p.trim());
    if (partes.length >= 4 && /^brasil$/i.test(partes[partes.length - 1])) {
      saida.add(`${partes[partes.length - 3]}, ${partes[partes.length - 2]}`);
    }
  }
  return saida;
}

/** Formata população curta: 697 mil, 23 mil, 8,4 mil. */
export function populacaoCurta(n: number): string {
  if (n >= 10_000) return `${Math.round(n / 1000).toLocaleString("pt-BR")} mil`;
  return `${(n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
}

/* ------------------------------------------------ Filtro regional (Negócios) */


function chaveDoLocal(local: string): string {
  return normalizar(local).replace(/\s+/g, " ");
}

const MICRO_POR_LOCAL = new Map(CIDADES_DA_CARTEIRA.map((c) => [chaveDoLocal(rotuloDaCidade(c)), c.microrregiao]));

/** Microrregiões da carteira, das mais populosas para as menores. */
export const MICRORREGIOES_DA_CARTEIRA: readonly { nome: string; uf: string }[] = agruparCidades(CIDADES_DA_CARTEIRA).map(
  (g) => ({ nome: g.microrregiao, uf: g.uf }),
);

/** "Limeira, SP" → "Limeira". Cidade fora da carteira devolve null. */
export function microrregiaoDoLocal(local: string): string | null {
  return MICRO_POR_LOCAL.get(chaveDoLocal(local)) ?? null;
}

/** Todas as cidades ("Cidade, UF") das microrregiões pedidas. */
export function locaisDasRegioes(regioes: readonly string[]): string[] {
  const pedidas = new Set(regioes);
  return CIDADES_DA_CARTEIRA.filter((c) => pedidas.has(c.microrregiao)).map(rotuloDaCidade);
}

/**
 * As cidades que o filtro de Negócios procura: as escolhidas uma a uma mais as
 * das microrregiões. Lista vazia quer dizer "sem filtro regional".
 */
export function locaisDoFiltro(regioes: readonly string[], cidades: readonly string[]): string[] {
  return [...new Set([...cidades, ...locaisDasRegioes(regioes)])];
}

/**
 * A cidade da carteira que bate com o que foi digitado, sem olhar acento nem
 * maiúscula. Sem UF, vale o nome sozinho (os nomes da carteira não repetem).
 */
export function cidadeDaCarteira(cidade: string | null | undefined, uf?: string | null): CidadeDaCarteira | null {
  const nome = normalizar(cidade ?? "").replace(/\s+/g, " ");
  if (!nome) return null;
  const estado = (uf ?? "").trim().toUpperCase();
  return (
    CIDADES_DA_CARTEIRA.find(
      (c) => normalizar(c.nome) === nome && (!estado || c.uf === estado),
    ) ?? null
  );
}
