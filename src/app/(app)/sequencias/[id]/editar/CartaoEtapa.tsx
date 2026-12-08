"use client";

import { useRef } from "react";
import { Button, Icone, Segmented, Tag } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  RODAPE_RESPOSTA,
  VARIAVEIS,
  assuntoExibido,
  ehNovoEmail,
} from "@/lib/sequencia";
import type { EtapaDoFunil } from "@/lib/sequencia";

export interface EtapaEditavel extends EtapaDoFunil {
  id?: string | null;
}

export interface CartaoEtapaProps {
  etapas: EtapaEditavel[];
  indice: number;
  dia: number;
  aberta: boolean;
  /** Etapa que já enviou e-mails: a estrutura não pode mudar. */
  jaEnviou: boolean;
  assinatura: string;
  aoAbrir: () => void;
  aoMudar: (novos: Partial<EtapaEditavel>) => void;
  aoRemover: () => void;
}

export function CartaoEtapa({
  etapas,
  indice,
  dia,
  aberta,
  jaEnviou,
  assinatura,
  aoAbrir,
  aoMudar,
  aoRemover,
}: CartaoEtapaProps) {
  const etapa = etapas[indice];
  const corpoRef = useRef<HTMLTextAreaElement>(null);
  const assuntoRef = useRef<HTMLInputElement>(null);
  const novo = ehNovoEmail(etapa, indice);
  const assunto = assuntoExibido(etapas, indice);

  /** Insere {Nome}, {Empresa} ou {Cargo} onde o cursor está. */
  function inserir(chave: string) {
    const campo = document.activeElement === assuntoRef.current && novo
      ? assuntoRef.current
      : corpoRef.current;
    if (!campo) return;

    const marca = `{${chave}}`;
    const inicio = campo.selectionStart ?? campo.value.length;
    const fim = campo.selectionEnd ?? inicio;
    const texto = campo.value.slice(0, inicio) + marca + campo.value.slice(fim);

    aoMudar(campo === assuntoRef.current ? { assunto: texto } : { corpo: texto });

    requestAnimationFrame(() => {
      campo.focus();
      const posicao = inicio + marca.length;
      campo.setSelectionRange(posicao, posicao);
    });
  }

  const resumoDaEspera =
    indice === 0
      ? "Entra no dia em que o contato entra na lista"
      : `Espera ${etapa.espera_dias} dia${etapa.espera_dias === 1 ? "" : "s"} úte${etapa.espera_dias === 1 ? "l" : "is"} após a etapa ${indice} · ${
          novo ? "novo e-mail" : "na mesma conversa"
        }`;

  return (
    <div
      className={cn(
        "rounded-card border bg-superficie",
        aberta ? "border-acento" : "border-linha",
      )}
    >
      <button
        type="button"
        onClick={aoAbrir}
        aria-expanded={aberta}
        className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento"
      >
        <span className="flex size-7 flex-none items-center justify-center rounded-full border border-linha text-[12.5px] font-semibold tabular-nums">
          {indice + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold">
            Etapa {indice + 1} · Dia {dia} · Enviar e-mail ·{" "}
            <span className="font-normal text-texto-2">
              {assunto || "sem assunto"}
            </span>
          </span>
          <span className="block truncate text-[12px] text-texto-suave">
            {resumoDaEspera}
          </span>
        </span>
        {jaEnviou ? <Tag variante="contorno">Já enviou</Tag> : null}
        <Icone nome="seta" tamanho={15} className={cn(aberta && "rotate-180")} />
      </button>

      {aberta ? (
        <div className="flex flex-col gap-4 border-t border-linha px-4 py-4">
          <div className="flex flex-wrap gap-4">
            <div className="min-w-[230px]">
              <span className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
                Gatilho
              </span>
              {indice === 0 ? (
                <p className="text-[13px] text-texto-2">
                  Quando o contato entra na lista
                </p>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={90}
                    inputMode="numeric"
                    aria-label="Dias úteis de espera"
                    value={etapa.espera_dias}
                    onChange={(e) =>
                      aoMudar({ espera_dias: Number(e.target.value) || 0 })
                    }
                    className="h-controle w-[72px] rounded-controle border border-linha bg-superficie px-2.5 text-[13px] tabular-nums text-texto focus-visible:outline-2 focus-visible:outline-acento"
                  />
                  <span className="text-[13px] text-texto-2">
                    dias úteis após a etapa anterior
                  </span>
                </div>
              )}
            </div>

            <div className="min-w-[180px]">
              <span className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
                Ação
              </span>
              {/* Campo de uma opção só: já existe para receber WhatsApp e tarefa. */}
              <select
                aria-label="Ação da etapa"
                value="enviar_email"
                onChange={() => {}}
                className="h-controle rounded-controle border border-linha bg-superficie px-2.5 text-[13px] text-texto"
              >
                <option value="enviar_email">Enviar e-mail</option>
              </select>
            </div>
          </div>

          {indice > 0 ? (
            <div>
              <span className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
                Tipo de envio
              </span>
              <Segmented
                rotulo="Tipo de envio da etapa"
                valor={novo ? "novo" : "resposta"}
                onChange={(tipo_envio) => aoMudar({ tipo_envio })}
                opcoes={[
                  { valor: "novo", rotulo: "Novo e-mail" },
                  { valor: "resposta", rotulo: "Resposta ao anterior" },
                ]}
              />
            </div>
          ) : null}

          {novo ? (
            <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
              Assunto
              <input
                ref={assuntoRef}
                type="text"
                value={etapa.assunto}
                placeholder="já pensou em ter um laser próprio?"
                onChange={(e) => aoMudar({ assunto: e.target.value })}
                className="h-[38px] rounded-controle border border-linha bg-fundo px-3 text-sm font-normal text-texto outline-none placeholder:text-texto-suave focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
              />
            </label>
          ) : (
            <div>
              <span className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
                Assunto
              </span>
              <p className="flex h-controle items-center rounded-controle border border-linha bg-superficie-2 px-3 text-[13px] text-texto-2">
                {assunto}
              </p>
              <p className="mt-1 text-[12px] text-texto-suave">
                Vai como resposta ao e-mail anterior, na mesma conversa do Gmail.
              </p>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
                Corpo · texto puro
              </span>
              <span className="flex items-center gap-1.5">
                <span className="text-[12px] text-texto-suave">Inserir</span>
                {VARIAVEIS.map((v) => (
                  <Button
                    key={v.chave}
                    variante="fantasma"
                    onClick={() => inserir(v.chave)}
                  >
                    {v.rotulo}
                  </Button>
                ))}
              </span>
            </div>
            <textarea
              ref={corpoRef}
              rows={9}
              value={etapa.corpo}
              aria-label="Corpo do e-mail"
              placeholder={"Oi {Nome},\n\n…"}
              onChange={(e) => aoMudar({ corpo: e.target.value })}
              className="w-full resize-y rounded-card border border-linha bg-superficie p-3 text-[13px] leading-relaxed text-texto focus-visible:outline-2 focus-visible:outline-acento"
            />
          </div>

          <div className="rounded-card border border-dashed border-linha p-3 text-[12.5px] text-texto-suave">
            <p className="mb-1 font-semibold">Rodapé fixo, entra em todo e-mail:</p>
            <p>{assinatura}</p>
            <p>{RODAPE_RESPOSTA}</p>
          </div>

          <div className="flex justify-end">
            <Button
              variante="perigo"
              disabled={jaEnviou}
              onClick={aoRemover}
              title={
                jaEnviou
                  ? "Esta etapa já enviou e-mails. Clone a sequência para mudar a estrutura."
                  : undefined
              }
            >
              Remover etapa
            </Button>
          </div>
          {jaEnviou ? (
            <p className="text-right text-[12px] text-texto-suave">
              Esta etapa já enviou e-mails. Clone a sequência para mudar a estrutura.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
