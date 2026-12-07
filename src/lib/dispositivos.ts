import "server-only";
import { clienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import { formatarDataHora } from "@/lib/datas";
import type { Tabela } from "@/lib/supabase/tipos";

export type Dispositivo = Pick<
  Tabela<"dispositivos">,
  | "id"
  | "nome"
  | "codigo"
  | "user_id"
  | "criado_em"
  | "aprovado_em"
  | "revogado_em"
  | "ultimo_acesso_em"
>;

export type SituacaoDispositivo = "pendente" | "aprovado" | "removido";

export function situacaoDe(d: Dispositivo): SituacaoDispositivo {
  if (d.revogado_em) return "removido";
  return d.aprovado_em ? "aprovado" : "pendente";
}

export interface GrupoDeDispositivos {
  userId: string;
  pessoa: string;
  ehVoce: boolean;
  dispositivos: Dispositivo[];
}

export type ListaDeDispositivos =
  | { situacao: "erro" }
  | { situacao: "ok"; grupos: GrupoDeDispositivos[] };

/**
 * Aparelhos que a pessoa pode ver. A regra de linha já decide o alcance:
 * cada um vê os seus, admin vê os de todos. Aqui só agrupamos por pessoa.
 */
export async function listarDispositivos(
  meuUserId: string,
): Promise<ListaDeDispositivos> {
  if (!supabaseConfigurado()) return { situacao: "ok", grupos: [] };

  try {
    const supabase = await clienteServidor();

    const { data, error } = await supabase
      .from("dispositivos")
      .select("id, nome, codigo, user_id, criado_em, aprovado_em, revogado_em, ultimo_acesso_em")
      .order("criado_em", { ascending: false });

    if (error) {
      registrarFalha("dispositivos.select", error);
      return { situacao: "erro" };
    }

    const aparelhos = data ?? [];
    const donos = [...new Set(aparelhos.map((d) => d.user_id))];

    // Só vale buscar nomes quando há aparelho de outra pessoa (visão de admin).
    const nomes = new Map<string, string>();
    if (donos.some((id) => id !== meuUserId)) {
      const { data: membros, error: erroMembros } = await supabase
        .from("membros")
        .select("user_id, nome, email")
        .in("user_id", donos);

      if (erroMembros) registrarFalha("membros.in (dispositivos)", erroMembros);

      for (const m of membros ?? []) {
        nomes.set(m.user_id, m.nome?.trim() || m.email);
      }
    }

    const porPessoa = new Map<string, Dispositivo[]>();
    for (const d of aparelhos) {
      porPessoa.set(d.user_id, [...(porPessoa.get(d.user_id) ?? []), d]);
    }

    const grupos: GrupoDeDispositivos[] = [...porPessoa.entries()].map(
      ([userId, dispositivos]) => ({
        userId,
        ehVoce: userId === meuUserId,
        pessoa: userId === meuUserId ? "Seus aparelhos" : (nomes.get(userId) ?? "Outro membro"),
        dispositivos,
      }),
    );

    // Os seus primeiro, depois os outros em ordem de nome.
    grupos.sort((a, b) =>
      a.ehVoce === b.ehVoce ? a.pessoa.localeCompare(b.pessoa, "pt-BR") : a.ehVoce ? -1 : 1,
    );

    return { situacao: "ok", grupos };
  } catch (erro) {
    registrarFalha("listarDispositivos", erro);
    return { situacao: "erro" };
  }
}

/**
 * Data e hora no fuso de Brasília. Antes usava o fuso do servidor, que na
 * Vercel é UTC: um acesso das 23h aparecia como 02h do dia seguinte.
 */
export function quando(iso: string | null): string {
  return formatarDataHora(iso);
}
