"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import {
  garantirTokenDoDispositivo,
  gravarIdDoDispositivo,
  tokenDoDispositivo,
  userAgentAtual,
} from "@/lib/dispositivoServidor";
import { registrarFalha } from "@/lib/registro";

export interface EstadoDispositivo {
  erro?: string;
}

const GENERICO = "Não foi possível carregar os dados. Tente de novo em instantes.";

/**
 * Cria o cookie, se ainda não existe, e registra o pedido de aprovação.
 * O RPC é idempotente: chamar de novo com o mesmo token devolve o pedido
 * que já existe, em vez de criar outro.
 */
export async function registrarEsteAparelho(
  _anterior: EstadoDispositivo,
  dados: FormData,
): Promise<EstadoDispositivo> {
  const nome = String(dados.get("nome") ?? "").trim();
  if (!nome) return { erro: "Dê um nome para reconhecer este aparelho." };

  const token = await garantirTokenDoDispositivo();
  const supabase = await clienteServidor();

  const { data, error } = await supabase.rpc("registrar_dispositivo", {
    p_token: token,
    p_nome: nome.slice(0, 80),
    p_user_agent: (await userAgentAtual()).slice(0, 400),
  });

  if (error) {
    registrarFalha("registrar_dispositivo", error);
    return { erro: GENERICO };
  }

  const pedido = data?.[0];
  if (pedido?.id) await gravarIdDoDispositivo(pedido.id);
  if (pedido?.aprovado) redirect("/hoje");

  revalidatePath("/dispositivo");
  return {};
}

/** Botão "Já aprovei, continuar": confere de novo no banco. */
export async function conferirAprovacao(
  _anterior: EstadoDispositivo,
  _dados: FormData,
): Promise<EstadoDispositivo> {
  const token = await tokenDoDispositivo();
  if (!token) return { erro: "Registre este aparelho primeiro." };

  const supabase = await clienteServidor();
  const { data, error } = await supabase.rpc("tocar_dispositivo", { p_token: token });

  if (error) {
    registrarFalha("tocar_dispositivo", error);
    return { erro: GENERICO };
  }

  if (data) redirect("/hoje");

  return { erro: "Ainda não aprovado. Aprove no outro aparelho e tente de novo." };
}
