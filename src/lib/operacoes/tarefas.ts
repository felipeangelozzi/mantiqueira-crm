import "server-only";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { dataHoraLocalParaIso } from "@/lib/datas";
import { abrir, type FonteDoCliente, type ResultadoOperacao } from "./comum";

/**
 * Escrita de tarefas e anotações, que no banco são a mesma tabela.
 *
 * Saiu de `src/app/(app)/negocios/acoesTarefa.ts` na etapa 3 do ADM-52, sem
 * mudar nada do que a tela fazia. A anotação é nova: a tela do negócio ainda
 * não tem o botão, e o MCP já registra (ADM-52, etapa 3).
 */

export interface DadosDaTarefa {
  negocioId: string;
  tipo: string;
  titulo: string;
  /** "2026-10-16T09:00", como o input datetime-local manda, no fuso de SP. */
  venceEm: string;
  responsavelId: string | null;
  descricao: string;
}

/** Resultado com o negócio junto, para a casca saber o que revalidar. */
export interface ResultadoDeTarefa extends ResultadoOperacao {
  negocioId?: string | null;
}

export async function criarTarefa(
  dados: DadosDaTarefa,
  fonte?: FonteDoCliente,
): Promise<ResultadoDeTarefa> {
  if (!dados.negocioId) return { erro: "A tarefa precisa estar ligada a um negócio." };
  // Se o tipo existe e está ativo, quem confere é `atividade_preparar`, no banco
  // (tarefa_tipos, desde 19/11/2026). Aqui só se barra o vazio.
  if (!dados.tipo?.trim()) return { erro: "Escolha o tipo da tarefa." };

  const titulo = dados.titulo.trim();
  if (!titulo) return { erro: "Escreva o que precisa ser feito." };

  // O gatilho do banco também exige, com esta mesma frase. Conferir aqui
  // evita a ida à toa e dá o aviso na hora.
  const venceEm = dataHoraLocalParaIso(dados.venceEm);
  if (!venceEm) return { erro: "Informe a data e a hora da tarefa." };

  const { supabase, userId } = await abrir(fonte);

  const { data, error } = await supabase
    .from("atividades")
    .insert({
      negocio_id: dados.negocioId,
      tipo: dados.tipo,
      titulo,
      descricao: dados.descricao.trim() || null,
      vence_em: venceEm,
      // Sem escolha, o responsável é quem está criando, como o gatilho faria.
      responsavel_id: dados.responsavelId ?? userId,
      concluida: false,
      criado_por: userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    registrarFalha("atividades.insert (tarefa)", error);
    return { erro: mensagemDoBanco(error, "Não foi possível criar a tarefa.") };
  }

  return { ok: true, id: data.id, negocioId: dados.negocioId };
}

export async function salvarTarefa(
  id: string,
  dados: DadosDaTarefa,
  fonte?: FonteDoCliente,
): Promise<ResultadoDeTarefa> {
  // Se o tipo existe e está ativo, quem confere é `atividade_preparar`, no banco
  // (tarefa_tipos, desde 19/11/2026). Aqui só se barra o vazio.
  if (!dados.tipo?.trim()) return { erro: "Escolha o tipo da tarefa." };

  const titulo = dados.titulo.trim();
  if (!titulo) return { erro: "Escreva o que precisa ser feito." };

  const venceEm = dataHoraLocalParaIso(dados.venceEm);
  if (!venceEm) return { erro: "Informe a data e a hora da tarefa." };

  const { supabase } = await abrir(fonte);

  const { data, error } = await supabase
    .from("atividades")
    .update({
      tipo: dados.tipo,
      titulo,
      descricao: dados.descricao.trim() || null,
      vence_em: venceEm,
      responsavel_id: dados.responsavelId,
    })
    .eq("id", id)
    .select("id, negocio_id");

  if (error) {
    registrarFalha("atividades.update (tarefa)", error);
    return { erro: mensagemDoBanco(error, "Não foi possível salvar a tarefa.") };
  }
  if (!data?.length) {
    return { erro: "A tarefa não foi encontrada, ou você não pode editá-la." };
  }

  return { ok: true, id, negocioId: data[0].negocio_id };
}

/**
 * Concluir e reabrir usam o mesmo caminho, porque o "Desfazer" dos 5 segundos
 * é só o inverso. `concluida_em` é do gatilho: ele preenche ao concluir e
 * limpa ao reabrir, e por isso não entra no update.
 */
export async function concluirTarefa(
  id: string,
  concluida = true,
  fonte?: FonteDoCliente,
): Promise<ResultadoDeTarefa> {
  const { supabase } = await abrir(fonte);

  const { data, error } = await supabase
    .from("atividades")
    .update({ concluida })
    .eq("id", id)
    .select("id, negocio_id");

  if (error) {
    registrarFalha("atividades.update (concluir)", error);
    return {
      erro: mensagemDoBanco(
        error,
        concluida
          ? "Não foi possível concluir a tarefa."
          : "Não foi possível reabrir a tarefa.",
      ),
    };
  }
  if (!data?.length) {
    return { erro: "A tarefa não foi encontrada, ou você não pode mudá-la." };
  }

  return { ok: true, id, negocioId: data[0].negocio_id };
}

/* ------------------------------------------------------------ Anotação */

/**
 * Anotação num negócio: uma atividade do tipo `nota`, sem data de vencimento,
 * já concluída, porque ela registra o que aconteceu, não o que falta fazer.
 *
 * O título fica nulo de propósito: "Nota" é rótulo de tela, e gravar a
 * palavra no banco deixaria as anotações antigas com o nome velho no dia em
 * que o rótulo mudar (BIBLIA.md, seção 3).
 *
 * A empresa e o contato do negócio vão junto. Sem eles a anotação sumiria da
 * linha do tempo da empresa e da do contato, que leem `atividades` por
 * `empresa_id` e `contato_id`, e a promessa de linha do tempo única (decisão
 * de 14/10/2026) estaria quebrada.
 */
export async function registrarAnotacao(
  negocioId: string,
  texto: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoDeTarefa> {
  if (!negocioId) return { erro: "A anotação precisa estar ligada a um negócio." };

  const descricao = texto.trim();
  if (!descricao) return { erro: "Escreva o que você quer registrar." };

  const { supabase, userId } = await abrir(fonte);

  const { data: negocio, error: erroNegocio } = await supabase
    .from("negocios")
    .select("id, empresa_id, contato_id")
    .eq("id", negocioId)
    .maybeSingle();

  if (erroNegocio) {
    registrarFalha("negocios.select (anotação)", erroNegocio);
    return { erro: "Não foi possível registrar a anotação. Tente de novo em instantes." };
  }
  if (!negocio) {
    return { erro: "O negócio não foi encontrado, ou você não pode acessá-lo." };
  }

  const { data, error } = await supabase
    .from("atividades")
    .insert({
      negocio_id: negocio.id,
      empresa_id: negocio.empresa_id,
      contato_id: negocio.contato_id,
      tipo: "nota",
      titulo: null,
      descricao,
      // Sem `vence_em` não é tarefa: é registro do que já aconteceu.
      vence_em: null,
      concluida: true,
      criado_por: userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    registrarFalha("atividades.insert (anotação)", error);
    return { erro: mensagemDoBanco(error, "Não foi possível registrar a anotação.") };
  }

  return { ok: true, id: data.id, negocioId };
}
