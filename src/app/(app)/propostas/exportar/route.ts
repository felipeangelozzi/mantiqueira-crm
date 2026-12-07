import { acessoAtual } from "@/lib/acesso";
import { propostasParaExportar } from "@/lib/consultas/propostas";
import { formatarData, formatarDataHora } from "@/lib/datas";
import { lerFiltrosPropostas } from "@/lib/filtros";
import { respostaXlsx } from "@/lib/planilha";
import { FORMATO_PROPOSTA, STATUS_PROPOSTA, rotuloDe } from "@/lib/rotulos";

/**
 * Exportar Excel da consulta de Propostas: leva o que está filtrado.
 *
 * A RAP vai junto porque a planilha é interna, do time. Quem recebe a
 * proposta é o cliente, e o PDF é que nunca leva esse número (ADM-36).
 */
export async function GET(requisicao: Request) {
  const filtros = lerFiltrosPropostas(new URL(requisicao.url).searchParams);

  // "Minhas propostas" na URL vira o id de quem pediu a planilha.
  const acesso = await acessoAtual();
  const meuId = acesso.situacao === "ok" ? acesso.membro.userId : null;

  const resultado = await propostasParaExportar(filtros, meuId);

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  return respostaXlsx("propostas", {
    aba: "Propostas",
    cabecalho: [
      "Número",
      "Versão",
      "Versão atual",
      "Título",
      "Cliente",
      "Contato",
      "Negócio",
      "Formato",
      "Status",
      "Produtos",
      "Único",
      "Mensal",
      "Anual",
      "RAP",
      "Validade",
      "Vencida",
      "Criada por",
      "Criada em",
      "Enviada para aprovação em",
      "Aprovada por",
      "Aprovada em",
      "Enviada em",
      "Desfecho em",
      "Comentário da devolução",
    ],
    linhas: resultado.dados.map((p) => [
      p.numero,
      p.versao ?? 1,
      p.versao_atual ? "Sim" : "Não",
      p.titulo,
      p.cliente_nome,
      p.contato_nome,
      p.negocio_titulo,
      rotuloDe(FORMATO_PROPOSTA, p.formato, ""),
      rotuloDe(STATUS_PROPOSTA, p.status, ""),
      p.qtd_itens ?? 0,
      p.total_unico ?? 0,
      p.total_mensal ?? 0,
      p.total_anual ?? 0,
      p.rap ?? 0,
      p.validade ? formatarData(p.validade) : "",
      p.vencida ? "Sim" : "Não",
      p.criado_por_nome,
      p.criado_em ? formatarDataHora(p.criado_em) : "",
      p.enviado_aprovacao_em ? formatarDataHora(p.enviado_aprovacao_em) : "",
      p.aprovado_por_nome,
      p.aprovado_em ? formatarDataHora(p.aprovado_em) : "",
      p.enviado_em ? formatarDataHora(p.enviado_em) : "",
      p.desfecho_em ? formatarDataHora(p.desfecho_em) : "",
      p.comentario_aprovacao,
    ]),
  });
}
