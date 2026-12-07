import Link from "next/link";
import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
  Ref,
} from "react";
import { cn } from "@/lib/cn";
import { Icone, type NomeIcone } from "./Icone";

export type VarianteBotao = "primario" | "secundario" | "fantasma" | "perigo";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primario: Gradiente Órbita, um por tela. secundario: padrão. fantasma: ação de texto. perigo: cancela ou remove. */
  variante?: VarianteBotao;
  /** toque = 44px, para celular. */
  tamanho?: "padrao" | "toque";
  icone?: NomeIcone;
  /** Só o ícone. Exige aria-label. */
  somenteIcone?: boolean;
  /** Vira um link com cara de botão. */
  href?: string;
  /** O nó do botão. É o que o Flutuante usa para ancorar o menu. */
  ref?: Ref<HTMLButtonElement>;
  children?: ReactNode;
}

const BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap border border-transparent rounded-controle font-semibold text-[13px] leading-none no-underline transition-transform duration-75 cursor-pointer active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 motion-reduce:transition-none motion-reduce:active:scale-100";

const VARIANTES: Record<VarianteBotao, string> = {
  primario: "bg-orbita text-texto-sobre-acento",
  secundario: "bg-superficie border-linha text-texto",
  fantasma: "bg-transparent text-acento px-2.5",
  perigo: "bg-transparent border-linha text-erro",
};

const DESATIVADO =
  "disabled:bg-none disabled:bg-linha disabled:border-transparent disabled:text-texto-suave disabled:cursor-not-allowed disabled:active:scale-100";

export function Button({
  variante = "secundario",
  tamanho = "padrao",
  icone,
  somenteIcone,
  href,
  className,
  children,
  type = "button",
  ...resto
}: ButtonProps) {
  const classes = cn(
    BASE,
    VARIANTES[variante],
    tamanho === "toque" ? "h-toque text-sm" : "h-controle",
    somenteIcone
      ? tamanho === "toque"
        ? "w-toque px-0"
        : "w-controle px-0"
      : variante !== "fantasma" && "px-4",
    DESATIVADO,
    className,
  );

  const conteudo = (
    <>
      {icone ? (
        <Icone nome={icone} tamanho={15} espessura={variante === "primario" ? 2 : 1.8} />
      ) : null}
      {somenteIcone ? null : children}
    </>
  );

  if (href) {
    const { disabled, ...restoLink } = resto;
    // A interface segue a de um botão. Com href viramos âncora, e os handlers
    // passam a receber HTMLAnchorElement.
    const propsLink = restoLink as unknown as AnchorHTMLAttributes<HTMLAnchorElement>;
    if (disabled) {
      return (
        <span className={cn(classes, "pointer-events-none opacity-60")} aria-disabled="true">
          {conteudo}
        </span>
      );
    }
    return (
      <Link href={href} className={classes} {...propsLink}>
        {conteudo}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} {...resto}>
      {conteudo}
    </button>
  );
}
