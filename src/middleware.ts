import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { atualizarSessao } from "@/lib/supabase/middleware";
import { CABECALHO_CAMINHO, CABECALHO_USUARIO } from "@/lib/sessao";
import {
  COOKIE_RETORNO,
  caminhoCompleto,
  destinoSeguro,
  opcoesDoCookieDeRetorno,
} from "@/lib/retorno";

/**
 * Rotas que passam sem as checagens seguintes. Cada uma confere sozinha o
 * pré-requisito dela: /entrar/codigo exige sessão, /dispositivo exige MFA
 * e membro, e assim por diante.
 */
const LIBERADAS = [
  "/entrar",
  "/entrar/codigo",
  "/seguranca/autenticador",
  "/dispositivo",
  "/sem-acesso",
  "/auth",
  /**
   * Senha nova, por convite ou por "esqueci a senha" (ADM-59). Não pode
   * passar pela cadeia: quem vem do convite ainda não tem autenticador nem
   * aparelho aprovado, e seria mandado para /seguranca/autenticador antes de
   * ter senha. A própria tela confere o que importa aqui, que é a sessão.
   */
  "/definir-senha",
  "/marca",
  // Descadastro é público: quem abre é um prospect, nunca um membro. A página e
  // o POST de um clique do Gmail (RFC 8058) não podem exigir login.
  "/descadastro",
  "/api/descadastro",
  // O MCP se autentica pelo token Bearer do OAuth, não por cookie (ADM-52).
  // Passar pelas checagens daqui devolveria o HTML de /entrar para o Claude,
  // em vez do 401 com WWW-Authenticate que faz ele começar o login sozinho.
  "/mcp",
  // Descoberta do OAuth (RFC 9728). O Claude busca este arquivo antes de ter
  // qualquer token, e protegê-lo esconderia o endereço do servidor de login.
  "/.well-known",
];

/**
 * A tela que autoriza o Claude. Não entra em LIBERADAS: exige sessão, MFA,
 * membro e aparelho aprovado como qualquer outra. Ver o cookie de retorno.
 */
const CAMINHO_CONSENTIMENTO = "/oauth/consent";

/** Onde a cadeia do login termina, e onde o cookie de retorno é gasto. */
const FIM_DO_LOGIN = "/hoje";

/**
 * A vitrine de componentes não tem dado nenhum e precisa abrir antes de existir
 * o primeiro usuário. Em produção ela continua atrás do login.
 */
const LIBERADAS_EM_DESENVOLVIMENTO =
  process.env.NODE_ENV === "development" ? ["/dev"] : [];

function ehLiberada(caminho: string) {
  return [...LIBERADAS, ...LIBERADAS_EM_DESENVOLVIMENTO].some(
    (p) => caminho === p || caminho.startsWith(`${p}/`),
  );
}

export async function middleware(requisicao: NextRequest) {
  // Sem projeto Supabase configurado o app roda só com a base visual.
  if (!supabaseConfigurado()) return NextResponse.next();

  const { resposta, usuario, supabase, tokenDispositivo } =
    await atualizarSessao(requisicao);

  const caminho = requisicao.nextUrl.pathname;

  /**
   * Resposta que segue para a página. O cabeçalho de identidade é sempre
   * apagado antes de ser escrito, então um valor vindo de fora nunca passa.
   * Ver src/lib/sessao.ts.
   */
  function seguir(userId: string | null) {
    const cabecalhos = new Headers(requisicao.headers);
    cabecalhos.delete(CABECALHO_USUARIO);
    cabecalhos.delete(CABECALHO_CAMINHO);
    if (userId) cabecalhos.set(CABECALHO_USUARIO, userId);
    // O layout do app usa isto para saber a área da rota (ADM-64). Apagado
    // antes de escrito, como o de usuário: nada que venha de fora passa.
    cabecalhos.set(CABECALHO_CAMINHO, caminho);

    const adiante = NextResponse.next({ request: { headers: cabecalhos } });
    for (const cookie of resposta.cookies.getAll()) adiante.cookies.set(cookie);
    return adiante;
  }

  /** A origem da visita, com a query: `/oauth/consent` sem o id não serve. */
  const origem = caminhoCompleto(caminho, requisicao.nextUrl.search);

  function levarPara(destino: string, guardarOrigem = false) {
    const url = requisicao.nextUrl.clone();
    url.pathname = destino;
    url.search =
      guardarOrigem && caminho !== "/" ? `?de=${encodeURIComponent(origem)}` : "";

    const redirecionamento = NextResponse.redirect(url);
    // Leva junto os cookies de sessão que o atualizarSessao acabou de renovar.
    for (const cookie of resposta.cookies.getAll()) {
      redirecionamento.cookies.set(cookie);
    }

    /**
     * O `?de=` morre no meio do caminho: /entrar manda para /entrar/codigo,
     * /seguranca/autenticador e /dispositivo, e os três terminam em /hoje.
     * Em vez de ensinar as quatro telas a carregar o endereço de volta, o
     * pedido do MCP fica num cookie curto, lido logo abaixo, quando a pessoa
     * enfim chega ao fim da cadeia. Só /oauth/consent escreve este cookie.
     */
    if (caminho === CAMINHO_CONSENTIMENTO) {
      redirecionamento.cookies.set(
        COOKIE_RETORNO,
        origem,
        opcoesDoCookieDeRetorno(),
      );
    }

    return redirecionamento;
  }

  // Rota pública: segue sem identidade, e sem o cabeçalho que veio de fora.
  if (ehLiberada(caminho)) return seguir(null);

  // 1 · Sessão
  if (!usuario) return levarPara("/entrar", true);

  // 2 · MFA. Sem aal2 o banco não entrega nada, então vale parar aqui.
  const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (nivel?.currentLevel !== "aal2") {
    // nextLevel aal2 significa que já existe um fator confirmado: falta digitar.
    return levarPara(
      nivel?.nextLevel === "aal2" ? "/entrar/codigo" : "/seguranca/autenticador",
    );
  }

  // 3 · Membro. Ler a própria linha continua liberado sem aparelho aprovado.
  const { data: membro } = await supabase
    .from("membros")
    .select("user_id")
    .eq("user_id", usuario.id)
    .maybeSingle();

  if (!membro) return levarPara("/sem-acesso");

  // 4 · Aparelho aprovado
  if (!tokenDispositivo) return levarPara("/dispositivo");

  const { data: aparelhoLiberado } = await supabase.rpc("tocar_dispositivo", {
    p_token: tokenDispositivo,
  });

  if (!aparelhoLiberado) return levarPara("/dispositivo");

  /**
   * Fim da cadeia do login. Se havia um pedido de autorização do MCP guardado,
   * a pessoa volta para ele agora, e o cookie é gasto. `destinoSeguro` só
   * aceita caminho interno, então isto nunca vira redirecionamento para fora.
   */
  const guardado = requisicao.cookies.get(COOKIE_RETORNO)?.value;
  if (caminho === FIM_DO_LOGIN && guardado) {
    const url = requisicao.nextUrl.clone();
    const volta = new URL(destinoSeguro(guardado), requisicao.nextUrl.origin);
    url.pathname = volta.pathname;
    url.search = volta.search;

    const redirecionamento = NextResponse.redirect(url);
    for (const cookie of resposta.cookies.getAll()) {
      redirecionamento.cookies.set(cookie);
    }
    redirecionamento.cookies.set(COOKIE_RETORNO, "", {
      ...opcoesDoCookieDeRetorno(),
      maxAge: 0,
    });
    return redirecionamento;
  }

  // Tudo conferido: a página não precisa perguntar de novo ao servidor de auth.
  return seguir(usuario.id);
}

export const config = {
  matcher: [
    // Tudo, menos arquivos estáticos, imagens e os dois arquivos que o
    // navegador busca sem cookie para instalar o app: o manifesto e o
    // service worker. Protegidos, o Chrome recebia o HTML de /entrar no
    // lugar deles e recusava a instalação.
    //
    // molpay-demo/assets/ e molpay-demo/produtos/ saem pelo mesmo motivo de
    // marca/: são arquivo, não página. São o código genérico do portal molPay
    // e as fotos da demonstração de fábrica, sem dado de cliente nenhum. A
    // primeira abertura do portal faz cerca de 184 pedidos, e cada um dentro
    // da cadeia custaria quatro idas ao Supabase. As PÁGINAS do portal
    // (/molpay-demo, /molpay-demo/pos, /molpay-demo/admin e qualquer outra
    // rota de SPA lá dentro) seguem na proteção, como qualquer tela do Admin.
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|marca/|molpay-demo/assets/|molpay-demo/produtos/|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico)$).*)",
  ],
};
