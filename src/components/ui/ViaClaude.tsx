import { cn } from "@/lib/cn";

export interface ViaClaudeProps {
  /** `origem` da linha: "claude" mostra a marca, qualquer outra coisa não. */
  origem?: string | null;
  /** Separador antes da marca. Falso quando ela abre a linha. */
  comPonto?: boolean;
  className?: string;
}

/**
 * A marca de que quem fez aquilo passou pelo Claude (ADM-52, etapa 3).
 *
 * Quem fez continua sendo a pessoa: `criado_por`, `responsavel_id` e `por`
 * guardam o user_id dela, e é o nome dela que a tela mostra. A marca só diz
 * por onde veio, e por isso fica discreta, do lado do nome, no mesmo tamanho.
 *
 * Não é `Tag`: em histórico ela repetiria em quase toda linha, e uma parede
 * de pílulas deixaria a integração mais visível que o fato (lei de Miller e
 * heurística 8, BIBLIA.md seção 7).
 */
export function ViaClaude({ origem, comPonto = true, className }: ViaClaudeProps) {
  // Desde o ADM-76 a marca também diz "via Google Tarefas": a conclusão que
  // volta do Google grava `concluida_via = 'google_tarefas'`.
  const marca =
    origem === "claude" ? "via Claude" : origem === "google_tarefas" ? "via Google Tarefas" : null;
  if (!marca) return null;

  return (
    <span className={cn("text-texto-suave", className)}>
      {comPonto ? "· " : null}
      {marca}
    </span>
  );
}
