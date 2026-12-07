import { inscricoesParaExportar } from "@/lib/consultas/sequencias";
import { lerFiltrosInscricoes } from "@/lib/filtros";
import { respostaXlsx } from "@/lib/planilha";
import { formatarDataCurta } from "@/lib/datas";
import { STATUS_INSCRICAO, rotuloDe } from "@/lib/rotulos";

/** Exportar Excel das inscrições de uma sequência: leva o que está filtrado. */
export async function GET(
  requisicao: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const filtros = lerFiltrosInscricoes(new URL(requisicao.url).searchParams);
  const resultado = await inscricoesParaExportar(id, filtros);

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  return respostaXlsx("inscricoes", {
    aba: "Inscrições",
    cabecalho: [
      "Contato",
      "Empresa",
      "Cidade",
      "E-mail",
      "Etapa",
      "Status",
      "Próximo envio",
      "Último envio",
      "Motivo de encerramento",
    ],
    linhas: resultado.dados.map((i) => [
      i.nome,
      i.empresa,
      i.cidade,
      i.email,
      i.passo_atual,
      rotuloDe(STATUS_INSCRICAO, i.status),
      i.proximo_envio_em ? formatarDataCurta(i.proximo_envio_em) : null,
      i.ultimo_envio_em ? formatarDataCurta(i.ultimo_envio_em) : null,
      i.motivo_encerramento,
    ]),
  });
}
