"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { idDoDispositivo, tokenDoDispositivo } from "@/lib/dispositivoServidor";
import { registrarFalha } from "@/lib/registro";

export interface EstadoAparelho {
  erro?: string;
  aviso?: string;
}

const GENERICO = "Não foi possível carregar os dados. Tente de novo em instantes.";

/** Aprova um pedido pendente. Quem chama precisa estar num aparelho aprovado. */
export async function aprovarAparelho(
  _anterior: EstadoAparelho,
  dados: FormData,
): Promise<EstadoAparelho> {
  const id = String(dados.get("id") ?? "");
  if (!id) return { erro: GENERICO };

  const meuToken = await tokenDoDispositivo();
  if (!meuToken) return { erro: "Este aparelho precisa estar aprovado para aprovar outro." };

  const supabase = await clienteServidor();
  const { error } = await supabase.rpc("aprovar_dispositivo", {
    p_id: id,
    p_meu_token: meuToken,
  });

  if (error) {
    registrarFalha("aprovar_dispositivo", error);
    return { erro: GENERICO };
  }

  revalidatePath("/configuracoes");
  return { aviso: "Aparelho aprovado." };
}

/**
 * Remove o acesso de um aparelho. Remover o aparelho atual derruba a sessão,
 * porque sem aparelho aprovado o banco para de entregar dados.
 */
export async function removerAparelho(
  _anterior: EstadoAparelho,
  dados: FormData,
): Promise<EstadoAparelho> {
  const id = String(dados.get("id") ?? "");
  if (!id) return { erro: GENERICO };

  const meuToken = await tokenDoDispositivo();
  if (!meuToken) return { erro: GENERICO };

  const supabase = await clienteServidor();
  const { error } = await supabase.rpc("revogar_dispositivo", {
    p_id: id,
    p_meu_token: meuToken,
  });

  if (error) {
    registrarFalha("revogar_dispositivo", error);
    return { erro: GENERICO };
  }

  if (id === (await idDoDispositivo())) {
    await supabase.auth.signOut();
    redirect("/entrar");
  }

  revalidatePath("/configuracoes");
  return { aviso: "Acesso removido." };
}
