import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL } from "./config";
import type { Database } from "./database.types";

/** Cliente do Supabase para componentes com "use client". */
export function clienteNavegador() {
  return createBrowserClient<Database>(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA);
}
