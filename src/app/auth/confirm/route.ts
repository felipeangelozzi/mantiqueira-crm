import { NextResponse, type NextRequest } from "next/server";
import { clienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import { lerLinkDeAuth } from "@/lib/senha";

/**
 * A porta de entrada dos links de e-mail do Supabase (ADM-59).
 *
 * Dois links chegam aqui, e os dois terminam na mesma tela:
 *
 *   convite      /auth/confirm?token_hash=...&type=invite
 *   recuperação  /auth/confirm?token_hash=...&type=recovery
 *
 * `verifyOtp` troca o token por uma SESSÃO e grava os cookies pela resposta —
 * por isso o redirecionamento é construído antes e devolvido no fim, e não
 * com `redirect()`: a sessão viaja nos cookies dele.
 *
 * O token é de uso único e de vida curta. Quem chega com um link já usado, ou
 * vencido, vai para `/definir-senha?erro=link`, que explica e oferece o
 * caminho de volta em vez de uma página em branco.
 */
export async function GET(requisicao: NextRequest) {
  const url = requisicao.nextUrl;

  const paraSenha = url.clone();
  paraSenha.pathname = "/definir-senha";
  paraSenha.search = "";

  const comErro = (motivo: string) => {
    const destino = paraSenha.clone();
    destino.search = `?erro=${motivo}`;
    return NextResponse.redirect(destino);
  };

  if (!supabaseConfigurado()) return comErro("link");

  const leitura = lerLinkDeAuth(
    url.searchParams.get("token_hash"),
    url.searchParams.get("type"),
  );

  if (!leitura.ok) return comErro("link");

  const resposta = NextResponse.redirect(paraSenha);

  try {
    /*
      O cliente escreve os cookies da sessão pelo `cookies()` da requisição, e
      o Next os repassa à resposta do route handler. É o mesmo caminho que
      `/entrar` usa; aqui a diferença é só a origem do token.
    */
    const supabase = await clienteServidor();

    const { error } = await supabase.auth.verifyOtp({
      type: leitura.tipo,
      token_hash: leitura.tokenHash,
    });

    if (error) {
      // Token gasto ou vencido é o caminho NORMAL de quem demorou, não uma
      // falha do sistema: não vai para o registro de erros.
      return comErro("link");
    }

    return resposta;
  } catch (erro) {
    registrarFalha("auth/confirm", erro);
    return comErro("falha");
  }
}
