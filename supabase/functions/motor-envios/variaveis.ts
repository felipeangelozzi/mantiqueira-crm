/**
 * Renderização do toque: variáveis, assunto e rodapé.
 *
 * O editor usa `src/lib/sequencia.ts` e o motor usa este arquivo. São dois
 * mundos (Next e Deno) que não compartilham build, então o código é o mesmo em
 * dois lugares de propósito. `src/lib/testes/motor-variaveis.test.ts` roda os
 * mesmos casos nos dois e quebra se um lado mudar sozinho.
 *
 * Sem Deno aqui dentro: o arquivo precisa continuar importável pelo teste do
 * Node.
 */

export interface ContatoDoEnvio {
  nome?: string | null;
  sobrenome?: string | null;
  empresa?: string | null;
  cargo?: string | null;
}

/** {Nome} é o primeiro nome: a primeira palavra do campo nome. */
export function primeiroNome(nome: string | null | undefined): string {
  return (nome ?? "").trim().split(/\s+/)[0] ?? "";
}

const PADRAO = /\{(Nome|Empresa|Cargo)\}/g;

/** Troca {Nome}, {Empresa} e {Cargo}. Variável sem valor fica como está. */
export function aplicarVariaveis(
  texto: string,
  contato: ContatoDoEnvio | null | undefined,
): string {
  return (texto ?? "").replace(PADRAO, (inteiro, chave: string) => {
    if (!contato) return inteiro;
    if (chave === "Nome") return primeiroNome(contato.nome) || inteiro;
    if (chave === "Empresa") return (contato.empresa ?? "").trim() || inteiro;
    return (contato.cargo ?? "").trim() || inteiro;
  });
}

/**
 * Assunto do e-mail que vai sair. Em "resposta" o assunto é o do e-mail
 * anterior com "Re: " na frente, sem empilhar "Re:" quando já existe.
 */
export function assuntoDoEnvio(
  tipoEnvio: string,
  assuntoDaEtapa: string,
  assuntoAnterior: string | null | undefined,
  contato?: ContatoDoEnvio | null,
): string {
  if (tipoEnvio !== "resposta") {
    return aplicarVariaveis(assuntoDaEtapa ?? "", contato).trim();
  }

  const anterior = aplicarVariaveis(assuntoAnterior ?? "", contato).trim();
  if (!anterior) return "Re:";
  return /^re:\s*/i.test(anterior) ? anterior : `Re: ${anterior}`;
}

/**
 * Última linha de todo e-mail. No lugar de um link de descadastro, que dá cara
 * de disparo em massa, o e-mail convida a responder. Qualquer resposta para a
 * sequência, e quem pede para sair o Felipe descadastra pelo botão da tela
 * Hoje (BIBLIA.md, seção 3, decisão de 14/10/2026).
 *
 * É a mesma constante no motor e na prévia do editor: uma frase só.
 */
export const RODAPE_RESPOSTA =
  "Se não fizer sentido para você, é só me responder e eu não envio mais.";

/** Corpo em texto puro com o rodapé fixo: assinatura e o convite a responder. */
export function montarCorpo(entrada: {
  corpo: string;
  contato?: ContatoDoEnvio | null;
  assinatura?: string | null;
}): string {
  const corpo = aplicarVariaveis(entrada.corpo ?? "", entrada.contato);
  const assinatura = (entrada.assinatura ?? "").trim();

  return `${corpo}\n\n--\n${assinatura}\n\n${RODAPE_RESPOSTA}`;
}
