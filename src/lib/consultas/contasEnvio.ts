import "server-only";
import { resolverCliente, type FonteDoCliente } from "./cliente";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import { inicioDoDiaSP } from "@/lib/motor";
import {
  situacaoDaConta,
  type ContaDeEnvio,
  type SituacaoDaConta,
} from "@/lib/contasEnvio";
import {
  POR_PAGINA,
  type FiltrosContasEnvio,
} from "@/lib/filtros";

/**
 * As consultas das contas de envio (ADM-44).
 *
 * `contas_envio` é pequena por natureza: uma linha por comercial. Por isso
 * tudo aqui lê a tabela inteira e cruza na memória, em vez de pedir uma view
 * nova ao banco para cada tela. Filtro, ordenação e página acontecem depois
 * do cruzamento, que é o mesmo caminho da consulta de sequências.
 *
 * Quem decide o que cada pessoa enxerga continua sendo a policy: qualquer
 * membro LÊ `contas_envio`, e nenhuma escreve direto. O que muda por perfil
 * é o que a tela faz com o que leu.
 */

export type Resultado<T> = { situacao: "erro" } | { situacao: "ok"; dados: T };

const COLUNAS =
  "id, email, nome_remetente, assinatura, ativa, limite_diario, vault_secret_id, envios_pausados_em, user_id, criado_em";

/** Uma conta com o dono e o quanto já saiu hoje por ela. */
export interface LinhaDaContaDeEnvio {
  conta: ContaDeEnvio;
  criadoEm: string;
  donoNome: string | null;
  donoEmail: string | null;
  enviadosHoje: number;
  situacao: SituacaoDaConta;
  /** Quantas sequências ativas dependem desta conta agora. */
  sequenciasAtivas: number;
}

export interface PaginaDeContasDeEnvio {
  linhas: LinhaDaContaDeEnvio[];
  total: number;
  pagina: number;
  porPagina: number;
}

/* ------------------------------------------------------- A minha conta */

export interface MinhaContaDeEnvio {
  conta: ContaDeEnvio | null;
  enviadosHoje: number;
  sequenciasAtivas: number;
}

/**
 * A conta de envio de quem está olhando, para o card "Meu Gmail de envio".
 *
 * Devolve `conta: null` quando a pessoa ainda não conectou, que é um estado
 * legítimo e não um erro: é como todo mundo começa.
 */
export async function minhaContaDeEnvio(
  meuUserId: string | null,
  fonte?: FonteDoCliente,
): Promise<Resultado<MinhaContaDeEnvio>> {
  if (!meuUserId) {
    return { situacao: "ok", dados: { conta: null, enviadosHoje: 0, sequenciasAtivas: 0 } };
  }

  try {
    const supabase = await resolverCliente(fonte);

    const { data, error } = await supabase
      .from("contas_envio")
      .select(COLUNAS)
      .eq("user_id", meuUserId)
      .maybeSingle();

    if (error) {
      registrarFalha("contas_envio.select (minha)", error);
      return { situacao: "erro" };
    }
    if (!data) {
      return {
        situacao: "ok",
        dados: { conta: null, enviadosHoje: 0, sequenciasAtivas: 0 },
      };
    }

    const conta = data as ContaDeEnvio;

    const [enviados, sequencias] = await Promise.all([
      supabase
        .from("envios")
        .select("id", { count: "exact", head: true })
        .eq("conta_envio_id", conta.id)
        .eq("status", "enviado")
        .gte("enviado_em", inicioDoDiaSP().toISOString()),
      supabase
        .from("sequencias")
        .select("id", { count: "exact", head: true })
        .eq("conta_envio_id", conta.id)
        .eq("status", "ativa"),
    ]);

    if (enviados.error) registrarFalha("envios.count (minha conta)", enviados.error);
    if (sequencias.error) {
      registrarFalha("sequencias.count (minha conta)", sequencias.error);
    }

    return {
      situacao: "ok",
      dados: {
        conta,
        enviadosHoje: enviados.count ?? 0,
        sequenciasAtivas: sequencias.count ?? 0,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("minhaContaDeEnvio", erro);
    return { situacao: "erro" };
  }
}

/* ---------------------------------------------------- Todas, com o dono */

/**
 * Todas as contas com dono, enviados de hoje e sequências ativas.
 *
 * Base da página do Super Admin e do seletor do editor. Quatro consultas
 * curtas em paralelo custam menos que uma view nova, e `contas_envio` tem uma
 * linha por comercial.
 */
async function contasComDono(
  fonte?: FonteDoCliente,
): Promise<Resultado<LinhaDaContaDeEnvio[]>> {
  const supabase = await resolverCliente(fonte);

  const [contas, membros, envios, sequencias] = await Promise.all([
    supabase.from("contas_envio").select(COLUNAS).order("criado_em"),
    supabase.from("membros").select("user_id, nome, email"),
    supabase
      .from("envios")
      .select("conta_envio_id")
      .eq("status", "enviado")
      .gte("enviado_em", inicioDoDiaSP().toISOString()),
    supabase.from("sequencias").select("conta_envio_id").eq("status", "ativa"),
  ]);

  if (contas.error) {
    registrarFalha("contas_envio.select (todas)", contas.error);
    return { situacao: "erro" };
  }
  if (membros.error) registrarFalha("membros.select (contas)", membros.error);
  if (envios.error) registrarFalha("envios.select (contas)", envios.error);
  if (sequencias.error) {
    registrarFalha("sequencias.select (contas)", sequencias.error);
  }

  const donos = new Map(
    (membros.data ?? []).map((m) => [m.user_id, { nome: m.nome, email: m.email }]),
  );

  const enviadosPorConta = new Map<string, number>();
  for (const envio of envios.data ?? []) {
    if (!envio.conta_envio_id) continue;
    enviadosPorConta.set(
      envio.conta_envio_id,
      (enviadosPorConta.get(envio.conta_envio_id) ?? 0) + 1,
    );
  }

  const sequenciasPorConta = new Map<string, number>();
  for (const s of sequencias.data ?? []) {
    if (!s.conta_envio_id) continue;
    sequenciasPorConta.set(
      s.conta_envio_id,
      (sequenciasPorConta.get(s.conta_envio_id) ?? 0) + 1,
    );
  }

  type LinhaCrua = ContaDeEnvio & { criado_em: string };

  const linhas = ((contas.data ?? []) as unknown as LinhaCrua[]).map((linha) => {
    const { criado_em, ...conta } = linha;
    const dono = conta.user_id ? donos.get(conta.user_id) : null;

    return {
      conta: conta as ContaDeEnvio,
      criadoEm: criado_em,
      donoNome: dono?.nome ?? null,
      donoEmail: dono?.email ?? null,
      enviadosHoje: enviadosPorConta.get(conta.id) ?? 0,
      situacao: situacaoDaConta(conta as ContaDeEnvio),
      sequenciasAtivas: sequenciasPorConta.get(conta.id) ?? 0,
    };
  });

  return { situacao: "ok", dados: linhas };
}

/** As contas que o seletor do editor da sequência oferece. */
export async function contasParaSeletor(
  fonte?: FonteDoCliente,
): Promise<LinhaDaContaDeEnvio[]> {
  try {
    const resultado = await contasComDono(fonte);
    return resultado.situacao === "ok" ? resultado.dados : [];
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("contasParaSeletor", erro);
    return [];
  }
}

/* -------------------------------------------------- A página de consulta */

function filtradas(
  linhas: LinhaDaContaDeEnvio[],
  f: FiltrosContasEnvio,
): LinhaDaContaDeEnvio[] {
  const busca = f.busca.trim().toLowerCase();

  const achadas = linhas.filter((l) => {
    if (f.estado !== "todas" && l.situacao !== f.estado) return false;
    if (!busca) return true;
    return (
      l.conta.email.toLowerCase().includes(busca) ||
      (l.donoNome ?? "").toLowerCase().includes(busca) ||
      (l.donoEmail ?? "").toLowerCase().includes(busca)
    );
  });

  const sinal = f.decrescente ? -1 : 1;
  const nome = (l: LinhaDaContaDeEnvio) => l.donoNome ?? l.donoEmail ?? "";

  achadas.sort((a, b) => {
    if (f.ordem === "enviados") return sinal * (a.enviadosHoje - b.enviadosHoje);
    if (f.ordem === "estado") return sinal * a.situacao.localeCompare(b.situacao);
    if (f.ordem === "email") {
      return sinal * a.conta.email.localeCompare(b.conta.email, "pt-BR");
    }
    // Sem dono vai para o fim: é o que precisa de alguém.
    return sinal * (nome(a) || "zzz").localeCompare(nome(b) || "zzz", "pt-BR");
  });

  return achadas;
}

export async function listarContasDeEnvio(
  f: FiltrosContasEnvio,
  fonte?: FonteDoCliente,
): Promise<Resultado<PaginaDeContasDeEnvio>> {
  try {
    const todas = await contasComDono(fonte);
    if (todas.situacao === "erro") return todas;

    const achadas = filtradas(todas.dados, f);
    const de = (f.pagina - 1) * POR_PAGINA;

    return {
      situacao: "ok",
      dados: {
        linhas: achadas.slice(de, de + POR_PAGINA),
        total: achadas.length,
        pagina: f.pagina,
        porPagina: POR_PAGINA,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("listarContasDeEnvio", erro);
    return { situacao: "erro" };
  }
}

export async function contasDeEnvioParaExportar(
  f: FiltrosContasEnvio,
  fonte?: FonteDoCliente,
): Promise<Resultado<LinhaDaContaDeEnvio[]>> {
  try {
    const todas = await contasComDono(fonte);
    if (todas.situacao === "erro") return todas;
    return { situacao: "ok", dados: filtradas(todas.dados, f) };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("contasDeEnvioParaExportar", erro);
    return { situacao: "erro" };
  }
}

/** Contagem por estado, para os Segmented do topo da consulta. */
export function contarPorEstado(linhas: LinhaDaContaDeEnvio[]) {
  const conta = (situacao: SituacaoDaConta) =>
    linhas.filter((l) => l.situacao === situacao).length;

  return {
    todas: linhas.length,
    conectada: conta("conectada"),
    desconectada: conta("desconectada"),
    desativada: conta("desativada"),
    pausada: conta("pausada"),
  };
}
