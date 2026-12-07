import "server-only";
import { abrir, type FonteDoCliente, type ResultadoOperacao } from "./comum";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { registrarFalha } from "@/lib/registro";
import { validarRecado, type RecadoDigitado } from "@/lib/recados";

/**
 * Recados da tela Hoje (ADM-66).
 *
 * Publicar é só do Super Admin, e isso é decidido no banco pela policy de
 * `recados`. Dispensar é de qualquer membro, e vale só para quem dispensou:
 * a policy de `recado_dispensas` amarra cada linha ao `auth.uid()`.
 *
 * Fica FORA do MCP: recado é comunicação do Super Admin para o time, e entra
 * na regra de configurações de 16/10/2026. Ver docs/discovery/mcp.md.
 */

const SEM_PERMISSAO = "Só um Super Admin publica recado.";

function paraOBanco(recado: RecadoDigitado) {
  return {
    titulo: recado.titulo,
    texto: recado.texto || null,
    link: recado.link || null,
    tom: recado.tom,
    // Sem data de início, o recado vale a partir de agora.
    inicio_em: recado.inicioEm ? new Date(recado.inicioEm).toISOString() : new Date().toISOString(),
    fim_em: recado.fimEm ? new Date(recado.fimEm).toISOString() : null,
    fixado: recado.fixado,
  };
}

export async function criarRecado(
  digitado: Parameters<typeof validarRecado>[0],
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  const validacao = validarRecado(digitado);
  if (!validacao.ok) return { erro: validacao.erro };

  try {
    const { supabase, userId } = await abrir(fonte);
    const { data, error } = await supabase
      .from("recados")
      .insert({ ...paraOBanco(validacao.recado), criado_por: userId })
      .select("id")
      .single();

    if (error) {
      registrarFalha("recados.insert", error);
      return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
    }
    return { ok: true, id: data.id };
  } catch (erro) {
    registrarFalha("criarRecado", erro);
    return { erro: "Não foi possível publicar o recado. Tente de novo em instantes." };
  }
}

export async function editarRecado(
  id: string,
  digitado: Parameters<typeof validarRecado>[0],
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  const validacao = validarRecado(digitado);
  if (!validacao.ok) return { erro: validacao.erro };

  try {
    const { supabase } = await abrir(fonte);
    const { error } = await supabase
      .from("recados")
      .update(paraOBanco(validacao.recado))
      .eq("id", id);

    if (error) {
      registrarFalha("recados.update", error);
      return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
    }
    return { ok: true, id };
  } catch (erro) {
    registrarFalha("editarRecado", erro);
    return { erro: "Não foi possível salvar o recado. Tente de novo em instantes." };
  }
}

/** Tira o recado de circulação, ou devolve. Nada é excluído (BIBLIA, seção 3). */
export async function ativarRecado(
  id: string,
  ativo: boolean,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  try {
    const { supabase } = await abrir(fonte);
    const { error } = await supabase.from("recados").update({ ativo }).eq("id", id);

    if (error) {
      registrarFalha("recados.update (ativo)", error);
      return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
    }
    return { ok: true, id };
  } catch (erro) {
    registrarFalha("ativarRecado", erro);
    return { erro: "Não foi possível mudar o recado. Tente de novo em instantes." };
  }
}

/**
 * "Já li": o recado some da faixa desta pessoa, e só dela.
 *
 * Recado fixado não chega aqui, porque a tela não oferece o botão; se
 * chegasse, a linha seria gravada e ignorada na leitura, que já pula a
 * dispensa de quem está fixado.
 */
export async function dispensarRecado(
  recadoId: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  try {
    const { supabase, userId } = await abrir(fonte);
    if (!userId) return { erro: "Sessão expirada. Entre de novo." };

    const { error } = await supabase
      .from("recado_dispensas")
      .upsert(
        { recado_id: recadoId, user_id: userId },
        { onConflict: "recado_id,user_id" },
      );

    if (error) {
      registrarFalha("recado_dispensas.upsert", error);
      return { erro: mensagemDoBanco(error, "Não foi possível dispensar o recado.") };
    }
    return { ok: true, id: recadoId };
  } catch (erro) {
    registrarFalha("dispensarRecado", erro);
    return { erro: "Não foi possível dispensar o recado. Tente de novo em instantes." };
  }
}
