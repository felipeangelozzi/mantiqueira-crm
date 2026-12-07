import { Card } from "@/components/ui";
import { Logo } from "@/components/layout/Logo";
import { Descadastro } from "./Descadastro";

export const metadata = {
  title: "Descadastro · Mantiqueira Estética Tech",
  robots: { index: false, follow: false },
};

/** Formato de uuid, que é o tipo do token no banco. */
const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Página pública, fora do app logado e sem menu. Quem abre é um prospect, não
 * um membro. Ver docs/design/BOT-SEQUENCIAS.md, seção 4.4.
 */
export default async function PaginaDescadastro({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const valido = TOKEN.test(token);

  // O tema claro ou escuro vem do layout raiz, que já lê o cookie.
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="flex w-full max-w-[460px] flex-col gap-6">
        <Logo largura={132} />

        <Card>
          <div className="flex flex-col gap-3">
            {valido ? (
              <Descadastro token={token} />
            ) : (
              <>
                <h1 className="text-[22px] font-semibold">
                  Link inválido ou expirado.
                </h1>
                <p className="text-[14px] text-texto-2">
                  Use o link do e-mail mais recente que você recebeu. Se preferir,
                  responda qualquer e-mail nosso com “sair” que tiramos você da
                  lista.
                </p>
              </>
            )}
          </div>
        </Card>

        <p className="text-center text-[12px] text-texto-suave">
          Mantiqueira Estética Tech · São João da Boa Vista, SP · @mantiqueiraesteticatech
        </p>
      </div>
    </main>
  );
}
