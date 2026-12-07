"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Banner, Button, Card, Switch, TextField } from "@/components/ui";
import { cn } from "@/lib/cn";
import { TONS_RECADO, TOM_RECADO } from "@/lib/rotulos";
import type { RecadoDaLista } from "@/lib/consultas/recados";
import { salvarRecado, type EstadoRecado } from "./acoes";

const ENTRADA =
  "h-[38px] rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

/** `datetime-local` quer "2026-10-21T14:30", sem fuso e sem segundos. */
function paraCampo(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function Salvar({ editando }: { editando: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variante="primario" disabled={pending}>
      {pending ? "Salvando" : editando ? "Salvar recado" : "Publicar recado"}
    </Button>
  );
}

/**
 * O formulário de recado (ADM-66).
 *
 * À vista e não em diálogo: são poucos campos, e publicar um recado é o que
 * se vem fazer nesta tela. O mesmo formulário cria e edita; o que muda é o
 * `id` escondido e o rótulo do botão.
 */
export function EditorRecado({
  recado,
  aoFechar,
}: {
  /** null para publicar um novo. */
  recado: RecadoDaLista | null;
  aoFechar?: () => void;
}) {
  const [estado, acao] = useActionState<EstadoRecado, FormData>(salvarRecado, {});
  const [tom, setTom] = useState(recado?.tom ?? "informativo");
  const [fixado, setFixado] = useState(recado?.fixado ?? false);

  return (
    <Card titulo={recado ? "Editar recado" : "Publicar recado"}>
      <form action={acao} className="flex flex-col gap-3">
        {recado ? <input type="hidden" name="id" value={recado.id} /> : null}
        <input type="hidden" name="tom" value={tom} />
        <input type="hidden" name="fixado" value={fixado ? "1" : "0"} />

        {estado.erro ? <Banner tom="erro" titulo={estado.erro} /> : null}
        {estado.aviso ? <Banner tom="acento" titulo={estado.aviso} /> : null}

        <TextField
          rotulo="Título"
          name="titulo"
          defaultValue={recado?.titulo ?? ""}
          placeholder="Reunião de time na sexta, 9h"
          maxLength={120}
          required
          autoComplete="off"
        />

        <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
          Texto
          <textarea
            name="texto"
            defaultValue={recado?.texto ?? ""}
            rows={2}
            placeholder="Opcional. Uma ou duas linhas."
            className="rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
          />
        </label>

        <TextField
          rotulo="Link"
          name="link"
          type="url"
          defaultValue={recado?.link ?? ""}
          placeholder="https://… (opcional)"
          autoComplete="off"
        />

        <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0">
          <legend className="t-rotulo pb-1.5 text-texto-suave">Tom</legend>
          {TONS_RECADO.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tom === t}
              onClick={() => setTom(t)}
              className={cn(
                "h-controle cursor-pointer rounded-controle border px-3 text-[12.5px] font-semibold focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2",
                tom === t
                  ? "border-acento bg-acento-fundo text-acento"
                  : "border-linha bg-transparent text-texto-suave",
              )}
            >
              {TOM_RECADO[t].rotulo}
            </button>
          ))}
        </fieldset>

        <div className="flex flex-wrap gap-3">
          <label className="flex flex-1 flex-col gap-1.5 text-[12.5px] text-texto-suave">
            Começa a aparecer
            <input
              type="datetime-local"
              name="inicioEm"
              defaultValue={paraCampo(recado?.inicioEm ?? null)}
              className={ENTRADA}
            />
            <span className="text-xs text-texto-suave">Vazio: a partir de agora.</span>
          </label>
          <label className="flex flex-1 flex-col gap-1.5 text-[12.5px] text-texto-suave">
            Para de aparecer
            <input
              type="datetime-local"
              name="fimEm"
              defaultValue={paraCampo(recado?.fimEm ?? null)}
              className={ENTRADA}
            />
            <span className="text-xs text-texto-suave">Vazio: fica até você tirar.</span>
          </label>
        </div>

        <Switch
          ligado={fixado}
          onChange={setFixado}
          texto="Fixar: ninguém pode dispensar"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Salvar editando={!!recado} />
          {aoFechar ? (
            <Button variante="fantasma" onClick={aoFechar}>
              Cancelar
            </Button>
          ) : null}
        </div>
      </form>
    </Card>
  );
}
