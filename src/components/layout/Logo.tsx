import Image from "next/image";
import { cn } from "@/lib/cn";

export interface LogoProps {
  /** Largura em px. Mínimo de 120 para o logotipo e 32 para o símbolo. */
  largura?: number;
  /** Só o símbolo "O", para o celular e o menu recolhido. */
  simbolo?: boolean;
  /**
   * Assinatura em movimento. Só onde cabe o logotipo inteiro: o símbolo não
   * tem versão animada no catálogo da marca, e o menu recolhido e o cabeçalho
   * do celular usam o símbolo.
   */
  animado?: boolean;
  className?: string;
}

/**
 * As peças da marca, cada uma com o tamanho real do arquivo.
 *
 * `claro` e `escuro` são o TEMA, não a cor da arte: no tema escuro entra o
 * logo negativo, de arte branca, que é a regra de tinta única do manual.
 *
 * A proporção não é a mesma nas duas peças, e é ela que o navegador usa para
 * reservar o espaço antes da imagem chegar. Por isso cada uma traz a sua, em
 * vez de uma constante só: número chutado aqui vira salto de layout.
 */
const PECAS = {
  claro: {
    parado: "/marca/logo-positivo.png",
    animado: "/marca/orbita-animado.webp",
    largura: 951,
    altura: 403,
  },
  escuro: {
    parado: "/marca/logo-negativo.png",
    animado: "/marca/orbita-animado-escuro.webp",
    largura: 998,
    altura: 432,
  },
} as const;

type TemaDaPeca = keyof typeof PECAS;

/** A classe que o `globals.css` usa para esconder a peça do outro tema. */
const CLASSE_DO_TEMA: Record<TemaDaPeca, string> = {
  claro: "so-claro",
  escuro: "so-escuro",
};

function alturaDe(tema: TemaDaPeca, largura: number) {
  const peca = PECAS[tema];
  return Math.round(largura * (peca.altura / peca.largura));
}

/**
 * A assinatura em movimento de um tema.
 *
 * O arquivo animado é servido por `<img>` cru, sem `next/image`: o otimizador
 * do Next reprocessa a imagem e devolve um quadro só, parando a animação.
 *
 * O `<picture>` resolve o movimento reduzido sem JavaScript e sem baixar as
 * duas versões: o `media` só deixa o animado entrar para quem não pediu menos
 * movimento, e os demais ficam no `<img>`, que é a mesma arte parada. As duas
 * peças têm o mesmo quadro, então a troca não mexe um pixel do alinhamento.
 */
function Assinatura({
  tema,
  largura,
  className,
}: {
  tema: TemaDaPeca;
  largura: number;
  className?: string;
}) {
  const peca = PECAS[tema];

  return (
    <picture className={cn(CLASSE_DO_TEMA[tema], "block", className)}>
      <source
        srcSet={peca.animado}
        type="image/webp"
        media="(prefers-reduced-motion: no-preference)"
      />
      {/* `<img>` cru de propósito: ver o comentário do componente. */}
      <img
        src={peca.parado}
        alt="Órbita Solutions"
        width={largura}
        height={alturaDe(tema, largura)}
        className="block h-auto"
        style={{ width: largura }}
      />
    </picture>
  );
}

/**
 * Logotipo da Órbita. Troca sozinho entre a versão negativa (tema escuro) e a
 * positiva (tema claro), que é a regra de tinta única do manual de marca.
 *
 * A troca é só CSS, pelo `data-theme` do `<html>`: as duas peças vão no HTML e
 * o `globals.css` esconde a do outro tema. Assim o tema trocado na mão muda o
 * logo na hora, sem recarregar e sem esperar JavaScript.
 */
export function Logo({ largura = 124, simbolo, animado, className }: LogoProps) {
  if (simbolo) {
    return (
      <Image
        src="/marca/simbolo-app.png"
        alt="Órbita Solutions"
        width={largura}
        height={largura}
        priority
        className={cn("block h-auto", className)}
        style={{ width: largura }}
      />
    );
  }

  if (animado) {
    return (
      <>
        <Assinatura tema="escuro" largura={largura} className={className} />
        <Assinatura tema="claro" largura={largura} className={className} />
      </>
    );
  }

  return (
    <>
      <Image
        src={PECAS.escuro.parado}
        alt="Órbita Solutions"
        width={largura}
        height={alturaDe("escuro", largura)}
        priority
        className={cn("so-escuro block h-auto", className)}
        style={{ width: largura }}
      />
      <Image
        src={PECAS.claro.parado}
        alt="Órbita Solutions"
        width={largura}
        height={alturaDe("claro", largura)}
        priority
        className={cn("so-claro block h-auto", className)}
        style={{ width: largura }}
      />
    </>
  );
}
