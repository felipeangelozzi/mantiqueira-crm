"use server";

import { clienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { mensagemDoErroDeSenha, validarSenha } from "@/lib/senha";

export interface EstadoAlterarSenha {
  erro?: string;
  aviso?: string;
}

/**
 * Alterar a senha de quem já está dentro (ADM-59).
 *
 * A SENHA ATUAL É PEDIDA, mesmo com a sessão em aal2. O aal2 diz que a pessoa
 * passou pelo MFA em algum momento desta sessão, não que é ela quem está na
 * frente do computador agora. Um campo a mais protege a sessão deixada aberta,
 * e o custo é um campo.
 *
 * A conferência é um `signInWithPassword` com o próprio e-mail: é o único jeito
 * de o Supabase dizer se a senha atual confere. Ele devolve uma sessão nova
 * para o mesmo usuário, então nada é derrubado.
 */
export async function alterarSenha(
  _anterior: EstadoAlterarSenha,
  dados: FormData,
): Promise<EstadoAlterarSenha> {
  if (!supabaseConfigurado()) {
    return { erro: "O projeto Supabase ainda não está configurado neste ambiente." };
  }

  const atual = String(dados.get("atual") ?? "");
  const senha = String(dados.get("senha") ?? "");
  const confirmacao = String(dados.get("confirmacao") ?? "");

  if (!atual) return { erro: "Informe a senha atual." };

  const validacao = validarSenha(senha, confirmacao);
  if (!validacao.ok) return { erro: validacao.erro };

  if (atual === senha) {
    return { erro: "A senha nova precisa ser diferente da atual." };
  }

  const supabase = await clienteServidor();

  const { data: sessao, error: erroSessao } = await supabase.auth.getUser();
  if (erroSessao || !sessao.user?.email) {
    return { erro: "Sua sessão expirou. Entre de novo para alterar a senha." };
  }

  const { error: erroAtual } = await supabase.auth.signInWithPassword({
    email: sessao.user.email,
    password: atual,
  });

  if (erroAtual) return { erro: "A senha atual não confere." };

  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) return { erro: mensagemDoErroDeSenha(error.message) };

  return { aviso: "Senha alterada." };
}
