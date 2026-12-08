import { normalizar } from "./texto.ts";
import type { CidadeDaCarteira } from "./carteiraCidades.ts";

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
