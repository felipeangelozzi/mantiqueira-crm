/**
 * As regras de escrita que o MCP acrescenta por cima das operações.
 *
 * São poucas e todas puras, sem banco e sem Next, para serem testadas
 * sozinhas: é aqui que mora o "não crie repetido" e a escolha da etapa de
 * entrada de um funil.
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { NATUREZAS_FECHADAS, type NaturezaEtapa } from "../rotulos.ts";

/** Etapa que fecha o negócio: finalizado, cancelado, ganho ou perdido. */
export function etapaEhFechada(natureza: string | null | undefined): boolean {
  return !!natureza && NATUREZAS_FECHADAS.includes(natureza as NaturezaEtapa);
}

export function etapaEhDePerda(natureza: string | null | undefined): boolean {
  return natureza === "perdido";
}

export function etapaEhDeGanho(natureza: string | null | undefined): boolean {
  return natureza === "ganho";
}

/**
 * A palavra que confirma o fechamento do negócio pelo MCP.
 *
 * Ganho e Perdido fecham o negócio, gravam `fechado_em` e, em Perdido, o
 * motivo da perda. Orientação em texto não é trava: o modelo pode errar a
 * leitura de uma conversa e mover sozinho. Por isso a ferramenta pede esta
 * palavra, que só existe quando alguém digitou a confirmação.
 */
export const CONFIRMACAO = "confirmo";

/**
 * O que falta confirmar para mover o negócio, ou null quando pode seguir.
 *
 * Etapa aberta nunca pede confirmação: mover entre etapas abertas é o dia a
 * dia do funil, e pedir senha para isso só ensinaria a confirmar no
 * automático.
 */
export function problemaDeConfirmacao(
  natureza: string | null | undefined,
  nomeDaEtapa: string,
  confirmacao: string | null | undefined,
): string | null {
  if (!etapaEhDeGanho(natureza) && !etapaEhDePerda(natureza)) return null;
  if ((confirmacao ?? "").trim().toLocaleLowerCase("pt-BR") === CONFIRMACAO) {
    return null;
  }
  return `Mover para ${nomeDaEtapa} fecha o negócio. Confirme com a pessoa e chame de novo com confirmacao: '${CONFIRMACAO}'.`;
}

export interface EtapaDoFunil {
  id: string;
  nome: string;
  ordem: number;
  natureza: string;
}

/**
 * A etapa de entrada de um funil: a primeira ativa que não fecha o negócio.
 * Congelado não fecha, então conta como aberta.
 *
 * null quando o funil só tem etapa fechada. Criar um negócio já nascendo em
 * Ganho ou Perdido seria pior que não criar: dispara o fechamento e pede
 * motivo de perda sem ninguém ter pedido.
 */
export function primeiraEtapaAberta(
  etapas: readonly EtapaDoFunil[],
): EtapaDoFunil | null {
  const abertas = etapas
    .filter((e) => !etapaEhFechada(e.natureza))
    .sort((a, b) => a.ordem - b.ordem);
  return abertas[0] ?? null;
}

/**
 * O recorte de um negócio de que a regra de repetido precisa. Só isto: quem
 * chama passa a linha inteira da view e recebe a linha inteira de volta.
 */
export interface NegocioComparavel {
  funil_id: string | null;
  aberto: boolean | null;
}

/**
 * O negócio aberto que já existe no mesmo funil, ou null.
 *
 * Na tela, repetido é aviso com link, nunca trava: quem decide é quem está
 * cadastrando. Pelo MCP vale o mesmo, de outro jeito: a ferramenta devolve o
 * que achou, o Claude mostra à pessoa, e só cria com `permitirDuplicado`
 * depois que ela confirma. Fechado não conta: negócio fechado e negócio novo
 * convivem.
 */
export function negocioAbertoRepetido<T extends NegocioComparavel>(
  negocios: readonly T[],
  funilId: string,
): T | null {
  return negocios.find((n) => n.funil_id === funilId && n.aberto) ?? null;
}
