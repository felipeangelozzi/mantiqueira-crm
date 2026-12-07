import { sequenciasParaExportar } from "@/lib/consultas/sequencias";
import { lerFiltrosSequencias } from "@/lib/filtros";
import { respostaXlsx } from "@/lib/planilha";
import { STATUS_SEQUENCIA, rotuloDe } from "@/lib/rotulos";

/** Exportar Excel da consulta de Sequências: leva o que está filtrado. */
export async function GET(requisicao: Request) {
  const filtros = lerFiltrosSequencias(new URL(requisicao.url).searchParams);
  const resultado = await sequenciasParaExportar(filtros);

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  return respostaXlsx("sequencias", {
    aba: "Sequências",
    cabecalho: [
      "Nome",
      "Lista ativa",
      "Status",
      "Etapas",
      "Dias",
      "Ativos",
      "Responderam",
      "Concluíram",
    ],
    linhas: resultado.dados.map((s) => [
      s.sequencia.nome,
      s.lista?.nome ?? "Sem lista",
      rotuloDe(STATUS_SEQUENCIA, s.sequencia.status),
      s.etapas,
      s.dias,
      s.ativos,
      s.responderam,
      s.concluiram,
    ]),
  });
}
