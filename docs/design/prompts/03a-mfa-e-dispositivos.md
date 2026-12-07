Vamos colocar duas travas de segurança no login do Sistema Órbita (repositório em C:\dev\orbita-admin): MFA obrigatório (ADM-27) e dispositivos aprovados (ADM-28). O banco já foi preparado pelo Claude no Supabase de HML. Você não mexe no banco, não roda migrations e não usa o CLI do Supabase.

## Antes de começar

1. A rodada 02c (branch `hml`) precisa estar concluída e o PR de docs mergeado em `hml`. Se não estiver, pare e me avise.
2. `git checkout hml && git pull`, depois crie `feat/ADM-27-mfa-e-dispositivos`.
3. Copie `docs/design/supabase/database.types.ts` por cima de `src/lib/supabase/database.types.ts` (é a versão nova gerada pelo Claude, com a tabela `dispositivos` e as funções). Depois apague a cópia em `docs/design/supabase/`. Continue sem editar esse arquivo à mão.
4. Desenvolvimento local passa a usar o banco de HML. No `.env.local`, troque para:
```
NEXT_PUBLIC_SUPABASE_URL=https://uqtyqpkzcocsaaoamlhy.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_7LwcjM4wl_5vTl-qhsau9A_pWn67nJQ
```
Deixe os valores de PROD comentados logo abaixo, com a etiqueta `# PROD`.

## O que o banco já faz (não reimplemente, só use)

- `e_membro()`, que protege todas as tabelas, agora só devolve verdadeiro quando: a sessão tem nível `aal2` (MFA confirmado), a pessoa está em `membros` e a requisição traz o cabeçalho `x-dispositivo` com o token de um aparelho aprovado. Sem isso, as consultas voltam vazias.
- A leitura da própria linha em `membros` continua liberada sem MFA, para a guarda de acesso funcionar antes do código.
- Tabela `dispositivos`: só leitura pelo app (cada um vê os seus, admin vê todos). Toda escrita é por RPC:
  - `registrar_dispositivo(p_token, p_nome, p_user_agent)` → `{ id, codigo, aprovado }[]`. Cria o pedido pendente ou devolve o existente para aquele token. Exige `aal2` e membro.
  - `tocar_dispositivo(p_token)` → boolean. Verdadeiro se o aparelho está aprovado e não revogado. Atualiza o último acesso.
  - `aprovar_dispositivo(p_id, p_meu_token)`: aprova um pendente. Quem chama precisa estar num aparelho aprovado e ser o dono do pedido ou admin. Pedido expira em 24 horas.
  - `revogar_dispositivo(p_id, p_meu_token)`: remove o acesso de um aparelho (o próprio ou, se admin, de qualquer membro).
- O token nunca é guardado em texto no banco, só o hash.

## 1 · Token do aparelho e clientes do Supabase

1. Crie `src/lib/dispositivo.ts` com o nome do cookie `orbita_dispositivo` e funções para ler, criar e apagar o cookie. Token: 32 bytes aleatórios do `crypto` do Node em base64url. Cookie `httpOnly`, `secure` em produção, `sameSite: 'lax'`, `path: '/'`, validade de 400 dias.
2. No `servidor.ts` e no cliente do `middleware.ts`, envie o token em todas as requisições: `global: { headers: { 'x-dispositivo': token } }` quando o cookie existir.
3. O cliente do navegador (`navegador.ts`) não enxerga o cookie e por isso não recebe dados. Toda leitura e escrita de dados fica em componentes de servidor e server actions. Confira se hoje alguma tela lê dados pelo navegador e mova para o servidor.

## 2 · MFA no login (ADM-27)

Use a API de MFA do Supabase Auth com TOTP (`supabase.auth.mfa.enroll`, `challenge`, `verify`, `listFactors`, `getAuthenticatorAssuranceLevel`), sempre por server action.

1. `/entrar`: continua com e-mail e senha. Depois da senha, decide o próximo passo pelo nível de garantia:
   - sem fator cadastrado → `/seguranca/autenticador`;
   - com fator e sessão ainda `aal1` → `/entrar/codigo`.
2. `/seguranca/autenticador`: primeiro acesso. Mostra o QR code e a chave para digitar à mão, explica em uma frase ("Use o Google Authenticator, Microsoft Authenticator ou 1Password") e pede o primeiro código de 6 dígitos para confirmar. Nome do fator: "Sistema Órbita".
3. `/entrar/codigo`: um campo de 6 dígitos (`inputMode="numeric"`, `autoComplete="one-time-code"`, foco automático), botão "Entrar" e link "Sair". Código errado: "Código incorreto. Confira o app autenticador e tente de novo."
4. Não crie opção de remover o fator nesta rodada. Quem perder o celular fala com o admin, que pede ao Claude para remover o fator no Supabase. Escreva isso num texto pequeno abaixo do campo do código: "Perdeu o acesso ao autenticador? Fale com o administrador."

## 3 · Dispositivos aprovados (ADM-28)

1. Depois do MFA (`aal2`) e da guarda de membro, o middleware confere o aparelho:
   - sem cookie → `/dispositivo`;
   - com cookie → chama `tocar_dispositivo`; se falso → `/dispositivo`.
2. `/dispositivo`: se não houver cookie, cria. Chama `registrar_dispositivo` com um nome legível tirado do user agent ("Chrome no Windows", "Safari no iPhone"), editável antes de enviar. Se `aprovado`, vai para `/`. Se não:
   - Título: "Este aparelho ainda não foi aprovado"
   - Texto: "Abra o Sistema Órbita num aparelho já aprovado e vá em Configurações, Dispositivos. Aprove o código abaixo. Se não tiver outro aparelho, peça ao administrador."
   - O código em destaque (6 caracteres, fonte grande, `tabular-nums`), o botão "Já aprovei, continuar" (confere de novo) e o link "Sair".
3. Configurações ganha a aba **Dispositivos**:
   - Lista os aparelhos da pessoa: nome, situação (`StatusBadge`: Pendente em atenção, Aprovado em sucesso, Removido em neutro), último acesso e data de criação. O aparelho atual leva a etiqueta "Este aparelho".
   - Pendentes mostram o código e o botão "Aprovar" (compare o código com o que aparece no outro aparelho antes de aprovar; escreva isso como dica).
   - Aprovados têm "Remover acesso", com confirmação. Remover o aparelho atual faz logout.
   - Admin vê também os aparelhos de todos os membros, agrupados por pessoa (nome ou e-mail vindo de `membros`).
   - Estados de carregando, vazio e erro como no handoff.
4. Sair (`signOut`) mantém o cookie do aparelho: o aparelho continua aprovado para o próximo login.

## 4 · Rotas liberadas

O middleware deixa passar sem as checagens seguintes: `/entrar`, `/entrar/codigo`, `/seguranca/autenticador`, `/dispositivo`, `/sem-acesso`, arquivos estáticos e `/marca`. Cada uma dessas rotas confere sozinha o pré-requisito dela (por exemplo, `/entrar/codigo` exige sessão).

Ordem final das checagens: sessão → MFA (`aal2`) → membro → aparelho aprovado → app.

## 5 · Validação

1. `npm run build` e `npm run lint` sem erro.
2. Sem login, qualquer rota do app leva para `/entrar`.
3. O teste completo depende do usuário do Felipe no HML (ADM-10). Se ele já existir: senha → cadastro do autenticador → código → `/dispositivo` com código pendente. Me passe o código: o Claude aprova o primeiro aparelho no banco. Depois disso, o app abre com dados.
4. Se o usuário ainda não existir, deixe o teste anotado nas pendências.

## 6 · Commit, PR e relatório

1. Commits no padrão `<tipo>(<escopo>): <descrição>`, citando ADM-27 ou ADM-28 na descrição.
2. Abra o PR para `hml` com `gh pr create --base hml`.
3. Atualize o `estado-atual.md`.
4. Devolva o relatório no Protocolo de Relatório (1 Resumo, 2 Arquivos alterados, 3 Banco de dados, 4 Git com link do PR, 5 Como validar, 6 Pendências e riscos). Na seção 3, liste qualquer coisa que você precisou do banco e não tinha.
