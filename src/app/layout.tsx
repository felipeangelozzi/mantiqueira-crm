import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import { cookies } from "next/headers";
import { COOKIE_TEMA, TEMA_PADRAO, ehTema } from "@/lib/tema";
import { RegistrarServiceWorker } from "@/components/RegistrarServiceWorker";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["300", "400", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sistema Órbita",
  description: "CRM interno da Órbita Solutions.",
  // Os ícones vêm dos arquivos de src/app (favicon.ico, icon.png e
  // apple-icon.png), que o Next descobre sozinho. Declarar `icons` aqui
  // sobrescreveria os três (ADM-42).
  //
  // O iPhone não lê o manifesto: quem abre o app em tela cheia, com a barra
  // de status no tom da marca, é este bloco. O ícone da tela de início
  // continua vindo do apple-icon.png.
  appleWebApp: {
    capable: true,
    title: "Órbita",
    statusBarStyle: "black-translucent",
  },
};

// Única cor literal fora de src/styles: a barra do navegador no celular não
// aceita variável CSS. É o Espaço Profundo do tokens.css.
//
// `viewportFit: "cover"` é o que liga as variáveis `env(safe-area-inset-*)`.
// Sem ele o iPhone reserva a faixa de gestos por conta própria e a barra
// inferior ganha uma tarja do tom errado; com ele a página desenha até a borda
// e as classes `pb-seguro`/`pt-seguro` devolvem o espaço onde faz falta.
export const viewport: Viewport = {
  themeColor: "#070A13",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const cookieTema = (await cookies()).get(COOKIE_TEMA)?.value;
  const tema = ehTema(cookieTema) ? cookieTema : TEMA_PADRAO;

  return (
    <html lang="pt-BR" data-theme={tema} className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-fundo font-sans text-texto">
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
