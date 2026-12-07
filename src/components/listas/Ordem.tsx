import Link from "next/link";
import { cn } from "@/lib/cn";

export interface ColunaOrdenavelProps {
  /** Nome da ordenação na URL. */
  chave: string;
  ordemAtual: string;
  decrescente: boolean;
  /** Monta o endereço da coluna, mantendo os filtros. */
  href: (ordem: string, decrescente: boolean) => string;
  /** Primeira direção ao clicar numa coluna ainda não ordenada. */
  comecaDecrescente?: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Cabeçalho que ordena a consulta. A seta mostra o estado: ↕ quando a coluna
 * está livre, ↑ ou ↓ quando ela manda na ordem, como nos artboards.
 */
export function ColunaOrdenavel({
  chave,
  ordemAtual,
  decrescente,
  href,
  comecaDecrescente = false,
  children,
  className,
}: ColunaOrdenavelProps) {
  const ativa = ordemAtual === chave;
  const proxima = ativa ? !decrescente : comecaDecrescente;
  const seta = ativa ? (decrescente ? "↓" : "↑") : "↕";

  return (
    <Link
      href={href(chave, proxima)}
      aria-sort={ativa ? (decrescente ? "descending" : "ascending") : "none"}
      className={cn(
        "inline-flex items-center gap-1 rounded-sm text-inherit no-underline hover:text-texto focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2",
        ativa && "text-texto",
        className,
      )}
    >
      {children}
      <span aria-hidden="true" className={cn(!ativa && "opacity-50")}>
        {seta}
      </span>
    </Link>
  );
}

/**
 * Botão de exportar. É um link comum para a rota que devolve o arquivo, então
 * o navegador baixa sem passar por JavaScript.
 */
export function BotaoExportar({
  href,
  desabilitado,
}: {
  href: string;
  desabilitado?: boolean;
}) {
  if (desabilitado) {
    return (
      <span
        aria-disabled="true"
        title="Nada para exportar com os filtros atuais"
        className="inline-flex h-controle cursor-not-allowed items-center gap-2 rounded-controle border border-linha px-3.5 text-[13px] font-semibold text-texto-suave opacity-60"
      >
        Exportar Excel
      </span>
    );
  }

  return (
    <Link
      href={href}
      prefetch={false}
      className="inline-flex h-controle items-center gap-2 rounded-controle border border-linha bg-superficie px-3.5 text-[13px] font-semibold text-texto-2 no-underline hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
    >
      Exportar Excel
    </Link>
  );
}
