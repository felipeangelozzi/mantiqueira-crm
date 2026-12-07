import "server-only";
import { createMcpHandler, withMcpAuth, getPublicOrigin } from "mcp-handler";
import { autenticarConexao, type ConexaoDoMcp } from "./cliente";
import { registrarFerramentas } from "./ferramentas";
import {
  CAMINHO_METADADOS,
  respostaNaoAutorizado,
  urlDoRecurso,
} from "./desafio";
import { opcoesDoServidor } from "./opcoes";

/**
 * O servidor MCP do CRM Mantiqueira, montado em `/mcp`.
 *
 * Transporte HTTP streamable, sem sessão e sem Redis: cada requisição traz o
 * seu token e monta o seu próprio servidor. É o que cabe numa rota do app na
 * Vercel, e é o que o conector do Claude fala.
 */


/**
 * Onde a conexão autenticada viaja do `withMcpAuth` até as ferramentas.
 *
 * Tem que ser na própria requisição. Guardar num módulo pareceria mais
 * simples, mas a Vercel atende requisições ao mesmo tempo na mesma instância,
 * e duas pessoas conectadas trocariam de cliente no meio do caminho.
 */
const CHAVE_CONEXAO = "orbita:conexao";

function conexaoDa(requisicao: Request): ConexaoDoMcp | undefined {
  const guardada = requisicao.auth?.extra?.[CHAVE_CONEXAO];
  return (guardada as ConexaoDoMcp | undefined) ?? undefined;
}

/**
 * A rota pronta. O `withMcpAuth` confere o Bearer, e quando não há token, ou
 * ele não vale, devolve 401 com o WWW-Authenticate apontando para os nossos
 * metadados. É esse cabeçalho que faz o Claude começar o login sozinho.
 */
export const mcp = withMcpAuth(
  async (requisicao: Request) => {
    const conexao = conexaoDa(requisicao);
    if (!conexao) {
      return respostaNaoAutorizado(
        getPublicOrigin(requisicao),
        "Conexão não autorizada.",
      );
    }

    // Um servidor por requisição: as ferramentas nascem amarradas ao cliente
    // daquele token, e nada é compartilhado entre duas conexões.
    //
    // As opções incluem `maxSubscriptions: 0`, que recusa `subscriptions/listen`
    // sem abrir fluxo SSE. Na Vercel um fluxo aberto segura a função até o
    // limite de 300 segundos, e este servidor não tem recurso que mude e
    // precise notificar o cliente. Ver src/lib/mcp/opcoes.ts.
    const rota = createMcpHandler(
      (server) => registrarFerramentas(server, conexao),
      opcoesDoServidor(),
    );

    return rota(requisicao);
  },
  async (requisicao, token) => {
    if (!token) return undefined;

    const conexao = await autenticarConexao(token);
    if (!conexao) return undefined;

    return {
      token,
      clientId: conexao.clientId,
      scopes: [],
      resource: new URL(urlDoRecurso(getPublicOrigin(requisicao))),
      extra: { [CHAVE_CONEXAO]: conexao },
    };
  },
  { required: true, resourceMetadataPath: CAMINHO_METADADOS },
);
