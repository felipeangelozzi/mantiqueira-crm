/**
 * Quem pode entrar numa sequência. A etapa 05 reutiliza esta função: aqui ela
 * só decide o estado do botão, lá ela decide se o insert acontece.
 */

export interface ContatoParaInscrever {
  descadastrado?: boolean | null;
  descadastrado_em?: string | null;
  qualidade_email?: string | null;
  email?: string | null;
}

export type Inscricao =
  | { pode: false; motivo: string }
  | { pode: true; aviso?: string };

/**
 * Bloqueia quem descadastrou e quem não tem e-mail. Avisa, sem bloquear,
 * quando o e-mail é genérico ou ainda não foi avaliado: muitos "genéricos"
 * são caixas de setor, e muitos "nominais" importados são de outra pessoa.
 */
export function podeInscrever(contato: ContatoParaInscrever): Inscricao {
  if (contato.descadastrado || contato.descadastrado_em) {
    return { pode: false, motivo: "Este contato pediu descadastro." };
  }

  const qualidade = contato.qualidade_email ?? "nao_avaliado";

  if (qualidade === "sem_email" || !contato.email) {
    return { pode: false, motivo: "Este contato não tem e-mail cadastrado." };
  }

  if (qualidade === "generico") {
    return {
      pode: true,
      aviso: "O e-mail é de uma caixa de setor, não de uma pessoa. Confirme antes de inscrever.",
    };
  }

  if (qualidade === "nao_avaliado") {
    return {
      pode: true,
      aviso: "O e-mail ainda não foi avaliado. Confirme que a caixa é de uma pessoa.",
    };
  }

  return { pode: true };
}

/** Resumo de uma seleção em massa, para a etapa 05. */
export function resumirSelecao(contatos: ContatoParaInscrever[]) {
  const resultados = contatos.map(podeInscrever);
  return {
    liberados: resultados.filter((r) => r.pode).length,
    bloqueados: resultados.filter((r) => !r.pode).length,
    comAviso: resultados.filter((r) => r.pode && r.aviso).length,
  };
}

/** Formato de e-mail aceitável para o cadastro de contato. */
export function emailValido(email: string): boolean {
  const limpo = (email ?? "").trim();
  if (!limpo) return false;
  if (/\s/.test(limpo)) return false;
  return /^[^@]+@[^@.]+(\.[^@.]+)+$/.test(limpo);
}
