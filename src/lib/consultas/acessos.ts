import "server-only";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import { resolverCliente, type FonteDoCliente } from "@/lib/consultas/cliente";
import { convitesPendentes, type ConviteDaLista } from "@/lib/convite";
import { matrizVazia, type MatrizDePerfil } from "@/lib/permissoes";
import { ehArea, ehNivel } from "@/lib/rotulos";
import {
  POR_PAGINA,
  type FiltrosMembros,
  type OrdemMembros,
} from "@/lib/filtros";

/**
 * Membros e perfis, para a tela Configurações > Acessos (ADM-64).
 *
 * A LISTA INTEIRA VEM DE UMA VEZ, e o filtro, a ordem e a página são feitos
 * aqui, em memória. É deliberado: o time tem três pessoas e vai ter poucas
 * dezenas no melhor dos cenários. Paginar no banco uma tabela desse tamanho
 * custaria mais código do que entrega, e a regra da Bíblia (seção 8) pede que
 * a página de consulta TENHA filtro, ordem, página e Excel, não que eles
 * sejam feitos no servidor. Quando a lista crescer, o que muda é só este
 * arquivo.
 */

export interface MembroDoAcesso {
  tipo: "membro";
  userId: string;
  nome: string | null;
  email: string;
  perfilId: string | null;
  perfilNome: string | null;
  superAdmin: boolean;
  ultimoAcessoEm: string | null;
}

export interface ConviteDoAcesso {
  tipo: "convite";
  nome: string | null;
  email: string;
  perfilId: string | null;
  perfilNome: string | null;
  criadoEm: string;
}

export type LinhaDoAcesso = MembroDoAcesso | ConviteDoAcesso;

export interface PaginaDeAcesso {
  linhas: LinhaDoAcesso[];
  total: number;
}

export type ResultadoAcessos =
  | { situacao: "erro" }
  | { situacao: "ok"; dados: PaginaDeAcesso };

export interface PerfilResumido {
  id: string;
  nome: string;
  descricao: string | null;
  ativo: boolean;
  aprovarPropostas: boolean;
  matriz: MatrizDePerfil;
  /** Quantas pessoas usam este perfil agora. */
  pessoas: number;
}

export type ResultadoPerfis =
  | { situacao: "erro" }
  | { situacao: "ok"; perfis: PerfilResumido[] };

/* --------------------------------------------------------------- Perfis */

function montarMatriz(
  linhas: readonly { area: string; nivel: string }[],
): MatrizDePerfil {
  const matriz = matrizVazia();
  for (const linha of linhas) {
    if (ehArea(linha.area) && ehNivel(linha.nivel)) matriz[linha.area] = linha.nivel;
  }
  return matriz;
}

/**
 * Todos os perfis, com a matriz e quantas pessoas usam cada um.
 *
 * `incluirInativos` existe para a tela de Perfis mostrar o que saiu de
 * circulação; os seletores de perfil pedem só os ativos, porque escolher um
 * perfil inativo deixaria a pessoa sem acesso nenhum.
 */
export async function listarPerfis(
  opcoes: { incluirInativos?: boolean } = {},
  fonte?: FonteDoCliente,
): Promise<ResultadoPerfis> {
  if (!supabaseConfigurado()) return { situacao: "ok", perfis: [] };

  try {
    const supabase = await resolverCliente(fonte);

    const [rPerfis, rPermissoes, rMembros] = await Promise.all([
      supabase
        .from("perfis")
        .select("id, nome, descricao, ativo, aprovar_propostas")
        .order("nome"),
      supabase.from("perfil_permissoes").select("perfil_id, area, nivel"),
      supabase.from("membros").select("perfil_id"),
    ]);

    if (rPerfis.error) {
      registrarFalha("perfis.select", rPerfis.error);
      return { situacao: "erro" };
    }
    if (rPermissoes.error) {
      registrarFalha("perfil_permissoes.select", rPermissoes.error);
      return { situacao: "erro" };
    }
    // Falhar só na contagem de pessoas não derruba a tela: os perfis
    // aparecem, e o cartão mostra zero em vez de nada.
    if (rMembros.error) registrarFalha("membros.select (contagem de perfis)", rMembros.error);

    const porPerfil = new Map<string, number>();
    for (const m of rMembros.data ?? []) {
      if (!m.perfil_id) continue;
      porPerfil.set(m.perfil_id, (porPerfil.get(m.perfil_id) ?? 0) + 1);
    }

    const perfis = (rPerfis.data ?? [])
      .filter((p) => opcoes.incluirInativos || p.ativo)
      .map((p): PerfilResumido => ({
        id: p.id,
        nome: p.nome,
        descricao: p.descricao,
        ativo: p.ativo,
        aprovarPropostas: p.aprovar_propostas,
        matriz: montarMatriz(
          (rPermissoes.data ?? []).filter((pp) => pp.perfil_id === p.id),
        ),
        pessoas: porPerfil.get(p.id) ?? 0,
      }));

    return { situacao: "ok", perfis };
  } catch (erro) {
    registrarFalha("listarPerfis", erro);
    return { situacao: "erro" };
  }
}

export async function buscarPerfil(
  id: string,
  fonte?: FonteDoCliente,
): Promise<PerfilResumido | null> {
  const resultado = await listarPerfis({ incluirInativos: true }, fonte);
  if (resultado.situacao === "erro") return null;
  return resultado.perfis.find((p) => p.id === id) ?? null;
}

/* -------------------------------------------------------------- Membros */

function nomeOuEmail(linha: { nome: string | null; email: string }): string {
  return linha.nome?.trim() || linha.email;
}

function comparar(a: LinhaDoAcesso, b: LinhaDoAcesso, ordem: OrdemMembros): number {
  switch (ordem) {
    case "email":
      return a.email.localeCompare(b.email, "pt-BR");
    case "perfil":
      return (a.perfilNome ?? "").localeCompare(b.perfilNome ?? "", "pt-BR");
    case "acesso": {
      // Convite nunca acessou: vai para o fim em qualquer direção.
      const va = a.tipo === "membro" ? (a.ultimoAcessoEm ?? "") : "";
      const vb = b.tipo === "membro" ? (b.ultimoAcessoEm ?? "") : "";
      return va.localeCompare(vb);
    }
    default:
      return nomeOuEmail(a).localeCompare(nomeOuEmail(b), "pt-BR");
  }
}

/**
 * Quem tem acesso ao CRM Mantiqueira: os membros e, misturadas entre eles, as
 * linhas de convite ainda não aceito.
 *
 * Só o Super Admin chega aqui: `membros_com_acesso()` devolve vazio para
 * qualquer outro, e a tela nem oferece a aba. A função do banco é quem lê
 * `auth.users` para dizer o último acesso; o app nunca lê essa tabela.
 */
export async function listarAcessos(
  filtros: FiltrosMembros,
  fonte?: FonteDoCliente,
  opcoes: { semPagina?: boolean } = {},
): Promise<ResultadoAcessos> {
  if (!supabaseConfigurado()) {
    return { situacao: "ok", dados: { linhas: [], total: 0 } };
  }

  try {
    const supabase = await resolverCliente(fonte);

    const [rMembros, rConvites, rPerfis] = await Promise.all([
      supabase.rpc("membros_com_acesso"),
      supabase.from("convites").select("email, nome, papel, perfil_id, criado_em"),
      supabase.from("perfis").select("id, nome"),
    ]);

    if (rMembros.error) {
      registrarFalha("membros_com_acesso", rMembros.error);
      return { situacao: "erro" };
    }
    if (rConvites.error) registrarFalha("convites.select", rConvites.error);
    if (rPerfis.error) registrarFalha("perfis.select (nomes)", rPerfis.error);

    const nomeDoPerfil = new Map(
      (rPerfis.data ?? []).map((p) => [p.id, p.nome] as const),
    );

    const membros: MembroDoAcesso[] = (rMembros.data ?? []).map((m) => ({
      tipo: "membro",
      userId: m.user_id,
      nome: m.nome,
      email: m.email,
      perfilId: m.perfil_id,
      perfilNome: m.perfil_nome,
      superAdmin: m.super_admin,
      ultimoAcessoEm: m.ultimo_acesso_em,
    }));

    const convitesBrutos: ConviteDaLista[] = (rConvites.data ?? []).map((c) => ({
      email: c.email,
      nome: c.nome,
      papel: c.papel,
      criadoEm: c.criado_em,
    }));

    const pendentes = convitesPendentes(
      convitesBrutos,
      membros.map((m) => ({
        userId: m.userId,
        email: m.email,
        nome: m.nome,
        papel: "",
      })),
    );

    const convites: ConviteDoAcesso[] = pendentes.map((c) => {
      const bruto = (rConvites.data ?? []).find((linha) => linha.email === c.email);
      const perfilId = bruto?.perfil_id ?? null;
      return {
        tipo: "convite",
        nome: c.nome,
        email: c.email,
        perfilId,
        perfilNome: perfilId ? (nomeDoPerfil.get(perfilId) ?? null) : null,
        criadoEm: c.criadoEm,
      };
    });

    const busca = filtros.busca.trim().toLocaleLowerCase("pt-BR");

    const filtradas: LinhaDoAcesso[] = [...membros, ...convites].filter((linha) => {
      if (busca) {
        const alvo = `${linha.nome ?? ""} ${linha.email}`.toLocaleLowerCase("pt-BR");
        if (!alvo.includes(busca)) return false;
      }
      if (filtros.perfil === "sem" && linha.perfilId) return false;
      if (filtros.perfil && filtros.perfil !== "sem" && linha.perfilId !== filtros.perfil) {
        return false;
      }
      if (filtros.superAdmin !== "todos") {
        const ehSuper = linha.tipo === "membro" && linha.superAdmin;
        if (filtros.superAdmin === "sim" && !ehSuper) return false;
        if (filtros.superAdmin === "nao" && ehSuper) return false;
      }
      return true;
    });

    filtradas.sort((a, b) => {
      const peso = comparar(a, b, filtros.ordem);
      return filtros.decrescente ? -peso : peso;
    });

    const inicio = (filtros.pagina - 1) * POR_PAGINA;

    return {
      situacao: "ok",
      dados: {
        linhas: opcoes.semPagina
          ? filtradas
          : filtradas.slice(inicio, inicio + POR_PAGINA),
        total: filtradas.length,
      },
    };
  } catch (erro) {
    registrarFalha("listarAcessos", erro);
    return { situacao: "erro" };
  }
}

/** A mesma lista, inteira e sem página, para o Excel levar o que está filtrado. */
export async function acessosParaExportar(
  filtros: FiltrosMembros,
  fonte?: FonteDoCliente,
): Promise<{ situacao: "erro" } | { situacao: "ok"; linhas: LinhaDoAcesso[] }> {
  const resultado = await listarAcessos(filtros, fonte, { semPagina: true });
  if (resultado.situacao === "erro") return { situacao: "erro" };
  return { situacao: "ok", linhas: resultado.dados.linhas };
}
