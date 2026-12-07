"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseConfigurado } from "@/lib/supabase/config";
import {
  desativarContaDeEnvio,
  desativarGoogleTarefas,
  iniciarConexaoDoGmail,
  pausarContaDeEnvio,
  reativarContaDeEnvio,
} from "@/lib/operacoes/contasEnvio";

/**
 * As ações do card "Meu Gmail de envio" (ADM-44).
 *
 * Cascas finas, como as outras do sistema: a regra mora em
 * `src/lib/operacoes/contasEnvio.ts` e, antes dela, nas funções e policies do
 * banco. Aqui só se lê o formulário, se chama a operação e se recarrega a
 * tela.
 */

const CAMINHO = "/configuracoes";

export interface EstadoGmail {
  erro?: string;
  aviso?: string;
}

/**
 * Começa a conexão: pede o endereço do Google e manda a pessoa para lá.
 *
 * O `redirect` sai de dentro da action, e não do navegador, porque o endereço
 * é montado pela Edge Function com o `state` de uso único. Devolver a URL
 * para o cliente e deixá-lo navegar daria o mesmo resultado com um pulo a
 * mais e um lugar a mais para o `state` vazar.
 */
export async function conectarMeuGmail(
  _anterior: EstadoGmail,
  dados: FormData,
): Promise<EstadoGmail> {
  if (!supabaseConfigurado()) {
    return { erro: "O projeto Supabase ainda não está configurado neste ambiente." };
  }

  const voltarPara = String(dados.get("voltarPara") ?? "") || CAMINHO;

  // O mesmo caminho conecta o Google Tarefas (ADM-76): só pede uma permissão a mais.
  const tarefas = String(dados.get("tarefas") ?? "") === "1";
  const inicio = await iniciarConexaoDoGmail(voltarPara, undefined, tarefas);
  if (inicio.erro || !inicio.url) {
    return { erro: inicio.erro ?? "Não foi possível conectar o Gmail agora." };
  }

  // `redirect` lança um sinal do Next: nada depois dele roda.
  redirect(inicio.url);
}

export async function desativarMeuGmail(
  _anterior: EstadoGmail,
  dados: FormData,
): Promise<EstadoGmail> {
  const resultado = await desativarContaDeEnvio(String(dados.get("contaId") ?? ""));
  if (resultado.erro) return { erro: resultado.erro };

  revalidatePath(CAMINHO);
  return {
    aviso: "Conta desativada. Nenhum e-mail sai por ela até você reativar.",
  };
}

export async function reativarMeuGmail(
  _anterior: EstadoGmail,
  dados: FormData,
): Promise<EstadoGmail> {
  const resultado = await reativarContaDeEnvio(String(dados.get("contaId") ?? ""));
  if (resultado.erro) return { erro: resultado.erro };

  revalidatePath(CAMINHO);
  return { aviso: "Conta reativada. Suas sequências voltam a enviar." };
}

export async function pausarMeusEnvios(
  _anterior: EstadoGmail,
  dados: FormData,
): Promise<EstadoGmail> {
  const pausar = String(dados.get("pausar") ?? "") === "1";
  const resultado = await pausarContaDeEnvio(
    String(dados.get("contaId") ?? ""),
    pausar,
  );
  if (resultado.erro) return { erro: resultado.erro };

  revalidatePath(CAMINHO);
  revalidatePath("/sequencias");
  return {
    aviso: pausar
      ? "Envios pausados. Nenhum e-mail sai pela sua conta até você retomar."
      : "Envios retomados.",
  };
}

/** Desliga o Google Tarefas (ADM-76). O Gmail de envio não muda. */
export async function desconectarGoogleTarefas(
  _anterior: EstadoGmail,
  _dados: FormData,
): Promise<EstadoGmail> {
  const resultado = await desativarGoogleTarefas();
  if (resultado.erro) return { erro: resultado.erro };

  revalidatePath(CAMINHO);
  revalidatePath("/hoje");
  return {
    aviso: "Google Tarefas desconectado. A lista Mantiqueira continua no seu Google, mas para de atualizar.",
  };
}
