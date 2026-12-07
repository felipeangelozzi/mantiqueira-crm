/**
 * Motor de envios do Bot de Sequências (ADM-29, etapa 05b; ADM-44).
 *
 * Roda a cada 15 minutos. A ordem importa: primeiro lê as respostas, para
 * ninguém receber a etapa seguinte depois de já ter respondido (regra
 * inviolável 2), e só depois envia.
 *
 * Nenhuma regra vive aqui: quem decide se um item pode sair é
 * `reservar_envio`, no banco. Se ele disser que não, o item é pulado.
 * Ver docs/produto/BIBLIA.md, seção 3, e docs/discovery/bot-sequencias.md,
 * seção 5.
 *
 * UMA VOLTA POR CONTA (ADM-44). Até aqui o motor pegava UMA conta (a ativa
 * mais antiga) e usava o acesso dela para tudo: ler respostas, ler devoluções
 * e enviar, ignorando `sequencias.conta_envio_id`. Com um Gmail por
 * comercial, isso mandaria o e-mail do João pela caixa do Felipe.
 *
 * Agora: para cada conta ativa e conectada, pega o acesso DELA, lê as
 * conversas DELA e envia os itens das sequências DELA, no máximo 3 por conta.
 *
 * UMA CONTA QUEBRADA NÃO PARA AS OUTRAS. Cada conta roda dentro do seu
 * try/catch; o que der errado vira observação daquela conta e a volta segue.
 */
import { createClient } from "jsr:@supabase/supabase-js@2";
import { assuntoDoEnvio, montarCorpo } from "./variaveis.ts";
import { limparTrecho } from "./trecho.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID")!;
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_CLIENT_SECRET")!;
// APP_URL continua nos segredos da função, mas o motor não monta mais link
// nenhum no e-mail. Fica para quando o corpo voltar a apontar para o app.

/**
 * Poucos envios por execução, bem espaçados: nada de disparo em massa.
 * O limite é POR CONTA (decisão 3 do Felipe): três contas podem somar nove
 * e-mails numa execução, mas nenhuma caixa passa de três.
 */
const MAX_ENVIOS_POR_CONTA = 3;
const ESPERA_MIN = 20_000;
const ESPERA_MAX = 45_000;

const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me";

const banco = createClient(SUPABASE_URL, SERVICE_ROLE, {
  auth: { persistSession: false },
});

/* ------------------------------------------------------------- Utilidades */

function esperar(ms: number) {
  return new Promise((pronto) => setTimeout(pronto, ms));
}

function esperaAleatoria() {
  return ESPERA_MIN + Math.floor(Math.random() * (ESPERA_MAX - ESPERA_MIN));
}

/** base64url sem padding, como o Gmail espera no campo `raw`. */
function base64url(bytes: Uint8Array): string {
  let binario = "";
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64(bytes: Uint8Array): string {
  let binario = "";
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario);
}

/** Assunto com acento precisa de RFC 2047 para não chegar quebrado. */
function assuntoCodificado(assunto: string): string {
  if (/^[\x20-\x7E]*$/.test(assunto)) return assunto;
  const bytes = new TextEncoder().encode(assunto);
  return `=?UTF-8?B?${base64(bytes)}?=`;
}

/** Quebra o corpo base64 em linhas de 76, como manda o MIME. */
function emLinhas(texto: string): string {
  return (texto.match(/.{1,76}/g) ?? []).join("\r\n");
}

function cabecalhoDe(mensagem: Mensagem, nome: string): string {
  const alvo = nome.toLowerCase();
  const achado = (mensagem.payload?.headers ?? []).find(
    (h) => h.name.toLowerCase() === alvo,
  );
  return achado?.value ?? "";
}

function emailDe(cabecalho: string): string {
  const entre = /<([^>]+)>/.exec(cabecalho);
  return (entre ? entre[1] : cabecalho).trim().toLowerCase();
}

/** Uma conta de envio ativa e conectada, do jeito que o motor precisa. */
interface Conta {
  id: string;
  email: string;
}

interface Cabecalho {
  name: string;
  value: string;
}
interface Mensagem {
  id: string;
  threadId: string;
  internalDate?: string;
  snippet?: string;
  payload?: { headers?: Cabecalho[] };
}

/* ----------------------------------------------------------------- Gmail */

/** Troca o refresh token por um access token. */
async function acessoDoGmail(contaId: string): Promise<string | null> {
  const { data: refresh, error } = await banco.rpc("token_gmail", {
    p_conta: contaId,
  });

  if (error || !refresh) {
    console.error("[motor] token_gmail falhou", error);
    return null;
  }

  const resposta = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refresh,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
    }),
  });

  if (!resposta.ok) {
    console.error("[motor] oauth recusou", resposta.status, await resposta.text());
    return null;
  }

  const corpo = await resposta.json();
  return corpo.access_token ?? null;
}

async function pedirAoGmail(
  acesso: string,
  caminho: string,
): Promise<Response> {
  return fetch(`${GMAIL}${caminho}`, {
    headers: { Authorization: `Bearer ${acesso}` },
  });
}

/* ------------------------------------------------------------- Respostas */

const AUTOMATICO = [
  "resposta automática",
  "resposta automatica",
  "automatic reply",
  "out of office",
  "ausente",
];

/** Resposta de férias ou fora do escritório também para a sequência. */
function ehAutomatica(mensagem: Mensagem): boolean {
  const autoSubmitted = cabecalhoDe(mensagem, "Auto-Submitted").trim().toLowerCase();
  if (autoSubmitted && autoSubmitted !== "no") return true;
  if (cabecalhoDe(mensagem, "X-Autoreply").trim()) return true;
  if (cabecalhoDe(mensagem, "Precedence").trim().toLowerCase() === "auto_reply") {
    return true;
  }

  const assunto = cabecalhoDe(mensagem, "Subject").trim().toLowerCase();
  return AUTOMATICO.some((inicio) => assunto.startsWith(inicio));
}

function ehDevolucao(remetente: string): boolean {
  const email = emailDe(remetente);
  return (
    email.startsWith("mailer-daemon@") ||
    email.startsWith("postmaster@") ||
    email.includes("mailer-daemon")
  );
}

/**
 * Lê as conversas das inscrições ativas DESTA conta. Qualquer mensagem que
 * não seja da própria conta de envio conta como resposta e para a sequência.
 *
 * `conversas_para_verificar()` já devolve `conta_id` e `conta_email` por
 * conversa, então ela não precisou mudar: o filtro acontece aqui. Procurar a
 * conversa do João com o acesso do Felipe daria 404 em toda thread, e o
 * motor concluiria que ninguém respondeu, que é o pior erro possível: a
 * sequência seguiria enviando para quem já respondeu (regra inviolável 2).
 */
async function lerRespostas(acesso: string, contaId: string): Promise<number> {
  const { data: conversas, error } = await banco.rpc("conversas_para_verificar");

  if (error) {
    console.error("[motor] conversas_para_verificar falhou", error);
    return 0;
  }

  let respostas = 0;

  for (const conversa of conversas ?? []) {
    if (conversa.conta_id !== contaId) continue;

    const daConta = (conversa.conta_email ?? "").toLowerCase();

    for (const thread of conversa.threads ?? []) {
      const resposta = await pedirAoGmail(
        acesso,
        `/threads/${thread}?format=metadata` +
          "&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Auto-Submitted" +
          "&metadataHeaders=X-Autoreply&metadataHeaders=Precedence" +
          "&metadataHeaders=X-Failed-Recipients",
      );

      if (!resposta.ok) {
        console.error("[motor] thread", thread, resposta.status);
        continue;
      }

      const corpo = await resposta.json();

      for (const mensagem of (corpo.messages ?? []) as Mensagem[]) {
        const remetente = cabecalhoDe(mensagem, "From");
        if (!remetente) continue;

        if (ehDevolucao(remetente)) {
          await banco.rpc("registrar_bounce", { p_email: conversa.contato_email });
          continue;
        }

        if (emailDe(remetente) === daConta) continue;

        const recebida = mensagem.internalDate
          ? new Date(Number(mensagem.internalDate)).toISOString()
          : new Date().toISOString();

        const { data: nova } = await banco.rpc("registrar_resposta", {
          p_inscricao: conversa.inscricao_id,
          // O snippet vem com entidades HTML e o e-mail citado colado no fim.
          p_trecho: limparTrecho(mensagem.snippet).slice(0, 500),
          p_gmail_id: mensagem.id,
          p_thread_id: mensagem.threadId,
          p_recebida_em: recebida,
          p_automatica: ehAutomatica(mensagem),
        });

        if (nova) respostas++;
        break; // uma resposta por conversa já para a sequência
      }
    }
  }

  return respostas;
}

/** Devoluções que chegam fora da conversa original. */
async function lerDevolucoes(acesso: string): Promise<number> {
  const lista = await pedirAoGmail(
    acesso,
    "/messages?q=" + encodeURIComponent("from:mailer-daemon newer_than:2d") + "&maxResults=20",
  );

  if (!lista.ok) return 0;

  const corpo = await lista.json();
  let marcados = 0;

  for (const resumo of corpo.messages ?? []) {
    const detalhe = await pedirAoGmail(
      acesso,
      `/messages/${resumo.id}?format=metadata&metadataHeaders=X-Failed-Recipients&metadataHeaders=Subject`,
    );
    if (!detalhe.ok) continue;

    const mensagem = (await detalhe.json()) as Mensagem;
    let email = cabecalhoDe(mensagem, "X-Failed-Recipients").split(",")[0]?.trim();

    if (!email) {
      // Sem o cabeçalho, o endereço costuma aparecer no resumo da devolução.
      const achado = /[\w.+-]+@[\w-]+\.[\w.-]+/.exec(mensagem.snippet ?? "");
      email = achado?.[0] ?? "";
    }

    if (!email) continue;

    const { data } = await banco.rpc("registrar_bounce", { p_email: email });
    if (data) marcados += data;
  }

  return marcados;
}

/* ---------------------------------------------------------------- Envios */

interface Reserva {
  ok: boolean;
  motivo?: string;
  item_id: string;
  inscricao_id: string;
  passo_id: string;
  contato_id: string;
  conta_id: string;
  conta_email: string;
  nome_remetente: string;
  assinatura: string | null;
  para_email: string;
  nome: string | null;
  sobrenome: string | null;
  cargo: string | null;
  empresa: string | null;
  ordem: number;
  tipo_envio: string;
  assunto: string;
  corpo: string;
  token_descadastro: string;
  anterior_assunto: string | null;
  anterior_thread_id: string | null;
  anterior_message_id: string | null;
}

function montarMensagem(reserva: Reserva, messageId: string) {
  const contato = {
    nome: reserva.nome,
    sobrenome: reserva.sobrenome,
    empresa: reserva.empresa,
    cargo: reserva.cargo,
  };

  const assunto = assuntoDoEnvio(
    reserva.tipo_envio,
    reserva.assunto,
    reserva.anterior_assunto,
    contato,
  );

  const corpo = montarCorpo({
    corpo: reserva.corpo,
    contato,
    assinatura: reserva.assinatura,
  });

  // Nada que marque a mensagem como envio de lista: nem List-Unsubscribe, que
  // levou o e-mail para a aba Promoções, nem link de descadastro. Cada mensagem
  // é 1:1, da caixa do Felipe, com no máximo 40 por dia. Quem não quiser
  // receber responde, e o Felipe descadastra pelo botão da tela Hoje (LGPD).
  // Ver BIBLIA.md, seção 10, decisões de 14/10/2026.
  const cabecalhos = [
    `From: ${reserva.nome_remetente} <${reserva.conta_email}>`,
    `To: ${reserva.para_email}`,
    `Subject: ${assuntoCodificado(assunto)}`,
    `Message-ID: ${messageId}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
  ];

  if (reserva.tipo_envio === "resposta" && reserva.anterior_message_id) {
    cabecalhos.push(`In-Reply-To: ${reserva.anterior_message_id}`);
    cabecalhos.push(`References: ${reserva.anterior_message_id}`);
  }

  const corpoBase64 = emLinhas(base64(new TextEncoder().encode(corpo)));
  const bruto = `${cabecalhos.join("\r\n")}\r\n\r\n${corpoBase64}`;

  return { assunto, corpo, bruto };
}

/** Erro 400 por destinatário inválido: a inscrição vai para erro e para. */
function ehEnderecoInvalido(status: number, texto: string): boolean {
  if (status !== 400) return false;
  const t = texto.toLowerCase();
  return (
    t.includes("invalid to header") ||
    t.includes("invalid recipient") ||
    t.includes("recipient address") ||
    t.includes("invalid address")
  );
}

interface ResultadoEnvio {
  enviados: number;
  erros: number;
  parou: boolean;
}

async function enviar(acesso: string, conta: Conta): Promise<ResultadoEnvio> {
  /*
    `itens_para_envio_da_conta` envelopa `itens_para_envio()`: a regra de
    quem pode sair continua inteira onde estava, e a função nova só
    acrescenta o que a conta traz — item desta conta e limite diário DESTA
    conta (ADM-44, seção 7 da migration).
  */
  const { data: ids, error } = await banco.rpc("itens_para_envio_da_conta", {
    p_conta: conta.id,
  });

  if (error) {
    console.error("[motor] itens_para_envio_da_conta falhou", conta.email, error);
    return { enviados: 0, erros: 0, parou: true };
  }

  let enviados = 0;
  let erros = 0;

  for (const id of (ids ?? []) as string[]) {
    if (enviados >= MAX_ENVIOS_POR_CONTA) break;

    const { data, error: erroReserva } = await banco.rpc("reservar_envio", {
      p_item: id,
    });

    if (erroReserva) {
      console.error("[motor] reservar_envio falhou", id, erroReserva);
      continue;
    }

    const reserva = data as Reserva;

    // O banco é quem manda. Sem ok, o item não sai, e o motivo fica no log.
    if (!reserva?.ok) {
      console.log("[motor] item pulado", id, reserva?.motivo ?? "sem motivo");
      continue;
    }

    /*
      A TRAVA QUE IMPEDE O E-MAIL DE SAIR PELA CAIXA ERRADA.

      Estamos com o acesso da conta `conta.id` nas mãos. Se `reservar_envio`
      devolver outra conta, mandar assim mesmo seria escrever "João" no
      remetente e entregar pelo Gmail do Felipe. Nenhum e-mail errado se
      desfaz, então aqui se pula e se registra.

      Isto é rede de segurança, não a regra: a regra é `reservar_envio`
      resolver a conta pelo `sequencias.conta_envio_id` do item, o que ela já
      fazia (conferido no HML em 22/10/2026, conferência 9.6 da migration).
      A conferência fica porque o custo é uma comparação e o preço do erro é
      um e-mail que não se desfaz.
    */
    if (reserva.conta_id !== conta.id) {
      console.error(
        "[motor] item de outra conta pulado",
        id,
        "esperada",
        conta.email,
        "veio",
        reserva.conta_email,
      );
      erros++;
      continue;
    }

    if (enviados > 0) await esperar(esperaAleatoria());

    const messageId = `<${crypto.randomUUID()}@mantiqueiraesteticatech.com.br>`;
    const { assunto, corpo, bruto } = montarMensagem(reserva, messageId);

    const payload: Record<string, string> = {
      raw: base64url(new TextEncoder().encode(bruto)),
    };
    if (reserva.tipo_envio === "resposta" && reserva.anterior_thread_id) {
      payload.threadId = reserva.anterior_thread_id;
    }

    let resposta: Response;
    try {
      resposta = await fetch(`${GMAIL}/messages/send`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${acesso}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
    } catch (falha) {
      console.error("[motor] rede caiu no envio", falha);
      await banco.rpc("registrar_erro_envio", {
        p_item: reserva.item_id,
        p_erro: "Não foi possível falar com o Gmail. Vamos tentar de novo.",
        p_permanente: false,
      });
      return { enviados, erros: erros + 1, parou: true };
    }

    if (resposta.ok) {
      const corpoResposta = await resposta.json();
      await banco.rpc("registrar_envio", {
        p_item: reserva.item_id,
        p_gmail_id: corpoResposta.id,
        p_thread_id: corpoResposta.threadId,
        p_message_id_rfc: messageId,
        p_assunto: assunto,
        p_corpo: corpo,
      });
      enviados++;
      continue;
    }

    const texto = await resposta.text();
    erros++;

    if (ehEnderecoInvalido(resposta.status, texto)) {
      await banco.rpc("registrar_erro_envio", {
        p_item: reserva.item_id,
        p_erro: "E-mail voltou. Corrija o endereço ou tire da sequência.",
        p_permanente: true,
      });
      continue;
    }

    // 429 e 5xx: o problema é do momento. Para a execução e tenta na próxima.
    console.error("[motor] envio recusado", resposta.status, texto);
    await banco.rpc("registrar_erro_envio", {
      p_item: reserva.item_id,
      p_erro: "O Gmail recusou o envio agora. Vamos tentar de novo.",
      p_permanente: false,
    });
    return { enviados, erros, parou: true };
  }

  return { enviados, erros, parou: false };
}

/* ------------------------------------------------------------------ Rota */

Deno.serve(async (requisicao) => {
  const token = requisicao.headers.get("x-motor-token") ?? "";

  const { data: valido } = await banco.rpc("motor_token_valido", {
    p_token: token,
  });

  if (!valido) {
    return new Response(JSON.stringify({ erro: "nao autorizado" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { data: execucao, error: erroInicio } = await banco.rpc("motor_iniciar");

  if (erroInicio || !execucao) {
    console.error("[motor] motor_iniciar falhou", erroInicio);
    return new Response(JSON.stringify({ erro: "nao foi possivel iniciar" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const resumo = { enviados: 0, respostas: 0, erros: 0, observacao: "" };
  /** Uma linha por conta, para o resumo da execução e para o log. */
  const porConta: string[] = [];

  try {
    // A fila do dia é de todo mundo: ela trabalha sobre as inscrições e não
    // conhece conta. A conta entra na hora de enviar.
    await banco.rpc("montar_fila_do_dia");

    const { data: contas, error: erroContas } = await banco
      .from("contas_envio")
      .select("id, email")
      .eq("ativa", true)
      .not("vault_secret_id", "is", null)
      .order("criado_em", { ascending: true });

    if (erroContas) {
      console.error("[motor] contas_envio falhou", erroContas);
      resumo.observacao = "falha_inesperada";
      resumo.erros++;
    } else if (!contas?.length) {
      resumo.observacao = "sem_conta";
    } else {
      for (const conta of contas as Conta[]) {
        /*
          CADA CONTA NO SEU PRÓPRIO TRY. Um Gmail revogado, um 500 do Google
          ou um erro de rede numa conta não pode levar as outras junto: o
          time inteiro pararia de prospectar por causa de uma pessoa.
        */
        try {
          const acesso = await acessoDoGmail(conta.id);

          if (!acesso) {
            porConta.push(`${conta.email}: gmail_desconectado`);
            continue;
          }

          // Respostas primeiro: quem respondeu não pode receber a etapa
          // seguinte (regra inviolável 2).
          resumo.respostas += await lerRespostas(acesso, conta.id);
          await lerDevolucoes(acesso);

          const envio = await enviar(acesso, conta);
          resumo.enviados += envio.enviados;
          resumo.erros += envio.erros;

          porConta.push(
            `${conta.email}: ${envio.enviados} enviado${envio.enviados === 1 ? "" : "s"}` +
              (envio.parou ? ", parou por erro" : ""),
          );
        } catch (falha) {
          console.error("[motor] conta falhou", conta.email, falha);
          resumo.erros++;
          porConta.push(`${conta.email}: falhou`);
        }
      }
    }
  } catch (falha) {
    console.error("[motor] execução falhou", falha);
    resumo.observacao = "falha_inesperada";
    resumo.erros++;
  }

  /*
    `motor_finalizar` continua com o TOTAL e com a mesma assinatura: o que ela
    guarda é a execução inteira, e quebrar isso por conta mudaria a tabela e
    todas as telas que a leem.

    O resumo por conta entra em `observacao`, que já é texto livre. O painel
    de Sequências continua lendo as palavras-chave que ele conhece
    (`gmail_desconectado`, `sem_conta`), e por isso elas vêm na frente quando
    valem para a execução toda.
  */
  const observacao = [resumo.observacao, porConta.join(" · ")]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 500);

  await banco.rpc("motor_finalizar", {
    p_id: execucao,
    p_enviados: resumo.enviados,
    p_respostas: resumo.respostas,
    p_erros: resumo.erros,
    p_observacao: observacao || null,
  });

  return new Response(JSON.stringify({ execucao, ...resumo, porConta }), {
    headers: { "Content-Type": "application/json" },
  });
});
