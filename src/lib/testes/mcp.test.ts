import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LIMITE_MAXIMO,
  LIMITE_PADRAO,
  buscarEmpresasParams,
  hojeParams,
  listarNegociosParams,
  listarPropostasParams,
  listarTarefasParams,
  verNegocioParams,
} from "../mcp/parametros.ts";
import { pedidoDeAutorizacao } from "../mcp/consentimento.ts";
import {
  MAXIMO_DE_INSCRICOES,
  NOME,
  VERSAO,
  opcoesDoServidor,
} from "../mcp/opcoes.ts";
import {
  CAMINHO_METADADOS,
  cabecalhoDesafio,
  metadadosDoRecurso,
  respostaNaoAutorizado,
  servidorDeAutorizacao,
  urlDoRecurso,
  urlDosMetadados,
} from "../mcp/desafio.ts";

const ORIGEM = "https://hml.orbitasolutions.com.br";
const SUPABASE = "https://uqtyqpkzcocsaaoamlhy.supabase.co";
const ID = "1f1bd4b2-0a2b-4a1e-9c1a-2b3c4d5e6f70";

/* ------------------------------------- Parâmetros: limite padrão e teto */

test("sem limite, a lista traz o padrão", () => {
  const lido = buscarEmpresasParams.parse({});
  assert.equal(lido.limite, LIMITE_PADRAO);
});

test("o limite pedido é respeitado até o teto", () => {
  assert.equal(buscarEmpresasParams.parse({ limite: LIMITE_MAXIMO }).limite, LIMITE_MAXIMO);
  assert.equal(buscarEmpresasParams.parse({ limite: 1 }).limite, 1);
});

test("limite acima do teto é recusado, em vez de virar o teto sem avisar", () => {
  assert.equal(buscarEmpresasParams.safeParse({ limite: LIMITE_MAXIMO + 1 }).success, false);
});

test("limite zero, negativo ou quebrado é recusado", () => {
  for (const limite of [0, -5, 2.5]) {
    assert.equal(
      buscarEmpresasParams.safeParse({ limite }).success,
      false,
      `limite ${limite} deveria ser recusado`,
    );
  }
});

/* --------------------------------------------------- Parâmetros: texto */

test("a busca tira o espaço das pontas", () => {
  assert.equal(buscarEmpresasParams.parse({ texto: "  colli bike " }).texto, "colli bike");
});

test("busca só de espaços é recusada", () => {
  assert.equal(buscarEmpresasParams.safeParse({ texto: "   " }).success, false);
});

test("busca longa demais é recusada", () => {
  assert.equal(
    buscarEmpresasParams.safeParse({ texto: "a".repeat(121) }).success,
    false,
  );
});

/* ------------------------------------------------------ Parâmetros: id */

test("id com cara de uuid passa", () => {
  assert.equal(verNegocioParams.parse({ id: ID }).id, ID);
});

test("id que não é uuid é recusado", () => {
  for (const id of ["", "123", "não-é-id", `${ID}x`]) {
    assert.equal(
      verNegocioParams.safeParse({ id }).success,
      false,
      `id "${id}" deveria ser recusado`,
    );
  }
});

test("ver_negocio exige o id", () => {
  assert.equal(verNegocioParams.safeParse({}).success, false);
});

/* ------------------------------------------------- Parâmetros: listas */

test("listar_negocios abre em abertos, como a tela", () => {
  assert.equal(listarNegociosParams.parse({}).situacao, "abertos");
});

test("listar_negocios só aceita as três situações conhecidas", () => {
  assert.equal(listarNegociosParams.safeParse({ situacao: "arquivados" }).success, false);
});

test("listar_tarefas só aceita situação que a view calcula", () => {
  assert.equal(
    listarTarefasParams.safeParse({ situacao: ["vencida", "hoje"] }).success,
    true,
  );
  assert.equal(listarTarefasParams.safeParse({ situacao: ["concluida"] }).success, false);
});

test("listar_tarefas aceita as chaves cadastradas em tarefa_tipos", () => {
  // Desde 19/11/2026 a lista mora no banco: o MCP não fecha a lista no código.
  assert.equal(listarTarefasParams.safeParse({ tipo: ["ligacao", "visita"] }).success, true);
  assert.equal(listarTarefasParams.safeParse({ tipo: [""] }).success, false);
});

test("listar_propostas só aceita status do fluxo da proposta", () => {
  assert.equal(listarPropostasParams.safeParse({ status: ["aceita"] }).success, true);
  assert.equal(listarPropostasParams.safeParse({ status: ["pendente"] }).success, false);
});

test("hoje abre em 'só as minhas', como a tela Hoje", () => {
  assert.equal(hojeParams.parse({}).apenasMinhas, true);
  assert.equal(hojeParams.parse({ apenasMinhas: false }).apenasMinhas, false);
});

/* --------------------------------- Pedido de autorização do consent */

const PEDIDO = {
  authorization_id: "auth_123",
  redirect_uri: "https://claude.ai/callback",
  client: { id: ID, name: "Claude", uri: "", logo_uri: "" },
  user: { id: "u1", email: "felipe@orbitasolutions.com.br" },
  scope: "openid",
};

test("o cliente sai da resposta do servidor, não do formulário", () => {
  assert.deepEqual(pedidoDeAutorizacao(PEDIDO), {
    autorizacao: "auth_123",
    clientId: ID,
    nome: "Claude",
  });
});

test("cliente sem nome vira nome nulo, e não string vazia", () => {
  const semNome = { ...PEDIDO, client: { ...PEDIDO.client, name: "   " } };
  assert.equal(pedidoDeAutorizacao(semNome)?.nome, null);
});

test("consentimento já dado não vira pedido: só tem destino, nada a aprovar", () => {
  assert.equal(
    pedidoDeAutorizacao({ redirect_url: "https://claude.ai/callback?code=x" }),
    null,
  );
});

test("resposta sem id do cliente não vira pedido", () => {
  assert.equal(pedidoDeAutorizacao({ ...PEDIDO, client: null }), null);
  assert.equal(
    pedidoDeAutorizacao({ ...PEDIDO, client: { ...PEDIDO.client, id: "" } }),
    null,
  );
});

test("resposta sem authorization_id não vira pedido", () => {
  assert.equal(pedidoDeAutorizacao({ ...PEDIDO, authorization_id: "" }), null);
  assert.equal(pedidoDeAutorizacao({ ...PEDIDO, authorization_id: 42 }), null);
});

test("resposta de formato inesperado não vira pedido", () => {
  for (const bruto of [null, undefined, "", 7, "auth_123", []]) {
    assert.equal(
      pedidoDeAutorizacao(bruto),
      null,
      `${JSON.stringify(bruto)} deveria virar null`,
    );
  }
});

test("espaço nas pontas do id não passa adiante", () => {
  const comEspaco = {
    ...PEDIDO,
    authorization_id: "  auth_123  ",
    client: { ...PEDIDO.client, id: `  ${ID}  ` },
  };
  const lido = pedidoDeAutorizacao(comEspaco);
  assert.equal(lido?.autorizacao, "auth_123");
  assert.equal(lido?.clientId, ID);
});

/* ------------------------------------------- Opções do servidor MCP */

test("o servidor não aceita inscrição nenhuma", () => {
  // Cada subscriptions/listen abriria um fluxo SSE, e na Vercel um fluxo
  // aberto segura a função até o limite de 300 segundos. Este servidor não
  // tem recurso que mude e precise avisar o cliente.
  assert.equal(MAXIMO_DE_INSCRICOES, 0);
  assert.equal(opcoesDoServidor().maxSubscriptions, 0);
});

test("as opções levam nome, versão e instruções", () => {
  const opcoes = opcoesDoServidor();
  assert.deepEqual(opcoes.serverInfo, { name: NOME, version: VERSAO });
  assert.equal(opcoes.instructions.length > 0, true);
});

test("as instruções dizem que agora há escrita e o que fica de fora", () => {
  const { instructions } = opcoesDoServidor();
  assert.match(instructions, /escreve/);
  assert.match(instructions, /excluir/);
  assert.match(instructions, /via Claude/);
});

/* ---------------------------------------- Metadados do recurso (RFC 9728) */

test("o recurso é a rota /mcp, não a raiz do site", () => {
  assert.equal(urlDoRecurso(ORIGEM), `${ORIGEM}/mcp`);
});

test("barra sobrando na origem não vira barra dobrada", () => {
  assert.equal(urlDoRecurso(`${ORIGEM}/`), `${ORIGEM}/mcp`);
  assert.equal(urlDosMetadados(`${ORIGEM}/`), `${ORIGEM}${CAMINHO_METADADOS}`);
});

test("o servidor de autorização é o Auth do projeto Supabase", () => {
  assert.equal(servidorDeAutorizacao(SUPABASE), `${SUPABASE}/auth/v1`);
  assert.equal(servidorDeAutorizacao(`${SUPABASE}/`), `${SUPABASE}/auth/v1`);
});

test("os metadados apontam o recurso e o servidor de autorização", () => {
  assert.deepEqual(metadadosDoRecurso(ORIGEM, SUPABASE), {
    resource: `${ORIGEM}/mcp`,
    authorization_servers: [`${SUPABASE}/auth/v1`],
    bearer_methods_supported: ["header"],
    resource_name: "CRM Mantiqueira",
  });
});

/* ------------------------------------------ 401 com WWW-Authenticate */

test("o desafio traz o esquema, o erro e o endereço dos metadados", () => {
  const desafio = cabecalhoDesafio(ORIGEM, "Conexão não autorizada.");

  assert.match(desafio, /^Bearer /);
  assert.match(desafio, /error="invalid_token"/);
  assert.match(desafio, /error_description="Conexão não autorizada\."/);
  assert.equal(
    desafio.includes(`resource_metadata="${ORIGEM}${CAMINHO_METADADOS}"`),
    true,
    desafio,
  );
});

test("aspas e quebra de linha na descrição não quebram o cabeçalho", () => {
  const desafio = cabecalhoDesafio(ORIGEM, 'token "falso"\r\nX-Qualquer: 1');

  assert.equal(desafio.includes('"falso"'), false);
  assert.equal(/[\r\n]/.test(desafio), false);
  // O cabeçalho continua com os três pedaços, e o último fecha com aspas.
  assert.equal(desafio.split(", ").length, 3);
});

test("o 401 vem com o cabeçalho e um corpo JSON-RPC", async () => {
  const resposta = respostaNaoAutorizado(ORIGEM, "Conexão não autorizada.");

  assert.equal(resposta.status, 401);
  assert.equal(
    resposta.headers.get("WWW-Authenticate"),
    cabecalhoDesafio(ORIGEM, "Conexão não autorizada."),
  );
  assert.equal(resposta.headers.get("Content-Type"), "application/json");

  const corpo = (await resposta.json()) as {
    jsonrpc: string;
    error: { message: string };
  };
  assert.equal(corpo.jsonrpc, "2.0");
  assert.equal(corpo.error.message, "Conexão não autorizada.");
});
