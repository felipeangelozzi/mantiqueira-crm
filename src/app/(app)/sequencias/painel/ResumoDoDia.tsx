"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { pausarMeusEnvios } from "./acoes";

export interface ResumoDoDiaProps {
  /** Pendentes e marcados: saem sozinhos na janela. */
  paraEnviar: number;
  enviados: number;
  /** Pendentes e desmarcados: só saem se o Felipe marcar. */
  aguardandoConfirmacao: number;
  /** Feriado, fora da janela, Gmail com erro ou envios pausados. */
  impedimento: string | null;
  enviosPausados: boolean;
  /**
   * A conta de quem está olhando. Null em quem ainda não conectou: sem conta
   * não há o que pausar, e o botão some (ADM-44).
   */
  minhaContaId: string | null;
}

/**
 * Faixa do topo do painel de Sequências. Não há mais liberação diária: ativar
 * a sequência já autoriza os envios, e aqui só se vê como está o dia.
 * Ver BIBLIA.md, seção 3, decisão de 14/10/2026.
 */
export function ResumoDoDia({
  paraEnviar,
  enviados,
  aguardandoConfirmacao,
  impedimento,
  enviosPausados,
  minhaContaId,
}: ResumoDoDiaProps) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  /*
    A PAUSA É DA SUA CONTA (ADM-44).

    Até aqui o botão pausava "o sistema", porque o sistema tinha uma conta só.
    Com um Gmail por comercial, um clique pararia a prospecção do time
    inteiro, e quem clicou não teria como saber disso. O Super Admin que
    precisar parar outra pessoa vê cada conta em Configurações > Contas de
    envio, e a pessoa pausa a dela.
  */
  function alternarPausa() {
    if (!minhaContaId) return;

    const texto = enviosPausados
      ? "Retomar os seus envios?"
      : "Pausar os seus envios? Nenhum e-mail sai pela sua conta até você retomar.";
    if (!window.confirm(texto)) return;

    iniciar(async () => {
      const estado = await pausarMeusEnvios(minhaContaId, !enviosPausados);
      setErro(estado.erro ?? null);
      if (!estado.erro) router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-card border border-linha bg-superficie p-4">
      {/*
        No celular a frase corrida "N para enviar · N enviados · N aguardando
        sua confirmação" virava um parágrafo de três linhas, e os números
        sumiam dentro do texto. Viram três blocos, cada um com o número em
        cima e o que ele é embaixo (ADM-74). No computador segue a frase.
      */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="hidden text-[15px] font-semibold tabular-nums md:block">
          {paraEnviar} para enviar hoje
          <span className="font-normal text-texto-2">
            {" · "}
            {enviados} enviado{enviados === 1 ? "" : "s"}
            {" · "}
            {aguardandoConfirmacao} aguardando sua confirmação
          </span>
        </p>

        <dl className="m-0 grid w-full grid-cols-3 gap-2 md:hidden">
          {(
            [
              [paraEnviar, "para enviar hoje"],
              [enviados, enviados === 1 ? "enviado" : "enviados"],
              [aguardandoConfirmacao, "aguardando você"],
            ] as Array<[number, string]>
          ).map(([numero, rotulo]) => (
            // `flex-col-reverse` põe o número em cima sem inverter o HTML:
            // numa lista de definição o rótulo vem antes do valor.
            <div key={rotulo} className="flex flex-col-reverse gap-0.5">
              <dt className="text-[11.5px] text-texto-suave">{rotulo}</dt>
              <dd className="m-0 text-[20px] font-semibold leading-none tabular-nums">
                {numero}
              </dd>
            </div>
          ))}
        </dl>

        {minhaContaId ? (
          <Button
            variante="fantasma"
            tamanho="toque"
            className="w-full md:h-controle md:w-auto"
            disabled={pendente}
            onClick={alternarPausa}
          >
            {enviosPausados ? "Retomar meus envios" : "Pausar meus envios"}
          </Button>
        ) : null}
      </div>

      {impedimento ? (
        <p className="text-[12.5px] text-atencao">{impedimento}</p>
      ) : null}

      {erro ? (
        <p role="alert" className="text-[12.5px] text-erro">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
