"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Avatar, Button, Card, Tag } from "@/components/ui";
import { formatarRelativo } from "@/lib/datas";
import { nomeCompleto } from "@/lib/rotulos";
import { limparTrecho } from "@/lib/trecho";
import type { RespostaParaTratar } from "@/lib/consultas/hoje";
import type { Etapa, Funil, MotivoPerda, Produto } from "@/lib/consultas/negocios";
import { FormularioNegocio } from "../../negocios/FormularioNegocio";
import { descadastrarContato, marcarComoTratado } from "./acoes";

/** O que o atalho "Criar negócio" precisa para abrir o formulário. */
export interface DadosDoNegocioNoHoje {
  funis: Funil[];
  etapas: Etapa[];
  produtos: Produto[];
  produtosSemCobranca: string[];
  /** Linhas que calculam pela política molPay (30/10/2026). */
  linhasMolpay: string[];
  motivos: MotivoPerda[];
  responsaveis: { id: string; nome: string }[];
  meuId: string | null;
  /** Empresa de cada contato, por id do contato. */
  empresaPorContato: Record<string, { id: string; nome: string }>;
}

function Linha({
  resposta,
  negocio,
}: {
  resposta: RespostaParaTratar;
  negocio: DadosDoNegocioNoHoje;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  const nome = nomeCompleto(resposta) || resposta.email || "Sem nome";
  const lugar = [resposta.empresa, [resposta.cidade, resposta.uf].filter(Boolean).join(", ")]
    .filter(Boolean)
    .join(" · ");

  function tratar() {
    if (!resposta.id) return;
    iniciar(async () => {
      const estado = await marcarComoTratado(resposta.id as string);
      setErro(estado.erro ?? null);
      if (!estado.erro) router.refresh();
    });
  }

  /** Para quem respondeu pedindo para sair: vale para todas as sequências. */
  function descadastrar() {
    if (!resposta.contato_id) return;
    if (
      !window.confirm(
        `Descadastrar ${nome}? Ele não recebe mais nenhum e-mail de nenhuma sequência.`,
      )
    ) {
      return;
    }
    iniciar(async () => {
      const estado = await descadastrarContato(resposta.contato_id as string);
      setErro(estado.erro ?? null);
      if (!estado.erro) router.refresh();
    });
  }

  return (
    <li className="flex gap-3 border-b border-linha py-4 last:border-b-0">
      <Avatar nome={nome} />

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{nome}</span>
          {resposta.automatica ? <Tag>Resposta automática</Tag> : null}
        </div>

        {lugar ? (
          <span className="text-[12.5px] text-texto-suave">{lugar}</span>
        ) : null}

        {/* Limpa também o que já estava gravado antes da correção. */}
        {resposta.trecho ? (
          <p className="text-[13px] italic text-texto-2">
            “{limparTrecho(resposta.trecho)}”
          </p>
        ) : null}

        <span className="text-[12px] text-texto-suave">
          Respondeu na etapa {resposta.etapa ?? "—"} · {resposta.sequencia ?? "—"} ·{" "}
          {formatarRelativo(resposta.ocorrido_em)}
        </span>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {resposta.gmail_thread_id ? (
            <a
              href={`https://mail.google.com/mail/u/0/#all/${resposta.gmail_thread_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-toque items-center gap-1.5 rounded-controle border border-linha bg-superficie px-3 text-[12.5px] font-semibold text-texto-2 no-underline hover:bg-superficie-2 md:h-controle"
            >
              Abrir no Gmail
            </a>
          ) : null}
          <Button
            variante="fantasma"
            tamanho="toque"
            className="md:h-controle"
            disabled={pendente}
            onClick={tratar}
          >
            {pendente ? "Marcando…" : "Marcar como tratado"}
          </Button>
          <Button
            variante="fantasma"
            tamanho="toque"
            className="md:h-controle"
            disabled={pendente}
            onClick={descadastrar}
          >
            Descadastrar
          </Button>
          {/* Quem respondeu é quem está quente: o negócio nasce daqui. */}
          {resposta.contato_id ? (
            <FormularioNegocio
              funis={negocio.funis}
              etapas={negocio.etapas}
              produtos={negocio.produtos}
              produtosSemCobranca={negocio.produtosSemCobranca}
              linhasMolpay={negocio.linhasMolpay}
              motivos={negocio.motivos}
              responsaveis={negocio.responsaveis}
              meuId={negocio.meuId}
              rotuloBotao="Criar negócio"
              varianteBotao="secundario"
              className="h-toque md:h-controle"
              iniciais={{
                titulo: resposta.empresa ?? nome,
                contatoId: resposta.contato_id,
                contatoNome: nome,
                empresaId: negocio.empresaPorContato[resposta.contato_id]?.id ?? null,
                empresaNome:
                  negocio.empresaPorContato[resposta.contato_id]?.nome ??
                  resposta.empresa ??
                  null,
                funilId: negocio.funis[0]?.id,
              }}
            />
          ) : null}
          {erro ? (
            <span role="alert" className="text-[12px] text-erro">
              {erro}
            </span>
          ) : null}
        </div>
      </div>
    </li>
  );
}

export function PrecisaAcao({
  respostas,
  negocio,
}: {
  respostas: RespostaParaTratar[];
  negocio: DadosDoNegocioNoHoje;
}) {
  if (!respostas.length) return null;

  return (
    <Card
      titulo="Precisa de ação"
      subtitulo={`${respostas.length} respondeu. A sequência de quem responde para sozinha. Responda pelo Gmail. Tarefas não entram aqui: elas ficam na seção Tarefas.`}
      destaque
    >
      <ul className="flex flex-col">
        {respostas.map((r) => (
          <Linha
            key={r.id ?? `${r.contato_id}-${r.ocorrido_em}`}
            resposta={r}
            negocio={negocio}
          />
        ))}
      </ul>
    </Card>
  );
}
