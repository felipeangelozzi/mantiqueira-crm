"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Banner, Button } from "@/components/ui";
import {
  pausarInscricoes,
  retomarInscricoes,
  tirarDaSequencia,
} from "../acoes";

/** Pausar, retomar e tirar da sequência, uma linha por vez. */
export function AcoesInscricao({
  sequenciaId,
  inscricaoId,
  status,
  nome,
}: {
  sequenciaId: string;
  inscricaoId: string;
  status: string;
  nome: string;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  const encerrada = ["respondeu", "concluida", "cancelada", "descadastrou"].includes(
    status,
  );

  function rodar(acao: () => Promise<{ erro?: string }>) {
    iniciar(async () => {
      const estado = await acao();
      setErro(estado.erro ?? null);
      if (!estado.erro) router.refresh();
    });
  }

  function tirar() {
    if (!window.confirm(`Tirar ${nome} desta sequência? Ele para de receber.`)) return;
    rodar(() => tirarDaSequencia(sequenciaId, inscricaoId));
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {erro ? (
        <span role="alert" className="text-[12px] text-erro">
          {erro}
        </span>
      ) : null}

      {status === "ativa" ? (
        <Button
          variante="fantasma"
          disabled={pendente}
          onClick={() => rodar(() => pausarInscricoes(sequenciaId, [inscricaoId]))}
        >
          Pausar
        </Button>
      ) : null}

      {status === "pausada" ? (
        <Button
          variante="fantasma"
          disabled={pendente}
          onClick={() => rodar(() => retomarInscricoes(sequenciaId, [inscricaoId]))}
        >
          Retomar
        </Button>
      ) : null}

      {encerrada ? null : (
        <Button variante="fantasma" disabled={pendente} onClick={tirar}>
          Tirar da sequência
        </Button>
      )}
    </div>
  );
}

/** Ação em lote do topo da tabela. */
export function PausarSelecionados({
  sequenciaId,
  ids,
  aoLimpar,
}: {
  sequenciaId: string;
  ids: string[];
  aoLimpar: () => void;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [recado, setRecado] = useState<string | null>(null);
  const [erro, setErro] = useState(false);

  function pausar() {
    iniciar(async () => {
      const estado = await pausarInscricoes(sequenciaId, ids);
      if (estado.erro) {
        setErro(true);
        setRecado(estado.erro);
        return;
      }
      setErro(false);
      const n = estado.afetadas ?? 0;
      setRecado(
        n === ids.length
          ? `${n} inscriç${n === 1 ? "ão pausada" : "ões pausadas"}. Ficam paradas até você retomar. O tempo de espera recomeça ao retomar.`
          : `${n} de ${ids.length} pausadas. As outras já tinham saído da sequência.`,
      );
      aoLimpar();
      router.refresh();
    });
  }

  if (!ids.length && !recado) return null;

  return (
    <div className="flex flex-col gap-2 border-b border-linha px-5 py-3">
      {ids.length ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[12.5px] text-texto-2 tabular-nums">
            {ids.length} selecionada{ids.length === 1 ? "" : "s"}
          </span>
          <Button variante="secundario" disabled={pendente} onClick={pausar}>
            {pendente ? "Pausando…" : "Pausar selecionados"}
          </Button>
          <Button variante="fantasma" onClick={aoLimpar}>
            Limpar seleção
          </Button>
        </div>
      ) : null}

      {recado ? (
        <Banner
          tom={erro ? "erro" : "acento"}
          titulo={erro ? "Não foi possível pausar." : "Pronto"}
          texto={recado}
        />
      ) : null}
    </div>
  );
}
