"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Button,
  Card,
  EmailQualityBadge,
  EmptyState,
  Segmented,
  StatusBadge,
  Tag,
  ToqueMeter,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { ordenarFila, rotuloDoAviso } from "@/lib/motor";
import { type QualidadeEmail } from "@/lib/rotulos";
import type { ItemDaFila } from "@/lib/consultas/hoje";
import { marcarItem } from "./acoes";
import { VerEmail } from "./VerEmail";

const COLUNAS = "grid-cols-[32px_1.8fr_130px_1.3fr_110px_1.6fr_110px] gap-3";

/** Quem assina o e-mail de uma sequência. */
export interface RemetenteDaSequencia {
  remetente: string;
  assinatura: string;
}

export interface FilaDoDiaProps {
  itens: ItemDaFila[];
  /**
   * Remetente e assinatura POR SEQUÊNCIA (ADM-44).
   *
   * Antes eram dois textos só, da única conta do sistema. Com um Gmail por
   * comercial, a mesma fila mistura sequências de contas diferentes, e um
   * remetente fixo mostraria no "Ver e-mail" um e-mail que vai sair assinado
   * por outra pessoa. A prévia tem de dizer a verdade: é ela que o Felipe
   * olha antes de marcar um contato.
   */
  remetentePorSequencia: Record<string, RemetenteDaSequencia>;
}

type Aba = "todos" | "aviso" | "erro";

const SEM_CONTA: RemetenteDaSequencia = {
  remetente: "Sem conta de envio",
  assinatura: "Mantiqueira Estética Tech",
};

export function FilaDoDia({ itens, remetentePorSequencia }: FilaDoDiaProps) {
  const router = useRouter();
  const [aba, setAba] = useState<Aba>("todos");
  const [aberto, setAberto] = useState<ItemDaFila | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [, iniciar] = useTransition();

  // Quem tem aviso aparece primeiro: é o que espera decisão.
  const ordenados = ordenarFila(itens);
  const comAviso = ordenados.filter((i) => (i.avisos ?? []).length > 0);
  const comErro = ordenados.filter((i) => i.status === "erro");

  const visiveis =
    aba === "aviso" ? comAviso : aba === "erro" ? comErro : ordenados;

  function alternar(item: ItemDaFila) {
    if (!item.id) return;
    iniciar(async () => {
      const estado = await marcarItem(item.id as string, !item.marcado);
      setErro(estado.erro ?? null);
      if (!estado.erro) router.refresh();
    });
  }

  if (!itens.length) {
    return (
      <Card titulo="Fila do dia">
        <EmptyState
          icone="relogio"
          titulo="Nada para enviar hoje"
          texto="Ative uma sequência para uma lista."
          acao={
            <Button href="/sequencias" variante="secundario">
              Ver sequências
            </Button>
          }
        />
      </Card>
    );
  }

  const paraEnviar = itens.filter(
    (i) => i.status === "pendente" && i.marcado,
  ).length;
  const aguardando = itens.filter(
    (i) => i.status === "pendente" && !i.marcado,
  ).length;

  return (
    <>
      <Card
        titulo="Fila do dia"
        subtitulo={`${paraEnviar} sai${paraEnviar === 1 ? "" : "em"} na janela, um por vez${aguardando ? ` · ${aguardando} aguardando sua confirmação` : ""}`}
        acao={
          <Segmented
            rotulo="Filtrar a fila"
            valor={aba}
            onChange={(v) => setAba(v as Aba)}
            opcoes={[
              { valor: "todos", rotulo: "Todos", contagem: itens.length },
              { valor: "aviso", rotulo: "Com aviso", contagem: comAviso.length },
              { valor: "erro", rotulo: "Erros", contagem: comErro.length },
            ]}
          />
        }
        semPadding
      >
        {erro ? (
          <p role="alert" className="px-5 pt-3 text-[12.5px] text-erro">
            {erro}
          </p>
        ) : null}

        {visiveis.length === 0 ? (
          <EmptyState
            icone="check"
            titulo={aba === "erro" ? "Nenhum erro na fila" : "Nenhum aviso na fila"}
            texto="Tudo certo por aqui."
          />
        ) : (
          <>
            {/* Computador: tabela. */}
            <div className="hidden overflow-x-auto md:block">
              <div className="min-w-[1020px]">
                <div
                  className={`grid ${COLUNAS} border-b border-linha px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}
                >
                  <div>Enviar</div>
                  <div>Contato</div>
                  <div>E-mail</div>
                  <div>Sequência</div>
                  <div>Etapa</div>
                  <div>Toque</div>
                  <div className="sr-only">Ações</div>
                </div>

                {visiveis.map((item) => (
                  <LinhaDaFila
                    key={item.id}
                    item={item}
                    aoAlternar={() => alternar(item)}
                    aoVer={() => setAberto(item)}
                  />
                ))}
              </div>
            </div>

            {/* Celular: cartões. */}
            <ul className="divide-y divide-linha md:hidden">
              {visiveis.map((item) => (
                <li key={item.id} className="flex gap-1 px-4 py-3.5">
                  {/*
                    Marcar quem sai é a ação desta tela, e a caixinha nativa
                    tem uns 13 px. O rótulo em volta leva o alvo a 44 px sem
                    engordar o desenho (ADM-74).
                  */}
                  <label className="-ml-2 flex h-toque w-toque flex-none cursor-pointer items-start justify-center pt-3">
                    <input
                      type="checkbox"
                      className="size-4 accent-acento"
                      aria-label={`Enviar para ${item.nome ?? item.email ?? "contato"}`}
                      checked={!!item.marcado}
                      disabled={item.status !== "pendente"}
                      onChange={() => alternar(item)}
                    />
                  </label>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="font-semibold">
                      {item.nome ?? item.email ?? "Sem nome"}
                    </span>
                    <span className="text-[12.5px] text-texto-suave">
                      {item.empresa ?? "Sem empresa"} · {item.sequencia}
                    </span>
                    <ToqueMeter
                      atual={item.etapa ?? 0}
                      total={Number(item.total_etapas ?? 0)}
                    />
                    <Avisos item={item} />
                    <Button
                      variante="secundario"
                      tamanho="toque"
                      className="w-full"
                      onClick={() => setAberto(item)}
                    >
                      Ver e-mail
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        <p className="border-t border-linha px-5 py-3 text-[12px] text-texto-suave">
          Quem tem aviso só sai se você marcar. Desmarque qualquer contato para
          segurar o envio.
        </p>
      </Card>

      {aberto ? (
        <VerEmail
          item={aberto}
          assinatura={
            (aberto.sequencia_id
              ? remetentePorSequencia[aberto.sequencia_id]
              : null
            )?.assinatura ?? SEM_CONTA.assinatura
          }
          remetente={
            (aberto.sequencia_id
              ? remetentePorSequencia[aberto.sequencia_id]
              : null
            )?.remetente ?? SEM_CONTA.remetente
          }
          aoFechar={() => setAberto(null)}
        />
      ) : null}
    </>
  );
}

function Avisos({ item }: { item: ItemDaFila }) {
  const avisos = item.avisos ?? [];
  // Quem tem aviso entrou desmarcado: o convite a decidir fica junto da Tag.
  const esperandoDecisao =
    avisos.length > 0 && item.status === "pendente" && !item.marcado;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {item.status === "erro" ? (
        <StatusBadge tom="erro">
          {item.erro ?? "E-mail voltou. Corrija o endereço ou tire da sequência."}
        </StatusBadge>
      ) : null}
      {avisos.map((aviso) => (
        <Tag key={aviso}>{rotuloDoAviso(aviso)}</Tag>
      ))}
      {esperandoDecisao ? (
        <span className="text-[12px] text-texto-suave">
          Marque para enviar mesmo assim
        </span>
      ) : null}
    </div>
  );
}

function LinhaDaFila({
  item,
  aoAlternar,
  aoVer,
}: {
  item: ItemDaFila;
  aoAlternar: () => void;
  aoVer: () => void;
}) {
  // Enviado, enviando ou com erro: não dá mais para mudar de ideia.
  const travado = item.status !== "pendente";
  const assunto =
    item.tipo_envio === "resposta"
      ? `Re: ${item.assunto_anterior ?? ""}`.trim()
      : (item.assunto_etapa ?? "");

  return (
    <div
      className={cn(
        `grid ${COLUNAS} min-h-16 items-center border-b border-linha px-5 py-2.5`,
        item.status === "erro" && "bg-erro-fundo/30",
      )}
    >
      <div>
        <input
          type="checkbox"
          aria-label={`Enviar para ${item.nome ?? item.email ?? "contato"}`}
          checked={!!item.marcado}
          disabled={travado}
          onChange={aoAlternar}
        />
      </div>

      <div className="min-w-0">
        <div className="truncate font-semibold">
          {item.nome ?? item.email ?? "Sem nome"}
        </div>
        <div className="truncate text-xs text-texto-suave">
          {[item.empresa, [item.cidade, item.uf].filter(Boolean).join(" · ")]
            .filter(Boolean)
            .join(" · ") || "Sem empresa"}
        </div>
      </div>

      <div>
        <EmailQualityBadge
          qualidade={(item.qualidade_email ?? "nao_avaliado") as QualidadeEmail}
        />
      </div>

      <div className="truncate text-[12.5px] text-texto-2">{item.sequencia}</div>

      <div>
        <ToqueMeter atual={item.etapa ?? 0} total={Number(item.total_etapas ?? 0)} />
      </div>

      <div className="min-w-0">
        <div className="truncate text-[12.5px] text-texto-2">{assunto}</div>
        <Avisos item={item} />
      </div>

      <div className="justify-self-end">
        <Button variante="fantasma" onClick={aoVer}>
          Ver e-mail
        </Button>
      </div>
    </div>
  );
}
