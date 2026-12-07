"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui";
import { alternarAtivoDoRecado, type EstadoRecado } from "./acoes";

function Enviando({ rotulo, ocupado }: { rotulo: string; ocupado: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variante={rotulo === "Tirar do ar" ? "perigo" : "secundario"} disabled={pending}>
      {pending ? ocupado : rotulo}
    </Button>
  );
}

/**
 * Editar e tirar do ar, na linha da lista (ADM-66).
 *
 * "Tirar do ar" é inativar: nada é excluído (BIBLIA.md, seção 3). Não pede
 * confirmação porque é reversível no mesmo lugar, com um clique — a
 * heurística 5 pede confirmação em ação destrutiva, e esta não é.
 *
 * Editar é um link que leva o id na URL, para o editor acima abrir
 * preenchido. Assim o estado do formulário mora no endereço, e recarregar a
 * página não perde o que estava aberto.
 */
export function AcoesDoRecado({
  id,
  ativo,
  filtros,
}: {
  id: string;
  ativo: boolean;
  /** A query atual, para editar não perder o filtro da lista. */
  filtros: string;
}) {
  const [estado, acao] = useActionState<EstadoRecado, FormData>(
    alternarAtivoDoRecado,
    {},
  );

  const separador = filtros ? "&" : "?";

  return (
    <span className="flex flex-wrap items-center justify-end gap-2">
      <Button href={`/configuracoes/recados${filtros}${separador}editar=${id}`}>
        Editar
      </Button>

      <form action={acao}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="ativar" value={ativo ? "0" : "1"} />
        <Enviando
          rotulo={ativo ? "Tirar do ar" : "Reativar"}
          ocupado="Salvando"
        />
      </form>

      {estado.erro ? (
        <span className="w-full text-right text-xs text-erro">{estado.erro}</span>
      ) : null}
    </span>
  );
}
