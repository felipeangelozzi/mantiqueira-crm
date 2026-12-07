"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Card, EmptyState, StatusBadge } from "@/components/ui";
import { formatarData } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import {
  DICA_RAP,
  FORMATOS_PROPOSTA,
  FORMATO_PROPOSTA,
  SIGLA_RAP,
  STATUS_PROPOSTA,
  rotuloDe,
} from "@/lib/rotulos";
import type { PropostaDaLista } from "@/lib/consultas/propostas";
import { gerarProposta } from "../../propostas/acoes";

export interface BlocoPropostasProps {
  negocioId: string;
  propostas: PropostaDaLista[];
  /** Sem produto não há o que propor: o banco recusa, e a tela explica. */
  temProdutos: boolean;
}

/**
 * As propostas do negócio (ADM-36). A proposta nasce aqui: "Gerar proposta"
 * copia produtos, cobranças e condições padrão e abre o rascunho.
 *
 * A Receita Anual Potencial aparece neste bloco, que é interno. No PDF
 * que vai ao cliente ela nunca entra.
 */
export function BlocoPropostas({
  negocioId,
  propostas,
  temProdutos,
}: BlocoPropostasProps) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [escolhendo, setEscolhendo] = useState(false);
  const [formato, setFormato] = useState<string>("completa");

  function gerar() {
    setErro(null);
    iniciar(async () => {
      const estado = await gerarProposta(negocioId, formato);
      if (estado.erro || !estado.id) {
        setErro(estado.erro ?? "Não foi possível gerar a proposta.");
        return;
      }
      setEscolhendo(false);
      router.push(`/propostas/${estado.id}`);
    });
  }

  return (
    <Card
      titulo={`Propostas ${propostas.length}`}
      acao={
        <Button
          icone="mais"
          disabled={!temProdutos || pendente}
          title={
            temProdutos
              ? undefined
              : "Adicione produtos ao negócio antes de gerar a proposta."
          }
          onClick={() => setEscolhendo((v) => !v)}
        >
          Gerar proposta
        </Button>
      }
      semPadding
    >
      <div className="border-t border-linha">
        {!temProdutos ? (
          <p className="m-0 px-5 py-3 text-[12.5px] text-texto-suave">
            Adicione produtos ao negócio antes de gerar a proposta: é deles que
            saem os valores e o texto.
          </p>
        ) : null}

        {escolhendo && temProdutos ? (
          <div className="flex flex-col gap-2 border-b border-linha px-5 py-3.5">
            <span className="text-[12.5px] text-texto-suave">
              Formato da proposta
            </span>
            <div className="flex flex-wrap gap-1.5">
              {FORMATOS_PROPOSTA.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={formato === f}
                  onClick={() => setFormato(f)}
                  className={
                    formato === f
                      ? "inline-flex h-toque cursor-pointer items-center rounded-full border border-acento bg-acento-fundo px-3.5 text-[12.5px] font-semibold text-acento md:h-8"
                      : "inline-flex h-toque cursor-pointer items-center rounded-full border border-linha bg-superficie px-3.5 text-[12.5px] font-semibold text-texto-2 hover:bg-superficie-2 md:h-8"
                  }
                >
                  {FORMATO_PROPOSTA[f]}
                </button>
              ))}
            </div>
            <p className="m-0 text-[12px] text-texto-suave">
              {formato === "completa"
                ? "Capa, Sobre a Mantiqueira, solução por produto, investimento, condições e próximos passos."
                : "Uma ou duas páginas: solução resumida, investimento e condições."}
            </p>

            {erro ? (
              <p role="alert" className="m-0 text-[12.5px] text-erro">
                {erro}
              </p>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button onClick={() => setEscolhendo(false)} disabled={pendente}>
                Cancelar
              </Button>
              <Button variante="primario" disabled={pendente} onClick={gerar}>
                {pendente ? "Gerando…" : "Gerar rascunho"}
              </Button>
            </div>
          </div>
        ) : null}

        {propostas.length === 0 ? (
          <EmptyState
            icone={null}
            titulo="Nenhuma proposta ainda"
            texto="A proposta copia os produtos e as cobranças deste negócio."
          />
        ) : (
          <ul className="m-0 flex list-none flex-col divide-y divide-linha p-0">
            {propostas.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/propostas/${p.id}`}
                  className="flex flex-col gap-1.5 px-5 py-3.5 no-underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold tabular-nums text-texto">
                      {p.numero_versao}
                    </span>
                    <span
                      title={DICA_RAP}
                      className="flex-none text-[12.5px] tabular-nums text-texto-2"
                    >
                      {formatarMoeda(p.rap)} de {SIGLA_RAP}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Selo status={p.status} />
                    <span className="text-xs text-texto-suave">
                      {rotuloDe(FORMATO_PROPOSTA, p.formato, "")}
                    </span>
                    {p.vencida ? (
                      <span className="text-xs font-semibold text-erro">Vencida</span>
                    ) : null}
                  </div>

                  <span className="text-[12px] tabular-nums text-texto-suave">
                    {formatarMoeda(p.total_unico)} único ·{" "}
                    {formatarMoeda(p.total_mensal)}/mês
                    {p.criado_em ? ` · ${formatarData(p.criado_em)}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

function Selo({ status }: { status: string | null }) {
  const item =
    status && status in STATUS_PROPOSTA
      ? STATUS_PROPOSTA[status as keyof typeof STATUS_PROPOSTA]
      : null;
  if (!item) return null;
  return <StatusBadge tom={item.tom}>{item.rotulo}</StatusBadge>;
}
