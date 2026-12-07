"use server";

import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { registrarFalha } from "@/lib/registro";
import { pausarContaDeEnvio } from "@/lib/operacoes/contasEnvio";

export interface EstadoHoje {
  erro?: string;
  /** Quantos itens a ação mexeu. */
  itens?: number;
}

/**
 * As regras de quando dá para liberar ficam no banco. Aqui a mensagem do erro
 * já vem pronta em português, então ela vai direto para a tela.
 */
function mensagemDoBanco(erro: unknown, padrao: string): string {
  const texto =
    typeof erro === "object" && erro && "message" in erro
      ? String((erro as { message: unknown }).message)
      : "";
  return texto.trim() || padrao;
}

/**
 * Marca ou desmarca um item da fila. Marcar é autorizar o envio: um gatilho do
 * banco faz `liberado` acompanhar `marcado` enquanto o item está pendente. O
 * RLS só deixa mexer nesse intervalo, então nada muda depois que o e-mail saiu.
 * Ver BIBLIA.md, seção 3, decisão de 14/10/2026.
 */
export async function marcarItem(id: string, marcado: boolean): Promise<EstadoHoje> {
  try {
    const supabase = await clienteServidor();
    const { data, error } = await supabase
      .from("fila_itens")
      .update({ marcado })
      .eq("id", id)
      .select("id");

    if (error) {
      registrarFalha("fila_itens.update (marcar)", error);
      return { erro: "Não foi possível mudar a marcação. Tente de novo." };
    }

    if (!(data ?? []).length) {
      return {
        erro: "Este envio já saiu da fila. Atualize a tela para ver como está.",
      };
    }

    revalidatePath("/hoje");
    return { itens: 1 };
  } catch (erro) {
    registrarFalha("marcarItem", erro);
    return { erro: "Não foi possível mudar a marcação. Tente de novo." };
  }
}

/** Tira a pessoa de "Precisa de ação". A atividade da resposta fica no histórico. */
export async function marcarComoTratado(atividadeId: string): Promise<EstadoHoje> {
  try {
    const supabase = await clienteServidor();
    const { error } = await supabase
      .from("atividades")
      .update({ concluida: true })
      .eq("id", atividadeId);

    if (error) {
      registrarFalha("atividades.update (tratado)", error);
      return { erro: "Não foi possível marcar como tratado. Tente de novo." };
    }

    revalidatePath("/hoje");
    return { itens: 1 };
  } catch (erro) {
    registrarFalha("marcarComoTratado", erro);
    return { erro: "Não foi possível marcar como tratado. Tente de novo." };
  }
}

/**
 * Descadastra o contato inteiro, não só desta sequência. É o que o Felipe faz
 * quando alguém responde pedindo para sair: o e-mail não tem mais link de
 * descadastro, o pedido chega por resposta (BIBLIA.md, seção 3).
 *
 * O banco cuida de tudo: grava em `descadastros`, preenche
 * `contatos.descadastrado_em`, encerra as inscrições e marca as respostas
 * dessa pessoa como tratadas.
 */
export async function descadastrarContato(contatoId: string): Promise<EstadoHoje> {
  try {
    const supabase = await clienteServidor();
    const { data, error } = await supabase.rpc("descadastrar_contato", {
      p_contato: contatoId,
    });

    if (error) {
      registrarFalha("descadastrar_contato", error);
      return {
        erro: mensagemDoBanco(error, "Não foi possível descadastrar. Tente de novo."),
      };
    }

    if (!data) {
      return { erro: "Este contato já estava descadastrado." };
    }

    revalidatePath("/hoje");
    revalidatePath("/descadastros");
    return { itens: 1 };
  } catch (erro) {
    registrarFalha("descadastrarContato", erro);
    return { erro: "Não foi possível descadastrar. Tente de novo." };
  }
}

/**
 * Pausa ou retoma os envios DA MINHA conta (ADM-44).
 *
 * Era `pausarTodosEnvios`, que chamava `pausar_todos_envios()` e parava o
 * sistema inteiro: com uma conta só, dava no mesmo. Com um Gmail por
 * comercial, pararia a prospecção do time todo a partir do botão de uma
 * pessoa, sem ela saber. Quem confere se a conta é sua é
 * `pausar_conta_envio()`, no banco.
 */
export async function pausarMeusEnvios(
  contaId: string,
  pausar: boolean,
): Promise<EstadoHoje> {
  const resultado = await pausarContaDeEnvio(contaId, pausar);
  if (resultado.erro) return { erro: resultado.erro };

  revalidatePath("/sequencias");
  revalidatePath("/configuracoes");
  return { itens: 1 };
}
