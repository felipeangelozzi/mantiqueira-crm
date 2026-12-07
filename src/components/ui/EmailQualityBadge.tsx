import { cn } from "@/lib/cn";
import { QUALIDADE_EMAIL, type QualidadeEmail } from "@/lib/rotulos";
import { Icone } from "./Icone";
import { SELO_BASE, TONS } from "./StatusBadge";

export interface EmailQualityBadgeProps {
  /** Valores de contatos.qualidade_email. */
  qualidade: QualidadeEmail;
  className?: string;
}

export function EmailQualityBadge({ qualidade, className }: EmailQualityBadgeProps) {
  const q = QUALIDADE_EMAIL[qualidade] ?? QUALIDADE_EMAIL.nao_avaliado;

  return (
    <span className={cn(SELO_BASE, TONS[q.tom], className)}>
      {q.comCheck ? <Icone nome="check" tamanho={12} espessura={2.6} /> : null}
      {q.rotulo}
    </span>
  );
}
