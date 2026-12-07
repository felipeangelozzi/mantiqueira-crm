import "server-only";
import { abrir, type FonteDoCliente, type ResultadoOperacao } from "./comum";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { registrarFalha } from "@/lib/registro";
import { ehNivel, ehVisibilidadeFunil, type NivelAcesso } from "@/lib/rotulos";

/**
 * Quem vê o funil (ADM-65).
 *
 * Só o Super Admin chega aqui, e isso é decidido no banco três vezes: a
 * policy de `funil_acessos`, o gatilho `guarda_visibilidade_do_funil` em
 * `funis` e a conferência desta função. A tela só esconde o botão.
 *
 * Fica FORA do MCP, pela mesma decisão de 16/10/2026 que mantém configuração
 * e usuários fora dele. Ver docs/discovery/mcp.md.
 */

export interface AcessoDigitado {
  userId: string;
  nivel: string;
}

export interface VisibilidadeDigitada {
  visibilidade: string;
  donoId: string | null;
  soPropriosNegocios: boolean;
  acessos: AcessoDigitado[];
}

const SEM_PERMISSAO = "Só um Super Admin muda quem vê o funil.";

/**
 * O que a tela e a operação conferem antes de gravar. A regra de fundo é uma
 * só: visibilidade que depende de gente precisa de gente.
 */
export function validarVisibilidade(
  digitada: VisibilidadeDigitada,
): { ok: true } | { ok: false; erro: string } {
  if (!ehVisibilidadeFunil(digitada.visibilidade)) {
    return { ok: false, erro: "Escolha quem vê este funil." };
  }
  if (digitada.visibilidade === "privado" && !digitada.donoId) {
    return { ok: false, erro: "Funil privado precisa de um dono." };
  }
  if (digitada.visibilidade === "pessoas" && digitada.acessos.length === 0) {
    return {
      ok: false,
      erro: "Escolha pelo menos uma pessoa, ou mude para Todo mundo.",
    };
  }
  for (const acesso of digitada.acessos) {
    if (!ehNivel(acesso.nivel) || acesso.nivel === "sem_acesso") {
      return { ok: false, erro: "Cada pessoa entra como Visualiza ou Edita." };
    }
  }
  return { ok: true };
}

/**
 * Grava visibilidade, dono, `so_proprios_negocios` e a lista de pessoas.
 *
 * A lista vai por `delete` do que saiu mais `upsert` do que ficou, e não por
 * apagar tudo e gravar de novo: entre o delete e o insert existiria um
 * instante em que ninguém alcança o funil, e quem estivesse com a tela aberta
 * levaria um "sem acesso" que não é verdade.
 *
 * As linhas de `funil_acessos` ficam gravadas mesmo quando a visibilidade não
 * é `pessoas`. É de propósito: voltar de "Todo mundo" para "Pessoas
 * específicas" devolve a lista que estava lá, em vez de pedir tudo de novo.
 */
export async function salvarVisibilidadeDoFunil(
  funilId: string,
  digitada: VisibilidadeDigitada,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  const validacao = validarVisibilidade(digitada);
  if (!validacao.ok) return { erro: validacao.erro };

  try {
    const { supabase } = await abrir(fonte);

    const { error } = await supabase
      .from("funis")
      .update({
        visibilidade: digitada.visibilidade,
        dono_id: digitada.donoId,
        so_proprios_negocios: digitada.soPropriosNegocios,
      })
      .eq("id", funilId);

    if (error) {
      registrarFalha("funis.update (visibilidade)", error);
      return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
    }

    const ficam = digitada.acessos.map((a) => a.userId);

    if (ficam.length > 0) {
      const { error: erroUpsert } = await supabase.from("funil_acessos").upsert(
        digitada.acessos.map((a) => ({
          funil_id: funilId,
          user_id: a.userId,
          nivel: a.nivel as NivelAcesso,
        })),
        { onConflict: "funil_id,user_id" },
      );

      if (erroUpsert) {
        registrarFalha("funil_acessos.upsert", erroUpsert);
        return { erro: mensagemDoBanco(erroUpsert, SEM_PERMISSAO) };
      }
    }

    const saindo = supabase.from("funil_acessos").delete().eq("funil_id", funilId);
    const { error: erroDelete } = await (ficam.length > 0
      ? saindo.not("user_id", "in", `(${ficam.join(",")})`)
      : saindo);

    if (erroDelete) {
      registrarFalha("funil_acessos.delete", erroDelete);
      return { erro: mensagemDoBanco(erroDelete, SEM_PERMISSAO) };
    }

    return { ok: true, id: funilId };
  } catch (erro) {
    registrarFalha("salvarVisibilidadeDoFunil", erro);
    return {
      erro: "Não foi possível salvar quem vê o funil. Tente de novo em instantes.",
    };
  }
}
