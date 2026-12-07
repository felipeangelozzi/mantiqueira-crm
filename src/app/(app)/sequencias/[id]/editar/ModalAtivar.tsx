"use client";

import { useEffect, useState } from "react";
import { Banner, Button } from "@/components/ui";
import { ativarSequencia, previaDaAtivacao } from "../../acoes";

export interface ModalAtivarProps {
  sequenciaId: string;
  nomeDaSequencia: string;
  nomeDaLista: string;
  etapas: number;
  dias: number;
  aoFechar: () => void;
  aoAtivar: (entraram: number) => void;
}

/**
 * Confirmação da ativação, com a quantidade que entra na etapa 1 vinda de
 * previa_ativacao (critério de aceite 14).
 */
export function ModalAtivar({
  sequenciaId,
  nomeDaSequencia,
  nomeDaLista,
  etapas,
  dias,
  aoFechar,
  aoAtivar,
}: ModalAtivarProps) {
  const [quantidade, setQuantidade] = useState<number | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [ativando, setAtivando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    previaDaAtivacao(sequenciaId).then((n) => {
      if (!vivo) return;
      setQuantidade(n);
      setCarregando(false);
    });
    return () => {
      vivo = false;
    };
  }, [sequenciaId]);

  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape") aoFechar();
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aoFechar]);

  async function confirmar() {
    setAtivando(true);
    const estado = await ativarSequencia(sequenciaId);
    setAtivando(false);

    if (estado.erro) {
      setErro(estado.erro);
      return;
    }
    aoAtivar(estado.entraram ?? 0);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ativar sequência"
      className="fixed inset-0 z-modal flex items-end justify-center bg-espaco-profundo/70 p-0 md:items-center md:p-6"
    >
      <button
        type="button"
        aria-label="Fechar"
        onClick={aoFechar}
        className="absolute inset-0 cursor-default"
      />

      <div className="relative flex max-h-[90dvh] w-full max-w-[520px] flex-col overflow-y-auto rounded-t-painel border border-linha bg-superficie p-5 shadow-flutuante md:rounded-painel">
        <h2 className="text-[17px] font-semibold">Ativar sequência?</h2>

        <p className="mt-2 text-[13.5px] text-texto-2">
          Ativar “{nomeDaSequencia}” para a lista “{nomeDaLista}”?{" "}
          {carregando
            ? "Calculando quantos contatos entram…"
            : `${quantidade ?? 0} contato${quantidade === 1 ? "" : "s"} entra${quantidade === 1 ? "" : "m"} na etapa 1.`}{" "}
          Os e-mails começam a sair na janela de envio, sem precisar liberar.
          Contatos com aviso esperam sua confirmação na tela Hoje.
        </p>

        <div className="mt-4 flex gap-3">
          <div className="flex-1 rounded-card border border-linha p-3">
            <div className="text-[20px] font-semibold tabular-nums">
              {carregando ? "—" : (quantidade ?? 0)}
            </div>
            <div className="text-[12px] text-texto-suave">contatos</div>
          </div>
          <div className="flex-1 rounded-card border border-linha p-3">
            <div className="text-[20px] font-semibold tabular-nums">{etapas}</div>
            <div className="text-[12px] text-texto-suave">
              etapas em {dias} dia{dias === 1 ? "" : "s"}
            </div>
          </div>
        </div>

        {erro ? (
          <div className="mt-4">
            <Banner tom="erro" titulo="Não foi possível ativar." texto={erro} />
          </div>
        ) : null}

        <div className="sticky bottom-0 -mx-5 mt-5 flex justify-end gap-2 border-t border-linha bg-superficie px-5 pb-[env(safe-area-inset-bottom,0px)] pt-3.5 md:static md:mx-0 md:border-0 md:px-0 md:pb-0">
          <Button variante="secundario" onClick={aoFechar} disabled={ativando}>
            Cancelar
          </Button>
          <Button
            variante="primario"
            onClick={confirmar}
            disabled={ativando || carregando}
          >
            {ativando
              ? "Ativando…"
              : `Ativar para ${quantidade ?? 0} contato${quantidade === 1 ? "" : "s"}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
