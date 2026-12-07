import { redirect } from "next/navigation";
import { MolduraAuth } from "@/components/auth/MolduraAuth";
import { BotaoSair } from "@/components/layout/BotaoSair";
import { clienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { fatorConfirmado, passoDoLogin } from "@/lib/mfa";
import { FormularioCodigo } from "./FormularioCodigo";

export const metadata = { title: "Código de acesso · CRM Mantiqueira" };

export default async function PaginaCodigo() {
  if (!supabaseConfigurado()) redirect("/entrar");

  const supabase = await clienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Esta rota passa pelo middleware sem checagem, então confere aqui.
  if (!user) redirect("/entrar");

  const passo = await passoDoLogin(supabase);
  if (passo === "pronto") redirect("/hoje");

  const fator = await fatorConfirmado(supabase);
  if (!fator) redirect("/seguranca/autenticador");

  return (
    <MolduraAuth
      titulo="Confirme que é você"
      subtitulo="Abra o app autenticador e digite o código de seis dígitos."
    >
      <div className="flex flex-col gap-4">
        <FormularioCodigo />
        <div className="flex flex-col gap-2 border-t border-linha pt-4">
          <p className="text-xs text-texto-suave">
            Perdeu o acesso ao autenticador? Fale com o administrador.
          </p>
          <BotaoSair rotulo="Sair" />
        </div>
      </div>
    </MolduraAuth>
  );
}
