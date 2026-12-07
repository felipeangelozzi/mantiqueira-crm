import { EsqueletoDeLista } from "@/components/listas/Paginacao";

/**
 * Esqueletos das trocas de tela. O layout (barra lateral e barra inferior)
 * continua na tela, e só o miolo vira esqueleto, então a navegação responde na
 * hora em vez de esperar o servidor (BIBLIA.md, 7.2, lei de Doherty).
 */

function Barra({ largura, altura = 14 }: { largura: string; altura?: number }) {
  return (
    <span
      className="block animate-pulse rounded-sm bg-linha"
      style={{ width: largura, height: altura }}
    />
  );
}

/** Cabeçalho da página: título, subtítulo e os botões da direita. */
export function EsqueletoCabecalho({ comAcoes = true }: { comAcoes?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
      <div className="flex flex-col gap-2">
        <Barra largura="120px" altura={11} />
        <Barra largura="190px" altura={24} />
      </div>
      {comAcoes ? (
        <div className="flex gap-2">
          <Barra largura="130px" altura={36} />
          <Barra largura="110px" altura={36} />
        </div>
      ) : null}
    </div>
  );
}

/** Faixa de filtros: busca mais alguns seletores. */
export function EsqueletoFiltros({ seletores = 3 }: { seletores?: number }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Barra largura="280px" altura={36} />
      {Array.from({ length: seletores }, (_, i) => (
        <Barra key={i} largura="120px" altura={36} />
      ))}
    </div>
  );
}

/** Consulta: cabeçalho, filtros e a tabela. */
export function EsqueletoConsulta({
  linhas = 8,
  colunas = 5,
  seletores = 3,
}: {
  linhas?: number;
  colunas?: number;
  seletores?: number;
}) {
  return (
    <>
      <EsqueletoCabecalho />
      <EsqueletoFiltros seletores={seletores} />
      <EsqueletoDeLista linhas={linhas} colunas={colunas} />
    </>
  );
}

/** Cartão de conteúdo, para editores e detalhes. */
export function EsqueletoCartao({ altura = 220 }: { altura?: number }) {
  return (
    <div
      className="animate-pulse rounded-card border border-linha bg-superficie"
      style={{ height: altura }}
      aria-hidden="true"
    />
  );
}

/**
 * Tela da sequência: cabeçalho, contexto, filtros e as colunas do funil, que é
 * a visão padrão. Quem prefere a Lista vê o esqueleto trocar pela tabela.
 */
export function EsqueletoFunil({ colunas = 5 }: { colunas?: number }) {
  return (
    <>
      <EsqueletoCabecalho />
      <div className="flex flex-wrap gap-2">
        <Barra largura="90px" altura={20} />
        <Barra largura="180px" altura={20} />
        <Barra largura="150px" altura={20} />
      </div>
      <EsqueletoFiltros seletores={2} />
      <Barra largura="150px" altura={34} />
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: colunas }, (_, i) => (
          <div
            key={i}
            className="flex w-[300px] flex-none flex-col gap-2 rounded-card border border-linha bg-fundo p-2"
            aria-hidden="true"
          >
            <Barra largura="70%" altura={16} />
            {Array.from({ length: 3 }, (_, j) => (
              <div
                key={j}
                className="h-[88px] animate-pulse rounded-card border border-linha bg-superficie"
              />
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

/** Editor em duas colunas: formulário à esquerda, prévia à direita. */
export function EsqueletoEditor() {
  return (
    <>
      <EsqueletoCabecalho />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <EsqueletoCartao altura={140} />
          <EsqueletoCartao altura={260} />
        </div>
        <EsqueletoCartao altura={420} />
      </div>
    </>
  );
}
