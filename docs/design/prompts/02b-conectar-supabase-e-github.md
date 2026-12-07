# Prompt 02b · Conectar o app ao Supabase real e ao GitHub

Antes de colar: salve o arquivo `database.types.ts` (enviado junto) em `C:\dev\orbita-admin\src\lib\supabase\database.types.ts`.

---

Vamos fechar as pendências das etapas 01 e 02 do Sistema Órbita (repositório em `C:\dev\orbita-admin`). Não crie telas novas nesta rodada.

## Contexto que faltava

- O projeto Supabase é o `lqkbuaghfyfddsxlfgyc` (nome orbita-admin-hml, organização Orbita). Ele não aparece na sua conta do Supabase, e isso é esperado: quem opera o banco é o Claude, pelo claude.ai. **Você não roda migrations, não cria tabelas e não usa o CLI do Supabase.** Se precisar de algo no banco, me diga o que é e eu peço ao Claude.
- O schema real já está tipado em `src/lib/supabase/database.types.ts`. Ele é a fonte da verdade das colunas. Não edite esse arquivo.
- Repositório remoto: https://github.com/felipeangelozzi/orbita-admin
- Quadro do Jira do projeto: https://felipeangelozzi.atlassian.net/jira/software/projects/ADM/boards/3 (chave ADM). Ainda sem cards; quando houver, o nome do branch e do PR leva a chave, por exemplo `feat/ADM-12-tela-hoje`.

## 1 · Git e GitHub

1. Renomeie o branch local `master` para `main`. Os dois commits que já existem ficam como estão (são o início do repositório, não precisa reescrever).
2. Configure `origin` para `https://github.com/felipeangelozzi/orbita-admin.git` e rode `git fetch origin`. Se o remoto já tiver commits (README ou .gitignore criados pelo GitHub), traga com `git pull --rebase origin main`, resolva conflitos mantendo os nossos arquivos e me avise do que mudou. Depois `git push -u origin main`.
3. Desta rodada em diante, nada direto em `main`: crie o branch `fix/conexao-supabase` para o trabalho abaixo, faça os commits nele no padrão `<tipo>(<escopo>): <descrição>` e, no fim, abra um PR para `main` com `gh pr create` (se o `gh` não estiver instalado ou logado, só faça o push do branch e me passe o link para abrir o PR).

## 2 · Variáveis de ambiente

Crie `.env.local` (confirme que está no `.gitignore`) com:

```
NEXT_PUBLIC_SUPABASE_URL=https://lqkbuaghfyfddsxlfgyc.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_qpiMtsn6zHarECgXoWJ7vQ_lHbmhsWr
```

É a chave pública (publishable). Pode ficar no navegador; o acesso aos dados é protegido pelas regras de linha (RLS) do banco. Atualize o `.env.example` com os nomes, sem os valores.

## 3 · Tipagem e ajuste ao schema real

1. Tipar os três clientes (`servidor.ts`, `navegador.ts`, `middleware.ts`) com `Database` de `database.types.ts`.
2. `acesso.ts`: a tabela `membros` tem `user_id` (uuid, igual a `auth.users.id`), `email`, `nome` (pode ser nulo), `papel` (`admin` ou `comercial`) e `criado_em`. **Não existe coluna `id`.** Busque por `user_id = auth.uid()`. A regra de linha só deixa cada pessoa ler a própria linha, então a consulta é sempre da pessoa logada. Na barra lateral, mostre `nome` e, se vier nulo, o e-mail.
3. `estadoEnvio.ts`: confira as colunas contra os tipos (`contas_envio`: email, nome_remetente, limite_diario, ativa, vault_secret_id; `envios`: status, enviado_em). Hoje `contas_envio` está vazia. Trate isso como um estado próprio, "sem conta", e mostre a faixa em tom atenção: "Nenhuma conta de envio conectada. Conecte o Gmail em Configurações." com link para `/configuracoes`. `vault_secret_id` nulo numa conta ativa continua sendo "Gmail desconectado" (faixa de erro).
4. **Modo de demonstração só quando as variáveis de ambiente não existem.** Com as variáveis presentes, qualquer erro de consulta (coluna errada, rede, regra de linha) precisa aparecer: registre no console do servidor com o nome da consulta e mostre na tela uma faixa de erro "Não foi possível carregar os dados. Tente de novo em instantes." Nunca caia em silêncio para o membro falso.
5. Login: mantenha e-mail e senha. Não crie página de cadastro: quem libera acesso é o admin. A página `/sem-acesso` deve dizer "Sua conta ainda não tem acesso ao Sistema Órbita. Fale com o administrador." e ter o botão de sair.

## 4 · Validação

1. `npm run build` e `npm run lint` sem erro.
2. Com o `.env.local`, `/entrar` não mostra mais a faixa "Projeto Supabase ainda não configurado".
3. Uma tentativa de login com senha errada mostra a mensagem genérica de erro.
4. O login com a conta do Felipe só vai funcionar depois que ele criar o usuário no painel do Supabase e o Claude liberar o acesso. Deixe isso anotado nas pendências; não tente criar usuário.

Ao terminar, me devolva o resumo no mesmo formato da rodada anterior (resumo, arquivos, banco, git com link do PR, como validar, pendências).
