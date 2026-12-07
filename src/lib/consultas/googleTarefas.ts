import "server-only";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import { resolverCliente, type FonteDoCliente } from "./cliente";
import { getTiposTarefa } from "./tiposTarefa";
import {
  diaSeguinte,
  inicioDoDia,
  type StatusGoogleTarefas,
} from "@/lib/googleTarefas";

/**
 * Leituras do Google Tarefas (ADM-76). Tela e MCP chamam as mesmas funções,
 * com o RLS de quem pergunta: cada pessoa vê só a própria conexão.
 */

/** A conexão do usuário logado. Nulo quando ele nem tem conta Google. */
export async function statusGoogleTarefas(
  fonte?: FonteDoCliente,
): Promise<StatusGoogleTarefas | null> {
  if (!supabaseConfigurado()) return null;
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("vw_google_tarefas_status")
      .select("*")
      .limit(1)
      .maybeSingle();
    if (error) {
      registrarFalha("vw_google_tarefas_status", error);
      return null;
    }
    if (!data) return null;
    return {
      email: data.email,
      conectado: !!data.conectado,
      temPermissao: !!data.tem_permissao,
      listaCriada: !!data.lista_criada,
      ultimaSincronizacao: data.ultima_sincronizacao,
      erro: data.erro,
      sincronizadas: Number(data.sincronizadas ?? 0),
      comErro: Number(data.com_erro ?? 0),
      pendentes: Number(data.pendentes ?? 0),
      abertas: Number(data.abertas ?? 0),
      abertasVencidas: Number(data.abertas_vencidas ?? 0),
    };
  } catch (erro) {
    registrarFalha("statusGoogleTarefas", erro);
    return null;
  }
}

export interface SincronizacaoDaTarefa {
  sincronizada: boolean;
  erro: string | null;
}

/** O estado no Google de cada tarefa da lista, numa consulta só. */
export async function sincronizacaoDasTarefas(
  ids: readonly (string | null)[],
  fonte?: FonteDoCliente,
): Promise<Record<string, SincronizacaoDaTarefa>> {
  const validos = ids.filter((id): id is string => !!id);
  if (!validos.length || !supabaseConfigurado()) return {};
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("vw_atividade_google")
      .select("atividade_id, sincronizada, erro")
      .in("atividade_id", validos);
    if (error) {
      registrarFalha("vw_atividade_google", error);
      return {};
    }
    return Object.fromEntries(
      (data ?? [])
        .filter((l) => l.atividade_id)
        .map((l) => [l.atividade_id as string, { sincronizada: !!l.sincronizada, erro: l.erro }]),
    );
  } catch (erro) {
    registrarFalha("sincronizacaoDasTarefas", erro);
    return {};
  }
}

export interface PontualidadeDoMes {
  mes: string;
  venceram: number;
  noPrazo: number;
  atrasadas: number;
  pct: number | null;
}

/** O atraso do mês ("2026-11") de uma pessoa. Nulo quando nada venceu ainda. */
export async function pontualidadeDoMes(
  responsavelId: string,
  mes: string,
  fonte?: FonteDoCliente,
): Promise<PontualidadeDoMes | null> {
  if (!supabaseConfigurado()) return null;
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("vw_pontualidade_tarefas")
      .select("mes, venceram, no_prazo, atrasadas, pct_atraso")
      .eq("responsavel_id", responsavelId)
      .eq("mes", `${mes}-01`)
      .maybeSingle();
    if (error) {
      registrarFalha("vw_pontualidade_tarefas", error);
      return null;
    }
    if (!data) return null;
    return {
      mes,
      venceram: Number(data.venceram ?? 0),
      noPrazo: Number(data.no_prazo ?? 0),
      atrasadas: Number(data.atrasadas ?? 0),
      pct: data.pct_atraso === null ? null : Number(data.pct_atraso),
    };
  } catch (erro) {
    registrarFalha("pontualidadeDoMes", erro);
    return null;
  }
}

export interface TarefaConcluida {
  id: string;
  titulo: string | null;
  tipo: string;
  concluidaEm: string | null;
  via: string | null;
  negocio: string | null;
  empresa: string | null;
}

/** Tarefas concluídas entre dois dias de São Paulo, inclusive. */
export async function tarefasConcluidas(
  filtro: { desde: string; ate: string; via?: string; limite: number },
  fonte?: FonteDoCliente,
): Promise<{ situacao: "erro" } | { situacao: "ok"; dados: TarefaConcluida[] }> {
  try {
    const supabase = await resolverCliente(fonte);
    const chaves = (await getTiposTarefa(supabase)).map((t) => t.chave);
    if (!chaves.length) return { situacao: "ok", dados: [] };

    let consulta = supabase
      .from("atividades")
      .select("id, titulo, tipo, concluida_em, concluida_via, negocios(titulo), empresas(nome)")
      .eq("concluida", true)
      .in("tipo", chaves)
      .gte("concluida_em", inicioDoDia(filtro.desde))
      .lt("concluida_em", inicioDoDia(diaSeguinte(filtro.ate)))
      .order("concluida_em", { ascending: false })
      .limit(filtro.limite);
    if (filtro.via) consulta = consulta.eq("concluida_via", filtro.via);

    const { data, error } = await consulta;
    if (error) {
      registrarFalha("tarefasConcluidas", error);
      return { situacao: "erro" };
    }
    return {
      situacao: "ok",
      dados: (data ?? []).map((l) => ({
        id: l.id,
        titulo: l.titulo,
        tipo: l.tipo,
        concluidaEm: l.concluida_em,
        via: l.concluida_via,
        negocio: (l.negocios as { titulo?: string } | null)?.titulo ?? null,
        empresa: (l.empresas as { nome?: string } | null)?.nome ?? null,
      })),
    };
  } catch (erro) {
    registrarFalha("tarefasConcluidas", erro);
    return { situacao: "erro" };
  }
}
