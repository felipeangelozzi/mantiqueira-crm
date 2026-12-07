"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Banner, Button, TextField } from "@/components/ui";
import { cn } from "@/lib/cn";
import { TIPO_ATIVIDADE } from "@/lib/rotulos";
import { tiposAtivos, type TipoDeTarefa } from "@/lib/tiposTarefa";
import { registrarAtividade, type EstadoAcao } from "./acoes";

const VAZIO: EstadoAcao = {};

function Enviar({ rotulo, pendente }: { rotulo: string; pendente: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variante="primario" tamanho="toque" disabled={pending}>
      {pending ? pendente : rotulo}
    </Button>
  );
}

/* ------------------------------------------------------------- Atividade */

export function RegistrarAtividade({
  empresaId,
  tipos,
}: {
  empresaId: string;
  /** Os tipos cadastrados. Só os ativos entram no seletor. */
  tipos: TipoDeTarefa[];
}) {
  const acaoComEmpresa = registrarAtividade.bind(null, empresaId);
  const [estado, acao] = useActionState(acaoComEmpresa, VAZIO);
  const [tipo, setTipo] = useState<string>("nota");

  /*
    O que esta tela oferece: `nota`, os tipos de tarefa ATIVOS e o histórico
    `tarefa`. `resposta` e `formulario` não entram, porque nascem do motor de
    envios e do site, nunca da mão.

    Os tipos de tarefa saíram da lista fixa em 19/11/2026 e vêm do banco.
    `tarefa` continua como estava: ele cria atividade com data e sem negócio,
    que o glossário não prevê, e o PO abriu pendência própria para isso.
  */
  const opcoes = [
    { valor: "nota", rotulo: TIPO_ATIVIDADE.nota },
    ...tiposAtivos(tipos).map((t) => ({ valor: t.chave, rotulo: t.nome })),
    { valor: "tarefa", rotulo: TIPO_ATIVIDADE.tarefa },
  ];

  return (
    <div className="flex flex-col gap-3 border-b border-linha px-5 py-4">
      {estado.erro ? <Banner tom="erro" titulo={estado.erro} /> : null}

      <form action={acao} className="flex flex-col gap-3">
        <input type="hidden" name="tipo" value={tipo} />
        <TextField
          rotulo="Título"
          name="titulo"
          placeholder="O que aconteceu, em uma linha"
          maxLength={160}
        />
        <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
          Detalhes
          <textarea
            name="descricao"
            rows={3}
            placeholder="Escreva uma nota, registre uma ligação ou crie uma tarefa"
            className="rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none placeholder:text-texto-suave focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
          />
        </label>

        {tipo === "tarefa" ? (
          <TextField rotulo="Vence em" name="vence_em" type="date" />
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Tipo da atividade" className="flex flex-wrap gap-1.5">
            {opcoes.map((t) => (
              <button
                key={t.valor}
                type="button"
                aria-pressed={tipo === t.valor}
                onClick={() => setTipo(t.valor)}
                className={cn(
                  "inline-flex h-toque cursor-pointer items-center rounded-full border px-3 text-[12.5px] font-semibold focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 md:h-8",
                  tipo === t.valor
                    ? "border-acento bg-tag-fundo text-tag-texto"
                    : "border-linha text-texto-suave",
                )}
              >
                {t.rotulo}
              </button>
            ))}
          </div>
          <Enviar rotulo="Salvar" pendente="Salvando" />
        </div>
      </form>
    </div>
  );
}
