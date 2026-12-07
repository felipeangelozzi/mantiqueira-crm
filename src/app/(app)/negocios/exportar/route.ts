import { acessoAtual } from "@/lib/acesso";
import { negociosParaExportar } from "@/lib/consultas/negocios";
import {
  camposDoFunil,
  negociosComValor,
  valoresExibidosDeVarios,
} from "@/lib/consultas/campos";
import { formatarData, formatarDataHora } from "@/lib/datas";
import { lerFiltrosNegocios } from "@/lib/filtros";
import { respostaXlsx } from "@/lib/planilha";
import { NATUREZA_ETAPA, rotuloDe } from "@/lib/rotulos";
import { getTiposTarefa } from "@/lib/consultas/tiposTarefa";
import { nomeDoTipo } from "@/lib/tiposTarefa";

const FIXAS = [
  "Negócio",
  "Funil",
  "Etapa",
  "Natureza",
  "Situação",
  "Empresa",
  "Contato",
  "E-mail do contato",
  "Responsável",
  "RAP",
  "RAP cliente",
  "RAP adquirente",
  "Único",
  "Mensal",
  "Anual",
  "Produtos",
  "Previsão",
  "Dias na etapa",
  "Próxima tarefa",
  "Tipo da próxima tarefa",
  "Vence em",
  "Tarefas vencidas",
  "Motivo da perda",
  "Observação da perda",
  "Criado em",
];

/**
 * Exportar Excel da consulta de Negócios: leva o que está filtrado, mais uma
 * coluna por campo ativo do funil escolhido, com o cabeçalho "Etapa · Campo"
 * (critério 26). Sem funil no filtro não há colunas dinâmicas: com vários
 * funis juntos, a planilha viraria uma parede de colunas vazias.
 */
export async function GET(requisicao: Request) {
  const filtros = lerFiltrosNegocios(new URL(requisicao.url).searchParams);

  // "Meus negócios" na URL vira o id de quem pediu a planilha.
  const acesso = await acessoAtual();
  const meuId = acesso.situacao === "ok" ? acesso.membro.userId : null;

  const [campos, idsDoCampo, tiposDeTarefa] = await Promise.all([
    filtros.funil ? camposDoFunil(filtros.funil) : Promise.resolve([]),
    filtros.campo && filtros.campoValor
      ? negociosComValorDoFiltro(filtros.campo, filtros.campoValor)
      : Promise.resolve(null),
    // O tipo da próxima tarefa vem de `tarefa_tipos`, inclusive os inativos.
    getTiposTarefa(),
  ]);

  const resultado = await negociosParaExportar(filtros, meuId, idsDoCampo);

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  const linhas = resultado.dados;
  // O valor já formatado vem da view, que resolve data, Sim/Não e anexo.
  const valores = campos.length
    ? await valoresExibidosDeVarios(
        linhas.map((n) => n.id).filter((v): v is string => !!v),
      )
    : new Map<string, Map<string, string>>();

  return respostaXlsx("negocios", {
    aba: "Negócios",
    cabecalho: [...FIXAS, ...campos.map((c) => `${c.etapa_nome} · ${c.nome}`)],
    linhas: linhas.map((n) => {
      const doNegocio = n.id ? valores.get(n.id) : undefined;
      return [
        n.titulo,
        n.funil_nome,
        n.etapa_nome,
        rotuloDe(NATUREZA_ETAPA, n.natureza, ""),
        n.aberto ? "Aberto" : "Fechado",
        n.empresa_nome,
        n.contato_nome,
        n.contato_email,
        n.responsavel_nome,
        n.rap ?? 0,
        n.rap_cliente ?? 0,
        n.rap_adquirente ?? 0,
        n.valor_setup ?? 0,
        n.valor_mensal ?? 0,
        n.valor_anual ?? 0,
        n.produtos,
        n.previsao_fechamento ? formatarData(n.previsao_fechamento) : "",
        n.dias_na_etapa ?? 0,
        n.sem_tarefa ? "Sem tarefa" : (n.proxima_tarefa_titulo ?? ""),
        n.proxima_tarefa_tipo ? nomeDoTipo(tiposDeTarefa, n.proxima_tarefa_tipo) : "",
        n.proxima_tarefa_em ? formatarDataHora(n.proxima_tarefa_em) : "",
        n.tarefas_vencidas ?? 0,
        n.motivo_perda_nome,
        n.motivo_perda_obs,
        n.criado_em ? formatarDataHora(n.criado_em) : "",
        ...campos.map((c) => doNegocio?.get(c.id) ?? ""),
      ];
    }),
  });
}

/**
 * O filtro por campo guarda o id na URL, e o tipo decide em que coluna
 * procurar. "sim"/"nao" é sim/não; o resto é lista, que guarda texto.
 */
async function negociosComValorDoFiltro(
  campoId: string,
  valor: string,
): Promise<string[] | null> {
  const tipo = valor === "sim" || valor === "nao" ? "sim_nao" : "lista";
  return negociosComValor(campoId, tipo, valor);
}
