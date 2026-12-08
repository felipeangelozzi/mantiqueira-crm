import "server-only";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import { ehFormatoMidia, ehEtapaMidia } from "@/lib/rotulos";
import {
  POR_PAGINA_MIDIA,
  type CanalMidia,
  type FiltrosMidia,
  type MetaMidia,
  type PautaMidia,
  type PilarMidia,
  type RitmoSemana,
} from "@/lib/midias";
import { resolverCliente, type FonteDoCliente } from "./cliente";

/**
 * Leitura do calendário de mídias (08/12/2026). A tela, o Excel e o MCP leem
 * daqui. Quem decide o que cada pessoa vê é o RLS (`pode('midias', ...)`).
 */

export interface CadastrosMidia {
  canais: CanalMidia[];
  pilares: PilarMidia[];
  metas: MetaMidia[];
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function canal(c: any): CanalMidia {
  return {
    id: c.id,
    nome: c.nome,
    cor: c.cor,
    ordem: c.ordem ?? 0,
    ativo: c.ativo,
    checklist: c.checklist ?? [],
    rotacaoPilares: c.rotacao_pilares ?? [],
  };
}

function pilar(p: any): PilarMidia {
  return {
    id: p.id,
    nome: p.nome,
    pergunta: p.pergunta,
    cor: p.cor,
    peso: p.peso,
    ordem: p.ordem ?? 0,
    ativo: p.ativo,
  };
}

function meta(m: any): MetaMidia {
  return {
    id: m.id,
    canalId: m.canal_id,
    formato: m.formato,
    porSemana: m.por_semana,
    diasSemana: m.dias_semana ?? [],
    hora: String(m.hora ?? "11:30").slice(0, 5),
    segueRotacao: m.segue_rotacao,
    ativo: m.ativo,
  };
}

export function pautaDaLinha(r: any): PautaMidia {
  return {
    id: r.id,
    titulo: r.titulo,
    canalId: r.canal_id,
    canalNome: r.canal_nome,
    canalCor: r.canal_cor,
    pilarId: r.pilar_id,
    pilarNome: r.pilar_nome,
    pilarCor: r.pilar_cor,
    formato: ehFormatoMidia(r.formato) ? r.formato : "post",
    etapa: ehEtapaMidia(r.etapa) ? r.etapa : "ideia",
    publicarEm: r.publicar_em,
    dia: r.dia,
    semana: r.semana,
    responsavelId: r.responsavel_id,
    responsavelNome: r.responsavel_nome,
    roteiro: r.roteiro,
    legenda: r.legenda,
    linkArquivos: r.link_arquivos,
    linkPublicado: r.link_publicado,
    checklistFeito: r.checklist_feito ?? [],
    checklistTotal: r.checklist_total ?? 0,
    checklistOk: r.checklist_ok ?? 0,
    alcance: r.alcance,
    salvamentos: r.salvamentos,
    compartilhamentos: r.compartilhamentos,
    comentarios: r.comentarios,
    curtidas: r.curtidas,
    conversas: r.conversas,
    seguidores: r.seguidores,
    metricasEm: r.metricas_em,
    publicadoEm: r.publicado_em,
    ativo: r.ativo,
    criadoVia: r.criado_via === "claude" ? "claude" : "app",
    atualizadoVia: r.atualizado_via === "claude" ? "claude" : "app",
    atrasada: r.atrasada === true,
    foraDoRodizio: r.fora_do_rodizio === true,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Canais, pilares e ritmo, ativos e inativos, na ordem do cadastro. */
export async function cadastrosMidia(fonte?: FonteDoCliente): Promise<CadastrosMidia> {
  const vazio: CadastrosMidia = { canais: [], pilares: [], metas: [] };
  if (!supabaseConfigurado()) return vazio;
  try {
    const supabase = await resolverCliente(fonte);
    const [c, p, m] = await Promise.all([
      supabase.from("midia_canais").select("*").order("ordem").order("nome"),
      supabase.from("midia_pilares").select("*").order("ordem").order("nome"),
      supabase.from("midia_metas").select("*").order("formato"),
    ]);
    if (c.error || p.error || m.error) {
      registrarFalha("cadastrosMidia", c.error ?? p.error ?? m.error);
      return vazio;
    }
    return {
      canais: (c.data ?? []).map(canal),
      pilares: (p.data ?? []).map(pilar),
      metas: (m.data ?? []).map(meta),
    };
  } catch (erro) {
    registrarFalha("cadastrosMidia", erro);
    return vazio;
  }
}

export type ResultadoPautas =
  | { situacao: "ok"; dados: PautaMidia[]; total: number }
  | { situacao: "erro" };

export interface ConsultaPautas {
  /** Dias em São Paulo, inclusivos. Sem período, todas. */
  inicio?: string;
  fim?: string;
  canal?: string;
  pilar?: string;
  formato?: string;
  etapa?: string;
  responsavel?: string;
  busca?: string;
  inativas?: boolean;
  /** Só as que têm data. O calendário não mostra pauta sem dia. */
  comData?: boolean;
  ordem?: FiltrosMidia["ordem"];
  decrescente?: boolean;
  /** Paginação. Sem ela, até `limite`. */
  pagina?: number;
  porPagina?: number;
  limite?: number;
}

const ORDEM_COLUNA: Record<FiltrosMidia["ordem"], string> = {
  data: "publicar_em",
  titulo: "titulo",
  etapa: "etapa",
  pilar: "pilar_nome",
};

export async function listarPautas(
  c: ConsultaPautas,
  fonte?: FonteDoCliente,
): Promise<ResultadoPautas> {
  if (!supabaseConfigurado()) return { situacao: "ok", dados: [], total: 0 };
  try {
    const supabase = await resolverCliente(fonte);
    let q = supabase.from("vw_midia_pautas").select("*", { count: "exact" });
    if (!c.inativas) q = q.eq("ativo", true);
    if (c.inicio) q = q.gte("dia", c.inicio);
    if (c.fim) q = q.lte("dia", c.fim);
    if (c.comData) q = q.not("publicar_em", "is", null);
    if (c.canal) q = q.eq("canal_id", c.canal);
    if (c.pilar) q = q.eq("pilar_id", c.pilar);
    if (c.formato) q = q.eq("formato", c.formato);
    if (c.etapa) q = q.eq("etapa", c.etapa);
    if (c.responsavel) q = q.eq("responsavel_id", c.responsavel);
    if (c.busca) q = q.ilike("titulo", `%${c.busca.replace(/[%_]/g, "")}%`);

    const coluna = ORDEM_COLUNA[c.ordem ?? "data"];
    q = q.order(coluna, { ascending: !c.decrescente, nullsFirst: false }).order("criado_em");

    if (c.pagina) {
      const por = c.porPagina ?? POR_PAGINA_MIDIA;
      const de = (c.pagina - 1) * por;
      q = q.range(de, de + por - 1);
    } else {
      q = q.limit(c.limite ?? 1000);
    }

    const { data, error, count } = await q;
    if (error) {
      registrarFalha("vw_midia_pautas.select", error);
      return { situacao: "erro" };
    }
    return { situacao: "ok", dados: (data ?? []).map(pautaDaLinha), total: count ?? data?.length ?? 0 };
  } catch (erro) {
    registrarFalha("listarPautas", erro);
    return { situacao: "erro" };
  }
}

export async function buscarPauta(id: string, fonte?: FonteDoCliente): Promise<PautaMidia | null> {
  if (!supabaseConfigurado()) return null;
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase.from("vw_midia_pautas").select("*").eq("id", id).maybeSingle();
    if (error) {
      registrarFalha("vw_midia_pautas.select (uma)", error);
      return null;
    }
    return data ? pautaDaLinha(data) : null;
  } catch (erro) {
    registrarFalha("buscarPauta", erro);
    return null;
  }
}

export async function ritmoMidia(
  inicio: string,
  fim: string,
  fonte?: FonteDoCliente,
): Promise<RitmoSemana[]> {
  if (!supabaseConfigurado()) return [];
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase.rpc("midia_ritmo", { p_inicio: inicio, p_fim: fim });
    if (error) {
      registrarFalha("midia_ritmo", error);
      return [];
    }
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
    return (data ?? []).map((r: any) => ({
      canalId: r.canal_id,
      canalNome: r.canal_nome,
      formato: r.formato,
      semana: r.semana,
      meta: r.meta,
      previstas: r.previstas,
      publicadas: r.publicadas,
      falta: r.falta,
    }));
  } catch (erro) {
    registrarFalha("ritmoMidia", erro);
    return [];
  }
}

/** O pilar da vez no rodízio do canal, para sugerir na pauta nova. */
export async function proximoPilar(
  canalId: string,
  antes: string | null,
  fonte?: FonteDoCliente,
): Promise<string | null> {
  if (!supabaseConfigurado() || !canalId) return null;
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase.rpc("midia_proximo_pilar", {
      p_canal: canalId,
      p_antes: antes,
    });
    if (error) {
      registrarFalha("midia_proximo_pilar", error);
      return null;
    }
    return (data as string | null) ?? null;
  } catch (erro) {
    registrarFalha("proximoPilar", erro);
    return null;
  }
}
