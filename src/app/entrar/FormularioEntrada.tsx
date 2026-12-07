"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Banner, Button, TextField } from "@/components/ui";
import { enviarLinkDeSenha, entrar, type EstadoEntrada } from "./acoes";

const VAZIO: EstadoEntrada = {};

function Botoes({ acaoLink }: { acaoLink: (dados: FormData) => void }) {
  const { pending } = useFormStatus();

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="submit"
        variante="primario"
        tamanho="toque"
        disabled={pending}
        className="w-full"
      >
        {pending ? "Aguarde" : "Entrar"}
      </Button>
      <Button type="submit" variante="fantasma" formAction={acaoLink} disabled={pending}>
        Esqueci a senha
      </Button>
    </div>
  );
}

export function FormularioEntrada({ de }: { de?: string }) {
  const [estado, acaoEntrar] = useActionState(entrar, VAZIO);
  const [estadoLink, acaoLink] = useActionState(enviarLinkDeSenha, VAZIO);

  const erro = estado.erro ?? estadoLink.erro;
  const aviso = estadoLink.aviso;

  return (
    <div className="flex flex-col gap-4">
      {erro ? <Banner tom="erro" titulo={erro} /> : null}
      {aviso ? <Banner tom="acento" titulo={aviso} /> : null}

      <form action={acaoEntrar} className="flex flex-col gap-4">
        {de ? <input type="hidden" name="de" value={de} /> : null}
        <TextField
          rotulo="E-mail"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="voce@mantiqueiraesteticatech.com.br"
        />
        <TextField
          rotulo="Senha"
          name="senha"
          type="password"
          autoComplete="current-password"
          ajuda="O acesso é liberado por quem administra o sistema."
        />
        <Botoes acaoLink={acaoLink} />
      </form>
    </div>
  );
}
