import "server-only";
import { abrir, type FonteDoCliente, type ResultadoOperacao } from "./comum";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { registrarFalha } from "@/lib/registro";
import { AREAS } from "@/lib/rotulos";
import { comMinimos, validarPerfil, type MatrizDePerfil } from "@/lib/permissoes";

/**
 * Criar, editar, duplicar e inativar perfil, e trocar o acesso de alguém
 * (ADM-64).
 *
 * Mesmo desenho das outras operações: o núcleo mora aqui e recebe de onde vem
 * o cliente do Supabase, a tela chama por uma server action e o banco é a
 * trava final. Aqui a trava final é dupla: as policies de `perfis` e
 * `perfil_permissoes` só aceitam Super Admin, e `trocar_perfil_do_membro` e
 * `definir_super_admin` conferem de novo por dentro.
 *
 * Gerenciar perfil e membro fica FORA do MCP, pela decisão de 16/10/2026:
 * configurações e usuários não entram sem decisão explícita, e não há
 * nenhuma. Ver docs/discovery/mcp.md.
 */

export interface PerfilParaGravar {
  nome: string;
  descricao: string;
  matriz: MatrizDePerfil;
  aprovarPropostas: boolean;
}

const SEM_PERMISSAO = "Só um Super Admin pode mexer em perfis.";

/** As onze linhas da matriz de um perfil, prontas para gravar. */
function linhasDaMatriz(perfilId: string, matriz: MatrizDePerfil) {
  return AREAS.map((area) => ({
    perfil_id: perfilId,
    area,
    nivel: comMinimos(matriz)[area],
  }));
}

export async function criarPerfil(
  digitado: {
    nome: string;
    descricao?: string;
    matriz: Partial<Record<string, string>>;
    aprovarPropostas?: boolean;
  },
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  const validacao = validarPerfil(digitado);
  if (!validacao.ok) return { erro: validacao.erro };
  const { nome, descricao, matriz, aprovarPropostas } = validacao.perfil;

  try {
    const { supabase } = await abrir(fonte);

    const { data, error } = await supabase
      .from("perfis")
      .insert({
        nome,
        descricao: descricao || null,
        aprovar_propostas: aprovarPropostas,
      })
      .select("id")
      .single();

    if (error) {
      registrarFalha("perfis.insert", error);
      return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
    }

    const { error: erroMatriz } = await supabase
      .from("perfil_permissoes")
      .insert(linhasDaMatriz(data.id, matriz));

    if (erroMatriz) {
      /*
        O perfil ficou sem matriz, e matriz vazia é sem acesso a tudo. Em vez
        de deixar meio perfil de pé, ele é desfeito: o insert acabou de
        acontecer, ninguém o está usando, e `on delete cascade` leva junto o
        que tiver entrado.
      */
      await supabase.from("perfis").delete().eq("id", data.id);
      registrarFalha("perfil_permissoes.insert", erroMatriz);
      return { erro: mensagemDoBanco(erroMatriz, SEM_PERMISSAO) };
    }

    return { ok: true, id: data.id };
  } catch (erro) {
    registrarFalha("criarPerfil", erro);
    return { erro: "Não foi possível criar o perfil. Tente de novo em instantes." };
  }
}

export async function editarPerfil(
  id: string,
  digitado: {
    nome: string;
    descricao?: string;
    matriz: Partial<Record<string, string>>;
    aprovarPropostas?: boolean;
  },
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  const validacao = validarPerfil(digitado);
  if (!validacao.ok) return { erro: validacao.erro };
  const { nome, descricao, matriz, aprovarPropostas } = validacao.perfil;

  try {
    const { supabase } = await abrir(fonte);

    const { error } = await supabase
      .from("perfis")
      .update({
        nome,
        descricao: descricao || null,
        aprovar_propostas: aprovarPropostas,
      })
      .eq("id", id);

    if (error) {
      registrarFalha("perfis.update", error);
      return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
    }

    /*
      A matriz vai por upsert, não por apagar e gravar de novo: entre o delete
      e o insert existiria um instante em que o perfil não alcança nada, e
      quem estivesse clicando naquele momento levaria um "sem acesso" que não
      é verdade. As onze áreas vão sempre juntas, então nenhuma linha sobra.
    */
    const { error: erroMatriz } = await supabase
      .from("perfil_permissoes")
      .upsert(linhasDaMatriz(id, matriz), { onConflict: "perfil_id,area" });

    if (erroMatriz) {
      registrarFalha("perfil_permissoes.upsert", erroMatriz);
      return { erro: mensagemDoBanco(erroMatriz, SEM_PERMISSAO) };
    }

    return { ok: true, id };
  } catch (erro) {
    registrarFalha("editarPerfil", erro);
    return { erro: "Não foi possível salvar o perfil. Tente de novo em instantes." };
  }
}

/**
 * Duplica um perfil com outro nome. É o caminho mais curto para "igual ao
 * Comercial, mas sem Sequências": copiar e mexer numa linha, em vez de
 * montar as onze de novo.
 */
export async function duplicarPerfil(
  id: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  try {
    const { supabase } = await abrir(fonte);

    const [rPerfil, rMatriz] = await Promise.all([
      supabase
        .from("perfis")
        .select("nome, descricao, aprovar_propostas")
        .eq("id", id)
        .maybeSingle(),
      supabase.from("perfil_permissoes").select("area, nivel").eq("perfil_id", id),
    ]);

    if (rPerfil.error || !rPerfil.data) {
      registrarFalha("perfis.select (duplicar)", rPerfil.error);
      return { erro: "Esse perfil não foi encontrado." };
    }
    if (rMatriz.error) {
      registrarFalha("perfil_permissoes.select (duplicar)", rMatriz.error);
      return { erro: "Não foi possível copiar o perfil. Tente de novo em instantes." };
    }

    const matriz: Partial<Record<string, string>> = {};
    for (const linha of rMatriz.data ?? []) matriz[linha.area] = linha.nivel;

    /*
      "Comercial (cópia)", "Comercial (cópia 2)", e assim por diante. O nome
      é único no banco; descobrir o próximo livre aqui evita devolver um erro
      de índice para quem só clicou em Duplicar.
    */
    const { data: existentes } = await supabase.from("perfis").select("nome");
    const nomes = new Set((existentes ?? []).map((p) => p.nome.toLocaleLowerCase("pt-BR")));
    let nome = `${rPerfil.data.nome} (cópia)`;
    let n = 2;
    while (nomes.has(nome.toLocaleLowerCase("pt-BR"))) {
      nome = `${rPerfil.data.nome} (cópia ${n})`;
      n += 1;
    }

    return criarPerfil(
      {
        nome,
        descricao: rPerfil.data.descricao ?? "",
        matriz,
        aprovarPropostas: rPerfil.data.aprovar_propostas,
      },
      fonte,
    );
  } catch (erro) {
    registrarFalha("duplicarPerfil", erro);
    return { erro: "Não foi possível copiar o perfil. Tente de novo em instantes." };
  }
}

/**
 * Tira o perfil de circulação. Nada é excluído (BIBLIA.md, seção 3), e só
 * sai de circulação o perfil que ninguém usa: inativar um perfil em uso
 * tiraria o acesso das pessoas sem que ninguém tivesse pedido isso.
 */
export async function inativarPerfil(
  id: string,
  ativo: boolean,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  try {
    const { supabase } = await abrir(fonte);

    if (!ativo) {
      const { count, error } = await supabase
        .from("membros")
        .select("user_id", { count: "exact", head: true })
        .eq("perfil_id", id);

      if (error) {
        registrarFalha("membros.count (inativar perfil)", error);
        return { erro: "Não foi possível conferir quem usa este perfil." };
      }
      if ((count ?? 0) > 0) {
        return {
          erro:
            count === 1
              ? "Este perfil está em uso por 1 pessoa. Troque o perfil dela antes de inativar."
              : `Este perfil está em uso por ${count} pessoas. Troque o perfil delas antes de inativar.`,
        };
      }
    }

    const { error } = await supabase.from("perfis").update({ ativo }).eq("id", id);
    if (error) {
      registrarFalha("perfis.update (ativo)", error);
      return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
    }

    return { ok: true, id };
  } catch (erro) {
    registrarFalha("inativarPerfil", erro);
    return { erro: "Não foi possível mudar o perfil. Tente de novo em instantes." };
  }
}

/* ------------------------------------------------------------- Membros */

export async function trocarPerfilDoMembro(
  userId: string,
  perfilId: string | null,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  try {
    const { supabase } = await abrir(fonte);
    const { error } = await supabase.rpc("trocar_perfil_do_membro", {
      p_user_id: userId,
      p_perfil_id: perfilId as string,
    });

    if (error) {
      registrarFalha("trocar_perfil_do_membro", error);
      return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
    }
    return { ok: true, id: userId };
  } catch (erro) {
    registrarFalha("trocarPerfilDoMembro", erro);
    return { erro: "Não foi possível trocar o perfil. Tente de novo em instantes." };
  }
}

/**
 * Promove ou remove Super Admin. A trava do último mora no banco, num gatilho
 * que vale para qualquer caminho de escrita; aqui a mensagem só chega pronta
 * para a tela.
 */
export async function definirSuperAdmin(
  userId: string,
  superAdmin: boolean,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  try {
    const { supabase } = await abrir(fonte);
    const { error } = await supabase.rpc("definir_super_admin", {
      p_user_id: userId,
      p_super_admin: superAdmin,
    });

    if (error) {
      registrarFalha("definir_super_admin", error);
      return { erro: mensagemDoBanco(error, SEM_PERMISSAO) };
    }
    return { ok: true, id: userId };
  } catch (erro) {
    registrarFalha("definirSuperAdmin", erro);
    return { erro: "Não foi possível mudar o Super Admin. Tente de novo em instantes." };
  }
}
