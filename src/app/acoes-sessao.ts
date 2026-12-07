"use server";

import { redirect } from "next/navigation";
import { clienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";

/**
 * Sair derruba só a sessão. O cookie do aparelho fica: ele continua aprovado
 * para o próximo login, que é o ponto de aprovar um aparelho uma vez só.
 */
export async function sair() {
  if (supabaseConfigurado()) {
    const supabase = await clienteServidor();
    await supabase.auth.signOut();
  }
  redirect("/entrar");
}
