import { listasParaExportar } from "@/lib/consultas/listas";
import { lerFiltrosListas } from "@/lib/filtros";
import { respostaXlsx } from "@/lib/planilha";
import { formatarDataHora } from "@/lib/datas";
import { resumoDosFiltros } from "../TabelaListas";

/** Exportar Excel da consulta de Listas: leva o que está filtrado. */
export async function GET(requisicao: Request) {
  const filtros = lerFiltrosListas(new URL(requisicao.url).searchParams);
  const resultado = await listasParaExportar(filtros);

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  return respostaXlsx("listas", {
    aba: "Listas",
    cabecalho: [
      "Nome",
      "Filtros",
      "Contatos",
      "Sequências que usam",
      "Tipo",
      "Atualizada em",
    ],
    linhas: resultado.dados.map((l) => [
      l.lista.nome,
      resumoDosFiltros(l).join(" · "),
      l.contatos,
      l.usos.map((u) => u.nome).join(", "),
      l.lista.teste ? "Lista de teste" : "Real",
      formatarDataHora(l.lista.atualizado_em),
    ]),
  });
}
