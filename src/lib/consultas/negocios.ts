import "server-only";
import { resolverCliente, type FonteDoCliente } from "./cliente";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import {
  POR_PAGINA,
  escaparFiltro,
  type FiltrosNegocios,
} from "@/lib/filtros";
import type { Tabela, Visao } from "@/lib/supabase/tipos";
import type { MesSimulado } from "@/lib/molpay";

export type NegocioDaLista = Visao<"vw_negocios_lista">;
export type Negocio = Tabela<"negocios">;
export type Funil = Tabela<"funis">;
export type Etapa = Tabela<"funil_etapas">;
export type Produto = Tabela<"produtos">;
export type LinhaDeNegocio = Tabela<"linhas_negocio">;
export type CobrancaDoCatalogo = Tabela<"produto_cobrancas">;
export type CobrancaDoItem = Tabela<"negocio_cobrancas">;
export type MotivoPerda = Tabela<"motivos_perda">;
export type ItemDeNegocio = Tabela<"negocio_produtos">;
export type HistoricoDeEtapa = Tabela<"negocio_historico">;
export type CampoDeEtapa = Tabela<"etapa_campos">;
/** Parâmetros da política comercial de uma linha molPay (30/10/2026). */
export type PoliticaDaLinha = Tabela<"linha_politica">;
/** Premissas de TPV de um negócio, base do depreciador da RAP. */
export type PremissasDoNegocio = Tabela<"negocio_premissas">;

export type Resultado<T> = { situacao: "erro" } | { situacao: "ok"; dados: T };

export interface PaginaDeNegocios {
  linhas: NegocioDaLista[];
  total: number;
  pagina: number;
  porPagina: number;
}

/** Limite por coluna do kanban, como no funil da sequência. */
export const MAX_POR_COLUNA = 200;

/** Bucket privado da imagem e do anexo contratual do produto (ADM-39). */
export const BUCKET_PRODUTO = "produto-arquivos";

/** Coluna da view por nome de ordenação da URL. */
const COLUNA_DE_ORDEM = {
  titulo: "titulo",
  etapa: "etapa_ordem",
  setup: "valor_setup",
  mensal: "valor_mensal",
  anual: "valor_anual",
  rap: "rap",
  previsao: "previsao_fechamento",
  dias: "dias_na_etapa",
} as const;

/**
 * O pedaço do construtor de consulta do PostgREST que os filtros usam. Tipar
 * só os métodos necessários deixa `aplicarFiltros` servir tanto para o select
 * com contagem quanto para o da exportação, sem repetir o corpo.
 */
interface Filtravel<T> {
  or(filtro: string): T;
  eq(coluna: string, valor: unknown): T;
  in(coluna: string, valores: readonly unknown[]): T;
  is(coluna: string, valor: null): T;
  gte(coluna: string, valor: unknown): T;
  lte(coluna: string, valor: unknown): T;
  overlaps(coluna: string, valores: readonly string[]): T;
}

/**
 * Monta a consulta da view com os filtros da URL. O funil entra junto: no
 * kanban ele é a visão, na lista é só mais um recorte.
 *
 * `meuId` troca o valor "eu" do filtro de responsável, que é como o botão
 * "Meus negócios" cabe na URL sem expor o id de ninguém.
 */
function aplicarFiltros<T extends Filtravel<T>>(
  consulta: T,
  f: FiltrosNegocios,
  meuId: string | null,
  idsDoCampo?: string[] | null,
): T {
  let c = consulta;

  if (f.busca) {
    const termo = escaparFiltro(f.busca);
    c = c.or(
      [
        `titulo.ilike.%${termo}%`,
        `empresa_nome.ilike.%${termo}%`,
        `contato_nome.ilike.%${termo}%`,
      ].join(","),
    );
  }

  if (f.funil) c = c.eq("funil_id", f.funil);
  if (f.etapa.length) c = c.in("etapa_id", f.etapa);
  if (f.natureza.length) c = c.in("natureza", f.natureza);

  if (f.responsavel.length) {
    const ids = f.responsavel.map((v) => (v === "eu" ? (meuId ?? "eu") : v));
    // "sem" pede os negócios sem responsável, que `in` não alcança.
    const semResponsavel = ids.includes("sem");
    const reais = ids.filter((v) => v !== "sem");
    if (semResponsavel && reais.length) {
      c = c.or(`responsavel_id.is.null,responsavel_id.in.(${reais.join(",")})`);
    } else if (semResponsavel) {
      c = c.is("responsavel_id", null);
    } else {
      c = c.in("responsavel_id", reais);
    }
  }

  // produto_ids é um array na view: `overlaps` pega quem tem qualquer um deles.
  if (f.produto.length) c = c.overlaps("produto_ids", f.produto);

  if (f.previsaoDe) c = c.gte("previsao_fechamento", f.previsaoDe);
  if (f.previsaoAte) c = c.lte("previsao_fechamento", f.previsaoAte);

  if (f.situacao === "abertos") c = c.eq("aberto", true);
  if (f.situacao === "fechados") c = c.eq("aberto", false);

  if (f.semTarefa) c = c.eq("sem_tarefa", true);

  // Filtro por campo de etapa: os ids vêm de `negocio_valores`, porque o
  // PostgREST não junta a tabela com a view. Lista vazia não acha nada, que é
  // o resultado certo.
  if (idsDoCampo) c = c.in("id", idsDoCampo.length ? idsDoCampo : [SEM_RESULTADO]);

  return c;
}

/** Id impossível, para "nenhum negócio tem este valor" devolver lista vazia. */
const SEM_RESULTADO = "00000000-0000-0000-0000-000000000000";

export async function listarNegocios(
  f: FiltrosNegocios,
  meuId: string | null,
  /** Ids que casam com o filtro por campo de etapa, quando há um. */
  idsDoCampo?: string[] | null,
  fonte?: FonteDoCliente,
): Promise<Resultado<PaginaDeNegocios>> {
  try {
    const supabase = await resolverCliente(fonte);

    let consulta = aplicarFiltros(
      supabase.from("vw_negocios_lista").select("*", { count: "exact" }),
      f,
      meuId,
      idsDoCampo,
    );

    consulta = consulta.order(COLUNA_DE_ORDEM[f.ordem], {
      ascending: !f.decrescente,
      nullsFirst: false,
    });
    // Desempate estável, para a paginação não repetir nem pular linha.
    if (f.ordem !== "titulo") consulta = consulta.order("titulo", { ascending: true });

    const de = (f.pagina - 1) * POR_PAGINA;
    const { data, error, count } = await consulta.range(de, de + POR_PAGINA - 1);

    if (error) {
      registrarFalha("vw_negocios_lista.select", error);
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
    registrarFalha("listarNegocios", erro);
    return { situacao: "erro" };
  }
}

/** Mesmos filtros da tela, sem paginação: é o que vai para o Excel. */
export async function negociosParaExportar(
  f: FiltrosNegocios,
  meuId: string | null,
  idsDoCampo?: string[] | null,
  fonte?: FonteDoCliente,
): Promise<Resultado<NegocioDaLista[]>> {
  try {
    const supabase = await resolverCliente(fonte);

    let consulta = aplicarFiltros(
      supabase.from("vw_negocios_lista").select("*"),
      f,
      meuId,
      idsDoCampo,
    );
    consulta = consulta
      .order(COLUNA_DE_ORDEM[f.ordem], {
        ascending: !f.decrescente,
        nullsFirst: false,
      })
      .limit(5000);

    const { data, error } = await consulta;

    if (error) {
      registrarFalha("vw_negocios_lista.select (exportar)", error);
      return { situacao: "erro" };
    }

    return { situacao: "ok", dados: data ?? [] };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("negociosParaExportar", erro);
    return { situacao: "erro" };
  }
}

export interface ColunaDoKanban {
  etapa: Etapa;
  cartoes: NegocioDaLista[];
  /** Antes do corte de MAX_POR_COLUNA. */
  total: number;
  /** O total da coluna: a Receita Anual Potencial, valor principal do
   * negócio desde a ADM-39. No banco: `rap`. */
  somaGanhoAnual: number;
  somaSetup: number;
  somaMensal: number;
}

export interface Kanban {
  colunas: ColunaDoKanban[];
  /** Quantos negócios o funil tem com os filtros atuais. */
  total: number;
}

/**
 * Kanban de um funil: uma coluna por etapa ativa, na ordem. O total da coluna
 * é a Receita Anual Potencial, que desde a ADM-39 é o valor principal
 * do negócio. Único e mensal continuam ao lado, somados separados entre si.
 */
export async function kanbanDoFunil(
  funilId: string,
  f: FiltrosNegocios,
  meuId: string | null,
  idsDoCampo?: string[] | null,
  fonte?: FonteDoCliente,
): Promise<Resultado<Kanban>> {
  try {
    const supabase = await resolverCliente(fonte);

    const [{ data: etapas, error: erroEtapas }, negocios] = await Promise.all([
      supabase
        .from("funil_etapas")
        .select("*")
        .eq("funil_id", funilId)
        .eq("ativa", true)
        .order("ordem", { ascending: true }),
      (async () => {
        let consulta = aplicarFiltros(
          supabase.from("vw_negocios_lista").select("*"),
          { ...f, funil: funilId },
          meuId,
          idsDoCampo,
        );
        consulta = consulta
          .order("etapa_ordem", { ascending: true })
          .order("rap", { ascending: false, nullsFirst: false })
          .order("titulo", { ascending: true })
          .limit(5000);
        return consulta;
      })(),
    ]);

    if (erroEtapas) {
      registrarFalha("funil_etapas.select (kanban)", erroEtapas);
      return { situacao: "erro" };
    }
    if (negocios.error) {
      registrarFalha("vw_negocios_lista.select (kanban)", negocios.error);
      return { situacao: "erro" };
    }

    const linhas: NegocioDaLista[] = negocios.data ?? [];
    const porEtapa = new Map<string, NegocioDaLista[]>();
    for (const linha of linhas) {
      if (!linha.etapa_id) continue;
      const atual = porEtapa.get(linha.etapa_id);
      if (atual) atual.push(linha);
      else porEtapa.set(linha.etapa_id, [linha]);
    }

    const colunas: ColunaDoKanban[] = (etapas ?? []).map((etapa) => {
      const cartoes = porEtapa.get(etapa.id) ?? [];
      return {
        etapa,
        cartoes: cartoes.slice(0, MAX_POR_COLUNA),
        total: cartoes.length,
        somaGanhoAnual: cartoes.reduce(
          (s, n) => s + (n.rap ?? 0),
          0,
        ),
        somaSetup: cartoes.reduce((s, n) => s + (n.valor_setup ?? 0), 0),
        somaMensal: cartoes.reduce((s, n) => s + (n.valor_mensal ?? 0), 0),
      };
    });

    return { situacao: "ok", dados: { colunas, total: linhas.length } };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("kanbanDoFunil", erro);
    return { situacao: "erro" };
  }
}

export interface OpcoesDeNegocios {
  funis: Funil[];
  /** Etapas ativas de todos os funis, para o seletor de etapa da lista. */
  etapas: Etapa[];
  produtos: Produto[];
  /**
   * Produtos ativos que ainda não têm cobrança cadastrada. Eles continuam no
   * seletor, com aviso: esconder sem explicar deixaria o negócio valendo zero
   * sem ninguém entender por quê (ADM-39).
   */
  produtosSemCobranca: string[];
  /**
   * Ids das linhas de negócio que calculam pela política molPay. O seletor
   * de produtos usa isto para saber quando a composição tem regra
   * (30/10/2026).
   */
  linhasMolpay: string[];
  responsaveis: { id: string; nome: string }[];
}

/**
 * O que os seletores de filtro precisam. `membros` só devolve todo mundo para
 * admin: para os outros a lista vem do que a própria consulta já mostrou, e o
 * filtro "Meus negócios" continua funcionando de qualquer forma.
 */
export async function opcoesDeNegocios(fonte?: FonteDoCliente): Promise<OpcoesDeNegocios> {
  const vazio: OpcoesDeNegocios = {
    funis: [],
    etapas: [],
    produtos: [],
    produtosSemCobranca: [],
    linhasMolpay: [],
    responsaveis: [],
  };

  try {
    const supabase = await resolverCliente(fonte);

    const [funis, etapas, produtos, cobrancas, membros, linhas] = await Promise.all([
      supabase.from("funis").select("*").eq("ativo", true).order("ordem"),
      supabase
        .from("funil_etapas")
        .select("*")
        .eq("ativa", true)
        .order("ordem", { ascending: true }),
      supabase.from("produtos").select("*").eq("ativo", true).order("ordem"),
      supabase.from("produto_cobrancas").select("produto_id").eq("ativo", true),
      supabase.from("membros").select("user_id, nome, email"),
      supabase.from("linhas_negocio").select("id").eq("calculo", "molpay"),
    ]);

    if (funis.error) registrarFalha("funis.select (opcoes)", funis.error);
    if (etapas.error) registrarFalha("funil_etapas.select (opcoes)", etapas.error);
    if (produtos.error) registrarFalha("produtos.select (opcoes)", produtos.error);
    if (cobrancas.error) {
      registrarFalha("produto_cobrancas.select (opcoes)", cobrancas.error);
    }

    const comCobranca = new Set((cobrancas.data ?? []).map((c) => c.produto_id));

    return {
      funis: funis.data ?? [],
      etapas: etapas.data ?? [],
      produtos: produtos.data ?? [],
      produtosSemCobranca: (produtos.data ?? [])
        .filter((p) => !comCobranca.has(p.id))
        .map((p) => p.id),
      linhasMolpay: (linhas.data ?? []).map((l) => l.id),
      responsaveis: (membros.data ?? [])
        .map((m) => ({ id: m.user_id, nome: m.nome?.trim() || m.email }))
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("opcoesDeNegocios", erro);
    return vazio;
  }
}

export interface ItemComProduto extends ItemDeNegocio {
  produto_nome: string;
  /** produtos.papel: base, adicional ou pacote. Null fora do molPay. */
  produto_papel: string | null;
  /** A linha do produto, para achar a política comercial dele. */
  produto_linha_id: string | null;
  /**
   * As cobranças que o banco copiou do catálogo ao item entrar no negócio.
   * O membro edita valor (desconto), volume e quantidade; o banco recalcula
   * os valores do negócio a cada mudança (ADM-39).
   */
  cobrancas: CobrancaDoItem[];
}

export interface MovimentoDaEtapa extends HistoricoDeEtapa {
  de: string | null;
  para: string;
  quem: string;
}

export interface DetalheDoNegocio {
  negocio: NegocioDaLista;
  itens: ItemComProduto[];
  historico: MovimentoDaEtapa[];
  /** Etapas ativas do funil do negócio, para o "Mover para…". */
  etapas: Etapa[];
  /**
   * Valor de catálogo de cada cobrança copiada, por `produto_cobranca_id`.
   * É a referência do "catálogo: R$ X" ao lado do valor editável, que é onde
   * o desconto aparece (ADM-39).
   */
  valoresDoCatalogo: Record<string, number>;
  /**
   * Premissas de TPV gravadas, ou null quando ninguém informou ainda. É a
   * base do depreciador da RAP molPay (30/10/2026).
   */
  premissas: PremissasDoNegocio | null;
  /**
   * A política comercial da linha molPay do negócio, quando ele tem produto
   * de uma. null quer dizer negócio de cálculo padrão: sem piloto, sem
   * faixas e sem comissão de adquirente.
   */
  politica: PoliticaDaLinha | null;
}

/** null quando o negócio não existe, ou a regra de linha não deixa ver. */
export async function buscarNegocio(
  id: string,
  fonte?: FonteDoCliente,
): Promise<Resultado<DetalheDoNegocio | null>> {
  try {
    const supabase = await resolverCliente(fonte);

    const { data: negocio, error } = await supabase
      .from("vw_negocios_lista")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      registrarFalha("vw_negocios_lista.select (detalhe)", error);
      return { situacao: "erro" };
    }
    if (!negocio) return { situacao: "ok", dados: null };

    const [itens, historico, etapas, premissas] = await Promise.all([
      supabase
        .from("negocio_produtos")
        .select("*, produtos(nome, papel, linha_negocio_id), negocio_cobrancas(*)")
        .eq("negocio_id", id)
        .order("criado_em", { ascending: true }),
      supabase
        .from("negocio_historico")
        .select("*")
        .eq("negocio_id", id)
        .order("em", { ascending: false }),
      supabase
        .from("funil_etapas")
        .select("*")
        .eq("funil_id", negocio.funil_id ?? "")
        .order("ordem", { ascending: true }),
      supabase.from("negocio_premissas").select("*").eq("negocio_id", id).maybeSingle(),
    ]);

    if (itens.error) registrarFalha("negocio_produtos.select", itens.error);
    if (historico.error) registrarFalha("negocio_historico.select", historico.error);
    if (etapas.error) registrarFalha("funil_etapas.select (detalhe)", etapas.error);

    // Nome das etapas do histórico, inclusive as que já foram inativadas:
    // o histórico continua mostrando por onde o negócio passou.
    const nomeDaEtapa = new Map<string, string>();
    for (const e of etapas.data ?? []) nomeDaEtapa.set(e.id, e.nome);

    const faltando = [...new Set(
      (historico.data ?? [])
        .flatMap((h) => [h.etapa_de, h.etapa_para])
        .filter((v): v is string => !!v && !nomeDaEtapa.has(v)),
    )];
    if (faltando.length) {
      const { data: outras } = await supabase
        .from("funil_etapas")
        .select("id, nome")
        .in("id", faltando);
      for (const e of outras ?? []) nomeDaEtapa.set(e.id, e.nome);
    }

    // Quem moveu cada etapa.
    const autores = new Map<string, string>();
    const ids = [
      ...new Set((historico.data ?? []).map((h) => h.por).filter((v): v is string => !!v)),
    ];
    if (ids.length) {
      const { data: membros } = await supabase
        .from("membros")
        .select("user_id, nome, email")
        .in("user_id", ids);
      for (const m of membros ?? []) autores.set(m.user_id, m.nome?.trim() || m.email);
    }

    const itensComNome: ItemComProduto[] = (itens.data ?? []).map((i) => {
      const { produtos, negocio_cobrancas, ...resto } = i as ItemDeNegocio & {
        produtos: { nome: string; papel: string | null; linha_negocio_id: string | null } | null;
        negocio_cobrancas: CobrancaDoItem[] | null;
      };
      return {
        ...resto,
        produto_nome: produtos?.nome ?? "Produto removido",
        produto_papel: produtos?.papel ?? null,
        produto_linha_id: produtos?.linha_negocio_id ?? null,
        cobrancas: [...(negocio_cobrancas ?? [])].sort(
          (a, b) => a.ordem - b.ordem || a.criado_em.localeCompare(b.criado_em),
        ),
      };
    });

    // Valor de catálogo das cobranças copiadas, para mostrar o desconto.
    const idsDeCatalogo = [
      ...new Set(
        itensComNome
          .flatMap((i) => i.cobrancas.map((c) => c.produto_cobranca_id))
          .filter((v): v is string => !!v),
      ),
    ];

    const valoresDoCatalogo: Record<string, number> = {};
    if (idsDeCatalogo.length) {
      const { data: doCatalogo, error: erroCatalogo } = await supabase
        .from("produto_cobrancas")
        .select("id, valor")
        .in("id", idsDeCatalogo);

      if (erroCatalogo) {
        registrarFalha("produto_cobrancas.select (referência)", erroCatalogo);
      }
      for (const c of doCatalogo ?? []) valoresDoCatalogo[c.id] = c.valor;
    }

    /*
      A política comercial da linha molPay do negócio. A busca vai pela linha
      dos produtos que ele já tem: `linha_politica` só existe para linha com
      `calculo = 'molpay'`, então achar uma é a mesma pergunta que "este
      negócio calcula pela política molPay?" que o banco faz em
      `recalcular_valores_negocio`.
    */
    const linhasDosItens = [
      ...new Set(
        itensComNome.map((i) => i.produto_linha_id).filter((v): v is string => !!v),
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

      if (erroPolitica) registrarFalha("linha_politica.select (negócio)", erroPolitica);
      politica = achada ?? null;
    }

    return {
      situacao: "ok",
      dados: {
        negocio,
        itens: itensComNome,
        valoresDoCatalogo,
        premissas: premissas.data ?? null,
        politica,
        historico: (historico.data ?? []).map((h) => ({
          ...h,
          de: h.etapa_de ? (nomeDaEtapa.get(h.etapa_de) ?? "Etapa removida") : null,
          para: nomeDaEtapa.get(h.etapa_para) ?? "Etapa removida",
          quem: h.por ? (autores.get(h.por) ?? "Outro membro") : "Sistema",
        })),
        etapas: (etapas.data ?? []).filter((e) => e.ativa),
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("buscarNegocio", erro);
    return { situacao: "erro" };
  }
}

/** Bloco "Negócios" do detalhe da empresa. */
export async function negociosDaEmpresa(
  empresaId: string,
  fonte?: FonteDoCliente,
): Promise<NegocioDaLista[]> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("vw_negocios_lista")
      .select("*")
      .eq("empresa_id", empresaId)
      .order("aberto", { ascending: false })
      .order("etapa_ordem", { ascending: true })
      .limit(50);

    if (error) {
      registrarFalha("vw_negocios_lista.select (empresa)", error);
      return [];
    }
    return data ?? [];
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("negociosDaEmpresa", erro);
    return [];
  }
}

/** Bloco "Negócios" do detalhe do contato (ADM-31). */
export async function negociosDoContato(
  contatoId: string,
  fonte?: FonteDoCliente,
): Promise<NegocioDaLista[]> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("vw_negocios_lista")
      .select("*")
      .eq("contato_id", contatoId)
      .order("aberto", { ascending: false })
      .order("etapa_ordem", { ascending: true })
      .limit(50);

    if (error) {
      registrarFalha("vw_negocios_lista.select (contato)", error);
      return [];
    }
    return data ?? [];
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("negociosDoContato", erro);
    return [];
  }
}

/* ------------------------------------------------------------ Configuração */

export interface Configuracao {
  funis: Funil[];
  etapas: Etapa[];
  produtos: Produto[];
  /** Linhas de negócio do catálogo, ativas e inativas (ADM-39). */
  linhas: LinhaDeNegocio[];
  /** Cobranças de todos os produtos, para o resumo da lista e o Excel. */
  cobrancas: CobrancaDoCatalogo[];
  /** URL assinada da imagem de cada produto, por caminho no bucket. */
  imagens: Record<string, string>;
  motivos: MotivoPerda[];
  /** Campos de todas as etapas, ativos e inativos (ADM-33, etapa C). */
  campos: CampoDeEtapa[];
  /** Quantos negócios cada etapa tem: etapa com negócio não pode inativar. */
  negociosPorEtapa: Record<string, number>;
  /**
   * A política comercial de cada linha que calcula pela molPay, por
   * `linha_negocio_id`. Linha padrão não tem política e não entra aqui
   * (30/10/2026).
   */
  politicas: Record<string, PoliticaDaLinha>;
}

/** Tudo da aba "Funil de negócios", inativos inclusive. */
export async function lerConfiguracao(fonte?: FonteDoCliente): Promise<Resultado<Configuracao>> {
  try {
    const supabase = await resolverCliente(fonte);

    const [funis, etapas, produtos, linhas, cobrancas, motivos, campos, negocios] =
      await Promise.all([
        supabase.from("funis").select("*").order("ordem").order("nome"),
        supabase.from("funil_etapas").select("*").order("ordem"),
        supabase.from("produtos").select("*").order("ordem").order("nome"),
        supabase.from("linhas_negocio").select("*").order("ordem").order("nome"),
        supabase
          .from("produto_cobrancas")
          .select("*")
          .order("ordem")
          .order("criado_em"),
        supabase.from("motivos_perda").select("*").order("ordem").order("nome"),
        supabase.from("etapa_campos").select("*").order("ordem").order("criado_em"),
        supabase.from("negocios").select("etapa_id"),
      ]);

    const politicas = await supabase.from("linha_politica").select("*");
    if (politicas.error) {
      registrarFalha("linha_politica.select (configuração)", politicas.error);
    }

    if (campos.error) registrarFalha("etapa_campos.select (configuração)", campos.error);
    if (linhas.error) registrarFalha("linhas_negocio.select (configuração)", linhas.error);
    if (cobrancas.error) {
      registrarFalha("produto_cobrancas.select (configuração)", cobrancas.error);
    }

    if (funis.error || etapas.error || produtos.error || motivos.error) {
      registrarFalha(
        "configuracao do funil",
        funis.error ?? etapas.error ?? produtos.error ?? motivos.error,
      );
      return { situacao: "erro" };
    }

    const negociosPorEtapa: Record<string, number> = {};
    for (const n of negocios.data ?? []) {
      negociosPorEtapa[n.etapa_id] = (negociosPorEtapa[n.etapa_id] ?? 0) + 1;
    }

    const imagens = await imagensDosProdutos(
      (produtos.data ?? []).map((p) => p.imagem_caminho),
      supabase,
    );

    return {
      situacao: "ok",
      dados: {
        funis: funis.data ?? [],
        etapas: etapas.data ?? [],
        produtos: produtos.data ?? [],
        linhas: linhas.data ?? [],
        cobrancas: cobrancas.data ?? [],
        imagens,
        motivos: motivos.data ?? [],
        campos: campos.data ?? [],
        negociosPorEtapa,
        politicas: Object.fromEntries(
          (politicas.data ?? []).map((p) => [p.linha_negocio_id, p]),
        ),
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("lerConfiguracao", erro);
    return { situacao: "erro" };
  }
}

/* ------------------------------------------------- Simulação da RAP */

/**
 * Os 12 meses da Receita Anual Potencial molPay, direto de `simular_rap`.
 *
 * `premissas` sobrescreve o que está gravado SEM gravar nada: é o que o
 * popup "Como chegamos na RAP" usa para simular enquanto a pessoa digita.
 * Manda só o que foi preenchido; o banco completa o resto com o valor
 * gravado e, na falta dele, com o padrão da linha.
 *
 * Negócio sem produto molPay devolve lista vazia, que é o que a função do
 * banco faz: não há política para aplicar.
 */
export async function simularRap(
  negocioId: string,
  premissas?: Record<string, number> | null,
  fonte?: FonteDoCliente,
): Promise<MesSimulado[]> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase.rpc("simular_rap", {
      p_negocio: negocioId,
      p_premissas: premissas && Object.keys(premissas).length ? premissas : undefined,
    });

    if (error) {
      registrarFalha("simular_rap", error);
      return [];
    }
    return (data ?? []) as MesSimulado[];
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("simularRap", erro);
    return [];
  }
}

/* ----------------------------------------------- Produto do catálogo */

export interface ProdutoDoCatalogo {
  produto: Produto;
  /** Cobranças do produto, ativas e inativas, na ordem do cadastro. */
  cobrancas: CobrancaDoCatalogo[];
  /** Linhas de negócio para o seletor. Inativa só entra se for a do produto. */
  linhas: LinhaDeNegocio[];
}

/** A página de edição do produto. null quando ele não existe. */
export async function buscarProdutoDoCatalogo(
  id: string,
  fonte?: FonteDoCliente,
): Promise<Resultado<ProdutoDoCatalogo | null>> {
  try {
    const supabase = await resolverCliente(fonte);

    const { data: produto, error } = await supabase
      .from("produtos")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      registrarFalha("produtos.select (detalhe)", error);
      return { situacao: "erro" };
    }
    if (!produto) return { situacao: "ok", dados: null };

    const [cobrancas, linhas] = await Promise.all([
      supabase
        .from("produto_cobrancas")
        .select("*")
        .eq("produto_id", id)
        .order("ordem")
        .order("criado_em"),
      supabase.from("linhas_negocio").select("*").order("ordem").order("nome"),
    ]);

    if (cobrancas.error) registrarFalha("produto_cobrancas.select", cobrancas.error);
    if (linhas.error) registrarFalha("linhas_negocio.select", linhas.error);

    return {
      situacao: "ok",
      dados: {
        produto,
        cobrancas: cobrancas.data ?? [],
        // Linha inativa some do seletor, menos a que o produto já usa: sem
        // isso, salvar o produto trocaria a linha dele sem ninguém pedir.
        linhas: (linhas.data ?? []).filter(
          (l) => l.ativo || l.id === produto.linha_negocio_id,
        ),
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("buscarProdutoDoCatalogo", erro);
    return { situacao: "erro" };
  }
}

/**
 * URL assinada da imagem de vários produtos de uma vez. O bucket é privado,
 * então a lista não consegue usar o caminho direto; assinar em lote evita uma
 * ida ao Storage por produto. Dez minutos cobrem a visita à tela.
 */
export async function imagensDosProdutos(
  caminhos: readonly (string | null)[],
  fonte?: FonteDoCliente,
): Promise<Record<string, string>> {
  const limpos = [...new Set(caminhos.filter((c): c is string => !!c))];
  if (!limpos.length) return {};

  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase.storage
      .from(BUCKET_PRODUTO)
      .createSignedUrls(limpos, 600);

    if (error) {
      registrarFalha("storage.createSignedUrls (produtos)", error);
      return {};
    }

    const mapa: Record<string, string> = {};
    for (const item of data ?? []) {
      if (item.path && item.signedUrl) mapa[item.path] = item.signedUrl;
    }
    return mapa;
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("imagensDosProdutos", erro);
    return {};
  }
}

/**
 * Link de download curto da imagem ou do anexo do produto. O bucket é
 * privado: só membro lê, e a URL assinada vale um minuto, como nos anexos
 * de campo de etapa.
 */
export async function urlDoArquivoDoProduto(
  caminho: string,
  fonte?: FonteDoCliente,
): Promise<string | null> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase.storage
      .from(BUCKET_PRODUTO)
      .createSignedUrl(caminho, 60);

    if (error) {
      registrarFalha("storage.createSignedUrl (produto)", error);
      return null;
    }
    return data?.signedUrl ?? null;
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("urlDoArquivoDoProduto", erro);
    return null;
  }
}

/**
 * Empresa de cada contato, para o atalho "Criar negócio" da tela Hoje abrir o
 * formulário já com as duas (critério 19). `vw_precisa_acao` traz o nome da
 * empresa, mas não o id.
 */
export async function empresaDosContatos(
  contatoIds: string[],
  fonte?: FonteDoCliente,
): Promise<Record<string, { id: string; nome: string }>> {
  const ids = [...new Set(contatoIds.filter(Boolean))];
  if (!ids.length) return {};

  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("contatos")
      .select("id, empresa_id, empresas(nome)")
      .in("id", ids);

    if (error) {
      registrarFalha("contatos.select (empresa do atalho)", error);
      return {};
    }

    const mapa: Record<string, { id: string; nome: string }> = {};
    for (const linha of data ?? []) {
      const empresa = linha.empresas as { nome: string } | null;
      if (linha.empresa_id && empresa) {
        mapa[linha.id] = { id: linha.empresa_id, nome: empresa.nome };
      }
    }
    return mapa;
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("empresaDosContatos", erro);
    return {};
  }
}

/** Motivos de perda ativos, para o diálogo de Perdido. */
export async function motivosAtivos(fonte?: FonteDoCliente): Promise<MotivoPerda[]> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("motivos_perda")
      .select("*")
      .eq("ativo", true)
      .order("ordem");

    if (error) {
      registrarFalha("motivos_perda.select", error);
      return [];
    }
    return data ?? [];
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("motivosAtivos", erro);
    return [];
  }
}
