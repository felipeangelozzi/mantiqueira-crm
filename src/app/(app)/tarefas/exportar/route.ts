import { acessoAtual } from "@/lib/acesso";
import { tarefasParaExportar } from "@/lib/consultas/tarefas";
import { formatarDataHora } from "@/lib/datas";
import { lerFiltrosTarefas } from "@/lib/filtros";
import { respostaXlsx } from "@/lib/planilha";
import { getTiposTarefa } from "@/lib/consultas/tiposTarefa";
import { nomeDoTipo } from "@/lib/tiposTarefa";
import {
  NATUREZA_ETAPA,
  SITUACAO_TAREFA,
  rotuloDe,
  situacaoDaTarefa,
} from "@/lib/rotulos";

/** Exportar Excel da consulta de Tarefas: leva o que está filtrado. */
export async function GET(requisicao: Request) {
  const filtros = lerFiltrosTarefas(new URL(requisicao.url).searchParams);

  // "Minhas tarefas" na URL vira o id de quem pediu a planilha.
  const acesso = await acessoAtual();
  const meuId = acesso.situacao === "ok" ? acesso.membro.userId : null;

  // Todos os tipos: a planilha é histórico e leva também os inativos.
  const [resultado, tiposDeTarefa] = await Promise.all([
    tarefasParaExportar(filtros, meuId),
    getTiposTarefa(),
  ]);

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  return respostaXlsx("tarefas", {
    aba: "Tarefas",
    cabecalho: [
      "Tipo",
      "Tarefa",
      "Descrição",
      "Negócio",
      "Funil",
      "Etapa",
      "Natureza",
      "Empresa",
      "Contato",
      "Responsável",
      "Vence em",
      "Situação",
      "RAP do negócio",
      "Único do negócio",
      "Mensal do negócio",
    ],
    linhas: resultado.dados.map((t) => [
      nomeDoTipo(tiposDeTarefa, t.tipo),
      t.titulo,
      t.descricao,
      t.negocio_titulo,
      t.funil_nome,
      t.etapa_nome,
      rotuloDe(NATUREZA_ETAPA, t.natureza, ""),
      t.empresa_nome,
      t.contato_nome,
      t.responsavel_nome,
      t.vence_em ? formatarDataHora(t.vence_em) : "",
      SITUACAO_TAREFA[situacaoDaTarefa(t)].rotulo,
      t.rap ?? 0,
      t.valor_setup ?? 0,
      t.valor_mensal ?? 0,
    ]),
  });
}
