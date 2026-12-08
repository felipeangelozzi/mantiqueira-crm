import "server-only";
import { resolverCliente, type FonteDoCliente } from "./cliente";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import {
  POR_PAGINA,
  escaparFiltro,
  normalizarCnpj,
  padraoCnpj,
  pareceCnpj,
  type FiltrosEmpresas,
} from "@/lib/filtros";
import { dominioDoSite, type EmpresaComparavel } from "@/lib/cadastros";
import type { Tabela, Visao } from "@/lib/supabase/tipos";

export type EmpresaDaLista = Visao<"vw_empresas_lista">;
export type Empresa = Tabela<"empresas">;
export type Contato = Tabela<"contatos">;
export type Atividade = Tabela<"atividades">;

export type Resultado<T> = { situacao: "erro" } | { situacao: "ok"; dados: T };

export interface PaginaDeEmpresas {
  linhas: EmpresaDaLista[];
  total: number;
  pagina: number;
  porPagina: number;
}

/** Coluna da view por nome de ordenação da URL. */
const COLUNA_DE_ORDEM = {
  score: "score_total",
  nome: "nome",
  atividade: "ultima_atividade_em",
  contatos: "qtd_contatos",
} as const;

export async function listarEmpresas(
  f: FiltrosEmpresas,
  fonte?: FonteDoCliente,
): Promise<Resultado<PaginaDeEmpresas>> {
  try {
    const supabase = await resolverCliente(fonte);

    let consulta = supabase
      .from("vw_empresas_lista")
      .select("*", { count: "exact" });

    if (f.busca) {
      const termo = escaparFiltro(f.busca);
      // Quem digita só número está procurando CNPJ, e o banco guarda ele
      // formatado: o padrão com % entre os dígitos casa com a pontuação.
      // A view não traz razao_social: buscar nela daria 400 em toda busca.
      const alternativas = pareceCnpj(f.busca)
        ? [`cnpj.ilike.${padraoCnpj(f.busca)}`, `nome.ilike.%${termo}%`]
        : [`nome.ilike.%${termo}%`];
      consulta =
        alternativas.length > 1
          ? consulta.or(alternativas.join(","))
          : consulta.ilike("nome", `%${termo}%`);
    }

    if (f.lote.length) consulta = consulta.in("lote_grupo", f.lote);
    if (f.segmento.length) consulta = consulta.overlaps("segmentos", f.segmento);
    if (f.estagio.length) consulta = consulta.in("estagio", f.estagio);
    if (f.uf.length) consulta = consulta.in("uf", f.uf);
    if (f.faixa.length) consulta = consulta.in("faixa_faturamento", f.faixa);
    if (f.scoreMin != null) consulta = consulta.gte("score_total", f.scoreMin);
    if (f.scoreMax != null) consulta = consulta.lte("score_total", f.scoreMax);

    // Nulos por último, e o nome como desempate estável.
    consulta = consulta.order(COLUNA_DE_ORDEM[f.ordem], {
      ascending: !f.decrescente,
      nullsFirst: false,
    });
    if (f.ordem !== "nome") consulta = consulta.order("nome", { ascending: true });

    const de = (f.pagina - 1) * POR_PAGINA;
    consulta = consulta.range(de, de + POR_PAGINA - 1);

    const { data, error, count } = await consulta;

    if (error) {
      registrarFalha("vw_empresas_lista.select", error);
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
    registrarFalha("listarEmpresas", erro);
    return { situacao: "erro" };
  }
}

export interface OpcoesDeFiltro {
  lotes: string[];
  segmentos: string[];
  ufs: string[];
  faixas: string[];
}

/**
 * Valores distintos para os seletores. O PostgREST não faz DISTINCT, e com
 * 230 empresas sai mais barato trazer as colunas e agrupar aqui do que criar
 * uma view só para isso.
 */
export async function opcoesDeFiltro(fonte?: FonteDoCliente): Promise<OpcoesDeFiltro> {
  const vazio: OpcoesDeFiltro = { lotes: [], segmentos: [], ufs: [], faixas: [] };

  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("vw_empresas_lista")
      .select("lote_grupo, segmento, uf, faixa_faturamento");

    if (error) {
      registrarFalha("opcoesDeFiltro", error);
      return vazio;
    }

    const unicos = (valores: (string | null)[]) =>
      [...new Set(valores.filter((v): v is string => !!v))].sort((a, b) =>
        a.localeCompare(b, "pt-BR"),
      );

    return {
      lotes: unicos((data ?? []).map((l) => l.lote_grupo)),
      segmentos: unicos((data ?? []).map((l) => l.segmento)),
      ufs: unicos((data ?? []).map((l) => l.uf)),
      faixas: unicos((data ?? []).map((l) => l.faixa_faturamento)),
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("opcoesDeFiltro", erro);
    return vazio;
  }
}

export interface DetalheDaEmpresa {
  empresa: Empresa;
  contatos: Contato[];
  atividades: Atividade[];
  autores: Map<string, string>;
}

/** null quando a empresa não existe (ou a regra de linha não deixa ver). */
export async function buscarEmpresa(
  id: string,
  fonte?: FonteDoCliente,
): Promise<Resultado<DetalheDaEmpresa | null>> {
  try {
    const supabase = await resolverCliente(fonte);

    const { data: empresa, error } = await supabase
      .from("empresas")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      registrarFalha("empresas.select (detalhe)", error);
      return { situacao: "erro" };
    }
    if (!empresa) return { situacao: "ok", dados: null };

    const [{ data: contatos, error: erroContatos }, { data: atividades, error: erroAtividades }] =
      await Promise.all([
        supabase
          .from("contatos")
          .select("*")
          .eq("empresa_id", id)
          .order("nome", { ascending: true }),
        supabase
          .from("atividades")
          .select("*")
          .eq("empresa_id", id)
          .order("ocorrido_em", { ascending: false })
          .limit(100),
      ]);

    if (erroContatos) registrarFalha("contatos.select (detalhe)", erroContatos);
    if (erroAtividades) registrarFalha("atividades.select (detalhe)", erroAtividades);

    // Nome de quem registrou cada atividade.
    const autores = new Map<string, string>();
    const ids = [...new Set((atividades ?? []).map((a) => a.criado_por).filter(Boolean))];
    if (ids.length) {
      const { data: membros } = await supabase
        .from("membros")
        .select("user_id, nome, email")
        .in("user_id", ids as string[]);
      for (const m of membros ?? []) autores.set(m.user_id, m.nome?.trim() || m.email);
    }

    return {
      situacao: "ok",
      dados: {
        empresa,
        contatos: contatos ?? [],
        atividades: atividades ?? [],
        autores,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("buscarEmpresa", erro);
    return { situacao: "erro" };
  }
}

/* --------------------------------------------------- Cadastro (ADM-31) */

/** Mesmos filtros da tela, sem paginação: é o que vai para o Excel. */
export async function empresasParaExportar(
  f: FiltrosEmpresas,
  fonte?: FonteDoCliente,
): Promise<Resultado<EmpresaDaLista[]>> {
  try {
    const supabase = await resolverCliente(fonte);

    let consulta = supabase.from("vw_empresas_lista").select("*");

    if (f.busca) {
      const termo = escaparFiltro(f.busca);
      const alternativas = pareceCnpj(f.busca)
        ? [`cnpj.ilike.${padraoCnpj(f.busca)}`, `nome.ilike.%${termo}%`]
        : [`nome.ilike.%${termo}%`];
      consulta =
        alternativas.length > 1
          ? consulta.or(alternativas.join(","))
          : consulta.ilike("nome", `%${termo}%`);
    }

    if (f.lote.length) consulta = consulta.in("lote_grupo", f.lote);
    if (f.segmento.length) consulta = consulta.overlaps("segmentos", f.segmento);
    if (f.estagio.length) consulta = consulta.in("estagio", f.estagio);
    if (f.uf.length) consulta = consulta.in("uf", f.uf);
    if (f.faixa.length) consulta = consulta.in("faixa_faturamento", f.faixa);
    if (f.scoreMin != null) consulta = consulta.gte("score_total", f.scoreMin);
    if (f.scoreMax != null) consulta = consulta.lte("score_total", f.scoreMax);

    const { data, error } = await consulta
      .order(COLUNA_DE_ORDEM[f.ordem], {
        ascending: !f.decrescente,
        nullsFirst: false,
      })
      .limit(5000);

    if (error) {
      registrarFalha("vw_empresas_lista.select (exportar)", error);
      return { situacao: "erro" };
    }
    return { situacao: "ok", dados: data ?? [] };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("empresasParaExportar", erro);
    return { situacao: "erro" };
  }
}

/**
 * As empresas que podem ser a mesma que está sendo cadastrada: as de CNPJ
 * igual e as de site parecido. A comparação fina fica em `empresaDuplicada`,
 * que é pura e testada; aqui só reduzimos o que vem do banco.
 */
export async function empresasParecidas(
  cnpj: string,
  site: string,
  ignorar?: string,
  fonte?: FonteDoCliente,
): Promise<EmpresaComparavel[]> {
  const digitos = normalizarCnpj(cnpj);
  const dominio = dominioDoSite(site);
  if (digitos.length !== 14 && !dominio) return [];

  try {
    const supabase = await resolverCliente(fonte);

    const alternativas: string[] = [];
    if (digitos.length === 14) alternativas.push(`cnpj.ilike.${padraoCnpj(cnpj)}`);
    if (dominio) alternativas.push(`site.ilike.%${dominio}%`);

    let consulta = supabase
      .from("empresas")
      .select("id, nome, cnpj, site")
      .or(alternativas.join(","))
      .limit(10);

    if (ignorar) consulta = consulta.neq("id", ignorar);

    const { data, error } = await consulta;

    if (error) {
      registrarFalha("empresas.select (duplicado)", error);
      return [];
    }
    return data ?? [];
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("empresasParecidas", erro);
    return [];
  }
}

/** Lotes já usados, como sugestão no campo de texto do formulário. */
export async function lotesExistentes(fonte?: FonteDoCliente): Promise<string[]> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase.from("empresas").select("lote");

    if (error) {
      registrarFalha("empresas.select (lotes)", error);
      return [];
    }

    return [...new Set((data ?? []).map((e) => e.lote).filter((v): v is string => !!v))]
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .slice(0, 50);
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("lotesExistentes", erro);
    return [];
  }
}

/**
 * O caminho do logo de várias empresas, por id.
 *
 * `vw_negocios_lista` não traz `logo_path`, e acrescentar coluna a uma view
 * só por causa de um quadrado no cartão não compensa. São poucas empresas
 * por funil, então uma consulta de uma coluna resolve.
 */
export async function logosDasEmpresas(
  empresaIds: readonly (string | null)[],
  fonte?: FonteDoCliente,
): Promise<Record<string, string>> {
  const ids = [...new Set(empresaIds.filter((v): v is string => !!v))];
  if (!ids.length) return {};

  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("empresas")
      .select("id, logo_path")
      .in("id", ids)
      .not("logo_path", "is", null);

    if (error) {
      registrarFalha("empresas.select (logos)", error);
      return {};
    }

    const mapa: Record<string, string> = {};
    for (const linha of data ?? []) {
      if (linha.logo_path) mapa[linha.id] = linha.logo_path;
    }
    return mapa;
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("logosDasEmpresas", erro);
    return {};
  }
}
