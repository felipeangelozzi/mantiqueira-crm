import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LIMITE_DIARIO_PADRAO,
  contaConectada,
  contaEnvia,
  emailDaContaConfere,
  limiteAtingido,
  mensagemDeSucessoDoGmail,
  mensagemDoRetornoDoGmail,
  opcoesDeConta,
  podeUsarConta,
  quantosAindaCabem,
  situacaoDaConta,
  type ContaDeEnvio,
} from "../contasEnvio.ts";
import { SEM_PERMISSAO, matrizCheia, type Permissoes } from "../permissoes.ts";

/**
 * Testes das regras de conta de envio por usuário (ADM-44).
 *
 * As três regras que o Felipe decidiu e que não podem se perder numa
 * refatoração: quem pode usar qual conta, o e-mail do Google tem de ser o do
 * login, e o limite de 40 é POR CONTA.
 *
 * O banco repete todas elas (policies, `pode_usar_conta_envio()`, o gatilho de
 * `sequencias` e `itens_para_envio_da_conta()`), e é ele que vale. Isto aqui
 * guarda a leitura que a tela faz da mesma regra, que é o que decide o que
 * aparece no seletor e o que o aviso explica.
 */

const EU = "11111111-1111-1111-1111-111111111111";
const OUTRO = "22222222-2222-2222-2222-222222222222";

function conta(ajustes: Partial<ContaDeEnvio> = {}): ContaDeEnvio {
  return {
    id: "conta-1",
    email: "felipe@orbitasolutions.com.br",
    nome_remetente: "Felipe Angelozzi",
    assinatura: null,
    ativa: true,
    limite_diario: LIMITE_DIARIO_PADRAO,
    vault_secret_id: "segredo",
    envios_pausados_em: null,
    user_id: EU,
    ...ajustes,
  };
}

const COMERCIAL: Permissoes = {
  ...SEM_PERMISSAO,
  perfil: { id: "p1", nome: "Comercial" },
  areas: matrizCheia(),
};

const SUPER: Permissoes = { ...COMERCIAL, superAdmin: true };

/* ------------------------------------------------- Situação da conta */

test("conta com token, ativa e sem pausa está conectada e envia", () => {
  const c = conta();
  assert.equal(situacaoDaConta(c), "conectada");
  assert.equal(contaConectada(c), true);
  assert.equal(contaEnvia(c), true);
});

test("sem segredo no Vault a conta está desconectada", () => {
  const c = conta({ vault_secret_id: null });
  assert.equal(situacaoDaConta(c), "desconectada");
  assert.equal(contaConectada(c), false);
  assert.equal(contaEnvia(c), false);
});

test("conta desativada não envia, mesmo com o token guardado", () => {
  const c = conta({ ativa: false });
  assert.equal(situacaoDaConta(c), "desativada");
  assert.equal(contaEnvia(c), false);
});

test("pausada é diferente de desativada: continua conectada, mas não envia", () => {
  const c = conta({ envios_pausados_em: "2026-10-22T10:00:00Z" });
  assert.equal(situacaoDaConta(c), "pausada");
  assert.equal(contaConectada(c), true);
  assert.equal(contaEnvia(c), false);
});

test("sem token vence a pausa: o problema a resolver primeiro é reconectar", () => {
  const c = conta({ vault_secret_id: null, envios_pausados_em: "2026-10-22T10:00:00Z" });
  assert.equal(situacaoDaConta(c), "desconectada");
});

/* ------------------------------------------- Quem pode usar qual conta */

test("a pessoa pode usar a própria conta", () => {
  assert.equal(podeUsarConta(conta(), COMERCIAL, EU), true);
});

test("a pessoa NÃO pode usar a conta de outra pessoa", () => {
  assert.equal(podeUsarConta(conta({ user_id: OUTRO }), COMERCIAL, EU), false);
});

test("conta sem dono não é de ninguém: nem o dono aparente a usa", () => {
  assert.equal(podeUsarConta(conta({ user_id: null }), COMERCIAL, EU), false);
});

test("o Super Admin usa qualquer conta", () => {
  assert.equal(podeUsarConta(conta({ user_id: OUTRO }), SUPER, EU), true);
  assert.equal(podeUsarConta(conta({ user_id: null }), SUPER, EU), true);
});

test("sequência sem conta passa: rascunho que ainda não escolheu não é erro", () => {
  assert.equal(podeUsarConta(null, COMERCIAL, EU), true);
});

test("sem saber quem é a pessoa, nenhuma conta é dela", () => {
  assert.equal(podeUsarConta(conta(), COMERCIAL, null), false);
});

/* --------------------------------------------------- O seletor do editor */

test("o seletor mostra só as minhas contas", () => {
  const opcoes = opcoesDeConta(
    [conta(), conta({ id: "conta-2", email: "joao@orbitasolutions.com.br", user_id: OUTRO })],
    { permissoes: COMERCIAL, meuUserId: EU },
  );

  assert.deepEqual(
    opcoes.map((o) => o.id),
    ["conta-1"],
  );
  assert.equal(opcoes[0].donoNome, null);
  assert.equal(opcoes[0].selecionavel, true);
});

test("o Super Admin vê todas, com o nome do dono de cada uma", () => {
  const opcoes = opcoesDeConta(
    [conta(), conta({ id: "conta-2", email: "joao@orbitasolutions.com.br", user_id: OUTRO })],
    {
      permissoes: SUPER,
      meuUserId: EU,
      nomeDoDono: { [OUTRO]: "João" },
    },
  );

  assert.equal(opcoes.length, 2);
  const doJoao = opcoes.find((o) => o.id === "conta-2");
  assert.equal(doJoao?.donoNome, "João");
  assert.equal(doJoao?.selecionavel, true);
});

test("a conta já escolhida entra no seletor mesmo sendo de outra pessoa", () => {
  // Um Super Admin apontou a sequência para a conta do João. O João abre o
  // editor: a conta precisa aparecer, senão salvar apagaria a conta da
  // sequência sem ninguém pedir, e o envio pararia sem motivo visível.
  const opcoes = opcoesDeConta(
    [conta({ id: "conta-2", email: "joao@orbitasolutions.com.br", user_id: OUTRO })],
    { permissoes: COMERCIAL, meuUserId: EU, contaAtualId: "conta-2" },
  );

  assert.equal(opcoes.length, 1);
  assert.equal(opcoes[0].selecionavel, false, "aparece, mas não dá para escolher");
  assert.equal(opcoes[0].donoNome, "outra pessoa");
});

test("conta desativada não é oferecida para uma escolha nova", () => {
  const opcoes = opcoesDeConta([conta({ ativa: false })], {
    permissoes: COMERCIAL,
    meuUserId: EU,
  });
  assert.equal(opcoes.length, 0);
});

test("mas a conta desativada que a sequência já usa continua visível", () => {
  const opcoes = opcoesDeConta([conta({ ativa: false })], {
    permissoes: COMERCIAL,
    meuUserId: EU,
    contaAtualId: "conta-1",
  });
  assert.equal(opcoes.length, 1);
  assert.equal(opcoes[0].conectada, false);
});

/* ---------------------------------------- O e-mail igual ao do login */

test("o e-mail do Google tem de ser o do login, sem diferenciar maiúsculas", () => {
  assert.equal(
    emailDaContaConfere("Felipe@OrbitaSolutions.com.BR", "felipe@orbitasolutions.com.br"),
    true,
  );
  assert.equal(
    emailDaContaConfere("  felipe@orbitasolutions.com.br  ", "felipe@orbitasolutions.com.br"),
    true,
  );
});

test("outro e-mail é recusado", () => {
  assert.equal(
    emailDaContaConfere("pessoal@gmail.com", "felipe@orbitasolutions.com.br"),
    false,
  );
});

test("vazio nunca confere, dos dois lados", () => {
  assert.equal(emailDaContaConfere("", ""), false);
  assert.equal(emailDaContaConfere(null, "felipe@orbitasolutions.com.br"), false);
  assert.equal(emailDaContaConfere("felipe@orbitasolutions.com.br", undefined), false);
});

/* ------------------------------------------------- O limite por conta */

test("o limite padrão é 40", () => {
  assert.equal(LIMITE_DIARIO_PADRAO, 40);
});

test("o limite é atingido ao chegar nele, não ao passar", () => {
  assert.equal(limiteAtingido(39, 40), false);
  assert.equal(limiteAtingido(40, 40), true);
  assert.equal(limiteAtingido(41, 40), true);
});

test("limite zero nunca é atingido: zero quer dizer que não há limite escrito", () => {
  assert.equal(limiteAtingido(0, 0), false);
  assert.equal(limiteAtingido(100, 0), false);
});

test("o quanto ainda cabe nunca é negativo", () => {
  assert.equal(quantosAindaCabem(10, 40), 30);
  assert.equal(quantosAindaCabem(40, 40), 0);
  assert.equal(quantosAindaCabem(45, 40), 0);
});

test("o limite é POR CONTA: duas contas no limite somam 80, não 40", () => {
  // A regra que o motor e `itens_para_envio_da_conta()` seguem. Aqui ela
  // aparece como o que a tela conta: cada conta tem o seu teto.
  const minha = conta({ id: "conta-1" });
  const dele = conta({ id: "conta-2", user_id: OUTRO });

  const cabem = [minha, dele].reduce(
    (soma, c) => soma + quantosAindaCabem(0, c.limite_diario),
    0,
  );

  assert.equal(cabem, 80);
  assert.equal(limiteAtingido(40, minha.limite_diario), true);
  assert.equal(limiteAtingido(0, dele.limite_diario), false);
});

/* ------------------------------------------------------ As mensagens */

test("a recusa de e-mail diferente diz com qual conta entrar", () => {
  const frase = mensagemDoRetornoDoGmail("email_diferente", {
    contaDoGoogle: "pessoal@gmail.com",
    meuEmail: "joao@orbitasolutions.com.br",
  });

  assert.match(frase, /pessoal@gmail\.com/);
  assert.match(frase, /joao@orbitasolutions\.com\.br/);
});

test("cancelar no Google não é erro do sistema, e a frase diz isso", () => {
  assert.match(mensagemDoRetornoDoGmail("recusado"), /cancelada/i);
});

test("motivo desconhecido cai numa frase genérica, nunca em branco", () => {
  const frase = mensagemDoRetornoDoGmail("algo-que-nao-existe");
  assert.ok(frase.length > 0);
  assert.match(frase, /Tente de novo/);
});

test("conectar e reconectar têm frases diferentes, e o resto não vira faixa", () => {
  assert.match(
    mensagemDeSucessoDoGmail("conectado", "joao@orbitasolutions.com.br") ?? "",
    /conectado/i,
  );
  assert.match(
    mensagemDeSucessoDoGmail("reconectado", "joao@orbitasolutions.com.br") ?? "",
    /reconectado/i,
  );
  assert.equal(mensagemDeSucessoDoGmail("erro"), null);
  assert.equal(mensagemDeSucessoDoGmail(""), null);
});

test("nenhuma frase de tela usa travessão (Bíblia, seção 6)", () => {
  const frases = [
    mensagemDoRetornoDoGmail("email_diferente", { meuEmail: "a@b.c" }),
    mensagemDoRetornoDoGmail("recusado"),
    mensagemDoRetornoDoGmail("sem_refresh"),
    mensagemDoRetornoDoGmail("estado_invalido"),
    mensagemDoRetornoDoGmail("nao_e_membro"),
    mensagemDoRetornoDoGmail("sem_sessao"),
    mensagemDoRetornoDoGmail(""),
    mensagemDeSucessoDoGmail("conectado", "a@b.c") ?? "",
    mensagemDeSucessoDoGmail("reconectado", "a@b.c") ?? "",
  ];

  for (const frase of frases) {
    assert.doesNotMatch(frase, /[—–]/, `travessão em: ${frase}`);
  }
});
