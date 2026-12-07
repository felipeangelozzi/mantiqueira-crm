"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui";
import { aprovarAparelho, removerAparelho, type EstadoAparelho } from "./acoes";

const VAZIO: EstadoAparelho = {};

function Enviar({
  rotulo,
  pendente,
  variante = "secundario",
}: {
  rotulo: string;
  pendente: string;
  variante?: "secundario" | "perigo" | "primario";
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variante={variante} disabled={pending}>
      {pending ? pendente : rotulo}
    </Button>
  );
}

export function BotaoAprovar({ id }: { id: string }) {
  const [estado, acao] = useActionState(aprovarAparelho, VAZIO);

  return (
    <form action={acao} className="flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={id} />
      <Enviar rotulo="Aprovar" pendente="Aprovando" variante="primario" />
      {estado.erro ? <span className="text-xs text-erro">{estado.erro}</span> : null}
    </form>
  );
}

export function BotaoRemover({
  id,
  ehEsteAparelho,
}: {
  id: string;
  ehEsteAparelho: boolean;
}) {
  const [estado, acao] = useActionState(removerAparelho, VAZIO);
  const [confirmando, setConfirmando] = useState(false);

  if (!confirmando) {
    return (
      <div className="flex flex-col items-end gap-1">
        <Button variante="perigo" onClick={() => setConfirmando(true)}>
          Remover acesso
        </Button>
        {estado.erro ? <span className="text-xs text-erro">{estado.erro}</span> : null}
      </div>
    );
  }

  return (
    <form action={acao} className="flex flex-col items-end gap-1.5">
      <input type="hidden" name="id" value={id} />
      <span className="text-right text-xs text-texto-2">
        {ehEsteAparelho
          ? "Isto encerra a sua sessão agora. Confirma?"
          : "Este aparelho precisará ser aprovado de novo. Confirma?"}
      </span>
      <div className="flex gap-2">
        <Button variante="fantasma" onClick={() => setConfirmando(false)}>
          Cancelar
        </Button>
        <Enviar rotulo="Remover" pendente="Removendo" variante="perigo" />
      </div>
    </form>
  );
}
