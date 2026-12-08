/**
 * Região de atuação da Mantiqueira: o que o mapa mostra e o resumo por cidade.
 *
 * Tudo é função pura, para ser testado sozinho. Quem busca os pontos é
 * `consultas/regiao.ts`; aqui só se agrupa e se filtra o que veio.
 */

export type Grupo = "A" | "B" | "C";

export interface PontoDaRegiao {
  empresaId: string;
  nome: string;
  cidade: string | null;
  uf: string | null;
  grupo: Grupo | null;
  score: number | null;
  instagram: string | null;
  latitude: number;
  longitude: number;
  /** Etapa do negócio aberto mais recente, ou null quando não está no funil. */
  etapa: string | null;
}

export interface CidadeDaRegiao {
  chave: string;
  cidade: string;
  uf: string;
  total: number;
  a: number;
  b: number;
  c: number;
  noFunil: number;
  latitude: number;
  longitude: number;
}

export interface FiltroDaRegiao {
  grupos: Grupo[];
  /** "todas", "fora" (sem negócio aberto) ou o nome de uma etapa. */
  etapa: string;
}

export const FILTRO_PADRAO: FiltroDaRegiao = { grupos: ["A", "B", "C"], etapa: "todas" };

/** Cor de cada grupo no mapa. Âmbar para o A, que é onde o olho deve ir primeiro. */
export const COR_DO_GRUPO: Record<Grupo | "sem", string> = {
  A: "#F4A259",
  B: "#7B7AC7",
  C: "#8A8FA3",
  sem: "#B8BCC8",
};

export function ehGrupo(valor: unknown): valor is Grupo {
  return valor === "A" || valor === "B" || valor === "C";
}

export function filtrarPontos(pontos: PontoDaRegiao[], f: FiltroDaRegiao): PontoDaRegiao[] {
  return pontos.filter((p) => {
    if (p.grupo && !f.grupos.includes(p.grupo)) return false;
    if (!p.grupo && f.grupos.length < 3) return false;
    if (f.etapa === "todas") return true;
    if (f.etapa === "fora") return p.etapa === null;
    return p.etapa === f.etapa;
  });
}

/** Resumo por cidade, da que tem mais clínicas A para a que tem menos. */
export function resumirPorCidade(pontos: PontoDaRegiao[]): CidadeDaRegiao[] {
  const mapa = new Map<string, CidadeDaRegiao & { somaLat: number; somaLng: number }>();
  for (const p of pontos) {
    const cidade = (p.cidade ?? "Sem cidade").trim() || "Sem cidade";
    const uf = (p.uf ?? "").trim().toUpperCase();
    const chave = `${cidade.toLocaleLowerCase("pt-BR")}|${uf}`;
    let c = mapa.get(chave);
    if (!c) {
      c = { chave, cidade, uf, total: 0, a: 0, b: 0, c: 0, noFunil: 0, latitude: 0, longitude: 0, somaLat: 0, somaLng: 0 };
      mapa.set(chave, c);
    }
    c.total += 1;
    if (p.grupo === "A") c.a += 1;
    else if (p.grupo === "B") c.b += 1;
    else if (p.grupo === "C") c.c += 1;
    if (p.etapa !== null) c.noFunil += 1;
    c.somaLat += p.latitude;
    c.somaLng += p.longitude;
  }
  return [...mapa.values()]
    .map(({ somaLat, somaLng, ...c }) => ({
      ...c,
      latitude: somaLat / c.total,
      longitude: somaLng / c.total,
    }))
    .sort((x, y) => y.a - x.a || y.total - x.total || x.cidade.localeCompare(y.cidade, "pt-BR"));
}

/** Coordenada que vale: número finito, dentro do Brasil. Ponto fora disso é erro de cadastro. */
export function coordenadaValida(lat: unknown, lng: unknown): boolean {
  const la = Number(lat);
  const lo = Number(lng);
  return (
    lat !== null && lng !== null && Number.isFinite(la) && Number.isFinite(lo) &&
    la > -34 && la < 6 && lo > -74 && lo < -34
  );
}

/** Endereço do perfil a partir de "@perfil", "perfil" ou de uma URL já pronta. */
export function linkDoInstagram(instagram: string | null | undefined): string | null {
  const bruto = (instagram ?? "").trim();
  if (!bruto) return null;
  if (/^https?:\/\//i.test(bruto)) return bruto;
  const perfil = bruto.replace(/^@/, "").replace(/\/+$/, "");
  if (!/^[A-Za-z0-9._]{1,30}$/.test(perfil)) return null;
  return `https://www.instagram.com/${perfil}/`;
}
