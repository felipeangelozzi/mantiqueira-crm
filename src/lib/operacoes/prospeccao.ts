import "server-only";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { inicioDoMes, type ConfigProspeccao } from "@/lib/prospeccao";
import { abrir, type FonteDoCliente, type ResultadoOperacao } from "./comum";

/**
 * Escrita do placar de prospecção (09/12/2026): a meta do mês, os ajustes e
 * os bloqueios do Instagram. A trava final é o RLS (edita em Negócios).
 */

export async function salvarMetaDoMes(
  dia: string,
  passadas: number,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  if (!Number.isInteger(passadas) || passadas < 0 || passadas > 1000) {
    return { erro: "A meta precisa ser um número inteiro de 0 a 1000." };
  }
  const { supabase } = await abrir(fonte);
  const { error } = await supabase
    .from("prospeccao_metas" as never)
    .upsert({ mes: inicioDoMes(dia), passadas, atualizado_em: new Date().toISOString() } as never, { onConflict: "mes" });
  if (error) {
    registrarFalha("salvarMetaDoMes", error);
    return { erro: mensagemDoBanco(error, "Não foi possível salvar a meta.") };
  }
  return { ok: true };
}

export type AjustesDigitados = Pick<
  ConfigProspeccao,
  "etapaQualificada" | "inicioConta" | "rampaSeguidas" | "tetoDirects" | "diasProspeccao"
>;

export async function salvarAjustes(a: AjustesDigitados, fonte?: FonteDoCliente): Promise<ResultadoOperacao> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.inicioConta)) return { erro: "Informe o dia em que a conta começou a seguir." };
  if (!a.rampaSeguidas.length) return { erro: "A rampa precisa de pelo menos uma semana." };
  if (!Number.isInteger(a.tetoDirects) || a.tetoDirects < 1 || a.tetoDirects > 500) {
    return { erro: "O teto de directs vai de 1 a 500 por dia." };
  }
  if (!a.diasProspeccao.length) return { erro: "Escolha pelo menos um dia de prospecção." };
  const { supabase } = await abrir(fonte);
  const { error } = await supabase
    .from("prospeccao_config" as never)
    .upsert(
      {
        id: 1,
        etapa_qualificada: a.etapaQualificada,
        inicio_conta: a.inicioConta,
        rampa_seguidas: a.rampaSeguidas,
        teto_directs: a.tetoDirects,
        dias_prospeccao: a.diasProspeccao,
        atualizado_em: new Date().toISOString(),
      } as never,
      { onConflict: "id" },
    );
  if (error) {
    registrarFalha("salvarAjustes", error);
    return { erro: mensagemDoBanco(error, "Não foi possível salvar os ajustes.") };
  }
  return { ok: true };
}

export async function registrarBloqueio(dia: string, obs: string, fonte?: FonteDoCliente): Promise<ResultadoOperacao> {
  const { supabase } = await abrir(fonte);
  const { data, error } = await supabase
    .from("prospeccao_bloqueios" as never)
    .insert({ dia, obs: obs.trim() || null } as never)
    .select("id")
    .single();
  if (error || !data) {
    registrarFalha("registrarBloqueio", error);
    return { erro: mensagemDoBanco(error, "Não foi possível registrar o bloqueio.") };
  }
  return { ok: true, id: (data as { id: string }).id };
}

export async function desfazerBloqueio(id: string, fonte?: FonteDoCliente): Promise<ResultadoOperacao> {
  const { supabase } = await abrir(fonte);
  const { error } = await supabase.from("prospeccao_bloqueios" as never).delete().eq("id", id);
  if (error) {
    registrarFalha("desfazerBloqueio", error);
    return { erro: mensagemDoBanco(error, "Não foi possível desfazer o bloqueio.") };
  }
  return { ok: true };
}
