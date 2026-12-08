"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui";
import { verificarRaspagem } from "./acoes";

/** Pergunta ao Outscraper a cada 20 segundos até o resultado chegar. */
export function AcompanharRaspagem({ id, consultas }: { id: string; consultas: string[] }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [tentativas, setTentativas] = useState(0);

  useEffect(() => {
    let vivo = true;
    const verificar = async () => {
      const r = await verificarRaspagem(id);
      if (!vivo) return;
      if (r.erro) setErro(r.erro);
      else if (r.situacao && r.situacao !== "pendente") router.refresh();
      setTentativas((t) => t + 1);
    };
    verificar();
    const relogio = setInterval(verificar, 20000);
    return () => {
      vivo = false;
      clearInterval(relogio);
    };
  }, [id, router]);

  return (
    <Card titulo="Rodando no Outscraper" subtitulo="Costuma levar de 1 a 5 minutos. Pode sair da tela: o resultado fica guardado.">
      <ul className="flex flex-col gap-1 text-sm text-texto-suave">
        {consultas.slice(0, 12).map((c) => (
          <li key={c}>{c}</li>
        ))}
        {consultas.length > 12 ? <li>e mais {consultas.length - 12}</li> : null}
      </ul>
      <p className="mt-3 text-xs text-texto-suave">
        {erro ? <span className="text-erro">{erro}</span> : `Verificado ${tentativas} vez${tentativas === 1 ? "" : "es"}.`}
      </p>
    </Card>
  );
}
