import "server-only";
import { resolverCliente, type FonteDoCliente } from "./cliente";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import { inicioDoDiaSP, momentoSP } from "@/lib/motor";
import type { Tabela, Visao } from "@/lib/supabase/tipos";

export type ItemDaFila = Visao<"vw_fila_hoje">;
export type RespostaParaTratar = Visao<"vw_precisa_acao">;
export type Execucao = Tabela<"motor_execucoes">;
export type ContaEnvio = Tabela<"contas_envio">;

export type Resultado<T> = { situacao: "erro" } | { situacao: "ok"; dados: T };

export interface DadosDeHoje {
  /** "2026-10-14", no fuso de São Paulo. */
  dia: string;
  fila: ItemDaFila[];
  precisaAcao: RespostaParaTratar[];
  execucao: Execucao | null;
  /**
   * TODAS as contas de envio, não mais "a conta do sistema" (ADM-44). O
   * painel escolhe a de quem está olhando; o Super Admin soma as outras.
   */
  contas: ContaEnvio[];
  /** Enviados hoje por conta, para o contador de cada um. */
  enviadosPorConta: Record<string, number>;
  feriado: { data: string; nome: string } | null;
  /** Feriados próximos, para calcular a próxima execução. */
  feriados: string[];
  enviadosHoje: number;
}

/**
 * Tudo que a tela Hoje mostra. Começa montando a fila do dia, que é idempotente
 * e garante que a tela não abre vazia logo depois de uma sequência ser ativada.
 *
 * `montarFila: false` pula essa montagem e só lê o que já existe. É o que o
 * MCP usa: montar a fila grava linhas, e a ferramenta `hoje` se declara de
 * leitura (ADM-52). Quem monta continua sendo a tela e o motor.
 */
export async function dadosDeHoje(
  fonte?: FonteDoCliente,
  { montarFila = true }: { montarFila?: boolean } = {},
): Promise<Resultado<DadosDeHoje>> {
  try {
    const supabase = await resolverCliente(fonte);
    const agora = new Date();
    const { dia } = momentoSP(agora);

    if (montarFila) {
      const { error: erroMontar } = await supabase.rpc("montar_fila_do_dia");
      // Falhar ao montar não impede de mostrar o que já existe.
      if (erroMontar) registrarFalha("montar_fila_do_dia", erroMontar);
    }

    const [fila, acoes, execucao, contas, feriados, enviados] =
      await Promise.all([
        supabase.from("vw_fila_hoje").select("*").order("criado_em"),
        supabase.from("vw_precisa_acao").select("*").order("ocorrido_em", {
          ascending: false,
        }),
        supabase
          .from("motor_execucoes")
          .select("*")
          .order("iniciada_em", { ascending: false })
          .limit(1)
          .maybeSingle(),
        // Todas, inclusive as inativas: a sequência que aponta para uma
        // conta desativada precisa dizer isso, não sumir com a informação.
        supabase.from("contas_envio").select("*").order("criado_em"),
        // Janela curta: só o que serve para calcular a próxima execução.
        supabase
          .from("feriados")
          .select("data, nome")
          .gte("data", dia)
          .lte("data", `${Number(dia.slice(0, 4)) + 1}-12-31`)
          .order("data")
          .limit(60),
        // Uma linha por envio do dia, para contar por conta sem `group by`:
        // são no máximo 40 por conta, e o PostgREST não agrupa.
        supabase
          .from("envios")
          .select("conta_envio_id")
          .eq("status", "enviado")
          .gte("enviado_em", inicioDoDiaSP(agora).toISOString()),
      ]);

    if (fila.error) {
      registrarFalha("vw_fila_hoje.select", fila.error);
      return { situacao: "erro" };
    }
    if (acoes.error) registrarFalha("vw_precisa_acao.select", acoes.error);
    if (execucao.error) registrarFalha("motor_execucoes.select", execucao.error);
    if (contas.error) registrarFalha("contas_envio.select (hoje)", contas.error);
    if (feriados.error) registrarFalha("feriados.select", feriados.error);
    if (enviados.error) registrarFalha("envios.select (hoje)", enviados.error);

    const enviadosPorConta: Record<string, number> = {};
    for (const envio of enviados.data ?? []) {
      if (!envio.conta_envio_id) continue;
      enviadosPorConta[envio.conta_envio_id] =
        (enviadosPorConta[envio.conta_envio_id] ?? 0) + 1;
    }

    const listaDeFeriados = (feriados.data ?? []).map((f) => f.data);
    const doDia = (feriados.data ?? []).find((f) => f.data === dia) ?? null;

    return {
      situacao: "ok",
      dados: {
        dia,
        fila: fila.data ?? [],
        precisaAcao: acoes.data ?? [],
        execucao: execucao.data ?? null,
        contas: contas.data ?? [],
        enviadosPorConta,
        feriado: doDia,
        feriados: listaDeFeriados,
        enviadosHoje: (enviados.data ?? []).length,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("dadosDeHoje", erro);
    return { situacao: "erro" };
  }
}

/** Só a contagem, para o selo do item Hoje na barra lateral. */
export async function contarPrecisaAcao(fonte?: FonteDoCliente): Promise<number> {
  try {
    const supabase = await resolverCliente(fonte);
    const { count, error } = await supabase
      .from("vw_precisa_acao")
      .select("id", { count: "exact", head: true });

    if (error) {
      registrarFalha("vw_precisa_acao.count", error);
      return 0;
    }
    return count ?? 0;
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("contarPrecisaAcao", erro);
    return 0;
  }
}

/* ------------------------------------------------------------- Derivados */

export interface ResumoDaFila {
  total: number;
  comAviso: number;
  comErro: number;
  /** Pendentes e marcados: vão sair sozinhos na janela. */
  paraEnviar: number;
  /** Pendentes e desmarcados: só saem se o Felipe marcar. */
  aguardandoConfirmacao: number;
  enviados: number;
}

/**
 * Ativar a sequência já autoriza os envios. Quem está marcado sai sozinho na
 * janela; quem tem aviso entra desmarcado e espera a confirmação.
 * Ver BIBLIA.md, seção 3, decisão de 14/10/2026.
 */
export function resumirFila(fila: ItemDaFila[]): ResumoDaFila {
  const pendente = (i: ItemDaFila) => i.status === "pendente";

  return {
    total: fila.length,
    comAviso: fila.filter((i) => (i.avisos ?? []).length > 0).length,
    comErro: fila.filter((i) => i.status === "erro").length,
    paraEnviar: fila.filter((i) => pendente(i) && i.marcado).length,
    aguardandoConfirmacao: fila.filter((i) => pendente(i) && !i.marcado).length,
    enviados: fila.filter((i) => i.status === "enviado").length,
  };
}

/**
 * As sequências e a conta de envio de cada uma (ADM-44).
 *
 * O painel precisa saber quem assina cada item da fila, e `vw_fila_hoje` não
 * carrega a conta. São poucas sequências, então uma consulta direta custa
 * menos que mexer na view e regerar os tipos.
 */
export async function sequenciasComConta(
  fonte?: FonteDoCliente,
): Promise<{ id: string; conta_envio_id: string | null }[]> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("sequencias")
      .select("id, conta_envio_id");

    if (error) {
      registrarFalha("sequencias.select (conta da fila)", error);
      return [];
    }
    return data ?? [];
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("sequenciasComConta", erro);
    return [];
  }
}
