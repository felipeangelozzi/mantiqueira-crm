import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { AlternarTema, Card } from "@/components/ui";
import { Logo } from "@/components/layout/Logo";
import { COOKIE_TEMA, TEMA_PADRAO, ehTema } from "@/lib/tema";

/**
 * Moldura das telas de entrada: logo, alternador de tema e um cartão central.
 * Vale para /entrar, /entrar/codigo, /seguranca/autenticador e /dispositivo.
 */
export async function MolduraAuth({
  titulo,
  subtitulo,
  largura = "estreita",
  children,
}: {
  titulo: string;
  subtitulo?: ReactNode;
  largura?: "estreita" | "larga";
  children: ReactNode;
}) {
  const cookieTema = (await cookies()).get(COOKIE_TEMA)?.value;
  const tema = ehTema(cookieTema) ? cookieTema : TEMA_PADRAO;

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div
        className={`flex w-full flex-col gap-6 ${
          largura === "larga" ? "max-w-[460px]" : "max-w-[380px]"
        }`}
      >
        <div className="flex items-center justify-between">
          <Logo largura={176} />
          <AlternarTema temaInicial={tema} />
        </div>
        <Card titulo={titulo} subtitulo={subtitulo}>
          {children}
        </Card>
      </div>
    </main>
  );
}
