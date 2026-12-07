"use client";

import { useState } from "react";
import { Button, Card } from "@/components/ui";
import { formatarMoeda } from "@/lib/dinheiro";
import { formatarPorcentagem } from "@/lib/produto";
import type { MesSimulado, PoliticaDaLinha } from "@/lib/molpay";
import { ORIGEM_PREMISSA, SIGLA_RAP, rotuloDe } from "@/lib/rotulos";
import type { PremissasDoNegocio } from "@/lib/consultas/negocios";
import { ComoChegamosNaRap } from "./ComoChegamosNaRap";

export interface BlocoPremissasProps {
  negocioId: string;
  negocioTitulo: string;
  politica: PoliticaDaLinha;
  premissas: PremissasDoNegocio | null;
  /** Os 12 meses como estão gravados, para o popup abrir já preenchido. */
  simulacao: MesSimulado[];
  podeEditar: boolean;
}

/**
 * Premissas de TPV do negócio, só nos negócios com produto molPay.
 *
 * O bloco é LEITURA. Quem grava é o popup "Como chegamos na RAP", e só ele:
 * dois lugares gravando a mesma coisa viram duas regras na primeira correção,
 * como já aconteceu com o estágio da empresa e o funil (BIBLIA.md, seção 10,
 * 14/10/2026). Aqui ficam o número e o caminho para mudá-lo.
 */
export function BlocoPremissas({
  negocioId,
  negocioTitulo,
  politica,
  premissas,
  simulacao,
  podeEditar,
}: BlocoPremissasProps) {
  const [aberto, setAberto] = useState(false);

  const linhas: Array<[string, string]> = [
    ["Revendas da carteira", inteiro(premissas?.revendas_carteira)],
    ["Ticket médio mensal por revenda", dinheiro(premissas?.ticket_medio_mensal)],
    [
      "% splitado",
      porcentagem(premissas?.pct_splitado, politica.pct_splitado_padrao),
    ],
    [
      "% de adesão esperada",
      porcentagem(premissas?.pct_adesao, politica.adesao_padrao_pct),
    ],
    [
      "Meses até a adesão completa",
      premissas?.meses_rampa == null
        ? `${politica.rampa_padrao_meses} (padrão da linha)`
        : String(premissas.meses_rampa),
    ],
    [
      "Origem",
      premissas ? rotuloDe(ORIGEM_PREMISSA, premissas.origem, "—") : "—",
    ],
  ];

  return (
    <>
      <Card
        titulo="Premissas de TPV"
        subtitulo="É daqui que sai a Receita Anual Potencial deste negócio."
        acao={
          <Button onClick={() => setAberto(true)}>
            Como chegamos na {SIGLA_RAP}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <dl className="m-0 grid gap-x-6 gap-y-1 md:grid-cols-2">
            {linhas.map(([rotulo, valor]) => (
              <div
                key={rotulo}
                className="flex items-baseline justify-between gap-3 border-b border-linha py-1.5 last:border-b-0"
              >
                <dt className="text-[12.5px] text-texto-suave">{rotulo}</dt>
                <dd className="m-0 text-[13px] tabular-nums text-texto">{valor}</dd>
              </div>
            ))}
          </dl>

          {/* A observação é onde o dossiê escreve a conta que fez e as
              fontes de onde tirou os números (ADM-71). */}
          {premissas?.observacao ? (
            <div className="flex flex-col gap-1 rounded-card border border-linha bg-fundo px-3 py-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
                Observação
              </span>
              <p className="m-0 text-[12.5px] text-texto-2">{premissas.observacao}</p>
            </div>
          ) : null}

          <p className="m-0 text-[12px] text-texto-suave">
            {podeEditar
              ? `Para mudar as premissas, abra "Como chegamos na ${SIGLA_RAP}": lá dá para simular antes de salvar.`
              : "Seu perfil vê as premissas sem editar."}
          </p>
        </div>
      </Card>

      {aberto ? (
        <ComoChegamosNaRap
          negocioId={negocioId}
          negocioTitulo={negocioTitulo}
          politica={politica}
          premissas={premissas}
          inicial={simulacao}
          podeEditar={podeEditar}
          aoFechar={() => setAberto(false)}
        />
      ) : null}
    </>
  );
}

function inteiro(valor: number | null | undefined): string {
  return valor == null ? "Não informado" : String(valor);
}

function dinheiro(valor: number | null | undefined): string {
  return valor == null ? "Não informado" : formatarMoeda(valor);
}

/** Sem número informado, a conta usa o padrão da linha: a tela diz isso. */
function porcentagem(
  valor: number | null | undefined,
  padrao?: number,
): string {
  if (valor != null) return formatarPorcentagem(valor);
  if (padrao != null) return `${formatarPorcentagem(padrao)} (padrão da linha)`;
  return "Não informado";
}
