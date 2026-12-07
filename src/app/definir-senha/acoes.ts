"use server";

import { redirect } from "next/navigation";
import { clienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import { codigoValido, passoDoLogin } from "@/lib/mfa";
import { mensagemDoErroDeSenha, validarSenha } from "@/lib/senha";

export interface EstadoSenha {
  erro?: string;
}

const SEM_PROJETO = "O projeto Supabase ainda não está configurado neste ambiente.";
const SEM_SESSAO = "O link venceu. Peça outro na tela de entrada.";

/**
 * Salva a senha nova de quem veio do convite ou do "esqueci a senha".
 *
 * A sessão já existe: `/auth/confirm` trocou o token por ela. O que falta é a
 * senha — e, para quem já tem autenticador, o código antes dela.
 */
export async function definirSenha(
  _anterior: EstadoSenha,
  dados: FormData,
): Promise<EstadoSenha> {
  if (!supabaseConfigurado()) return { erro: SEM_PROJETO };

  const senha = String(dados.get("senha") ?? "");
  const confirmacao = String(dados.get("confirmacao") ?? "");
  const codigo = String(dados.get("codigo") ?? "").trim();
  const fatorId = String(dados.get("fator_id") ?? "").trim();

  const validacao = validarSenha(senha, confirmacao);
  if (!validacao.ok) return { erro: validacao.erro };

  const supabase = await clienteServidor();

  const { data: sessao, error: erroSessao } = await supabase.auth.getUser();
  if (erroSessao || !sessao.user) return { erro: SEM_SESSAO };

  /*
    O SEGUNDO FATOR ANTES DA SENHA, para quem já tem autenticador.

    Sem isto, quem alcançasse o e-mail trocaria a senha sozinho. Com isto, a
    troca exige o e-mail E o aplicativo. Quem vem do convite não tem fator e
    não passa por aqui — não há o que elevar.
  */
  if (fatorId) {
    if (!codigoValido(codigo)) {
      return { erro: "O código tem seis dígitos. Confira no aplicativo autenticador." };
    }

    const { data: desafio, error: erroDesafio } = await supabase.auth.mfa.challenge({
      factorId: fatorId,
    });
    if (erroDesafio || !desafio) {
      registrarFalha("mfa.challenge (definir senha)", erroDesafio);
      return { erro: "Não foi possível conferir o código. Tente de novo em instantes." };
    }

    const { error: erroVerificacao } = await supabase.auth.mfa.verify({
      factorId: fatorId,
      challengeId: desafio.id,
      code: codigo,
    });
    if (erroVerificacao) {
      return { erro: "Código incorreto ou vencido. O aplicativo gera outro a cada 30 segundos." };
    }
  }

  const { error } = await supabase.auth.updateUser({ password: senha });

  if (error) {
    // A mensagem do Supabase vem em inglês e com jargão: `mensagemDoErroDeSenha`
    // a traduz, e tem teste.
    return { erro: mensagemDoErroDeSenha(error.message) };
  }

  /*
    Daqui em diante é a cadeia normal do login, e não uma cópia dela: quem não
    tem autenticador vai cadastrar, quem tem e já digitou o código está em
    aal2 e segue para `/hoje`, onde o middleware ainda vai pedir a aprovação
    do aparelho. Uma regra só, no mesmo lugar de sempre.
  */
  const passo = await passoDoLogin(supabase);

  if (passo === "autenticador") redirect("/seguranca/autenticador");
  if (passo === "codigo") redirect("/entrar/codigo");
  redirect("/hoje");
}
