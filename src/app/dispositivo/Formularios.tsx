"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Banner, Button, TextField } from "@/components/ui";
import {
  conferirAprovacao,
  registrarEsteAparelho,
  type EstadoDispositivo,
} from "./acoes";

const VAZIO: EstadoDispositivo = {};

function BotaoEnviar({ rotulo, pendente }: { rotulo: string; pendente: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variante="primario"
      tamanho="toque"
      disabled={pending}
      className="w-full"
    >
      {pending ? pendente : rotulo}
    </Button>
  );
}

/** Primeiro acesso neste aparelho: nome sugerido, editável antes de enviar. */
export function FormularioRegistro({ nomeSugerido }: { nomeSugerido: string }) {
  const [estado, acao] = useActionState(registrarEsteAparelho, VAZIO);

  return (
    <div className="flex flex-col gap-4">
      {estado.erro ? <Banner tom="erro" titulo={estado.erro} /> : null}
      <form action={acao} className="flex flex-col gap-4">
        <TextField
          rotulo="Nome deste aparelho"
          name="nome"
          defaultValue={nomeSugerido}
          maxLength={80}
          ajuda="Serve para você reconhecer o aparelho na lista depois."
          required
        />
        <BotaoEnviar rotulo="Registrar este aparelho" pendente="Registrando" />
      </form>
    </div>
  );
}

/** Pedido já criado: confere se o outro aparelho já aprovou. */
export function FormularioConferir() {
  const [estado, acao] = useActionState(conferirAprovacao, VAZIO);

  return (
    <div className="flex flex-col gap-4">
      {estado.erro ? <Banner tom="atencao" titulo={estado.erro} /> : null}
      <form action={acao}>
        <BotaoEnviar rotulo="Já aprovei, continuar" pendente="Conferindo" />
      </form>
    </div>
  );
}
