import { cn } from "@/lib/cn";

export interface AvatarProps {
  nome?: string;
  iniciais?: string;
  /** sm = 28px, para linhas densas. */
  tamanho?: "padrao" | "sm";
  className?: string;
}

function iniciaisDe(nome: string) {
  return nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join("")
    .toUpperCase();
}

export function Avatar({ nome, iniciais, tamanho = "padrao", className }: AvatarProps) {
  const texto = iniciais ?? iniciaisDe(nome ?? "");

  return (
    <span
      title={nome}
      className={cn(
        "inline-flex flex-none items-center justify-center rounded-full bg-tag-fundo font-semibold text-tag-texto",
        tamanho === "sm" ? "size-7 text-[11px]" : "size-9 text-[12.5px]",
        className,
      )}
    >
      {texto}
    </span>
  );
}
