import { cn } from "@/lib/cn";
import { SELO_BASE } from "./StatusBadge";

export interface SeloSomenteLeituraProps {
  className?: string;
}

/**
 * "Somente leitura" (ADM-64).
 *
 * Aparece ao lado do título da página quando o perfil tem `visualiza` na
 * área: a tela abre inteira, sem os botões de criar e editar, e este selo diz
 * por quê. Sem ele a pessoa procuraria o botão que sumiu e acharia que a tela
 * está quebrada (heurística 1, visibilidade do estado do sistema).
 *
 * É discreto de propósito: tom neutro e sem o ponto colorido do StatusBadge.
 * Ele informa uma vez; não é o assunto da tela.
 */
export function SeloSomenteLeitura({ className }: SeloSomenteLeituraProps) {
  return (
    <span
      className={cn(
        SELO_BASE,
        "border border-linha bg-transparent font-normal text-texto-suave",
        className,
      )}
    >
      Somente leitura
    </span>
  );
}
