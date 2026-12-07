"use server";

import { revalidatePath } from "next/cache";
import { permissoesAtuais } from "@/lib/acesso";
import { visibilidadeDoFunil } from "@/lib/consultas/funis";
import { listarAcessos } from "@/lib/consultas/acessos";
import { salvarVisibilidadeDoFunil } from "@/lib/operacoes/funis";
import { FILTROS_MEMBROS_PADRAO } from "@/lib/filtros";
import { AREAS } from "@/lib/rotulos";
import type { AcessoDigitado } from "@/lib/operacoes/funis";
import type { VisibilidadeDoFunil } from "@/lib/consultas/funis";

/**
 * As ações do modal "Quem vê o funil" (ADM-65).
 *
 * Carregar e salvar vivem aqui porque o modal é usado em dois lugares, a aba
 * Funil de negócios e o quadro de Negócios, e carregar na hora de abrir evita
 * buscar os acessos de todos os funis para mostrar um botão.
 */

export interface PessoaDoFunil {
  userId: string;
  nome: string;
  email: string;
}

export type EstadoDaCarga =
  | { situacao: "erro"; erro: string }
  | { situacao: "ok"; dados: VisibilidadeDoFunil; membros: PessoaDoFunil[] };

export async function carregarVisibilidade(
  funilId: string,
): Promise<EstadoDaCarga> {
  const permissoes = await permissoesAtuais();
  if (!permissoes.superAdmin) {
    return { situacao: "erro", erro: "Só um Super Admin muda quem vê o funil." };
  }

  const [visibilidade, acessos] = await Promise.all([
    visibilidadeDoFunil(funilId),
    listarAcessos(FILTROS_MEMBROS_PADRAO, undefined, { semPagina: true }),
  ]);

  if (visibilidade.situacao === "erro") {
    return {
      situacao: "erro",
      erro: "Não foi possível carregar o funil. Tente de novo em instantes.",
    };
  }

  const membros: PessoaDoFunil[] =
    acessos.situacao === "ok"
      ? acessos.dados.linhas
          .filter((l) => l.tipo === "membro")
          .map((l) => ({
            userId: l.userId,
            nome: l.nome?.trim() || l.email,
            email: l.email,
          }))
      : [];

  return { situacao: "ok", dados: visibilidade.dados, membros };
}

export interface EstadoDaVisibilidade {
  erro?: string;
  aviso?: string;
}

/**
 * Salva. A conferência de Super Admin acontece de novo no banco, pela policy
 * de `funil_acessos` e pelo gatilho de `funis`: esconder o botão é cortesia,
 * não proteção.
 */
export async function salvarVisibilidade(
  _anterior: EstadoDaVisibilidade,
  dados: FormData,
): Promise<EstadoDaVisibilidade> {
  const funilId = String(dados.get("funilId") ?? "");
  const bruto = String(dados.get("acessos") ?? "[]");

  let acessos: AcessoDigitado[] = [];
  try {
    const lido: unknown = JSON.parse(bruto);
    if (Array.isArray(lido)) {
      acessos = lido
        .filter((a): a is AcessoDigitado =>
          !!a && typeof a === "object" &&
          typeof (a as AcessoDigitado).userId === "string" &&
          typeof (a as AcessoDigitado).nivel === "string",
        )
        .map((a) => ({ userId: a.userId, nivel: a.nivel }));
    }
  } catch {
    return { erro: "Não foi possível ler a lista de pessoas. Tente de novo." };
  }

  const resultado = await salvarVisibilidadeDoFunil(funilId, {
    visibilidade: String(dados.get("visibilidade") ?? ""),
    donoId: String(dados.get("donoId") ?? "") || null,
    soPropriosNegocios: String(dados.get("soProprios") ?? "") === "1",
    acessos,
  });

  if (resultado.erro) return { erro: resultado.erro };

  /*
    As duas telas que mostram o modal, mais as que listam negócio: mudar quem
    vê o funil muda o que cada uma dessas telas traz do banco.
  */
  revalidatePath("/configuracoes");
  revalidatePath("/negocios");
  revalidatePath("/hoje");
  revalidatePath("/tarefas");
  for (const area of AREAS) revalidatePath(`/${area}`);

  return { aviso: "Pronto. O acesso muda no próximo clique de cada pessoa." };
}
