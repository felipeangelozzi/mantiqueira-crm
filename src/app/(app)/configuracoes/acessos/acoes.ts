"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { clienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import { validarConvite } from "@/lib/convite";
import {
  criarPerfil,
  definirSuperAdmin,
  duplicarPerfil,
  editarPerfil,
  inativarPerfil,
  trocarPerfilDoMembro,
} from "@/lib/operacoes/perfis";
import { AREAS } from "@/lib/rotulos";

/**
 * As ações de Configurações > Acessos (ADM-64).
 *
 * Cascas finas, como as outras do sistema: a regra mora em
 * `src/lib/operacoes/perfis.ts` e, antes dela, nas policies e nas funções do
 * banco. Aqui só se lê o formulário, se chama a operação e se recarrega a
 * tela.
 */

const CAMINHO = "/configuracoes/acessos";

export interface EstadoConvite {
  erro?: string;
  aviso?: string;
}

export interface EstadoAcesso {
  erro?: string;
  aviso?: string;
}

const GENERICO = "Não foi possível enviar o convite. Tente de novo em instantes.";

/**
 * O erro da Edge Function virando frase de gente.
 *
 * A função responde com código, não com texto de tela: ela não conhece o
 * vocabulário do produto e não deveria. A tradução mora aqui, perto de quem
 * mostra (regra de texto da Bíblia, seção 6, e heurística 9).
 */
function mensagemDoErro(codigo: string, email: string): string {
  switch (codigo) {
    case "ja_e_membro":
      return "Esse e-mail já é membro.";
    case "conta_ja_existe":
      return `${email} já tem conta no sistema, e o e-mail de convite não pôde ser reenviado. O convite ficou registrado: se a pessoa entrar, o acesso é criado. Se precisar, peça para ela usar "Esqueci a senha".`;
    case "nao_e_super_admin":
    case "nao_e_admin":
    case "nao_e_membro":
      return "Só um Super Admin pode convidar.";
    case "email_invalido":
      return "Esse e-mail não parece válido.";
    case "perfil_invalido":
    case "papel_invalido":
      return "Escolha o perfil.";
    case "nome_vazio":
      return "Informe o nome de quem você está convidando.";
    case "falha_no_envio":
      return "O convite foi registrado, mas o e-mail não saiu. Tente reenviar em instantes.";
    default:
      return GENERICO;
  }
}

/**
 * Convida alguém, ou reenvia o convite de quem ainda não entrou.
 *
 * São a MESMA operação: a Edge Function regrava a linha em `convites` e manda
 * o e-mail de novo. Separar em duas ações daria dois caminhos para a mesma
 * regra, e a segunda envelheceria sem ninguém perceber.
 *
 * Quem confere o acesso de verdade é a Edge Function, pelo banco. Esconder o
 * botão de quem não é Super Admin é cortesia com a tela, não proteção.
 */
export async function convidarMembro(
  _anterior: EstadoConvite,
  dados: FormData,
): Promise<EstadoConvite> {
  if (!supabaseConfigurado()) {
    return { erro: "O projeto Supabase ainda não está configurado neste ambiente." };
  }

  const validacao = validarConvite({
    nome: String(dados.get("nome") ?? ""),
    email: String(dados.get("email") ?? ""),
    perfilId: String(dados.get("perfilId") ?? ""),
  });

  if (!validacao.ok) return { erro: validacao.erro };
  const { nome, email, perfilId } = validacao.convite;

  const reenvio = String(dados.get("reenvio") ?? "") === "1";

  try {
    const supabase = await clienteServidor();

    /*
      A SESSÃO DE QUEM CLICOU vai junto.

      `functions.invoke` manda o token do usuário no Authorization, e é com
      ele que a função descobre quem está pedindo. Sem isso ela teria de
      confiar no corpo da requisição, e aí qualquer um se diria Super Admin.
    */
    const { data, error } = await supabase.functions.invoke<{
      ok?: boolean;
      erro?: string;
    }>("convidar-membro", {
      body: { nome, email, perfilId },
    });

    /*
      `invoke` trata qualquer status fora de 2xx como erro e NÃO entrega o
      corpo em `data` — o motivo fica dentro do `FunctionsHttpError`, no
      `context`, que é a resposta crua. Sem ler daí, "já é membro" (409)
      chegaria à tela como o erro genérico.
    */
    if (error) {
      const resposta = (error as { context?: Response }).context;
      let codigo = "";
      if (resposta && typeof resposta.json === "function") {
        try {
          const corpo = (await resposta.json()) as { erro?: string };
          codigo = corpo.erro ?? "";
        } catch {
          /* resposta sem JSON: fica o genérico */
        }
      }

      if (!codigo) registrarFalha("convidar-membro", error);
      return { erro: mensagemDoErro(codigo, email) };
    }

    if (data && data.ok !== true) {
      return { erro: mensagemDoErro(data.erro ?? "", email) };
    }

    revalidatePath(CAMINHO);
    return {
      aviso: reenvio
        ? `Convite reenviado para ${email}.`
        : `Convite enviado para ${email}.`,
    };
  } catch (erro) {
    registrarFalha("convidarMembro", erro);
    return { erro: GENERICO };
  }
}

/* --------------------------------------------------------- Trocar perfil */

export async function trocarPerfil(
  _anterior: EstadoAcesso,
  dados: FormData,
): Promise<EstadoAcesso> {
  const userId = String(dados.get("userId") ?? "");
  const perfilId = String(dados.get("perfilId") ?? "");

  const resultado = await trocarPerfilDoMembro(userId, perfilId || null);
  if (resultado.erro) return { erro: resultado.erro };

  revalidatePath(CAMINHO);
  return { aviso: "Perfil trocado. O acesso muda no próximo clique da pessoa." };
}

/* ----------------------------------------------------------- Super Admin */

export async function alternarSuperAdmin(
  _anterior: EstadoAcesso,
  dados: FormData,
): Promise<EstadoAcesso> {
  const userId = String(dados.get("userId") ?? "");
  const promover = String(dados.get("promover") ?? "") === "1";

  const resultado = await definirSuperAdmin(userId, promover);
  if (resultado.erro) return { erro: resultado.erro };

  revalidatePath(CAMINHO);
  return {
    aviso: promover
      ? "Agora esta pessoa é Super Admin."
      : "Esta pessoa deixou de ser Super Admin.",
  };
}

/* --------------------------------------------------------------- Perfis */

/** Lê a matriz do formulário: um campo por área, chamado `area_<chave>`. */
function matrizDoFormulario(dados: FormData): Record<string, string> {
  const matriz: Record<string, string> = {};
  for (const area of AREAS) {
    const valor = dados.get(`area_${area}`);
    if (typeof valor === "string") matriz[area] = valor;
  }
  return matriz;
}

export interface EstadoPerfil {
  erro?: string;
  aviso?: string;
}

/**
 * Salva o perfil, criando ou editando. Em sucesso volta para a lista com o
 * recado: o acesso só muda no próximo clique de cada pessoa, porque a tela
 * dela já foi montada com as permissões antigas.
 */
export async function salvarPerfil(
  _anterior: EstadoPerfil,
  dados: FormData,
): Promise<EstadoPerfil> {
  const id = String(dados.get("id") ?? "").trim();
  const digitado = {
    nome: String(dados.get("nome") ?? ""),
    descricao: String(dados.get("descricao") ?? ""),
    matriz: matrizDoFormulario(dados),
    aprovarPropostas: String(dados.get("aprovarPropostas") ?? "") === "1",
  };

  const resultado = id
    ? await editarPerfil(id, digitado)
    : await criarPerfil(digitado);

  if (resultado.erro) return { erro: resultado.erro };

  revalidatePath(CAMINHO);
  revalidatePath(`${CAMINHO}/perfis/${resultado.id}`);
  redirect(`${CAMINHO}?aba=perfis&salvo=1`);
}

export async function duplicar(
  _anterior: EstadoPerfil,
  dados: FormData,
): Promise<EstadoPerfil> {
  const id = String(dados.get("id") ?? "");
  const resultado = await duplicarPerfil(id);
  if (resultado.erro) return { erro: resultado.erro };

  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}/perfis/${resultado.id}`);
}

export async function alternarAtivoDoPerfil(
  _anterior: EstadoPerfil,
  dados: FormData,
): Promise<EstadoPerfil> {
  const id = String(dados.get("id") ?? "");
  const ativar = String(dados.get("ativar") ?? "") === "1";

  const resultado = await inativarPerfil(id, ativar);
  if (resultado.erro) return { erro: resultado.erro };

  revalidatePath(CAMINHO);
  return {
    aviso: ativar
      ? "Perfil de volta à circulação."
      : "Perfil fora de circulação. Ninguém usava.",
  };
}
