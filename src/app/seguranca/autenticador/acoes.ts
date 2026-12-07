"use server";

import { clienteServidor } from "@/lib/supabase/servidor";
import { NOME_DO_FATOR, codigoValido } from "@/lib/mfa";
import { registrarFalha } from "@/lib/registro";

export type ResultadoCadastro =
  | { tipo: "pronto"; factorId: string; qrCode: string; secret: string }
  /** Já tem fator confirmado, ou perdeu a sessão: a tela navega. */
  | { tipo: "ir"; para: string }
  | { tipo: "erro"; mensagem: string };

export type ResultadoConfirmacao =
  | { tipo: "ok"; para: string }
  | { tipo: "codigo_errado" }
  /** O fator sumiu: a tela pede um QR novo em vez de culpar o código. */
  | { tipo: "fator_sumiu" }
  | { tipo: "erro" };

const GENERICO = "Não foi possível carregar os dados. Tente de novo em instantes.";

/** O fator sumiu entre o QR e a confirmação. */
function fatorSumiu(erro: { code?: string; status?: number } | null) {
  return erro?.code === "mfa_factor_not_found" || erro?.status === 404;
}

/** Código de seis dígitos errado ou vencido. */
function codigoRecusado(erro: { code?: string; status?: number } | null) {
  return (
    erro?.code === "mfa_verification_failed" ||
    erro?.code === "invalid_otp" ||
    erro?.status === 422
  );
}

/**
 * Cria o fator TOTP e devolve o QR. É uma ação explícita, chamada uma vez
 * pela tela ao montar: renderizar a página nunca cria nem apaga fator.
 * Foi esse o bug da primeira versão, em que três renderizações em quatro
 * segundos deixaram na tela o QR de um fator já apagado.
 */
export async function iniciarCadastroAutenticador(): Promise<ResultadoCadastro> {
  const supabase = await clienteServidor();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { tipo: "ir", para: "/entrar" };

  const { data: fatores, error: erroLista } = await supabase.auth.mfa.listFactors();
  if (erroLista) {
    registrarFalha("mfa.listFactors (cadastro)", erroLista);
    return { tipo: "erro", mensagem: GENERICO };
  }

  // Já confirmado em outra aba: só falta digitar o código.
  if (fatores?.totp.some((f) => f.status === "verified")) {
    return { tipo: "ir", para: "/entrar/codigo" };
  }

  // Um cadastro interrompido deixa um fator não confirmado para trás, e o
  // segredo dele não dá para recuperar. Removemos antes de criar o novo.
  for (const antigo of fatores?.all ?? []) {
    if (antigo.status === "unverified" && antigo.factor_type === "totp") {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: antigo.id });
      if (error) registrarFalha("mfa.unenroll (cadastro)", error);
    }
  }

  const { data: novo, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: NOME_DO_FATOR,
  });

  if (error || !novo) {
    registrarFalha("mfa.enroll", error);
    return { tipo: "erro", mensagem: GENERICO };
  }

  return {
    tipo: "pronto",
    factorId: novo.id,
    qrCode: novo.totp.qr_code,
    secret: novo.totp.secret,
  };
}

/** Confirma o fator com o primeiro código, usando o id que está na tela. */
export async function confirmarAutenticador(
  factorId: string,
  codigo: string,
): Promise<ResultadoConfirmacao> {
  if (!factorId) return { tipo: "fator_sumiu" };
  if (!codigoValido(codigo)) return { tipo: "codigo_errado" };

  const supabase = await clienteServidor();

  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId,
    code: codigo,
  });

  if (error) {
    if (fatorSumiu(error)) {
      registrarFalha("mfa.challengeAndVerify (fator sumiu)", error);
      return { tipo: "fator_sumiu" };
    }
    if (codigoRecusado(error)) return { tipo: "codigo_errado" };

    registrarFalha("mfa.challengeAndVerify", error);
    return { tipo: "erro" };
  }

  // A sessão virou aal2. O middleware decide o que vem depois.
  return { tipo: "ok", para: "/hoje" };
}
