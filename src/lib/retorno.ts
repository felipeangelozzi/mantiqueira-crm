/**
 * Para onde voltar depois do login.
 *
 * O middleware guarda a origem em `?de=`, e as telas da entrada mandam de volta
 * para lá. Tudo aqui é função pura, sem `next/headers` e sem `node:`, porque o
 * middleware roda no Edge e importa deste arquivo.
 *
 * A trava é sempre a mesma: só caminho interno. Um endereço de fora nunca sai
 * daqui, senão o login viraria um redirecionamento aberto.
 */

/** Quando não há origem guardada, ou ela não é confiável. */
export const DESTINO_PADRAO = "/hoje";

/**
 * Onde o pedido de autorização do MCP fica enquanto a pessoa passa pelo login.
 *
 * O `?de=` sozinho não dá conta: a cadeia tem quatro telas (`/entrar`,
 * `/entrar/codigo`, `/seguranca/autenticador` e `/dispositivo`) e cada uma
 * termina em `/hoje`. O cookie atravessa a cadeia inteira sem que nenhuma
 * delas precise saber que o MCP existe. httpOnly, curto, e só escrito para
 * `/oauth/consent`: nenhuma outra tela muda de comportamento.
 */
export const COOKIE_RETORNO = "orbita_retorno";

/** Dez minutos: o pedido de autorização do Supabase não vive mais que isso. */
export const VALIDADE_RETORNO_SEGUNDOS = 600;

export function opcoesDoCookieDeRetorno() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: VALIDADE_RETORNO_SEGUNDOS,
  };
}

/** Caminho longo demais não é destino de tela nossa, é tentativa de abuso. */
const TAMANHO_MAXIMO = 512;

/** Espaço, controle e DEL: nada disso existe num caminho de tela nossa. */
const MAIOR_CODIGO_PROIBIDO = 0x20;
const CODIGO_DEL = 0x7f;

function temCaractereProibido(caminho: string): boolean {
  for (let i = 0; i < caminho.length; i += 1) {
    const codigo = caminho.charCodeAt(i);
    if (codigo <= MAIOR_CODIGO_PROIBIDO || codigo === CODIGO_DEL) return true;
  }
  return false;
}

/**
 * O caminho de volta, já conferido. Diferente da versão antiga, que guardava
 * só o pathname, este aceita a query junto: `/oauth/consent` sem o
 * `authorization_id` não serve para nada.
 *
 * Recusa, devolvendo o padrão:
 * - o que não começa com `/`, que seria um endereço de fora;
 * - `//outro.site` e `/\outro.site`, que o navegador trata como endereço de fora;
 * - caminho com espaço ou caractere de controle, que só aparece em injeção.
 */
export function destinoSeguro(
  bruto: string | null | undefined,
  padrao: string = DESTINO_PADRAO,
): string {
  const caminho = typeof bruto === "string" ? bruto.trim() : "";

  if (!caminho.startsWith("/")) return padrao;
  if (caminho.startsWith("//") || caminho.startsWith("/\\")) return padrao;
  if (caminho.length > TAMANHO_MAXIMO) return padrao;
  if (temCaractereProibido(caminho)) return padrao;

  return caminho;
}

/** Caminho mais query, como o `?de=` e o cookie de retorno guardam. */
export function caminhoCompleto(pathname: string, search: string): string {
  return search ? `${pathname}${search}` : pathname;
}
