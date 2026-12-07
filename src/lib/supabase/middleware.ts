import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL } from "./config";
import { COOKIE_DISPOSITIVO } from "@/lib/dispositivo";
import type { Database } from "./database.types";

/**
 * Renova a sessão a cada requisição e devolve a resposta com os cookies novos,
 * junto do usuário autenticado (ou null) e do cliente, para o middleware
 * seguir com as checagens de MFA, membro e aparelho sem abrir outro.
 */
export async function atualizarSessao(requisicao: NextRequest) {
  let resposta = NextResponse.next({ request: requisicao });
  const tokenDispositivo = requisicao.cookies.get(COOKIE_DISPOSITIVO)?.value;

  const supabase = createServerClient<Database>(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
    global: tokenDispositivo
      ? { headers: { "x-dispositivo": tokenDispositivo } }
      : undefined,
    cookies: {
      getAll() {
        return requisicao.cookies.getAll();
      },
      setAll(novos) {
        for (const { name, value } of novos) {
          requisicao.cookies.set(name, value);
        }
        resposta = NextResponse.next({ request: requisicao });
        for (const { name, value, options } of novos) {
          resposta.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { resposta, usuario: user, supabase, tokenDispositivo };
}
