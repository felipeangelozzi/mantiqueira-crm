import { cn } from "@/lib/cn";

export interface ToqueMeterProps {
  atual: number;
  /** Padrão 4, a sequência principal do molPay. */
  total?: number;
  /** neutro quando a inscrição não está mais ativa. */
  tom?: "acento" | "neutro";
  /** Esconde o texto. Leitores de tela continuam lendo. */
  semTexto?: boolean;
  className?: string;
}

export function ToqueMeter({
  atual,
  total = 4,
  tom = "acento",
  semTexto,
  className,
}: ToqueMeterProps) {
  const preenchidos = Math.max(0, Math.min(total, atual));
  const texto = `${preenchidos} de ${total}`;

  return (
    <span className={cn("inline-flex items-center gap-2", className)} title={`Toque ${texto}`}>
      <span className="flex gap-[3px]" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-[5px] w-3.5 rounded-[3px]",
              i < preenchidos ? (tom === "neutro" ? "bg-texto-suave" : "bg-acento") : "bg-linha",
            )}
          />
        ))}
      </span>
      {semTexto ? (
        <span className="sr-only">{`Toque ${texto}`}</span>
      ) : (
        <span className="text-[12.5px] text-texto-2 tabular-nums">{texto}</span>
      )}
    </span>
  );
}
