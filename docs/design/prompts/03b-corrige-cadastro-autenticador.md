Correção no cadastro do autenticador (ADM-27), no mesmo branch `feat/ADM-27-mfa-e-dispositivos` (se o PR #4 já foi mergeado, crie `fix/ADM-27-cadastro-autenticador` a partir de `hml`).

## O problema (visto nos logs do Supabase de HML pelo Claude)

Em `/seguranca/autenticador`, o `mfa.enroll` roda durante a renderização da página e, antes de criar, apaga o fator não confirmado anterior. A página renderizou três vezes em quatro segundos (01:46:39, 01:46:40 e 01:46:43 UTC). Cada vez apagou o fator anterior e criou outro. O QR na tela era do fator `e0b42130...`, mas a terceira renderização já tinha apagado esse fator e criado o `b91c3e19...`. Ao confirmar, o `challenge` foi para um fator que não existia mais: `404 mfa_factor_not_found`, e a tela mostrou "Não foi possível confirmar agora".

Regra: a renderização da página nunca pode criar nem apagar fator. Isso precisa ser uma ação explícita e única.

## O que fazer

1. A página `/seguranca/autenticador` passa a renderizar só a moldura. Um componente cliente chama, uma única vez ao montar (proteja com `useRef` contra a dupla montagem do modo estrito do React), a server action `iniciarCadastroAutenticador()`, que:
   - lista os fatores (`listFactors`); se já houver TOTP verificado, redireciona para `/entrar/codigo`;
   - apaga os fatores TOTP não verificados;
   - chama `enroll` e devolve `{ factorId, qrCode, secret }`.
   Enquanto isso, mostra esqueleto no lugar do QR.
2. O formulário guarda o `factorId` recebido e envia junto com o código para `confirmarAutenticador(factorId, codigo)`, que usa `challengeAndVerify` (ou `challenge` + `verify`) com esse `factorId`.
3. Se a confirmação voltar `mfa_factor_not_found` (o fator sumiu por qualquer motivo, por exemplo outra aba aberta), não mostre erro genérico: chame `iniciarCadastroAutenticador()` de novo, troque o QR e mostre na faixa de atenção: "O código QR foi renovado. Apague a entrada anterior no app autenticador, escaneie de novo e digite o novo código."
4. Código errado (`invalid` ou equivalente) continua com: "Código incorreto. Confira o app autenticador e tente de novo."
5. Nas outras falhas, registre no console do servidor o `error.code` e a mensagem do Supabase junto com o nome da ação, para o próximo diagnóstico não depender dos logs do Supabase.
6. Garanta que `/seguranca/autenticador` e `/dispositivo` não sejam pré-carregadas: `export const dynamic = 'force-dynamic'` e nenhum `<Link>` com prefetch apontando para elas. Confira também `/dispositivo`: `registrar_dispositivo` é idempotente para o mesmo token, mas o cookie precisa ser criado uma vez só (se não existir cookie, crie em server action, não durante a renderização).

## Validação

1. `npm run build` e `npm run lint` sem erro.
2. Teste local contra o HML com o usuário do Felipe (ele faz o login e o QR): abrir `/seguranca/autenticador`, esperar 10 segundos, recarregar uma vez, escanear o QR que está na tela e confirmar. Tem que passar para `/dispositivo`.
3. Nos logs do servidor, uma única chamada de `enroll` por abertura da página.

## Entrega

Commit `fix(auth): cadastro do autenticador sem enroll na renderização (ADM-27)`, push e atualize o PR (ou abra um novo para `hml`). Atualize o `estado-atual.md` e devolva o relatório no Protocolo de Relatório.
