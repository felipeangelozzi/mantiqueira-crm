import "server-only";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { QUALIDADE_EMAIL, SEGMENTO_EMPRESA } from "@/lib/rotulos";
import {
  chaveDoNome,
  nomeRepetido,
  problemaDaLista,
  type CriteriosDaLista,
} from "@/lib/listas";
import { abrir, type ClienteOrbita, type FonteDoCliente, type ResultadoOperacao } from "./comum";

/**
 * Escrita de listas de prospecção.
 *
 * Saiu de `src/app/(app)/listas/acoes.ts` na ADM-62, pelo mesmo motivo de
 * sempre: o MCP passou a criar e editar lista, e a regra não pode existir em
 * dois lugares. A tela chama daqui, o MCP chama daqui, e quem valida é a
 * função pura de `src/lib/listas.ts`, que também roda no navegador para o
 * botão saber se pode ficar ligado.
 *
 * Nada aqui apaga lista. Lista sai de circulação por `inativarLista`, como
 * todo o resto do sistema.
 */

const GENERICO = "Não foi possível salvar a lista. Tente de novo em instantes.";

export interface DadosDaLista {
  nome: string;
  teste: boolean;
  segmentos: string[];
  lotes: string[];
  qualidades: string[];
  scoreMinimo: number | null;
}

/** Só aceita valores que existem no banco, para filtro não virar texto livre. */
export function limparDados(dados: DadosDaLista): DadosDaLista {
  const score =
    dados.scoreMinimo == null || Number.isNaN(dados.scoreMinimo)
      ? null
      : Math.min(100, Math.max(0, Math.round(dados.scoreMinimo)));

  return {
    nome: (dados.nome ?? "").trim(),
    teste: !!dados.teste,
    segmentos: (dados.segmentos ?? []).filter((s) => s in SEGMENTO_EMPRESA),
    lotes: (dados.lotes ?? []).map((l) => l.trim()).filter(Boolean),
    qualidades: (dados.qualidades ?? []).filter((q) => q in QUALIDADE_EMAIL),
    scoreMinimo: score,
  };
}

function criteriosDe(dados: DadosDaLista): CriteriosDaLista {
  return {
    segmentos: dados.segmentos,
    lotes: dados.lotes,
    qualidades: dados.qualidades,
    scoreMinimo: dados.scoreMinimo,
  };
}

/**
 * Quantos contatos estão incluídos à mão nesta lista. Exclusão não conta: o
 * que importa para "a lista resolve alguém?" é quem entra.
 */
async function contarIncluidos(
  supabase: ClienteOrbita,
  listaId: string,
): Promise<number> {
  const { count, error } = await supabase
    .from("lista_contatos_manuais")
    .select("contato_id", { count: "exact", head: true })
    .eq("lista_id", listaId)
    .eq("tipo", "incluido");

  if (error) {
    registrarFalha("lista_contatos_manuais.count", error);
    return 0;
  }
  return count ?? 0;
}

/**
 * Já existe outra lista ativa com este nome?
 *
 * O índice único parcial do banco é a trava final, mas ele devolve erro de
 * constraint, que não é texto para pessoa. Esta conferência existe para a
 * mensagem sair no campo, com o nome dentro.
 */
async function nomeJaUsado(
  supabase: ClienteOrbita,
  nome: string,
  ignorarId: string | null,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("listas")
    .select("id, nome")
    .eq("ativa", true);

  if (error) {
    registrarFalha("listas.select (nome repetido)", error);
    return false;
  }

  const chave = chaveDoNome(nome);
  return (data ?? []).some((l) => l.id !== ignorarId && chaveDoNome(l.nome) === chave);
}

/** Cria a lista. Sem critério e sem contato à mão, não cria. */
export async function criarLista(
  dados: DadosDaLista,
  fonte?: FonteDoCliente,
  manuaisPrevistos = 0,
): Promise<ResultadoOperacao> {
  const limpos = limparDados(dados);

  // A linha precisa existir antes dos contatos à mão, por causa da chave
  // estrangeira. Pela tela isso quer dizer que criar exige critério, e a
  // lista só à mão se monta em dois passos. Pelo MCP os contatos vêm na
  // mesma chamada, e `manuaisPrevistos` é quantos vão entrar logo depois —
  // sem isso a regra recusaria uma lista à mão perfeitamente válida.
  const problema = problemaDaLista({
    nome: limpos.nome,
    teste: limpos.teste,
    criterios: criteriosDe(limpos),
    manuaisIncluidos: manuaisPrevistos,
  });
  if (problema) return { erro: problema };

  try {
    const { supabase } = await abrir(fonte);

    if (await nomeJaUsado(supabase, limpos.nome, null)) {
      return { erro: nomeRepetido(limpos.nome) };
    }

    const { data, error } = await supabase
      .from("listas")
      .insert({
        nome: limpos.nome,
        teste: limpos.teste,
        segmentos: limpos.segmentos,
        lotes: limpos.lotes,
        qualidades: limpos.qualidades,
        score_minimo: limpos.scoreMinimo,
      })
      .select("id")
      .single();

    if (error || !data) {
      registrarFalha("listas.insert", error);
      return { erro: mensagemDoBanco(error, GENERICO) };
    }

    return { ok: true, id: data.id };
  } catch (erro) {
    registrarFalha("criarLista", erro);
    return { erro: GENERICO };
  }
}

/**
 * Atualiza a lista. Diferente da criação, aqui os contatos à mão já podem
 * existir, e uma lista só à mão é válida: tira todos os critérios e fica
 * valendo quem foi posto na unha.
 */
export async function atualizarLista(
  listaId: string,
  dados: DadosDaLista,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  const limpos = limparDados(dados);

  try {
    const { supabase } = await abrir(fonte);

    const incluidos = await contarIncluidos(supabase, listaId);

    const problema = problemaDaLista({
      nome: limpos.nome,
      teste: limpos.teste,
      criterios: criteriosDe(limpos),
      manuaisIncluidos: incluidos,
    });
    if (problema) return { erro: problema };

    if (await nomeJaUsado(supabase, limpos.nome, listaId)) {
      return { erro: nomeRepetido(limpos.nome) };
    }

    const { data, error } = await supabase
      .from("listas")
      .update({
        nome: limpos.nome,
        teste: limpos.teste,
        segmentos: limpos.segmentos,
        lotes: limpos.lotes,
        qualidades: limpos.qualidades,
        score_minimo: limpos.scoreMinimo,
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", listaId)
      .select("id");

    if (error) {
      registrarFalha("listas.update", error);
      return { erro: mensagemDoBanco(error, GENERICO) };
    }
    if (!data?.length) {
      return { erro: "A lista não foi encontrada, ou você não pode editá-la." };
    }

    return { ok: true, id: listaId };
  } catch (erro) {
    registrarFalha("atualizarLista", erro);
    return { erro: GENERICO };
  }
}

/* ------------------------------------------------- Tirar de circulação */

/** As sequências ativas que usam esta lista. Vazio quando dá para inativar. */
export async function sequenciasAtivasDaLista(
  supabase: ClienteOrbita,
  listaId: string,
): Promise<{ id: string; nome: string }[]> {
  const { data, error } = await supabase
    .from("sequencias")
    .select("id, nome, status")
    .eq("lista_id", listaId)
    .eq("status", "ativa");

  if (error) {
    registrarFalha("sequencias.select (uso da lista)", error);
    return [];
  }
  return (data ?? []).map((s) => ({ id: s.id, nome: s.nome }));
}

/**
 * Tira a lista de circulação.
 *
 * Sequência ativa segura a inativação, e é de propósito: a lista é viva, e
 * tirar o chão de uma sequência que está mandando e-mail agora seria o tipo
 * de surpresa que ninguém consegue desfazer. O recado diz quais são, para a
 * pessoa saber o que resolver.
 */
export async function inativarLista(
  listaId: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao & { sequencias?: { id: string; nome: string }[] }> {
  try {
    const { supabase, userId } = await abrir(fonte);

    const ativas = await sequenciasAtivasDaLista(supabase, listaId);
    if (ativas.length) {
      const nomes = ativas.map((s) => `"${s.nome}"`).join(", ");
      return {
        erro: `Esta lista está em uso por ${ativas.length === 1 ? "a sequência ativa" : "sequências ativas"} ${nomes}. Tire a lista da sequência antes de inativar.`,
        sequencias: ativas,
      };
    }

    const { data, error } = await supabase
      .from("listas")
      .update({
        ativa: false,
        inativada_em: new Date().toISOString(),
        inativada_por: userId,
      })
      .eq("id", listaId)
      .select("id");

    if (error) {
      registrarFalha("listas.update (inativar)", error);
      return { erro: mensagemDoBanco(error, "Não foi possível inativar a lista.") };
    }
    if (!data?.length) {
      return { erro: "A lista não foi encontrada, ou você não pode editá-la." };
    }

    return { ok: true, id: listaId };
  } catch (erro) {
    registrarFalha("inativarLista", erro);
    return { erro: "Não foi possível inativar a lista." };
  }
}

/**
 * Devolve a lista à circulação. O nome volta a disputar o índice único das
 * ativas, então reativar pode esbarrar num nome que foi usado nesse meio
 * tempo — e aí a mensagem diz isso.
 */
export async function reativarLista(
  listaId: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  try {
    const { supabase } = await abrir(fonte);

    const { data: lista, error: erroLer } = await supabase
      .from("listas")
      .select("nome")
      .eq("id", listaId)
      .maybeSingle();

    if (erroLer) {
      registrarFalha("listas.select (reativar)", erroLer);
      return { erro: "Não foi possível reativar a lista." };
    }
    if (!lista) {
      return { erro: "A lista não foi encontrada, ou você não pode editá-la." };
    }

    if (await nomeJaUsado(supabase, lista.nome, listaId)) {
      return { erro: nomeRepetido(lista.nome) };
    }

    const { data, error } = await supabase
      .from("listas")
      .update({ ativa: true, inativada_em: null, inativada_por: null })
      .eq("id", listaId)
      .select("id");

    if (error) {
      registrarFalha("listas.update (reativar)", error);
      return { erro: mensagemDoBanco(error, "Não foi possível reativar a lista.") };
    }
    if (!data?.length) {
      return { erro: "A lista não foi encontrada, ou você não pode editá-la." };
    }

    return { ok: true, id: listaId };
  } catch (erro) {
    registrarFalha("reativarLista", erro);
    return { erro: "Não foi possível reativar a lista." };
  }
}

/* ---------------------------------------------------- Contatos à mão */

async function gravarManual(
  listaId: string,
  contatoId: string,
  tipo: "incluido" | "excluido",
  motivo: string | null,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  try {
    const { supabase } = await abrir(fonte);

    const { error } = await supabase
      .from("lista_contatos_manuais")
      .upsert(
        { lista_id: listaId, contato_id: contatoId, tipo, motivo },
        { onConflict: "lista_id,contato_id" },
      );

    if (error) {
      registrarFalha("lista_contatos_manuais.upsert", error);
      return { erro: GENERICO };
    }

    return { ok: true, id: listaId };
  } catch (erro) {
    registrarFalha("gravarManual", erro);
    return { erro: GENERICO };
  }
}

/** Entra na lista mesmo sem bater nos filtros. */
export async function incluirContato(
  listaId: string,
  contatoId: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  return gravarManual(listaId, contatoId, "incluido", null, fonte);
}

/** Bate nos filtros, mas fica fora desta lista. */
export async function excluirContato(
  listaId: string,
  contatoId: string,
  motivo?: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  return gravarManual(listaId, contatoId, "excluido", motivo?.trim() || null, fonte);
}

/**
 * Desfaz o ajuste à mão: o contato volta a seguir só os filtros.
 *
 * Tirar o último incluído de uma lista sem critério deixaria a lista sem
 * ninguém, que é o estado que esta rodada inteira existe para evitar. Então
 * a conferência é a mesma do salvar.
 */
export async function desfazerManual(
  listaId: string,
  contatoId: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  try {
    const { supabase } = await abrir(fonte);

    const { data: lista, error: erroLer } = await supabase
      .from("listas")
      .select("nome, teste, segmentos, lotes, qualidades, score_minimo")
      .eq("id", listaId)
      .maybeSingle();

    if (erroLer || !lista) {
      registrarFalha("listas.select (desfazer manual)", erroLer);
      return { erro: GENERICO };
    }

    const { data: atual } = await supabase
      .from("lista_contatos_manuais")
      .select("tipo")
      .eq("lista_id", listaId)
      .eq("contato_id", contatoId)
      .maybeSingle();

    if (atual?.tipo === "incluido") {
      const incluidos = await contarIncluidos(supabase, listaId);
      const problema = problemaDaLista({
        nome: lista.nome,
        teste: lista.teste,
        criterios: {
          segmentos: lista.segmentos ?? [],
          lotes: lista.lotes ?? [],
          qualidades: lista.qualidades ?? [],
          scoreMinimo: lista.score_minimo,
        },
        manuaisIncluidos: incluidos - 1,
      });
      if (problema) return { erro: problema };
    }

    const { error } = await supabase
      .from("lista_contatos_manuais")
      .delete()
      .eq("lista_id", listaId)
      .eq("contato_id", contatoId);

    if (error) {
      registrarFalha("lista_contatos_manuais.delete", error);
      return { erro: GENERICO };
    }

    return { ok: true, id: listaId };
  } catch (erro) {
    registrarFalha("desfazerManual", erro);
    return { erro: GENERICO };
  }
}
