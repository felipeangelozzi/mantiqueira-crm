/**
 * Convite de membro (ADM-59).
 *
 * Tudo aqui é função pura e vale nos dois lados: a tela avisa na hora e a ação
 * de servidor confere de novo, porque a tela pode ser contornada. A Edge
 * Function `convidar-membro` confere uma terceira vez, com a chave de serviço,
 * porque é ela quem tem poder para criar usuário.
 *
 * O que NÃO está aqui, de propósito: a criação da linha em `membros`. Quem faz
 * isso é o gatilho `t_convite_para_membro`, em `auth.users`, desde antes desta
 * rodada. Repetir a regra no app daria duas fontes da verdade, e a do banco é
 * a que vale mesmo quando o usuário nasce pelo painel do Supabase.
 */

// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { emailValido } from "./inscricao.ts";

/**
 * Os dois papéis de `membros.papel`.
 *
 * OBSOLETOS desde 21/10/2026 (ADM-64): o convite passa a pedir um PERFIL, e
 * é ele que decide o acesso. A lista fica aqui enquanto a coluna existir no
 * banco, e ainda é o que o teste antigo guarda.
 */
export const PAPEIS = ["comercial", "admin"] as const;
export type Papel = (typeof PAPEIS)[number];

/** @deprecated Ver PAPEIS. */
export const PAPEL_PADRAO: Papel = "comercial";

export function papelValido(valor: unknown): valor is Papel {
  return typeof valor === "string" && (PAPEIS as readonly string[]).includes(valor);
}

/** Id de perfil, que é o que o convite passa a carregar. */
export function perfilValido(valor: unknown): valor is string {
  return typeof valor === "string" && valor.trim().length > 0;
}

/**
 * E-mail sempre em minúsculas, e sem espaço nas pontas.
 *
 * `convites.email` é a chave que o gatilho casa com `auth.users.email`, e o
 * Supabase guarda o e-mail em minúsculas. Convidar "Felipe@..." e o gatilho
 * procurar "felipe@..." seria um convite que nunca vira membro — e o sintoma
 * apareceria só depois, como "entrei e o sistema diz que não sou membro".
 */
export function normalizarEmail(bruto: string | null | undefined): string {
  return (bruto ?? "").trim().toLowerCase();
}

export interface ConviteDigitado {
  nome: string;
  email: string;
  /** Id do perfil que a pessoa recebe ao entrar (ADM-64). */
  perfilId: string;
}

export type ValidacaoDoConvite =
  | { ok: true; convite: { nome: string; email: string; perfilId: string } }
  | { ok: false; erro: string };

/**
 * O que a tela e a ação conferem antes de chamar a Edge Function.
 *
 * O nome é obrigatório porque é ele que vai para `membros.nome` pelo gatilho:
 * sem nome, a barra lateral mostra o e-mail, e a lista de membros vira uma
 * coluna de endereços.
 */
export function validarConvite(digitado: ConviteDigitado): ValidacaoDoConvite {
  const nome = (digitado.nome ?? "").trim();
  const email = normalizarEmail(digitado.email);
  const perfilId = (digitado.perfilId ?? "").trim();

  if (!nome) return { ok: false, erro: "Informe o nome de quem você está convidando." };
  if (!email) return { ok: false, erro: "Informe o e-mail." };
  if (!emailValido(email)) return { ok: false, erro: "Esse e-mail não parece válido." };
  // Sem perfil a pessoa entraria sem alcançar nada, e o sintoma só apareceria
  // no primeiro acesso dela. Escolher é obrigatório.
  if (!perfilValido(perfilId)) return { ok: false, erro: "Escolha o perfil." };

  return { ok: true, convite: { nome, email, perfilId } };
}

/* ------------------------------------------------------ Lista da tela */

export interface MembroDaLista {
  userId: string;
  email: string;
  nome: string | null;
  papel: string;
}

export interface ConviteDaLista {
  email: string;
  nome: string | null;
  papel: string;
  criadoEm: string;
}

/**
 * Convite pendente é o que ainda não virou membro.
 *
 * A tabela `convites` não é limpa quando a pessoa entra: o gatilho lê a linha
 * e a deixa onde está. Então "pendente" não é uma coluna, é a ausência de um
 * membro com o mesmo e-mail — e é assim que a tela decide o que mostrar.
 */
export function convitesPendentes(
  convites: readonly ConviteDaLista[],
  membros: readonly MembroDaLista[],
): ConviteDaLista[] {
  const jaEntraram = new Set(membros.map((m) => normalizarEmail(m.email)));
  return convites.filter((c) => !jaEntraram.has(normalizarEmail(c.email)));
}

/** O nome que a lista mostra. Sem nome, o e-mail, como na barra lateral. */
export function nomeNaLista(quem: { nome: string | null; email: string }): string {
  return quem.nome?.trim() || quem.email;
}
