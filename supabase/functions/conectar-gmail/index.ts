/**
 * Conectar o Google de um membro: Gmail (ADM-44) e, se pedido, Google Tarefas (ADM-38).
 *
 * Existe porque conectar uma conta precisa de três coisas que não podem viver
 * na Vercel: o GOOGLE_CLIENT_SECRET, a CHAVE DE SERVIÇO (para gravar o refresh
 * token no Vault) e um endereço fixo que o Google aceite como redirect URI.
 *
 * O caminho inteiro:
 *
 *   tela → server action (sessão do usuário) → POST aqui → URL do Google
 *        → a pessoa escolhe a conta no Google
 *        → Google chama GET aqui com `code` e `state`
 *        → troca o code por tokens, lê o e-mail, confere, grava no Vault
 *        → redireciona de volta para a tela com ?gmail=conectado
 *          (e ?tarefas=conectado quando o Google Tarefas foi pedido)
 *
 * GOOGLE TAREFAS (ADM-38). Por enquanto usa o MESMO login e o mesmo refresh
 * token do Gmail (decisão do Felipe, 30/11/2026), só com o escopo `tasks` a
 * mais. O POST aceita `{ tarefas: true }`. Se a pessoa já tem o Tarefas ligado,
 * reconectar o Gmail pede o escopo de novo, para o token novo não perdê-lo.
 * No retorno, `google_tarefas_ativar` liga a sincronização e enfileira as
 * tarefas abertas (carga inicial).
 *
 * UM CAMINHO SÓ, DOIS MÉTODOS: POST é "quero conectar" (com o JWT de quem
 * clicou), GET é o Google devolvendo a pessoa. Por isso a função é publicada
 * com `--no-verify-jwt`: quem confere a sessão no POST é esta função, e quem
 * protege o GET é o `state` de uso único.
 *
 * NENHUM TOKEN VAI PARA LOG.
 */
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID")!;
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_CLIENT_SECRET")!;
const APP_URL = (Deno.env.get("APP_URL") ?? "").replace(/\/+$/, "");

const REDIRECT_URI = `${SUPABASE_URL}/functions/v1/conectar-gmail`;

const ESCOPO_TAREFAS = "https://www.googleapis.com/auth/tasks";

/** Enviar e ler: o motor precisa dos dois (BIBLIA.md, seção 3). */
const ESCOPOS_GMAIL = [
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.readonly",
];

const RETORNO_PADRAO = "/configuracoes";

const banco = createClient(SUPABASE_URL, SERVICE_ROLE, {
  auth: { persistSession: false },
});

function responder(corpo: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function quemChama(autorizacao: string) {
  const comToken = createClient(SUPABASE_URL, ANON, {
    auth: { persistSession: false },
    global: { headers: { Authorization: autorizacao } },
  });

  const { data, error } = await comToken.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

/** Só caminho do próprio app, nunca endereço completo (evita redirecionamento aberto). */
function caminhoSeguro(bruto: unknown): string {
  const caminho = String(bruto ?? "").trim();
  if (!caminho.startsWith("/") || caminho.startsWith("//")) return RETORNO_PADRAO;
  return caminho;
}

function voltarParaOApp(caminho: string, parametros: Record<string, string>) {
  const base = APP_URL || "";
  const separador = caminho.includes("?") ? "&" : "?";
  const query = new URLSearchParams(parametros).toString();

  return new Response(null, {
    status: 303,
    headers: { Location: `${base}${caminho}${separador}${query}` },
  });
}

/* ==================================================================== */
/* POST · iniciar                                                        */
/* ==================================================================== */

async function iniciar(requisicao: Request): Promise<Response> {
  const autorizacao = requisicao.headers.get("Authorization") ?? "";
  if (!autorizacao.toLowerCase().startsWith("bearer ")) {
    return responder({ erro: "sem_sessao" }, 401);
  }

  const usuario = await quemChama(autorizacao);
  if (!usuario) return responder({ erro: "sem_sessao" }, 401);

  const { data: membro, error: erroMembro } = await banco
    .from("membros")
    .select("user_id, email, nome")
    .eq("user_id", usuario.id)
    .maybeSingle();

  if (erroMembro) {
    console.error("[conectar-gmail] falha ao ler membros", erroMembro);
    return responder({ erro: "falha" }, 500);
  }
  if (!membro) return responder({ erro: "nao_e_membro" }, 403);

  let corpo: { retornoPara?: unknown; tarefas?: unknown } = {};
  try {
    corpo = await requisicao.json();
  } catch {
    /* corpo vazio é legítimo */
  }

  // Tarefas pedido agora, ou já ligado antes: o token novo precisa do escopo.
  const { data: contaAtual } = await banco
    .from("contas_envio")
    .select("tarefas_ativo")
    .eq("user_id", membro.user_id)
    .maybeSingle();
  const incluirTarefas = corpo.tarefas === true || !!contaAtual?.tarefas_ativo;

  await banco.rpc("limpar_pedidos_conexao_gmail");

  const { data: pedido, error: erroPedido } = await banco
    .from("pedidos_conexao_gmail")
    .insert({
      user_id: membro.user_id,
      retorno_para: caminhoSeguro(corpo.retornoPara),
      incluir_tarefas: incluirTarefas,
    })
    .select("id")
    .single();

  if (erroPedido || !pedido) {
    console.error("[conectar-gmail] falha ao gravar o pedido", erroPedido);
    return responder({ erro: "falha" }, 500);
  }

  const escopos = incluirTarefas ? [...ESCOPOS_GMAIL, ESCOPO_TAREFAS] : ESCOPOS_GMAIL;

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", GOOGLE_CLIENT_ID);
  url.searchParams.set("redirect_uri", REDIRECT_URI);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", escopos.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("login_hint", membro.email);
  url.searchParams.set("state", pedido.id);

  return responder({ ok: true, url: url.toString() });
}

/* ==================================================================== */
/* GET · o Google devolvendo a pessoa                                    */
/* ==================================================================== */

interface Pedido {
  id: string;
  user_id: string;
  retorno_para: string | null;
  usado_em: string | null;
  expira_em: string;
  incluir_tarefas: boolean;
}

async function trocarCodePorTokens(
  code: string,
): Promise<{ acesso: string; refresh: string | null; escopos: string[] } | null> {
  const resposta = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
      grant_type: "authorization_code",
    }),
  });

  if (!resposta.ok) {
    console.error("[conectar-gmail] troca do code recusada", resposta.status);
    return null;
  }

  const corpo = await resposta.json();
  if (!corpo.access_token) return null;

  return {
    acesso: corpo.access_token,
    refresh: corpo.refresh_token ?? null,
    escopos: String(corpo.scope ?? "").split(/\s+/).filter(Boolean),
  };
}

async function emailDaConta(acesso: string): Promise<string | null> {
  const resposta = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/profile",
    { headers: { Authorization: `Bearer ${acesso}` } },
  );

  if (!resposta.ok) {
    console.error("[conectar-gmail] profile recusado", resposta.status);
    return null;
  }

  const corpo = await resposta.json();
  const email = String(corpo.emailAddress ?? "").trim();
  return email || null;
}

async function retorno(url: URL): Promise<Response> {
  const state = (url.searchParams.get("state") ?? "").trim();
  const code = (url.searchParams.get("code") ?? "").trim();
  const recusa = (url.searchParams.get("error") ?? "").trim();

  if (!state) {
    return voltarParaOApp(RETORNO_PADRAO, { gmail: "erro", motivo: "estado_invalido" });
  }

  const { data: pedido, error: erroPedido } = await banco
    .from("pedidos_conexao_gmail")
    .select("id, user_id, retorno_para, usado_em, expira_em, incluir_tarefas")
    .eq("id", state)
    .maybeSingle<Pedido>();

  if (erroPedido) {
    console.error("[conectar-gmail] falha ao ler o pedido", erroPedido);
    return voltarParaOApp(RETORNO_PADRAO, { gmail: "erro", motivo: "falha" });
  }

  if (!pedido || pedido.usado_em || new Date(pedido.expira_em) < new Date()) {
    return voltarParaOApp(RETORNO_PADRAO, { gmail: "erro", motivo: "estado_invalido" });
  }

  const volta = caminhoSeguro(pedido.retorno_para);

  // Queima o pedido antes de qualquer outra coisa (uso único de verdade).
  const { data: queimado, error: erroQueima } = await banco
    .from("pedidos_conexao_gmail")
    .update({ usado_em: new Date().toISOString() })
    .eq("id", pedido.id)
    .is("usado_em", null)
    .select("id");

  if (erroQueima || !queimado?.length) {
    return voltarParaOApp(volta, { gmail: "erro", motivo: "estado_invalido" });
  }

  if (recusa || !code) {
    return voltarParaOApp(volta, { gmail: "erro", motivo: "recusado" });
  }

  const tokens = await trocarCodePorTokens(code);
  if (!tokens) {
    return voltarParaOApp(volta, { gmail: "erro", motivo: "falha" });
  }

  if (!tokens.refresh) {
    return voltarParaOApp(volta, { gmail: "erro", motivo: "sem_refresh" });
  }

  const email = await emailDaConta(tokens.acesso);
  if (!email) {
    return voltarParaOApp(volta, { gmail: "erro", motivo: "falha" });
  }

  const { data: membro, error: erroMembro } = await banco
    .from("membros")
    .select("user_id, email, nome")
    .eq("user_id", pedido.user_id)
    .maybeSingle();

  if (erroMembro || !membro) {
    console.error("[conectar-gmail] pedido sem membro", erroMembro);
    return voltarParaOApp(volta, { gmail: "erro", motivo: "falha" });
  }

  if (email.toLowerCase() !== (membro.email ?? "").toLowerCase()) {
    return voltarParaOApp(volta, {
      gmail: "erro",
      motivo: "email_diferente",
      conta: email,
    });
  }

  const jaTinha = await contaJaExistia(membro.user_id);

  const { error: erroGravar } = await banco.rpc("conectar_conta_gmail", {
    p_user_id: membro.user_id,
    p_email: email,
    p_nome_remetente: membro.nome ?? email,
    p_refresh_token: tokens.refresh,
  });

  if (erroGravar) {
    console.error("[conectar-gmail] conectar_conta_gmail falhou", erroGravar.message);
    return voltarParaOApp(volta, { gmail: "erro", motivo: "falha" });
  }

  // Guarda o que o Google concedeu, para a tela saber se o Tarefas tem permissão.
  await banco.from("contas_envio").update({ escopos: tokens.escopos }).eq("user_id", membro.user_id);

  const parametros: Record<string, string> = {
    gmail: jaTinha ? "reconectado" : "conectado",
    conta: email,
  };

  if (pedido.incluir_tarefas) {
    if (!tokens.escopos.includes(ESCOPO_TAREFAS)) {
      parametros.tarefas = "erro";
      parametros.motivo = "sem_permissao_tarefas";
    } else {
      const { data: enfileiradas, error: erroAtivar } = await banco.rpc("google_tarefas_ativar", {
        p_user: membro.user_id,
        p_escopos: tokens.escopos,
      });
      if (erroAtivar) {
        console.error("[conectar-gmail] google_tarefas_ativar falhou", erroAtivar.message);
        parametros.tarefas = "erro";
        parametros.motivo = "falha";
      } else {
        parametros.tarefas = "conectado";
        parametros.enviando = String(enfileiradas ?? 0);
      }
    }
  }

  return voltarParaOApp(volta, parametros);
}

async function contaJaExistia(userId: string): Promise<boolean> {
  const { data } = await banco
    .from("contas_envio")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();

  return !!data;
}

/* ==================================================================== */

Deno.serve(async (requisicao) => {
  const url = new URL(requisicao.url);

  if (requisicao.method === "POST") return iniciar(requisicao);
  if (requisicao.method === "GET") return retorno(url);

  return responder({ erro: "metodo_nao_suportado" }, 405);
});
