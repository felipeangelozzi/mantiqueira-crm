import "server-only";
import { resolverCliente, type FonteDoCliente } from "./cliente";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import {
  POR_PAGINA,
  escaparFiltro,
  type FiltrosPropostas,
} from "@/lib/filtros";
import { resumoDaCobranca } from "@/lib/produto";
import type { ProdutoParaProposta } from "@/lib/proposta";
import type { Tabela, Visao } from "@/lib/supabase/tipos";

export type PropostaDaLista = Visao<"vw_propostas_lista">;
export type Proposta = Tabela<"propostas">;
export type ItemDaProposta = Tabela<"proposta_itens">;
export type CobrancaDaProposta = Tabela<"proposta_cobrancas">;
export type PoliticaDaLinha = Tabela<"linha_politica">;

export type Resultado<T> = { situacao: "erro" } | { situacao: "ok"; dados: T };

export interface PaginaDePropostas {
  linhas: PropostaDaLista[];
  total: number;
  pagina: number;
  porPagina: number;
}

/** Bucket privado do PDF institucional e dos PDFs gerados (etapa B). */
export const BUCKET_PROPOSTA = "proposta-arquivos";

/** Coluna da view por nome de ordenação da URL. */
const COLUNA_DE_ORDEM = {
  criado: "criado_em",
  numero: "numero",
  cliente: "cliente_nome",
  validade: "validade",
  unico: "total_unico",
  mensal: "total_mensal",
  rap: "rap",
} as const;

/** Mesmo recorte de métodos que os outros filtros usam. */
interface Filtravel<T> {
  or(filtro: string): T;
  eq(coluna: string, valor: unknown): T;
  in(coluna: string, valores: readonly unknown[]): T;
  gte(coluna: string, valor: unknown): T;
  lte(coluna: string, valor: unknown): T;
}

function aplicarFiltros<T extends Filtravel<T>>(
  consulta: T,
  f: FiltrosPropostas,
  meuId: string | null,
): T {
  let c = consulta;

  if (f.busca) {
    const termo = escaparFiltro(f.busca);
    c = c.or(
      [
        `numero.ilike.%${termo}%`,
        `titulo.ilike.%${termo}%`,
        `cliente_nome.ilike.%${termo}%`,
        `negocio_titulo.ilike.%${termo}%`,
      ].join(","),
    );
  }

  if (f.status.length) c = c.in("status", f.status);
  if (f.formato.length) c = c.in("formato", f.formato);

  if (f.criadoPor.length) {
    // "eu" na URL vira o id de quem está olhando, sem expor o id de ninguém.
    c = c.in(
      "criado_por",
      f.criadoPor.map((v) => (v === "eu" ? (meuId ?? "eu") : v)),
    );
  }

  if (f.criadoDe) c = c.gte("criado_em", `${f.criadoDe}T00:00:00-03:00`);
  if (f.criadoAte) c = c.lte("criado_em", `${f.criadoAte}T23:59:59-03:00`);

  if (f.soVersaoAtual) c = c.eq("versao_atual", true);

  return c;
}

export async function listarPropostas(
  f: FiltrosPropostas,
  meuId: string | null,
  fonte?: FonteDoCliente,
): Promise<Resultado<PaginaDePropostas>> {
  try {
    const supabase = await resolverCliente(fonte);

    let consulta = aplicarFiltros(
      supabase.from("vw_propostas_lista").select("*", { count: "exact" }),
      f,
      meuId,
    );

    consulta = consulta.order(COLUNA_DE_ORDEM[f.ordem], {
      ascending: !f.decrescente,
      nullsFirst: false,
    });
    // Desempate estável, para a paginação não repetir nem pular linha.
    if (f.ordem !== "criado") {
      consulta = consulta.order("criado_em", { ascending: false });
    }

    const de = (f.pagina - 1) * POR_PAGINA;
    const { data, error, count } = await consulta.range(de, de + POR_PAGINA - 1);

    if (error) {
      registrarFalha("vw_propostas_lista.select", error);
      return { situacao: "erro" };
    }

    return {
      situacao: "ok",
      dados: {
        linhas: data ?? [],
        total: count ?? 0,
        pagina: f.pagina,
        porPagina: POR_PAGINA,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("listarPropostas", erro);
    return { situacao: "erro" };
  }
}

/** Mesmos filtros da tela, sem paginação: é o que vai para o Excel. */
export async function propostasParaExportar(
  f: FiltrosPropostas,
  meuId: string | null,
  fonte?: FonteDoCliente,
): Promise<Resultado<PropostaDaLista[]>> {
  try {
    const supabase = await resolverCliente(fonte);

    const consulta = aplicarFiltros(
      supabase.from("vw_propostas_lista").select("*"),
      f,
      meuId,
    )
      .order(COLUNA_DE_ORDEM[f.ordem], {
        ascending: !f.decrescente,
        nullsFirst: false,
      })
      .limit(5000);

    const { data, error } = await consulta;

    if (error) {
      registrarFalha("vw_propostas_lista.select (exportar)", error);
      return { situacao: "erro" };
    }

    return { situacao: "ok", dados: data ?? [] };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("propostasParaExportar", erro);
    return { situacao: "erro" };
  }
}

export interface ItemComCobrancas extends ItemDaProposta {
  cobrancas: CobrancaDaProposta[];
}

export interface DetalheDaProposta {
  proposta: PropostaDaLista;
  /**
   * Os campos longos que a view da lista não carrega, porque só o detalhe
   * precisa deles: condições gerais, observações internas e o e-mail do
   * contato.
   */
  textos: {
    condicoes_gerais: string | null;
    observacoes: string | null;
    contato_email: string | null;
  };
  itens: ItemComCobrancas[];
  /** Motivos de perda ativos, para o diálogo de recusa. */
  motivos: { id: string; nome: string; exige_observacao: boolean }[];
  /**
   * O RETRATO dos avisos de política, gravado em `propostas.alertas_politica`
   * quando a proposta foi para aprovação. É o que a tela de aprovação mostra:
   * a proposta é retrato do dia, e o negócio mudar depois não pode mudar o
   * que quem aprova está vendo (30/10/2026).
   */
  alertasDaProposta: string[];
  /**
   * Os avisos do negócio AGORA. Só servem ao rascunho, para mostrar o que
   * será gravado no envio para aprovação.
   */
  alertasDoNegocio: string[];
  /**
   * A política comercial da linha molPay desta proposta, quando há uma. É de
   * onde sai a nota do piloto; nenhum número dela fica no código.
   */
  politica: PoliticaDaLinha | null;
}

/** null quando a proposta não existe, ou a regra de linha não deixa ver. */
export async function buscarProposta(
  id: string,
  fonte?: FonteDoCliente,
): Promise<Resultado<DetalheDaProposta | null>> {
  try {
    const supabase = await resolverCliente(fonte);

    const { data: proposta, error } = await supabase
      .from("vw_propostas_lista")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      registrarFalha("vw_propostas_lista.select (detalhe)", error);
      return { situacao: "erro" };
    }
    if (!proposta) return { situacao: "ok", dados: null };

    const [itens, textos, motivos] = await Promise.all([
      supabase
        .from("proposta_itens")
        .select("*, proposta_cobrancas(*)")
        .eq("proposta_id", id)
        .order("ordem", { ascending: true }),
      supabase
        .from("propostas")
        .select("condicoes_gerais, observacoes, contato_email, alertas_politica")
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("motivos_perda")
        .select("id, nome, exige_observacao")
        .eq("ativo", true)
        .order("ordem"),
    ]);

    if (itens.error) {
      registrarFalha("proposta_itens.select", itens.error);
      return { situacao: "erro" };
    }

    const comCobrancas: ItemComCobrancas[] = (itens.data ?? []).map((i) => {
      const { proposta_cobrancas, ...resto } = i as ItemDaProposta & {
        proposta_cobrancas: CobrancaDaProposta[] | null;
      };
      return {
        ...resto,
        cobrancas: [...(proposta_cobrancas ?? [])].sort((a, b) => a.ordem - b.ordem),
      };
    });

    /*
      A política da linha dos itens, e os avisos de hoje do negócio.

      A política vem pelo `linha_negocio_id` que o item guardou: `proposta_itens`
      é retrato, e a linha dele é a que valia quando a proposta nasceu.
      `linha_politica` só existe em linha molPay, então achar uma já responde
      "esta proposta é molPay?".
    */
    const linhasDosItens = [
      ...new Set(
        comCobrancas.map((i) => i.linha_negocio_id).filter((v): v is string => !!v),
      ),
    ];

    let politica: PoliticaDaLinha | null = null;
    if (linhasDosItens.length) {
      const { data: achada, error: erroPolitica } = await supabase
        .from("linha_politica")
        .select("*")
        .in("linha_negocio_id", linhasDosItens)
        .limit(1)
        .maybeSingle();

      if (erroPolitica) registrarFalha("linha_politica.select (proposta)", erroPolitica);
      politica = achada ?? null;
    }

    let alertasDoNegocio: string[] = [];
    if (proposta.negocio_id) {
      const { data: negocio } = await supabase
        .from("negocios")
        .select("rap_alertas")
        .eq("id", proposta.negocio_id)
        .maybeSingle();
      alertasDoNegocio = negocio?.rap_alertas ?? [];
    }

    return {
      situacao: "ok",
      dados: {
        proposta,
        textos: {
          condicoes_gerais: textos.data?.condicoes_gerais ?? null,
          observacoes: textos.data?.observacoes ?? null,
          contato_email: textos.data?.contato_email ?? null,
        },
        itens: comCobrancas,
        motivos: motivos.data ?? [],
        alertasDaProposta: textos.data?.alertas_politica ?? [],
        alertasDoNegocio,
        politica,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("buscarProposta", erro);
    return { situacao: "erro" };
  }
}

/**
 * O catálogo que o diálogo de "Adicionar produto" mostra: produtos ativos,
 * com a linha de negócio e o resumo das cobranças ativas já em texto.
 *
 * Quem tira os que já estão na proposta e aplica a busca é
 * `produtosDisponiveis`, em `src/lib/proposta.ts`: aqui só buscamos o que
 * existe no catálogo hoje.
 */
export async function produtosParaAdicionar(fonte?: FonteDoCliente): Promise<ProdutoParaProposta[]> {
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
      registrarFalha("produtos.select (adicionar à proposta)", produtos.error);
      return [];
    }
    if (cobrancas.error) {
      registrarFalha("produto_cobrancas.select (adicionar)", cobrancas.error);
    }

    const porProduto = new Map<string, string[]>();
    for (const c of cobrancas.data ?? []) {
      const texto = resumoDaCobranca(c);
      const atuais = porProduto.get(c.produto_id);
      if (atuais) atuais.push(texto);
      else porProduto.set(c.produto_id, [texto]);
    }

    return (produtos.data ?? []).map((p) => {
      const linha = p.linhas_negocio as { nome: string } | null;
      return {
        id: p.id,
        nome: p.nome,
        linhaNome: linha?.nome ?? null,
        cobrancas: porProduto.get(p.id) ?? [],
      };
    });
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("produtosParaAdicionar", erro);
    return [];
  }
}

/** Bloco "Propostas" do detalhe do negócio, da mais nova para a mais velha. */
export async function propostasDoNegocio(
  negocioId: string,
  fonte?: FonteDoCliente,
): Promise<PropostaDaLista[]> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("vw_propostas_lista")
      .select("*")
      .eq("negocio_id", negocioId)
      .order("criado_em", { ascending: false })
      .limit(50);

    if (error) {
      registrarFalha("vw_propostas_lista.select (negócio)", error);
      return [];
    }
    return data ?? [];
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("propostasDoNegocio", erro);
    return [];
  }
}

/**
 * Quantas propostas esperam aprovação. A tela Hoje mostra o aviso só para
 * admin, que é quem pode resolver (ADM-36, seção 8).
 */
export async function propostasAguardandoAprovacao(fonte?: FonteDoCliente): Promise<number> {
  try {
    const supabase = await resolverCliente(fonte);
    const { count, error } = await supabase
      .from("vw_propostas_lista")
      .select("id", { count: "exact", head: true })
      .eq("status", "aguardando_aprovacao");

    if (error) {
      registrarFalha("vw_propostas_lista.count (aguardando)", error);
      return 0;
    }
    return count ?? 0;
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("propostasAguardandoAprovacao", erro);
    return 0;
  }
}

/* ------------------------------------------------------ Configurações */

/** O PDF institucional, como `configuracoes.sobre_orbita_pdf` guarda. */
export interface SobreOrbitaPdf {
  caminho?: string;
  nome?: string;
  paginas?: number;
}

export interface ConfiguracoesDePropostas {
  sobreOrbita: SobreOrbitaPdf;
  validadeDias: number;
}

export const VALIDADE_PADRAO_DIAS = 30;

/** As configurações da aba Propostas, com o padrão quando a chave está vazia. */
export async function configuracoesDePropostas(fonte?: FonteDoCliente): Promise<ConfiguracoesDePropostas> {
  const vazio: ConfiguracoesDePropostas = {
    sobreOrbita: {},
    validadeDias: VALIDADE_PADRAO_DIAS,
  };

  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("configuracoes")
      .select("chave, valor")
      .in("chave", ["sobre_orbita_pdf", "proposta_validade_dias"]);

    if (error) {
      registrarFalha("configuracoes.select", error);
      return vazio;
    }

    const porChave = new Map((data ?? []).map((c) => [c.chave, c.valor]));
    const sobre = porChave.get("sobre_orbita_pdf");
    const dias = Number(porChave.get("proposta_validade_dias"));

    return {
      sobreOrbita:
        sobre && typeof sobre === "object" && !Array.isArray(sobre)
          ? (sobre as SobreOrbitaPdf)
          : {},
      validadeDias:
        Number.isFinite(dias) && dias > 0 ? Math.round(dias) : VALIDADE_PADRAO_DIAS,
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("configuracoesDePropostas", erro);
    return vazio;
  }
}

/**
 * Link de download curto do PDF institucional. O bucket é privado: só membro
 * lê, e a URL assinada vale um minuto, como nos outros anexos.
 */
export async function urlDoArquivoDaProposta(
  caminho: string,
  fonte?: FonteDoCliente,
): Promise<string | null> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase.storage
      .from(BUCKET_PROPOSTA)
      .createSignedUrl(caminho, 60);

    if (error) {
      registrarFalha("storage.createSignedUrl (proposta)", error);
      return null;
    }
    return data?.signedUrl ?? null;
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("urlDoArquivoDaProposta", erro);
    return null;
  }
}
