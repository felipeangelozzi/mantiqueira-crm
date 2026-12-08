import "server-only";
import { resolverCliente, type FonteDoCliente } from "./cliente";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import { coordenadaValida, ehGrupo, type PontoDaRegiao } from "@/lib/regiao";

export type Resultado<T> = { situacao: "erro" } | { situacao: "ok"; dados: T };

/** Acima disso o mapa fica lento no celular; a consulta corta e a tela avisa. */
export const LIMITE_DE_PONTOS = 5000;

export interface PontosDaRegiao {
  pontos: PontoDaRegiao[];
  semCoordenada: number;
  cortado: boolean;
}

/**
 * As empresas com coordenada e a etapa do negócio aberto de cada uma. O RLS
 * decide o que a pessoa enxerga, como em qualquer outra consulta.
 */
export async function listarPontosDaRegiao(
  fonte?: FonteDoCliente,
): Promise<Resultado<PontosDaRegiao>> {
  try {
    const supabase = await resolverCliente(fonte);
    const [empresas, semCoord, negocios] = await Promise.all([
      supabase
        .from("empresas")
        .select("id, nome, cidade, uf, grupo, score_total, instagram, latitude, longitude")
        .not("latitude", "is", null)
        .not("longitude", "is", null)
        .order("score_total", { ascending: false, nullsFirst: false })
        .limit(LIMITE_DE_PONTOS + 1),
      supabase
        .from("empresas")
        .select("id", { count: "exact", head: true })
        .or("latitude.is.null,longitude.is.null"),
      supabase
        .from("negocios")
        .select("empresa_id, criado_em, funil_etapas!inner(nome, natureza)")
        .is("fechado_em", null)
        .not("empresa_id", "is", null)
        .order("criado_em", { ascending: false }),
    ]);
    if (empresas.error) throw empresas.error;
    if (negocios.error) throw negocios.error;

    const etapaDaEmpresa = new Map<string, string>();
    for (const n of negocios.data ?? []) {
      const etapa = Array.isArray(n.funil_etapas) ? n.funil_etapas[0] : n.funil_etapas;
      if (n.empresa_id && etapa && !etapaDaEmpresa.has(n.empresa_id)) {
        etapaDaEmpresa.set(n.empresa_id, etapa.nome);
      }
    }

    const linhas = empresas.data ?? [];
    const pontos: PontoDaRegiao[] = [];
    for (const e of linhas.slice(0, LIMITE_DE_PONTOS)) {
      if (!coordenadaValida(e.latitude, e.longitude)) continue;
      pontos.push({
        empresaId: e.id,
        nome: e.nome,
        cidade: e.cidade,
        uf: e.uf,
        grupo: ehGrupo(e.grupo) ? e.grupo : null,
        score: e.score_total,
        instagram: e.instagram,
        latitude: Number(e.latitude),
        longitude: Number(e.longitude),
        etapa: etapaDaEmpresa.get(e.id) ?? null,
      });
    }
    return {
      situacao: "ok",
      dados: {
        pontos,
        semCoordenada: semCoord.count ?? 0,
        cortado: linhas.length > LIMITE_DE_PONTOS,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("listarPontosDaRegiao", erro);
    return { situacao: "erro" };
  }
}
