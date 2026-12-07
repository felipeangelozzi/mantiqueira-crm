"use client";

import { useRouter } from "next/navigation";

export interface OpcaoDeOrdem {
  /** A mesma chave que o `ColunaOrdenavel` usa no cabeçalho da tabela. */
  chave: string;
  rotulo: string;
  /** Primeira direção da coluna: valor e data começam do maior. */
  comecaDecrescente?: boolean;
}

export interface SeletorDeOrdemProps {
  opcoes: OpcaoDeOrdem[];
  ordemAtual: string;
  decrescente: boolean;
  /** Monta o endereço, mantendo os filtros. O mesmo das colunas. */
  href: (ordem: string, decrescente: boolean) => string;
}

/**
 * Ordenação no celular.
 *
 * A tabela do computador ordena pelo cabeçalho (`ColunaOrdenavel`), e o
 * cabeçalho vive dentro do `hidden md:block`: no celular a lista em cartões
 * saía na ordem padrão e **não havia como trocar**. A regra do projeto é que
 * exportar, paginar e ordenar continuam acessíveis no celular.
 *
 * As opções são as mesmas chaves das colunas, passadas pela tela, para não
 * existirem duas listas de ordens que podem divergir. Campo nativo de
 * propósito: o iOS já mostra a roleta dele, que é o padrão que a pessoa
 * conhece (Jakob), e o rótulo "Ordenar por" diz o que o campo faz.
 */
export function SeletorDeOrdem({
  opcoes,
  ordemAtual,
  decrescente,
  href,
}: SeletorDeOrdemProps) {
  const router = useRouter();

  // A direção viaja junto do valor, para a escolha ser uma só: "Previsão
  // (mais perto)" é mais claro que um campo de ordem mais um de direção.
  const valor = `${ordemAtual}:${decrescente ? "desc" : "asc"}`;

  return (
    <label className="flex items-center gap-2 text-[12px] text-texto-suave md:hidden">
      Ordenar por
      <select
        value={valor}
        onChange={(e) => {
          const [chave, direcao] = e.target.value.split(":");
          router.push(href(chave, direcao === "desc"));
        }}
        className="h-toque rounded-controle border border-linha bg-superficie px-2 text-[12.5px] text-texto"
      >
        {opcoes.map((o) => (
          <optgroup key={o.chave} label={o.rotulo}>
            <option value={`${o.chave}:asc`}>{o.rotulo} ↑</option>
            <option value={`${o.chave}:desc`}>{o.rotulo} ↓</option>
          </optgroup>
        ))}
      </select>
    </label>
  );
}
