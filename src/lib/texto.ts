/**
 * Comparação de texto escrito por gente: a busca precisa achar "Negócios"
 * quando a pessoa digita "negocios", e "CNPJ" quando ela digita "cnpj".
 *
 * Fica num arquivo próprio, e não junto do menu, porque as regras puras do
 * produto e da proposta também usam isto e não podem depender dos ícones.
 */

/** Sem acento, em caixa baixa e sem espaço nas pontas. */
export function normalizar(texto: string): string {
  return (texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}
