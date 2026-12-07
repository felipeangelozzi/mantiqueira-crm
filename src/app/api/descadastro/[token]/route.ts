import { createClient } from "@supabase/supabase-js";
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import type { Database } from "@/lib/supabase/database.types";

const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Descadastro de um clique do Gmail (RFC 8058). O cabeçalho
 * List-Unsubscribe-Post faz o Gmail chamar este POST quando a pessoa clica em
 * "Cancelar inscrição", sem abrir página nenhuma.
 *
 * Cliente sem cookie de propósito: quem chama é o servidor do Gmail, não o
 * navegador de um membro.
 */
export async function POST(
  _requisicao: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  if (!TOKEN.test(token)) {
    return new Response("Link inválido ou expirado.", { status: 404 });
  }

  try {
    const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
      auth: { persistSession: false },
    });

    const { error } = await supabase.rpc("descadastrar", { p_token: token });

    if (error) {
      registrarFalha("descadastrar (um clique)", error);
      return new Response("Tente de novo em instantes.", { status: 500 });
    }

    // O Gmail só olha o status. Token que não existe também responde 200, para
    // não virar uma forma de descobrir quais tokens são válidos.
    return new Response("Pronto. Você não vai mais receber estes e-mails.", {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch (erro) {
    registrarFalha("POST /api/descadastro", erro);
    return new Response("Tente de novo em instantes.", { status: 500 });
  }
}
