import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface RodapeAcoesProps {
  children: ReactNode;
  className?: string;
}

/**
 * Rodapé de ações que não sai da tela no celular.
 *
 * Vale para editor comprido, onde o botão de salvar mora no fim: a matriz do
 * perfil tem cinco cards de áreas, e a 390 px salvar exigia rolar a página
 * inteira de volta. No computador nada muda — lá o botão fica no fluxo, como
 * sempre esteve.
 *
 * O `bottom` desconta a barra inferior (76 px) **mais** a área segura do
 * aparelho: `sticky bottom-0` grudaria atrás da barra, que é fixa e fica por
 * cima. A camada é a `z-folha-mais`, abaixo da `z-barra`, para a barra ganhar
 * se um dia os dois se encontrarem.
 */
export function RodapeAcoes({ children, className }: RodapeAcoesProps) {
  return (
    <div
      className={cn(
        "sticky bottom-[calc(76px+env(safe-area-inset-bottom,0px))] z-folha-mais -mx-4 flex flex-wrap items-center gap-3 border-t border-linha bg-fundo/95 px-4 py-3 backdrop-blur-sm",
        "md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none",
        className,
      )}
    >
      {children}
    </div>
  );
}
