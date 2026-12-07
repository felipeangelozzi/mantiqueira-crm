import { listarRecados, SITUACAO_RECADO } from "@/lib/consultas/recados";
import { lerFiltrosRecados } from "@/lib/filtros";
import { respostaXlsx } from "@/lib/planilha";
import { formatarDataHora } from "@/lib/datas";
import { TOM_RECADO } from "@/lib/rotulos";

/**
 * Exportar Excel dos recados: leva o que está filtrado.
 *
 * Quem não é Super Admin recebe só os recados vigentes, porque é isso que a
 * policy de leitura entrega. A rota não repete a checagem: repetir daria
 * duas regras, e a do banco é a que vale.
 */
export async function GET(requisicao: Request) {
  const filtros = lerFiltrosRecados(new URL(requisicao.url).searchParams);
  const resultado = await listarRecados(filtros, undefined, { semPagina: true });

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  return respostaXlsx("recados", {
    aba: "Recados",
    cabecalho: ["Título", "Texto", "Tom", "Começa", "Termina", "Fixado", "Situação", "Link"],
    linhas: resultado.dados.linhas.map((r) => [
      r.titulo,
      r.texto ?? "",
      TOM_RECADO[r.tom].rotulo,
      formatarDataHora(r.inicioEm),
      r.fimEm ? formatarDataHora(r.fimEm) : "Sem fim",
      r.fixado ? "Sim" : "Não",
      SITUACAO_RECADO[r.situacao],
      r.link ?? "",
    ]),
  });
}
