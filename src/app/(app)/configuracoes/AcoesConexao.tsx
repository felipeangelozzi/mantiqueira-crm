"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui";
import { revogarConexao, type EstadoConexao } from "./acoesConexoes";

const VAZIO: EstadoConexao = {};

function Enviar() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variante="perigo" disabled={pending}>
      {pending ? "Revogando" : "Revogar"}
    </Button>
  );
}

/** Revogar em dois passos, como o "Remover acesso" de um aparelho. */
export function BotaoRevogar({ id, clientId }: { id: string; clientId: string }) {
  const [estado, acao] = useActionState(revogarConexao, VAZIO);
  const [confirmando, setConfirmando] = useState(false);

  if (!confirmando) {
    return (
      <div className="flex flex-col items-end gap-1">
        <Button variante="perigo" onClick={() => setConfirmando(true)}>
          Revogar acesso
        </Button>
        {estado.erro ? <span className="text-xs text-erro">{estado.erro}</span> : null}
      </div>
    );
  }

  return (
    <form action={acao} className="flex flex-col items-end gap-1.5">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="client_id" value={clientId} />
      <span className="text-right text-xs text-texto-2">
        O Claude perde o acesso agora e precisará de uma nova autorização.
        Confirma?
      </span>
      <div className="flex gap-2">
        <Button variante="fantasma" onClick={() => setConfirmando(false)}>
          Cancelar
        </Button>
        <Enviar />
      </div>
    </form>
  );
}

/** Copia o endereço do MCP, com a confirmação no próprio botão. */
export function BotaoCopiar({ endereco }: { endereco: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(endereco);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Navegador sem permissão de área de transferência: o endereço está na
      // tela e dá para selecionar à mão.
      setCopiado(false);
    }
  }

  return (
    <Button variante="secundario" icone={copiado ? "check" : "copiar"} onClick={copiar}>
      {copiado ? "Endereço copiado" : "Copiar endereço"}
    </Button>
  );
}
