"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui";
import {
  alternarAtivoDoPerfil,
  duplicar,
  type EstadoPerfil,
} from "./acoes";

function Enviando({
  rotulo,
  ocupado,
  variante,
}: {
  rotulo: string;
  ocupado: string;
  variante?: "secundario" | "perigo";
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variante={variante ?? "secundario"} disabled={pending}>
      {pending ? ocupado : rotulo}
    </Button>
  );
}

/** Copia o perfil com outro nome e abre o editor já na cópia. */
export function BotaoDuplicar({ id }: { id: string }) {
  const [estado, acao] = useActionState<EstadoPerfil, FormData>(duplicar, {});

  return (
    <form action={acao} className="flex flex-col gap-1">
      <input type="hidden" name="id" value={id} />
      <Enviando rotulo="Duplicar" ocupado="Copiando" />
      {estado.erro ? <span className="text-xs text-erro">{estado.erro}</span> : null}
    </form>
  );
}

/**
 * Tira o perfil de circulação, ou devolve.
 *
 * O botão só aparece quando ninguém usa o perfil: inativar um perfil em uso
 * tiraria o acesso das pessoas de surpresa. Quando há gente usando, o cartão
 * mostra quantas em vez do botão, que é a informação que resolve
 * (heurística 5, prevenção de erros).
 */
export function BotaoInativar({
  id,
  ativo,
  pessoas,
}: {
  id: string;
  ativo: boolean;
  pessoas: number;
}) {
  const [estado, acao] = useActionState<EstadoPerfil, FormData>(
    alternarAtivoDoPerfil,
    {},
  );

  if (ativo && pessoas > 0) {
    return (
      <span className="self-center text-xs text-texto-suave">
        Em uso por {pessoas} {pessoas === 1 ? "pessoa" : "pessoas"}
      </span>
    );
  }

  return (
    <form action={acao} className="flex flex-col gap-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="ativar" value={ativo ? "0" : "1"} />
      <Enviando
        rotulo={ativo ? "Inativar" : "Reativar"}
        ocupado="Salvando"
        variante={ativo ? "perigo" : "secundario"}
      />
      {estado.erro ? <span className="text-xs text-erro">{estado.erro}</span> : null}
    </form>
  );
}
