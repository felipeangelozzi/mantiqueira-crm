"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Avatar,
  Button,
  EmptyState,
  Icone,
  Menu,
  Tag,
  type ItemDoMenu,
} from "@/components/ui";
import { formatarDataCurta, formatarDataHora, formatarRelativo } from "@/lib/datas";
import { MAX_POR_COLUNA, montarFunil, type ColunaDoFunil } from "@/lib/sequencia";
import { limparTrecho } from "@/lib/trecho";
import type {
  InscricaoDaConsulta,
  RespostaDaInscricao,
} from "@/lib/consultas/sequencias";
import { pausarInscricoes, retomarInscricoes, tirarDaSequencia } from "../acoes";
import { descadastrarContato } from "../painel/acoes";

export interface FunilProps {
  sequenciaId: string;
  etapas: { assunto: string; tipo_envio: string }[];
  linhas: InscricaoDaConsulta[];
  respostas: Record<string, RespostaDaInscricao>;
  /** Endereço da visão Lista, com os filtros atuais. */
  hrefDaLista: string;
}

export function Funil({
  sequenciaId,
  etapas,
  linhas,
  respostas,
  hrefDaLista,
}: FunilProps) {
  const respondidoEm = Object.fromEntries(
    Object.entries(respostas).map(([id, r]) => [id, r.ocorrido_em]),
  );

  const colunas = montarFunil(etapas, linhas, respondidoEm);
  const totalNoFunil = colunas.reduce((soma, c) => soma + c.total, 0);

  if (totalNoFunil === 0) {
    return (
      <div className="overflow-hidden rounded-card border border-linha bg-superficie">
        <EmptyState
          icone="enviar"
          titulo="Ninguém recebeu e-mail desta sequência ainda"
          texto="Assim que o primeiro toque sair, os contatos aparecem aqui, um em cada coluna."
          acao={
            <Button href={hrefDaLista} variante="secundario">
              Ver na Lista
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div
      className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2"
      aria-label="Funil da sequência"
    >
      {colunas.map((coluna) => (
        <Coluna
          key={coluna.chave}
          coluna={coluna}
          sequenciaId={sequenciaId}
          respostas={respostas}
          hrefDaLista={hrefDaLista}
        />
      ))}
    </div>
  );
}

function Coluna({
  coluna,
  sequenciaId,
  respostas,
  hrefDaLista,
}: {
  coluna: ColunaDoFunil<InscricaoDaConsulta>;
  sequenciaId: string;
  respostas: Record<string, RespostaDaInscricao>;
  hrefDaLista: string;
}) {
  return (
    <section
      aria-label={coluna.titulo}
      className="flex w-[300px] flex-none snap-start flex-col rounded-card border border-linha bg-fundo"
    >
      <header className="flex items-start justify-between gap-2 border-b border-linha px-3 py-2.5">
        <h3 className="min-w-0 text-[12.5px] font-semibold">
          <span className="block truncate" title={coluna.titulo}>
            {coluna.titulo}
          </span>
        </h3>
        <span className="flex-none rounded-full border border-linha px-2 text-[12px] tabular-nums text-texto-2">
          {coluna.total}
        </span>
      </header>

      <div className="flex max-h-[62dvh] flex-col gap-2 overflow-y-auto p-2">
        {coluna.cartoes.length === 0 ? (
          <p className="px-2 py-6 text-center text-[12.5px] text-texto-suave">
            {coluna.chave === "erro"
              ? "Nenhum erro"
              : coluna.chave === "respondeu"
                ? "Ninguém respondeu ainda"
                : "Ninguém neste toque"}
          </p>
        ) : null}

        {coluna.cartoes.map((inscricao) => (
          <Cartao
            key={inscricao.id}
            inscricao={inscricao}
            coluna={coluna}
            resposta={respostas[inscricao.id] ?? null}
            sequenciaId={sequenciaId}
          />
        ))}

        {coluna.total > MAX_POR_COLUNA ? (
          <Button href={hrefDaLista} variante="fantasma">
            Ver todos na Lista ({coluna.total})
          </Button>
        ) : null}
      </div>
    </section>
  );
}

function Cartao({
  inscricao,
  coluna,
  resposta,
  sequenciaId,
}: {
  inscricao: InscricaoDaConsulta;
  coluna: ColunaDoFunil<InscricaoDaConsulta>;
  resposta: RespostaDaInscricao | null;
  sequenciaId: string;
}) {
  /*
    O erro do menu mora aqui, e não dentro dele. Antes era um `p absolute`
    pendurado no botão "⋯", e a coluna do funil rola: qualquer `absolute` ali
    era recortado junto com o menu. No fluxo do cartão ele sempre aparece.
  */
  const [erro, setErro] = useState<string | null>(null);

  return (
    <article className="rounded-card border border-linha bg-superficie p-2.5">
      <div className="flex items-start gap-2">
        <Avatar nome={inscricao.nome} tamanho="sm" />

        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold">{inscricao.nome}</p>
          <p className="truncate text-[12px] text-texto-suave">
            {inscricao.empresa ?? "Sem empresa"}
          </p>
        </div>

        <MenuDoCartao
          inscricao={inscricao}
          sequenciaId={sequenciaId}
          respondeu={coluna.chave === "respondeu"}
          aoErro={setErro}
        />
      </div>

      {erro ? (
        <p role="alert" className="mt-2 text-[11.5px] text-erro">
          {erro}
        </p>
      ) : null}

      <div className="mt-2 flex flex-col gap-1 text-[12px] text-texto-2">
        {coluna.chave === "erro" ? (
          <p className="text-erro">
            {inscricao.motivo_encerramento ??
              "E-mail voltou. Corrija o endereço ou tire da sequência."}
          </p>
        ) : coluna.chave === "respondeu" ? (
          <>
            {/* Limpa também o que já estava gravado antes da correção. */}
            {resposta?.trecho ? (
              <p className="line-clamp-3 italic text-texto-2">
                “{limparTrecho(resposta.trecho)}”
              </p>
            ) : null}
            <p className="text-texto-suave">
              na etapa {resposta?.etapa ?? inscricao.passo_atual} ·{" "}
              {formatarRelativo(resposta?.ocorrido_em ?? inscricao.ultimo_envio_em)}
            </p>
          </>
        ) : (
          <>
            {inscricao.ultimo_envio_em ? (
              <p>Recebeu em {formatarDataHora(inscricao.ultimo_envio_em)}</p>
            ) : null}
            <p className="text-texto-suave">
              {coluna.ultima && inscricao.status === "concluida"
                ? "Último toque"
                : inscricao.proximo_envio_em
                  ? `Próximo toque: ${formatarDataCurta(inscricao.proximo_envio_em)}`
                  : "Sem próximo toque"}
            </p>
          </>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {inscricao.status === "pausada" ? <Tag>Pausado</Tag> : null}
        {coluna.ultima && inscricao.status === "concluida" ? (
          <Tag variante="contorno">Concluiu</Tag>
        ) : null}
        {resposta?.automatica && coluna.chave === "respondeu" ? (
          <Tag>Resposta automática</Tag>
        ) : null}
      </div>
    </article>
  );
}

/** Ações do cartão. Sem arrastar: o funil é só leitura. */
function MenuDoCartao({
  inscricao,
  sequenciaId,
  respondeu,
  aoErro,
}: {
  inscricao: InscricaoDaConsulta;
  sequenciaId: string;
  /** Na coluna Respondeu o menu oferece descadastrar quem pediu para sair. */
  respondeu?: boolean;
  /** O cartão mostra o erro; aqui dentro ele seria recortado pela coluna. */
  aoErro: (erro: string | null) => void;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();

  const encerrada = ["respondeu", "concluida", "cancelada", "descadastrou"].includes(
    inscricao.status,
  );

  function rodar(acao: () => Promise<{ erro?: string }>) {
    iniciar(async () => {
      const estado = await acao();
      aoErro(estado.erro ?? null);
      if (!estado.erro) router.refresh();
    });
  }

  function tirar() {
    if (!window.confirm(`Tirar ${inscricao.nome} desta sequência? Ele para de receber.`)) {
      return;
    }
    rodar(() => tirarDaSequencia(sequenciaId, inscricao.id));
  }

  /** Vale para todas as sequências, não só esta. */
  function descadastrar() {
    if (
      !window.confirm(
        `Descadastrar ${inscricao.nome}? Ele não recebe mais nenhum e-mail de nenhuma sequência.`,
      )
    ) {
      return;
    }
    rodar(() => descadastrarContato(inscricao.contato_id));
  }

  const itens: ItemDoMenu[] = [
    inscricao.gmail_thread_id
      ? {
          chave: "gmail",
          href: `https://mail.google.com/mail/u/0/#all/${inscricao.gmail_thread_id}`,
          externo: true,
          conteudo: (
            <>
              <Icone nome="externo" tamanho={13} />
              Abrir conversa no Gmail
            </>
          ),
        }
      : {
          chave: "sem-gmail",
          aviso: true,
          conteudo: "Sem conversa no Gmail ainda",
        },
  ];

  if (inscricao.status === "ativa") {
    itens.push({
      chave: "pausar",
      conteudo: "Pausar",
      aoEscolher: () => rodar(() => pausarInscricoes(sequenciaId, [inscricao.id])),
    });
  }
  if (inscricao.status === "pausada") {
    itens.push({
      chave: "retomar",
      conteudo: "Retomar",
      aoEscolher: () => rodar(() => retomarInscricoes(sequenciaId, [inscricao.id])),
    });
  }
  if (!encerrada) {
    itens.push({
      chave: "tirar",
      conteudo: "Tirar da sequência",
      perigo: true,
      aoEscolher: tirar,
    });
  }
  if (respondeu) {
    itens.push({
      chave: "descadastrar",
      conteudo: "Descadastrar",
      perigo: true,
      aoEscolher: descadastrar,
    });
  }

  return (
    <div className="flex-none">
      <Menu
        titulo={`Ações de ${inscricao.nome}`}
        largura={230}
        itens={itens}
        gatilho={(p) => (
          <button
            {...p}
            type="button"
            aria-label={`Ações de ${inscricao.nome}`}
            disabled={pendente}
            /* 44 px no dedo, 28 no computador: o alvo de toque mínimo do
               HANDOFF valia para a barra, não para este botão. */
            className="flex h-toque w-toque cursor-pointer items-center justify-center rounded-sm text-texto-suave hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-acento md:size-7"
          >
            <span aria-hidden="true">⋯</span>
          </button>
        )}
      />
    </div>
  );
}

