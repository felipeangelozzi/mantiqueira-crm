import Image from "next/image";
import { cn } from "@/lib/cn";

export interface LogoProps {
  /**
   * Largura em px. O manual pede no mínimo 160 para a assinatura horizontal e
   * 24 para o símbolo; abaixo de 160, use o símbolo.
   */
  largura?: number;
  /** Só o símbolo (a serra com o sol), para o celular e o menu recolhido. */
  simbolo?: boolean;
  className?: string;
}

/**
 * As peças da marca Mantiqueira Estética Tech, cada uma com o tamanho real do
 * arquivo, para o navegador reservar o espaço certo antes da imagem chegar.
 *
 * `claro` e `escuro` são o TEMA, não a cor da arte: no tema escuro (fundo
 * Noite) entra a assinatura Clara, de texto branco; no tema claro (fundo
 * Névoa), a assinatura Noite. O símbolo é sempre o Gradiente, a versão padrão.
 */
const PECAS = {
  claro: { src: "/marca/assinatura-noite.png", largura: 1292, altura: 234 },
  escuro: { src: "/marca/assinatura-clara.png", largura: 1292, altura: 234 },
} as const;

type TemaDaPeca = keyof typeof PECAS;

const ALT = "Mantiqueira Estética Tech";

function alturaDe(tema: TemaDaPeca, largura: number) {
  const peca = PECAS[tema];
  return Math.round(largura * (peca.altura / peca.largura));
}

/**
 * Assinatura horizontal. Troca sozinha entre as versões dos dois temas só por
 * CSS, pelo `data-theme` do `<html>`: as duas peças vão no HTML e o
 * `globals.css` esconde a do outro tema (`so-claro` e `so-escuro`).
 */
export function Logo({ largura = 168, simbolo, className }: LogoProps) {
  if (simbolo) {
    return (
      <Image
        src="/marca/simbolo-app.png"
        alt={ALT}
        width={largura}
        height={largura}
        priority
        className={cn("block h-auto", className)}
        style={{ width: largura }}
      />
    );
  }

  return (
    <>
      <Image
        src={PECAS.escuro.src}
        alt={ALT}
        width={largura}
        height={alturaDe("escuro", largura)}
        priority
        className={cn("so-escuro block h-auto", className)}
        style={{ width: largura }}
      />
      <Image
        src={PECAS.claro.src}
        alt={ALT}
        width={largura}
        height={alturaDe("claro", largura)}
        priority
        className={cn("so-claro block h-auto", className)}
        style={{ width: largura }}
      />
    </>
  );
}
