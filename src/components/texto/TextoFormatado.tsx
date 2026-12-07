"use client";

import { useRef, useState } from "react";
import { Button, Icone } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  lerProposta,
  type BlocoDaProposta,
  type TrechoDaProposta,
} from "@/lib/produto";

/**
 * O texto com formatação simples que o produto e a proposta compartilham:
 * negrito, itálico e lista, escritos em marcação, com prévia ao lado.
 *
 * A prévia é montada a partir da estrutura que `lerProposta` devolve, nunca
 * de HTML cru: o que o time digita é sempre texto (ADM-39).
 */

const AREA =
  "w-full rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

export interface EditorDeTextoProps {
  valor: string;
  aoMudar: (valor: string) => void;
  rotulo: string;
  placeholder?: string;
  linhas?: number;
  somenteLeitura?: boolean;
}

export function EditorDeTexto({
  valor,
  aoMudar,
  rotulo,
  placeholder,
  linhas = 8,
  somenteLeitura = false,
}: EditorDeTextoProps) {
  const area = useRef<HTMLTextAreaElement>(null);

  /** Põe a marcação em volta do que está selecionado, ou onde o cursor está. */
  function marcar(marca: string) {
    const campo = area.current;
    if (!campo) return;

    const inicio = campo.selectionStart ?? valor.length;
    const fim = campo.selectionEnd ?? inicio;
    const escolhido = valor.slice(inicio, fim) || "texto";
    aoMudar(
      `${valor.slice(0, inicio)}${marca}${escolhido}${marca}${valor.slice(fim)}`,
    );

    requestAnimationFrame(() => {
      campo.focus();
      campo.setSelectionRange(
        inicio + marca.length,
        inicio + marca.length + escolhido.length,
      );
    });
  }

  /** Começa uma linha de lista onde o cursor está. */
  function marcarLista() {
    const campo = area.current;
    if (!campo) return;

    const inicio = campo.selectionStart ?? valor.length;
    const quebra = valor.lastIndexOf("\n", Math.max(0, inicio - 1)) + 1;
    aoMudar(`${valor.slice(0, quebra)}- ${valor.slice(quebra)}`);

    requestAnimationFrame(() => {
      campo.focus();
      campo.setSelectionRange(inicio + 2, inicio + 2);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
          {rotulo}
        </span>
        {somenteLeitura ? null : (
          <span className="flex items-center gap-1.5">
            <Button variante="fantasma" onClick={() => marcar("**")}>
              Negrito
            </Button>
            <Button variante="fantasma" onClick={() => marcar("*")}>
              Itálico
            </Button>
            <Button variante="fantasma" onClick={marcarLista}>
              Lista
            </Button>
          </span>
        )}
      </div>

      {somenteLeitura ? (
        <PreviaDoTexto texto={valor} />
      ) : (
        <>
          <textarea
            ref={area}
            rows={linhas}
            value={valor}
            aria-label={rotulo}
            placeholder={placeholder}
            onChange={(e) => aoMudar(e.target.value)}
            className={cn(AREA, "resize-y leading-relaxed")}
          />
          <p className="m-0 text-[12px] text-texto-suave">
            Formatação simples: **negrito**, *itálico* e linhas começando com
            &quot;- &quot; viram lista.
          </p>

          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
              Prévia
            </span>
            <PreviaDoTexto texto={valor} />
          </div>
        </>
      )}
    </div>
  );
}

/** A prévia desenha a estrutura de `lerProposta`. Nada de HTML cru. */
export function PreviaDoTexto({ texto }: { texto: string }) {
  const blocos = lerProposta(texto);

  if (!blocos.length) {
    return (
      <p className="m-0 rounded-card border border-dashed border-linha px-3 py-4 text-center text-[12.5px] text-texto-suave">
        Sem texto escrito.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-card border border-linha bg-fundo p-3 text-[13px] leading-relaxed text-texto-2">
      {blocos.map((bloco, i) => (
        <Bloco key={i} bloco={bloco} />
      ))}
    </div>
  );
}

function Bloco({ bloco }: { bloco: BlocoDaProposta }) {
  if (bloco.tipo === "lista") {
    return (
      <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
        {bloco.itens.map((item, i) => (
          <li key={i}>
            <Trechos trechos={item} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <p className="m-0">
      <Trechos trechos={bloco.trechos} />
    </p>
  );
}

function Trechos({ trechos }: { trechos: TrechoDaProposta[] }) {
  return (
    <>
      {trechos.map((t, i) => {
        if (t.negrito) return <strong key={i}>{t.texto}</strong>;
        if (t.italico) return <em key={i}>{t.texto}</em>;
        return <span key={i}>{t.texto}</span>;
      })}
    </>
  );
}

/* ------------------------------------------------- O que está incluso */

export interface ListaDeInclusosProps {
  itens: string[];
  aoMudar: (itens: string[]) => void;
  somenteLeitura?: boolean;
  /** Texto do campo de adicionar, que muda entre produto e proposta. */
  placeholder?: string;
  vazio?: string;
}

/** A lista "O que está incluso": cada item vira uma linha com check. */
export function ListaDeInclusos({
  itens,
  aoMudar,
  somenteLeitura = false,
  placeholder = "Item incluso, por exemplo Treinamento da equipe",
  vazio = "Nenhum item. Cada item vira uma linha com check na proposta.",
}: ListaDeInclusosProps) {
  const [novo, setNovo] = useState("");

  function adicionar() {
    const limpo = novo.trim();
    if (!limpo) return;
    aoMudar([...itens, limpo]);
    setNovo("");
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
        O que está incluso
      </span>

      {itens.length === 0 ? (
        <p className="m-0 text-[12.5px] text-texto-suave">{vazio}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {itens.map((item, i) => (
            <li
              key={`${item}-${i}`}
              className="flex items-center gap-2 rounded-controle border border-linha bg-fundo px-3 py-2"
            >
              <Icone
                nome="check"
                tamanho={14}
                espessura={2.4}
                className="flex-none text-sucesso"
              />
              <span className="min-w-0 flex-1 text-[12.5px] text-texto-2">{item}</span>
              {somenteLeitura ? null : (
                <button
                  type="button"
                  aria-label={`Tirar ${item}`}
                  onClick={() => aoMudar(itens.filter((_, j) => j !== i))}
                  className="inline-flex size-6 flex-none cursor-pointer items-center justify-center rounded-sm text-texto-suave hover:bg-superficie-2"
                >
                  <Icone nome="fechar" tamanho={13} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {somenteLeitura ? null : (
        <div className="flex flex-col gap-2 md:flex-row">
          <input
            value={novo}
            onChange={(e) => setNovo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                adicionar();
              }
            }}
            placeholder={placeholder}
            aria-label="Item incluso"
            className={ENTRADA}
          />
          <Button icone="mais" className="flex-none" onClick={adicionar}>
            Adicionar
          </Button>
        </div>
      )}
    </div>
  );
}
