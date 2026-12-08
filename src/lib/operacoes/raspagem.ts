import "server-only";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { criarPedido, lerPedido, outscraperConfigurado } from "@/lib/outscraper";
import {
  CONSULTAS_MAXIMAS,
  LIMITE_MAXIMO_POR_CONSULTA,
  limparLugares,
  montarConsultas,
  type ClinicaRaspada,
} from "@/lib/raspagem";
import { abrir, type FonteDoCliente, type ResultadoOperacao } from "./comum";

/**
 * Raspagem: pedir ao Outscraper, trazer o resultado limpo e pontuado para
 * `raspagem_itens`, e importar o que a pessoa escolher. A importação em si é
 * a função `importar_raspagem` do banco, para valer igual pela tela e pelo MCP.
 */

export async function iniciarRaspagem(
  entrada: { termos: string[]; cidades: string[]; limite: number },
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  if (!outscraperConfigurado()) {
    return { erro: "A chave do Outscraper ainda não foi configurada no servidor." };
  }
  const consultas = montarConsultas(entrada.termos, entrada.cidades);
  if (consultas.length === 0) return { erro: "Escolha ao menos um termo e uma cidade." };
  if (consultas.length > CONSULTAS_MAXIMAS) {
    return { erro: `São ${consultas.length} consultas. O máximo por raspagem é ${CONSULTAS_MAXIMAS}.` };
  }
  const limite = Math.max(1, Math.min(LIMITE_MAXIMO_POR_CONSULTA, Math.floor(entrada.limite || 0)));

  const { supabase } = await abrir(fonte);
  try {
    const pedido = await criarPedido(consultas, limite);
    const { data, error } = await supabase
      .from("raspagens")
      .insert({ outscraper_id: pedido.id, consultas, limite_por_consulta: limite })
      .select("id")
      .single();
    if (error) return { erro: mensagemDoBanco(error) };
    return { ok: true, id: data.id };
  } catch (erro) {
    registrarFalha("iniciarRaspagem", erro);
    return { erro: erro instanceof Error ? erro.message : "Não deu para falar com o Outscraper." };
  }
}

/** Consulta o Outscraper e, quando o pedido fica pronto, grava os itens já pontuados. */
export async function atualizarRaspagem(
  raspagemId: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao & { situacao?: string }> {
  const { supabase } = await abrir(fonte);
  const { data: raspagem, error } = await supabase
    .from("raspagens")
    .select("id, outscraper_id, situacao")
    .eq("id", raspagemId)
    .single();
  if (error || !raspagem) return { erro: "Raspagem não encontrada." };
  if (raspagem.situacao !== "pendente" || !raspagem.outscraper_id) return { ok: true, situacao: raspagem.situacao };

  try {
    const pedido = await lerPedido(raspagem.outscraper_id);
    if (pedido.situacao === "pendente") return { ok: true, situacao: "pendente" };
    if (pedido.situacao === "erro") {
      await supabase.from("raspagens").update({ situacao: "erro", erro: pedido.mensagem, atualizado_em: new Date().toISOString() }).eq("id", raspagemId);
      return { ok: true, situacao: "erro" };
    }
    const { clinicas } = limparLugares(pedido.dados);
    const novos = await gravarItens(supabase, raspagemId, clinicas);
    await supabase
      .from("raspagens")
      .update({ situacao: "pronta", total: clinicas.length, novos, atualizado_em: new Date().toISOString() })
      .eq("id", raspagemId);
    return { ok: true, situacao: "pronta" };
  } catch (erro) {
    registrarFalha("atualizarRaspagem", erro);
    return { erro: erro instanceof Error ? erro.message : "Não deu para buscar o resultado." };
  }
}

type Cliente = Awaited<ReturnType<typeof abrir>>["supabase"];

/** Marca como "já no CRM" quem casa por place_id ou Instagram. Devolve quantos são novos. */
async function gravarItens(supabase: Cliente, raspagemId: string, clinicas: ClinicaRaspada[]): Promise<number> {
  if (clinicas.length === 0) return 0;
  const placeIds = clinicas.map((c) => c.google_place_id);
  const perfis = clinicas.map((c) => c.instagram).filter((x): x is string => !!x);

  const existentes = new Map<string, string>();
  for (let i = 0; i < placeIds.length; i += 200) {
    const { data } = await supabase.from("empresas").select("id, google_place_id").in("google_place_id", placeIds.slice(i, i + 200));
    for (const e of data ?? []) if (e.google_place_id) existentes.set(`p:${e.google_place_id}`, e.id);
  }
  for (let i = 0; i < perfis.length; i += 200) {
    const { data } = await supabase.from("empresas").select("id, instagram").in("instagram", perfis.slice(i, i + 200));
    for (const e of data ?? []) if (e.instagram) existentes.set(`i:${e.instagram.toLowerCase()}`, e.id);
  }

  let novos = 0;
  const linhas = clinicas.map((c) => {
    const empresaId =
      existentes.get(`p:${c.google_place_id}`) ?? (c.instagram ? existentes.get(`i:${c.instagram.toLowerCase()}`) : undefined);
    if (!empresaId) novos++;
    return { ...c, raspagem_id: raspagemId, situacao: empresaId ? "ja_no_crm" : "novo", empresa_id: empresaId ?? null };
  });
  for (let i = 0; i < linhas.length; i += 500) {
    const { error } = await supabase
      .from("raspagem_itens")
      .upsert(linhas.slice(i, i + 500), { onConflict: "raspagem_id,google_place_id" });
    if (error) throw error;
  }
  return novos;
}

export async function importarItens(
  raspagemId: string,
  itens: string[],
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao & { importados?: number }> {
  if (itens.length === 0) return { erro: "Escolha ao menos uma clínica." };
  const { supabase } = await abrir(fonte);
  const { data, error } = await supabase.rpc("importar_raspagem", { p_raspagem: raspagemId, p_itens: itens });
  if (error) return { erro: mensagemDoBanco(error) };
  return { ok: true, importados: data ?? 0 };
}
