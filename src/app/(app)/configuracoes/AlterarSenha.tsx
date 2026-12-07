"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Banner, Button, Card, TextField } from "@/components/ui";
import { RegrasDaSenha } from "@/components/auth/RegrasDaSenha";
import { senhaCumpreAsRegras } from "@/lib/senha";
import { alterarSenha, type EstadoAlterarSenha } from "./acoesSenha";

const VAZIO: EstadoAlterarSenha = {};

function Salvar({ liberado }: { liberado: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || !liberado}>
      {pending ? "Salvando" : "Salvar senha"}
    </Button>
  );
}

/**
 * Trocar a própria senha, sem passar pelo e-mail (ADM-59).
 *
 * Fechado por padrão: é uma ação rara, e um formulário de senha sempre aberto
 * na tela de Configurações seria ruído em toda visita (heurística 8).
 */
export function AlterarSenha() {
  const [estado, acao] = useActionState(alterarSenha, VAZIO);
  const [aberto, setAberto] = useState(false);
  const [atual, setAtual] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");

  /*
    Libera com a senha atual preenchida, as cinco regras cumpridas e a
    confirmação igual. Cortesia com quem digita: `alterarSenha` confere tudo
    de novo no servidor.
  */
  const liberado =
    atual.length > 0 &&
    senhaCumpreAsRegras(senha) &&
    confirmacao.length > 0 &&
    senha === confirmacao;

  const confirmacaoDivergente = confirmacao.length > 0 && senha !== confirmacao;

  if (!aberto && !estado.aviso) {
    return (
      <Card
        titulo="Senha"
        subtitulo="A senha que você usa para entrar no CRM Mantiqueira."
      >
        <Button onClick={() => setAberto(true)}>Alterar senha</Button>
      </Card>
    );
  }

  return (
    <Card
      titulo="Senha"
      subtitulo="A senha que você usa para entrar no CRM Mantiqueira."
    >
      <form action={acao} className="flex max-w-[380px] flex-col gap-4">
        {estado.erro ? <Banner tom="erro" titulo={estado.erro} /> : null}
        {estado.aviso ? <Banner tom="acento" titulo={estado.aviso} /> : null}

        {estado.aviso ? (
          <Button onClick={() => setAberto(false)}>Fechar</Button>
        ) : (
          <>
            <TextField
              rotulo="Senha atual"
              name="atual"
              type="password"
              autoComplete="current-password"
              required
              value={atual}
              onChange={(e) => setAtual(e.target.value)}
            />

            <div className="flex flex-col gap-2">
              <TextField
                rotulo="Senha nova"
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
              rotulo="Repetir a senha nova"
              name="confirmacao"
              type="password"
              autoComplete="new-password"
              required
              value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value)}
              erro={confirmacaoDivergente ? "As duas senhas não conferem." : undefined}
            />
            <div className="flex gap-2">
              <Button variante="fantasma" onClick={() => setAberto(false)}>
                Cancelar
              </Button>
              <Salvar liberado={liberado} />
            </div>
          </>
        )}
      </form>
    </Card>
  );
}
