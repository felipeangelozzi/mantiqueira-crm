/**
 * Os blocos da tela Hoje, e a área que cada um exige (ADM-66).
 *
 * A tela não decide quem vê o quê: ela percorre esta lista e mostra o que
 * `minhas_permissoes()` permite. É função pura, e por isso dá para testar
 * sem banco e sem tela.
 *
 * Existe para a Hoje crescer sem virar uma pilha de `if`. Quando entrarem
 * agenda, metas ou WhatsApp, cada um é uma linha aqui, com a área que exige,
 * e a tela não muda. Hoje são cinco.
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import type { Area, MotivoAtencao } from "./rotulos.ts";

export type ChaveDoBloco =
  | "recados"
  | "tarefas"
  | "negocios"
  | "parados"
  | "pendencias";

export interface BlocoDaHoje {
  chave: ChaveDoBloco;
  /**
   * A área que o bloco exige, em `visualiza`. `null` quer dizer que todo
   * membro vê: é o caso dos recados, que são comunicação do Super Admin para
   * o time inteiro e não pertencem a área nenhuma.
   */
  area: Area | null;
  titulo: string;
}

/**
 * Na ordem em que aparecem, de cima para baixo. A ordem é a do dia de quem
 * vende: o que a empresa está dizendo, o que eu prometi fazer, o que está
 * esfriando, e só então o que espera em outro lugar.
 *
 * `parados` entrou na ADM-72, depois de `negocios` e recolhido. Negócio
 * parado além do prazo da etapa é dívida acumulada, e não o trabalho de
 * hoje: ele informa, não decide o próximo passo. Exige a mesma área que
 * `negocios`, porque é a mesma `vw_negocios_atencao`.
 */
export const BLOCOS_DA_HOJE: BlocoDaHoje[] = [
  { chave: "recados", area: null, titulo: "Recados" },
  { chave: "tarefas", area: "tarefas", titulo: "Minhas tarefas de hoje" },
  { chave: "negocios", area: "negocios", titulo: "Negócios que pedem atenção" },
  { chave: "parados", area: "negocios", titulo: "Negócios parados" },
  { chave: "pendencias", area: null, titulo: "Esperando você em outras áreas" },
];

/** O que esta pessoa alcança, na ordem da tela. */
export function blocosVisiveis(
  permite: (area: Area) => boolean,
  blocos: readonly BlocoDaHoje[] = BLOCOS_DA_HOJE,
): BlocoDaHoje[] {
  return blocos.filter((b) => b.area === null || permite(b.area));
}

export function temBloco(
  chave: ChaveDoBloco,
  permite: (area: Area) => boolean,
  blocos: readonly BlocoDaHoje[] = BLOCOS_DA_HOJE,
): boolean {
  return blocosVisiveis(permite, blocos).some((b) => b.chave === chave);
}

/* ------------------------------------- Os parados saem do bloco de atenção */

/**
 * Separa o grupo `parado` dos outros motivos (ADM-72).
 *
 * A consulta continua uma só, e a `vw_negocios_atencao` continua mandando os
 * três motivos: o que muda é onde cada um é desenhado. "Sem próximo passo" e
 * "Fecham esta semana" pedem decisão hoje e ficam no bloco de atenção; os
 * parados são dívida acumulada e vão para o bloco recolhido logo abaixo.
 *
 * É função pura, e genérica no formato do grupo, para o teste não precisar
 * do banco nem dos tipos `server-only` das consultas.
 */
export function separarParados<G extends { motivo: MotivoAtencao }>(
  grupos: readonly G[],
): { atencao: G[]; parados: G[] } {
  return {
    atencao: grupos.filter((g) => g.motivo !== "parado"),
    parados: grupos.filter((g) => g.motivo === "parado"),
  };
}

/* ------------------------------------------------- O seletor do Super Admin */

/**
 * De quem é o dia que a tela mostra.
 *
 * São DUAS opções, e não três: "Meu dia", que é o padrão e o que todo mundo
 * vê, e "Dia do time". O filtro por pessoa saiu por decisão do Felipe em
 * 21/10/2026 — quem precisa olhar o trabalho de alguém em particular tem as
 * consultas de Negócios e Tarefas, com filtro de responsável e Excel; na
 * tela Hoje ele virava um terceiro estado para uma pergunta de dois lados.
 *
 * "Dia do time" é só do Super Admin, e o seletor nem aparece para os outros.
 * A escolha fica na URL e vale a sessão: é recorte de leitura, não
 * preferência para guardar.
 */
export type VisaoDoDia = { tipo: "meu" } | { tipo: "time" };

export const VISAO_PADRAO: VisaoDoDia = { tipo: "meu" };

/**
 * Lê o que veio na URL. Quem não é Super Admin cai sempre em "meu", mesmo
 * digitando outra coisa: a tela não é a trava, mas também não ajuda a
 * contornar, e a regra de linha continua decidindo o que cada um alcança.
 *
 * Qualquer valor fora de "time" vira "meu", inclusive um id de pessoa que
 * tenha sobrado num link antigo.
 */
export function lerVisaoDoDia(
  bruto: string | null | undefined,
  superAdmin: boolean,
): VisaoDoDia {
  if (!superAdmin) return VISAO_PADRAO;
  return (bruto ?? "").trim() === "time" ? { tipo: "time" } : VISAO_PADRAO;
}

export function valorDaVisao(visao: VisaoDoDia): string {
  return visao.tipo;
}

/**
 * Por qual responsável filtrar, ou `null` para não filtrar.
 *
 * "Meu dia" é o meu id. "Dia do time" é null: traz todo mundo que a regra de
 * linha deixa, que para o Super Admin é tudo.
 */
export function responsavelDaVisao(
  visao: VisaoDoDia,
  meuId: string | null,
): string | null {
  return visao.tipo === "time" ? null : meuId;
}

/** No dia do time, cada item diz de quem é. No meu, seria repetir meu nome. */
export function mostraDeQuem(visao: VisaoDoDia): boolean {
  return visao.tipo === "time";
}
