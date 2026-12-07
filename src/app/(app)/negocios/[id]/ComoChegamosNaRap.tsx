"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Button, Tag } from "@/components/ui";
import { BotaoExportar } from "@/components/listas/Ordem";
import { cn } from "@/lib/cn";
import { formatarMoeda, lerMoeda } from "@/lib/dinheiro";
import {
  contaDaComissao,
  premissasParaSimular,
  totaisDaSimulacao,
  type MesSimulado,
  type PoliticaDaLinha,
  type PremissasDigitadas,
} from "@/lib/molpay";
import {
  FAIXA_SIMULACAO,
  ORIGEM_PREMISSA,
  ORIGENS_PREMISSA,
  ROTULO_VALOR,
  SIGLA_RAP,
  rotuloDe,
} from "@/lib/rotulos";
import type { PremissasDoNegocio } from "@/lib/consultas/negocios";
import { salvarPremissasDoNegocio, simular } from "../acoesPremissas";

const ENTRADA =
  "h-[34px] w-full rounded-controle border border-linha bg-fundo px-2.5 text-[13px] tabular-nums text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

/**
 * Quanto a tela espera a pessoa parar de digitar antes de pedir a simulação
 * ao banco. 400 ms é o combinado do escopo: curto o bastante para parecer ao
 * vivo, longo o bastante para não mandar uma consulta por tecla.
 */
const ESPERA_MS = 400;

function texto(valor: number | null | undefined): string {
  return valor == null ? "" : String(valor);
}

export interface ComoChegamosNaRapProps {
  negocioId: string;
  negocioTitulo: string;
  politica: PoliticaDaLinha;
  premissas: PremissasDoNegocio | null;
  /** Os 12 meses como estão gravados hoje, para o popup abrir já preenchido. */
  inicial: MesSimulado[];
  podeEditar: boolean;
  aoFechar: () => void;
}

/**
 * "Como chegamos na RAP": a memória de cálculo da Receita Anual Potencial
 * molPay, mês a mês.
 *
 * Quem calcula é o banco, sempre. Cada tecla dispara `simular_rap` com as
 * premissas da tela, sem gravar nada; o rodapé só SOMA as colunas que
 * vieram. Nenhuma conta da política é refeita aqui, e nenhum número dela
 * está escrito no código: piloto, faixas e comissão vêm de `linha_politica`.
 *
 * Gravar é um ato separado, no botão: enquanto a pessoa não salvar, o
 * negócio continua valendo o que valia.
 */
export function ComoChegamosNaRap({
  negocioId,
  negocioTitulo,
  politica,
  premissas,
  inicial,
  podeEditar,
  aoFechar,
}: ComoChegamosNaRapProps) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [simulando, setSimulando] = useState(false);
  const [meses, setMeses] = useState<MesSimulado[]>(inicial);

  const [digitadas, setDigitadas] = useState<PremissasDigitadas>({
    revendasCarteira: texto(premissas?.revendas_carteira),
    ticketMedioMensal: texto(premissas?.ticket_medio_mensal),
    pctSplitado: texto(premissas?.pct_splitado),
    pctAdesao: texto(premissas?.pct_adesao),
    mesesRampa: texto(premissas?.meses_rampa),
  });
  const [observacao, setObservacao] = useState(premissas?.observacao ?? "");

  /** A simulação em curso, para a resposta atrasada não sobrescrever a nova. */
  const pedido = useRef(0);

  const simularAgora = useCallback(
    async (valores: PremissasDigitadas) => {
      const meu = pedido.current + 1;
      pedido.current = meu;
      setSimulando(true);

      const resposta = await simular(
        negocioId,
        premissasParaSimular(valores, lerMoeda),
      );

      // Chegou atrasada: a pessoa já digitou de novo.
      if (pedido.current !== meu) return;
      setMeses(resposta.meses);
      setSimulando(false);
    },
    [negocioId],
  );

  // Recalcula ao vivo, 400 ms depois da última tecla.
  useEffect(() => {
    const id = setTimeout(() => void simularAgora(digitadas), ESPERA_MS);
    return () => clearTimeout(id);
  }, [digitadas, simularAgora]);

  // Esc fecha, como nos outros diálogos do sistema.
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape" && !pendente) aoFechar();
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aoFechar, pendente]);

  function mudar(campo: keyof PremissasDigitadas, valor: string) {
    setDigitadas((atuais) => ({ ...atuais, [campo]: valor }));
  }

  const totais = totaisDaSimulacao(meses);

  /** Vazio quer dizer "use o padrão da linha", que é diferente de zero. */
  function opcional(valor: string): number | null {
    return valor.trim() ? lerMoeda(valor) : null;
  }

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const estado = await salvarPremissasDoNegocio(negocioId, {
        revendasCarteira: opcional(digitadas.revendasCarteira),
        ticketMedioMensal: opcional(digitadas.ticketMedioMensal),
        pctSplitado: opcional(digitadas.pctSplitado),
        pctAdesao: opcional(digitadas.pctAdesao),
        mesesRampa: opcional(digitadas.mesesRampa),
        // Quem digita aqui é a pessoa: a origem é "informado". O dossiê grava
        // pelo MCP, com origem própria.
        origem: "informado",
        observacao,
      });

      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      router.refresh();
      aoFechar();
    });
  }

  /** O Excel leva o que está na tela, com as premissas simuladas na URL. */
  const linkDoExcel = `/negocios/${negocioId}/rap/exportar?${new URLSearchParams(
    Object.fromEntries(
      Object.entries(premissasParaSimular(digitadas, lerMoeda)).map(([k, v]) => [
        k,
        String(v),
      ]),
    ),
  ).toString()}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Como chegamos na ${SIGLA_RAP} de ${negocioTitulo}`}
      className="fixed inset-0 z-modal flex items-end justify-center overflow-y-auto bg-espaco-profundo/70 p-0 md:items-start md:p-4"
    >
      <div className="flex w-full max-w-[940px] flex-col gap-4 rounded-t-painel border border-linha bg-superficie p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] md:my-6 md:rounded-card md:pb-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="m-0 text-[15px] font-semibold">
              Como chegamos na {SIGLA_RAP}
            </h2>
            <p className="mt-1 text-[12.5px] text-texto-suave">
              Doze meses do negócio pela política comercial molPay. Mudar as
              premissas aqui recalcula na hora e não grava nada.
            </p>
          </div>
          <Button somenteIcone icone="fechar" aria-label="Fechar" onClick={aoFechar} />
        </div>

        {/* ------------------------------------------------- Premissas */}
        <section className="flex flex-col gap-2 rounded-card border border-linha bg-fundo p-3">
          <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
            Premissas de TPV
          </span>

          <div className="grid gap-2 md:grid-cols-5">
            <Campo rotulo="Revendas da carteira">
              <input
                value={digitadas.revendasCarteira}
                onChange={(e) => mudar("revendasCarteira", e.target.value)}
                inputMode="numeric"
                placeholder="0"
                className={ENTRADA}
              />
            </Campo>
            <Campo rotulo="Ticket médio mensal (R$)">
              <input
                value={digitadas.ticketMedioMensal}
                onChange={(e) => mudar("ticketMedioMensal", e.target.value)}
                inputMode="decimal"
                placeholder="0,00"
                className={ENTRADA}
              />
            </Campo>
            {/* Vazio não é zero: vale o padrão da linha, e o placeholder diz
                qual é, como já acontece com adesão e rampa. */}
            <Campo rotulo="% splitado">
              <input
                value={digitadas.pctSplitado}
                onChange={(e) => mudar("pctSplitado", e.target.value)}
                inputMode="decimal"
                placeholder={String(politica.pct_splitado_padrao)}
                className={ENTRADA}
              />
            </Campo>
            {/* O padrão da linha vai no placeholder: vazio não é zero, é
                "use o que a política diz". */}
            <Campo rotulo="% de adesão esperada">
              <input
                value={digitadas.pctAdesao}
                onChange={(e) => mudar("pctAdesao", e.target.value)}
                inputMode="decimal"
                placeholder={String(politica.adesao_padrao_pct)}
                className={ENTRADA}
              />
            </Campo>
            <Campo rotulo="Meses até a adesão completa">
              <input
                value={digitadas.mesesRampa}
                onChange={(e) => mudar("mesesRampa", e.target.value)}
                inputMode="numeric"
                placeholder={String(politica.rampa_padrao_meses)}
                className={ENTRADA}
              />
            </Campo>
          </div>

          <Campo rotulo="Observação">
            <input
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="De onde veio o número, o que ficou combinado"
              className={cn(ENTRADA, "tabular-nums-none")}
            />
          </Campo>

          <p className="m-0 text-[12px] text-texto-suave">
            Sem número em % splitado, adesão e rampa, a conta usa o padrão da
            linha: {politica.pct_splitado_padrao}% splitado,{" "}
            {politica.adesao_padrao_pct}% de adesão em{" "}
            {politica.rampa_padrao_meses} meses.
          </p>
        </section>

        {/* ------------------------------------------------ Doze meses */}
        <TabelaDosMeses meses={meses} simulando={simulando} />

        {/* ---------------------------------------------------- Totais */}
        <section className="flex flex-wrap items-end justify-between gap-4 rounded-card border border-acento bg-acento-fundo px-4 py-3">
          <div className="flex flex-wrap items-end gap-5">
            <Total rotulo={ROTULO_VALOR.rapCliente} valor={totais.cliente} />
            <Total rotulo={ROTULO_VALOR.rapAdquirente} valor={totais.adquirente} />
            <Total rotulo={SIGLA_RAP} valor={totais.rap} destaque />
          </div>
          <p className="m-0 max-w-[420px] text-[12px] text-acento">
            {contaDaComissao(politica)}.
          </p>
        </section>

        {erro ? (
          <p role="alert" className="m-0 text-[12.5px] text-erro">
            {erro}
          </p>
        ) : null}

        {/* ---------------------------------------------------- Ações */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BotaoExportar href={linkDoExcel} desabilitado={meses.length === 0} />

          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={pendente} onClick={aoFechar}>
              Fechar sem salvar
            </Button>
            {podeEditar ? (
              <Button variante="primario" disabled={pendente} onClick={salvar}>
                {pendente ? "Salvando…" : "Salvar premissas"}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function Campo({
  rotulo,
  children,
}: {
  rotulo: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1 text-[12px] text-texto-suave">
      {rotulo}
      {children}
    </label>
  );
}

function Total({
  rotulo,
  valor,
  destaque,
}: {
  rotulo: string;
  valor: number;
  destaque?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="t-rotulo text-acento">{rotulo}</span>
      <span
        className={cn(
          "tabular-nums font-semibold text-acento",
          destaque ? "text-2xl" : "text-lg",
        )}
      >
        {formatarMoeda(valor)}
      </span>
    </div>
  );
}

/* ------------------------------------------------------ Os doze meses */

const COLUNAS = [
  "Mês",
  "Revendas aderidas",
  "TPV total",
  "TPV splitado",
  "Faixa",
  "Único",
  "Mensalidade",
  "Abatimento",
  "Receita do cliente",
  "Comissão do adquirente",
  "Total",
] as const;

function TabelaDosMeses({
  meses,
  simulando,
}: {
  meses: MesSimulado[];
  simulando: boolean;
}) {
  if (meses.length === 0) {
    return (
      <p className="m-0 rounded-card border border-dashed border-linha px-4 py-6 text-center text-[12.5px] text-texto-suave">
        Sem premissas de TPV não há o que simular. Preencha as revendas da
        carteira e o ticket médio mensal.
      </p>
    );
  }

  return (
    <div
      className={cn(
        "overflow-x-auto rounded-card border border-linha",
        simulando && "opacity-60",
      )}
      aria-busy={simulando}
    >
      <table className="w-full border-collapse text-[12.5px]">
        <thead>
          <tr className="border-b border-linha bg-superficie-2 text-left">
            {COLUNAS.map((coluna) => (
              <th
                key={coluna}
                scope="col"
                className="whitespace-nowrap px-2.5 py-2 font-semibold text-texto-suave"
              >
                {coluna}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {meses.map((m) => (
            <tr key={m.mes} className="border-b border-linha last:border-b-0">
              <td className="px-2.5 py-1.5 tabular-nums">{m.mes}</td>
              <td className="px-2.5 py-1.5 tabular-nums">{m.revendas_aderidas}</td>
              <td className="px-2.5 py-1.5 tabular-nums">{formatarMoeda(m.tpv_total)}</td>
              <td className="px-2.5 py-1.5 tabular-nums">
                {formatarMoeda(m.tpv_splitado)}
              </td>
              <td className="px-2.5 py-1.5">
                <Tag variante={m.faixa === "escala" ? "padrao" : "contorno"}>
                  {rotuloDe(FAIXA_SIMULACAO, m.faixa, m.faixa)}
                </Tag>
              </td>
              <td className="px-2.5 py-1.5 tabular-nums">{formatarMoeda(m.unico)}</td>
              <td className="px-2.5 py-1.5 tabular-nums">
                {formatarMoeda(m.mensalidade)}
              </td>
              <td className="px-2.5 py-1.5 tabular-nums text-texto-suave">
                {m.abatimento > 0 ? `− ${formatarMoeda(m.abatimento)}` : "—"}
              </td>
              <td className="px-2.5 py-1.5 tabular-nums">
                {formatarMoeda(m.receita_cliente)}
              </td>
              <td className="px-2.5 py-1.5 tabular-nums">
                {formatarMoeda(m.comissao_adquirente)}
              </td>
              <td className="px-2.5 py-1.5 font-semibold tabular-nums">
                {formatarMoeda(m.total_mes)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A origem gravada, em texto, para o bloco do negócio reaproveitar. */
export function origemEmTexto(origem: string | null | undefined): string {
  return rotuloDe(ORIGEM_PREMISSA, origem, ORIGEM_PREMISSA[ORIGENS_PREMISSA[0]]);
}
