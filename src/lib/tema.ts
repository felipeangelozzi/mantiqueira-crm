export const TEMAS = ["escuro", "claro"] as const;
export type Tema = (typeof TEMAS)[number];

export const TEMA_PADRAO: Tema = "escuro";
export const COOKIE_TEMA = "tema";

export function ehTema(valor: string | undefined | null): valor is Tema {
  return valor === "escuro" || valor === "claro";
}
