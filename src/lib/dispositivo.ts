/**
 * Parte pura do aparelho: nome do cookie, opções e o nome legível.
 * Fica sem `node:crypto` e sem `next/headers` porque o middleware roda no
 * Edge e importa daqui. O que precisa de servidor está em dispositivoServidor.ts.
 */

/**
 * Token do aparelho. Vai em todas as requisições ao Supabase no cabeçalho
 * `x-dispositivo`, e `e_membro()` só libera os dados quando ele é de um
 * aparelho aprovado. O banco guarda só o hash, nunca o token.
 */
export const COOKIE_DISPOSITIVO = "orbita_dispositivo";

/**
 * Id da linha em `dispositivos`, só para a tela de Configurações marcar qual
 * é o aparelho atual. Não é segredo: o segredo é o token acima, e o banco
 * guarda apenas o hash dele.
 */
export const COOKIE_DISPOSITIVO_ID = "orbita_dispositivo_id";

/** 400 dias é o teto que os navegadores aceitam para cookie. */
const VALIDADE_SEGUNDOS = 400 * 24 * 60 * 60;

export function opcoesDoCookie() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: VALIDADE_SEGUNDOS,
  };
}

/**
 * Nome legível a partir do user agent, para a pessoa reconhecer o aparelho
 * na lista. Ex.: "Chrome no Windows", "Safari no iPhone".
 */
export function nomeDoAparelho(userAgent: string | null | undefined): string {
  const ua = userAgent ?? "";

  const sistema = ua.includes("iPhone")
    ? "iPhone"
    : ua.includes("iPad")
      ? "iPad"
      : ua.includes("Android")
        ? "Android"
        : ua.includes("Windows")
          ? "Windows"
          : ua.includes("Mac OS X") || ua.includes("Macintosh")
            ? "Mac"
            : ua.includes("Linux")
              ? "Linux"
              : null;

  // A ordem importa: Edge e Opera também dizem "Chrome", e o Chrome diz "Safari".
  const navegador = ua.includes("Edg/")
    ? "Edge"
    : ua.includes("OPR/") || ua.includes("Opera")
      ? "Opera"
      : ua.includes("Firefox/")
        ? "Firefox"
        : ua.includes("Chrome/")
          ? "Chrome"
          : ua.includes("Safari/")
            ? "Safari"
            : null;

  if (navegador && sistema) return `${navegador} no ${sistema}`;
  if (navegador) return navegador;
  if (sistema) return sistema;
  return "Aparelho desconhecido";
}
