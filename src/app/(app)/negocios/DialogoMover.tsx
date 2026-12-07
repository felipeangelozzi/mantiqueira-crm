"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui";
import type { CampoDaEtapa } from "@/lib/campos";
import { problemasDosCampos } from "@/lib/campos";
import type { MotivoPerda } from "@/lib/consultas/negocios";
import { GradeDeCampos, useValores } from "./Campos";
import { salvarCamposEMover } from "./acoesCampos";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

export interface DialogoMoverProps {
  negocioId: string;
  negocioTitulo: string;
  etapaId: string;
  etapaNome: string;
  /** Obrigatórios ainda vazios da etapa de destino. Pode vir vazio. */
  campos: CampoDaEtapa[];
  /** Só quando a etapa de destino é de natureza Perdido. */
  pedeMotivo: boolean;
  motivos: MotivoPerda[];
  aoCancelar: () => void;
  aoMover: () => void;
}

/**
 * O formulário curto da mudança de etapa: só os obrigatórios vazios do
 * destino e, quando a etapa é de natureza Perdido, o motivo no mesmo diálogo,
 * para não pedir duas confirmações seguidas (critérios 11 e 22).
 *
 * Salvar grava os valores e só então muda a etapa: a trava do banco recusa a
 * mudança se faltar obrigatório. Cancelar devolve o cartão para a coluna de
 * origem, que é com quem chama.
 */
export function DialogoMover({
  negocioId,
  negocioTitulo,
  etapaId,
  etapaNome,
  campos,
  pedeMotivo,
  motivos,
  aoCancelar,
  aoMover,
}: DialogoMoverProps) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [motivoId, setMotivoId] = useState(motivos[0]?.id ?? "");
  const [observacao, setObservacao] = useState("");
  const estado = useValores();

  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape" && !pendente) aoCancelar();
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aoCancelar, pendente]);

  const motivoEscolhido = motivos.find((m) => m.id === motivoId);

  function confirmar() {
    setErro(null);

    if (pedeMotivo) {
      if (!motivoId) {
        setErro("Escolha o motivo da perda.");
        return;
      }
      if (motivoEscolhido?.exige_observacao && !observacao.trim()) {
        setErro("Este motivo exige uma observação.");
        return;
      }
    }

    const problemas = problemasDosCampos(campos, estado.valores);
    if (problemas.length) {
      setErro(problemas[0]);
      return;
    }

    iniciar(async () => {
      const resposta = await salvarCamposEMover(
        negocioId,
        etapaId,
        campos,
        estado.valores,
        pedeMotivo ? motivoId : undefined,
        pedeMotivo ? observacao : undefined,
      );

      if (resposta.erro) {
        // O banco pode recusar com a lista do que falta: mostre a frase dele.
        setErro(resposta.erro);
        return;
      }
      aoMover();
    });
  }

  const titulo = pedeMotivo
    ? "Por que o negócio foi perdido?"
    : `Preencha para entrar em ${etapaNome}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Mover ${negocioTitulo} para ${etapaNome}`}
      className="fixed inset-0 z-modal flex items-end justify-center overflow-y-auto bg-espaco-profundo/70 p-0 md:items-center md:p-6"
    >
      <div className="flex max-h-full w-full max-w-[520px] flex-col overflow-y-auto rounded-t-painel border border-linha bg-superficie md:rounded-painel">
        <header className="border-b border-linha px-5 py-4">
          <h2 className="m-0 text-[17px] font-semibold">{titulo}</h2>
          <p className="mt-1 text-[12.5px] text-texto-suave">
            {negocioTitulo} vai para {etapaNome}.
            {campos.length
              ? " Estes campos são obrigatórios nesta etapa."
              : ""}
          </p>
        </header>

        <div className="flex flex-col gap-4 px-5 py-4">
          {pedeMotivo ? (
            motivos.length === 0 ? (
              <p className="m-0 text-[12.5px] text-erro">
                Nenhum motivo cadastrado. Peça ao admin para cadastrar em
                Configurações.
              </p>
            ) : (
              <>
                <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
                  Motivo
                  <select
                    autoFocus
                    value={motivoId}
                    onChange={(e) => {
                      setMotivoId(e.target.value);
                      setErro(null);
                    }}
                    className={ENTRADA}
                  >
                    {motivos.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nome}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
                  Observação{motivoEscolhido?.exige_observacao ? "" : " (opcional)"}
                  <textarea
                    rows={3}
                    value={observacao}
                    onChange={(e) => {
                      setObservacao(e.target.value);
                      setErro(null);
                    }}
                    className="rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto"
                  />
                </label>
              </>
            )
          ) : null}

          <GradeDeCampos
            campos={campos}
            valores={estado.valores}
            aoMudar={estado.mudar}
            negocioId={negocioId}
            pendentes={estado.pendentes}
            aoEscolherArquivo={estado.guardarArquivo}
            aoTirarPendente={estado.tirarArquivo}
          />

          {erro ? (
            <p role="alert" className="m-0 text-[12.5px] text-erro">
              {erro}
            </p>
          ) : null}
        </div>

        <footer className="sticky bottom-0 flex justify-end gap-2 border-t border-linha bg-superficie px-5 pb-[calc(14px+env(safe-area-inset-bottom,0px))] pt-3.5 md:pb-3.5">
          <Button onClick={aoCancelar} disabled={pendente}>
            Cancelar
          </Button>
          <Button
            variante="primario"
            onClick={confirmar}
            disabled={pendente || (pedeMotivo && motivos.length === 0)}
          >
            {pendente
              ? "Salvando…"
              : pedeMotivo
                ? "Marcar como perdido"
                : "Salvar e mover"}
          </Button>
        </footer>
      </div>
    </div>
  );
}
