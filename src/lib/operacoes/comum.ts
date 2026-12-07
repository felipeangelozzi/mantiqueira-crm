import "server-only";
import {
  resolverCliente,
  type ClienteOrbita,
  type FonteDoCliente,
} from "@/lib/consultas/cliente";

/**
 * Operações de escrita: o núcleo do que a tela e o MCP fazem no banco.
 *
 * Até a etapa 2 do ADM-52 a regra de escrita morava dentro das server actions
 * da tela. Com o MCP escrevendo também, ela sairia duplicada, e duas cópias
 * de uma regra viram duas regras diferentes na primeira correção. Por isso o
 * núcleo mudou de lugar: aqui ficam a validação e a gravação, e as actions
 * viraram cascas que chamam isto e revalidam as telas.
 *
 * Mesmo desenho de `src/lib/consultas`: a função recebe de onde vem o cliente
 * do Supabase. Sem nada, é a tela, com o cliente de cookies; o MCP passa o
 * cliente do token do OAuth. Nos dois caminhos valem o mesmo RLS e os mesmos
 * gatilhos, que continuam sendo a trava final (BIBLIA.md, seção 3).
 */

/** O que toda operação devolve. Mesmo formato que as actions já usavam. */
export interface ResultadoOperacao {
  erro?: string;
  ok?: boolean;
  /** Id do que foi criado ou alterado, quando faz sentido. */
  id?: string;
}

/**
 * O cliente e quem está escrevendo.
 *
 * O `auth.getUser()` sem argumento serve aos dois caminhos: com cookies ele lê
 * a sessão, e com o cabeçalho Authorization do MCP ele lê o token. Quem
 * escreve é sempre a pessoa, nunca o aplicativo: `criado_por` e
 * `responsavel_id` continuam guardando o user_id dela.
 */
export async function abrir(
  fonte?: FonteDoCliente,
): Promise<{ supabase: ClienteOrbita; userId: string | null }> {
  const supabase = await resolverCliente(fonte);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, userId: user?.id ?? null };
}

export type { ClienteOrbita, FonteDoCliente };
