import "server-only";
import {
  resolverCliente,
  type ClienteOrbita,
  type FonteDoCliente,
} from "./cliente";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import {
  POR_PAGINA,
  type FiltrosInscricoes,
  type FiltrosSequencias,
} from "@/lib/filtros";
import { nomeCompleto } from "@/lib/rotulos";
import { duracaoEmDias } from "@/lib/sequencia";
import type { Tabela } from "@/lib/supabase/tipos";

export type Sequencia = Tabela<"sequencias">;
export type Passo = Tabela<"sequencia_passos">;
/*
  `contaConectada` e `contasDeEnvio` saíram daqui na ADM-44. A regra de conta
  de envio virou assunto próprio, em `src/lib/contasEnvio.ts` (as funções
  puras) e `src/lib/consultas/contasEnvio.ts` (as consultas), porque deixou
  de ser "um detalhe da sequência" para ser "a caixa de cada comercial".
*/
export type ContaEnvio = Tabela<"contas_envio">;

export type Resultado<T> = { situacao: "erro" } | { situacao: "ok"; dados: T };

export interface SequenciaDaConsulta {
  sequencia: Sequencia;
  lista: { id: string; nome: string; teste: boolean } | null;
  etapas: number;
  dias: number;
  ativos: number;
  responderam: number;
  concluiram: number;
}

export interface PaginaDeSequencias {
  linhas: SequenciaDaConsulta[];
  total: number;
  pagina: number;
  porPagina: number;
}

type Cliente = ClienteOrbita;

/* ------------------------------------------------------------- Consulta */

/**
 * As contagens por sequência saem de duas tabelas pequenas. Uma consulta de
 * cada e o agrupamento aqui evitam uma view só para a tela.
 */
async function resumoPorSequencia(supabase: Cliente) {
  const [passos, inscricoes] = await Promise.all([
    supabase.from("sequencia_passos").select("sequencia_id, espera_dias, ordem"),
    supabase.from("inscricoes").select("sequencia_id, status"),
  ]);

  if (passos.error) registrarFalha("sequencia_passos.select (resumo)", passos.error);
  if (inscricoes.error) registrarFalha("inscricoes.select (resumo)", inscricoes.error);

  const etapas = new Map<string, { espera_dias: number; ordem: number }[]>();
  for (const p of passos.data ?? []) {
    const atuais = etapas.get(p.sequencia_id) ?? [];
    atuais.push({ espera_dias: p.espera_dias, ordem: p.ordem });
    etapas.set(p.sequencia_id, atuais);
  }
  for (const lista of etapas.values()) lista.sort((a, b) => a.ordem - b.ordem);

  const porStatus = new Map<string, Map<string, number>>();
  for (const i of inscricoes.data ?? []) {
    const atual = porStatus.get(i.sequencia_id) ?? new Map<string, number>();
    atual.set(i.status, (atual.get(i.status) ?? 0) + 1);
    porStatus.set(i.sequencia_id, atual);
  }

  return { etapas, porStatus };
}

async function sequenciasFiltradas(
  f: FiltrosSequencias,
  fonte?: FonteDoCliente,
): Promise<Resultado<SequenciaDaConsulta[]>> {
  const supabase = await resolverCliente(fonte);

  let consulta = supabase.from("sequencias").select("*, listas(id, nome, teste)");
  if (f.busca) consulta = consulta.ilike("nome", `%${f.busca}%`);
  if (f.status.length) consulta = consulta.in("status", f.status);
  if (f.lista.length) consulta = consulta.in("lista_id", f.lista);

  const [{ data, error }, resumo] = await Promise.all([
    consulta,
    resumoPorSequencia(supabase),
  ]);

  if (error) {
    registrarFalha("sequencias.select", error);
    return { situacao: "erro" };
  }

  type LinhaSequencia = Sequencia & {
    listas: { id: string; nome: string; teste: boolean } | null;
  };

  const linhas: SequenciaDaConsulta[] = ((data ?? []) as unknown as LinhaSequencia[]).map(
    (s) => {
      const etapas = resumo.etapas.get(s.id) ?? [];
      const status = resumo.porStatus.get(s.id) ?? new Map<string, number>();
      const { listas, ...sequencia } = s;

      return {
        sequencia: sequencia as Sequencia,
        lista: listas,
        etapas: etapas.length,
        dias: duracaoEmDias(etapas),
        ativos: status.get("ativa") ?? 0,
        responderam: status.get("respondeu") ?? 0,
        concluiram: status.get("concluida") ?? 0,
      };
    },
  );

  const sinal = f.decrescente ? -1 : 1;
  linhas.sort((a, b) => {
    if (f.ordem === "ativos") return sinal * (a.ativos - b.ativos);
    if (f.ordem === "status") {
      return sinal * a.sequencia.status.localeCompare(b.sequencia.status);
    }
    if (f.ordem === "lista") {
      return sinal * (a.lista?.nome ?? "").localeCompare(b.lista?.nome ?? "", "pt-BR");
    }
    return sinal * a.sequencia.nome.localeCompare(b.sequencia.nome, "pt-BR");
  });

  return { situacao: "ok", dados: linhas };
}

export async function listarSequencias(
  f: FiltrosSequencias,
  fonte?: FonteDoCliente,
): Promise<Resultado<PaginaDeSequencias>> {
  try {
    const todas = await sequenciasFiltradas(f, fonte);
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
    registrarFalha("listarSequencias", erro);
    return { situacao: "erro" };
  }
}

export async function sequenciasParaExportar(
  f: FiltrosSequencias,
  fonte?: FonteDoCliente,
): Promise<Resultado<SequenciaDaConsulta[]>> {
  try {
    return await sequenciasFiltradas(f, fonte);
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("sequenciasParaExportar", erro);
    return { situacao: "erro" };
  }
}

/** Contagem por status, para os Segmented do topo da consulta. */
export function contarPorStatus(linhas: SequenciaDaConsulta[]) {
  const conta = (status: string) =>
    linhas.filter((l) => l.sequencia.status === status).length;
  return {
    todas: linhas.length,
    ativa: conta("ativa"),
    pausada: conta("pausada"),
    rascunho: conta("rascunho"),
  };
}

/* -------------------------------------------------------------- Detalhe */

export interface DetalheDaSequencia {
  sequencia: Sequencia;
  passos: Passo[];
  lista: { id: string; nome: string; teste: boolean } | null;
  conta: ContaEnvio | null;
  /** Etapas que já enviaram: não dá para remover sem clonar a sequência. */
  passosComEnvio: string[];
  inscritos: number;
}

export async function buscarSequencia(
  id: string,
  fonte?: FonteDoCliente,
): Promise<Resultado<DetalheDaSequencia | null>> {
  try {
    const supabase = await resolverCliente(fonte);

    const { data: sequencia, error } = await supabase
      .from("sequencias")
      .select("*, listas(id, nome, teste)")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      registrarFalha("sequencias.select (detalhe)", error);
      return { situacao: "erro" };
    }
    if (!sequencia) return { situacao: "ok", dados: null };

    const { listas, ...resto } = sequencia as unknown as Sequencia & {
      listas: { id: string; nome: string; teste: boolean } | null;
    };

    const [passos, conta, inscricoes] = await Promise.all([
      supabase
        .from("sequencia_passos")
        .select("*")
        .eq("sequencia_id", id)
        .order("ordem"),
      resto.conta_envio_id
        ? supabase.from("contas_envio").select("*").eq("id", resto.conta_envio_id).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase.from("inscricoes").select("id").eq("sequencia_id", id),
    ]);

    if (passos.error) registrarFalha("sequencia_passos.select", passos.error);
    if (inscricoes.error) registrarFalha("inscricoes.select (detalhe)", inscricoes.error);

    const idsDosPassos = (passos.data ?? []).map((p) => p.id);
    let passosComEnvio: string[] = [];

    if (idsDosPassos.length) {
      const { data: envios, error: erroEnvios } = await supabase
        .from("envios")
        .select("passo_id")
        .in("passo_id", idsDosPassos);

      if (erroEnvios) registrarFalha("envios.select (passos com envio)", erroEnvios);
      passosComEnvio = [
        ...new Set((envios ?? []).map((e) => e.passo_id).filter((v): v is string => !!v)),
      ];
    }

    return {
      situacao: "ok",
      dados: {
        sequencia: resto as Sequencia,
        passos: passos.data ?? [],
        lista: listas,
        conta: (conta.data as ContaEnvio | null) ?? null,
        passosComEnvio,
        inscritos: (inscricoes.data ?? []).length,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("buscarSequencia", erro);
    return { situacao: "erro" };
  }
}

/* ----------------------------------------------------------- Inscrições */

export interface InscricaoDaConsulta {
  id: string;
  contato_id: string;
  nome: string;
  empresa: string | null;
  cidade: string | null;
  email: string | null;
  status: string;
  passo_atual: number;
  proximo_envio_em: string | null;
  ultimo_envio_em: string | null;
  motivo_encerramento: string | null;
  /** Conversa no Gmail, para o menu do cartão do funil. */
  gmail_thread_id: string | null;
}

/** Resposta que um contato mandou dentro desta sequência. */
export interface RespostaDaInscricao {
  inscricao_id: string;
  trecho: string | null;
  etapa: number | null;
  ocorrido_em: string;
  automatica: boolean;
  gmail_thread_id: string | null;
}

export interface PaginaDeInscricoes {
  linhas: InscricaoDaConsulta[];
  total: number;
  pagina: number;
  porPagina: number;
  /** Quantas etapas a sequência tem, para o ToqueMeter. */
  etapas: number;
  contagens: Record<string, number>;
}

async function inscricoesFiltradas(
  sequenciaId: string,
  f: FiltrosInscricoes,
  fonte?: FonteDoCliente,
): Promise<Resultado<{ linhas: InscricaoDaConsulta[]; contagens: Record<string, number> }>> {
  const supabase = await resolverCliente(fonte);

  const { data, error } = await supabase
    .from("inscricoes")
    .select(
      "id, contato_id, status, passo_atual, proximo_envio_em, motivo_encerramento, gmail_thread_id, contatos(nome, sobrenome, email, empresas(nome, cidade))",
    )
    .eq("sequencia_id", sequenciaId);

  if (error) {
    registrarFalha("inscricoes.select", error);
    return { situacao: "erro" };
  }

  type LinhaInscricao = {
    id: string;
    contato_id: string;
    status: string;
    passo_atual: number;
    proximo_envio_em: string | null;
    motivo_encerramento: string | null;
    gmail_thread_id: string | null;
    contatos: {
      nome: string | null;
      sobrenome: string | null;
      email: string | null;
      empresas: { nome: string; cidade: string | null } | null;
    } | null;
  };

  const brutas = (data ?? []) as unknown as LinhaInscricao[];

  // Último envio de cada inscrição, numa consulta só.
  const ultimos = new Map<string, string>();
  if (brutas.length) {
    const { data: envios, error: erroEnvios } = await supabase
      .from("envios")
      .select("inscricao_id, enviado_em")
      .in(
        "inscricao_id",
        brutas.map((i) => i.id),
      );

    if (erroEnvios) registrarFalha("envios.select (último envio)", erroEnvios);
    for (const e of envios ?? []) {
      const atual = ultimos.get(e.inscricao_id);
      if (!atual || e.enviado_em > atual) ultimos.set(e.inscricao_id, e.enviado_em);
    }
  }

  const linhas: InscricaoDaConsulta[] = brutas.map((i) => ({
    id: i.id,
    contato_id: i.contato_id,
    nome: nomeCompleto(i.contatos) || i.contatos?.email || "Sem nome",
    empresa: i.contatos?.empresas?.nome ?? null,
    cidade: i.contatos?.empresas?.cidade ?? null,
    email: i.contatos?.email ?? null,
    status: i.status,
    passo_atual: i.passo_atual,
    proximo_envio_em: i.proximo_envio_em,
    ultimo_envio_em: ultimos.get(i.id) ?? null,
    motivo_encerramento: i.motivo_encerramento,
    gmail_thread_id: i.gmail_thread_id,
  }));

  const contagens: Record<string, number> = { todas: linhas.length };
  for (const l of linhas) contagens[l.status] = (contagens[l.status] ?? 0) + 1;

  const termo = f.busca.toLocaleLowerCase("pt-BR");
  let filtradas = linhas.filter((l) => {
    if (f.status.length && !f.status.includes(l.status)) return false;
    if (f.etapa.length && !f.etapa.includes(String(l.passo_atual))) return false;
    if (!termo) return true;
    return `${l.nome} ${l.empresa ?? ""} ${l.email ?? ""}`
      .toLocaleLowerCase("pt-BR")
      .includes(termo);
  });

  const sinal = f.decrescente ? -1 : 1;
  filtradas = filtradas.sort((a, b) => {
    if (f.ordem === "etapa") return sinal * (a.passo_atual - b.passo_atual);
    if (f.ordem === "status") return sinal * a.status.localeCompare(b.status);
    if (f.ordem === "proximo") {
      // Sem próximo envio vai para o fim.
      const x = a.proximo_envio_em ?? "9999";
      const y = b.proximo_envio_em ?? "9999";
      return sinal * x.localeCompare(y);
    }
    return sinal * a.nome.localeCompare(b.nome, "pt-BR");
  });

  return { situacao: "ok", dados: { linhas: filtradas, contagens } };
}

export async function listarInscricoes(
  sequenciaId: string,
  f: FiltrosInscricoes,
  etapas: number,
  fonte?: FonteDoCliente,
): Promise<Resultado<PaginaDeInscricoes>> {
  try {
    const todas = await inscricoesFiltradas(sequenciaId, f, fonte);
    if (todas.situacao === "erro") return todas;

    const de = (f.pagina - 1) * POR_PAGINA;

    return {
      situacao: "ok",
      dados: {
        linhas: todas.dados.linhas.slice(de, de + POR_PAGINA),
        total: todas.dados.linhas.length,
        pagina: f.pagina,
        porPagina: POR_PAGINA,
        etapas,
        contagens: todas.dados.contagens,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("listarInscricoes", erro);
    return { situacao: "erro" };
  }
}

export async function inscricoesParaExportar(
  sequenciaId: string,
  f: FiltrosInscricoes,
  fonte?: FonteDoCliente,
): Promise<Resultado<InscricaoDaConsulta[]>> {
  try {
    const todas = await inscricoesFiltradas(sequenciaId, f, fonte);
    if (todas.situacao === "erro") return todas;
    return { situacao: "ok", dados: todas.dados.linhas };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("inscricoesParaExportar", erro);
    return { situacao: "erro" };
  }
}

/* --------------------------------------------------------------- Funil */

export interface DadosDoFunil {
  linhas: InscricaoDaConsulta[];
  /** Uma resposta por inscrição: a mais recente. */
  respostas: Record<string, RespostaDaInscricao>;
  contagens: Record<string, number>;
}

/**
 * As respostas de uma sequência. Vêm de `atividades`, não de `vw_precisa_acao`,
 * porque o funil mostra quem respondeu mesmo depois de marcado como tratado.
 */
async function respostasDaSequencia(
  sequenciaId: string,
  fonte?: FonteDoCliente,
): Promise<RespostaDaInscricao[]> {
  const supabase = await resolverCliente(fonte);

  const { data, error } = await supabase
    .from("atividades")
    .select("descricao, dados, ocorrido_em")
    .eq("tipo", "resposta")
    .eq("dados->>sequencia_id", sequenciaId)
    .order("ocorrido_em", { ascending: false });

  if (error) {
    registrarFalha("atividades.select (respostas do funil)", error);
    return [];
  }

  type Linha = {
    descricao: string | null;
    ocorrido_em: string;
    dados: {
      inscricao_id?: string;
      etapa?: number;
      automatica?: boolean;
      gmail_thread_id?: string;
    } | null;
  };

  return ((data ?? []) as unknown as Linha[])
    .filter((a) => !!a.dados?.inscricao_id)
    .map((a) => ({
      inscricao_id: a.dados!.inscricao_id as string,
      trecho: a.descricao,
      etapa: a.dados?.etapa ?? null,
      ocorrido_em: a.ocorrido_em,
      automatica: !!a.dados?.automatica,
      gmail_thread_id: a.dados?.gmail_thread_id ?? null,
    }));
}

/**
 * Tudo que o funil precisa, nas mesmas regras de busca e filtro da Lista.
 * As duas consultas não dependem uma da outra, então vão juntas.
 */
export async function dadosDoFunil(
  sequenciaId: string,
  f: FiltrosInscricoes,
  fonte?: FonteDoCliente,
): Promise<Resultado<DadosDoFunil>> {
  try {
    const [inscricoes, respostas] = await Promise.all([
      inscricoesFiltradas(sequenciaId, f, fonte),
      respostasDaSequencia(sequenciaId, fonte),
    ]);

    if (inscricoes.situacao === "erro") return inscricoes;

    // A consulta vem da mais recente para a mais antiga: a primeira de cada
    // inscrição é a que vale.
    const porInscricao: Record<string, RespostaDaInscricao> = {};
    for (const r of respostas) {
      if (!porInscricao[r.inscricao_id]) porInscricao[r.inscricao_id] = r;
    }

    return {
      situacao: "ok",
      dados: {
        linhas: inscricoes.dados.linhas,
        respostas: porInscricao,
        contagens: inscricoes.dados.contagens,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("dadosDoFunil", erro);
    return { situacao: "erro" };
  }
}

/* --------------------------------------------------------------- Prévia */

export interface ContatoDaPreviaDaSequencia {
  id: string;
  nome: string | null;
  sobrenome: string | null;
  empresa: string | null;
  cargo: string | null;
  email: string | null;
}

/**
 * Contatos reais para a prévia do editor: os da lista vinculada ou, sem lista,
 * qualquer contato com e-mail.
 */
export async function contatosParaPrevia(
  listaId: string | null,
  limite = 20,
  fonte?: FonteDoCliente,
): Promise<ContatoDaPreviaDaSequencia[]> {
  try {
    const supabase = await resolverCliente(fonte);

    let ids: string[] | null = null;
    if (listaId) {
      const { data, error } = await supabase.rpc("lista_membros", { p_lista: listaId });
      if (error) registrarFalha("lista_membros (prévia da sequência)", error);
      ids = (data ?? []).map((m) => m.contato_id).slice(0, limite);
      if (!ids.length) return [];
    }

    let consulta = supabase
      .from("contatos")
      .select("id, nome, sobrenome, cargo, email, empresas(nome)")
      .not("email", "is", null)
      .limit(limite);

    if (ids) consulta = consulta.in("id", ids);

    const { data, error } = await consulta;
    if (error) {
      registrarFalha("contatos.select (prévia da sequência)", error);
      return [];
    }

    type Linha = {
      id: string;
      nome: string | null;
      sobrenome: string | null;
      cargo: string | null;
      email: string | null;
      empresas: { nome: string } | null;
    };

    return ((data ?? []) as unknown as Linha[]).map((c) => ({
      id: c.id,
      nome: c.nome,
      sobrenome: c.sobrenome,
      cargo: c.cargo,
      email: c.email,
      empresa: c.empresas?.nome ?? null,
    }));
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("contatosParaPrevia", erro);
    return [];
  }
}
