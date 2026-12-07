import { acessosParaExportar } from "@/lib/consultas/acessos";
import { lerFiltrosMembros } from "@/lib/filtros";
import { respostaXlsx } from "@/lib/planilha";
import { formatarDataHora } from "@/lib/datas";

/**
 * Exportar Excel da aba Membros: leva o que está filtrado.
 *
 * Quem não é Super Admin não recebe linha nenhuma, porque a consulta vem de
 * `membros_com_acesso()`, que já decide isso no banco. A rota não precisa
 * repetir a checagem, e repetir daria duas regras.
 */
export async function GET(requisicao: Request) {
  const filtros = lerFiltrosMembros(new URL(requisicao.url).searchParams);
  const resultado = await acessosParaExportar(filtros);

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  return respostaXlsx("acessos", {
    aba: "Membros",
    cabecalho: ["Pessoa", "E-mail", "Perfil", "Super Admin", "Situação", "Último acesso"],
    linhas: resultado.linhas.map((l) => [
      l.nome ?? "",
      l.email,
      l.perfilNome ?? "",
      l.tipo === "membro" && l.superAdmin ? "Sim" : "Não",
      l.tipo === "membro" ? "Membro" : "Convite pendente",
      l.tipo === "membro" && l.ultimoAcessoEm
        ? formatarDataHora(l.ultimoAcessoEm)
        : "",
    ]),
  });
}
