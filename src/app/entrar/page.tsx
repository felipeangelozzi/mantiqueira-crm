import { cookies } from "next/headers";
import { AlternarTema, Banner, Card } from "@/components/ui";
import { Logo } from "@/components/layout/Logo";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { COOKIE_TEMA, TEMA_PADRAO, ehTema } from "@/lib/tema";
import { FormularioEntrada } from "./FormularioEntrada";

export const metadata = { title: "Entrar · CRM Mantiqueira" };

export default async function PaginaEntrar({
  searchParams,
}: {
  searchParams: Promise<{ de?: string }>;
}) {
  const { de } = await searchParams;
  const cookieTema = (await cookies()).get(COOKIE_TEMA)?.value;
  const tema = ehTema(cookieTema) ? cookieTema : TEMA_PADRAO;

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="flex w-full max-w-[380px] flex-col gap-6">
        <div className="flex items-center justify-between">
          <Logo largura={176} />
          <AlternarTema temaInicial={tema} />
        </div>

        {supabaseConfigurado() ? null : (
          <Banner
            tom="atencao"
            titulo="Projeto Supabase ainda não configurado."
            texto="Preencha NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no .env.local."
          />
        )}

        <Card titulo="Entrar no CRM Mantiqueira" subtitulo="Acesso restrito à equipe.">
          <FormularioEntrada de={de} />
        </Card>
      </div>
    </main>
  );
}
