"use client";

import { useEffect } from "react";
import { Banner, Button, Tag } from "@/components/ui";
import { nomeCompleto } from "@/lib/rotulos";
import { rotuloDoAviso } from "@/lib/motor";
import {
  RODAPE_RESPOSTA,
  aplicarVariaveis,
  variaveisVazias,
} from "@/lib/sequencia";
import type { ItemDaFila } from "@/lib/consultas/hoje";

/**
 * Prévia de como o e-mail vai chegar. Usa a mesma renderização do editor, que
 * por sua vez é conferida contra a do motor em
 * src/lib/testes/motor-variaveis.test.ts.
 */
export function VerEmail({
  item,
  assinatura,
  remetente,
  aoFechar,
}: {
  item: ItemDaFila;
  assinatura: string;
  remetente: string;
  aoFechar: () => void;
}) {
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape") aoFechar();
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aoFechar]);

  const contato = {
    nome: item.nome,
    sobrenome: item.sobrenome,
    empresa: item.empresa,
    cargo: item.cargo,
  };

  const assuntoBruto =
    item.tipo_envio === "resposta"
      ? `Re: ${item.assunto_anterior ?? ""}`.trim()
      : (item.assunto_etapa ?? "");

  const assunto = aplicarVariaveis(assuntoBruto, contato);
  const corpo = aplicarVariaveis(item.corpo_etapa ?? "", contato);

  const vazias = [
    ...new Set([
      ...variaveisVazias(item.assunto_etapa ?? "", contato),
      ...variaveisVazias(item.corpo_etapa ?? "", contato),
    ]),
  ];

  const para = `${nomeCompleto(contato) || "Sem nome"} <${item.email ?? "sem e-mail"}>`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Como o e-mail vai chegar"
      className="fixed inset-0 z-modal flex items-end justify-center bg-espaco-profundo/70 p-0 md:items-center md:p-6"
    >
      <button
        type="button"
        aria-label="Fechar"
        onClick={aoFechar}
        className="absolute inset-0 cursor-default"
      />

      {/* Largura fixa no computador, folha de baixo no celular: igual ao
          DialogoMover, que é o padrão da casa para diálogo. */}
      <div className="relative flex max-h-[85dvh] w-full max-w-[640px] flex-col overflow-y-auto rounded-t-painel border border-linha bg-superficie p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] shadow-flutuante md:rounded-painel md:pb-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold">Como vai chegar</h2>
            <p className="text-[12.5px] text-texto-suave">
              Etapa {item.etapa ?? "—"} de {item.total_etapas ?? "—"} ·{" "}
              {item.sequencia}
            </p>
          </div>
          <Button variante="fantasma" icone="fechar" onClick={aoFechar}>
            Fechar
          </Button>
        </div>

        {item.status === "erro" ? (
          <div className="mb-3">
            <Banner
              tom="erro"
              titulo="Este envio está com erro."
              texto={item.erro ?? "E-mail voltou. Corrija o endereço ou tire da sequência."}
            />
          </div>
        ) : null}

        {vazias.length ? (
          <div className="mb-3">
            <Banner
              tom="atencao"
              titulo={`Variável vazia: ${vazias.join(", ")}`}
              texto="Por isso ele entrou desmarcado. Marque se quiser enviar mesmo assim."
            />
          </div>
        ) : null}

        {(item.avisos ?? []).length ? (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(item.avisos ?? []).map((aviso) => (
              <Tag key={aviso}>{rotuloDoAviso(aviso)}</Tag>
            ))}
          </div>
        ) : null}

        <dl className="flex flex-col gap-1.5 border-b border-linha pb-3 text-[12.5px]">
          <div className="flex gap-2">
            <dt className="w-[62px] flex-none text-texto-suave">De</dt>
            <dd className="min-w-0 truncate text-texto-2">{remetente}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-[62px] flex-none text-texto-suave">Para</dt>
            <dd className="min-w-0 truncate text-texto-2">{para}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-[62px] flex-none text-texto-suave">Assunto</dt>
            <dd className="min-w-0 font-semibold text-texto">
              {assunto || <span className="text-texto-suave">Sem assunto</span>}
            </dd>
          </div>
        </dl>

        <pre className="whitespace-pre-wrap pt-3 font-[inherit] text-[13px] leading-relaxed text-texto">
          {corpo}
        </pre>

        <div className="mt-3 border-t border-linha pt-3 text-[12.5px] text-texto-suave">
          <p>--</p>
          <p>{assinatura}</p>
          <p>{RODAPE_RESPOSTA}</p>
        </div>
      </div>
    </div>
  );
}
