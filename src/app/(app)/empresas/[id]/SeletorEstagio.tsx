"use client";

import { useOptimistic, useState, useTransition } from "react";
import { StatusBadge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ESTAGIO_EMPRESA, type EstagioEmpresa } from "@/lib/rotulos";
import { mudarEstagio } from "./acoes";

const ESTAGIOS = Object.keys(ESTAGIO_EMPRESA) as EstagioEmpresa[];

/**
 * Troca o estágio com atualização otimista: o selo muda na hora e volta ao
 * valor anterior se o banco recusar.
 */
export function SeletorEstagio({
  empresaId,
  estagio,
}: {
  empresaId: string;
  estagio: string;
}) {
  const atual = (ESTAGIOS.includes(estagio as EstagioEmpresa) ? estagio : "lead") as EstagioEmpresa;

  const [otimista, setOtimista] = useOptimistic(atual);
  const [erro, setErro] = useState<string | null>(null);
  const [, iniciar] = useTransition();

  function escolher(novo: EstagioEmpresa) {
    if (novo === otimista) return;
    setErro(null);

    iniciar(async () => {
      setOtimista(novo);
      const resultado = await mudarEstagio(empresaId, novo);
      // Sem revalidação bem-sucedida o React devolve o valor do servidor
      // sozinho; aqui só contamos o que aconteceu.
      if (resultado.erro) setErro(resultado.erro);
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="t-rotulo text-texto-suave">Estágio</span>
      <div
        role="group"
        aria-label="Estágio da empresa"
        className="inline-flex flex-wrap gap-1 rounded-controle border border-linha bg-superficie p-1"
      >
        {ESTAGIOS.map((e) => {
          const ativo = e === otimista;
          return (
            <button
              key={e}
              type="button"
              aria-pressed={ativo}
              onClick={() => escolher(e)}
              className={cn(
                "inline-flex h-toque cursor-pointer items-center rounded-sm px-3 text-[12.5px] font-semibold focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 md:h-8",
                ativo ? "bg-superficie-2" : "text-texto-suave hover:text-texto",
              )}
            >
              {ativo ? (
                <StatusBadge tom={ESTAGIO_EMPRESA[e].tom}>
                  {ESTAGIO_EMPRESA[e].rotulo}
                </StatusBadge>
              ) : (
                ESTAGIO_EMPRESA[e].rotulo
              )}
            </button>
          );
        })}
      </div>
      {erro ? <span className="text-xs text-erro">{erro}</span> : null}
    </div>
  );
}
