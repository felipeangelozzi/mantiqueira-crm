/**
 * Senha nova e o link que leva até ela (ADM-59).
 *
 * Duas portas chegam à mesma tela: o convite (`type=invite`), de quem nunca
 * teve senha, e o "esqueci a senha" (`type=recovery`), de quem esqueceu. O que
 * acontece depois é idêntico, então a regra é uma só.
 *
 * Função pura, como `validadores.ts`: a tela avisa na hora e a ação de
 * servidor confere de novo.
 */

/**
 * Mínimo de caracteres.
 *
 * TEM DE BATER COM O QUE O SUPABASE DO PROJETO EXIGE (Authentication,
 * Policies, "Minimum password length"). Se o número daqui for menor, a pessoa
 * passa pela tela e leva um erro do servidor que ela não podia prever — que é
 * exatamente o que a heurística 5 manda evitar.
 */
export const MINIMO_DA_SENHA = 10;

/** A chave de cada exigência, para a tela marcar uma por uma. */
export type ChaveDaRegra = "tamanho" | "minuscula" | "maiuscula" | "numero" | "simbolo";

export interface RegraDaSenha {
  chave: ChaveDaRegra;
  /** O texto que a tela mostra, escrito como exigência, não como erro. */
  texto: string;
  cumprida: boolean;
}

/**
 * OS CONJUNTOS SÃO OS DO SUPABASE, E SÓ ELES.
 *
 * A opção "Lowercase, uppercase letters, digits and symbols" do Supabase Auth
 * trabalha em ASCII. A documentação (guides/auth/password-security) lista os
 * símbolos aceitos com todas as letras:
 *
 *     !@#$%^&*()_+-=[]{};'\:"|<>?,./`~
 *
 * Uma versão mais generosa aqui seria pior do que nenhuma: a pessoa veria as
 * cinco regras marcadas e o servidor recusaria mesmo assim, sem ela ter como
 * entender por quê. Então "ç" não conta como minúscula, "Á" não conta como
 * maiúscula, "£" e "§" não contam como símbolo e "٢" não conta como número —
 * para o Supabase não contam, e a tela diz a mesma coisa que ele.
 *
 * ACENTO CONTINUA PERMITIDO NA SENHA. Nada aqui recusa caractere nenhum: as
 * regras só perguntam se existe ao menos um de cada grupo. "Senhaç2026!" é
 * válida, e o "ç" simplesmente não é o que cumpre a minúscula.
 */
const SIMBOLOS_ACEITOS = "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~";

const MINUSCULA = /[a-z]/;
const MAIUSCULA = /[A-Z]/;
const NUMERO = /[0-9]/;

/**
 * Comparação por lista, não por expressão regular.
 *
 * Dentro de uma classe de caracteres, `]`, `\`, `^` e `-` mudam de sentido
 * conforme a posição, e esta lista tem os quatro. Escapar à mão seria um erro
 * esperando acontecer, e o erro seria silencioso: a regra passaria a aceitar
 * ou recusar um símbolo sem ninguém notar.
 */
function temSimbolo(senha: string): boolean {
  for (const caractere of senha) {
    if (SIMBOLOS_ACEITOS.includes(caractere)) return true;
  }
  return false;
}

/**
 * As cinco exigências do Supabase do projeto, conferidas uma a uma.
 *
 * Devolve TODAS sempre, cumpridas ou não, porque a tela as mostra desde antes
 * de a pessoa digitar e vai marcando enquanto ela escreve. Um requisito que
 * só aparece depois do erro é um requisito que ela teve de adivinhar
 * (heurística 5, prevenção de erros).
 *
 * A regra daqui é a MESMA do Supabase, caractere por caractere. Ver os
 * conjuntos acima para o porquê de ser ASCII.
 */
export function conferirRegras(senha: string): RegraDaSenha[] {
  const s = senha ?? "";
  return [
    {
      chave: "tamanho",
      texto: `Pelo menos ${MINIMO_DA_SENHA} caracteres`,
      cumprida: s.length >= MINIMO_DA_SENHA,
    },
    { chave: "minuscula", texto: "Uma letra minúscula (a-z)", cumprida: MINUSCULA.test(s) },
    { chave: "maiuscula", texto: "Uma letra maiúscula (A-Z)", cumprida: MAIUSCULA.test(s) },
    { chave: "numero", texto: "Um número (0-9)", cumprida: NUMERO.test(s) },
    {
      chave: "simbolo",
      // Uma amostra legível, não a lista inteira: os 32 aceitos incluem aspas,
      // barra invertida e crase, que numa linha de ajuda viram ruído. Qualquer
      // um dos 32 cumpre a regra; estes são os que se digitam sem pensar.
      texto: "Um símbolo: ! @ # $ % & * ( ) - _ + = ? . ,",
      cumprida: temSimbolo(s),
    },
  ];
}

/** Todas as exigências cumpridas? É o que habilita o botão. */
export function senhaCumpreAsRegras(senha: string): boolean {
  return conferirRegras(senha).every((r) => r.cumprida);
}

/**
 * O aviso que não dá para marcar enquanto a pessoa digita.
 *
 * O Supabase recusa senha que já apareceu em vazamento, consultando o
 * HaveIBeenPwned. Isso só se sabe no servidor, então aqui vale como aviso,
 * fora da lista das cinco que a tela marca.
 */
export const AVISO_DE_VAZAMENTO =
  "Senhas que já apareceram em vazamentos são recusadas, mesmo cumprindo as regras acima.";

export type ValidacaoDaSenha = { ok: true } | { ok: false; erro: string };

/**
 * A senha nova e a confirmação, do jeito que a tela as recebe.
 *
 * A tela desabilita o botão até as cinco regras passarem, mas esta função
 * confere tudo de novo: o botão desabilitado é cortesia, e a ação de servidor
 * é quem decide. Quem envia o formulário por fora não contorna nada.
 */
export function validarSenha(senha: string, confirmacao: string): ValidacaoDaSenha {
  if (!senha) return { ok: false, erro: "Informe a senha nova." };

  const faltando = conferirRegras(senha).filter((r) => !r.cumprida);
  if (faltando.length > 0) {
    // Diz o que falta, e não só que falhou: a lista da tela usa as mesmas
    // palavras, então a frase e os itens não marcados contam a mesma história.
    const lista = faltando.map((r) => r.texto.toLowerCase()).join(", ");
    return { ok: false, erro: `A senha ainda precisa de: ${lista}.` };
  }

  if (!confirmacao) return { ok: false, erro: "Repita a senha para confirmar." };
  if (senha !== confirmacao) return { ok: false, erro: "As duas senhas não conferem." };

  return { ok: true };
}

/* ------------------------------------------------------------- O link */

/** Os dois tipos de link que `/auth/confirm` aceita. */
export const TIPOS_DE_LINK = ["invite", "recovery"] as const;
export type TipoDeLink = (typeof TIPOS_DE_LINK)[number];

export type LeituraDoLink =
  | { ok: true; tokenHash: string; tipo: TipoDeLink }
  | { ok: false; motivo: "faltando" | "tipo" };

/**
 * O que vem na query do e-mail do Supabase.
 *
 * O template manda `token_hash` e `type`. Qualquer outro `type` (signup,
 * magiclink, email_change) não é desta tela: aceitar levaria a pessoa para
 * "definir senha" num fluxo que não termina em senha nenhuma.
 *
 * Só a FORMA é conferida aqui. Se o token vale, quem diz é o `verifyOtp`.
 */
export function lerLinkDeAuth(
  tokenHash: string | null | undefined,
  tipo: string | null | undefined,
): LeituraDoLink {
  const hash = (tokenHash ?? "").trim();
  const bruto = (tipo ?? "").trim();

  if (!hash || !bruto) return { ok: false, motivo: "faltando" };
  if (!(TIPOS_DE_LINK as readonly string[]).includes(bruto)) {
    return { ok: false, motivo: "tipo" };
  }

  return { ok: true, tokenHash: hash, tipo: bruto as TipoDeLink };
}

/**
 * O erro do Supabase virando frase de gente.
 *
 * O `updateUser` devolve mensagem em inglês e com jargão ("Password should be
 * at least..."). A regra de texto da Bíblia (seção 6) não admite isso na tela,
 * e a heurística 9 pede dizer o problema E o que fazer.
 */
export function mensagemDoErroDeSenha(bruto: string | null | undefined): string {
  const m = (bruto ?? "").toLowerCase();

  /*
    SENHA VAZADA vem primeiro, e é o caso que a tela não consegue antecipar:
    as cinco regras podem estar todas marcadas e o Supabase recusar mesmo
    assim, porque consultou o HaveIBeenPwned. Sem esta frase, a pessoa vê uma
    lista toda verde e um erro que parece do sistema.

    O código `weak_password` cobre os dois motivos no Supabase (vazamento e
    complexidade), mas quem chega aqui já passou pela complexidade na tela e
    na ação: na prática é vazamento, e é disso que a frase fala.
  */
  if (
    m.includes("pwned") ||
    m.includes("data breach") ||
    m.includes("breached") ||
    m.includes("weak_password") ||
    m.includes("weak")
  ) {
    return "Essa senha já apareceu em vazamentos e não pode ser usada. Escolha outra, de preferência uma que você nunca usou.";
  }
  if (m.includes("should be at least") || m.includes("password_too_short")) {
    return `A senha precisa de pelo menos ${MINIMO_DA_SENHA} caracteres.`;
  }
  if (
    m.includes("different from the old password") ||
    m.includes("same_password") ||
    m.includes("same as the old")
  ) {
    return "A senha nova precisa ser diferente da anterior.";
  }
  /*
    Complexidade: a tela não deixa chegar aqui, e a ação também não. Se
    chegar, é porque a exigência do Supabase mudou e a nossa lista ficou para
    trás — então a frase manda conferir a lista, que é o que resolve.
  */
  if (
    m.includes("lowercase") ||
    m.includes("uppercase") ||
    m.includes("digits") ||
    m.includes("symbols") ||
    m.includes("required characters")
  ) {
    return "A senha não cumpre todas as regras. Confira a lista abaixo do campo.";
  }
  if (m.includes("expired") || m.includes("invalid")) {
    return "O link venceu. Peça outro na tela de entrada.";
  }

  return "Não foi possível salvar a senha. Tente de novo em instantes.";
}
