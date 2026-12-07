import "server-only";
import { abrir, type FonteDoCliente, type ResultadoOperacao } from "./comum";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoRetornoDoGmail } from "@/lib/contasEnvio";

/**
 * Conectar, desativar, reativar e pausar a conta de envio (ADM-44).
 *
 * Mesmo desenho das outras operações: o núcleo mora aqui, a tela chama por
 * uma server action e o banco é a trava final.
 *
 * A TRAVA FINAL AQUI É TRIPLA, e de propósito: `contas_envio` não tem policy
 * de escrita nenhuma para `authenticated`, as funções `desativar_conta_envio`,
 * `reativar_conta_envio` e `pausar_conta_envio` conferem o dono por dentro, e
 * conectar passa por uma Edge Function com a chave de serviço. Nada disto
 * escreve direto na tabela, nem daqui.
 *
 * Conectar e desconectar ficam FORA do MCP (decisão 6 do Felipe):
 * configuração e segurança não entram, como já valia para perfis e membros.
 * Ver docs/discovery/mcp.md e BIBLIA.md, seção 3.
 */

/** O que o /iniciar da Edge Function devolve. */
export interface InicioDaConexao {
  erro?: string;
  /** Para onde mandar a pessoa: a tela de autorização do Google. */
  url?: string;
}

/**
 * Pede à Edge Function o endereço do Google.
 *
 * A SESSÃO DE QUEM CLICOU VAI JUNTO. `functions.invoke` manda o token do
 * usuário no Authorization, e é com ele que a função descobre quem está
 * pedindo. Sem isso ela teria de confiar no corpo da requisição, e aí
 * qualquer um conectaria um Gmail em nome de qualquer pessoa.
 */
export async function iniciarConexaoDoGmail(
  retornoPara: string,
  fonte?: FonteDoCliente,
  /** Pede também a permissão do Google Tarefas (ADM-76). */
  tarefas = false,
): Promise<InicioDaConexao> {
  try {
    const { supabase } = await abrir(fonte);

    const { data, error } = await supabase.functions.invoke<{
      ok?: boolean;
      url?: string;
      erro?: string;
    }>("conectar-gmail", {
      body: tarefas ? { retornoPara, tarefas: true } : { retornoPara },
    });

    /*
      `invoke` trata qualquer status fora de 2xx como erro e NÃO entrega o
      corpo em `data`: o motivo fica dentro do `FunctionsHttpError`, no
      `context`, que é a resposta crua. Mesmo cuidado do convite de membro.
    */
    if (error) {
      const resposta = (error as { context?: Response }).context;
      let codigo = "";
      if (resposta && typeof resposta.json === "function") {
        try {
          const corpo = (await resposta.json()) as { erro?: string };
          codigo = corpo.erro ?? "";
        } catch {
          /* resposta sem JSON: fica o genérico */
        }
      }

      if (!codigo) registrarFalha("conectar-gmail", error);
      return { erro: mensagemDoRetornoDoGmail(codigo) };
    }

    if (!data?.url) return { erro: mensagemDoRetornoDoGmail("") };

    return { url: data.url };
  } catch (erro) {
    registrarFalha("iniciarConexaoDoGmail", erro);
    return { erro: mensagemDoRetornoDoGmail("") };
  }
}

/* ---------------------------------------------- Desativar e reativar */

export async function desativarContaDeEnvio(
  contaId: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  if (!contaId) return { erro: "Conta de envio não encontrada." };

  try {
    const { supabase } = await abrir(fonte);
    const { error } = await supabase.rpc("desativar_conta_envio", {
      p_conta: contaId,
    });

    if (error) {
      registrarFalha("desativar_conta_envio", error);
      return {
        erro: mensagemDoBanco(
          error,
          "Não foi possível desativar a conta. Tente de novo em instantes.",
        ),
      };
    }

    return { ok: true, id: contaId };
  } catch (erro) {
    registrarFalha("desativarContaDeEnvio", erro);
    return { erro: "Não foi possível desativar a conta. Tente de novo em instantes." };
  }
}

export async function reativarContaDeEnvio(
  contaId: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  if (!contaId) return { erro: "Conta de envio não encontrada." };

  try {
    const { supabase } = await abrir(fonte);
    const { error } = await supabase.rpc("reativar_conta_envio", {
      p_conta: contaId,
    });

    if (error) {
      registrarFalha("reativar_conta_envio", error);
      return {
        erro: mensagemDoBanco(
          error,
          "Não foi possível reativar a conta. Tente de novo em instantes.",
        ),
      };
    }

    return { ok: true, id: contaId };
  } catch (erro) {
    registrarFalha("reativarContaDeEnvio", erro);
    return { erro: "Não foi possível reativar a conta. Tente de novo em instantes." };
  }
}

/* ------------------------------------------------------------- Pausar */

/**
 * Segura os envios de UMA conta.
 *
 * Antes da ADM-44 o botão do painel chamava `pausar_todos_envios()`, que
 * pausava "o sistema" porque o sistema tinha uma conta só. Com um Gmail por
 * comercial, um clique pararia a prospecção do time inteiro, sem quem
 * clicou saber disso.
 */
export async function pausarContaDeEnvio(
  contaId: string,
  pausar: boolean,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  if (!contaId) return { erro: "Conta de envio não encontrada." };

  try {
    const { supabase } = await abrir(fonte);
    const { error } = await supabase.rpc("pausar_conta_envio", {
      p_conta: contaId,
      p_pausar: pausar,
    });

    if (error) {
      registrarFalha("pausar_conta_envio", error);
      return {
        erro: mensagemDoBanco(
          error,
          "Não foi possível mudar os envios agora. Tente de novo em instantes.",
        ),
      };
    }

    return { ok: true, id: contaId };
  } catch (erro) {
    registrarFalha("pausarContaDeEnvio", erro);
    return {
      erro: "Não foi possível mudar os envios agora. Tente de novo em instantes.",
    };
  }
}

/* ------------------------------------------------- Google Tarefas (ADM-76) */

/**
 * Desliga a sincronização com o Google Tarefas da própria pessoa.
 *
 * A lista "Mantiqueira" continua no Google, só para de atualizar, e o Gmail de
 * envio não muda: é a mesma conta, mas outra permissão. Quem decide é
 * `google_tarefas_desativar()`, que só mexe na conta de quem chama.
 */
export async function desativarGoogleTarefas(
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  try {
    const { supabase } = await abrir(fonte);
    const { error } = await supabase.rpc("google_tarefas_desativar");
    if (error) {
      registrarFalha("google_tarefas_desativar", error);
      return { erro: "Não foi possível desconectar o Google Tarefas. Tente de novo." };
    }
    return { ok: true };
  } catch (erro) {
    registrarFalha("desativarGoogleTarefas", erro);
    return { erro: "Não foi possível desconectar o Google Tarefas. Tente de novo." };
  }
}
