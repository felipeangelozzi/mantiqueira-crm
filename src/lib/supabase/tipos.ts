/**
 * Apelidos dos tipos do banco, escritos por nós.
 *
 * `database.types.ts` é gerado pelo Supabase e trocado inteiro a cada mudança
 * de banco. Estes apelidos vivem aqui para a troca do arquivo gerado nunca
 * apagar código nosso nem quebrar a compilação. Ver docs/FLUXO.md, seção
 * "Tipos do banco".
 */
import type { Database } from "./database.types";

type Publico = Database["public"];

/** Linha de uma tabela, como ela volta do select. */
export type Tabela<T extends keyof Publico["Tables"]> = Publico["Tables"][T]["Row"];

/** O que o insert aceita: colunas com padrão no banco ficam opcionais. */
export type TabelaInsert<T extends keyof Publico["Tables"]> =
  Publico["Tables"][T]["Insert"];

/** O que o update aceita: tudo opcional. */
export type TabelaUpdate<T extends keyof Publico["Tables"]> =
  Publico["Tables"][T]["Update"];

/** Linha de uma view. Toda coluna de view vem anulável. */
export type Visao<T extends keyof Publico["Views"]> = Publico["Views"][T]["Row"];
