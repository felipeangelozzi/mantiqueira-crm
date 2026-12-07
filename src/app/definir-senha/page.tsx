import { cookies } from "next/headers";
import Link from "next/link";
import { AlternarTema, Banner, Button, Card } from "@/components/ui";
import { Logo } from "@/components/layout/Logo";
import { clienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { COOKIE_TEMA, TEMA_PADRAO, ehTema } from "@/lib/tema";
import { fatorConfirmado } from "@/lib/mfa";
import { FormularioSenha } from "./FormularioSenha";

export const metadata = { title: "Definir senha · CRM Mantiqueira" };

/**
 * A tela de senha nova (ADM-59).
 *
 * Chega aqui quem veio do convite e quem veio do "esqueci a senha": o token
 * já virou sessão em `/auth/confirm`, e o que falta é escolher a senha.
 *
 * NÃO ESTÁ ATRÁS DA CADEIA do middleware, e não poderia estar: quem veio do
 * convite ainda não tem autenticador nem aparelho aprovado, e a cadeia o
 * mandaria para `/seguranca/autenticador` antes de ele ter senha. O
 * pré-requisito é conferido aqui mesmo: sem sessão, não há o que definir.
 */
export default async function PaginaDefinirSenha({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const { erro } = await searchParams;
  const cookieTema = (await cookies()).get(COOKIE_TEMA)?.value;
  const tema = ehTema(cookieTema) ? cookieTema : TEMA_PADRAO;

  const moldura = (conteudo: React.ReactNode) => (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="flex w-full max-w-[380px] flex-col gap-6">
        <div className="flex items-center justify-between">
          <Logo largura={132} />
          <AlternarTema temaInicial={tema} />
        </div>
        {conteudo}
      </div>
    </main>
  );

  const linkMorto = moldura(
    <Card
      titulo="Este link não vale mais"
      subtitulo="Links de senha valem por pouco tempo e só podem ser usados uma vez."
    >
      <div className="flex flex-col gap-4">
        <p className="m-0 text-[13px] text-texto-2">
          Peça um link novo na tela de entrada, em &ldquo;Esqueci a senha&rdquo;.
        </p>
        {/* Um caminho só, e para onde já existe o pedido de link novo. Um
            botão "pedir outro" aqui precisaria do e-mail de novo, e viraria
            uma segunda tela de recuperação. */}
        <Link href="/entrar" className="no-underline">
          <Button variante="primario" className="w-full">
            Ir para a tela de entrada
          </Button>
        </Link>
      </div>
    </Card>,
  );

  if (!supabaseConfigurado()) return linkMorto;
  if (erro) return linkMorto;

  const supabase = await clienteServidor();
  const { data, error } = await supabase.auth.getUser();

  // Sem sessão não há o que definir: quem chegou aqui de digitação, ou com o
  // link já gasto, vê a mesma explicação.
  if (error || !data.user) return linkMorto;

  /*
    QUEM JÁ TEM AUTENTICADOR precisa estar em aal2 para trocar a senha.

    A documentação do Supabase não afirma que `updateUser` exija aal2 — ela só
    diz isso do `unenroll`. Em vez de apostar numa das duas respostas, a tela
    pede o código de quem TEM fator confirmado e ainda não o digitou nesta
    sessão. Funciona nos dois casos, e fecha um buraco que seria nosso de
    qualquer forma: sem isso, quem tivesse acesso ao e-mail trocaria a senha
    sem passar pelo segundo fator.

    Quem vem do convite não tem fator nenhum e não vê este passo.
  */
  const fator = await fatorConfirmado(supabase);
  const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const precisaDoCodigo = Boolean(fator) && nivel?.currentLevel !== "aal2";

  return moldura(
    <>
      <Banner
        tom="acento"
        titulo="Falta pouco para você entrar."
        texto="Depois de salvar a senha, o sistema pede o aplicativo autenticador e a aprovação deste aparelho."
      />

      <Card
        titulo="Definir sua senha"
        subtitulo="Escolha a senha que você vai usar para entrar no CRM Mantiqueira."
      >
        <FormularioSenha
          precisaDoCodigo={precisaDoCodigo}
          fatorId={fator?.id ?? null}
        />
      </Card>
    </>,
  );
}
