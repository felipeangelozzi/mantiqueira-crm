"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import type { AcaoDaProposta } from "@/lib/proposta";
import {
  aprovarProposta,
  cancelarProposta,
  devolverProposta,
  enviarParaAprovacao,
  marcarComoEnviada,
  novaVersao,
  registrarAceite,
  registrarRecusa,
  type EstadoProposta,
} from "../acoes";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

export interface AcoesDaPropostaProps {
  propostaId: string;
  status: string;
  acoes: AcaoDaProposta[];
  motivos: { id: string; nome: string; exige_observacao: boolean }[];
  temItens: boolean;
}

/**
 * As ações da proposta, por status e papel (ADM-36, seção 3). Toda ação que
 * muda o status pede confirmação: elas não têm desfazer, e o banco recusa
 * voltar atrás.
 *
 * Quem decide o que cada status permite é `acoesDaProposta`, espelho das
 * funções do banco. Aqui só desenhamos o que ela liberou.
 */
export function AcoesDaProposta({
  propostaId,
  status,
  acoes,
  motivos,
  temItens,
}: AcoesDaPropostaProps) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [pedindo, setPedindo] = useState<"devolver" | "recusar" | null>(null);

  function rodar(acao: () => Promise<EstadoProposta>, irPara?: (id: string) => string) {
    setErro(null);
    iniciar(async () => {
      const estado = await acao();
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      setPedindo(null);
      if (irPara && estado.id) router.push(irPara(estado.id));
      else router.refresh();
    });
  }

  function confirmarE(pergunta: string, acao: () => Promise<EstadoProposta>) {
    if (!window.confirm(pergunta)) return;
    rodar(acao);
  }

  const tem = (acao: AcaoDaProposta) => acoes.includes(acao);

  return (
    <section className="flex flex-col gap-2 rounded-card border border-linha bg-superficie px-4 py-4">
      <h2 className="m-0 text-[13.5px] font-semibold">O que fazer agora</h2>

      {/* Quem não é admin acompanha: a proposta está com quem aprova. */}
      {status === "aguardando_aprovacao" && !tem("aprovar") ? (
        <p className="m-0 text-[12.5px] text-texto-suave">
          Aguardando aprovação de um admin.
        </p>
      ) : null}

      {status === "aceita" ? (
        <p className="m-0 text-[12.5px] text-texto-suave">
          Proposta aceita. O negócio foi para a etapa de Ganho.
        </p>
      ) : null}

      {status === "cancelada" ? (
        <p className="m-0 text-[12.5px] text-texto-suave">
          Proposta cancelada. Gere uma nova pelo negócio, se precisar.
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        {tem("enviar_aprovacao") ? (
          <Button
            variante="primario"
            disabled={pendente || !temItens}
            title={
              temItens ? undefined : "A proposta precisa de pelo menos um produto."
            }
            onClick={() =>
              confirmarE(
                "Enviar esta proposta para aprovação? Ela deixa de ser editável até um admin aprovar ou devolver.",
                () => enviarParaAprovacao(propostaId),
              )
            }
          >
            Enviar para aprovação
          </Button>
        ) : null}

        {tem("aprovar") ? (
          <Button
            variante="primario"
            disabled={pendente}
            onClick={() =>
              confirmarE(
                "Aprovar esta proposta? Depois de aprovada ela não muda mais: qualquer ajuste vira uma nova versão.",
                () => aprovarProposta(propostaId),
              )
            }
          >
            Aprovar
          </Button>
        ) : null}

        {tem("devolver") ? (
          <Button disabled={pendente} onClick={() => setPedindo("devolver")}>
            Devolver para rascunho
          </Button>
        ) : null}

        {tem("marcar_enviada") ? (
          <Button
            variante="primario"
            disabled={pendente}
            onClick={() =>
              confirmarE(
                "Marcar esta proposta como enviada ao cliente?",
                () => marcarComoEnviada(propostaId),
              )
            }
          >
            Marcar como enviada
          </Button>
        ) : null}

        {tem("aceitar") ? (
          <Button
            variante="primario"
            disabled={pendente}
            onClick={() =>
              confirmarE(
                "Registrar que o cliente aceitou? O negócio vai para a etapa de Ganho do funil. " +
                  "Os produtos e valores do negócio serão substituídos pelos desta proposta.",
                () => registrarAceite(propostaId),
              )
            }
          >
            Cliente aceitou
          </Button>
        ) : null}

        {tem("recusar") ? (
          <Button disabled={pendente} onClick={() => setPedindo("recusar")}>
            Cliente recusou
          </Button>
        ) : null}

        {tem("nova_versao") ? (
          <Button
            disabled={pendente}
            onClick={() =>
              confirmarE(
                "Criar uma nova versão desta proposta? A nova nasce como rascunho, com tudo copiado.",
                () => novaVersao(propostaId),
              )
            }
          >
            Nova versão
          </Button>
        ) : null}

        {/* A etapa B traz o PDF e o envio pelo Gmail (ADM-36, seção 5). */}
        {status === "aprovada" || status === "enviada" ? (
          <div className="flex flex-col gap-2 border-t border-linha pt-2">
            <Button disabled title="Disponível na próxima etapa">
              Baixar PDF
            </Button>
            <Button disabled title="Disponível na próxima etapa">
              Enviar por e-mail
            </Button>
            <p className="m-0 text-[11.5px] text-texto-suave">
              Disponível na próxima etapa.
            </p>
          </div>
        ) : null}

        {tem("cancelar") ? (
          <Button
            variante="perigo"
            disabled={pendente}
            className="mt-1"
            onClick={() =>
              confirmarE(
                "Cancelar esta proposta? Ela sai do fluxo e não volta.",
                () => cancelarProposta(propostaId),
              )
            }
          >
            Cancelar proposta
          </Button>
        ) : null}
      </div>

      {pedindo === "devolver" ? (
        <Devolver
          pendente={pendente}
          aoCancelar={() => setPedindo(null)}
          aoDevolver={(comentario) =>
            rodar(() => devolverProposta(propostaId, comentario))
          }
        />
      ) : null}

      {pedindo === "recusar" ? (
        <Recusar
          motivos={motivos}
          pendente={pendente}
          aoCancelar={() => setPedindo(null)}
          aoRecusar={(mover, motivoId, observacao) =>
            rodar(() => registrarRecusa(propostaId, mover, motivoId, observacao))
          }
        />
      ) : null}

      {erro ? (
        <p role="alert" className="m-0 text-[12.5px] text-erro">
          {erro}
        </p>
      ) : null}
    </section>
  );
}

/** Devolver pede o motivo: é ele que diz ao autor o que corrigir. */
function Devolver({
  pendente,
  aoCancelar,
  aoDevolver,
}: {
  pendente: boolean;
  aoCancelar: () => void;
  aoDevolver: (comentario: string) => void;
}) {
  const [comentario, setComentario] = useState("");

  return (
    <div className="mt-1 flex flex-col gap-2 rounded-card border border-linha p-3">
      <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
        O que precisa mudar
        <textarea
          rows={3}
          value={comentario}
          autoFocus
          onChange={(e) => setComentario(e.target.value)}
          placeholder="O desconto do item 2 passou do limite."
          className="w-full resize-y rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento"
        />
      </label>
      <div className="flex justify-end gap-2">
        <Button onClick={aoCancelar} disabled={pendente}>
          Cancelar
        </Button>
        <Button
          variante="primario"
          disabled={pendente || !comentario.trim()}
          onClick={() => aoDevolver(comentario)}
        >
          {pendente ? "Devolvendo…" : "Devolver"}
        </Button>
      </div>
    </div>
  );
}

/**
 * Recusa. Mover o negócio para Perdido é escolha de quem registra, e aí o
 * motivo vem junto, como na mudança de etapa pelo kanban.
 */
function Recusar({
  motivos,
  pendente,
  aoCancelar,
  aoRecusar,
}: {
  motivos: { id: string; nome: string; exige_observacao: boolean }[];
  pendente: boolean;
  aoCancelar: () => void;
  aoRecusar: (mover: boolean, motivoId: string | null, observacao: string) => void;
}) {
  const [mover, setMover] = useState(true);
  const [motivoId, setMotivoId] = useState("");
  const [observacao, setObservacao] = useState("");

  const motivo = motivos.find((m) => m.id === motivoId);
  const faltaObs = !!motivo?.exige_observacao && !observacao.trim();

  return (
    <div className="mt-1 flex flex-col gap-2 rounded-card border border-linha p-3">
      <label className="flex items-start gap-2 text-[12.5px] text-texto-2">
        <input
          type="checkbox"
          checked={mover}
          onChange={(e) => setMover(e.target.checked)}
          className="mt-0.5 size-4 cursor-pointer"
        />
        Mover o negócio para Perdido
      </label>

      {mover ? (
        <>
          <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
            Motivo da perda
            <select
              value={motivoId}
              onChange={(e) => setMotivoId(e.target.value)}
              className={ENTRADA}
            >
              <option value="">Escolha o motivo</option>
              {motivos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
            {`Observação${motivo?.exige_observacao ? "" : " (opcional)"}`}
            <textarea
              rows={2}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              className="w-full resize-y rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento"
            />
          </label>
        </>
      ) : (
        <p className="m-0 text-[12px] text-texto-suave">
          A proposta fica como recusada e o negócio continua onde está.
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button onClick={aoCancelar} disabled={pendente}>
          Cancelar
        </Button>
        <Button
          variante="primario"
          disabled={pendente || (mover && (!motivoId || faltaObs))}
          onClick={() => aoRecusar(mover, motivoId || null, observacao)}
        >
          {pendente ? "Registrando…" : "Registrar recusa"}
        </Button>
      </div>
    </div>
  );
}
