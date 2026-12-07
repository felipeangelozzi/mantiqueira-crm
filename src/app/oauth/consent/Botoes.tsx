"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui";
import { negar, permitir, type EstadoConsentimento } from "./acoes";

const VAZIO: EstadoConsentimento = {};

function Enviar({
  rotulo,
  pendente,
  variante,
}: {
  rotulo: string;
  pendente: string;
  variante: "primario" | "secundario";
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variante={variante} disabled={pending} className="w-full">
      {pending ? pendente : rotulo}
    </Button>
  );
}

/**
 * Permitir e Negar. São dois formulários, e não um com dois botões, porque
 * cada um chama uma ação diferente.
 *
 * O único campo que vai daqui é o número do pedido. Quem é o aplicativo a
 * ação pergunta ao Supabase: campo escondido com `client_id` seria o
 * navegador dizendo ao servidor o que autorizar.
 */
export function Botoes({ autorizacao }: { autorizacao: string }) {
  const [estadoPermitir, acaoPermitir] = useActionState(permitir, VAZIO);
  const [estadoNegar, acaoNegar] = useActionState(negar, VAZIO);
  const erro = estadoPermitir.erro ?? estadoNegar.erro;

  return (
    <div className="flex flex-col gap-3">
      {erro ? (
        <p role="alert" className="text-[13px] text-erro">
          {erro}
        </p>
      ) : null}

      <form action={acaoPermitir}>
        <input type="hidden" name="autorizacao" value={autorizacao} />
        <Enviar rotulo="Permitir" pendente="Permitindo" variante="primario" />
      </form>

      <form action={acaoNegar}>
        <input type="hidden" name="autorizacao" value={autorizacao} />
        <Enviar rotulo="Negar" pendente="Negando" variante="secundario" />
      </form>
    </div>
  );
}
