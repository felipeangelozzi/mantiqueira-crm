import "server-only";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import { resolverCliente, type FonteDoCliente } from "@/lib/consultas/cliente";
import { ehNivel, ehVisibilidadeFunil, type VisibilidadeFunil } from "@/lib/rotulos";
import type { NivelAcesso } from "@/lib/rotulos";

/**
 * Quem vê cada funil (ADM-65).
 *
 * Alimenta o modal "Quem vê o funil", que é do Super Admin. A leitura de
 * `funil_acessos` é liberada a qualquer membro, de propósito: saber quem mais
 * alcança o funil em que se trabalha não é segredo, e esconder isso só faria
 * a tela pedir permissão para mostrar um nome que ela já mostra no negócio.
 */

export interface AcessoDoFunil {
  userId: string;
  nome: string;
  email: string;
  nivel: NivelAcesso;
}

export interface VisibilidadeDoFunil {
  funilId: string;
  nome: string;
  visibilidade: VisibilidadeFunil;
  donoId: string | null;
  donoNome: string | null;
  soPropriosNegocios: boolean;
  acessos: AcessoDoFunil[];
  /** Quantos negócios cada pessoa tem neste funil, para o aviso da troca. */
  negociosPorResponsavel: { userId: string; nome: string; quantos: number }[];
}

export type ResultadoVisibilidade =
  | { situacao: "erro" }
  | { situacao: "ok"; dados: VisibilidadeDoFunil };

function nivelOuVisualiza(valor: string): NivelAcesso {
  return ehNivel(valor) && valor !== "sem_acesso" ? valor : "visualiza";
}

export async function visibilidadeDoFunil(
  funilId: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoVisibilidade> {
  if (!supabaseConfigurado()) return { situacao: "erro" };

  try {
    const supabase = await resolverCliente(fonte);

    const [rFunil, rAcessos, rMembros, rNegocios] = await Promise.all([
      supabase
        .from("funis")
        .select("id, nome, visibilidade, dono_id, so_proprios_negocios")
        .eq("id", funilId)
        .maybeSingle(),
      supabase.from("funil_acessos").select("user_id, nivel").eq("funil_id", funilId),
      supabase.from("membros").select("user_id, nome, email"),
      supabase.from("negocios").select("responsavel_id").eq("funil_id", funilId),
    ]);

    if (rFunil.error || !rFunil.data) {
      registrarFalha("funis.select (visibilidade)", rFunil.error);
      return { situacao: "erro" };
    }
    if (rAcessos.error) {
      registrarFalha("funil_acessos.select", rAcessos.error);
      return { situacao: "erro" };
    }
    if (rMembros.error) registrarFalha("membros.select (visibilidade)", rMembros.error);
    if (rNegocios.error) registrarFalha("negocios.select (por responsável)", rNegocios.error);

    const porId = new Map(
      (rMembros.data ?? []).map((m) => [
        m.user_id,
        { nome: m.nome?.trim() || m.email, email: m.email },
      ]),
    );

    const acessos: AcessoDoFunil[] = (rAcessos.data ?? [])
      .map((a) => ({
        userId: a.user_id,
        nome: porId.get(a.user_id)?.nome ?? "Pessoa fora da lista de membros",
        email: porId.get(a.user_id)?.email ?? "",
        nivel: nivelOuVisualiza(a.nivel),
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

    /*
      Quantos negócios cada pessoa tem aqui.

      É o que a confirmação precisa para dizer "4 negócios do Tayclon ficarão
      invisíveis para ele". A contagem é só dos negócios que QUEM ESTÁ
      OLHANDO alcança; como só o Super Admin abre este modal, e ele alcança
      tudo, o número é o total.
    */
    const contagem = new Map<string, number>();
    for (const n of rNegocios.data ?? []) {
      if (!n.responsavel_id) continue;
      contagem.set(n.responsavel_id, (contagem.get(n.responsavel_id) ?? 0) + 1);
    }

    const negociosPorResponsavel = [...contagem.entries()]
      .map(([userId, quantos]) => ({
        userId,
        nome: porId.get(userId)?.nome ?? "Alguém fora da lista de membros",
        quantos,
      }))
      .sort((a, b) => b.quantos - a.quantos);

    return {
      situacao: "ok",
      dados: {
        funilId: rFunil.data.id,
        nome: rFunil.data.nome,
        visibilidade: ehVisibilidadeFunil(rFunil.data.visibilidade)
          ? rFunil.data.visibilidade
          : "todos",
        donoId: rFunil.data.dono_id,
        donoNome: rFunil.data.dono_id
          ? (porId.get(rFunil.data.dono_id)?.nome ?? null)
          : null,
        soPropriosNegocios: rFunil.data.so_proprios_negocios,
        acessos,
        negociosPorResponsavel,
      },
    };
  } catch (erro) {
    registrarFalha("visibilidadeDoFunil", erro);
    return { situacao: "erro" };
  }
}
