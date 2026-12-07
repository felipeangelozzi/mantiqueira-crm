# Fluxo de trabalho · Sistema Órbita

Dois ambientes, duas branches. Nada entra em produção sem passar por homologação.

| Ambiente | Branch | Banco | Endereço |
|---|---|---|---|
| PROD | `main` | Supabase principal | https://admin.orbitasolutions.com.br |
| HML | `hml` | Supabase branch `hml` (cópia dos dados reais) | `orbita-admin-git-hml-osatech.vercel.app` |

A Vercel publica `main` em produção e `hml` como prévia de endereço fixo. As variáveis de ambiente de cada ambiente quem configura é o Claude, pelo claude.ai.

## O caminho normal

1. **Sai de `hml`.**

   ```
   git checkout hml
   git pull
   git checkout -b feat/ADM-<n>-<assunto>
   ```

   Use `feat/` para funcionalidade e `fix/` para correção. O número é o item do Jira.

2. **PR do branch de trabalho para `hml`.**

   ```
   gh pr create --base hml
   ```

   A Vercel publica a prévia de HML. O Felipe testa lá, com dados de cópia.

3. **Aprovado em HML, vai para produção.** Abre-se um PR de `hml` para `main`, com título `release: <resumo>`. O merge publica em produção.

   ```
   gh pr create --base main --head hml --title "release: <resumo>"
   ```

## Correção urgente em produção

Quando algo quebrou em produção e não dá para esperar a fila de HML:

1. `fix/ADM-<n>-<assunto>` sai de **`main`**, não de `hml`.
2. PR para `main`. O merge publica a correção.
3. **Logo depois**, PR de `main` para `hml`, para as duas branches não divergirem.

O passo 3 não é opcional. Sem ele, a próxima subida de `hml` para `main` desfaz a correção.

## Regras

- **Nunca commitar direto em `main` nem em `hml`.** Tudo entra por PR.
- Commits no padrão `<tipo>(<escopo>): <descrição>`.
- **Mudança de banco: só o Claude mexe.** Ele aplica primeiro no HML e só leva para PROD junto com o release. O Claude Code pede o que precisa no relatório da rodada.
- Ao fim de cada rodada, atualize o `estado-atual.md`.

## Tipos do banco

`src/lib/supabase/database.types.ts` é **gerado pelo Supabase** e trocado inteiro a cada mudança de banco. Nunca edite esse arquivo à mão: a próxima geração apaga a edição.

Os apelidos que o código usa (`Tabela`, `TabelaInsert`, `TabelaUpdate`, `Visao`) ficam em `src/lib/supabase/tipos.ts`, que importa do arquivo gerado. Importe sempre de `@/lib/supabase/tipos`; só quem precisa do `Database` inteiro importa do arquivo gerado.

Trocar os tipos é, então, substituir um arquivo e nada mais:

1. O Claude gera o `database.types.ts` do HML depois de aplicar a mudança.
2. Substitua `src/lib/supabase/database.types.ts` inteiro.
3. `npx tsc --noEmit` para conferir.

Até 14/10/2026 os apelidos moravam no fim do arquivo gerado, e cada troca os apagava e quebrava a compilação em todos os arquivos que importavam `Tabela` ou `Visao`. Por isso eles saíram de lá.

## Por que assim

O banco de HML é uma cópia dos dados reais. Testar em HML mostra o comportamento com os dados de verdade (230 empresas, 188 contatos, os lotes como estão escritos) sem risco de estragar nada em produção. Uma tela que funciona com dados inventados costuma quebrar com os reais.
