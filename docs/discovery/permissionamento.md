# Discovery · Permissionamento
Data: 21/10/2026 · Status: aprovado · Jira: ADM-63 (épico) · Etapas: 1 · ADM-64 Perfis e acessos, 2 · ADM-65 Visibilidade de funil

**O design não passou pelo Claude Design, por decisão do Felipe.** Vale a decisão de processo de 14/10/2026: seguir o Design System Órbita (`ob-*`) e os padrões das telas que já existem. O editor de perfil e a tela de Acessos nasceram desses padrões, sem artboard próprio.

## 1. Problema e resultado esperado

**Problema.** Todo membro vê e edita tudo. Quase toda policy do banco usa `e_membro()`, e `e_admin()` protege só as configurações e a aprovação de proposta. `membros.papel` tem dois valores, `admin` e `comercial`, e nenhum dos dois descreve o acesso de ninguém de verdade.

O sintoma apareceu em produção: **o João entrou como admin**, que não é o acesso dele. Ele não deveria mexer em prospecção (listas, sequências, formulários, descadastros) nem em configuração, e hoje mexe em tudo. O Tayclon ainda vai entrar, e entraria igual.

**Resultado.**
- Cada pessoa alcança só o que o trabalho dela pede, e isso é configurável sem mexer em código.
- Quem administra o sistema é uma marca explícita, não um dos dois papéis de uma lista.
- A regra mora no banco. A tela esconde o que a pessoa não alcança; o banco é quem recusa.

## 2. Usuários e ganho
- Quem usa: Felipe (Super Admin), João (Comercial sem prospecção) e, em seguida, Tayclon.
- Quem configura: só o Super Admin.
- Ganho: dar acesso a alguém deixa de ser uma escolha entre "tudo" e "quase tudo".

## 3. Decisões (21/10/2026)

**1. Super Admin.** Vê e edita tudo, sempre. É o único que gerencia membros, perfis e, na Etapa 2, a visibilidade de funil. Pode haver mais de um, e o banco impede que o sistema fique com zero: um gatilho de restrição recusa a remoção do último, com a mensagem "O sistema precisa de pelo menos um Super Admin.".

**2. Perfis reutilizáveis, com matriz por área.** Três níveis: `sem_acesso`, `visualiza`, `edita`. **Não existe "exclui"**: nada no sistema é apagado, só inativado (BIBLIA.md, seção 3), e inativar é editar. Um perfil serve a quantas pessoas precisar, e mudar o perfil muda o acesso de todas.

**3. Onze áreas.** Chave fixa em `src/lib/rotulos.ts`, rótulo em português: `hoje`, `negocios`, `tarefas`, `propostas`, `empresas`, `contatos`, `listas`, `sequencias`, `formularios`, `descadastros`, `configuracoes`. Mais uma permissão à parte da matriz: **aprovar propostas** (sim ou não), que substitui o "admin aprova proposta".

**4. O que cada nível faz na tela.** Área em `sem_acesso` some do menu, da busca Ctrl+K e da barra do celular, e a URL direta leva ao estado "Você não tem acesso a esta área.", com botão para Hoje. Área em `visualiza` mostra a página inteira, sem os botões de criar e editar, com o selo discreto "Somente leitura" ao lado do título.

**5. Configurações.** Membros, perfis e acessos são exclusivos do Super Admin, qualquer que seja o perfil. As demais abas de configuração (funis, etapas, campos, produtos, motivos, feriados, propostas) seguem a área `configuracoes` do perfil.

## 4. Decidido na implementação (ADM-64)

O `product-owner` apontou, com razão, que as decisões de 21/10 não cobrem alguns casos, e que uma delas conflita com decisão registrada. As escolhas abaixo foram tomadas para a rodada não travar; **cada uma está no relatório como pendência para o Felipe confirmar ou corrigir**, e o custo de mudar qualquer uma é baixo.

**a. O agrupamento da matriz segue o menu real.** A decisão do Felipe escreveu "agrupada como o menu" e em seguida descreveu outro agrupamento (Hoje dentro de Comercial, Empresas e Contatos dentro de Prospecção). O menu real, registrado na Bíblia em 15/10/2026 e no código, é: Início (Hoje), Cadastros (Empresas, Contatos), Comercial (Negócios, Tarefas, Propostas), Prospecção (Sequências, Listas, Formulários, Descadastros), Sistema (Configurações). Vale o menu real, com os nomes de grupo que o código já usa: configurar numa ordem e conferir o resultado noutra feriria a heurística 6. Um teste guarda que a matriz não se afaste do menu.

**b. A área `hoje` não pode ficar em `sem_acesso`.** O mínimo é `visualiza`, com trava no banco. Hoje é o fim da cadeia do login e o destino do botão da tela de bloqueio: em `sem_acesso` a pessoa entraria num laço (login manda para /hoje, /hoje manda para a tela de bloqueio, o botão dela aponta para /hoje).

**c. A área `tarefas` governa as telas de tarefa, não a tarefa dentro do negócio.** Quem tem `tarefas` em `sem_acesso` perde o item /tarefas no menu e a seção Tarefas da tela Hoje; a tarefa dentro do negócio continua, e segue a área `negocios`. A outra leitura quebraria a regra "todo negócio aberto tem pelo menos uma tarefa em aberto" (BIBLIA.md, seção 3): quem edita negócio não conseguiria criar a próxima tarefa, e o negócio ficaria num beco sem saída.

**d. A tela Hoje mostra cada bloco conforme a área dele.** A fila de envios, o motor, os indicadores e Precisa de ação seguem `sequencias`; a seção Tarefas segue `tarefas`; o aviso de proposta parada aparece para quem pode aprovar. O nível de `hoje` decide se a tela abre; o que aparece dentro dela é decidido por quem é dono de cada bloco. Confirmar um envio com aviso é escrita na área `sequencias`, não em `hoje`.

**e. Aprovar proposta exige a permissão à parte E pelo menos `visualiza` em `propostas`.** Aprovar o que não se pode abrir seria assinar no escuro. Não exige `edita`, porque aprovar não altera o conteúdo: proposta aprovada não muda. Isto reescreve a trava registrada no discovery de Propostas ("só admin aprova"), e as funções `aprovar_proposta` e `devolver_proposta` passaram a chamar `pode_aprovar_propostas()`.

**f. O item Configurações fica no menu para todo membro.** Dentro dele moram a senha, os aparelhos aprovados e a revogação do acesso do Claude, que são do próprio usuário, não administração. É a exceção escrita à regra "área em sem_acesso some do menu". A área `configuracoes` governa as abas de administração: elas somem em `sem_acesso` e abrem em modo de leitura em `visualiza`.

**g. Empresas e contatos são lidos por quem tem algum acesso.** Eles aparecem no negócio, na lista, na sequência, na tarefa e na tela Hoje. Amarrar a leitura só às áreas `empresas` e `contatos` faria a tela de Negócios abrir com o nome da empresa vazio, que é pior do que negar a tela. A regra: quem tem `visualiza` ou mais em qualquer área lê o cadastro; quem está com tudo em `sem_acesso` não lê nada. **A escrita continua presa à área própria.** O que as áreas `empresas` e `contatos` governam é a tela delas: o item do menu, a página e os botões.

**h. As tabelas de configuração são lidas por qualquer membro.** Funis, etapas, campos, produtos, motivos e linhas de negócio são o vocabulário do sistema: sem ler funil e etapa não existe tela de Negócios. Exigir `configuracoes >= visualiza` para ler deixaria a área de Configurações capaz de apagar a tela de Negócios. A escrita segue `configuracoes = edita`.

**i. "Último acesso" é o último sinal de vida no sistema.** O maior entre a última entrada (`auth.users.last_sign_in_at`) e o último uso de uma conexão MCP ativa. Só o login deixaria quem trabalha pelo Claude parecendo inativo, e a Bíblia trata o MCP como caminho legítimo de trabalho. `auth.users` não é lida pelo app: o dado sai pela função `membros_com_acesso()`, security definer, só para Super Admin.

**j. A busca Ctrl+K e o menu do celular filtram pelo perfil**, como a barra lateral. Oferecer tela que não abre é erro servido de bandeja (heurística 5).

**k. A Demo molPay fica visível para todo membro**, e não é área permissionável. É um portal estático servido de `public/`: esconder o link não esconderia o endereço, e nenhuma tela de bloqueio alcança esse caminho. Restringir de verdade seria servir a demo por rota autenticada, o que não cabe na Etapa 1.

**l. Acessos é página própria (`/configuracoes/acessos`), com duas abas: Membros e Perfis.** A aba Membros que existia em Configurações saiu: duas abas com o mesmo nome na mesma tela feririam a heurística 4. Página própria evita empilhar duas barras de abas, que não tem precedente no sistema. O caminho de volta é um link "← Configurações" no subtítulo.

**m. Perfis é configuração, não página de consulta.** Cartões, sem filtro, paginação nem Excel, como Funil de negócios. Quem consulta gente é a aba Membros, e lá a regra da seção 8 da Bíblia vale inteira: filtros (perfil, Super Admin), busca, ordenação, paginação e Exportar Excel.

## 5. Banco

O arquivo é `docs/banco/manual/2026-10-21-perfis-e-acessos.sql`, idempotente e sem apagar dados. Os testes são `docs/banco/manual/2026-10-21-perfis-e-acessos-testes.sql`, que roda inteiro dentro de uma transação terminada em `rollback`.

**Estrutura.** `perfis` (id, nome único sem distinguir maiúscula, descrição, `aprovar_propostas`, ativo, datas), `perfil_permissoes` (perfil_id, area, nivel, com check nos dois), `membros.perfil_id` e `membros.super_admin`, `convites.perfil_id`.

**Funções**, todas no padrão de `e_membro()` (security definer, `search_path ''`):

| Função | O que responde |
|---|---|
| `e_super_admin()` | Membro com `super_admin`, com a mesma checagem de MFA, aparelho e conexão MCP de `e_membro()` |
| `pode(area, nivel)` | Super Admin sempre sim; senão compara o nível do perfil ativo |
| `pode_aprovar_propostas()` | A permissão à parte, mais `visualiza` em propostas |
| `pode_ver_cadastros()` | Quem tem algum acesso lê empresas, contatos e linha do tempo |
| `pode_escrever_atividades()` | Quem edita negócios, empresas ou contatos |
| `pode_editar_configuracao()` | `configuracoes = edita` |
| `minhas_permissoes()` | O json que a tela e o MCP leem: Super Admin, perfil e o nível das onze áreas |
| `membros_com_acesso()` | A aba Membros, com o último acesso vindo de `auth.users` |
| `trocar_perfil_do_membro()` e `definir_super_admin()` | As duas escritas da aba Membros, com a checagem por dentro |

**Travas.** Gatilho de restrição adiado que recusa ficar sem Super Admin; gatilho que recusa `hoje = sem_acesso`; gatilho que copia o perfil do convite para o membro recém-criado (o gatilho `t_convite_para_membro`, de `auth.users`, não foi tocado).

**Mapa de tabela para área.** Está na seção 5 do arquivo SQL e no relatório da rodada.

**Correções de 21/10/2026, depois da aplicação no HML.** As três já estão aplicadas lá. Estão em `docs/banco/manual/2026-10-21-perfis-e-acessos-correcoes.sql` e também no arquivo principal, para o PROD receber tudo de uma vez.

1. **`pode_ver_cadastros()` ignora a área `hoje`.** Hoje nunca fica em sem acesso, então todo perfil tinha "algum acesso" e lia a base de empresas e contatos inteira, mesmo com tudo o mais desligado. Pego pelo teste 2.2.
2. **Cinco views estavam sem `security_invoker`** e rodavam com os direitos do dono, passando por cima de toda policy: `vw_empresas_lista`, `vw_contatos_lista`, `vw_fila_envios`, `vw_fila_hoje` e `vw_precisa_acao`.
3. **`esta_descadastrado(email)`**, security definer, responde sim ou não sem expor a lista. Consequência direta do item 2: com a view respeitando a policy de quem consulta, a coluna `descadastrado` passou a depender da área `descadastros`, e quem não a tinha via `descadastrado = false` em quem pediu para sair. A função entrou na view, no lugar da leitura direta, e em `emailDescadastrado`, que é o que o MCP usa antes de criar contato. **A `vw_contatos_lista` foi reescrita por inteiro**, e com isso o corpo dela passou a morar no repositório: tentar remendar a definição lida do banco produziu um recorte que levava junto os parênteses do `OR` da coluna, e a view sairia desbalanceada.

**Migração de dados.** Perfis "Admin" (tudo edita, aprova propostas), "Comercial" (tudo edita, `configuracoes` em visualiza, não aprova) e "Comercial sem prospecção" (listas, sequências, formulários e descadastros em sem acesso; `configuracoes` em visualiza; resto edita). Felipe: `super_admin = true`, perfil Admin. João: Comercial sem prospecção. Quem tinha papel comercial: Comercial. A coluna `papel` fica, marcada como obsoleta por `comment on column`, sem uso novo no código.

`e_admin()` deixa de ser chamada pelo app, mas **continua no banco** até a Etapa 2 terminar: a policy de `conexoes_mcp` ainda usa.

## 6. MCP

As ferramentas que já existem passam a respeitar as novas policies sozinhas, porque a sessão MCP usa o token da pessoa. Três mudanças:

- **Ferramenta nova, `minhas_permissoes`**, que chama a função do banco e devolve Super Admin, perfil, nível de cada área e se pode aprovar proposta. Serve para o Claude não confundir "não há negócios" com "você não tem acesso a Negócios".
- **Toda ferramenta de escrita confere a área antes de tentar.** Sem isso, escrever numa área sem permissão chegaria como erro cru do Postgres, ou pior: um `update` que a regra de linha não deixa casar com nenhuma linha não levanta erro nenhum, e a ferramenta responderia "não encontrado", que é mentira. A policy continua sendo a trava; o que a checagem acrescenta é a frase certa, em português.
- **Fora do MCP, por ser configuração de usuários:** criar e editar perfil, trocar o perfil de alguém e promover Super Admin. Vale a decisão de 16/10/2026: configurações e usuários não entram sem decisão explícita. Registrado em `docs/discovery/mcp.md`.

O aviso de proposta aguardando aprovação, na ferramenta `hoje`, passou a seguir `pode_aprovar_propostas()` em vez do papel admin.

## 7. Etapa 2 · ADM-65 · Visibilidade de funil

**Implementada em 21/10/2026.** Banco em `docs/banco/manual/2026-10-21-visibilidade-funil.sql`, testes em `-testes.sql`.

- Cada funil tem visibilidade **Todo mundo** (padrão), **Só eu** (privado) ou **Pessoas específicas**, e no terceiro caso cada pessoa entra com **Visualiza** ou **Edita**.
- **O acesso final é o menor entre o perfil e o funil.** Quem tem `negocios = visualiza` e Edita num funil continua só visualizando.
- Opção por funil: **"cada pessoa vê só os negócios em que é responsável"** (`so_proprios_negocios`). Super Admin e o dono do funil continuam vendo todos.
- **Tudo que está pendurado no negócio segue o funil**: produtos, cobranças, valores, anexos, histórico, as atividades com `negocio_id` (inclusive tarefas) e as propostas, com os itens e as cobranças delas.
- **Empresa e contato seguem a área deles**, não o funil. Uma empresa com negócio em funil privado continua visível; o negócio dela é que some.
- Só o Super Admin muda visibilidade, dono e acessos. Fora do MCP, por ser configuração.

### Como ficou no banco

`funis` ganhou `visibilidade`, `dono_id` e `so_proprios_negocios`; nasceu `funil_acessos` (funil, pessoa, nível). Três funções novas, no padrão security definer da ADM-64: **`nivel_no_funil(funil)`**, que já devolve o menor entre a área e o funil; **`pode_negocio(negocio, nivel)`**, que junta a isso o filtro de `so_proprios_negocios`; e **`pode_negocio_produto(negocio_produto, nivel)`**, para a cobrança, que é a única pendurada que não tem `negocio_id`. `minhas_permissoes()` passou a trazer a lista de funis alcançados, com o nível de cada um.

As policies de `negocios`, das cinco tabelas penduradas, de `atividades` com `negocio_id`, de `propostas`, `proposta_itens` e `proposta_cobrancas` passaram a cruzar a área com `pode_negocio`. `funis` e `funil_etapas` passaram a mostrar só o que a pessoa alcança, e com isso o seletor de funil e o `listar_funis` do MCP somem com os privados sem filtro próprio.

### Decidido na implementação

**a. Escrever proposta exige editar o funil, não só a área.** A área `propostas` diz o verbo; o funil do negócio diz se a proposta existe para esta pessoa. Quem só visualiza o funil não cria nem altera proposta dos negócios dele, que é a mesma regra do quadro sem arrastar.

**b. Gatilho como rede por baixo das funções security definer.** `criar_proposta`, `nova_versao_proposta`, `adicionar_produto_proposta`, `registrar_aceite_proposta` e as outras do fluxo de proposta conferem só `e_membro()` e IGNORAM policy. Em vez de reescrever bodies que não estão no repositório (o erro que a ADM-64 cometeu com a `vw_contatos_lista`), dois gatilhos em `propostas` e em `negocios` aplicam a regra em qualquer caminho de escrita. Eles deixam passar quando `auth.uid()` é nulo, que é o motor e as Edge Functions.

**c. A cobrança do negócio chega pelo produto.** `negocio_cobrancas` ganhou função própria, `pode_negocio_produto(negocio_produto_id, nivel)`, porque é a única pendurada que não tem `negocio_id`. E o laço que monta as policies das outras passou a conferir a coluna no `information_schema` antes, abortando com o nome da tabela e o que esperava encontrar, em vez de deixar o erro cru do Postgres sair do meio de um `execute format`.

**d. `funil_etapas` segue o funil.** Nome de etapa não é dado de cliente, mas é desenho de processo, e não há razão para mostrá-lo de um funil que a pessoa não enxerga. `etapa_campos` ficou de fora: ela pendura na etapa e guarda definição de campo.

**e. A lista de `funil_acessos` fica gravada mesmo fora de `pessoas`.** Voltar de "Todo mundo" para "Pessoas específicas" devolve a lista que estava lá, em vez de pedir tudo de novo.

**f. `e_admin()` saiu das policies, mas CONTINUA NO BANCO.** A última policy que a usava era a de `conexoes_mcp`, e a parte de admin dela nunca foi usada pela tela (ver `mcp.md`, seção 9, item 2): virou `e_super_admin()`. O drop é condicional, e na aplicação de 21/10/2026 **ele não removeu a função**: a varredura achou pelo menos um uso restante, provavelmente no corpo de outra função, e avisou em vez de apagar. É o comportamento desejado, e deixa a limpeza para quando esse uso for resolvido. Para saber quem é:

```sql
select 'função ' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname <> 'e_admin' and p.prosrc like '%e_admin%'
union all
select 'policy ' || pol.polname || ' em ' || c.relname
  from pg_policy pol join pg_class c on c.oid = pol.polrelid
 where coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') like '%e_admin%'
    or coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), '') like '%e_admin%';
```

## 8. Armadilhas

Estão escritas aqui porque cada uma já custou ou custaria uma rodada:

- **Tabelas penduradas no negócio, e nem todas penduram do mesmo jeito.** `negocio_anexos`, `negocio_historico`, `negocio_produtos` e `negocio_valores` têm `negocio_id`. **`negocio_cobrancas` não tem**: ela pendura em `negocio_produtos`, e chega ao negócio por `negocio_produto_id`. Tratá-la como as outras foi o que derrubou a primeira aplicação da ADM-65 no HML, em 21/10/2026. O mesmo vale do outro lado: `proposta_itens` liga por `proposta_id` e `proposta_cobrancas` por `proposta_item_id`. Conferir a coluna real antes de escrever a policy custa um minuto; descobrir no erro do Postgres custa uma rodada.
- **Função security definer ignora policy.** Todo o fluxo de proposta é definer e confere só `e_membro()`: a regra nova valeria só para quem entrasse pela tela. Onde o corpo da função não está no repositório, um gatilho é mais seguro do que reescrevê-la de cabeça.
- **Chave estrangeira em coluna de dono.** `funis.dono_id` aponta para `auth.users`, então teste nenhum pode inventar um id: ou existe um segundo usuário no banco, ou o teste é pulado com aviso.
- **Telas que agregam.** A tela Hoje e o perfil da empresa juntam dado de várias áreas. Permissionar a tela inteira esconde demais; permissionar bloco a bloco é mais trabalho e é o certo.
- **O motor de sequências roda sem usuário.** Edge Functions e o agendador `pg_cron` usam a chave de serviço, que ignora a regra de linha. Nenhuma policy desta rodada os afeta, e isso foi conferido um a um (ver o relatório da ADM-64).
- **A sessão MCP é a da pessoa.** O Claude alcança o que a pessoa alcança, nem mais nem menos. Quem esquecer disso vai achar que o MCP tem acesso próprio.
- **Views sem `security_invoker`.** Uma view que roda com os direitos do dono passa por cima de toda policy. A seção 7 do arquivo SQL tem a consulta que encontra qualquer uma nesse estado. Cinco estavam assim no HML, e ligar a opção trouxe a armadilha seguinte.
- **Remendar a definição de uma view lida do banco não vale o risco.** Escrever o corpo inteiro no arquivo é mais longo e é o certo: dá para ler, revisar e versionar, e o `create or replace view` já recusa mudança de coluna.
- **Permissionar uma tabela muda o que as colunas derivadas respondem.** A coluna `descadastrado` de `vw_contatos_lista` era um `EXISTS` em `descadastros`. Com a view respeitando a policy de quem consulta, ela passou a responder "não está descadastrado" para quem não tem a área, o que fere uma regra inviolável. Toda pergunta de "esta pessoa pode ser abordada?" tem de passar por função security definer, nunca por leitura direta da tabela: `esta_descadastrado()`. Vale para a view, para `emailDescadastrado` e para qualquer lugar novo que precise da resposta.
- **Área sempre ligada não serve para medir acesso.** `pode_ver_cadastros()` perguntava "tem alguma área diferente de sem acesso?", e `hoje` nunca fica em sem acesso. A resposta era sempre sim. Qualquer contagem desse tipo precisa excluir as áreas que o banco obriga a ficar ligadas.
- **A leitura da própria linha de `membros` tem de ficar aberta.** O middleware confere "é membro?" antes de aprovar o aparelho, e `e_membro()` exige aparelho aprovado: trocar essa policy por `e_membro()` mandaria todo mundo para /sem-acesso no primeiro acesso de um aparelho novo.

## 9. Fora do escopo

- **Hierarquia de gestor** (ver o time, ver só a própria equipe).
- **Empresa privada** ou visibilidade por empresa.
- **Auditoria de mudanças de permissão**: quem mudou o quê, e quando.
- **Permissão por campo**: esconder ou travar um campo específico dentro de uma tela.

## 10. Pendências

As da seção 4, cada uma repetida no relatório da rodada, mais:

1. A Demo molPay continua alcançável por URL para quem tiver o endereço. Virar rota autenticada é trabalho próprio.
2. Não há registro de quem mudou um perfil nem quando. Entrou em "fora do escopo"; se virar necessidade, é item novo.
