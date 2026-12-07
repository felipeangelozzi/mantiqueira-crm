"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Card, EmptyState, Icone } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatarMoeda, lerMoeda } from "@/lib/dinheiro";
import {
  calcularValoresDoNegocio,
  cobrancaPendente,
  resumoDaCobranca,
  valorDaCobranca,
  valorEmTexto,
} from "@/lib/produto";
import { DICA_RAP, ROTULO_VALOR } from "@/lib/rotulos";
import type { PoliticaDaLinha } from "@/lib/molpay";
import type { CobrancaDoItem, ItemComProduto } from "@/lib/consultas/negocios";
import {
  removerCobrancaDoNegocio,
  salvarCobrancaDoNegocio,
} from "../acoesCobrancas";

const ENTRADA =
  "h-[34px] w-full rounded-controle border border-linha bg-fundo px-2.5 text-[13px] tabular-nums text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

/** O que a tela guarda de uma cobrança enquanto a pessoa digita. */
interface Digitado {
  valor: string;
  volumeMensal: string;
  quantidade: string;
}

function comoDigitado(cobranca: CobrancaDoItem): Digitado {
  return {
    valor: String(cobranca.valor),
    // Vazio é "ainda não informei", que é diferente de zero.
    volumeMensal:
      cobranca.volume_mensal_estimado == null
        ? ""
        : String(cobranca.volume_mensal_estimado),
    quantidade: cobranca.quantidade == null ? "" : String(cobranca.quantidade),
  };
}

export interface BlocoProdutosProps {
  negocioId: string;
  itens: ItemComProduto[];
  /** Valor de catálogo por `produto_cobranca_id`, a referência do desconto. */
  valoresDoCatalogo: Record<string, number>;
  /** Receita anual potencial que o banco gravou, para comparar com a
   * prévia da tela. No banco a coluna é `rap`. */
  rapGravada: number;
  /**
   * A política comercial da linha molPay, quando o negócio tem uma. É de
   * onde sai o marco da Escala; null em negócio de cálculo padrão.
   */
  politica?: PoliticaDaLinha | null;
}

/**
 * Produtos do negócio e as cobranças que o banco copiou do catálogo quando
 * cada um entrou (ADM-39). Daqui o comercial ajusta o valor, que é onde entra
 * o desconto, informa o volume mensal estimado do percentual e a quantidade
 * do por unidade, ou tira uma cobrança desta proposta.
 *
 * Quem soma é o banco, a cada mudança. A prévia abaixo só mostra o que vai
 * acontecer quando as mudanças forem salvas.
 */
export function BlocoProdutos({
  negocioId,
  itens,
  valoresDoCatalogo,
  rapGravada,
  politica,
}: BlocoProdutosProps) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [digitados, setDigitados] = useState<Record<string, Digitado>>({});

  function valorDe(cobranca: CobrancaDoItem): Digitado {
    return digitados[cobranca.id] ?? comoDigitado(cobranca);
  }

  function mudar(cobranca: CobrancaDoItem, campo: keyof Digitado, valor: string) {
    setDigitados((atuais) => ({
      ...atuais,
      [cobranca.id]: {
        ...(atuais[cobranca.id] ?? comoDigitado(cobranca)),
        [campo]: valor,
      },
    }));
  }

  /** As cobranças que mudaram e ainda não foram para o banco. */
  const mudadas = itens
    .flatMap((i) => i.cobrancas)
    .filter((c) => {
      const digitado = digitados[c.id];
      if (!digitado) return false;
      const original = comoDigitado(c);
      return (
        digitado.valor !== original.valor ||
        digitado.volumeMensal !== original.volumeMensal ||
        digitado.quantidade !== original.quantidade
      );
    });

  /*
    Prévia com o que está na tela agora, espelho do cálculo do banco.

    A cobrança da faixa Escala fica de fora: ela não vale todo mês, e quem
    sabe em quais meses ela entra é `simular_rap`, com as premissas de TPV.
    Somá-la aqui como se fosse mensalidade daria um número que o banco nunca
    vai gravar.
  */
  const previa = calcularValoresDoNegocio(
    itens.map((item) => ({
      quantidade: item.quantidade,
      cobrancas: item.cobrancas.filter((c) => c.faixa !== "escala").map((c) => {
        const digitado = valorDe(c);
        return {
          forma: c.forma,
          frequencia: c.frequencia,
          valor: lerMoeda(digitado.valor),
          volume_mensal_estimado: digitado.volumeMensal.trim()
            ? lerMoeda(digitado.volumeMensal)
            : null,
          quantidade: digitado.quantidade.trim() ? lerMoeda(digitado.quantidade) : null,
        };
      }),
    })),
  );

  function salvar() {
    if (!mudadas.length) return;
    setErro(null);

    iniciar(async () => {
      for (const cobranca of mudadas) {
        const estado = await salvarCobrancaDoNegocio(
          cobranca.id,
          negocioId,
          valorDe(cobranca),
        );
        if (estado.erro) {
          setErro(estado.erro);
          return;
        }
      }
      setDigitados({});
      router.refresh();
    });
  }

  function tirar(cobranca: CobrancaDoItem) {
    if (
      !window.confirm(
        `Tirar "${resumoDaCobranca(cobranca)}" deste negócio? O catálogo não muda.`,
      )
    ) {
      return;
    }

    setErro(null);
    iniciar(async () => {
      const estado = await removerCobrancaDoNegocio(cobranca.id, negocioId);
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      router.refresh();
    });
  }

  return (
    <Card
      titulo={`Produtos e cobranças ${itens.length}`}
      subtitulo="As cobranças vêm do catálogo. O valor aqui é o deste negócio."
      semPadding
    >
      {itens.length === 0 ? (
        <EmptyState
          icone={null}
          titulo="Nenhum produto neste negócio"
          texto="Use Editar para escolher os produtos. As cobranças vêm junto."
        />
      ) : (
        <div className="border-t border-linha">
          <ul className="m-0 flex list-none flex-col divide-y divide-linha p-0">
            {itens.map((item) => (
              <li key={item.id} className="flex flex-col gap-2 px-5 py-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[13px] font-semibold">{item.produto_nome}</span>
                  <span className="flex-none text-[12.5px] tabular-nums text-texto-suave">
                    {item.quantidade}x
                  </span>
                </div>

                {item.cobrancas.length === 0 ? (
                  <p className="m-0 text-[12.5px] text-atencao">
                    Este produto não tinha cobrança no catálogo quando entrou, e
                    por isso não soma nada.
                  </p>
                ) : (
                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {item.cobrancas.map((cobranca) => (
                      <LinhaCobranca
                        key={cobranca.id}
                        cobranca={cobranca}
                        quantidadeDoItem={item.quantidade}
                        digitado={valorDe(cobranca)}
                        valorDeCatalogo={
                          cobranca.produto_cobranca_id
                            ? valoresDoCatalogo[cobranca.produto_cobranca_id]
                            : undefined
                        }
                        pendenteDeAcao={pendente}
                        politica={politica}
                        aoMudar={(campo, valor) => mudar(cobranca, campo, valor)}
                        aoTirar={() => tirar(cobranca)}
                      />
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linha px-5 py-3">
            <div className="text-[12.5px] tabular-nums text-texto-suave">
              {mudadas.length ? (
                <>
                  Prévia com o que está na tela:{" "}
                  <span className="font-semibold text-texto-2">
                    {formatarMoeda(previa.rap)}
                  </span>{" "}
                  de faturamento anual potencial. Salve para o negócio mudar.
                </>
              ) : (
                <>
                  <span title={DICA_RAP}>{ROTULO_VALOR.rap}</span> do negócio:{" "}
                  <span className="font-semibold text-texto-2">
                    {formatarMoeda(rapGravada)}
                  </span>
                </>
              )}
            </div>

            <Button
              variante="primario"
              disabled={pendente || mudadas.length === 0}
              onClick={salvar}
            >
              {pendente ? "Salvando…" : "Salvar cobranças"}
            </Button>
          </div>

          {erro ? (
            <p role="alert" className="px-5 pb-3 text-[12.5px] text-erro">
              {erro}
            </p>
          ) : null}
        </div>
      )}
    </Card>
  );
}

function LinhaCobranca({
  cobranca,
  quantidadeDoItem,
  digitado,
  valorDeCatalogo,
  pendenteDeAcao,
  politica,
  aoMudar,
  aoTirar,
}: {
  cobranca: CobrancaDoItem;
  quantidadeDoItem: number;
  digitado: Digitado;
  valorDeCatalogo?: number;
  pendenteDeAcao: boolean;
  politica?: PoliticaDaLinha | null;
  aoMudar: (campo: keyof Digitado, valor: string) => void;
  aoTirar: () => void;
}) {
  /*
    Cobrança da faixa Escala: ela NÃO tem volume para informar.

    Quem calcula o TPV dela é a RAP, a partir das premissas do negócio, e só
    nos meses em que o negócio está na Escala. Pedir "volume mensal
    estimado" aqui seria pedir à mão um número que o banco já calcula, e o
    cartão ficava em alerta amarelo para sempre, porque o campo nunca seria
    preenchido.
  */
  const ehEscala = cobranca.faixa === "escala";
  const ehPercentual = cobranca.forma === "percentual";
  const ehPorUnidade = cobranca.forma === "por_unidade";

  const comoEsta = {
    forma: cobranca.forma,
    frequencia: cobranca.frequencia,
    valor: lerMoeda(digitado.valor),
    unidade: cobranca.unidade,
    descricao: cobranca.descricao,
    volume_mensal_estimado: digitado.volumeMensal.trim()
      ? lerMoeda(digitado.volumeMensal)
      : null,
    quantidade: digitado.quantidade.trim() ? lerMoeda(digitado.quantidade) : null,
  };

  // Na Escala não há pendência possível: não há campo a preencher.
  const pendente = !ehEscala && cobrancaPendente(comoEsta);
  const emReais = valorDaCobranca(comoEsta, quantidadeDoItem);

  // Desconto: o valor deste negócio abaixo do que o catálogo pede.
  const comDesconto =
    valorDeCatalogo != null && lerMoeda(digitado.valor) !== valorDeCatalogo;

  return (
    <li
      className={cn(
        "flex flex-col gap-2 rounded-card border px-3 py-2.5",
        pendente ? "border-atencao" : "border-linha",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 text-[12.5px] tabular-nums text-texto-2">
          {resumoDaCobranca(cobranca)}
        </span>
        <button
          type="button"
          aria-label={`Tirar ${resumoDaCobranca(cobranca)}`}
          onClick={aoTirar}
          disabled={pendenteDeAcao}
          className="inline-flex size-7 flex-none cursor-pointer items-center justify-center rounded-sm text-texto-suave hover:bg-superficie-2"
        >
          <Icone nome="fechar" tamanho={13} />
        </button>
      </div>

      <div className="grid gap-2 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-[12px] text-texto-suave">
          {ehPercentual ? "Percentual (%)" : "Valor (R$)"}
          <input
            value={digitado.valor}
            onChange={(e) => aoMudar("valor", e.target.value)}
            inputMode="decimal"
            className={ENTRADA}
          />
          {valorDeCatalogo != null ? (
            <span className={cn("tabular-nums", comDesconto && "text-texto-2")}>
              catálogo:{" "}
              {valorEmTexto({
                forma: cobranca.forma,
                frequencia: cobranca.frequencia,
                valor: valorDeCatalogo,
                unidade: cobranca.unidade,
              })}
            </span>
          ) : null}
        </label>

        {ehPercentual && !ehEscala ? (
          <label className="flex flex-col gap-1 text-[12px] text-texto-suave">
            Volume mensal estimado (R$)
            <input
              value={digitado.volumeMensal}
              onChange={(e) => aoMudar("volumeMensal", e.target.value)}
              inputMode="decimal"
              placeholder="0,00"
              className={ENTRADA}
            />
          </label>
        ) : null}

        {ehPorUnidade ? (
          <label className="flex flex-col gap-1 text-[12px] text-texto-suave">
            Quantidade de {cobranca.unidade?.trim() || "unidades"}
            <input
              value={digitado.quantidade}
              onChange={(e) => aoMudar("quantidade", e.target.value)}
              inputMode="decimal"
              placeholder="0"
              className={ENTRADA}
            />
          </label>
        ) : null}
      </div>

      {ehEscala ? (
        <p className="m-0 text-[12px] text-texto-suave">
          Calculado pela {ROTULO_VALOR.rap.toLowerCase()} a partir das premissas
          de TPV, só nos meses em que o negócio está na faixa Escala
          {politica
            ? ` (acima de ${formatarMoeda(politica.escala_tpv_mensal)} de TPV por mês)`
            : ""}
          .
        </p>
      ) : pendente ? (
        <p className="m-0 text-[12px] font-semibold text-atencao">
          {ehPercentual
            ? "Informe o volume para calcular"
            : "Informe a quantidade para calcular"}
        </p>
      ) : (
        <p className="m-0 text-[12px] tabular-nums text-texto-suave">
          {formatarMoeda(emReais)}{" "}
          {cobranca.frequencia === "unica"
            ? "uma vez"
            : cobranca.frequencia === "mensal"
              ? "por mês"
              : "por ano"}
        </p>
      )}
    </li>
  );
}
