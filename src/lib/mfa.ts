import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type PassoDoLogin = "autenticador" | "codigo" | "pronto";

/** Nome do fator TOTP, como aparece no app autenticador. */
export const NOME_DO_FATOR = "CRM Mantiqueira";

/**
 * O que falta para a sessão virar aal2.
 * Sem fator cadastrado, a pessoa vai cadastrar. Com fator e sessão aal1,
 * falta digitar o código. Com aal2, está pronta.
 */
export async function passoDoLogin(
  supabase: SupabaseClient<Database>,
): Promise<PassoDoLogin> {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !data) return "autenticador";

  if (data.currentLevel === "aal2") return "pronto";
  if (data.nextLevel === "aal2") return "codigo";
  return "autenticador";
}

/** Primeiro fator TOTP confirmado, ou null. */
export async function fatorConfirmado(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error || !data) return null;
  return data.totp.find((f) => f.status === "verified") ?? null;
}

/** Fator ainda não confirmado, que sobra de um cadastro interrompido. */
export async function fatorPendente(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error || !data) return null;
  const todos = [...data.totp, ...(data.all ?? [])];
  return todos.find((f) => f.status === "unverified" && f.factor_type === "totp") ?? null;
}

/** Só dígitos, exatamente seis. */
export function codigoValido(codigo: string) {
  return /^\d{6}$/.test(codigo);
}
