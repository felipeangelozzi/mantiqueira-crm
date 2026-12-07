import "server-only";
import { abrir, type FonteDoCliente, type ResultadoOperacao } from "./comum";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { registrarFalha } from "@/lib/registro";
import { validarTipoDeTarefa, type TipoDigitado } from "@/lib/tiposTarefa";

/**
 * Escrita dos tipos de tarefa (19/11/2026).
 *
 * Quem decide é o banco: a policy de `tarefa_tipos` só aceita quem tem
 * `pode_editar_configuracao()`, a chave não muda depois de criada, tipo de
 * sistema não é excluído e tipo que já tem tarefa também não — nesse caso o
 * gatilho levanta a mensagem pronta, pedindo para inativar, e a tela repete
 * exatamente o que o banco disse.
 *
 * Fica FORA do MCP, por decisão do Felipe em 19/11/2026: criar, editar e
 * excluir tipo é configuração, e configuração continua só nas telas (mesma
 * regra de 16/10/2026, em docs/discovery/mcp.md). O MCP só lê, por
 * `listar_tipos_tarefa`.
 */

const SEM_PERMISSAO =
  "Seu perfil não edita as configurações. Peça o acesso a quem administra o sistema.";

/** A chave não entra: o banco a gera a partir do nome e não deixa mudar. */
function paraOBanco(tipo: TipoDigitado) {
  return { nome: tipo.nome, icone: tipo.icone, cor: tipo.cor };
}

export async function criarTipoDeTarefa(
  digitado: TipoDigitado,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  const validacao = validarTipoDeTarefa(digitado);
  if (!validacao.ok) return { erro: validacao.erro };

  try {
    const { supabase, userId } = await abrir(fonte);

    // O tipo novo nasce no fim da lista, e não no meio dela: quem cria espera
    // encontrá-lo embaixo, e reordenar é um clique depois.
    const { data: ultimo } = await supabase
      .from("tarefa_tipos")
      .select("ordem")
      .order("ordem", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data, error } = await supabase
      .from("tarefa_tipos")
      .insert({
        ...paraOBanco(validacao.tipo),
        // Vazia de propósito: `tarefa_tipos_guarda` gera a chave a partir do
        // nome. A coluna é NOT NULL sem padrão, por isso o tipo gerado a exige.
        chave: "",
        ordem: (ultimo?.ordem ?? 0) + 1,
        criado_por: userId,
      })
      .select("id")
      .single();

    if (error || !data) {
      registrarFalha("tarefa_tipos.insert", error);
      return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
    }
    return { ok: true, id: data.id };
  } catch (erro) {
    registrarFalha("criarTipoDeTarefa", erro);
    return { erro: "Não foi possível criar o tipo. Tente de novo em instantes." };
  }
}

export async function salvarTipoDeTarefa(
  id: string,
  digitado: TipoDigitado,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  const validacao = validarTipoDeTarefa(digitado);
  if (!validacao.ok) return { erro: validacao.erro };

  try {
    const { supabase } = await abrir(fonte);

    const { data, error } = await supabase
      .from("tarefa_tipos")
      .update(paraOBanco(validacao.tipo))
      .eq("id", id)
      .select("id");

    if (error) {
      registrarFalha("tarefa_tipos.update", error);
      return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
    }
    if (!data?.length) return { erro: SEM_PERMISSAO };

    return { ok: true, id };
  } catch (erro) {
    registrarFalha("salvarTipoDeTarefa", erro);
    return { erro: "Não foi possível salvar o tipo. Tente de novo em instantes." };
  }
}

/**
 * Inativar e reativar. Inativar é o caminho normal: o tipo some dos seletores
 * de tarefa nova e continua com nome e ícone nas tarefas antigas
 * (BIBLIA.md, seção 3).
 */
export async function ativarTipoDeTarefa(
  id: string,
  ativo: boolean,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  try {
    const { supabase } = await abrir(fonte);

    const { data, error } = await supabase
      .from("tarefa_tipos")
      .update({ ativo })
      .eq("id", id)
      .select("id");

    if (error) {
      registrarFalha("tarefa_tipos.update (ativo)", error);
      return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
    }
    if (!data?.length) return { erro: SEM_PERMISSAO };

    return { ok: true, id };
  } catch (erro) {
    registrarFalha("ativarTipoDeTarefa", erro);
    return { erro: "Não foi possível mudar o tipo. Tente de novo em instantes." };
  }
}

/**
 * Excluir de verdade, e não inativar.
 *
 * Só existe para o tipo que foi criado por engano e nunca foi usado: o banco
 * recusa tipo de sistema e tipo que já tem tarefa, e nesse segundo caso a
 * mensagem dele já pede para inativar. A tela mostra essa mensagem e oferece
 * o botão de inativar ali mesmo, em vez de inventar outro texto.
 */
export async function excluirTipoDeTarefa(
  id: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  try {
    const { supabase } = await abrir(fonte);

    const { data, error } = await supabase
      .from("tarefa_tipos")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) {
      registrarFalha("tarefa_tipos.delete", error);
      return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
    }
    if (!data?.length) return { erro: SEM_PERMISSAO };

    return { ok: true, id };
  } catch (erro) {
    registrarFalha("excluirTipoDeTarefa", erro);
    return { erro: "Não foi possível excluir o tipo. Tente de novo em instantes." };
  }
}

/**
 * Troca a ordem de dois tipos, como as setas da tela pedem. Dois updates, no
 * mesmo molde das etapas e dos funis: a lista é curta e o banco não tem
 * restrição de unicidade em `ordem`, então não há um instante inválido.
 */
export async function trocarOrdemDosTipos(
  a: { id: string; ordem: number },
  b: { id: string; ordem: number },
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  try {
    const { supabase } = await abrir(fonte);

    const primeiro = await supabase
      .from("tarefa_tipos")
      .update({ ordem: b.ordem })
      .eq("id", a.id)
      .select("id");

    if (primeiro.error) {
      registrarFalha("tarefa_tipos.update (ordem)", primeiro.error);
      return { erro: mensagemDoBanco(primeiro.error, SEM_PERMISSAO) };
    }
    if (!primeiro.data?.length) return { erro: SEM_PERMISSAO };

    const segundo = await supabase
      .from("tarefa_tipos")
      .update({ ordem: a.ordem })
      .eq("id", b.id)
      .select("id");

    if (segundo.error) {
      registrarFalha("tarefa_tipos.update (ordem)", segundo.error);
      return { erro: mensagemDoBanco(segundo.error, SEM_PERMISSAO) };
    }

    return { ok: true };
  } catch (erro) {
    registrarFalha("trocarOrdemDosTipos", erro);
    return { erro: "Não foi possível mudar a ordem. Tente de novo em instantes." };
  }
}
