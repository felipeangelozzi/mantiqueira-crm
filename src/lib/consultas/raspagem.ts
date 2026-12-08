import "server-only";
import { resolverCliente, type FonteDoCliente } from "./cliente";
import { registrarFalha } from "@/lib/registro";
import type { Tabela } from "@/lib/supabase/tipos";

export type Raspagem = Tabela<"raspagens">;
export type ItemDeRaspagem = Tabela<"raspagem_itens">;

export async function listarRaspagens(fonte?: FonteDoCliente): Promise<Raspagem[] | null> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("raspagens")
      .select("*")
      .order("criado_em", { ascending: false })
      .limit(20);
    if (error) throw error;
    return data ?? [];
  } catch (erro) {
    registrarFalha("listarRaspagens", erro);
    return null;
  }
}

export async function itensDaRaspagem(id: string, fonte?: FonteDoCliente): Promise<ItemDeRaspagem[] | null> {
  try {
    const supabase = await resolverCliente(fonte);
    const { data, error } = await supabase
      .from("raspagem_itens")
      .select("*")
      .eq("raspagem_id", id)
      .order("score_parcial", { ascending: false })
      .limit(2000);
    if (error) throw error;
    return data ?? [];
  } catch (erro) {
    registrarFalha("itensDaRaspagem", erro);
    return null;
  }
}
