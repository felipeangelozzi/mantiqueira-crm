"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { inativarLista, reativarLista } from "./acoes";

export interface AcoesDaListaProps {
  listaId: string;
  nome: string;
  ativa: boolean;
  /** Sequências ativas que usam a lista. Com alguma, não dá para inativar. */
  sequenciasAtivas: { id: string; nome: string }[];
}

/**
 * Inativar e reativar a lista, no cabeçalho do detalhe.
 *
 * A ação fica aqui, e não na linha da consulta, porque a linha inteira é um
 * link: botão dentro de link é armadilha de clique, e tirar uma lista de
 * circulação não é coisa para acontecer por engano de um pixel.
 *
 * A confirmação é a prevenção de erro da heurística 5: ela diz o que vai
 * acontecer e o que continua valendo. Inativar não apaga nada e é reversível
 * pelo botão ao lado, e o texto precisa dizer isso, senão a pessoa hesita no
 * lugar errado.
 */
export function AcoesDaLista({
  listaId,
  nome,
  ativa,
  sequenciasAtivas,
}: AcoesDaListaProps) {
  const router = useRouter();
  const [perguntando, setPerguntando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  const travada = sequenciasAtivas.length > 0;

  function confirmar() {
    iniciar(async () => {
      const estado = ativa
        ? await inativarLista(listaId)
        : await reativarLista(listaId);

      if (estado.erro) {
        setErro(estado.erro);
        return;
      }

      setPerguntando(false);
      setErro(null);
      router.refresh();
    });
  }

  if (!ativa) {
    return (
      <Button variante="secundario" onClick={confirmar} disabled={pendente}>
        {pendente ? "Reativando…" : "Reativar"}
      </Button>
    );
  }

  return (
    <>
      <Button
        variante="perigo"
        onClick={() => setPerguntando(true)}
        disabled={travada}
        title={
          travada
            ? `Em uso por ${sequenciasAtivas.map((s) => s.nome).join(", ")}.`
            : undefined
        }
      >
        Inativar
      </Button>

      {travada ? (
        <span className="text-[12.5px] text-texto-suave">
          Em uso por {sequenciasAtivas.map((s) => s.nome).join(", ")}. Tire a lista
          da sequência para inativar.
        </span>
      ) : null}

      {perguntando ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Inativar a lista ${nome}`}
          className="fixed inset-0 z-modal flex items-end justify-center overflow-y-auto bg-espaco-profundo/70 p-0 md:items-center md:p-6"
        >
          <div className="flex max-h-full w-full max-w-[460px] flex-col overflow-y-auto rounded-t-painel border border-linha bg-superficie md:rounded-painel">
            <header className="border-b border-linha px-5 py-4">
              <h2 className="m-0 text-[17px] font-semibold">Inativar esta lista?</h2>
              <p className="mt-1 text-[12.5px] text-texto-suave">
                &ldquo;{nome}&rdquo; sai da consulta e deixa de aparecer para novas
                sequências. Nada é apagado: os contatos, os ajustes à mão e o
                histórico continuam, e dá para reativar quando quiser.
              </p>
            </header>

            {erro ? (
              <p className="border-b border-linha px-5 py-3 text-[12.5px] text-erro">
                {erro}
              </p>
            ) : null}

            <footer className="flex justify-end gap-2 px-5 py-4">
              <Button
                variante="secundario"
                onClick={() => {
                  setPerguntando(false);
                  setErro(null);
                }}
                disabled={pendente}
              >
                Cancelar
              </Button>
              <Button variante="perigo" onClick={confirmar} disabled={pendente}>
                {pendente ? "Inativando…" : "Inativar lista"}
              </Button>
            </footer>
          </div>
        </div>
      ) : null}
    </>
  );
}
