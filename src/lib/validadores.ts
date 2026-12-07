/**
 * Validação do que a pessoa digita, antes de ir ao banco (critério 25).
 *
 * Tudo aqui é função pura e vale nos dois lados: a tela avisa na hora e a
 * ação de servidor confere de novo, porque a tela pode ser contornada.
 * `emailValido` continua em `inscricao.ts`, que é de quem o bot depende; aqui
 * ele é reexportado para os campos de etapa terem uma porta só.
 */

// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
export { emailValido } from "./inscricao.ts";

/** Só os dígitos, que é como todo documento brasileiro se confere. */
export function digitos(texto: string | null | undefined): string {
  return (texto ?? "").replace(/\D/g, "");
}

/* -------------------------------------------------------------- Telefone */

/**
 * Telefone do Brasil: 10 dígitos (fixo) ou 11 (celular), com DDD de 11 a 99.
 * Celular começa com 9 depois do DDD. Aceita o 55 na frente, que é como um
 * número copiado do WhatsApp costuma vir.
 */
export function telefoneValido(bruto: string | null | undefined): boolean {
  let numero = digitos(bruto);
  if (numero.length === 13 || numero.length === 12) {
    if (!numero.startsWith("55")) return false;
    numero = numero.slice(2);
  }

  if (numero.length !== 10 && numero.length !== 11) return false;

  const ddd = Number.parseInt(numero.slice(0, 2), 10);
  if (ddd < 11 || ddd > 99) return false;

  // Celular tem 11 dígitos e o nono começa em 9; fixo nunca começa com 0 ou 1.
  if (numero.length === 11) return numero[2] === "9";
  return !["0", "1"].includes(numero[2]);
}

/** (16) 99123-4567 ou (16) 3123-4567. Fora desses tamanhos, devolve o que veio. */
export function formatarTelefone(bruto: string | null | undefined): string {
  const numero = digitos(bruto);
  if (numero.length === 11) {
    return `(${numero.slice(0, 2)}) ${numero.slice(2, 7)}-${numero.slice(7)}`;
  }
  if (numero.length === 10) {
    return `(${numero.slice(0, 2)}) ${numero.slice(2, 6)}-${numero.slice(6)}`;
  }
  return bruto ?? "";
}

/* ------------------------------------------------------------ CPF e CNPJ */

/** Dígito verificador por soma ponderada, o cálculo comum ao CPF e ao CNPJ. */
function digitoVerificador(base: string, pesos: readonly number[]): number {
  let soma = 0;
  for (let i = 0; i < pesos.length; i++) soma += Number(base[i]) * pesos[i];
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function cpfValido(bruto: string | null | undefined): boolean {
  const numero = digitos(bruto);
  if (numero.length !== 11) return false;
  // 111.111.111-11 e companhia passam na conta, mas não são CPF de ninguém.
  if (/^(\d)\1{10}$/.test(numero)) return false;

  const primeiro = digitoVerificador(numero, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  if (primeiro !== Number(numero[9])) return false;

  const segundo = digitoVerificador(numero, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return segundo === Number(numero[10]);
}

export function cnpjValido(bruto: string | null | undefined): boolean {
  const numero = digitos(bruto);
  if (numero.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(numero)) return false;

  const primeiro = digitoVerificador(numero, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  if (primeiro !== Number(numero[12])) return false;

  const segundo = digitoVerificador(
    numero,
    [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );
  return segundo === Number(numero[13]);
}

/** O campo aceita os dois: 11 dígitos é CPF, 14 é CNPJ. */
export function cpfOuCnpjValido(bruto: string | null | undefined): boolean {
  const numero = digitos(bruto);
  if (numero.length === 11) return cpfValido(numero);
  if (numero.length === 14) return cnpjValido(numero);
  return false;
}

/** 123.456.789-09 ou 12.345.678/0001-95. */
export function formatarCpfCnpj(bruto: string | null | undefined): string {
  const numero = digitos(bruto);
  if (numero.length === 11) {
    return `${numero.slice(0, 3)}.${numero.slice(3, 6)}.${numero.slice(6, 9)}-${numero.slice(9)}`;
  }
  if (numero.length === 14) {
    return `${numero.slice(0, 2)}.${numero.slice(2, 5)}.${numero.slice(5, 8)}/${numero.slice(8, 12)}-${numero.slice(12)}`;
  }
  return bruto ?? "";
}

/* -------------------------------------------------------------- Números */

/**
 * Número livre, no padrão brasileiro ou no do input. Devolve null quando não
 * dá para ler, para quem chama distinguir "vazio" de "zero".
 */
export function lerNumero(bruto: string | number | null | undefined): number | null {
  if (typeof bruto === "number") return Number.isFinite(bruto) ? bruto : null;
  if (bruto == null) return null;

  const texto = String(bruto).trim();
  if (!texto) return null;

  const limpo = texto.includes(",")
    ? texto.replace(/\./g, "").replace(",", ".")
    : texto;

  const numero = Number(limpo);
  return Number.isFinite(numero) ? numero : null;
}

export function numeroValido(bruto: string | null | undefined): boolean {
  if (!bruto?.trim()) return true; // Vazio é problema de obrigatório, não de formato.
  return lerNumero(bruto) != null;
}
