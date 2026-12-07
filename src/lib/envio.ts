/**
 * Tipos e regras do estado de envio. Fica fora de estadoEnvio.ts porque a barra
 * lateral e o cabeçalho são componentes de cliente: eles podem ler o formato,
 * mas não a consulta, que é "server-only".
 *
 * DESDE A ADM-44 ISTO É "A MINHA CONTA", não "a conta do sistema". Cada
 * comercial envia do próprio Gmail, então o chip do cabeçalho, o cartão da
 * barra lateral e as faixas globais falam da conta de quem está olhando. O
 * Super Admin vê, além da dele, o resumo de todas (`time`).
 */

export type SituacaoEnvio =
  /** Faltam as variáveis de ambiente: nada a dizer sobre envio. */
  | "sem_supabase"
  /** O perfil não alcança Sequências: envio não é assunto desta pessoa. */
  | "sem_acesso"
  /** A pessoa ainda não conectou o Gmail dela. */
  | "sem_conta"
  /** Conta com vault_secret_id nulo: o token caiu. */
  | "desconectado"
  /** A pessoa tirou a própria conta do ar. */
  | "desativado"
  | "conectado"
  /** A consulta falhou. A tela precisa dizer, não fingir que está tudo bem. */
  | "erro";

/** O panorama que só o Super Admin vê. */
export interface ResumoDoTime {
  contas: number;
  conectadas: number;
  /** Ativas e sem token: são as que precisam de alguém. */
  desconectadas: number;
  enviadosHoje: number;
  /** A soma dos limites das contas que enviam hoje. */
  limiteTotal: number;
}

export interface EstadoEnvio {
  situacao: SituacaoEnvio;
  /** Id da conta de quem está olhando, para as ações da tela. */
  contaId: string | null;
  /** E-mail da minha conta de envio, para o chip do topo. */
  emailRemetente: string | null;
  nomeRemetente: string | null;
  enviadosHoje: number;
  limiteDiario: number;
  /** enviadosHoje >= limiteDiario, com limite maior que zero. */
  limiteAtingido: boolean;
  /** A pessoa segurou os envios dela hoje. */
  pausado: boolean;
  /** Só para Super Admin. Null para todo mundo mais. */
  time: ResumoDoTime | null;
}

export function envioVazio(situacao: SituacaoEnvio): EstadoEnvio {
  return {
    situacao,
    contaId: null,
    emailRemetente: null,
    nomeRemetente: null,
    enviadosHoje: 0,
    limiteDiario: 0,
    limiteAtingido: false,
    pausado: false,
    time: null,
  };
}

/** Só mostramos o cartão de envio da barra lateral quando há conta de verdade. */
export function temContaDeEnvio(envio: EstadoEnvio) {
  return (
    envio.situacao === "conectado" ||
    envio.situacao === "desconectado" ||
    envio.situacao === "desativado"
  );
}

/**
 * Se as faixas e o chip de envio aparecem para esta pessoa.
 *
 * Antes da ADM-44 elas apareciam para todo membro, e isso já estava errado
 * desde a ADM-64: quem não alcança Sequências via "Gmail desconectado" no
 * topo de todas as telas, sobre uma função que ela nem abre, e sem nada que
 * pudesse fazer a respeito (Bíblia, seção 2, e heurística 8).
 */
export function envioInteressa(envio: EstadoEnvio) {
  return envio.situacao !== "sem_acesso" && envio.situacao !== "sem_supabase";
}
