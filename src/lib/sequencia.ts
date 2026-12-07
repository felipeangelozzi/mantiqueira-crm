/**
 * Regras do funil de etapas de uma sequência. Tudo aqui é função pura, para o
 * editor, a prévia e os testes usarem exatamente a mesma conta.
 * Ver docs/discovery/bot-sequencias.md, seção 3, e docs/design/BOT-SEQUENCIAS.md, 4.3.
 */

// O rodapé do e-mail é escrito pelo motor. A prévia do editor e o "Ver
// e-mail" da tela Hoje mostram a mesma frase, importada daqui, para a
// prévia nunca prometer um texto diferente do que sai.
export { RODAPE_RESPOSTA } from "../../supabase/functions/motor-envios/variaveis.ts";

export type TipoEnvio = "novo" | "resposta";

/** O que o editor precisa saber de uma etapa. Reflete sequencia_passos. */
export interface EtapaDoFunil {
  ordem: number;
  espera_dias: number;
  assunto: string;
  corpo: string;
  tipo_envio: string;
}

/**
 * Dia de cada etapa: a soma das esperas até ela. A etapa 1 entra no dia em que
 * o contato entra na lista, então é sempre o dia 0.
 */
export function diasAcumulados(etapas: Pick<EtapaDoFunil, "espera_dias">[]): number[] {
  let soma = 0;
  return etapas.map((etapa, i) => {
    if (i === 0) return 0;
    soma += Math.max(0, etapa.espera_dias ?? 0);
    return soma;
  });
}

/** Quantos dias úteis a sequência inteira leva. */
export function duracaoEmDias(etapas: Pick<EtapaDoFunil, "espera_dias">[]): number {
  const dias = diasAcumulados(etapas);
  return dias.length ? dias[dias.length - 1] : 0;
}

/**
 * "E-mail anterior" é a etapa de novo e-mail mais recente antes desta. Uma
 * resposta depois de outra resposta continua no assunto do mesmo novo e-mail.
 */
export function assuntoAnterior(
  etapas: Pick<EtapaDoFunil, "assunto" | "tipo_envio">[],
  indice: number,
): string {
  for (let i = Math.min(indice, etapas.length) - 1; i >= 0; i--) {
    if (ehNovoEmail(etapas[i], i)) return etapas[i].assunto ?? "";
  }
  return "";
}

/** A etapa 1 é sempre novo e-mail, mesmo que o banco diga outra coisa. */
export function ehNovoEmail(
  etapa: Pick<EtapaDoFunil, "tipo_envio">,
  indice: number,
): boolean {
  return indice === 0 || etapa.tipo_envio !== "resposta";
}

/**
 * O assunto que a tela mostra. Em resposta ao anterior o banco guarda "", e a
 * tela monta "Re: <assunto do e-mail anterior>".
 */
export function assuntoExibido(
  etapas: Pick<EtapaDoFunil, "assunto" | "tipo_envio">[],
  indice: number,
): string {
  const etapa = etapas[indice];
  if (!etapa) return "";
  if (ehNovoEmail(etapa, indice)) return etapa.assunto ?? "";
  const anterior = assuntoAnterior(etapas, indice);
  return anterior ? `Re: ${anterior}` : "Re:";
}

/* ----------------------------------------------------------- Variáveis */

export const VARIAVEIS = [
  { chave: "Nome", rotulo: "Nome" },
  { chave: "Empresa", rotulo: "Empresa" },
  { chave: "Cargo", rotulo: "Cargo" },
] as const;

export type ChaveVariavel = (typeof VARIAVEIS)[number]["chave"];

export interface ContatoDaPrevia {
  nome?: string | null;
  sobrenome?: string | null;
  empresa?: string | null;
  cargo?: string | null;
  email?: string | null;
}

/** {Nome} é o primeiro nome, como no handoff. */
export function primeiroNome(nome: string | null | undefined): string {
  return (nome ?? "").trim().split(/\s+/)[0] ?? "";
}

export function valorDaVariavel(
  chave: ChaveVariavel,
  contato: ContatoDaPrevia | null | undefined,
): string {
  if (!contato) return "";
  if (chave === "Nome") return primeiroNome(contato.nome);
  if (chave === "Empresa") return (contato.empresa ?? "").trim();
  return (contato.cargo ?? "").trim();
}

const PADRAO = /\{(Nome|Empresa|Cargo)\}/g;

export function aplicarVariaveis(
  texto: string,
  contato: ContatoDaPrevia | null | undefined,
): string {
  return (texto ?? "").replace(PADRAO, (inteiro, chave: ChaveVariavel) => {
    const valor = valorDaVariavel(chave, contato);
    return valor || inteiro;
  });
}

/**
 * Variáveis usadas no texto que esse contato não preenche. O editor mostra
 * "Variável vazia: nome" e a fila do dia entra desmarcada por causa disso.
 */
export function variaveisVazias(
  texto: string,
  contato: ContatoDaPrevia | null | undefined,
): string[] {
  const vazias = new Set<string>();
  for (const achado of (texto ?? "").matchAll(PADRAO)) {
    const chave = achado[1] as ChaveVariavel;
    if (!valorDaVariavel(chave, contato)) vazias.add(chave.toLowerCase());
  }
  return [...vazias];
}

/** Todas as variáveis vazias de uma etapa, olhando assunto e corpo. */
export function variaveisVaziasDaEtapa(
  etapa: Pick<EtapaDoFunil, "assunto" | "corpo">,
  contato: ContatoDaPrevia | null | undefined,
): string[] {
  const vazias = new Set([
    ...variaveisVazias(etapa.assunto ?? "", contato),
    ...variaveisVazias(etapa.corpo ?? "", contato),
  ]);
  return [...vazias];
}

/* -------------------------------------------------------- Ordem e regras */

/**
 * Renumera as etapas de 1 a N sem buracos e garante que a etapa 1 é novo
 * e-mail. Usado depois de inserir ou remover um cartão.
 */
export function renumerar<T extends { ordem: number; tipo_envio: string }>(
  etapas: T[],
): T[] {
  return etapas.map((etapa, i) => ({
    ...etapa,
    ordem: i + 1,
    tipo_envio: i === 0 ? "novo" : etapa.tipo_envio,
  }));
}

/** O que falta para poder ativar. Vazio quer dizer que dá para ativar. */
export function motivosParaNaoAtivar(entrada: {
  temLista: boolean;
  temContaConectada: boolean;
  etapas: Pick<EtapaDoFunil, "assunto" | "corpo" | "tipo_envio">[];
}): string[] {
  const motivos: string[] = [];

  if (!entrada.temLista) motivos.push("Escolha uma lista.");
  if (!entrada.temContaConectada) motivos.push("Conecte uma conta de envio.");
  if (!entrada.etapas.length) motivos.push("Adicione pelo menos uma etapa.");

  entrada.etapas.forEach((etapa, i) => {
    const precisaAssunto = ehNovoEmail(etapa, i);
    if (precisaAssunto && !(etapa.assunto ?? "").trim()) {
      motivos.push(`A etapa ${i + 1} está sem assunto.`);
    }
    if (!(etapa.corpo ?? "").trim()) {
      motivos.push(`A etapa ${i + 1} está sem corpo.`);
    }
  });

  return motivos;
}

/**
 * Rascunho que nunca teve inscrição não tem o que acompanhar: a tela principal
 * dele é o editor. Ver docs/design/BOT-SEQUENCIAS.md, seção 4.3.
 */
export function abreNoEditor(status: string, inscritos: number): boolean {
  return status === "rascunho" && inscritos === 0;
}

/* ----------------------------------------------------------------- Funil */

/** Limite por coluna. Acima disso a tela manda para a Lista. */
export const MAX_POR_COLUNA = 200;

/** O mínimo que o funil precisa saber de uma inscrição. */
export interface InscricaoNoFunil {
  id: string;
  status: string;
  passo_atual: number;
  proximo_envio_em?: string | null;
  ultimo_envio_em?: string | null;
}

export interface ColunaDoFunil<T> {
  /** "toque-1", "respondeu", "erro". */
  chave: string;
  titulo: string;
  /** Número da etapa, só nas colunas de toque. */
  etapa: number | null;
  /** Verdadeiro na coluna do último toque, que também mostra quem concluiu. */
  ultima: boolean;
  cartoes: T[];
  /** Total antes do corte de MAX_POR_COLUNA. */
  total: number;
}

/** Quem não aparece no funil: ainda não recebeu nada, saiu ou descadastrou. */
export function entraNoFunil(inscricao: InscricaoNoFunil): boolean {
  if (inscricao.status === "descadastrou" || inscricao.status === "cancelada") {
    return false;
  }
  if (inscricao.status === "respondeu" || inscricao.status === "erro") return true;
  return inscricao.passo_atual > 0;
}

/**
 * Monta as colunas: uma por toque, mais Respondeu e Erro.
 *
 * Entra na coluna N quem já recebeu o toque N e espera o próximo. A coluna do
 * último toque também recebe quem concluiu, senão ela ficaria sempre vazia.
 * Ver docs/design/BOT-SEQUENCIAS.md, seção 4.3.
 */
export function montarFunil<T extends InscricaoNoFunil>(
  etapas: Pick<EtapaDoFunil, "assunto" | "tipo_envio">[],
  inscricoes: T[],
  respondidoEm: Record<string, string> = {},
): ColunaDoFunil<T>[] {
  const visiveis = inscricoes.filter(entraNoFunil);
  const ultima = etapas.length;

  const colunas: ColunaDoFunil<T>[] = etapas.map((_, i) => {
    const numero = i + 1;
    const ehUltima = numero === ultima;
    const assunto = assuntoExibido(etapas, i);

    const cartoes = visiveis.filter((inscricao) => {
      if (inscricao.passo_atual !== numero) return false;
      if (inscricao.status === "ativa" || inscricao.status === "pausada") return true;
      return ehUltima && inscricao.status === "concluida";
    });

    // Quem sai antes aparece antes. Sem data prevista, vai para o fim.
    cartoes.sort((a, b) =>
      (a.proximo_envio_em ?? "9999").localeCompare(b.proximo_envio_em ?? "9999"),
    );

    return {
      chave: `toque-${numero}`,
      titulo: `Toque ${numero} · ${assunto || "sem assunto"}`,
      etapa: numero,
      ultima: ehUltima,
      cartoes,
      total: cartoes.length,
    };
  });

  const responderam = visiveis
    .filter((i) => i.status === "respondeu")
    .sort((a, b) =>
      (respondidoEm[b.id] ?? b.ultimo_envio_em ?? "").localeCompare(
        respondidoEm[a.id] ?? a.ultimo_envio_em ?? "",
      ),
    );

  const comErro = visiveis.filter((i) => i.status === "erro");

  colunas.push(
    {
      chave: "respondeu",
      titulo: "Respondeu",
      etapa: null,
      ultima: false,
      cartoes: responderam,
      total: responderam.length,
    },
    {
      chave: "erro",
      titulo: "Erro",
      etapa: null,
      ultima: false,
      cartoes: comErro,
      total: comErro.length,
    },
  );

  // O corte vale por coluna: o resto continua visível na Lista.
  return colunas.map((coluna) => ({
    ...coluna,
    cartoes: coluna.cartoes.slice(0, MAX_POR_COLUNA),
  }));
}

/**
 * O que o banco espera receber: em resposta ao anterior o assunto vai como "",
 * porque a coluna é NOT NULL e o texto real é montado na hora do envio.
 */
export function assuntoParaGravar(
  etapa: Pick<EtapaDoFunil, "assunto" | "tipo_envio">,
  indice: number,
): string {
  return ehNovoEmail(etapa, indice) ? (etapa.assunto ?? "").trim() : "";
}
