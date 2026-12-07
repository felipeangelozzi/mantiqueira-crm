"use client";

import { useState, type ReactNode } from "react";
import { Button, FolhaInferior, PopoverEmbutido } from "@/components/ui";
import { cn } from "@/lib/cn";

export interface BarraDeFiltrosProps {
  /** Quantos filtros estão ligados. Vai na contagem do botão. */
  quantos: number;
  /**
   * Quantas linhas a consulta devolveu com os filtros de agora. Vai no
   * "Ver resultados (n)". Omita quando a tela não souber o total.
   */
  resultados?: number;
  /** Nome do que está sendo listado, no plural: "negócios", "tarefas". */
  nome: string;
  /**
   * Busca e ordenação: ficam fora da folha, sempre visíveis. São o que se
   * usa a cada consulta, e esconder os dois atrás de um botão custaria um
   * toque a mais em toda busca (Fitts).
   */
  sempreVisivel?: ReactNode;
  /** Os filtros. Em linha no computador, dentro da folha no celular. */
  children: ReactNode;
  /**
   * Como os filtros saem no computador. "linha" os põe ao lado da busca;
   * "bloco" os põe numa faixa abaixo dela, para quem usa grade própria
   * (Tarefas e Propostas têm `grid md:grid-cols-4`, que não cabe numa linha).
   */
  disposicao?: "linha" | "bloco";
  /** Nome da região para o leitor de tela: "Filtros das tarefas". */
  rotulo?: string;
  /** Tira todos os filtros de uma vez. Some quando não há nenhum ligado. */
  aoLimpar?: () => void;
  /** Etiquetas do que está filtrando, abaixo da barra. */
  etiquetas?: ReactNode;
  className?: string;
}

/**
 * Barra de filtros das consultas, no mesmo formato em toda tela.
 *
 * No computador os filtros saem em linha, como sempre foram. No celular eles
 * ocupavam a primeira tela inteira — em Tarefas eram quatro seletores
 * empilhados mais duas faixas de etiquetas antes da lista começar —, e a
 * lista, que é o conteúdo, nascia abaixo da dobra. Agora viram um botão
 * "Filtros (n)" que abre uma folha de baixo.
 *
 * Dentro da folha os seletores aparecem **embutidos**, cada um como um grupo
 * com rótulo, e não como botões que abririam uma segunda folha por cima da
 * primeira: quem abriu "Filtros" quer ver os filtros, não procurar por eles.
 *
 * A folha fecha por "Ver resultados (n)", que diz o que a escolha fez antes
 * de a pessoa voltar para a lista (heurística 1). O seletor de um filtro só,
 * esse não tem botão de confirmar: lá a escolha aplica na hora, e "Pronto"
 * prometeria uma confirmação que não existe (ADM-74).
 */
export function BarraDeFiltros({
  quantos,
  resultados,
  nome,
  sempreVisivel,
  children,
  disposicao = "linha",
  rotulo,
  aoLimpar,
  etiquetas,
  className,
}: BarraDeFiltrosProps) {
  const [aberta, setAberta] = useState(false);

  return (
    <section aria-label={rotulo} className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-center gap-2">
        {sempreVisivel}

        {/* Computador, disposição em linha: os filtros ao lado da busca. */}
        {disposicao === "linha" ? (
          <div className="hidden flex-wrap items-center gap-2 md:flex">{children}</div>
        ) : null}

        {/* Celular: um botão só. */}
        <Button
          tamanho="toque"
          icone="seta"
          className="md:hidden"
          aria-haspopup="dialog"
          aria-expanded={aberta}
          onClick={() => setAberta(true)}
        >
          Filtros{quantos ? ` (${quantos})` : ""}
        </Button>
      </div>

      {/* Computador, disposição em bloco: faixa própria abaixo da busca. */}
      {disposicao === "bloco" ? (
        <div className="hidden flex-col gap-3 md:flex">{children}</div>
      ) : null}

      {etiquetas}

      {aberta ? (
        <FolhaInferior titulo="Filtros" aoFechar={() => setAberta(false)}>
          <div className="flex flex-col gap-4 pb-2">
            <PopoverEmbutido>{children}</PopoverEmbutido>
          </div>

          <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-linha bg-superficie px-4 pt-3">
            <Button
              variante="primario"
              tamanho="toque"
              className="w-full"
              onClick={() => setAberta(false)}
            >
              Ver resultados
              {resultados === undefined ? "" : ` (${resultados})`}
            </Button>
            {quantos && aoLimpar ? (
              <Button
                variante="fantasma"
                tamanho="toque"
                className="w-full"
                onClick={() => {
                  aoLimpar();
                  setAberta(false);
                }}
              >
                Limpar {quantos} filtro{quantos === 1 ? "" : "s"} de {nome}
              </Button>
            ) : null}
          </div>
        </FolhaInferior>
      ) : null}
    </section>
  );
}
