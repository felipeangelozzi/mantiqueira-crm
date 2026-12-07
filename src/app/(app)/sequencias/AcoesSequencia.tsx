"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { clonarSequencia, mudarStatusDaSequencia } from "./acoes";

/**
 * Ações de uma linha da consulta: abrir, clonar e pausar ou retomar.
 * Clonar abre a cópia, como manda o handoff (4.3.4).
 */
export function AcoesSequencia({
  id,
  status,
  nome,
}: {
  id: string;
  status: string;
  nome: string;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function clonar() {
    iniciar(async () => {
      const estado = await clonarSequencia(id);
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      // A cópia nasce em rascunho e sem lista: o lugar dela é o editor.
      if (estado.id) router.push(`/sequencias/${estado.id}/editar`);
    });
  }

  function alternar() {
    iniciar(async () => {
      const estado = await mudarStatusDaSequencia(
        id,
        status === "pausada" ? "ativa" : "pausada",
      );
      setErro(estado.erro ?? null);
      if (!estado.erro) router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {erro ? (
        <span role="alert" className="text-[12px] text-erro">
          {erro}
        </span>
      ) : null}

      <Button href={`/sequencias/${id}`} variante="secundario">
        Abrir
      </Button>
      <Button variante="fantasma" disabled={pendente} onClick={clonar}>
        Clonar
      </Button>
      {status === "rascunho" ? null : (
        <Button
          variante="fantasma"
          disabled={pendente}
          onClick={alternar}
          aria-label={`${status === "pausada" ? "Retomar" : "Pausar"} ${nome}`}
        >
          {status === "pausada" ? "Retomar" : "Pausar"}
        </Button>
      )}
    </div>
  );
}
