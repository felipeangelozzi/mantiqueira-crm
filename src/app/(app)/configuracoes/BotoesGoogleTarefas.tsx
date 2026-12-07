"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui";
import {
  conectarMeuGmail,
  desconectarGoogleTarefas,
  type EstadoGmail,
} from "./acoesMeuGmail";

const VAZIO: EstadoGmail = {};

function Enviar({
  rotulo,
  enquanto,
  variante = "primario",
}: {
  rotulo: string;
  enquanto: string;
  variante?: "primario" | "secundario" | "fantasma" | "perigo";
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variante={variante} disabled={pending}>
      {pending ? enquanto : rotulo}
    </Button>
  );
}

function Retorno({ estado }: { estado: EstadoGmail }) {
  if (estado.erro) {
    return (
      <span role="alert" className="text-xs text-erro">
        {estado.erro}
      </span>
    );
  }
  if (estado.aviso) return <span className="text-xs text-texto-2">{estado.aviso}</span>;
  return null;
}

/**
 * Conectar o Google Tarefas (ADM-76). Mesmo caminho do Gmail, com a
 * permissão do Google Tarefas a mais: a Edge Function `conectar-gmail`
 * recebe `tarefas: true` e, na volta, liga a sincronização.
 */
export function BotaoConectarTarefas({
  reconectar,
  voltarPara,
}: {
  reconectar?: boolean;
  voltarPara: string;
}) {
  const [estado, acao] = useActionState(conectarMeuGmail, VAZIO);

  return (
    <form action={acao} className="flex flex-col items-start gap-1">
      <input type="hidden" name="voltarPara" value={voltarPara} />
      <input type="hidden" name="tarefas" value="1" />
      <Enviar
        rotulo={reconectar ? "Reconectar" : "Conectar Google Tarefas"}
        enquanto="Abrindo o Google"
      />
      <Retorno estado={estado} />
    </form>
  );
}

/** Desconectar em dois passos, porque a pessoa precisa saber o que acontece. */
export function BotaoDesconectarTarefas() {
  const [estado, acao] = useActionState(desconectarGoogleTarefas, VAZIO);
  const [confirmando, setConfirmando] = useState(false);

  if (!confirmando) {
    return (
      <div className="flex flex-col items-start gap-1">
        <Button variante="secundario" onClick={() => setConfirmando(true)}>
          Desconectar
        </Button>
        <Retorno estado={estado} />
      </div>
    );
  }

  return (
    <form action={acao} className="flex flex-col items-start gap-1.5">
      <span className="max-w-[460px] text-xs text-texto-2">
        Desconectar o Google Tarefas? A lista Mantiqueira continua no seu Google, mas para
        de atualizar. O envio de e-mails não muda.
      </span>
      <div className="flex gap-2">
        <Button variante="fantasma" onClick={() => setConfirmando(false)}>
          Cancelar
        </Button>
        <Enviar rotulo="Desconectar" enquanto="Desconectando" variante="perigo" />
      </div>
      <Retorno estado={estado} />
    </form>
  );
}
