"use server";

import { redirect } from "next/navigation";
import { clienteServidor } from "@/lib/supabase/servidor";
import { codigoValido, fatorConfirmado } from "@/lib/mfa";
import { registrarFalha } from "@/lib/registro";

export interface EstadoCodigo {
  erro?: string;
}

const CODIGO_ERRADO = "Código incorreto. Confira o app autenticador e tente de novo.";

/** Confere o código de seis dígitos e eleva a sessão para aal2. */
export async function conferirCodigo(
  _anterior: EstadoCodigo,
  dados: FormData,
): Promise<EstadoCodigo> {
  const codigo = String(dados.get("codigo") ?? "").trim();
  if (!codigoValido(codigo)) return { erro: CODIGO_ERRADO };

  const supabase = await clienteServidor();
  const fator = await fatorConfirmado(supabase);

  if (!fator) redirect("/seguranca/autenticador");

  const { data: desafio, error: erroDesafio } = await supabase.auth.mfa.challenge({
    factorId: fator.id,
  });

  if (erroDesafio || !desafio) {
    registrarFalha("mfa.challenge", erroDesafio);
    return { erro: "Não foi possível conferir agora. Tente de novo em instantes." };
  }

  const { error } = await supabase.auth.mfa.verify({
    factorId: fator.id,
    challengeId: desafio.id,
    code: codigo,
  });

  if (error) return { erro: CODIGO_ERRADO };

  // O middleware decide o que vem depois: aparelho aprovado ou /dispositivo.
  redirect("/hoje");
}
