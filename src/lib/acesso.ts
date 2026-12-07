import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { clienteServidor } from "@/lib/supabase/servidor";
import { resolverCliente, type FonteDoCliente } from "@/lib/consultas/cliente";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import { CABECALHO_USUARIO } from "@/lib/sessao";
import type { PapelMembro } from "@/lib/rotulos";
import {
  SEM_PERMISSAO,
  lerPermissoes,
  type Permissoes,
} from "@/lib/permissoes";

export interface Membro {
  /** Mesmo id de auth.users. A tabela membros não tem coluna id. */
  userId: string;
  email: string;
  nome: string | null;
  /**
   * OBSOLETO desde a ADM-64: quem decide o acesso é o perfil. Fica aqui
   * enquanto a coluna existir no banco; nenhuma tela nova deve ler.
   */
  papel: PapelMembro;
  perfilId: string | null;
  superAdmin: boolean;
}

export type ResultadoAcesso =
  /** Faltam as variáveis de ambiente: o app roda só com a base visual. */
  | { situacao: "sem_supabase" }
  | { situacao: "deslogado" }
  | { situacao: "sem_membro"; email: string }
  /** A consulta falhou. Nunca vira membro falso: a tela precisa dizer. */
  | { situacao: "erro" }
  | { situacao: "ok"; membro: Membro };

function ehPapel(valor: string): valor is PapelMembro {
  return valor === "admin" || valor === "comercial";
}

/**
 * A linha de `membros` de um user_id. `membro: null` quer dizer que a pessoa
 * existe no Auth mas não está em `membros`, que é diferente de a consulta
 * ter falhado: a tela precisa distinguir os dois.
 *
 * Separada de `acessoAtual` porque o MCP precisa do papel sem passar por
 * cookie nenhum: ele chega com o token do OAuth e entrega o próprio cliente
 * (ADM-52). A regra de linha é a mesma nos dois caminhos: cada um lê a
 * própria linha, admin lê todas.
 */
export async function buscarMembro(
  userId: string,
  fonte?: FonteDoCliente,
): Promise<{ situacao: "erro" } | { situacao: "ok"; membro: Membro | null }> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("membros")
      .select("user_id, email, nome, papel, perfil_id, super_admin")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      registrarFalha("membros.select", error);
      return { situacao: "erro" };
    }
    if (!data) return { situacao: "ok", membro: null };

    return {
      situacao: "ok",
      membro: {
        userId: data.user_id,
        email: data.email,
        nome: data.nome,
        papel: ehPapel(data.papel) ? data.papel : "comercial",
        perfilId: data.perfil_id,
        superAdmin: data.super_admin === true,
      },
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("buscarMembro", erro);
    return { situacao: "erro" };
  }
}

/**
 * Quem está usando o sistema. Estar autenticado no Supabase não basta: o
 * usuário precisa ter linha em `membros`. A regra de linha só deixa cada
 * pessoa ler a própria linha, então a busca é sempre por `user_id`.
 *
 * Em cache por requisição: layout, cabeçalho e página pedem o mesmo acesso, e
 * sem isso cada um pagaria a ida ao banco de novo.
 */
export const acessoAtual = cache(async (): Promise<ResultadoAcesso> => {
  if (!supabaseConfigurado()) return { situacao: "sem_supabase" };

  try {
    const supabase = await clienteServidor();

    // O middleware já validou a sessão nesta requisição e passou o id adiante.
    // Ver src/lib/sessao.ts para por que dá para confiar nisso.
    const doMiddleware = (await headers()).get(CABECALHO_USUARIO)?.trim();
    let usuario: { id: string; email?: string } | null = doMiddleware
      ? { id: doMiddleware }
      : null;

    if (!usuario) {
      const { data: sessao, error: erroSessao } = await supabase.auth.getUser();

      if (erroSessao) {
        // Sessão ausente ou expirada é o caminho normal de quem ainda não entrou.
        if (
          erroSessao.status === 401 ||
          erroSessao.name === "AuthSessionMissingError"
        ) {
          return { situacao: "deslogado" };
        }
        registrarFalha("auth.getUser", erroSessao);
        return { situacao: "erro" };
      }

      if (!sessao.user) return { situacao: "deslogado" };
      usuario = { id: sessao.user.id, email: sessao.user.email };
    }

    const encontrado = await buscarMembro(usuario.id, supabase);

    if (encontrado.situacao === "erro") return { situacao: "erro" };
    if (!encontrado.membro) {
      return { situacao: "sem_membro", email: usuario.email ?? "" };
    }

    return { situacao: "ok", membro: encontrado.membro };
  } catch (erro) {
    // headers() avisa o Next que a rota é dinâmica lançando um erro. Esse
    // recado é dele, não é falha nossa.
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("acessoAtual", erro);
    return { situacao: "erro" };
  }
});

/** Nome da barra lateral: o nome do membro e, se vier nulo, o e-mail. */
export function nomeDoMembro(membro: Membro) {
  return membro.nome?.trim() || membro.email;
}

export function iniciaisDoMembro(membro: Membro) {
  const base = membro.nome?.trim() || membro.email.split("@")[0];
  return base
    .split(/[\s._@-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join("")
    .toUpperCase();
}

/* ------------------------------------------------- Perfis e acessos (ADM-64) */

/**
 * O que esta pessoa alcança, pelas palavras do banco.
 *
 * Uma chamada só, a `minhas_permissoes()`, que devolve o Super Admin, o
 * perfil e o nível das onze áreas. A tela usa para montar o menu, esconder
 * botão e barrar a rota antes de a consulta rodar; o banco continua barrando
 * de verdade pela policy, e é por isso que falhar aqui não abre nada: sem
 * resposta, vale `SEM_PERMISSAO`.
 *
 * Separada de `permissoesAtuais` pelo mesmo motivo de `buscarMembro`: o MCP
 * chega com o cliente do token e não passa por cookie nenhum.
 */
export async function buscarPermissoes(
  fonte?: FonteDoCliente,
): Promise<Permissoes> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase.rpc("minhas_permissoes");

    if (error) {
      registrarFalha("minhas_permissoes", error);
      return SEM_PERMISSAO;
    }
    return lerPermissoes(data);
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("buscarPermissoes", erro);
    return SEM_PERMISSAO;
  }
}

/**
 * As permissões de quem está na tela, em cache por requisição: layout,
 * cabeçalho, menu e página pedem a mesma coisa, e sem o cache cada um pagaria
 * a ida ao banco de novo.
 */
export const permissoesAtuais = cache(async (): Promise<Permissoes> => {
  if (!supabaseConfigurado()) return SEM_PERMISSAO;
  return buscarPermissoes();
});
