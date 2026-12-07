import "server-only";
import { resolverCliente, type FonteDoCliente } from "./cliente";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import {
  POR_PAGINA,
  escaparFiltro,
  type FiltrosTarefas,
} from "@/lib/filtros";
import { momentoSP } from "@/lib/motor";
import { apenasVencidasEHoje } from "@/lib/tarefas";
import type { Tabela, Visao } from "@/lib/supabase/tipos";

export type TarefaAberta = Visao<"vw_tarefas_abertas">;
export type Atividade = Tabela<"atividades">;

export type Resultado<T> = { situacao: "erro" } | { situacao: "ok"; dados: T };

export interface PaginaDeTarefas {
  linhas: TarefaAberta[];
  total: number;
  pagina: number;
  porPagina: number;
}

/** Coluna da view por nome de ordenação da URL. */
const COLUNA_DE_ORDEM = {
  vence: "vence_em",
  titulo: "titulo",
  negocio: "negocio_titulo",
  responsavel: "responsavel_nome",
} as const;

/** Mesmo recorte de métodos que os filtros de negócios usam. */
interface Filtravel<T> {
  or(filtro: string): T;
  eq(coluna: string, valor: unknown): T;
  in(coluna: string, valores: readonly unknown[]): T;
  gte(coluna: string, valor: unknown): T;
  lte(coluna: string, valor: unknown): T;
}

/**
 * `vencida` e `hoje` são colunas calculadas da view: a situação da URL vira
 * uma combinação delas. "futura" é o que não é nem uma nem outra.
 */
function aplicarSituacao<T extends Filtravel<T>>(consulta: T, situacao: string[]): T {
  if (!situacao.length || situacao.length === 3) return consulta;

  const pedacos: string[] = [];
  if (situacao.includes("vencida")) pedacos.push("vencida.is.true");
  if (situacao.includes("hoje")) pedacos.push("hoje.is.true");
  if (situacao.includes("futura")) {
    pedacos.push("and(vencida.is.false,hoje.is.false)");
  }
  return consulta.or(pedacos.join(","));
}

function aplicarFiltros<T extends Filtravel<T>>(
  consulta: T,
  f: FiltrosTarefas,
  meuId: string | null,
): T {
  let c = consulta;

  if (f.busca) {
    const termo = escaparFiltro(f.busca);
    c = c.or(
      [
        `titulo.ilike.%${termo}%`,
        `negocio_titulo.ilike.%${termo}%`,
        `empresa_nome.ilike.%${termo}%`,
      ].join(","),
    );
  }

  if (f.responsavel.length) {
    const ids = f.responsavel.map((v) => (v === "eu" ? (meuId ?? "eu") : v));
    c = c.in("responsavel_id", ids);
  }

  if (f.tipo.length) c = c.in("tipo", f.tipo);
  if (f.funil) c = c.eq("funil_id", f.funil);

  // O período filtra pelo dia do vencimento, que a pessoa escolhe no date.
  if (f.venceDe) c = c.gte("vence_em", `${f.venceDe}T00:00:00-03:00`);
  if (f.venceAte) c = c.lte("vence_em", `${f.venceAte}T23:59:59-03:00`);

  return aplicarSituacao(c, f.situacao);
}

/**
 * A ordem da consulta é a do banco, que é o que a paginação precisa. A ordem
 * fina por valor do negócio, que a tela Hoje usa, é de `ordenarTarefas`: ali
 * a lista inteira cabe na memória e não há página para pular.
 */
export async function listarTarefas(
  f: FiltrosTarefas,
  meuId: string | null,
  fonte?: FonteDoCliente,
): Promise<Resultado<PaginaDeTarefas>> {
  try {
    const supabase = await resolverCliente(fonte);

    let consulta = aplicarFiltros(
      supabase.from("vw_tarefas_abertas").select("*", { count: "exact" }),
      f,
      meuId,
    );

    consulta = consulta.order(COLUNA_DE_ORDEM[f.ordem], {
      ascending: !f.decrescente,
      nullsFirst: false,
    });
    // Desempate estável, para a paginação não repetir nem pular linha.
    if (f.ordem !== "vence") consulta = consulta.order("vence_em", { ascending: true });
    consulta = consulta.order("id", { ascending: true });

    const de = (f.pagina - 1) * POR_PAGINA;
    const { data, error, count } = await consulta.range(de, de + POR_PAGINA - 1);

    if (error) {
      registrarFalha("vw_tarefas_abertas.select", error);
      return { situacao: "erro" };
    }

    return {
      situacao: "ok",
      dados: {
        linhas: data ?? [],
        total: count ?? 0,
        pagina: f.pagina,
        porPagina: POR_PAGINA,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("listarTarefas", erro);
    return { situacao: "erro" };
  }
}

/** Mesmos filtros da tela, sem paginação: é o que vai para o Excel. */
export async function tarefasParaExportar(
  f: FiltrosTarefas,
  meuId: string | null,
  fonte?: FonteDoCliente,
): Promise<Resultado<TarefaAberta[]>> {
  try {
    const supabase = await resolverCliente(fonte);

    const consulta = aplicarFiltros(
      supabase.from("vw_tarefas_abertas").select("*"),
      f,
      meuId,
    )
      .order(COLUNA_DE_ORDEM[f.ordem], {
        ascending: !f.decrescente,
        nullsFirst: false,
      })
      .limit(5000);

    const { data, error } = await consulta;

    if (error) {
      registrarFalha("vw_tarefas_abertas.select (exportar)", error);
      return { situacao: "erro" };
    }
    return { situacao: "ok", dados: data ?? [] };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("tarefasParaExportar", erro);
    return { situacao: "erro" };
  }
}

export interface TarefasDoNegocio {
  abertas: TarefaAberta[];
  /** Concluídas recentes, que o bloco mostra recolhidas. */
  concluidas: Atividade[];
}

/**
 * O bloco Tarefas do detalhe. As abertas vêm da view, que já traz `vencida`
 * e `hoje`; as concluídas vêm da tabela, porque a view só guarda as abertas.
 */
export async function tarefasDoNegocio(
  negocioId: string,
  fonte?: FonteDoCliente,
): Promise<TarefasDoNegocio> {
  try {
    const supabase = await resolverCliente(fonte);

    const [abertas, concluidas] = await Promise.all([
      supabase
        .from("vw_tarefas_abertas")
        .select("*")
        .eq("negocio_id", negocioId)
        .order("vence_em", { ascending: true }),
      supabase
        .from("atividades")
        .select("*")
        .eq("negocio_id", negocioId)
        .eq("concluida", true)
        .not("vence_em", "is", null)
        .order("concluida_em", { ascending: false, nullsFirst: false })
        .limit(50),
    ]);

    if (abertas.error) {
      registrarFalha("vw_tarefas_abertas.select (negócio)", abertas.error);
    }
    if (concluidas.error) {
      registrarFalha("atividades.select (concluídas)", concluidas.error);
    }

    return {
      abertas: abertas.data ?? [],
      concluidas: concluidas.data ?? [],
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("tarefasDoNegocio", erro);
    return { abertas: [], concluidas: [] };
  }
}

export interface SecaoDeTarefas {
  /** Só as vencidas e as de hoje. O resto fica em `/tarefas`. */
  tarefas: TarefaAberta[];
  /** Todas as abertas do filtro atual, que é o N do link "Ver todas". */
  totalAbertas: number;
  /** Negócios abertos sem tarefa em aberto, em todo o sistema. */
  negociosSemTarefa: number;
}

/**
 * A seção Tarefas da tela Hoje: só o que está vencido e o que vence hoje
 * (decisão do Felipe em 15/10/2026). `totalAbertas` conta todas as abertas do
 * mesmo filtro, para o rodapé dizer quantas esperam em `/tarefas`.
 *
 * O contador de negócios sem tarefa é sempre global, mesmo com o filtro em
 * "Minhas tarefas": ele mede a meta do time, que é toda tratativa aberta ter
 * um próximo passo (discovery, seção 4, H1).
 */
export async function tarefasDeHoje(
  meuId: string | null,
  apenasMinhas: boolean,
  fonte?: FonteDoCliente,
): Promise<Resultado<SecaoDeTarefas>> {
  try {
    const supabase = await resolverCliente(fonte);

    // "Minhas tarefas" vale para a lista e para a contagem do rodapé: as duas
    // falam do mesmo recorte.
    const souEu = apenasMinhas && meuId ? meuId : null;

    let doDia = supabase
      .from("vw_tarefas_abertas")
      .select("*")
      // O corte da tela Hoje já vem do banco: `vencida` e `hoje` são colunas
      // da view, calculadas no fuso de São Paulo.
      .or("vencida.is.true,hoje.is.true");
    if (souEu) doDia = doDia.eq("responsavel_id", souEu);

    let todas = supabase
      .from("vw_tarefas_abertas")
      .select("id", { count: "exact", head: true });
    if (souEu) todas = todas.eq("responsavel_id", souEu);

    const [tarefas, abertas, semTarefa] = await Promise.all([
      doDia.order("vence_em", { ascending: true }).limit(500),
      todas,
      supabase
        .from("vw_negocios_lista")
        .select("id", { count: "exact", head: true })
        .eq("sem_tarefa", true)
        .eq("aberto", true),
    ]);

    if (tarefas.error) {
      registrarFalha("vw_tarefas_abertas.select (hoje)", tarefas.error);
      return { situacao: "erro" };
    }
    if (abertas.error) {
      registrarFalha("vw_tarefas_abertas.count (hoje)", abertas.error);
    }
    if (semTarefa.error) {
      registrarFalha("vw_negocios_lista.count (sem tarefa)", semTarefa.error);
    }

    return {
      situacao: "ok",
      dados: {
        // A regra mora em `apenasVencidasEHoje`, que é testada. O filtro do
        // banco é só para não trazer o que vai ser descartado.
        tarefas: apenasVencidasEHoje(tarefas.data ?? []),
        totalAbertas: abertas.count ?? 0,
        negociosSemTarefa: semTarefa.count ?? 0,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("tarefasDeHoje", erro);
    return { situacao: "erro" };
  }
}

/**
 * Feriados do ano, para a tarefa nova cair no próximo dia útil de verdade.
 * Sem eles a conta ainda pula sábado e domingo, então falhar aqui não trava
 * o formulário.
 */
export async function feriadosProximos(fonte?: FonteDoCliente): Promise<string[]> {
  try {
    const supabase = await resolverCliente(fonte);
    const { dia } = momentoSP();

    const { data, error } = await supabase
      .from("feriados")
      .select("data")
      .gte("data", dia)
      .lte("data", `${Number(dia.slice(0, 4)) + 1}-12-31`)
      .order("data")
      .limit(60);

    if (error) {
      registrarFalha("feriados.select (tarefas)", error);
      return [];
    }
    return (data ?? []).map((f) => f.data);
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("feriadosProximos", erro);
    return [];
  }
}
