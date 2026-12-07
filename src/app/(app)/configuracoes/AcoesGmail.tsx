"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui";
import {
  conectarMeuGmail,
  desativarMeuGmail,
  pausarMeusEnvios,
  reativarMeuGmail,
  type EstadoGmail,
} from "./acoesMeuGmail";

const VAZIO: EstadoGmail = {};

function Enviar({
  rotulo,
  enquanto,
  variante = "primario",
}: {
  rotulo: string;
  enquanto: string;
  variante?: "primario" | "secundario" | "fantasma" | "perigo";
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variante={variante} disabled={pending}>
      {pending ? enquanto : rotulo}
    </Button>
  );
}

function Erro({ estado }: { estado: EstadoGmail }) {
  if (!estado.erro) return null;
  return (
    <span role="alert" className="text-xs text-erro">
      {estado.erro}
    </span>
  );
}

/**
 * "Conectar meu Gmail" (ADM-44).
 *
 * Um botão só para os dois casos: quem nunca conectou e quem precisa
 * reconectar. O caminho é o mesmo, e o rótulo é que muda, porque "Conectar"
 * e "Reconectar" dizem coisas diferentes para quem lê (heurística 2).
 */
export function BotaoConectar({
  reconectar,
  voltarPara,
}: {
  reconectar?: boolean;
  voltarPara: string;
}) {
  const [estado, acao] = useActionState(conectarMeuGmail, VAZIO);

  return (
    <form action={acao} className="flex flex-col items-start gap-1">
      <input type="hidden" name="voltarPara" value={voltarPara} />
      <Enviar
        rotulo={reconectar ? "Reconectar Gmail" : "Conectar Gmail"}
        enquanto="Abrindo o Google"
        variante={reconectar ? "primario" : "primario"}
      />
      <Erro estado={estado} />
    </form>
  );
}

/**
 * Desativar em dois passos, como o "Remover acesso" de um aparelho.
 *
 * O aviso diz quantas sequências param, pelo número: desativar a conta é
 * ação destrutiva por consequência, e quem clica precisa ver o tamanho dela
 * antes (heurística 5).
 */
export function BotaoDesativar({
  contaId,
  sequenciasAtivas,
  email,
}: {
  contaId: string;
  sequenciasAtivas: number;
  email: string;
}) {
  const [estado, acao] = useActionState(desativarMeuGmail, VAZIO);
  const [confirmando, setConfirmando] = useState(false);

  if (!confirmando) {
    return (
      <div className="flex flex-col items-start gap-1">
        <Button variante="perigo" onClick={() => setConfirmando(true)}>
          Desativar conta
        </Button>
        <Erro estado={estado} />
      </div>
    );
  }

  return (
    <form action={acao} className="flex flex-col items-start gap-1.5">
      <input type="hidden" name="contaId" value={contaId} />
      <span className="text-xs text-texto-2">
        Desativar o envio por {email}?{" "}
        {sequenciasAtivas > 0
          ? `${sequenciasAtivas} sequência${sequenciasAtivas === 1 ? "" : "s"} ativa${sequenciasAtivas === 1 ? "" : "s"} envia${sequenciasAtivas === 1 ? "" : "m"} por esta conta e para${sequenciasAtivas === 1 ? "" : "m"} de enviar.`
          : "Nenhuma sequência ativa depende dela agora."}
      </span>
      <div className="flex gap-2">
        <Button variante="fantasma" onClick={() => setConfirmando(false)}>
          Cancelar
        </Button>
        <Enviar rotulo="Desativar conta" enquanto="Desativando" variante="perigo" />
      </div>
      <Erro estado={estado} />
    </form>
  );
}

export function BotaoReativar({ contaId }: { contaId: string }) {
  const [estado, acao] = useActionState(reativarMeuGmail, VAZIO);

  return (
    <form action={acao} className="flex flex-col items-start gap-1">
      <input type="hidden" name="contaId" value={contaId} />
      <Enviar rotulo="Reativar conta" enquanto="Reativando" variante="secundario" />
      <Erro estado={estado} />
    </form>
  );
}

/** Segura os envios de hoje, sem tirar a conta do ar. */
export function BotaoPausar({
  contaId,
  pausado,
}: {
  contaId: string;
  pausado: boolean;
}) {
  const [estado, acao] = useActionState(pausarMeusEnvios, VAZIO);

  return (
    <form action={acao} className="flex flex-col items-start gap-1">
      <input type="hidden" name="contaId" value={contaId} />
      <input type="hidden" name="pausar" value={pausado ? "0" : "1"} />
      <Enviar
        rotulo={pausado ? "Retomar envios" : "Pausar meus envios"}
        enquanto={pausado ? "Retomando" : "Pausando"}
        variante="fantasma"
      />
      <Erro estado={estado} />
    </form>
  );
}
