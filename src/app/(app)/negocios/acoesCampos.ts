"use server";

import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { registrarFalha } from "@/lib/registro";
import {
  campoPreenchido,
  valorGravado,
  type CampoDaEtapa,
  type ValorDigitado,
} from "@/lib/campos";
import { BUCKET_ANEXOS } from "@/lib/consultas/campos";
import * as operacao from "@/lib/operacoes/campos";

/**
 * As ações dos campos da etapa e dos anexos.
 *
 * Desde a etapa 3 do ADM-52 o miolo mora em `src/lib/operacoes/campos.ts`,
 * que a tela e o MCP chamam igual. Aqui fica o que é só da tela: recarregar
 * as páginas e ler os campos que o formulário curto precisa mostrar.
 */

export interface EstadoCampos {
  erro?: string;
  ok?: boolean;
  /** Caminho do anexo recém-enviado, quando a ação foi um envio. */
  caminho?: string;
}

async function usuarioAtual() {
  const supabase = await clienteServidor();
  return { supabase };
}

function atualizarTelas(negocioId: string) {
  revalidatePath(`/negocios/${negocioId}`);
  revalidatePath("/negocios");
}

export async function gravarValores(
  negocioId: string,
  campos: CampoDaEtapa[],
  valores: Record<string, ValorDigitado>,
): Promise<EstadoCampos> {
  const feito = await operacao.gravarValores(negocioId, campos, valores);
  if (feito.ok) atualizarTelas(negocioId);
  return { erro: feito.erro, ok: feito.ok };
}

export async function salvarCamposEMover(
  negocioId: string,
  etapaId: string,
  campos: CampoDaEtapa[],
  valores: Record<string, ValorDigitado>,
  motivoPerdaId?: string | null,
  motivoPerdaObs?: string | null,
): Promise<EstadoCampos> {
  const feito = await operacao.salvarCamposEMover(
    negocioId,
    etapaId,
    campos,
    valores,
    motivoPerdaId,
    motivoPerdaObs,
  );

  if (feito.ok) {
    atualizarTelas(negocioId);
    revalidatePath("/hoje");
  }
  return { erro: feito.erro, ok: feito.ok };
}

/**
 * Os obrigatórios ainda vazios da etapa de destino. É o que o formulário
 * curto da mudança de etapa mostra, e nada mais (critério 22): os opcionais
 * ficam no bloco Campos do detalhe, para preencher depois.
 */
export async function camposPendentesDaEtapa(
  negocioId: string,
  etapaId: string,
): Promise<{ campos: CampoDaEtapa[]; erro?: string }> {
  if (!negocioId || !etapaId) return { campos: [] };

  const { supabase } = await usuarioAtual();

  const [campos, valores, anexos] = await Promise.all([
    supabase
      .from("etapa_campos")
      .select("id, nome, tipo, opcoes, obrigatorio")
      .eq("etapa_id", etapaId)
      .eq("ativo", true)
      .eq("obrigatorio", true)
      .order("ordem", { ascending: true }),
    supabase.from("negocio_valores").select("*").eq("negocio_id", negocioId),
    supabase.from("negocio_anexos").select("campo_id").eq("negocio_id", negocioId),
  ]);

  if (campos.error) {
    registrarFalha("etapa_campos.select (pendentes)", campos.error);
    return { campos: [], erro: "Não foi possível ler os campos da etapa." };
  }

  const porId = new Map((valores.data ?? []).map((v) => [v.campo_id, v]));
  const quantos = new Map<string, number>();
  for (const a of anexos.data ?? []) {
    quantos.set(a.campo_id, (quantos.get(a.campo_id) ?? 0) + 1);
  }

  const pendentes = (campos.data ?? [])
    .map((c) => ({ ...c, opcoes: c.opcoes ?? [] }))
    .filter(
      (c) =>
        !campoPreenchido(
          c.tipo,
          valorGravado(c.tipo, porId.get(c.id) ?? null, quantos.get(c.id) ?? 0),
        ),
    );

  return { campos: pendentes };
}

/**
 * Os obrigatórios de uma etapa, sem olhar negócio nenhum. O formulário de
 * criar negócio pede estes quando a etapa inicial escolhida tem campos: na
 * criação quem garante é a tela, porque a trava do banco vale na mudança de
 * etapa (discovery, seção 7).
 */
export async function camposObrigatoriosDaEtapa(
  etapaId: string,
): Promise<{ campos: CampoDaEtapa[]; erro?: string }> {
  if (!etapaId) return { campos: [] };

  const { supabase } = await usuarioAtual();
  const { data, error } = await supabase
    .from("etapa_campos")
    .select("id, nome, tipo, opcoes, obrigatorio")
    .eq("etapa_id", etapaId)
    .eq("ativo", true)
    .eq("obrigatorio", true)
    .order("ordem", { ascending: true });

  if (error) {
    registrarFalha("etapa_campos.select (etapa inicial)", error);
    return { campos: [], erro: "Não foi possível ler os campos da etapa." };
  }

  return { campos: (data ?? []).map((c) => ({ ...c, opcoes: c.opcoes ?? [] })) };
}

/* --------------------------------------------------------------- Anexos */

/**
 * Envia um anexo. O arquivo vem do formulário; o resto é da operação, que o
 * MCP também usa.
 */
export async function enviarAnexo(
  negocioId: string,
  campoId: string,
  dados: FormData,
): Promise<EstadoCampos> {
  const arquivo = dados.get("arquivo");
  if (!(arquivo instanceof File) || !arquivo.size) {
    return { erro: "Escolha um arquivo para enviar." };
  }

  const feito = await operacao.enviarAnexo(negocioId, campoId, {
    nome: arquivo.name,
    tipo: arquivo.type || null,
    tamanho: arquivo.size,
    conteudo: arquivo,
  });

  if (feito.ok) atualizarTelas(negocioId);
  return { erro: feito.erro, ok: feito.ok, caminho: feito.caminho };
}

/** Tira o anexo: a linha e o arquivo, para o bucket não acumular lixo. */
export async function removerAnexo(
  negocioId: string,
  anexoId: string,
): Promise<EstadoCampos> {
  const feito = await operacao.removerAnexo(negocioId, anexoId);
  if (feito.ok) atualizarTelas(negocioId);
  return { erro: feito.erro, ok: feito.ok };
}

/** URL assinada de curta duração, pedida na hora do clique. */
export async function linkDoAnexo(
  caminho: string,
): Promise<EstadoCampos & { url?: string }> {
  const { supabase } = await usuarioAtual();

  const { data, error } = await supabase.storage
    .from(BUCKET_ANEXOS)
    .createSignedUrl(caminho, 60);

  if (error || !data?.signedUrl) {
    registrarFalha("storage.createSignedUrl (anexo)", error);
    return { erro: "Não foi possível abrir o arquivo. Tente de novo." };
  }
  return { ok: true, url: data.signedUrl };
}
