/**
 * As regras de uma lista de prospecção: o que é critério, o que conta como
 * lista vazia, o que a lista de teste pode ter e o que impede de salvar.
 *
 * Tudo aqui é função pura, sem Supabase e sem Next, porque os três lados
 * precisam das mesmas regras: o editor desabilita o botão com o motivo à
 * vista, a ação de servidor confere de novo, e o MCP recusa igual. A trava
 * final é `lista_membros` no banco, que desde 21/10/2026 devolve só os
 * contatos incluídos à mão quando a lista não tem critério nenhum.
 *
 * O que motivou este arquivo: até 20/10/2026 critério vazio valia como "sem
 * filtro", e lista sem critério devolvia a base inteira. Duas listas foram
 * criadas assim em produção, sem ninguém pedir.
 */

/** Os quatro critérios de uma lista. Nome e contatos à mão ficam de fora. */
export interface CriteriosDaLista {
  segmentos: string[];
  lotes: string[];
  qualidades: string[];
  scoreMinimo: number | null;
}

/**
 * A lista tem ao menos um critério?
 *
 * É a pergunta que separa "entra quem bate no filtro" de "entra só quem eu
 * puser". Vazia nos quatro quer dizer que ninguém entra pelo filtro — nunca
 * que todo mundo entra.
 */
export function temCriterio(c: CriteriosDaLista): boolean {
  return (
    (c.segmentos?.length ?? 0) > 0 ||
    (c.lotes?.length ?? 0) > 0 ||
    (c.qualidades?.length ?? 0) > 0 ||
    c.scoreMinimo != null
  );
}

/**
 * O nome como ele é comparado para achar repetido: sem espaço nas pontas e
 * sem diferença de maiúscula. É a mesma chave do índice único parcial do
 * banco, `lower(trim(nome)) where ativa`, e as duas precisam continuar iguais.
 */
export function chaveDoNome(nome: string): string {
  return (nome ?? "").trim().toLocaleLowerCase("pt-BR");
}

export interface ListaParaValidar {
  nome: string;
  /** Lista de teste: cada dia de espera vira 15 minutos, e não aceita critério. */
  teste: boolean;
  criterios: CriteriosDaLista;
  /**
   * Quantos contatos foram **incluídos** à mão. Exclusão não conta: lista só
   * com exclusões continua sem ninguém dentro.
   */
  manuaisIncluidos: number;
}

/**
 * O estado vazio da prévia: o fato no título, o próximo passo no texto.
 * Aprovado pelo PO em 20/10/2026.
 */
export function previaVazia(teste: boolean): { titulo: string; texto: string } {
  return {
    titulo: "Nenhum contato nesta lista",
    texto: teste
      ? "Adicione os contatos à mão. A lista de teste não usa critérios."
      : "Escolha ao menos um critério ou adicione contatos à mão.",
  };
}

/**
 * O que impede esta lista de ser salva, ou null quando está tudo certo.
 *
 * Uma lista precisa de nome e de alguma forma de alguém entrar nela: um
 * critério, ou pelo menos um contato incluído à mão. Sem nenhum dos dois ela
 * não é "a base inteira" nem "quase pronta": é uma lista que não resolve
 * ninguém, e que uma sequência poderia pegar achando que resolve.
 *
 * A lista de teste não é exceção, e ainda tem uma regra a mais: ela não
 * aceita critério. Até 20/10/2026 a flag ignorava os filtros em silêncio;
 * agora a trava é explícita, porque lista de teste com critério faria
 * prospect de verdade receber a sequência inteira em uma hora.
 *
 * O texto muda conforme o caso. Mandar "escolha ao menos um critério" numa
 * tela onde o critério está desabilitado seria recado que não resolve.
 */
export function problemaDaLista(lista: ListaParaValidar): string | null {
  if (!(lista.nome ?? "").trim()) return "Dê um nome para a lista.";

  if (lista.teste && temCriterio(lista.criterios)) {
    return "A lista de teste não usa critérios. Tire os critérios ou desmarque a lista de teste.";
  }

  if (lista.manuaisIncluidos < 1 && !temCriterio(lista.criterios)) {
    return lista.teste
      ? "Para salvar, adicione ao menos um contato."
      : "Para salvar, escolha ao menos um critério ou adicione um contato.";
  }

  return null;
}

/**
 * A mesma recusa, no texto que o MCP devolve. Lá não há botão desabilitado
 * com o motivo ao lado: a frase precisa dizer o problema e a saída sozinha.
 */
export function problemaDaListaNoMcp(lista: ListaParaValidar): string | null {
  const problema = problemaDaLista(lista);
  if (!problema) return null;

  if (lista.manuaisIncluidos < 1 && !temCriterio(lista.criterios) && !lista.teste) {
    return "Lista sem critério e sem contatos não pode ser salva. Escolha ao menos um critério ou adicione um contato.";
  }

  return problema;
}

/** A recusa de nome repetido, com o nome dentro para não restar dúvida. */
export function nomeRepetido(nome: string): string {
  return `Já existe uma lista ativa chamada "${nome.trim()}". Escolha outro nome.`;
}
