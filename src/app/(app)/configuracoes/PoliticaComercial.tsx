"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { politicaEmFrases } from "@/lib/molpay";
import { CALCULO_LINHA, CALCULOS_LINHA } from "@/lib/rotulos";
import type { LinhaDeNegocio, PoliticaDaLinha } from "@/lib/consultas/negocios";
import {
  salvarPolitica,
  trocarCalculoDaLinha,
  type DadosDaPolitica,
} from "./acoesProduto";
import type { EstadoAcao } from "./acoesFunil";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

/** Mesmo useAcao das outras seções de Configurações. */
function useAcao() {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);

  function rodar(acao: () => Promise<EstadoAcao>, aoTerminar?: () => void) {
    setErro(null);
    setSalvo(false);
    iniciar(async () => {
      const estado = await acao();
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      setSalvo(true);
      aoTerminar?.();
      router.refresh();
    });
  }

  return { pendente, erro, salvo, rodar };
}

function Erro({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p role="alert" className="text-[12.5px] text-erro">
      {texto}
    </p>
  );
}

/* ------------------------------------------------- Como a linha calcula */

/**
 * Trocar o cálculo da linha: Padrão ou Política molPay. Só o Super Admin, e
 * só dentro da edição da linha, porque é a decisão que mais mexe no valor de
 * todos os negócios dela de uma vez.
 *
 * A trava é do banco (`t_linha_calculo_validar`): com negócio ABERTO na
 * linha a troca é recusada, e a frase do gatilho aparece aqui. A confirmação
 * desta tela só avisa antes de tentar (heurística 5).
 */
export function TrocarCalculo({ linha }: { linha: LinhaDeNegocio }) {
  const { pendente, erro, rodar } = useAcao();
  const [calculo, setCalculo] = useState(linha.calculo);

  const mudou = calculo !== linha.calculo;
  const nomeDoCalculo =
    CALCULO_LINHA[calculo as keyof typeof CALCULO_LINHA] ?? calculo;

  return (
    <div className="flex flex-col gap-2 rounded-card border border-linha p-3">
      <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
        Como esta linha calcula
      </span>

      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <select
          value={calculo}
          onChange={(e) => setCalculo(e.target.value)}
          className={ENTRADA}
        >
          {CALCULOS_LINHA.map((c) => (
            <option key={c} value={c}>
              {CALCULO_LINHA[c]}
            </option>
          ))}
        </select>
        <Button
          variante="primario"
          className="flex-none"
          disabled={pendente || !mudou}
          onClick={() => {
            if (
              window.confirm(
                `Mudar o cálculo de "${linha.nome}" para ${nomeDoCalculo}? Os negócios desta linha passam a valer outro número. Negócio em aberto impede a troca.`,
              )
            ) {
              rodar(() => trocarCalculoDaLinha(linha.id, calculo));
            }
          }}
        >
          {pendente ? "Mudando…" : "Mudar cálculo"}
        </Button>
      </div>

      <p className="m-0 text-[12px] text-texto-suave">
        Padrão soma as únicas, doze mensais e as anuais. A Política molPay usa
        o piloto, as faixas, a devolução do setup e a comissão do adquirente.
      </p>

      <Erro texto={erro} />
    </div>
  );
}

/* ------------------------------------------------- Política comercial */

/** Os campos da política, na ordem em que a regra é contada. */
const CAMPOS: Array<[keyof DadosDaPolitica, string, string]> = [
  ["pilotoTpvAcumulado", "Piloto termina em (R$ de TPV acumulado)", "1.000.000,00"],
  ["pilotoDias", "…ou em (dias), o que vier primeiro", "180"],
  ["escalaTpvMensal", "A Escala começa acima de (R$ de TPV no mês)", "10.000.000,00"],
  ["devolucaoMeses", "O setup volta por até (meses de Escala)", "18"],
  ["devolucaoPctFatura", "…abatendo no máximo (% da fatura)", "50"],
  ["comissaoTpvPct", "Comissão do adquirente sobre o TPV (%)", "0,30"],
  ["comissaoPorRevenda", "…mais, por revenda aderida por mês (R$)", "10,00"],
  ["descontoMaxUnico", "Desconto máximo no único do Completo (R$)", "1.000,00"],
  ["adesaoPadraoPct", "Adesão esperada da carteira, sem número informado (%)", "50"],
  ["rampaPadraoMeses", "…em quantos meses de rampa", "6"],
  ["pctSplitadoPadrao", "% splitado padrão", "30"],
];

/** Campos que pedem uma frase embaixo, além do rótulo. */
const AJUDA: Partial<Record<keyof DadosDaPolitica, string>> = {
  pctSplitadoPadrao:
    "Usado quando o negócio não tem % splitado informado. Fica no padrão até termos dados de clientes reais.",
};

/**
 * Os parâmetros da política comercial da linha molPay, escritos como o
 * comercial fala.
 *
 * Salvar recalcula todos os negócios da linha, e quem faz isso é o gatilho
 * `t_linha_politica_recalcular`, no banco: esta tela grava e espera. Nenhum
 * número da política está escrito no código, nem como padrão de tela: o que
 * aparece é o que está gravado.
 */
export function PoliticaComercial({
  linhaId,
  politica,
  podeEditar,
}: {
  linhaId: string;
  politica: PoliticaDaLinha | null;
  podeEditar: boolean;
}) {
  const { pendente, erro, salvo, rodar } = useAcao();
  const [dados, setDados] = useState<DadosDaPolitica>(() => ({
    pilotoTpvAcumulado: texto(politica?.piloto_tpv_acumulado),
    pilotoDias: texto(politica?.piloto_dias),
    escalaTpvMensal: texto(politica?.escala_tpv_mensal),
    devolucaoMeses: texto(politica?.devolucao_meses),
    devolucaoPctFatura: texto(politica?.devolucao_pct_fatura),
    comissaoTpvPct: texto(politica?.comissao_tpv_pct),
    comissaoPorRevenda: texto(politica?.comissao_por_revenda),
    descontoMaxUnico: texto(politica?.desconto_max_unico),
    adesaoPadraoPct: texto(politica?.adesao_padrao_pct),
    rampaPadraoMeses: texto(politica?.rampa_padrao_meses),
    pctSplitadoPadrao: texto(politica?.pct_splitado_padrao),
  }));

  function mudar(campo: keyof DadosDaPolitica, valor: string) {
    setDados((atuais) => ({ ...atuais, [campo]: valor }));
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h4 className="m-0 text-[13px] font-semibold">Política comercial</h4>
        <p className="mt-1 text-[12px] text-texto-suave">
          É o que o banco usa para calcular a Receita Anual Potencial dos
          negócios desta linha. Salvar recalcula todos eles.
        </p>
      </div>

      {/* A regra escrita vem antes dos campos: ler é mais comum que mudar. */}
      {politica ? (
        <ul className="m-0 flex list-none flex-col gap-1 rounded-card border border-linha bg-fundo p-3 text-[12.5px] text-texto-2">
          {politicaEmFrases(politica).map((frase) => (
            <li key={frase}>{frase}</li>
          ))}
        </ul>
      ) : (
        <p className="m-0 rounded-card border border-dashed border-linha px-3 py-3 text-[12.5px] text-texto-suave">
          Esta linha ainda não tem política gravada. Preencha e salve para
          criar.
        </p>
      )}

      {podeEditar ? (
        <>
          <div className="grid gap-2 md:grid-cols-2">
            {CAMPOS.map(([campo, rotulo, exemplo]) => (
              <label
                key={campo}
                className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave"
              >
                {rotulo}
                <input
                  value={dados[campo]}
                  onChange={(e) => mudar(campo, e.target.value)}
                  inputMode="decimal"
                  placeholder={exemplo}
                  className={cn(ENTRADA, "tabular-nums")}
                />
                {AJUDA[campo] ? (
                  <span className="text-[12px] text-texto-suave">{AJUDA[campo]}</span>
                ) : null}
              </label>
            ))}
          </div>

          <Erro texto={erro} />

          <div className="flex flex-wrap items-center justify-end gap-3">
            {salvo && !pendente ? (
              <span className="text-[12px] text-sucesso">
                Salvo. Os negócios desta linha foram recalculados.
              </span>
            ) : null}
            <Button
              variante="primario"
              disabled={pendente}
              onClick={() => rodar(() => salvarPolitica(linhaId, dados))}
            >
              {pendente ? "Salvando…" : "Salvar política"}
            </Button>
          </div>
        </>
      ) : (
        <p className="m-0 text-[12px] text-texto-suave">
          Seu perfil vê a política sem editar.
        </p>
      )}
    </div>
  );
}

/** Campo vazio quando ainda não há política: o placeholder é que orienta. */
function texto(valor: number | null | undefined): string {
  return valor == null ? "" : String(valor);
}
