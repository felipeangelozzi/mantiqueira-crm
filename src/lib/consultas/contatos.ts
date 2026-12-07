import "server-only";
import { resolverCliente, type FonteDoCliente } from "./cliente";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import { POR_PAGINA, escaparFiltro, type FiltrosContatos } from "@/lib/filtros";
import { normalizarEmail } from "@/lib/cadastros";
import type { Tabela, Visao } from "@/lib/supabase/tipos";
import type { Atividade, Empresa, Resultado } from "./empresas";

export type ContatoDaLista = Visao<"vw_contatos_lista">;
export type Contato = Tabela<"contatos">;
export type Inscricao = Tabela<"inscricoes">;

export interface PaginaDeContatos {
  linhas: ContatoDaLista[];
  total: number;
  pagina: number;
  porPagina: number;
}

/**
 * O pedaço do construtor de consulta que os filtros usam. Tipar só o que é
 * necessário deixa `aplicarFiltros` servir à lista e à exportação, sem
 * repetir o corpo (mesmo recorte de `consultas/negocios.ts`).
 */
interface Filtravel<T> {
  or(filtro: string): T;
  in(coluna: string, valores: readonly unknown[]): T;
  is(coluna: string, valor: null): T;
}

function aplicarFiltros<T extends Filtravel<T>>(consulta: T, f: FiltrosContatos): T {
  let c = consulta;

  if (f.busca) {
    const termo = escaparFiltro(f.busca);
    c = c.or(
      [
        `nome_completo.ilike.%${termo}%`,
        `email.ilike.%${termo}%`,
        `empresa.ilike.%${termo}%`,
      ].join(","),
    );
  }

  if (f.qualidade.length) c = c.in("qualidade_email", f.qualidade);
  if (f.papel.length) c = c.in("papel", f.papel);
  if (f.origem.length) c = c.in("origem_consentimento", f.origem);
  if (f.uf.length) c = c.in("uf", f.uf);

  if (f.situacao.length) {
    // "sem" é o contato que nunca entrou em sequência.
    const semSequencia = f.situacao.includes("sem");
    const status = f.situacao.filter((s) => s !== "sem");

    if (semSequencia && status.length) {
      c = c.or(
        `ultima_inscricao_status.is.null,ultima_inscricao_status.in.(${status.join(",")})`,
      );
    } else if (semSequencia) {
      c = c.is("ultima_inscricao_status", null);
    } else {
      c = c.in("ultima_inscricao_status", status);
    }
  }

  return c;
}

export async function listarContatos(
  f: FiltrosContatos,
  fonte?: FonteDoCliente,
): Promise<Resultado<PaginaDeContatos>> {
  try {
    const supabase = await resolverCliente(fonte);

    let consulta = supabase.from("vw_contatos_lista").select("*", { count: "exact" });

    consulta = aplicarFiltros(consulta, f);

    consulta = consulta
      .order("nome_completo", { ascending: true, nullsFirst: false })
      .order("email", { ascending: true, nullsFirst: false });

    const de = (f.pagina - 1) * POR_PAGINA;
    consulta = consulta.range(de, de + POR_PAGINA - 1);

    const { data, error, count } = await consulta;

    if (error) {
      registrarFalha("vw_contatos_lista.select", error);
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
    registrarFalha("listarContatos", erro);
    return { situacao: "erro" };
  }
}

/** Contagem por qualidade de e-mail, para o Segmented do topo. */
export async function contagemPorQualidade(fonte?: FonteDoCliente): Promise<Record<string, number>> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("vw_contatos_lista")
      .select("qualidade_email");

    if (error) {
      registrarFalha("contagemPorQualidade", error);
      return {};
    }

    const contagem: Record<string, number> = { todos: data?.length ?? 0 };
    for (const linha of data ?? []) {
      const chave = linha.qualidade_email ?? "nao_avaliado";
      contagem[chave] = (contagem[chave] ?? 0) + 1;
    }
    return contagem;
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("contagemPorQualidade", erro);
    return {};
  }
}

/** UFs e origens distintas, para os seletores. */
export async function opcoesDeContatos(fonte?: FonteDoCliente) {
  const vazio = { ufs: [] as string[], origens: [] as string[] };
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("vw_contatos_lista")
      .select("uf, origem_consentimento");

    if (error) {
      registrarFalha("opcoesDeContatos", error);
      return vazio;
    }

    const unicos = (valores: (string | null)[]) =>
      [...new Set(valores.filter((v): v is string => !!v))].sort((a, b) =>
        a.localeCompare(b, "pt-BR"),
      );

    return {
      ufs: unicos((data ?? []).map((l) => l.uf)),
      origens: unicos((data ?? []).map((l) => l.origem_consentimento)),
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("opcoesDeContatos", erro);
    return vazio;
  }
}

/** Mesmos filtros da tela, sem paginação: é o que vai para o Excel. */
export async function contatosParaExportar(
  f: FiltrosContatos,
  fonte?: FonteDoCliente,
): Promise<Resultado<ContatoDaLista[]>> {
  try {
    const supabase = await resolverCliente(fonte);

    const consulta = aplicarFiltros(
      supabase.from("vw_contatos_lista").select("*"),
      f,
    )
      .order("nome_completo", { ascending: true, nullsFirst: false })
      .order("email", { ascending: true, nullsFirst: false })
      .limit(5000);

    const { data, error } = await consulta;

    if (error) {
      registrarFalha("vw_contatos_lista.select (exportar)", error);
      return { situacao: "erro" };
    }
    return { situacao: "ok", dados: data ?? [] };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("contatosParaExportar", erro);
    return { situacao: "erro" };
  }
}

export interface InscricaoDoContato extends Inscricao {
  sequencia_nome: string;
}

export interface DetalheDoContato {
  contato: Contato;
  empresa: Empresa | null;
  inscricoes: InscricaoDoContato[];
  atividades: Atividade[];
  autores: Map<string, string>;
}

/** null quando o contato não existe, ou a regra de linha não deixa ver. */
export async function buscarContato(
  id: string,
  fonte?: FonteDoCliente,
): Promise<Resultado<DetalheDoContato | null>> {
  try {
    const supabase = await resolverCliente(fonte);

    const { data: contato, error } = await supabase
      .from("contatos")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      registrarFalha("contatos.select (detalhe)", error);
      return { situacao: "erro" };
    }
    if (!contato) return { situacao: "ok", dados: null };

    const [empresa, inscricoes, atividades] = await Promise.all([
      contato.empresa_id
        ? supabase.from("empresas").select("*").eq("id", contato.empresa_id).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase
        .from("inscricoes")
        .select("*, sequencias(nome)")
        .eq("contato_id", id)
        .order("inscrito_em", { ascending: false }),
      supabase
        .from("atividades")
        .select("*")
        .eq("contato_id", id)
        .order("ocorrido_em", { ascending: false })
        .limit(100),
    ]);

    if (empresa.error) registrarFalha("empresas.select (contato)", empresa.error);
    if (inscricoes.error) registrarFalha("inscricoes.select (contato)", inscricoes.error);
    if (atividades.error) {
      registrarFalha("atividades.select (contato)", atividades.error);
    }

    // Nome de quem registrou cada atividade, como no detalhe da empresa.
    const autores = new Map<string, string>();
    const ids = [
      ...new Set((atividades.data ?? []).map((a) => a.criado_por).filter(Boolean)),
    ];
    if (ids.length) {
      const { data: membros } = await supabase
        .from("membros")
        .select("user_id, nome, email")
        .in("user_id", ids as string[]);
      for (const m of membros ?? []) autores.set(m.user_id, m.nome?.trim() || m.email);
    }

    const comNome: InscricaoDoContato[] = (inscricoes.data ?? []).map((i) => {
      const { sequencias, ...resto } = i as Inscricao & {
        sequencias: { nome: string } | null;
      };
      return { ...resto, sequencia_nome: sequencias?.nome ?? "Sequência removida" };
    });

    return {
      situacao: "ok",
      dados: {
        contato,
        empresa: empresa.data ?? null,
        inscricoes: comNome,
        atividades: atividades.data ?? [],
        autores,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("buscarContato", erro);
    return { situacao: "erro" };
  }
}

/**
 * Procura contato com o mesmo e-mail, para o formulário avisar antes de
 * salvar. `ilike` sem curinga compara sem diferenciar maiúscula, que é o que
 * a regra pede; `ignorar` tira o próprio contato quando a tela está editando.
 */
export async function contatoComEmail(
  email: string,
  ignorar?: string,
  fonte?: FonteDoCliente,
): Promise<{ id: string; nome: string } | null> {
  const procurado = normalizarEmail(email);
  if (!procurado) return null;

  try {
    const supabase = await resolverCliente(fonte);
    let consulta = supabase
      .from("contatos")
      .select("id, nome, sobrenome, email")
      .ilike("email", procurado)
      .limit(2);

    if (ignorar) consulta = consulta.neq("id", ignorar);

    const { data, error } = await consulta;

    if (error) {
      registrarFalha("contatos.select (duplicado)", error);
      return null;
    }

    const achado = data?.[0];
    if (!achado) return null;

    return {
      id: achado.id,
      nome:
        [achado.nome, achado.sobrenome].filter(Boolean).join(" ").trim() ||
        achado.email ||
        "Sem nome",
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("contatoComEmail", erro);
    return null;
  }
}
