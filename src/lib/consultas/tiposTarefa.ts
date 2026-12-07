import "server-only";
import { cache } from "react";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import { resolverCliente, type FonteDoCliente } from "./cliente";
import {
  COR_PADRAO,
  ICONE_PADRAO,
  ordenarTiposDeTarefa,
  tiposAtivos,
  type TipoDeTarefa,
} from "@/lib/tiposTarefa";

/**
 * O carregador único dos tipos de tarefa (19/11/2026).
 *
 * Toda tela que mostra tipo de tarefa — o seletor do negócio, a lista de
 * `/tarefas`, os filtros, a tela Hoje, o kanban, o detalhe do negócio, o
 * Excel e o MCP — lê daqui, e não de uma lista escrita no código. Era essa
 * duplicação que fazia um tipo novo exigir sete alterações.
 *
 * A consulta traz TODOS os tipos, ativos e inativos, porque tarefa antiga de
 * tipo inativo continua precisando de nome e ícone certos. Quem só quer os
 * ativos — os dois seletores de tarefa — chama `tiposDeTarefaAtivos`.
 *
 * `cache` é o da requisição: a mesma página pede os tipos em vários blocos e
 * o banco é consultado uma vez só. Ele vale para o caminho da tela, sem
 * fonte; o MCP passa o cliente do token e, por isso, não entra no cache.
 */

const SELECT = "id, chave, nome, icone, cor, ordem, ativo, sistema";

/** Falhar aqui não pode derrubar a tela: sem tipos, cada tarefa mostra a chave. */
async function carregar(fonte?: FonteDoCliente): Promise<TipoDeTarefa[]> {
  if (!supabaseConfigurado()) return [];

  try {
    const supabase = await resolverCliente(fonte);

    const { data, error } = await supabase
      .from("tarefa_tipos")
      .select(SELECT)
      .order("ordem", { ascending: true })
      .order("nome", { ascending: true });

    if (error) {
      registrarFalha("tarefa_tipos.select", error);
      return [];
    }

    return ordenarTiposDeTarefa(
      (data ?? []).map((t) => ({
        id: t.id,
        chave: t.chave,
        nome: t.nome,
        icone: t.icone || ICONE_PADRAO,
        cor: t.cor || COR_PADRAO,
        ordem: t.ordem ?? 0,
        ativo: t.ativo,
        sistema: t.sistema,
      })),
    );
  } catch (erro) {
    registrarFalha("getTiposTarefa", erro);
    return [];
  }
}

const daTela = cache(() => carregar());

/**
 * Todos os tipos, ativos e inativos, na ordem do cadastro.
 *
 * É o que listas, filtros, histórico e Excel usam: tarefa gravada com tipo
 * que depois foi inativado continua com o nome e o ícone certos.
 */
export async function getTiposTarefa(
  fonte?: FonteDoCliente,
): Promise<TipoDeTarefa[]> {
  return fonte ? carregar(fonte) : daTela();
}

/** Só os ativos: é o que os seletores de criar e editar tarefa oferecem. */
export async function tiposDeTarefaAtivos(
  fonte?: FonteDoCliente,
): Promise<TipoDeTarefa[]> {
  return tiposAtivos(await getTiposTarefa(fonte));
}

/** Um tipo pela chave, para quem precisa conferir antes de gravar. */
export async function tipoDeTarefaPorChave(
  chave: string,
  fonte?: FonteDoCliente,
): Promise<TipoDeTarefa | null> {
  const tipos = await getTiposTarefa(fonte);
  return tipos.find((t) => t.chave === chave) ?? null;
}
