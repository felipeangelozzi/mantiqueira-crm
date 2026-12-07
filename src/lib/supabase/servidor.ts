import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL } from "./config";
import { COOKIE_DISPOSITIVO } from "@/lib/dispositivo";
import type { Database } from "./database.types";

/**
 * Cliente do Supabase para componentes de servidor, rotas e ações.
 * Sempre crie um por requisição: ele carrega os cookies daquela requisição.
 *
 * O cabeçalho `x-dispositivo` vai em toda consulta. Sem ele, `e_membro()`
 * devolve falso e as tabelas voltam vazias, mesmo com MFA confirmado.
 */
export async function clienteServidor() {
  const armazem = await cookies();
  const tokenDispositivo = armazem.get(COOKIE_DISPOSITIVO)?.value;

  return createServerClient<Database>(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
    global: tokenDispositivo
      ? { headers: { "x-dispositivo": tokenDispositivo } }
      : undefined,
    cookies: {
      getAll() {
        return armazem.getAll();
      },
      setAll(novos) {
        try {
          for (const { name, value, options } of novos) {
            armazem.set(name, value, options);
          }
        } catch {
          // Componente de servidor não pode escrever cookie. O middleware
          // renova a sessão, então aqui dá para ignorar.
        }
      },
    },
  });
}
