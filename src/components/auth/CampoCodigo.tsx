"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui";

/**
 * Campo de seis dígitos do autenticador. Teclado numérico no celular e
 * preenchimento automático do código que o sistema operacional sugere.
 */
export function CampoCodigo({
  rotulo = "Código do autenticador",
  rotuloBotao = "Entrar",
}: {
  rotulo?: string;
  rotuloBotao?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
        {rotulo}
        <input
          name="codigo"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          required
          autoFocus
          disabled={pending}
          placeholder="000000"
          className="h-12 rounded-controle border border-linha bg-fundo px-3 text-center text-2xl font-semibold tabular-nums tracking-[0.4em] text-texto outline-none placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-texto-suave focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
        />
      </label>
      <Button
        type="submit"
        variante="primario"
        tamanho="toque"
        disabled={pending}
        className="w-full"
      >
        {pending ? "Conferindo" : rotuloBotao}
      </Button>
    </div>
  );
}
