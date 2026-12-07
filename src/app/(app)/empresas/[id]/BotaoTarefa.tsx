"use client";

import { useOptimistic, useTransition } from "react";
import { Icone } from "@/components/ui";
import { cn } from "@/lib/cn";
import { marcarTarefa } from "./acoes";

/** Marca ou desmarca uma tarefa, com atualização otimista. */
export function BotaoTarefa({
  empresaId,
  atividadeId,
  concluida,
}: {
  empresaId: string;
  atividadeId: string;
  concluida: boolean;
}) {
  const [otimista, setOtimista] = useOptimistic(concluida);
  const [, iniciar] = useTransition();

  return (
    <button
      type="button"
      aria-pressed={otimista}
      onClick={() =>
        iniciar(async () => {
          setOtimista(!otimista);
          await marcarTarefa(empresaId, atividadeId, !otimista);
        })
      }
      className={cn(
        "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2",
        otimista
          ? "border-sucesso-fundo bg-sucesso-fundo text-sucesso"
          : "border-linha text-texto-suave hover:text-texto",
      )}
    >
      <Icone nome="check" tamanho={12} espessura={2.6} />
      {otimista ? "Concluída" : "Marcar como concluída"}
    </button>
  );
}
