"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Banner, Button, TextField } from "@/components/ui";
import { RegrasDaSenha } from "@/components/auth/RegrasDaSenha";
import { senhaCumpreAsRegras } from "@/lib/senha";
import { definirSenha, type EstadoSenha } from "./acoes";

const VAZIO: EstadoSenha = {};

function Salvar({ liberado }: { liberado: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variante="primario"
      className="w-full"
      disabled={pending || !liberado}
    >
      {pending ? "Salvando" : "Salvar senha"}
    </Button>
  );
}

export function FormularioSenha({
  precisaDoCodigo,
  fatorId,
}: {
  precisaDoCodigo: boolean;
  fatorId: string | null;
}) {
  const [estado, acao] = useActionState(definirSenha, VAZIO);
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");

  /*
    O botão só libera com as cinco regras cumpridas e a confirmação igual.
    É cortesia com quem digita, não proteção: `definirSenha` confere tudo de
    novo no servidor, porque um formulário enviado por fora não passaria por
    aqui.
  */
  const liberado = senhaCumpreAsRegras(senha) && confirmacao.length > 0 && senha === confirmacao;

  // O aviso de confirmação só aparece depois que a pessoa começou a repetir:
  // acusar "não conferem" no primeiro caractere seria ruído.
  const confirmacaoDivergente = confirmacao.length > 0 && senha !== confirmacao;

  return (
    <form action={acao} className="flex flex-col gap-4">
      {estado.erro ? <Banner tom="erro" titulo={estado.erro} /> : null}

      {precisaDoCodigo && fatorId ? (
        <>
          <input type="hidden" name="fator_id" value={fatorId} />
          <TextField
            rotulo="Código do autenticador"
            name="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            required
            ajuda="Como você já usa o aplicativo autenticador, ele confirma que é você antes da troca."
          />
        </>
      ) : null}

      <div className="flex flex-col gap-2">
        <TextField
          rotulo="Senha"
          name="senha"
          type="password"
          autoComplete="new-password"
          required
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />
        <RegrasDaSenha senha={senha} />
      </div>

      <TextField
        rotulo="Repetir senha"
        name="confirmacao"
        type="password"
        autoComplete="new-password"
        required
        value={confirmacao}
        onChange={(e) => setConfirmacao(e.target.value)}
        erro={confirmacaoDivergente ? "As duas senhas não conferem." : undefined}
      />

      <Salvar liberado={liberado} />
    </form>
  );
}
