"use server";

import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { registrarFalha } from "@/lib/registro";
import { assuntoParaGravar, renumerar } from "@/lib/sequencia";

export interface EstadoSequencia {
  erro?: string;
  id?: string;
  salvoEm?: string;
  /** Quantos entraram na etapa 1, devolvido por ativar_sequencia. */
  entraram?: number;
}

const GENERICO = "Não foi possível salvar a sequência. Tente de novo em instantes.";

export interface EtapaParaGravar {
  /** Vazio quando a etapa ainda não existe no banco. */
  id?: string | null;
  espera_dias: number;
  assunto: string;
  corpo: string;
  tipo_envio: string;
}

export interface DadosDaSequencia {
  nome: string;
  listaId: string | null;
  contaEnvioId: string | null;
  etapas: EtapaParaGravar[];
}

/**
 * Grava a sequência e as etapas. A ordem é única por sequência, então a
 * renumeração vai em duas fases: primeiro empurra as existentes para fora da
 * faixa (ordem + 1000) e só depois grava a ordem final, sem colidir.
 */
export async function salvarSequencia(
  id: string | null,
  dados: DadosDaSequencia,
): Promise<EstadoSequencia> {
  const nome = (dados.nome ?? "").trim();
  if (!nome) return { erro: "Dê um nome para a sequência." };

  try {
    const supabase = await clienteServidor();

    const campos = {
      nome,
      lista_id: dados.listaId,
      conta_envio_id: dados.contaEnvioId,
      atualizado_em: new Date().toISOString(),
    };

    let sequenciaId = id;

    if (sequenciaId) {
      const { error } = await supabase
        .from("sequencias")
        .update(campos)
        .eq("id", sequenciaId);
      if (error) {
        registrarFalha("sequencias.update", error);
        return { erro: GENERICO };
      }
    } else {
      const { data, error } = await supabase
        .from("sequencias")
        .insert({ ...campos, status: "rascunho" })
        .select("id")
        .single();
      if (error || !data) {
        registrarFalha("sequencias.insert", error);
        return { erro: GENERICO };
      }
      sequenciaId = data.id;
    }

    const etapas = renumerar(
      dados.etapas.map((e) => ({ ...e, ordem: 0, tipo_envio: e.tipo_envio })),
    );

    const { data: existentes, error: erroExistentes } = await supabase
      .from("sequencia_passos")
      .select("id, ordem")
      .eq("sequencia_id", sequenciaId);

    if (erroExistentes) {
      registrarFalha("sequencia_passos.select (salvar)", erroExistentes);
      return { erro: GENERICO };
    }

    const mantidos = new Set(
      etapas.map((e) => e.id).filter((v): v is string => !!v),
    );
    const paraApagar = (existentes ?? [])
      .map((p) => p.id)
      .filter((idExistente) => !mantidos.has(idExistente));

    if (paraApagar.length) {
      // Etapa que já enviou não pode sair: o histórico aponta para ela.
      const { data: comEnvio } = await supabase
        .from("envios")
        .select("passo_id")
        .in("passo_id", paraApagar);

      if ((comEnvio ?? []).length) {
        return {
          erro:
            "Esta etapa já enviou e-mails. Clone a sequência para mudar a estrutura.",
        };
      }

      const { error } = await supabase
        .from("sequencia_passos")
        .delete()
        .in("id", paraApagar);
      if (error) {
        registrarFalha("sequencia_passos.delete", error);
        return { erro: GENERICO };
      }
    }

    // Fase 1: tira as que ficam da faixa final, para a ordem não colidir.
    for (const passo of existentes ?? []) {
      if (!mantidos.has(passo.id)) continue;
      const { error } = await supabase
        .from("sequencia_passos")
        .update({ ordem: passo.ordem + 1000 })
        .eq("id", passo.id);
      if (error) {
        registrarFalha("sequencia_passos.update (fase 1)", error);
        return { erro: GENERICO };
      }
    }

    // Fase 2: grava a ordem final, o conteúdo e o tipo de envio.
    for (let i = 0; i < etapas.length; i++) {
      const etapa = etapas[i];
      const comum = {
        ordem: i + 1,
        espera_dias: Math.max(0, Math.round(etapa.espera_dias || 0)),
        assunto: assuntoParaGravar(etapa, i),
        corpo: etapa.corpo ?? "",
        tipo_envio: i === 0 ? "novo" : etapa.tipo_envio,
        gatilho: "tempo",
        acao: "enviar_email",
      };

      const { error } = etapa.id
        ? await supabase.from("sequencia_passos").update(comum).eq("id", etapa.id)
        : await supabase
            .from("sequencia_passos")
            .insert({ ...comum, sequencia_id: sequenciaId });

      if (error) {
        registrarFalha("sequencia_passos.upsert (fase 2)", error);
        return { erro: GENERICO };
      }
    }

    revalidatePath("/sequencias");
    revalidatePath(`/sequencias/${sequenciaId}`);
    return { id: sequenciaId, salvoEm: new Date().toISOString() };
  } catch (erro) {
    registrarFalha("salvarSequencia", erro);
    return { erro: GENERICO };
  }
}

/* ---------------------------------------------------------------- Ações */

export async function clonarSequencia(id: string): Promise<EstadoSequencia> {
  try {
    const supabase = await clienteServidor();
    const { data, error } = await supabase.rpc("clonar_sequencia", {
      p_sequencia: id,
    });

    if (error || !data) {
      registrarFalha("clonar_sequencia", error);
      return { erro: "Não foi possível clonar a sequência. Tente de novo." };
    }

    revalidatePath("/sequencias");
    return { id: data };
  } catch (erro) {
    registrarFalha("clonarSequencia", erro);
    return { erro: "Não foi possível clonar a sequência. Tente de novo." };
  }
}

/** Pausar ou retomar. Retomar devolve a sequência para o status ativa. */
export async function mudarStatusDaSequencia(
  id: string,
  status: "ativa" | "pausada",
): Promise<EstadoSequencia> {
  try {
    const supabase = await clienteServidor();
    const { error } = await supabase
      .from("sequencias")
      .update({ status, atualizado_em: new Date().toISOString() })
      .eq("id", id);

    if (error) {
      registrarFalha("sequencias.update (status)", error);
      return {
        erro:
          status === "ativa"
            ? "Não foi possível retomar a sequência. Confira se ela tem uma lista."
            : "Não foi possível pausar a sequência. Tente de novo.",
      };
    }

    revalidatePath("/sequencias");
    revalidatePath(`/sequencias/${id}`);
    return { id };
  } catch (erro) {
    registrarFalha("mudarStatusDaSequencia", erro);
    return { erro: "Não foi possível mudar o status. Tente de novo." };
  }
}

/** Quantos entram na etapa 1 se a sequência for ativada agora. */
export async function previaDaAtivacao(id: string): Promise<number | null> {
  try {
    const supabase = await clienteServidor();
    const { data, error } = await supabase.rpc("previa_ativacao", {
      p_sequencia: id,
    });
    if (error) {
      registrarFalha("previa_ativacao", error);
      return null;
    }
    return data ?? 0;
  } catch (erro) {
    registrarFalha("previaDaAtivacao", erro);
    return null;
  }
}

/**
 * Ativa a sequência. O banco valida lista, conta conectada e etapas, e devolve
 * a mensagem já em português quando alguma coisa impede.
 */
export async function ativarSequencia(id: string): Promise<EstadoSequencia> {
  try {
    const supabase = await clienteServidor();
    const { data, error } = await supabase.rpc("ativar_sequencia", {
      p_sequencia: id,
    });

    if (error) {
      registrarFalha("ativar_sequencia", error);
      return { erro: error.message || "Não foi possível ativar a sequência." };
    }

    revalidatePath("/sequencias");
    revalidatePath(`/sequencias/${id}`);
    return { id, entraram: data ?? 0 };
  } catch (erro) {
    registrarFalha("ativarSequencia", erro);
    return { erro: "Não foi possível ativar a sequência." };
  }
}

/* ----------------------------------------------------------- Inscrições */

export interface EstadoInscricoes {
  erro?: string;
  afetadas?: number;
}

export async function pausarInscricoes(
  sequenciaId: string,
  ids: string[],
): Promise<EstadoInscricoes> {
  if (!ids.length) return { afetadas: 0 };

  try {
    const supabase = await clienteServidor();
    const { data, error } = await supabase
      .from("inscricoes")
      .update({ status: "pausada" })
      .in("id", ids)
      .eq("status", "ativa")
      .select("id");

    if (error) {
      registrarFalha("inscricoes.update (pausar)", error);
      return { erro: "Não foi possível pausar. Tente de novo em instantes." };
    }

    revalidatePath(`/sequencias/${sequenciaId}/inscricoes`);
    return { afetadas: (data ?? []).length };
  } catch (erro) {
    registrarFalha("pausarInscricoes", erro);
    return { erro: "Não foi possível pausar. Tente de novo em instantes." };
  }
}

/** A espera da próxima etapa recomeça hoje, como manda o handoff (4.3.6). */
export async function retomarInscricoes(
  sequenciaId: string,
  ids: string[],
): Promise<EstadoInscricoes> {
  if (!ids.length) return { afetadas: 0 };

  try {
    const supabase = await clienteServidor();
    const { data, error } = await supabase.rpc("retomar_inscricoes", { p_ids: ids });

    if (error) {
      registrarFalha("retomar_inscricoes", error);
      return { erro: "Não foi possível retomar. Tente de novo em instantes." };
    }

    revalidatePath(`/sequencias/${sequenciaId}/inscricoes`);
    return { afetadas: data ?? 0 };
  } catch (erro) {
    registrarFalha("retomarInscricoes", erro);
    return { erro: "Não foi possível retomar. Tente de novo em instantes." };
  }
}

export async function tirarDaSequencia(
  sequenciaId: string,
  inscricaoId: string,
): Promise<EstadoInscricoes> {
  try {
    const supabase = await clienteServidor();
    const { error } = await supabase
      .from("inscricoes")
      .update({
        status: "cancelada",
        motivo_encerramento: "tirado à mão",
        encerrado_em: new Date().toISOString(),
      })
      .eq("id", inscricaoId);

    if (error) {
      registrarFalha("inscricoes.update (tirar)", error);
      return { erro: "Não foi possível tirar da sequência. Tente de novo." };
    }

    revalidatePath(`/sequencias/${sequenciaId}/inscricoes`);
    return { afetadas: 1 };
  } catch (erro) {
    registrarFalha("tirarDaSequencia", erro);
    return { erro: "Não foi possível tirar da sequência. Tente de novo." };
  }
}
