"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { clonarSequencia, mudarStatusDaSequencia } from "../acoes";

export interface AcoesDaSequenciaProps {
  id: string;
  status: string;
  nome: string;
}

/**
 * Ações do cabeçalho da sequência: Clonar, Pausar ou Retomar, e Editar.
 *
 * Em rascunho, o lugar de ativar é o editor: é lá que ficam a validação de
 * lista, conta e etapas, e o modal com a quantidade de contatos.
 */
export function AcoesDaSequencia({ id, status, nome }: AcoesDaSequenciaProps) {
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
    <>
      {erro ? (
        <span role="alert" className="text-[12px] text-erro">
          {erro}
        </span>
      ) : null}

      <Button variante="fantasma" disabled={pendente} onClick={clonar}>
        Clonar
      </Button>

      {status === "rascunho" ? (
        <Button href={`/sequencias/${id}/editar`} variante="secundario">
          Ativar
        </Button>
      ) : (
        <Button
          variante="secundario"
          disabled={pendente}
          onClick={alternar}
          aria-label={`${status === "pausada" ? "Retomar" : "Pausar"} ${nome}`}
        >
          {status === "pausada" ? "Retomar" : "Pausar"}
        </Button>
      )}

      <Button href={`/sequencias/${id}/editar`} variante="primario">
        Editar
      </Button>
    </>
  );
}
