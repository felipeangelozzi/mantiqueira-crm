/**
 * Raspagem de clínicas no Google Maps (Outscraper): limpa cada lugar que volta,
 * descarta o que não é estética ou está fechado, e calcula o score parcial.
 *
 * Score v1 (BIBLIA da Mantiqueira): Capacidade de pagar 40, Demanda 30,
 * Bairro 20, Contato 10. A raspagem não sabe a capacidade (ela vem do CNPJ,
 * na base Datlo), então o grupo sai sobre 60 pontos e fica marcado como
 * provisório: A a partir de 42, B a partir de 28.
 *
 * Tudo é função pura, para ser testado sozinho e servir à tela e ao MCP.
 */
import { normalizar } from "./texto.ts";

export type GrupoRaspagem = "A" | "B" | "C";

/** O que o Outscraper devolve por lugar. Só os campos que usamos; todos opcionais. */
export interface LugarOutscraper {
  name?: string | null;
  place_id?: string | null;
  google_id?: string | null;
  full_address?: string | null;
  address?: string | null;
  borough?: string | null;
  city?: string | null;
  state?: string | null;
  state_code?: string | null;
  postal_code?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  phone?: string | null;
  site?: string | null;
  website?: string | null;
  category?: string | null;
  type?: string | null;
  subtypes?: string | null;
  rating?: number | string | null;
  reviews?: number | string | null;
  business_status?: string | null;
  location_link?: string | null;
  [campo: string]: unknown;
}

export interface ClinicaRaspada {
  google_place_id: string;
  nome: string;
  cidade: string | null;
  uf: string | null;
  bairro: string | null;
  endereco: string | null;
  cep: string | null;
  latitude: number | null;
  longitude: number | null;
  telefone: string | null;
  whatsapp: string | null;
  instagram: string | null;
  site: string | null;
  google_maps_url: string | null;
  categoria_google: string | null;
  segmento: string;
  nota_google: number | null;
  avaliacoes_google: number | null;
  score_demanda: number;
  score_bairro: number;
  score_contato: number;
  score_parcial: number;
  grupo: GrupoRaspagem;
}

export type MotivoDescarte = "sem_place_id" | "duplicada" | "fechada" | "fora_do_perfil";

export interface ResultadoDaLimpeza {
  clinicas: ClinicaRaspada[];
  descartes: Record<MotivoDescarte, number>;
}

const FORA_DO_PERFIL = ["barbearia", "barber", "manicure", "tatuagem", "tattoo", "piercing", "pet shop",
  "academia", "loja de cosmeticos", "farmacia", "salao de cabeleireiro", "cabeleireiro"];
const ESTETICA_FORTE = ["estetic", "harmoniza", "depila", "laser", "micropigment", "sobrancelha"];
const ESTETICA = [...ESTETICA_FORTE, "dermato", "spa", "massag", "corporal", "facial", "botox", "beleza",
  "cilios", "lash", "drenagem", "criolipolise", "biomedic"];
const SEGMENTOS: [string, string][] = [["harmoniza", "harmonizacao"], ["biomedic", "harmonizacao"],
  ["depila", "depilacao_laser"], ["micropigment", "micropigmentacao"], ["sobrancelha", "micropigmentacao"],
  ["dermato", "dermatologia"], ["corporal", "estetica_corporal"], ["estetic", "clinica_estetica"], [" spa", "spa"]];
const NAO_PERFIS = new Set(["p", "reel", "reels", "explore", "stories", "accounts", "tv", "direct", "share"]);

/** Bairro que não está em tabela nenhuma vale isto (de 20). */
export const PONTOS_BAIRRO_PADRAO = 8;

/** Termos que a tela sugere. Cada um vira uma consulta por cidade. */
export const TERMOS_SUGERIDOS = [
  "clínica de estética",
  "harmonização facial",
  "depilação a laser",
  "estética corporal",
  "micropigmentação",
  "biomedicina estética",
];

export const LIMITE_MAXIMO_POR_CONSULTA = 200;
export const CONSULTAS_MAXIMAS = 40;

function texto(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number" && Number.isNaN(v)) return "";
  return String(v).trim();
}

function numero(v: unknown): number | null {
  const t = texto(v).replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** "@perfil" a partir de qualquer valor que pareça Instagram (URL ou @). */
export function perfilDoInstagram(...valores: unknown[]): string | null {
  for (const bruto of valores) {
    const v = texto(bruto);
    if (!v) continue;
    const m = v.match(/instagram\.com\/([A-Za-z0-9_.]+)/i);
    if (m && !NAO_PERFIS.has(m[1].toLowerCase())) return `@${m[1].replace(/\.+$/, "").toLowerCase()}`;
    if (/^@[A-Za-z0-9_.]{2,30}$/.test(v)) return v.toLowerCase();
  }
  return null;
}

function digitos(tel: unknown): string {
  let d = texto(tel).replace(/\D/g, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) d = d.slice(2);
  return d;
}

/** Primeiro celular da lista, no formato 55DD9XXXXXXXX. */
export function whatsappDe(...telefones: unknown[]): string | null {
  for (const t of telefones) {
    const d = digitos(t);
    if (d.length === 11 && d[2] === "9") return `55${d}`;
  }
  return null;
}

/** Demanda (0 a 30): até 20 pelo volume de avaliações (200 ou mais dá 20) e até 10 pela nota. */
export function scoreDemanda(nota: number | null, avaliacoes: number | null): number {
  const qtd = Math.max(0, Math.floor(avaliacoes ?? 0));
  const n = nota ?? 0;
  const volume = Math.min(20, Math.round((20 * Math.log10(1 + qtd)) / Math.log10(201)));
  let qualidade = 0;
  if (qtd >= 5) {
    if (n >= 4.8) qualidade = 10;
    else if (n >= 4.5) qualidade = 8;
    else if (n >= 4.2) qualidade = 5;
    else if (n >= 4.0) qualidade = 3;
  }
  return volume + qualidade;
}

/** Contato (0 a 10): Instagram 5, WhatsApp (celular) 3, site próprio 2. */
export function scoreContato(instagram: string | null, whatsapp: string | null, siteProprio: string | null): number {
  return (instagram ? 5 : 0) + (whatsapp ? 3 : 0) + (siteProprio ? 2 : 0);
}

/** Grupo provisório sobre 60 pontos, enquanto a capacidade de pagar não entra. */
export function grupoParcial(parcial: number): GrupoRaspagem {
  if (parcial >= 42) return "A";
  if (parcial >= 28) return "B";
  return "C";
}

function ehSiteProprio(site: string): boolean {
  return !!site && !/instagram|facebook|wa\.me|whatsapp|linktr/i.test(site);
}

/** Uma consulta por termo e cidade, no formato que o Outscraper entende. */
export function montarConsultas(termos: string[], cidades: string[]): string[] {
  const t = [...new Set(termos.map((x) => x.trim()).filter(Boolean))];
  const c = [...new Set(cidades.map((x) => x.trim()).filter(Boolean))];
  const saida: string[] = [];
  for (const cidade of c) {
    const comPais = /brasil$/i.test(cidade) ? cidade : `${cidade}, Brasil`;
    for (const termo of t) saida.push(`${termo}, ${comPais}`);
  }
  return saida;
}

/** Limpa, deduplica e pontua o que o Outscraper devolveu (uma lista por consulta, ou plana). */
export function limparLugares(entrada: unknown): ResultadoDaLimpeza {
  const lugares: LugarOutscraper[] = [];
  const achatar = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(achatar);
    else if (v && typeof v === "object") lugares.push(v as LugarOutscraper);
  };
  achatar(entrada);

  const descartes: Record<MotivoDescarte, number> = { sem_place_id: 0, duplicada: 0, fechada: 0, fora_do_perfil: 0 };
  const vistos = new Set<string>();
  const clinicas: ClinicaRaspada[] = [];

  for (const r of lugares) {
    const placeId = texto(r.place_id) || texto(r.google_id);
    if (!placeId) { descartes.sem_place_id++; continue; }
    if (vistos.has(placeId)) { descartes.duplicada++; continue; }
    vistos.add(placeId);

    const status = texto(r.business_status).toUpperCase();
    if (status && status !== "OPERATIONAL") { descartes.fechada++; continue; }

    const categoria = texto(r.category) || texto(r.type);
    const tipos = " " + normalizar([categoria, texto(r.subtypes), texto(r.name)].join(" ")).replace(/,/g, " ");
    const forte = ESTETICA_FORTE.some((x) => tipos.includes(x));
    if (FORA_DO_PERFIL.some((x) => tipos.includes(x)) && !forte) { descartes.fora_do_perfil++; continue; }
    if (!ESTETICA.some((x) => tipos.includes(x))) { descartes.fora_do_perfil++; continue; }

    const segmento = SEGMENTOS.find(([chave]) => tipos.includes(chave))?.[1] ?? "outro";
    const site = texto(r.site) || texto(r.website);
    const camposInsta = Object.entries(r).filter(([k]) => k.toLowerCase().includes("instagram")).map(([, v]) => v);
    const instagram = perfilDoInstagram(...camposInsta, site);
    const siteProprio = ehSiteProprio(site) ? site : null;
    const telefone = texto(r.phone) || null;
    const whatsapp = whatsappDe(r.phone, r.phone_1, r.phone_2, r.phone_3);
    const nota = numero(r.rating);
    const avaliacoes = numero(r.reviews);

    const sDem = scoreDemanda(nota, avaliacoes);
    const sBai = PONTOS_BAIRRO_PADRAO;
    const sCon = scoreContato(instagram, whatsapp, siteProprio);
    const parcial = sDem + sBai + sCon;

    clinicas.push({
      google_place_id: placeId,
      nome: texto(r.name) || "Sem nome",
      cidade: texto(r.city) || null,
      uf: (texto(r.state_code) || ufDoEstado(texto(r.state))) || null,
      bairro: texto(r.borough) || null,
      endereco: texto(r.full_address) || texto(r.address) || null,
      cep: texto(r.postal_code) || null,
      latitude: numero(r.latitude),
      longitude: numero(r.longitude),
      telefone,
      whatsapp,
      instagram,
      site: siteProprio,
      google_maps_url: texto(r.location_link) || null,
      categoria_google: categoria || null,
      segmento,
      nota_google: nota === null ? null : Math.round(nota * 10) / 10,
      avaliacoes_google: avaliacoes === null ? null : Math.floor(avaliacoes),
      score_demanda: sDem,
      score_bairro: sBai,
      score_contato: sCon,
      score_parcial: parcial,
      grupo: grupoParcial(parcial),
    });
  }

  clinicas.sort((a, b) => b.score_parcial - a.score_parcial);
  return { clinicas, descartes };
}

const UFS: Record<string, string> = {
  "sao paulo": "SP", "minas gerais": "MG", "rio de janeiro": "RJ", "parana": "PR", "espirito santo": "ES",
  "goias": "GO", "santa catarina": "SC", "rio grande do sul": "RS", "bahia": "BA", "distrito federal": "DF",
  "mato grosso do sul": "MS", "mato grosso": "MT",
};

function ufDoEstado(estado: string): string {
  if (/^[A-Za-z]{2}$/.test(estado)) return estado.toUpperCase();
  return UFS[normalizar(estado)] ?? "";
}
