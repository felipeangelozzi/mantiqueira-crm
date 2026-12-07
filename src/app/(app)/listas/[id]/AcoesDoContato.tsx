"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { desfazerManual, excluirContato } from "../acoes";

/**
 * Tira um contato da prévia (vira "tirado à mão") ou devolve quem já tinha
 * sido tirado. Toda ação dá para desfazer, como manda a Bíblia, seção 7.1.
 */
export function BotaoTirar({
  listaId,
  contatoId,
  nome,
  origem,
}: {
  listaId: string;
  contatoId: string;
  nome: string;
  origem: "filtro" | "manual";
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState(false);

  function tirar() {
    iniciar(async () => {
      const estado =
        origem === "manual"
          ? await desfazerManual(listaId, contatoId)
          : await excluirContato(listaId, contatoId);
      setErro(!!estado.erro);
      if (!estado.erro) router.refresh();
    });
  }

  return (
    <Button
      variante={erro ? "perigo" : "fantasma"}
      disabled={pendente}
      onClick={tirar}
      aria-label={`Tirar ${nome} desta lista`}
    >
      {erro ? "Tentar de novo" : pendente ? "Tirando…" : "Tirar"}
    </Button>
  );
}
