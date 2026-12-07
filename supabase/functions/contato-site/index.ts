/**
 * Recebe o formulário de contato do site institucional (orbitasolutions.com.br).
 *
 * Pública de propósito (verify_jwt = false): o site não tem login. A defesa fica
 * aqui: origem permitida, campo isca, tempo mínimo na página, limite por IP e
 * validação. Quem grava é o banco (`receber_contato_site`): formularios_site,
 * empresa, contato, atividade de formulário e tarefa de e-mail para o Felipe.
 *
 * O aviso por e-mail usa a conta Gmail do motor de envios e nunca derruba o
 * contato: se o e-mail falhar, o registro já está salvo.
 */
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID") ?? "";
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "";

const ORIGENS = [
  "https://orbitasolutions.com.br",
  "https://www.orbitasolutions.com.br",
  "http://localhost:8765",
  "http://localhost:3000",
];
// Prévias do projeto orbita-site na Vercel (time osatech).
const PREVIA = /^https:\/\/orbita-site(-[a-z0-9-]+)?\.vercel\.app$/;
const MAX_POR_HORA = 5;
const TEMPO_MINIMO_MS = 4000;

const banco = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
const permitida = (o: string | null) => !!o && (ORIGENS.includes(o) || PREVIA.test(o));

function cors(origem: string | null) {
  return {
    "Access-Control-Allow-Origin": permitida(origem) ? origem! : ORIGENS[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
  };
}
function responder(corpo: unknown, status: number, origem: string | null) {
  return new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json", ...cors(origem) } });
}
async function hash(texto: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
const texto = (v: unknown, max = 120) => String(v ?? "").trim().slice(0, max);
function base64(bytes: Uint8Array) { let b = ""; for (const x of bytes) b += String.fromCharCode(x); return btoa(b); }
const base64url = (bytes: Uint8Array) => base64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function avisar(c: Record<string, unknown>) {
  try {
    const { data: conta } = await banco.from("contas_envio").select("id, email")
      .eq("ativa", true).order("criado_em", { ascending: true }).limit(1).maybeSingle();
    if (!conta || !GOOGLE_CLIENT_ID) return;
    const { data: refresh } = await banco.rpc("token_gmail", { p_conta: conta.id });
    if (!refresh) return;
    const token = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh, client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET }),
    }).then((r) => r.json());
    if (!token.access_token) return;

    const assunto = `Contato novo pelo site: ${c.empresa}`;
    const corpo = [
      `${c.nome} escreveu pelo formulário do site.`, "",
      `Empresa: ${c.empresa}`, `E-mail: ${c.email}`, c.whatsapp ? `WhatsApp: ${c.whatsapp}` : "",
      `Porte: ${c.porte || "?"}`, `Interesse: ${c.interesse || "?"}`, "",
      c.mensagem ? `Mensagem:\n${c.mensagem}` : "(sem mensagem)", "",
      "Registrado em Formulários, com contato e tarefa de e-mail para hoje no Sistema Órbita.",
      `Origem: ${c.utm_source || "direto"} / ${c.utm_campaign || "-"}`,
    ].filter((l) => l !== "").join("\n");
    const assuntoCod = /^[\x20-\x7E]*$/.test(assunto) ? assunto : `=?UTF-8?B?${base64(new TextEncoder().encode(assunto))}?=`;
    const bruto = [`From: Sistema Orbita <${conta.email}>`, `To: ${conta.email}`, `Reply-To: ${c.email}`, `Subject: ${assuntoCod}`,
      "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "",
      base64(new TextEncoder().encode(corpo))].join("\r\n");
    const envio = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST", headers: { Authorization: `Bearer ${token.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ raw: base64url(new TextEncoder().encode(bruto)) }),
    });
    if (!envio.ok) console.error("[contato-site] aviso recusado", envio.status, await envio.text());
  } catch (falha) {
    console.error("[contato-site] aviso falhou", falha);
  }
}

Deno.serve(async (req) => {
  const origem = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origem) });
  if (req.method !== "POST") return responder({ erro: "Use POST." }, 405, origem);
  if (!permitida(origem)) return responder({ erro: "Origem não permitida." }, 403, origem);

  let e: Record<string, unknown>;
  try { e = await req.json(); } catch { return responder({ erro: "Formulário inválido." }, 400, origem); }

  if (texto(e.site_url) !== "") return responder({ ok: true }, 200, origem); // isca
  const tempo = Number(e.tempo_ms ?? 0);
  if (!Number.isFinite(tempo) || tempo < TEMPO_MINIMO_MS) return responder({ ok: true }, 200, origem);

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const ipHash = await hash(ip || "sem-ip");
  const { data: tentativas } = await banco.rpc("lead_site_tentativas", { p_ip_hash: ipHash });
  if ((tentativas ?? 0) >= MAX_POR_HORA) return responder({ erro: "Recebemos vários envios seguidos. Tente de novo em uma hora." }, 429, origem);

  const c = {
    nome: texto(e.nome, 80), empresa: texto(e.empresa, 120), email: texto(e.email, 120).toLowerCase(),
    whatsapp: String(e.whatsapp ?? "").replace(/\D/g, "").slice(0, 13),
    porte: texto(e.porte, 40), interesse: texto(e.interesse, 60), mensagem: texto(e.mensagem, 2000),
    pagina: texto(e.pagina, 200),
    utm_source: texto(e.utm_source, 80), utm_medium: texto(e.utm_medium, 80), utm_campaign: texto(e.utm_campaign, 120),
    utm_content: texto(e.utm_content, 120), utm_term: texto(e.utm_term, 120),
    ip_hash: ipHash, tempo_ms: tempo,
  };
  if (!c.nome || !c.empresa || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) {
    return responder({ erro: "Preencha nome, empresa e um e-mail válido." }, 422, origem);
  }

  const { error } = await banco.rpc("receber_contato_site", { p: c });
  if (error) {
    console.error("[contato-site] receber_contato_site falhou", error);
    return responder({ erro: "Não conseguimos registrar agora. Tente de novo em instantes." }, 500, origem);
  }
  // @ts-ignore EdgeRuntime existe no runtime do Supabase
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(avisar(c));
  else await avisar(c);
  return responder({ ok: true }, 200, origem);
});
