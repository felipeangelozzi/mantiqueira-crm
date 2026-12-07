import Link from "next/link";
import { Button } from "@/components/ui";

export interface PaginacaoProps {
  pagina: number;
  porPagina: number;
  total: number;
  /** Monta o endereço de uma página, mantendo os filtros. */
  href: (pagina: number) => string;
  nome: string;
}

export function Paginacao({ pagina, porPagina, total, href, nome }: PaginacaoProps) {
  const primeiro = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const ultimo = Math.min(pagina * porPagina, total);
  const temAnterior = pagina > 1;
  const temProxima = ultimo < total;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
      <span className="text-[12.5px] text-texto-suave tabular-nums">
        {primeiro} a {ultimo} de {total} {nome}
      </span>
      <div className="flex gap-2">
        {temAnterior ? (
          <Button href={href(pagina - 1)} tamanho="toque" className="md:h-controle">
            Anterior
          </Button>
        ) : (
          <Button disabled tamanho="toque" className="md:h-controle">
            Anterior
          </Button>
        )}
        {temProxima ? (
          <Button href={href(pagina + 1)} tamanho="toque" className="md:h-controle">
            Próxima
          </Button>
        ) : (
          <Button disabled tamanho="toque" className="md:h-controle">
            Próxima
          </Button>
        )}
      </div>
    </div>
  );
}

/** Esqueleto com o formato real das linhas, enquanto a lista carrega. */
export function EsqueletoDeLista({
  linhas = 8,
  colunas = 3,
}: {
  linhas?: number;
  colunas?: number;
}) {
  return (
    <div
      className="overflow-hidden rounded-card border border-linha bg-superficie"
      aria-busy="true"
      aria-label="Carregando"
    >
      <ul className="divide-y divide-linha">
        {Array.from({ length: linhas }, (_, i) => (
          <li key={i} className="flex items-center gap-4 px-5 py-4">
            <span className="h-4 flex-[2] animate-pulse rounded-sm bg-linha" />
            {Array.from({ length: colunas - 1 }, (_, j) => (
              <span key={j} className="h-3 flex-1 animate-pulse rounded-sm bg-linha" />
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Barra de progresso fina do score molPay. */
export function BarraScore({ score }: { score: number | null }) {
  const valor = Math.max(0, Math.min(100, score ?? 0));

  return (
    <div className="flex items-center gap-2.5">
      <span className="w-[26px] font-semibold tabular-nums">{score ?? "—"}</span>
      <span
        role="progressbar"
        aria-label="Score molPay"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={valor}
        className="h-[5px] flex-1 overflow-hidden rounded-[3px] bg-linha"
      >
        <span
          className="block h-full rounded-[3px] bg-acento"
          style={{ width: `${valor}%` }}
        />
      </span>
    </div>
  );
}

/** Selo quadrado do lote, como no artboard. */
export function SeloLote({ lote }: { lote: string | null }) {
  const numero = lote?.replace(/^Lote\s*/i, "") ?? null;
  if (!numero) return <span className="text-texto-suave">—</span>;

  return (
    <span className="inline-flex h-[22px] w-[26px] items-center justify-center rounded-md border border-linha text-xs font-semibold text-texto-2">
      {numero}
    </span>
  );
}

export { Link };
