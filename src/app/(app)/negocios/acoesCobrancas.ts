"use server";

import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { lerMoeda } from "@/lib/dinheiro";
import type { EstadoAcao } from "./acoes";

/**
 * As cobranças de um produto dentro do negócio (ADM-39). Quem as cria é o
 * banco, que copia as ativas do catálogo quando o produto entra no negócio.
 * Daqui o comercial só mexe no que é dele: o valor, que é onde entra o
 * desconto, o volume mensal estimado e a quantidade.
 *
 * Forma, frequência e unidade não mudam: elas vieram do catálogo e mudar uma
 * delas seria inventar um produto diferente. Quem quer outra cobrança tira o
 * produto e põe de novo, ou mexe no catálogo.
 *
 * Nada aqui grava valor no negócio: `valor_setup`, `valor_mensal`,
 * `valor_anual` e `rap` são recalculados pelo banco a cada
 * mudança de cobrança.
 */

function atualizarTelas(negocioId: string) {
  revalidatePath(`/negocios/${negocioId}`);
  revalidatePath("/negocios");
  revalidatePath("/hoje");
  revalidatePath("/tarefas");
}

export interface DadosDaCobrancaDoNegocio {
  /** Como a pessoa digitou: R$ em fixo e por unidade, % em percentual. */
  valor: string;
  /** Só em Percentual. Vazio quer dizer "ainda não informado". */
  volumeMensal: string;
  /** Só em Por unidade. Vazio quer dizer "ainda não informado". */
  quantidade: string;
}

/**
 * Lê um campo que pode ficar em branco. Branco vira null, e não zero: é a
 * diferença entre "ainda não informei" (a tela avisa que falta) e "informei
 * que é zero".
 */
function numeroOuNulo(bruto: string): number | null {
  if (!bruto.trim()) return null;
  const valor = lerMoeda(bruto);
  return valor < 0 ? 0 : valor;
}

export async function salvarCobrancaDoNegocio(
  id: string,
  negocioId: string,
  dados: DadosDaCobrancaDoNegocio,
): Promise<EstadoAcao> {
  const supabase = await clienteServidor();

  const valor = lerMoeda(dados.valor);
  if (valor < 0) return { erro: "O valor da cobrança não pode ser negativo." };

  const { data, error } = await supabase
    .from("negocio_cobrancas")
    .update({
      valor,
      volume_mensal_estimado: numeroOuNulo(dados.volumeMensal),
      quantidade: numeroOuNulo(dados.quantidade),
    })
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("negocio_cobrancas.update", error);
    return { erro: mensagemDoBanco(error, "Não foi possível salvar a cobrança.") };
  }
  if (!data?.length) {
    return { erro: "A cobrança não foi encontrada, ou você não pode editá-la." };
  }

  atualizarTelas(negocioId);
  return { ok: true, id: negocioId };
}

/**
 * Tira uma cobrança deste negócio. O catálogo não muda: é esta proposta que
 * deixa de ter aquela linha.
 */
export async function removerCobrancaDoNegocio(
  id: string,
  negocioId: string,
): Promise<EstadoAcao> {
  const supabase = await clienteServidor();

  const { error } = await supabase.from("negocio_cobrancas").delete().eq("id", id);

  if (error) {
    registrarFalha("negocio_cobrancas.delete", error);
    return { erro: mensagemDoBanco(error, "Não foi possível tirar a cobrança.") };
  }

  atualizarTelas(negocioId);
  return { ok: true, id: negocioId };
}
