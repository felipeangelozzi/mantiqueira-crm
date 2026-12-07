/**
 * Leitura do pedido de autorização que o Supabase devolve.
 *
 * Fica separada da ação para poder ser testada sem subir Supabase nenhum, e
 * porque é ela que decide se o "Permitir" pode seguir. Sem imports: o mesmo
 * arquivo serve ao Next e ao `node --test`.
 *
 * `getAuthorizationDetails` responde de duas formas. Com `authorization_id`,
 * falta o consentimento e há o que aprovar. Sem ele, vem só `redirect_url`,
 * porque a pessoa já consentiu antes: nesse caso não há conexão nova para
 * registrar nem autorização para aprovar.
 */

/** O que a ação precisa saber do pedido, já conferido. */
export interface PedidoDeAutorizacao {
  autorizacao: string;
  clientId: string;
  /** null quando o cliente se registrou sem nome. */
  nome: string | null;
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

/**
 * O pedido, quando a resposta traz um para aprovar. null em todo o resto:
 * consentimento já dado, resposta de formato inesperado, ou cliente sem id.
 *
 * Quem chama trata null como "não registre e não aprove". É de propósito que
 * nada aqui venha do formulário: campo escondido é texto que o navegador
 * manda, e autorizar o aplicativo errado não se desfaz.
 */
export function pedidoDeAutorizacao(dados: unknown): PedidoDeAutorizacao | null {
  if (!dados || typeof dados !== "object") return null;

  const resposta = dados as {
    authorization_id?: unknown;
    client?: { id?: unknown; name?: unknown } | null;
  };

  const autorizacao = texto(resposta.authorization_id);
  if (!autorizacao) return null;

  const clientId = texto(resposta.client?.id);
  if (!clientId) return null;

  return { autorizacao, clientId, nome: texto(resposta.client?.name) || null };
}
