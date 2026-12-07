"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { clienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { passoDoLogin } from "@/lib/mfa";
// A checagem de caminho interno vive em src/lib/retorno.ts, com teste, e é a
// mesma que o middleware usa. Desde o ADM-52 o `de` pode trazer query junto.
import { destinoSeguro } from "@/lib/retorno";

export interface EstadoEntrada {
  erro?: string;
  aviso?: string;
}

const SEM_PROJETO = "O projeto Supabase ainda não está configurado neste ambiente.";

export async function entrar(
  _anterior: EstadoEntrada,
  dados: FormData,
): Promise<EstadoEntrada> {
  if (!supabaseConfigurado()) return { erro: SEM_PROJETO };

  const email = String(dados.get("email") ?? "").trim();
  const senha = String(dados.get("senha") ?? "");

  if (!email) return { erro: "Informe o e-mail da sua conta." };
  if (!senha) return { erro: "Informe a senha." };

  const supabase = await clienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });

  if (error) {
    // A mensagem é a mesma para e-mail errado e senha errada, de propósito.
    return { erro: "E-mail ou senha não conferem." };
  }

  // A senha é só o primeiro fator. O destino depende do que falta para aal2.
  const passo = await passoDoLogin(supabase);

  if (passo === "autenticador") redirect("/seguranca/autenticador");
  if (passo === "codigo") redirect("/entrar/codigo");

  const de = dados.get("de");
  redirect(destinoSeguro(typeof de === "string" ? de : null));
}

export async function enviarLinkDeSenha(
  _anterior: EstadoEntrada,
  dados: FormData,
): Promise<EstadoEntrada> {
  if (!supabaseConfigurado()) return { erro: SEM_PROJETO };

  const email = String(dados.get("email") ?? "").trim();
  if (!email) return { erro: "Informe o e-mail para receber o link." };

  const supabase = await clienteServidor();

  /*
    O link precisa voltar para /auth/confirm, que troca o token por sessão e
    leva a /definir-senha (ADM-59). Sem o `redirectTo` o Supabase manda para a
    Site URL, que é a raiz, e a pessoa cai no login de novo sem entender por
    quê. O endereço sai do host da requisição: HML, produção e a prévia do PR
    mandam cada um para o seu, sem variável de ambiente para esquecer.
  */
  const cabecalhos = await headers();
  const host = cabecalhos.get("x-forwarded-host") ?? cabecalhos.get("host") ?? "";
  const protocolo = cabecalhos.get("x-forwarded-proto") ?? "https";

  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: host ? `${protocolo}://${host}/auth/confirm` : undefined,
  });

  // Resposta igual para e-mail existente ou não, para não revelar quem é membro.
  return { aviso: "Se esse e-mail tiver conta, o link de nova senha chega em instantes." };
}
