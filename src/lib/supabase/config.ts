/**
 * Projeto Supabase. As duas variáveis são públicas: a chave anônima só dá o que
 * as políticas de RLS permitirem. Copie .env.example para .env.local.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_CHAVE_PUBLICA =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** Sem as variáveis o app sobe, mas sem login e sem dados. */
export function supabaseConfigurado() {
  return SUPABASE_URL.length > 0 && SUPABASE_CHAVE_PUBLICA.length > 0;
}
