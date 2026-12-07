"use server";

import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { registrarFalha } from "@/lib/registro";
import * as operacao from "@/lib/operacoes/negocios";

/**
 * As ações da tela de negócios.
 *
 * Desde a etapa 3 do ADM-52 o miolo mora em `src/lib/operacoes/negocios.ts`,
 * que a tela e o MCP chamam igual. Aqui fica o que é só da tela: recarregar
 * as páginas que mostram o que mudou.
 */

export interface EstadoAcao {
  erro?: string;
  ok?: boolean;
  /** Id do negócio recém-criado, para a tela abrir o detalhe. */
  id?: string;
}

export type { ItemEnviado, DadosDoNegocio } from "@/lib/operacoes/negocios";
type DadosDoNegocio = operacao.DadosDoNegocio;

function atualizarTelas(id?: string) {
  revalidatePath("/negocios");
  if (id) revalidatePath(`/negocios/${id}`);
  revalidatePath("/hoje");
}

export async function criarNegocio(dados: DadosDoNegocio): Promise<EstadoAcao> {
  const feito = await operacao.criarNegocio(dados);
  if (feito.id) atualizarTelas(feito.id);
  return feito;
}

export async function salvarNegocio(
  id: string,
  dados: DadosDoNegocio,
): Promise<EstadoAcao> {
  const feito = await operacao.salvarNegocio(id, dados);
  if (!feito.erro || feito.id) atualizarTelas(id);
  return feito;
}

/**
 * Mover de etapa. O arrastar no kanban é otimista: a tela já mostra o cartão
 * na coluna nova e, se isto devolver erro, ela desfaz e mostra a mensagem
 * (critério 13).
 */
export async function moverEtapa(
  id: string,
  etapaId: string,
  motivoPerdaId?: string | null,
  motivoPerdaObs?: string | null,
): Promise<EstadoAcao> {
  const feito = await operacao.moverEtapa(id, etapaId, motivoPerdaId, motivoPerdaObs);
  if (feito.ok) atualizarTelas(id);
  return feito;
}

/* ---------------------------------------------------------------- Buscas */

export interface AchadoEmpresa {
  id: string;
  nome: string;
  cidade: string | null;
  uf: string | null;
}

export interface AchadoContato {
  id: string;
  nome: string;
  email: string | null;
  empresaId: string | null;
  empresaNome: string | null;
}

/** Busca de empresa do formulário. Devolve pouca coisa, e no máximo 10. */
export async function buscarEmpresas(termo: string): Promise<AchadoEmpresa[]> {
  const texto = termo.trim();
  if (texto.length < 2) return [];

  const supabase = await clienteServidor();
  const { data, error } = await supabase
    .from("empresas")
    .select("id, nome, cidade, uf")
    .ilike("nome", `%${texto.replace(/[,()]/g, " ")}%`)
    .order("nome")
    .limit(10);

  if (error) {
    registrarFalha("empresas.select (busca do negócio)", error);
    return [];
  }
  return data ?? [];
}

/** Busca de contato. Traz a empresa junto, para o formulário preencher as duas. */
export async function buscarContatos(termo: string): Promise<AchadoContato[]> {
  const texto = termo.trim();
  if (texto.length < 2) return [];

  const limpo = texto.replace(/[,()]/g, " ");
  const supabase = await clienteServidor();
  const { data, error } = await supabase
    .from("contatos")
    .select("id, nome, sobrenome, email, empresa_id, empresas(nome)")
    .or(`nome.ilike.%${limpo}%,sobrenome.ilike.%${limpo}%,email.ilike.%${limpo}%`)
    .order("nome")
    .limit(10);

  if (error) {
    registrarFalha("contatos.select (busca do negócio)", error);
    return [];
  }

  return (data ?? []).map((c) => {
    const empresa = c.empresas as { nome: string } | null;
    return {
      id: c.id,
      nome: [c.nome, c.sobrenome].filter(Boolean).join(" ").trim() || c.email || "Sem nome",
      email: c.email,
      empresaId: c.empresa_id,
      empresaNome: empresa?.nome ?? null,
    };
  });
}
