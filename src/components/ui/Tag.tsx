import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface TagProps {
  variante?: "padrao" | "contorno";
  children: ReactNode;
  className?: string;
}

export function Tag({ variante = "padrao", children, className }: TagProps) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold leading-none",
        variante === "contorno"
          ? "border-linha bg-transparent text-texto-2"
          : "border-acento bg-tag-fundo text-tag-texto",
        className,
      )}
    >
      {children}
    </span>
  );
}
