import { redirect } from "next/navigation";
import { Card, EmptyState } from "@/components/ui";
import { Logo } from "@/components/layout/Logo";
import { BotaoSair } from "@/components/layout/BotaoSair";
import { acessoAtual } from "@/lib/acesso";

export const metadata = { title: "Sem acesso · CRM Mantiqueira" };

export default async function PaginaSemAcesso() {
  const acesso = await acessoAtual();

  if (acesso.situacao === "ok") redirect("/hoje");
  if (acesso.situacao === "deslogado") redirect("/entrar");

  const email = acesso.situacao === "sem_membro" ? acesso.email : null;
  const comErro = acesso.situacao === "erro";

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="flex w-full max-w-[420px] flex-col gap-6">
        <Logo largura={176} />
        <Card>
          <EmptyState
            icone={comErro ? "alerta" : "bloqueio"}
            titulo={
              comErro
                ? "Não foi possível carregar os dados. Tente de novo em instantes."
                : "Sua conta ainda não tem acesso ao CRM Mantiqueira. Fale com o administrador."
            }
            texto={email ?? undefined}
            acao={<BotaoSair />}
          />
        </Card>
      </div>
    </main>
  );
}
