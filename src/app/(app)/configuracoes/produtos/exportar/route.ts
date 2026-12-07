import { lerConfiguracao } from "@/lib/consultas/negocios";
import { formatarDataHora } from "@/lib/datas";
import { respostaXlsx } from "@/lib/planilha";
import { resumoDaCobranca } from "@/lib/produto";

/**
 * Exportar Excel do catálogo de produtos. Leva o mesmo recorte da tela: a
 * linha de negócio escolhida no filtro chega pela URL.
 *
 * As cobranças vão numa coluna de texto, uma por linha, na mesma linguagem
 * que a tela usa. O caminho dos arquivos no bucket nunca sai na planilha,
 * porque o bucket é privado: só o nome do anexo.
 */
export async function GET(requisicao: Request) {
  const linhaFiltrada = (
    new URL(requisicao.url).searchParams.get("linha") ?? ""
  ).trim();

  const resultado = await lerConfiguracao();

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  const { produtos, linhas, cobrancas } = resultado.dados;

  const nomeDaLinha = new Map(linhas.map((l) => [l.id, l.nome]));

  const porProduto = new Map<string, string[]>();
  for (const c of cobrancas) {
    if (!c.ativo) continue;
    const texto = resumoDaCobranca(c);
    const atuais = porProduto.get(c.produto_id);
    if (atuais) atuais.push(texto);
    else porProduto.set(c.produto_id, [texto]);
  }

  const filtrados = linhaFiltrada
    ? produtos.filter((p) =>
        linhaFiltrada === "sem"
          ? !p.linha_negocio_id
          : p.linha_negocio_id === linhaFiltrada,
      )
    : produtos;

  return respostaXlsx("produtos", {
    aba: "Produtos",
    cabecalho: [
      "Produto",
      "Linha de negócio",
      "Situação",
      "Cobranças",
      "O que está incluso",
      "Descrição",
      "Anexo contratual",
      "Atualizado em",
    ],
    linhas: filtrados.map((p) => [
      p.nome,
      p.linha_negocio_id ? (nomeDaLinha.get(p.linha_negocio_id) ?? "") : "",
      p.ativo ? "Ativo" : "Inativo",
      (porProduto.get(p.id) ?? ["Sem cobrança"]).join("\n"),
      p.incluso.join("\n"),
      p.descricao,
      p.anexo_nome,
      formatarDataHora(p.atualizado_em),
    ]),
  });
}
