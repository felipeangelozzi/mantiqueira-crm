import { empresasParaExportar } from "@/lib/consultas/empresas";
import { formatarDataHora } from "@/lib/datas";
import { lerFiltrosEmpresas } from "@/lib/filtros";
import { respostaXlsx } from "@/lib/planilha";
import { ESTAGIO_EMPRESA, SEGMENTO_EMPRESA, rotuloDe } from "@/lib/rotulos";

/** Exportar Excel da consulta de Empresas: leva o que está filtrado (ADM-30). */
export async function GET(requisicao: Request) {
  const filtros = lerFiltrosEmpresas(new URL(requisicao.url).searchParams);
  const resultado = await empresasParaExportar(filtros);

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  return respostaXlsx("empresas", {
    aba: "Empresas",
    cabecalho: [
      "Empresa",
      "CNPJ",
      "Segmento",
      "Cidade",
      "UF",
      "Faturamento",
      "Lote",
      "Estágio",
      "Score molPay",
      "Contatos",
      "Última atividade",
    ],
    linhas: resultado.dados.map((e) => [
      e.nome,
      e.cnpj,
      rotuloDe(SEGMENTO_EMPRESA, e.segmento, ""),
      e.cidade,
      e.uf,
      e.faixa_faturamento,
      e.lote_grupo,
      rotuloDe(ESTAGIO_EMPRESA, e.estagio, ""),
      e.score_molpay ?? "",
      e.qtd_contatos ?? 0,
      e.ultima_atividade_em ? formatarDataHora(e.ultima_atividade_em) : "",
    ]),
  });
}
