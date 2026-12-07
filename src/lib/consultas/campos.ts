import "server-only";
import { resolverCliente, type FonteDoCliente } from "./cliente";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import { valorGravado, type ValorDigitado } from "@/lib/campos";
import type { Tabela, Visao } from "@/lib/supabase/tipos";

export type CampoDeEtapa = Tabela<"etapa_campos">;
export type ValorDeNegocio = Tabela<"negocio_valores">;
export type AnexoDeNegocio = Tabela<"negocio_anexos">;
export type ValorExibido = Visao<"vw_negocio_valores">;

/** Bucket privado dos anexos. Download só por URL assinada. */
export const BUCKET_ANEXOS = "negocio-anexos";

/** Campos de uma etapa, ativos e inativos, na ordem do construtor. */
export async function camposDaEtapa(etapaId: string, fonte?: FonteDoCliente): Promise<CampoDeEtapa[]> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("etapa_campos")
      .select("*")
      .eq("etapa_id", etapaId)
      .order("ordem", { ascending: true })
      .order("criado_em", { ascending: true });

    if (error) {
      registrarFalha("etapa_campos.select (etapa)", error);
      return [];
    }
    return data ?? [];
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("camposDaEtapa", erro);
    return [];
  }
}

/** Todos os campos de um conjunto de etapas, de uma vez só. */
export async function camposDasEtapas(
  etapaIds: readonly string[],
  fonte?: FonteDoCliente,
): Promise<CampoDeEtapa[]> {
  const ids = [...new Set(etapaIds.filter(Boolean))];
  if (!ids.length) return [];

  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("etapa_campos")
      .select("*")
      .in("etapa_id", ids)
      .order("ordem", { ascending: true })
      .order("criado_em", { ascending: true });

    if (error) {
      registrarFalha("etapa_campos.select (etapas)", error);
      return [];
    }
    return data ?? [];
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("camposDasEtapas", erro);
    return [];
  }
}

/** Todos os campos ativos de um funil, para o Excel e o filtro da lista. */
export async function camposDoFunil(funilId: string, fonte?: FonteDoCliente): Promise<ValorDoFunil[]> {
  if (!funilId) return [];

  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("etapa_campos")
      .select("*, funil_etapas!inner(id, nome, ordem, funil_id)")
      .eq("ativo", true)
      .eq("funil_etapas.funil_id", funilId)
      .order("ordem", { ascending: true });

    if (error) {
      registrarFalha("etapa_campos.select (funil)", error);
      return [];
    }

    const linhas = (data ?? []) as (CampoDeEtapa & {
      funil_etapas: { nome: string; ordem: number } | null;
    })[];

    return linhas
      .map(({ funil_etapas, ...campo }) => ({
        ...campo,
        etapa_nome: funil_etapas?.nome ?? "Etapa",
        etapa_ordem: funil_etapas?.ordem ?? 0,
      }))
      .sort((a, b) =>
        a.etapa_ordem !== b.etapa_ordem
          ? a.etapa_ordem - b.etapa_ordem
          : a.ordem - b.ordem,
      );
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("camposDoFunil", erro);
    return [];
  }
}

export interface ValorDoFunil extends CampoDeEtapa {
  etapa_nome: string;
  etapa_ordem: number;
}

export interface ValoresDoNegocio {
  /** Uma linha por campo já gravado. */
  linhas: ValorDeNegocio[];
  anexos: AnexoDeNegocio[];
  /** Pronto para o formulário, por id de campo. */
  porCampo: Record<string, ValorDigitado>;
}

/**
 * Os valores de um negócio, no formato que o formulário usa. Os anexos vêm
 * juntos, porque eles também contam como "preenchido" para a trava de etapa.
 */
export async function valoresDoNegocio(
  negocioId: string,
  campos: readonly { id: string; tipo: string }[],
  fonte?: FonteDoCliente,
): Promise<ValoresDoNegocio> {
  const vazio: ValoresDoNegocio = { linhas: [], anexos: [], porCampo: {} };
  if (!negocioId) return vazio;

  try {
    const supabase = await resolverCliente(fonte);

    const [valores, anexos] = await Promise.all([
      supabase.from("negocio_valores").select("*").eq("negocio_id", negocioId),
      supabase
        .from("negocio_anexos")
        .select("*")
        .eq("negocio_id", negocioId)
        .order("enviado_em", { ascending: true }),
    ]);

    if (valores.error) registrarFalha("negocio_valores.select", valores.error);
    if (anexos.error) registrarFalha("negocio_anexos.select", anexos.error);

    const porId = new Map((valores.data ?? []).map((v) => [v.campo_id, v]));
    const quantosAnexos = new Map<string, number>();
    for (const a of anexos.data ?? []) {
      quantosAnexos.set(a.campo_id, (quantosAnexos.get(a.campo_id) ?? 0) + 1);
    }

    const porCampo: Record<string, ValorDigitado> = {};
    for (const campo of campos) {
      porCampo[campo.id] = valorGravado(
        campo.tipo,
        porId.get(campo.id) ?? null,
        quantosAnexos.get(campo.id) ?? 0,
      );
    }

    return {
      linhas: valores.data ?? [],
      anexos: anexos.data ?? [],
      porCampo,
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("valoresDoNegocio", erro);
    return vazio;
  }
}

/**
 * Os valores já formatados, como `vw_negocio_valores` devolve. É o que o
 * Excel leva e o que o bloco "Campos antigos" mostra, em leitura.
 */
export async function valoresExibidos(negocioId: string, fonte?: FonteDoCliente): Promise<ValorExibido[]> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("vw_negocio_valores")
      .select("*")
      .eq("negocio_id", negocioId)
      .order("etapa_ordem", { ascending: true })
      .order("campo_ordem", { ascending: true });

    if (error) {
      registrarFalha("vw_negocio_valores.select", error);
      return [];
    }
    return data ?? [];
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("valoresExibidos", erro);
    return [];
  }
}

/**
 * Os valores exibidos de vários negócios, para o Excel. Vem em blocos, para
 * a URL do PostgREST não estourar com centenas de ids.
 */
export async function valoresExibidosDeVarios(
  negocioIds: readonly string[],
  fonte?: FonteDoCliente,
): Promise<Map<string, Map<string, string>>> {
  const mapa = new Map<string, Map<string, string>>();
  const ids = [...new Set(negocioIds.filter(Boolean))];
  if (!ids.length) return mapa;

  try {
    const supabase = await resolverCliente(fonte);
    const BLOCO = 200;

    for (let i = 0; i < ids.length; i += BLOCO) {
      const { data, error } = await supabase
        .from("vw_negocio_valores")
        .select("negocio_id, campo_id, valor_exibicao")
        .in("negocio_id", ids.slice(i, i + BLOCO));

      if (error) {
        registrarFalha("vw_negocio_valores.select (exportar)", error);
        return mapa;
      }

      for (const linha of data ?? []) {
        if (!linha.negocio_id || !linha.campo_id) continue;
        const doNegocio = mapa.get(linha.negocio_id) ?? new Map<string, string>();
        doNegocio.set(linha.campo_id, linha.valor_exibicao ?? "");
        mapa.set(linha.negocio_id, doNegocio);
      }
    }

    return mapa;
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("valoresExibidosDeVarios", erro);
    return mapa;
  }
}

/**
 * Os ids dos negócios que têm um valor de campo. É como o filtro por campo
 * da lista funciona: o PostgREST não junta `negocio_valores` com a view, e
 * são poucos negócios, então a lista de ids cabe no filtro.
 */
export async function negociosComValor(
  campoId: string,
  tipo: string,
  valor: string,
  fonte?: FonteDoCliente,
): Promise<string[] | null> {
  if (!campoId || !valor) return null;

  try {
    const supabase = await resolverCliente(fonte);
    let consulta = supabase
      .from("negocio_valores")
      .select("negocio_id")
      .eq("campo_id", campoId);

    if (tipo === "sim_nao") {
      consulta = consulta.eq("valor_bool", valor === "sim");
    } else {
      consulta = consulta.eq("valor_texto", valor);
    }

    const { data, error } = await consulta.limit(5000);

    if (error) {
      registrarFalha("negocio_valores.select (filtro)", error);
      return null;
    }
    return (data ?? []).map((v) => v.negocio_id);
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("negociosComValor", erro);
    return null;
  }
}

/**
 * URL assinada de curta duração para baixar um anexo. O bucket é privado:
 * sem a assinatura ninguém chega no arquivo.
 */
export async function urlDoAnexo(caminho: string, fonte?: FonteDoCliente): Promise<string | null> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase.storage
      .from(BUCKET_ANEXOS)
      .createSignedUrl(caminho, 60);

    if (error) {
      registrarFalha("storage.createSignedUrl", error);
      return null;
    }
    return data?.signedUrl ?? null;
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("urlDoAnexo", erro);
    return null;
  }
}
