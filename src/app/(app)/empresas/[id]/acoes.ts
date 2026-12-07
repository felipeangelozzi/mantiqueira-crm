"use server";

import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { registrarFalha } from "@/lib/registro";
import { ESTAGIO_EMPRESA, TIPO_ATIVIDADE } from "@/lib/rotulos";
import { getTiposTarefa } from "@/lib/consultas/tiposTarefa";
import { nomeDoTipo, tiposAtivos } from "@/lib/tiposTarefa";

export interface EstadoAcao {
  erro?: string;
  aviso?: string;
  ok?: boolean;
}

const GENERICO = "Não foi possível salvar. Tente de novo em instantes.";

/**
 * Os registros do sistema que esta tela aceita. Os TIPOS DE TAREFA não estão
 * mais aqui: desde 19/11/2026 eles vêm de `tarefa_tipos`, e a conferência é
 * contra os tipos ATIVOS do banco. Resposta e formulário continuam fora:
 * nascem do motor de envios e do site, nunca da mão.
 */
const REGISTROS_MANUAIS = ["nota", "tarefa"] as const;

async function usuarioAtual() {
  const supabase = await clienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, userId: user?.id ?? null };
}

/* --------------------------------------------------------------- Estágio */

export async function mudarEstagio(
  empresaId: string,
  estagio: string,
): Promise<EstadoAcao> {
  if (!(estagio in ESTAGIO_EMPRESA)) return { erro: GENERICO };

  const { supabase } = await usuarioAtual();
  const { error } = await supabase
    .from("empresas")
    .update({ estagio })
    .eq("id", empresaId);

  if (error) {
    registrarFalha("empresas.update (estagio)", error);
    return { erro: "Não foi possível mudar o estágio." };
  }

  revalidatePath(`/empresas/${empresaId}`);
  revalidatePath("/empresas");
  return { ok: true };
}

/* ------------------------------------------------------------- Atividade */

export async function registrarAtividade(
  empresaId: string,
  _anterior: EstadoAcao,
  dados: FormData,
): Promise<EstadoAcao> {
  const tipo = String(dados.get("tipo") ?? "nota");
  const titulo = String(dados.get("titulo") ?? "").trim();
  const descricao = String(dados.get("descricao") ?? "").trim();
  const venceEm = String(dados.get("vence_em") ?? "").trim();
  const contatoId = String(dados.get("contato_id") ?? "").trim();

  const tiposDeTarefa = await getTiposTarefa();
  const aceito =
    REGISTROS_MANUAIS.includes(tipo as (typeof REGISTROS_MANUAIS)[number]) ||
    tiposAtivos(tiposDeTarefa).some((t) => t.chave === tipo);

  if (!aceito) {
    return { erro: "Esse tipo de atividade não é registrado à mão." };
  }
  if (!titulo && !descricao) {
    return { erro: "Escreva ao menos uma linha sobre o que aconteceu." };
  }

  const { supabase, userId } = await usuarioAtual();

  const { error } = await supabase.from("atividades").insert({
    empresa_id: empresaId,
    contato_id: contatoId || null,
    tipo,
    // Sem título, o rótulo do tipo serve de título, como sempre serviu.
    titulo:
      titulo ||
      (tipo in TIPO_ATIVIDADE
        ? TIPO_ATIVIDADE[tipo as keyof typeof TIPO_ATIVIDADE]
        : nomeDoTipo(tiposDeTarefa, tipo)),
    descricao: descricao || null,
    vence_em: tipo === "tarefa" && venceEm ? venceEm : null,
    concluida: false,
    criado_por: userId,
  });

  if (error) {
    registrarFalha("atividades.insert", error);
    return { erro: GENERICO };
  }

  revalidatePath(`/empresas/${empresaId}`);
  revalidatePath("/empresas");
  return { ok: true };
}

export async function marcarTarefa(
  empresaId: string,
  atividadeId: string,
  concluida: boolean,
): Promise<EstadoAcao> {
  const { supabase } = await usuarioAtual();

  const { error } = await supabase
    .from("atividades")
    .update({ concluida })
    .eq("id", atividadeId);

  if (error) {
    registrarFalha("atividades.update (concluida)", error);
    return { erro: GENERICO };
  }

  revalidatePath(`/empresas/${empresaId}`);
  return { ok: true };
}
