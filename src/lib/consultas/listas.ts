import "server-only";
import {
  resolverCliente,
  type ClienteOrbita,
  type FonteDoCliente,
} from "./cliente";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import {
  POR_PAGINA,
  type FiltrosListas,
  type FiltrosPrevia,
} from "@/lib/filtros";
import { grupoDoLote, nomeCompleto } from "@/lib/rotulos";
import type { Tabela } from "@/lib/supabase/tipos";

export type Lista = Tabela<"listas">;
export type ContatoManual = Tabela<"lista_contatos_manuais">;

export type Resultado<T> = { situacao: "erro" } | { situacao: "ok"; dados: T };

/** Sequência que usa uma lista, só o que a consulta mostra. */
export interface UsoDaLista {
  id: string;
  nome: string;
  status: string;
}

export interface ListaDaConsulta {
  lista: Lista;
  /** Quantos estão na lista agora, pela função lista_membros. */
  contatos: number;
  usos: UsoDaLista[];
}

export interface PaginaDeListas {
  linhas: ListaDaConsulta[];
  total: number;
  pagina: number;
  porPagina: number;
}

/** Contato como a prévia da lista mostra. */
export interface ContatoDaLista {
  id: string;
  nome: string;
  email: string | null;
  cargo: string | null;
  empresa: string | null;
  segmento: string | null;
  /** Todos os segmentos da clínica; o filtro da prévia olha qualquer um. */
  segmentos: string[];
  lote: string | null;
  qualidade_email: string;
  score_total: number | null;
  origem: "filtro" | "manual";
}

export interface PaginaDeContatos {
  linhas: ContatoDaLista[];
  total: number;
  /** Total sem paginar nem filtrar a prévia: o "N contatos nesta lista". */
  totalNaLista: number;
  pelosFiltros: number;
  aMao: number;
  pagina: number;
  porPagina: number;
}

type Cliente = ClienteOrbita;

/* ------------------------------------------------------------- Consulta */

/**
 * Quem usa cada lista. São poucas sequências, então uma consulta só e o
 * agrupamento aqui saem mais baratos do que uma view.
 */
async function usosPorLista(supabase: Cliente): Promise<Map<string, UsoDaLista[]>> {
  const mapa = new Map<string, UsoDaLista[]>();

  const { data, error } = await supabase
    .from("sequencias")
    .select("id, nome, status, lista_id")
    .not("lista_id", "is", null);

  if (error) {
    registrarFalha("sequencias.select (usos da lista)", error);
    return mapa;
  }

  for (const s of data ?? []) {
    if (!s.lista_id) continue;
    const atuais = mapa.get(s.lista_id) ?? [];
    atuais.push({ id: s.id, nome: s.nome, status: s.status });
    mapa.set(s.lista_id, atuais);
  }

  return mapa;
}

/**
 * Quantos contatos cada lista tem agora. A conta só existe dentro de
 * lista_membros, então é uma chamada por lista. São poucas listas e a base tem
 * menos de 200 contatos, então vale a simplicidade.
 */
async function contarMembros(
  supabase: Cliente,
  ids: string[],
): Promise<Map<string, number>> {
  const mapa = new Map<string, number>();

  await Promise.all(
    ids.map(async (id) => {
      const { data, error } = await supabase.rpc("lista_membros", { p_lista: id });
      if (error) {
        registrarFalha("lista_membros", error);
        return;
      }
      mapa.set(id, (data ?? []).length);
    }),
  );

  return mapa;
}

/** Todas as listas que batem no filtro, já com contagem e usos, sem paginar. */
async function listasFiltradas(
  f: FiltrosListas,
  fonte?: FonteDoCliente,
): Promise<Resultado<ListaDaConsulta[]>> {
  const supabase = await resolverCliente(fonte);

  let consulta = supabase.from("listas").select("*");
  if (f.status === "ativas") consulta = consulta.eq("ativa", true);
  if (f.status === "inativas") consulta = consulta.eq("ativa", false);
  if (f.busca) consulta = consulta.ilike("nome", `%${f.busca}%`);
  if (f.tipo === "teste") consulta = consulta.eq("teste", true);
  if (f.tipo === "reais") consulta = consulta.eq("teste", false);

  const [{ data, error }, usos] = await Promise.all([
    consulta,
    usosPorLista(supabase),
  ]);

  if (error) {
    registrarFalha("listas.select", error);
    return { situacao: "erro" };
  }

  let listas = data ?? [];
  if (f.uso === "em_uso") listas = listas.filter((l) => (usos.get(l.id) ?? []).length);
  if (f.uso === "sem_uso") listas = listas.filter((l) => !(usos.get(l.id) ?? []).length);

  const contagens = await contarMembros(
    supabase,
    listas.map((l) => l.id),
  );

  const linhas: ListaDaConsulta[] = listas.map((lista) => ({
    lista,
    contatos: contagens.get(lista.id) ?? 0,
    usos: usos.get(lista.id) ?? [],
  }));

  const sinal = f.decrescente ? -1 : 1;
  linhas.sort((a, b) => {
    if (f.ordem === "contatos") return sinal * (a.contatos - b.contatos);
    if (f.ordem === "atualizado") {
      return sinal * a.lista.atualizado_em.localeCompare(b.lista.atualizado_em);
    }
    return sinal * a.lista.nome.localeCompare(b.lista.nome, "pt-BR");
  });

  return { situacao: "ok", dados: linhas };
}

export async function listarListas(
  f: FiltrosListas,
  fonte?: FonteDoCliente,
): Promise<Resultado<PaginaDeListas>> {
  try {
    const todas = await listasFiltradas(f, fonte);
    if (todas.situacao === "erro") return todas;

    const de = (f.pagina - 1) * POR_PAGINA;

    return {
      situacao: "ok",
      dados: {
        linhas: todas.dados.slice(de, de + POR_PAGINA),
        total: todas.dados.length,
        pagina: f.pagina,
        porPagina: POR_PAGINA,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("listarListas", erro);
    return { situacao: "erro" };
  }
}

/** Mesmas linhas da consulta, sem paginar, para o Exportar Excel. */
export async function listasParaExportar(
  f: FiltrosListas,
  fonte?: FonteDoCliente,
): Promise<Resultado<ListaDaConsulta[]>> {
  try {
    return await listasFiltradas(f, fonte);
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("listasParaExportar", erro);
    return { situacao: "erro" };
  }
}

/* -------------------------------------------------------------- Detalhe */

export interface ManualComContato {
  contato_id: string;
  tipo: string;
  motivo: string | null;
  nome: string;
  empresa: string | null;
}

export interface DetalheDaLista {
  lista: Lista;
  manuais: ManualComContato[];
  usos: UsoDaLista[];
}

export async function buscarLista(
  id: string,
  fonte?: FonteDoCliente,
): Promise<Resultado<DetalheDaLista | null>> {
  try {
    const supabase = await resolverCliente(fonte);

    const { data: lista, error } = await supabase
      .from("listas")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      registrarFalha("listas.select (detalhe)", error);
      return { situacao: "erro" };
    }
    if (!lista) return { situacao: "ok", dados: null };

    const [{ data: manuais, error: erroManuais }, usos] = await Promise.all([
      supabase
        .from("lista_contatos_manuais")
        .select("contato_id, tipo, motivo, contatos(nome, sobrenome, empresas(nome))")
        .eq("lista_id", id),
      usosPorLista(supabase),
    ]);

    if (erroManuais) registrarFalha("lista_contatos_manuais.select", erroManuais);

    type LinhaManual = {
      contato_id: string;
      tipo: string;
      motivo: string | null;
      contatos: {
        nome: string | null;
        sobrenome: string | null;
        empresas: { nome: string } | null;
      } | null;
    };

    const linhas = ((manuais ?? []) as unknown as LinhaManual[]).map((m) => ({
      contato_id: m.contato_id,
      tipo: m.tipo,
      motivo: m.motivo,
      nome: nomeCompleto(m.contatos) || "Sem nome",
      empresa: m.contatos?.empresas?.nome ?? null,
    }));

    linhas.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

    return {
      situacao: "ok",
      dados: { lista, manuais: linhas, usos: usos.get(id) ?? [] },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("buscarLista", erro);
    return { situacao: "erro" };
  }
}

/* --------------------------------------------------------------- Prévia */

/** Todos os contatos da lista agora, com a origem, antes dos filtros da tela. */
async function contatosDaLista(
  listaId: string,
  fonte?: FonteDoCliente,
): Promise<ContatoDaLista[] | null> {
  const supabase = await resolverCliente(fonte);

  const { data: membros, error } = await supabase.rpc("lista_membros", {
    p_lista: listaId,
  });

  if (error) {
    registrarFalha("lista_membros (prévia)", error);
    return null;
  }

  const origens = new Map<string, "filtro" | "manual">();
  for (const m of membros ?? []) {
    origens.set(m.contato_id, m.origem === "manual" ? "manual" : "filtro");
  }

  const ids = [...origens.keys()];
  if (!ids.length) return [];

  const { data, error: erroContatos } = await supabase
    .from("contatos")
    .select(
      "id, nome, sobrenome, email, cargo, qualidade_email, empresas(nome, segmento, segmentos, lote, score_total)",
    )
    .in("id", ids);

  if (erroContatos) {
    registrarFalha("contatos.select (prévia da lista)", erroContatos);
    return null;
  }

  type LinhaContato = {
    id: string;
    nome: string | null;
    sobrenome: string | null;
    email: string | null;
    cargo: string | null;
    qualidade_email: string;
    empresas: {
      nome: string;
      segmento: string | null;
      segmentos: string[] | null;
      lote: string | null;
      score_total: number | null;
    } | null;
  };

  return ((data ?? []) as unknown as LinhaContato[]).map((c) => ({
    id: c.id,
    nome: nomeCompleto(c) || c.email || "Sem nome",
    email: c.email,
    cargo: c.cargo,
    empresa: c.empresas?.nome ?? null,
    segmento: c.empresas?.segmento ?? null,
    segmentos: c.empresas?.segmentos?.length
      ? c.empresas.segmentos
      : c.empresas?.segmento
        ? [c.empresas.segmento]
        : [],
    lote: grupoDoLote(c.empresas?.lote),
    qualidade_email: c.qualidade_email,
    score_total: c.empresas?.score_total ?? null,
    origem: origens.get(c.id) ?? "filtro",
  }));
}

function aplicarFiltrosDaPrevia(
  linhas: ContatoDaLista[],
  f: FiltrosPrevia,
): ContatoDaLista[] {
  const termo = f.busca.toLocaleLowerCase("pt-BR");

  const filtradas = linhas.filter((c) => {
    if (f.origem !== "todos" && c.origem !== f.origem) return false;
    if (f.segmento.length && !c.segmentos.some((s) => f.segmento.includes(s))) return false;
    if (f.qualidade.length && !f.qualidade.includes(c.qualidade_email)) return false;
    if (!termo) return true;
    const alvo = `${c.nome} ${c.empresa ?? ""} ${c.email ?? ""}`.toLocaleLowerCase(
      "pt-BR",
    );
    return alvo.includes(termo);
  });

  const sinal = f.decrescente ? -1 : 1;
  filtradas.sort((a, b) => {
    if (f.ordem === "score") {
      // Sem score vai para o fim nos dois sentidos.
      const x = a.score_total ?? -1;
      const y = b.score_total ?? -1;
      if (x !== y) return sinal * (x - y);
      return a.nome.localeCompare(b.nome, "pt-BR");
    }
    if (f.ordem === "empresa") {
      return sinal * (a.empresa ?? "").localeCompare(b.empresa ?? "", "pt-BR");
    }
    return sinal * a.nome.localeCompare(b.nome, "pt-BR");
  });

  return filtradas;
}

export async function previaDaLista(
  listaId: string,
  f: FiltrosPrevia,
  fonte?: FonteDoCliente,
): Promise<Resultado<PaginaDeContatos>> {
  try {
    const todos = await contatosDaLista(listaId, fonte);
    if (todos == null) return { situacao: "erro" };

    const filtradas = aplicarFiltrosDaPrevia(todos, f);
    const de = (f.pagina - 1) * POR_PAGINA;

    return {
      situacao: "ok",
      dados: {
        linhas: filtradas.slice(de, de + POR_PAGINA),
        total: filtradas.length,
        totalNaLista: todos.length,
        pelosFiltros: todos.filter((c) => c.origem === "filtro").length,
        aMao: todos.filter((c) => c.origem === "manual").length,
        pagina: f.pagina,
        porPagina: POR_PAGINA,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("previaDaLista", erro);
    return { situacao: "erro" };
  }
}

export async function previaParaExportar(
  listaId: string,
  f: FiltrosPrevia,
  fonte?: FonteDoCliente,
): Promise<Resultado<ContatoDaLista[]>> {
  try {
    const todos = await contatosDaLista(listaId, fonte);
    if (todos == null) return { situacao: "erro" };
    return { situacao: "ok", dados: aplicarFiltrosDaPrevia(todos, f) };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("previaParaExportar", erro);
    return { situacao: "erro" };
  }
}

/* -------------------------------------------------------------- Apoios */

/** Lotes que existem no banco, para o filtro do editor. */
export async function lotesDisponiveis(fonte?: FonteDoCliente): Promise<string[]> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase.from("empresas").select("lote");
    if (error) {
      registrarFalha("empresas.select (lotes)", error);
      return [];
    }
    const grupos = new Set<string>();
    for (const e of data ?? []) {
      const grupo = grupoDoLote(e.lote);
      if (grupo) grupos.add(grupo);
    }
    return [...grupos].sort((a, b) => a.localeCompare(b, "pt-BR"));
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("lotesDisponiveis", erro);
    return [];
  }
}

export interface ListaNoSeletor {
  id: string;
  nome: string;
  teste: boolean;
  /** Falsa só para a lista que já está na sequência e saiu de circulação. */
  ativa: boolean;
  contatos: number;
}

/** Listas com a contagem, para o seletor do editor de sequência. */
export async function listasParaSeletor(
  atual?: string | null,
  fonte?: FonteDoCliente,
): Promise<ListaNoSeletor[]> {
  try {
    const supabase = await resolverCliente(fonte);
    // Só lista em circulação. A que já está escolhida na sequência entra
    // mesmo inativa, senão editar a sequência apagaria a lista dela sem a
    // pessoa pedir.
    let consulta = supabase.from("listas").select("id, nome, teste, ativa");
    consulta = atual
      ? consulta.or(`ativa.eq.true,id.eq.${atual}`)
      : consulta.eq("ativa", true);

    const { data, error } = await consulta.order("nome");

    if (error) {
      registrarFalha("listas.select (seletor)", error);
      return [];
    }

    const contagens = await contarMembros(
      supabase,
      (data ?? []).map((l) => l.id),
    );

    return (data ?? []).map((l) => ({
      id: l.id,
      nome: l.nome,
      teste: l.teste,
      ativa: l.ativa,
      contatos: contagens.get(l.id) ?? 0,
    }));
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("listasParaSeletor", erro);
    return [];
  }
}

/** Busca de contatos para o campo "Adicionados à mão". */
export async function buscarContatosParaLista(
  termo: string,
  limite = 8,
  fonte?: FonteDoCliente,
): Promise<ContatoDaLista[]> {
  const texto = termo.trim();
  if (texto.length < 2) return [];

  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("vw_contatos_lista")
      .select("id, nome_completo, email, cargo, empresa, qualidade_email")
      .or(`nome_completo.ilike.%${texto}%,email.ilike.%${texto}%`)
      .limit(limite);

    if (error) {
      registrarFalha("vw_contatos_lista.select (busca)", error);
      return [];
    }

    return (data ?? []).map((c) => ({
      id: c.id ?? "",
      nome: c.nome_completo?.trim() || c.email || "Sem nome",
      email: c.email,
      cargo: c.cargo,
      empresa: c.empresa,
      segmento: null,
      segmentos: [],
      lote: null,
      qualidade_email: c.qualidade_email ?? "nao_avaliado",
      score_total: null,
      origem: "manual" as const,
    }));
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("buscarContatosParaLista", erro);
    return [];
  }
}
