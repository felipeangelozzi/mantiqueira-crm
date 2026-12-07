/**
 * Convite de membro (ADM-59).
 *
 * Existe porque convidar alguém exige a CHAVE DE SERVIÇO, e ela não pode
 * chegar ao app: o Next roda na Vercel, e qualquer segredo lá é um segredo a
 * mais para vazar. A chave fica só nos segredos desta função, como na
 * motor-envios.
 *
 * O caminho inteiro:
 *
 *   tela → server action (sessão do usuário) → esta função → Supabase Auth
 *                                                         → tabela convites
 *   e, quando a pessoa entra, o gatilho `t_convite_para_membro` em auth.users
 *   lê o convite e cria a linha em `membros`.
 *
 * O GATILHO É QUE CRIA O MEMBRO, não esta função. Repetir a regra aqui daria
 * duas fontes da verdade, e a do banco é a que vale mesmo quando o usuário
 * nasce pelo painel do Supabase.
 */
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
/** Onde o link do e-mail volta. Sem barra no fim: a rota é concatenada. */
const APP_URL = (Deno.env.get("APP_URL") ?? "").replace(/\/+$/, "");

/*
  O convite passa a carregar um PERFIL, não mais um papel (ADM-64).

  `membros.papel` continua no banco, obsoleta, e esta função não escreve
  mais nela: quem decide o acesso é `perfil_id`, e o gatilho que cria a
  linha em `membros` copia o perfil do convite.
*/

const banco = createClient(SUPABASE_URL, SERVICE_ROLE, {
  auth: { persistSession: false },
});

function responder(corpo: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Quem está chamando, pelo JWT.
 *
 * Um cliente novo com o token da pessoa, não o `banco` de serviço: é a única
 * forma de o `getUser` responder por ela. A chave de serviço ignoraria o
 * token e devolveria o que pedíssemos.
 */
async function quemChama(autorizacao: string) {
  const comToken = createClient(SUPABASE_URL, ANON, {
    auth: { persistSession: false },
    global: { headers: { Authorization: autorizacao } },
  });

  const { data, error } = await comToken.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

Deno.serve(async (requisicao) => {
  if (requisicao.method !== "POST") {
    return responder({ erro: "metodo_nao_suportado" }, 405);
  }

  const autorizacao = requisicao.headers.get("Authorization") ?? "";
  if (!autorizacao.toLowerCase().startsWith("bearer ")) {
    return responder({ erro: "sem_sessao" }, 401);
  }

  const usuario = await quemChama(autorizacao);
  if (!usuario) return responder({ erro: "sem_sessao" }, 401);

  /*
    ACESSO PELO BANCO, nunca pelo que o corpo da requisição disser.

    A tela esconde o botão de quem não é Super Admin, mas esconder não é
    proteger: a função é um endereço público, e quem souber o caminho chama
    direto. A Bíblia (seção 3) diz que a regra de acesso mora no banco, e é
    dele que a resposta sai aqui.

    Convidar alguém é gerenciar membro, e gerenciar membro é exclusivo do
    Super Admin (decisões 1 e 5 do Felipe, 21/10/2026).
  */
  const { data: membro, error: erroMembro } = await banco
    .from("membros")
    .select("super_admin")
    .eq("user_id", usuario.id)
    .maybeSingle();

  if (erroMembro) {
    console.error("[convidar-membro] falha ao ler membros", erroMembro);
    return responder({ erro: "falha" }, 500);
  }
  if (!membro) return responder({ erro: "nao_e_membro" }, 403);
  if (!membro.super_admin) return responder({ erro: "nao_e_super_admin" }, 403);

  /* ------------------------------------------------------- O que foi pedido */

  let corpo: { email?: unknown; nome?: unknown; perfilId?: unknown };
  try {
    corpo = await requisicao.json();
  } catch {
    return responder({ erro: "corpo_invalido" }, 400);
  }

  // Minúsculas sempre: `convites.email` é a chave que o gatilho casa com
  // `auth.users.email`, e o Supabase guarda o e-mail em minúsculas. Convidar
  // "Ana@..." e o gatilho procurar "ana@..." seria um convite que nunca vira
  // membro, com o sintoma aparecendo só depois: "entrei e não sou membro".
  const email = String(corpo.email ?? "").trim().toLowerCase();
  const nome = String(corpo.nome ?? "").trim();
  const perfilId = String(corpo.perfilId ?? "").trim();

  if (!email || !email.includes("@")) return responder({ erro: "email_invalido" }, 400);
  if (!nome) return responder({ erro: "nome_vazio" }, 400);
  if (!perfilId) return responder({ erro: "perfil_invalido" }, 400);

  /*
    O perfil precisa existir e estar ativo. Gravar um id qualquer deixaria a
    pessoa entrando sem alcançar nada, e o sintoma só apareceria no primeiro
    acesso dela, longe daqui.
  */
  const { data: perfil, error: erroPerfil } = await banco
    .from("perfis")
    .select("id")
    .eq("id", perfilId)
    .eq("ativo", true)
    .maybeSingle();

  if (erroPerfil) {
    console.error("[convidar-membro] falha ao ler perfis", erroPerfil);
    return responder({ erro: "falha" }, 500);
  }
  if (!perfil) return responder({ erro: "perfil_invalido" }, 400);

  /* ------------------------------------------------- Já é membro? Não reenvia */

  const { data: jaMembro, error: erroJa } = await banco
    .from("membros")
    .select("user_id")
    .eq("email", email)
    .maybeSingle();

  if (erroJa) {
    console.error("[convidar-membro] falha ao conferir membro existente", erroJa);
    return responder({ erro: "falha" }, 500);
  }
  if (jaMembro) return responder({ erro: "ja_e_membro" }, 409);

  /* --------------------------------------------------------- Grava o convite */

  /*
    O CONVITE VAI PARA A TABELA ANTES DO E-MAIL, de propósito.

    O gatilho lê `convites` no instante em que o usuário é criado, e
    `inviteUserByEmail` cria o usuário na hora da chamada. Gravar depois seria
    uma corrida que o convite perde: o usuário existiria sem linha em
    `membros`, e a pessoa entraria para ver "sem acesso".

    `upsert` porque reenviar é o mesmo pedido de novo, e porque o papel ou o
    nome podem ter sido corrigidos entre uma tentativa e outra.
  */
  const { error: erroConvite } = await banco
    .from("convites")
    .upsert({ email, nome, perfil_id: perfilId }, { onConflict: "email" });

  if (erroConvite) {
    console.error("[convidar-membro] falha ao gravar convite", erroConvite);
    return responder({ erro: "falha" }, 500);
  }

  /* ----------------------------------------------------------- Manda o e-mail */

  const { error: erroConvidar } = await banco.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${APP_URL}/auth/confirm`,
  });

  if (erroConvidar) {
    const mensagem = (erroConvidar.message ?? "").toLowerCase();

    /*
      O usuário já existe no Auth, mas não tem linha em `membros` — senão a
      checagem lá em cima teria parado antes.

      São dois casos, e esta função não sabe distinguir: ou é um convite
      anterior ainda não aceito (e o Supabase recusa criar de novo), ou é
      alguém criado à mão no painel. O convite ficou gravado na tabela, então
      o gatilho ainda vai funcionar quando a pessoa entrar; o que falta é o
      e-mail. Dizer isso é melhor do que responder "enviado" sem ter enviado.
    */
    if (mensagem.includes("already") || mensagem.includes("exists")) {
      return responder({ erro: "conta_ja_existe", email }, 409);
    }

    console.error("[convidar-membro] falha ao convidar", erroConvidar);
    return responder({ erro: "falha_no_envio" }, 502);
  }

  return responder({ ok: true, email, nome, perfilId });
});
