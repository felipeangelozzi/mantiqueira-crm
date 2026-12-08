import "server-only";
import { resolverCliente, type FonteDoCliente } from "./cliente";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import { resumoDaCobranca } from "@/lib/produto";

/** Um equipamento do catálogo, como o MCP e o seletor do negócio mostram. */
export interface ProdutoDoSeletor {
  id: string;
  nome: string;
  linhaNome: string | null;
  /** Resumo de cada cobrança ativa, já em texto. */
  cobrancas: string[];
}

/** Os produtos ativos do catálogo, com a linha e o resumo das cobranças ativas. */
export async function produtosParaAdicionar(fonte?: FonteDoCliente): Promise<ProdutoDoSeletor[]> {
  try {
    const supabase = await resolverCliente(fonte);

    const [produtos, cobrancas] = await Promise.all([
      supabase
        .from("produtos")
        .select("id, nome, linhas_negocio(nome)")
        .eq("ativo", true)
        .order("ordem")
        .order("nome"),
      supabase.from("produto_cobrancas").select("*").eq("ativo", true).order("ordem"),
    ]);

    if (produtos.error) {
      registrarFalha("produtos.select (catálogo)", produtos.error);
      return [];
    }
    if (cobrancas.error) registrarFalha("produto_cobrancas.select (catálogo)", cobrancas.error);

    const porProduto = new Map<string, string[]>();
    for (const c of cobrancas.data ?? []) {
      const texto = resumoDaCobranca(c);
      const atuais = porProduto.get(c.produto_id);
      if (atuais) atuais.push(texto);
      else porProduto.set(c.produto_id, [texto]);
    }

    return (produtos.data ?? []).map((p) => {
      const linha = p.linhas_negocio as { nome: string } | null;
      return { id: p.id, nome: p.nome, linhaNome: linha?.nome ?? null, cobrancas: porProduto.get(p.id) ?? [] };
    });
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("produtosParaAdicionar", erro);
    return [];
  }
}
