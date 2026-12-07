/**
 * Regras das contas de envio (ADM-44).
 *
 * Cada comercial envia do próprio Gmail. Tudo aqui é função pura, para a
 * tela, o servidor, o MCP e os testes usarem exatamente a mesma conta.
 *
 * Quem decide de verdade continua sendo o banco: `pode_usar_conta_envio()`,
 * o gatilho de `sequencias` e as policies de `contas_envio`. Isto é a leitura
 * da mesma regra, para esconder o que a pessoa não alcança e explicar por quê
 * antes de ela esbarrar num erro. Esconder não é proteger.
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import type { Permissoes } from "./permissoes.ts";

/**
 * O que qualquer tela precisa saber de uma conta de envio. Reflete
 * `contas_envio`, e é estrutural de propósito: a consulta entrega a linha do
 * banco, o teste entrega um objeto de mentira, e as duas servem.
 */
export interface ContaDeEnvio {
  id: string;
  email: string;
  nome_remetente: string;
  assinatura?: string | null;
  ativa: boolean;
  limite_diario: number;
  vault_secret_id: string | null;
  envios_pausados_em?: string | null;
  user_id: string | null;
}

/**
 * Em que pé está uma conta. A ordem importa: a primeira que bate é a que a
 * tela mostra, porque mostrar dois problemas de uma vez não ajuda a resolver
 * nenhum (heurística 8).
 */
export type SituacaoDaConta =
  /** Sem segredo no Vault: o token caiu ou nunca houve. */
  | "desconectada"
  /** A pessoa tirou a conta do ar. */
  | "desativada"
  /** Conectada, mas segurando os envios de hoje. */
  | "pausada"
  | "conectada";

/** "Conectada" é conta com segredo no Vault (BOT-SEQUENCIAS, seção 6). */
export function contaConectada(conta: ContaDeEnvio | null | undefined): boolean {
  return !!conta && conta.ativa && !!conta.vault_secret_id;
}

export function situacaoDaConta(conta: ContaDeEnvio): SituacaoDaConta {
  if (!conta.vault_secret_id) return "desconectada";
  if (!conta.ativa) return "desativada";
  if (conta.envios_pausados_em) return "pausada";
  return "conectada";
}

/** Só conta conectada e sem pausa manda e-mail hoje. */
export function contaEnvia(conta: ContaDeEnvio): boolean {
  return situacaoDaConta(conta) === "conectada";
}

/* ------------------------------------------------- Quem usa qual conta */

/**
 * A decisão 2 do Felipe: cada pessoa só enxerga as PRÓPRIAS contas no
 * seletor da sequência; o Super Admin enxerga todas.
 *
 * O espelho de `pode_usar_conta_envio()` no banco, com uma diferença de
 * propósito: sequência sem conta (`null`) passa, porque rascunho que ainda
 * não escolheu não é erro.
 */
export function podeUsarConta(
  conta: ContaDeEnvio | null | undefined,
  permissoes: Permissoes,
  meuUserId: string | null | undefined,
): boolean {
  if (!conta) return true;
  if (permissoes.superAdmin) return true;
  return !!meuUserId && conta.user_id === meuUserId;
}

/** Uma conta como o seletor do editor a mostra. */
export interface OpcaoDeConta {
  id: string;
  email: string;
  /** Quem é o dono, quando não sou eu. Null quando a conta é minha. */
  donoNome: string | null;
  conectada: boolean;
  /** Pode ser escolhida agora. Falso na conta de outra pessoa. */
  selecionavel: boolean;
}

/**
 * As contas que entram no seletor da sequência.
 *
 * A CONTA JÁ ESCOLHIDA ENTRA SEMPRE, mesmo quando não é desta pessoa e mesmo
 * inativa. Um Super Admin pode ter apontado a sequência para a conta de
 * alguém; se ela sumisse do seletor, abrir o editor e salvar apagaria a conta
 * da sequência sem ninguém pedir, e o envio pararia sem motivo visível. Ela
 * entra marcada com o dono e fora de alcance: dá para ver, não dá para
 * escolher de novo depois de trocar.
 */
export function opcoesDeConta(
  contas: ContaDeEnvio[],
  {
    permissoes,
    meuUserId,
    contaAtualId,
    nomeDoDono,
  }: {
    permissoes: Permissoes;
    meuUserId: string | null | undefined;
    contaAtualId?: string | null;
    /** user_id → nome, para dizer de quem é a conta. */
    nomeDoDono?: Record<string, string>;
  },
): OpcaoDeConta[] {
  return contas
    .filter((conta) => {
      if (conta.id === contaAtualId) return true;
      if (!podeUsarConta(conta, permissoes, meuUserId)) return false;
      // Conta desativada não some da sequência que já a usa (acima), mas
      // também não é oferecida para uma escolha nova.
      return conta.ativa;
    })
    .map((conta) => {
      const minha = !!meuUserId && conta.user_id === meuUserId;
      return {
        id: conta.id,
        email: conta.email,
        donoNome: minha
          ? null
          : (conta.user_id ? nomeDoDono?.[conta.user_id] : null) ?? "outra pessoa",
        conectada: contaConectada(conta),
        selecionavel: podeUsarConta(conta, permissoes, meuUserId),
      };
    })
    .sort((a, b) => a.email.localeCompare(b.email, "pt-BR"));
}

/* --------------------------------------------------------- Limite diário */

/** O limite de 40 vale POR CONTA (decisão 3 do Felipe). */
export const LIMITE_DIARIO_PADRAO = 40;

export function limiteAtingido(enviadosHoje: number, limiteDiario: number): boolean {
  return limiteDiario > 0 && enviadosHoje >= limiteDiario;
}

/** Quantos ainda cabem hoje nesta conta. Nunca negativo. */
export function quantosAindaCabem(
  enviadosHoje: number,
  limiteDiario: number,
): number {
  return Math.max(0, limiteDiario - enviadosHoje);
}

/* ------------------------------------------- A conferência do e-mail */

/**
 * A decisão 1 do Felipe: o e-mail da conta do Google tem de ser o mesmo com
 * que a pessoa entra no sistema, sem diferenciar maiúsculas.
 *
 * A trava de verdade está na Edge Function e em `conectar_conta_gmail()`, no
 * banco. Esta função existe para o teste provar a regra sem subir nada, e
 * para a tela explicar antes de a pessoa ir ao Google.
 */
export function emailDaContaConfere(
  emailDoGoogle: string | null | undefined,
  emailDoMembro: string | null | undefined,
): boolean {
  const google = (emailDoGoogle ?? "").trim().toLowerCase();
  const membro = (emailDoMembro ?? "").trim().toLowerCase();
  return google !== "" && google === membro;
}

/* ------------------------------------------------ Mensagens de retorno */

/**
 * O que a Edge Function respondeu virando frase de gente.
 *
 * Ela devolve código, não texto de tela: não conhece o vocabulário do
 * produto e não deveria. A tradução mora aqui, perto de quem mostra (regra
 * de texto da Bíblia, seção 6, e heurística 9). Mesmo desenho do convite de
 * membro, em `configuracoes/acessos/acoes.ts`.
 */
export function mensagemDoRetornoDoGmail(
  motivo: string,
  { contaDoGoogle, meuEmail }: { contaDoGoogle?: string; meuEmail?: string } = {},
): string {
  switch (motivo) {
    case "email_diferente":
      return `Essa conta Google não é a sua${contaDoGoogle ? ` (${contaDoGoogle})` : ""}. Entre de novo com ${meuEmail ?? "o seu e-mail do CRM Mantiqueira"}, o mesmo e-mail do seu login no CRM Mantiqueira.`;
    case "recusado":
      return "A conexão foi cancelada na tela do Google. Nada mudou.";
    case "sem_refresh":
      return "O Google não devolveu a autorização completa. Tente de novo e confirme o acesso na tela dele.";
    case "estado_invalido":
      return "Esse pedido de conexão expirou. Comece de novo pelo botão Conectar Gmail.";
    case "nao_e_membro":
      return "Só quem é membro do CRM Mantiqueira pode conectar um Gmail.";
    case "sem_sessao":
      return "Sua sessão expirou. Entre de novo e tente outra vez.";
    default:
      return "Não foi possível conectar o Gmail. Tente de novo em instantes.";
  }
}

/** A faixa verde de quem acabou de voltar do Google. */
export function mensagemDeSucessoDoGmail(
  resultado: string,
  contaDoGoogle?: string,
): string | null {
  const conta = contaDoGoogle ?? "a sua conta";
  if (resultado === "conectado") {
    return `Gmail conectado. Suas sequências já podem enviar por ${conta}.`;
  }
  if (resultado === "reconectado") {
    return `Gmail reconectado. Os envios voltam a sair por ${conta}.`;
  }
  return null;
}
