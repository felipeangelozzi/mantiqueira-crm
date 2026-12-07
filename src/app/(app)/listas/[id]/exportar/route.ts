import { previaParaExportar } from "@/lib/consultas/listas";
import { lerFiltrosPrevia } from "@/lib/filtros";
import { respostaXlsx } from "@/lib/planilha";
import { ORIGEM_NA_LISTA, QUALIDADE_EMAIL, SEGMENTO_EMPRESA, rotuloDe } from "@/lib/rotulos";

/** Exportar Excel dos contatos de uma lista: leva o que está filtrado. */
export async function GET(
  requisicao: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const filtros = lerFiltrosPrevia(new URL(requisicao.url).searchParams);
  const resultado = await previaParaExportar(id, filtros);

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  return respostaXlsx("contatos-da-lista", {
    aba: "Contatos da lista",
    cabecalho: [
      "Nome",
      "E-mail",
      "Cargo",
      "Empresa",
      "Segmento",
      "Lote",
      "Qualidade do e-mail",
      "Score molPay",
      "Origem",
    ],
    linhas: resultado.dados.map((c) => [
      c.nome,
      c.email,
      c.cargo,
      c.empresa,
      rotuloDe(SEGMENTO_EMPRESA, c.segmento),
      c.lote,
      rotuloDe(QUALIDADE_EMAIL, c.qualidade_email),
      c.score_molpay,
      rotuloDe(ORIGEM_NA_LISTA, c.origem),
    ]),
  });
}
