import { Button, Card, EmptyState } from "@/components/ui";

export interface AreaSemAcessoProps {
  /** O nome da área, como a pessoa a conhece no menu. */
  area: string;
}

/**
 * O que aparece quando a pessoa digita o endereço de uma área que o perfil
 * dela não alcança (ADM-64).
 *
 * Existe porque esconder o item do menu não impede ninguém de colar o
 * endereço, nem de abrir um link antigo que alguém mandou. Sem esta tela a
 * página carregaria vazia, e "não tenho acesso" ficaria indistinguível de
 * "não há nada aqui" (heurística 1 e 9).
 *
 * A saída é sempre Hoje, que todo perfil alcança: a área `hoje` não pode
 * ficar em sem_acesso, e o banco impede. Ver AREAS_SEMPRE_VISIVEIS.
 */
export function AreaSemAcesso({ area }: AreaSemAcessoProps) {
  return (
    <Card>
      <EmptyState
        icone="bloqueio"
        titulo="Você não tem acesso a esta área."
        texto={`${area} não faz parte do seu perfil. Se você precisa desta tela, peça para quem administra o sistema.`}
        acao={
          <Button href="/hoje" variante="primario">
            Ir para Hoje
          </Button>
        }
      />
    </Card>
  );
}
