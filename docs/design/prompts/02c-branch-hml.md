# Prompt 02c · Branch `hml` no GitHub (homologação)

Antes de colar: faça o merge dos PRs na ordem, pelo GitHub. Primeiro o #2 (`fix/ADM-9-conexao-supabase` → `feat/base-e-layout`), depois o #1 (`feat/base-e-layout` → `main`). Se preferir, o Claude Code pode fazer isso por você com `gh` (passo 1 abaixo).

---

Vamos criar o ambiente de homologação do Sistema Órbita (repositório em `C:\dev\orbita-admin`). Não crie telas nem mexa em código de produto nesta rodada.

## Contexto

- Agora existem dois ambientes. **PROD**: branch `main` do GitHub, publicada pela Vercel em produção, banco Supabase principal. **HML**: branch `hml` do GitHub, publicada pela Vercel como prévia com endereço fixo, banco Supabase da branch `hml` (cópia dos dados reais).
- As variáveis de ambiente de cada ambiente quem configura na Vercel é o Claude. Você não altera variáveis na Vercel nem no Supabase.
- Item do Jira desta rodada: ADM-26 (Ambientes HML e PROD).

## 1 · Garantir que `main` está atualizada

1. `git fetch origin` e confira se os PRs #1 e #2 já foram mergeados.
2. Se não foram e o `gh` estiver logado: mergeie o #2 primeiro e depois o #1, com `gh pr merge <n> --merge`. Se o `gh` não puder, pare aqui e me avise.
3. `git checkout main && git pull origin main`. Rode `npm run build` e `npm run lint` em `main`. Se falhar, pare e me mostre o erro.

## 2 · Criar a branch `hml`

1. `git checkout -b hml` a partir de `main` atualizada e `git push -u origin hml`.
2. Se o `gh` estiver logado, proteja as duas branches no GitHub (sem push direto, só por PR):
   `gh api -X PUT repos/felipeangelozzi/orbita-admin/branches/main/protection` e o mesmo para `hml`, exigindo PR e sem exigir aprovação de revisor (somos um time pequeno). Se der erro de plano ou permissão, só me avise; não é bloqueante.

## 3 · Novo fluxo de trabalho

Atualize o `estado-atual.md` (seção "Regras de cada rodada") e crie `docs/FLUXO.md` com este fluxo:

1. Todo trabalho sai de `hml`: `git checkout hml && git pull` e depois `feat/ADM-<n>-<assunto>` ou `fix/ADM-<n>-<assunto>`.
2. PR do branch de trabalho para `hml`. A Vercel publica a prévia de HML; o Felipe testa lá, com dados de cópia.
3. Aprovado em HML, abre-se um PR de `hml` para `main` (título `release: <resumo>`). O merge publica em produção.
4. Correção urgente em produção: `fix/ADM-<n>-...` sai de `main`, PR para `main`, e logo depois PR de `main` para `hml` para não divergir.
5. Nunca commitar direto em `main` nem em `hml`.
6. Mudança de banco: o Claude aplica primeiro no HML e só leva para PROD junto com o release.

No `estado-atual.md`, inclua também na tabela "Onde as coisas estão":

| Ambiente | Branch | Banco | Endereço |
|---|---|---|---|
| PROD | `main` | Supabase principal | URL de produção da Vercel |
| HML | `hml` | Supabase branch `hml` | `orbita-admin-git-hml-<time>.vercel.app` (confira o endereço real na Vercel depois do primeiro deploy e anote) |

O `estado-atual.md` tem uma linha da Vercel que eu acrescentei e ainda não foi commitada. Mantenha.

## 4 · Commit e PR

1. Faça essas mudanças de documentação num branch `chore/ADM-26-fluxo-hml` saído de `hml`, commit `docs(fluxo): ambientes hml e prod`.
2. Abra o PR para `hml` com `gh pr create --base hml`.

## Validação

- `git branch -r` mostra `origin/main` e `origin/hml`, apontando para o mesmo commit (antes do PR de docs).
- `npm run build` e `npm run lint` sem erro em `main`.
- Na Vercel, o push de `hml` gerou um deploy de prévia (me passe o link se aparecer no PR ou no `gh`).

Ao terminar, devolva o relatório no Protocolo de Relatório (1 Resumo, 2 Arquivos alterados, 3 Banco de dados, 4 Git com links dos PRs, 5 Como validar, 6 Pendências e riscos).
