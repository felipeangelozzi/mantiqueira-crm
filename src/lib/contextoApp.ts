import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import {
  acessoAtual,
  iniciaisDoMembro,
  nomeDoMembro,
  permissoesAtuais,
  type Membro,
} from "@/lib/acesso";
import { estadoDeEnvio } from "@/lib/estadoEnvio";
import type { EstadoEnvio } from "@/lib/envio";
import {
  PERMISSAO_TOTAL,
  SEM_PERMISSAO,
  type Permissoes,
} from "@/lib/permissoes";
import { COOKIE_TEMA, TEMA_PADRAO, ehTema, type Tema } from "@/lib/tema";

export interface ContextoApp {
  /** null quando a consulta falhou. Nunca inventamos um membro. */
  membro: Membro | null;
  nome: string;
  /**
   * A linha abaixo do nome na barra lateral. Desde a ADM-64 é o nome do
   * perfil, não mais o papel: "Comercial sem prospecção" diz o que a pessoa
   * alcança, "Admin" dizia só que ela era de um grupo de dois.
   */
  papel: string;
  iniciais: string;
  envio: EstadoEnvio;
  tema: Tema;
  permissoes: Permissoes;
  /** Só quando faltam as variáveis de ambiente. */
  demonstracao: boolean;
  /** Alguma consulta falhou. A tela mostra a faixa de erro. */
  comErro: boolean;
}

/**
 * Membro do modo de demonstração, que só existe sem projeto Supabase
 * configurado. Com as variáveis presentes ele nunca aparece.
 */
const MEMBRO_DEMO: Membro = {
  userId: "demo",
  email: "demo@orbitasolutions.com.br",
  nome: "Demonstração",
  papel: "admin",
  perfilId: null,
  superAdmin: true,
};

/** O que a barra lateral mostra abaixo do nome. */
function rotuloDoAcesso(permissoes: Permissoes): string {
  if (permissoes.superAdmin) return "Super Admin";
  return permissoes.perfil?.nome ?? "Sem perfil";
}

/**
 * Tudo que o cabeçalho e a barra lateral precisam. O cache do React faz uma
 * chamada só por requisição, mesmo que layout e página peçam os dois.
 */
export const contextoApp = cache(async (): Promise<ContextoApp> => {
  // Nenhuma das quatro depende das outras. Em sequência, a tela esperaria
  // quatro idas ao Supabase; juntas, espera uma.
  const [acesso, envio, permissoes, armazem] = await Promise.all([
    acessoAtual(),
    estadoDeEnvio(),
    permissoesAtuais(),
    cookies(),
  ]);

  const cookieTema = armazem.get(COOKIE_TEMA)?.value;
  const tema = ehTema(cookieTema) ? cookieTema : TEMA_PADRAO;

  if (acesso.situacao === "sem_supabase") {
    return {
      membro: MEMBRO_DEMO,
      nome: nomeDoMembro(MEMBRO_DEMO),
      papel: "Demonstração",
      iniciais: iniciaisDoMembro(MEMBRO_DEMO),
      envio,
      tema,
      permissoes: PERMISSAO_TOTAL,
      demonstracao: true,
      comErro: false,
    };
  }

  const membro = acesso.situacao === "ok" ? acesso.membro : null;

  return {
    membro,
    nome: membro ? nomeDoMembro(membro) : "Sem identificação",
    papel: membro ? rotuloDoAcesso(permissoes) : "",
    iniciais: membro ? iniciaisDoMembro(membro) : "?",
    envio,
    tema,
    permissoes: membro ? permissoes : SEM_PERMISSAO,
    demonstracao: false,
    comErro: acesso.situacao === "erro" || envio.situacao === "erro",
  };
});
