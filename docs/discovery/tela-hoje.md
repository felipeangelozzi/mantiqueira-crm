# Discovery · A nova tela Hoje
Data: 21/10/2026 · Status: aprovado · Jira: ADM-66

**O design não passou pelo Claude Design, por decisão do Felipe.** Vale a decisão de processo de 14/10/2026: seguir o Design System Órbita (`ob-*`) e os padrões das telas que já existem.

## 1. Problema e resultado esperado

**Problema.** A tela Hoje foi desenhada quando o sistema era o bot de sequências: resumo do dia, motor de envios, os quatro indicadores (Na fila, Responderam, Erros, Envios de hoje) e a fila. Com os perfis da ADM-64, **quem não alcança a área `sequencias` abre uma Hoje quase vazia** — é o caso do João, que é Comercial sem prospecção. A tela de entrada do sistema, aquela para onde todo login termina, não mostra nada para quem vende.

**Resultado.** Hoje passa a ser a tela de quem vende: o que a empresa está dizendo, o que eu prometi fazer, o que está esfriando e o que espera em outro lugar. O painel de envios não some: ele vai para onde é a função inteira.

## 2. Decisões (21/10/2026)

**1. O painel de envios migra para o topo de Sequências.** Resumo do dia, motor (última execução, próxima, janela), os quatro indicadores, a fila do dia com os filtros Todos / Com aviso / Erros e o "Pausar todas as sequências". Mesmo comportamento, só muda de lugar, e segue a área `sequencias` como o resto da página.

**2. A nova Hoje, de cima para baixo:**

- **a) Faixa de recados.** Só o Super Admin publica. Recado tem título, texto curto, link opcional, tom (informativo, atenção, comemoração), início e fim de exibição, e "fixar". Fora do período, some. Sem recado vigente, a faixa não aparece. O membro pode dispensar um recado não fixado, e a dispensa é por pessoa. O Super Admin gerencia em **Configurações > Recados**, que é página de consulta e por isso tem filtros, ordenação, paginação e Exportar Excel.
- **b) Minhas tarefas de hoje.** Atrasadas primeiro, depois as de hoje; concluir ali mesmo, com o pedido da próxima tarefa como já funcionava. Segue a área `tarefas`.
- **c) Meus negócios que pedem atenção**, em três grupos: sem tarefa em aberto; parados além do prazo da etapa; fechamento previsto nesta semana. Segue a área `negocios` e a visibilidade de funil da ADM-65.

  > **Revista em 09/11/2026 (ADM-72).** São **dois** grupos aqui: sem tarefa em aberto e fechamento previsto nesta semana. **Os parados além do prazo da etapa saíram para um bloco próprio**, "Negócios parados", recolhido por padrão e abaixo deste — virou o item **c2** da lista. O motivo: parado é o grupo mais numeroso e o único com selo vermelho, e no meio do bloco empurrava para baixo o que pede decisão hoje. Parado é dívida acumulada, informação de apoio: um negócio parado há três semanas não fica pior por esperar até a tarde. A regra de cálculo não mudou (decisão 3), nem os dados: a `vw_negocios_atencao` continua devolvendo os três motivos.

- **c2) Negócios parados** (ADM-72), recolhido por padrão, com o contador sempre visível no cabeçalho ("Negócios parados (4)"). Aberto, lista cada negócio com nome (link para o negócio), empresa e funil, e os dias na etapa com o prazo dela. Sem nenhum parado, o bloco não aparece. O estado aberto ou recolhido fica no `localStorage`, por pessoa, com o padrão recolhido. Segue a área `negocios`, como o item c.
- **d) Pendências de outras áreas**, como atalho e só se o perfil alcança a área: "N contatos responderam · ver em Sequências" e "N propostas para aprovar" (só quem pode aprovar). É um cartão pequeno com link, não a fila inteira.
- **e) A estrutura fica preparada para módulos futuros** (agenda, metas, WhatsApp): cada bloco declara a área que exige, e a tela mostra o que `minhas_permissoes()` permite.

**3. "Parado" é por etapa.** `funil_etapas.dias_limite`, inteiro, nulo por padrão. Nulo quer dizer que a etapa não alerta. Etapas de Ganho e Perdido nunca alertam. Editável em Configurações > Funil de negócios, na edição da etapa: "Alertar se parado há mais de N dias". Usa `negocios.etapa_desde`.

> **Revista em 09/11/2026 (ADM-73).** A cobrança virou **configuração da etapa, em duas perguntas independentes**, e a natureza saiu do cálculo dos alertas:
>
> - **"Pede tarefa?"** (sim/não), em `funil_etapas.pede_tarefa`, boolean not null default true. Desligada, negócio na etapa nunca gera `sem_tarefa`.
> - **"Prazo na etapa"** (dias ou "Sem prazo"), que é o `dias_limite` de sempre — nada mudou nele no banco, só o nome que a tela dá ao nulo: de "a etapa não alerta" por omissão para uma opção que se escolhe. O campo na tela deixou de se chamar "Alertar se parado há mais de N dias".
>
> O que isso conserta: negócio em etapa de natureza **congelada** continuava cobrado — entrava em "sem próximo passo" por não ter tarefa agendada, e entraria em "Negócios parados" se a etapa tivesse prazo. Congelar é justamente dizer "não quero ver isso agora". Em vez de uma exceção para `congelado`, que deixaria cada natureza nova virando um `case` na view, a cobrança passou a ser configurável em qualquer etapa.
>
> **Ganho e Perdido continuam fora dos alertas**, mas por serem negócio FECHADO: isso já vinha de `vw_negocios_lista.aberto`, que tira ganho, perdido, cancelado e finalizado. O `b.natureza not in ('ganho','perdido')` que sobra no motivo `parado` da `vw_negocios_atencao` é redundante desde sempre, e ficou onde estava: trocar a view para não mudar comportamento nenhum não se paga.
>
> **`sem_tarefa` passou a respeitar "Pede tarefa?" na `vw_negocios_lista`**, e não na view de atenção — é de lá que a Hoje, o kanban, a lista, o Excel, o filtro "sem tarefa" e o contador de negócios sem tarefa leem. A view ganhou `pede_tarefa` e `dias_limite` como colunas no fim.
>
> **O que NÃO mudou:** `fecha_semana`, que é a previsão do negócio e não olha a etapa; e as tarefas em si — tarefa marcada à mão aparece normalmente em negócio de etapa que não cobra nada, porque a regra é só sobre o alerta automático.

**4. O Super Admin abre no próprio dia**, com um controle segmentado de duas posições no topo: **"Meu dia"** (padrão) e **"Dia do time"**. No dia do time, os blocos b e c mostram de quem é cada item. Membro comum não vê o seletor. A escolha fica na URL e vale a sessão.

> **Revista em 21/10/2026, no mesmo dia.** A primeira versão tinha três opções, com uma lista suspensa que incluía cada pessoa do time. O filtro por pessoa saiu: quem precisa olhar o trabalho de alguém em particular tem as consultas de Negócios e de Tarefas, com filtro de responsável, ordenação e Excel. Na tela Hoje ele era um terceiro estado para uma pergunta de dois lados, e uma lista que cresceria com o time.

## 3. Como ficou no banco

`docs/banco/manual/2026-10-21-nova-tela-hoje.sql`, com os testes em `-testes.sql`.

- **`funil_etapas.dias_limite`**, inteiro nulo, com `check (dias_limite is null or dias_limite > 0)`.
- **`recados`** (título, texto, link, tom, período, fixado, ativo) e **`recado_dispensas`** (recado, pessoa), com RLS: o Super Admin lê tudo e escreve; qualquer membro lê **só os vigentes**, e a vigência é decidida pela policy, não pela tela. A dispensa é por pessoa, e nem o Super Admin vê a dos outros.
- **`vw_negocios_atencao`**, com `security_invoker = on`, montada **sobre a `vw_negocios_lista`**. Devolve uma linha por motivo: `sem_tarefa`, `parado` ou `fecha_semana`.

**Nada de regra só na tela:** "parado" e "vigente" são conta do banco.

## 4. Decidido na implementação

**a. A view é montada sobre a `vw_negocios_lista`, e não sobre as tabelas.** Ela já calcula `sem_tarefa`, `dias_na_etapa` e `aberto`, e o corpo dela não está no repositório: refazer essas contas criaria uma segunda definição de "negócio sem tarefa", que envelheceria sozinha. De quebra, empilhar uma view `security_invoker` sobre outra preserva a visibilidade de funil da ADM-65 sem nenhum trabalho extra. O arquivo **para** se a `vw_negocios_lista` não existir ou estiver sem `security_invoker`.

**b. Um negócio pode aparecer em dois grupos.** Sem tarefa E parado há três semanas são dois problemas; juntá-los num só esconderia metade do trabalho.

**c. "Fecham esta semana" não tem piso.** A condição é `previsao_fechamento <= hoje + 6`, sem limite inferior: uma previsão que já passou continua pedindo atenção, e com um piso ela nunca mais apareceria. A tela mostra a data de cada linha e marca "atrasada" quando ela ficou para trás.

**d. Recados não pertencem a área nenhuma.** São comunicação do Super Admin para o time inteiro, e por isso o bloco aparece para qualquer membro. O mesmo vale para o bloco de pendências, que já chega filtrado por quem o monta.

**e. O bloco de pendências só consulta o que vai mostrar.** Perguntar e jogar fora funcionaria, mas gastaria uma ida ao banco por bloco escondido, em toda abertura da tela.

**f. A lista de feriados passou a ser pedida à parte.** Ela vinha junto da fila de envios, que mudou de tela, e serve para o formulário da próxima tarefa sugerir um dia útil. Sem isso a sugestão cairia em feriado.

**g. O período do recado é conferido duas vezes.** A policy filtra, e a leitura repete o recorte. Não é desconfiança da policy: para o **Super Admin** ela entrega tudo, inclusive o agendado e o encerrado, porque é ele quem gerencia a lista — e na faixa da tela Hoje ele tem de ver o mesmo que os outros.

**h. Link de recado só aceita `http` e `https`.** Quem publica recado é quem mais pode estragar: um `javascript:` colado no campo viraria link clicável na tela de todo mundo.

## 5. MCP

- **`hoje` passou a devolver o novo conteúdo**: recados no ar, minhas tarefas, negócios que pedem atenção (com o motivo e o prazo da etapa) e o que espera em outras áreas, tudo conforme o perfil. Para Super Admin aceita o parâmetro `pessoa`, que **só aceita `"time"`**; omitido, é o dia de quem está conectado. Para olhar o trabalho de uma pessoa, `listar_tarefas` e `listar_negocios` filtram por responsável.

  > **Revista em 09/11/2026 (ADM-72).** Os parados saíram de `negociosQuePedemAtencao` e viraram a chave `negociosParados`, **a última da resposta**, depois do que espera em outras áreas. Mesmos dados e mesmo resumo por negócio (dias na etapa e prazo da etapa); muda só a ordem de leitura, acompanhando a tela. Sem nenhum parado a chave não sai, como as outras listas vazias.
  >
  > **Revista em 09/11/2026 (ADM-73).** `listar_funis` passou a devolver, em cada etapa, `pedeTarefa` ("sim"/"não") e `prazoDias` (o prazo, ou `null` para "sem prazo"). As duas vão SEMPRE, inclusive quando a resposta é "não" e `null`: omitir faria o Claude ler ausência como "não configurado" em vez de "não cobra". A ferramenta `hoje` segue a mesma regra sem mudar de código, porque lê a view. **Editar etapa pelo MCP ficou de fora** por decisão: configuração de funil é tela, pela regra de configurações de 16/10/2026.
- **`painel_sequencias` é a ferramenta nova**, com o que saiu da Hoje: fila do dia, motor, enviados e as respostas que precisam de ação. Exige a área `sequencias`, e devolve uma frase clara a quem não a tem — vazio e "não é seu" se parecem demais.
- **Fora do MCP:** criar, editar ou inativar recado. É comunicação do Super Admin, e entra na regra de configurações de 16/10/2026.

## 6. Armadilhas

- **View nova não nasce legível.** `create view` não concede nada a `authenticated`, e sem `grant select` a tela e o MCP levam "permission denied for view" mesmo com a policy certa. Foi o que derrubou a primeira aplicação desta migration no HML. O arquivo passou a conferir o schema inteiro atrás de view sem grant, e de view aberta para `anon`.
- **Mover um painel de tela não é só mover arquivos.** A fila de envios carregava a lista de feriados, que a seção de tarefas usava sem saber. O que viaja junto de uma consulta só aparece quando ela sai de perto.
- **View empilhada herda o `security_invoker` da de baixo, mas só se a de baixo tiver.** Por isso o arquivo confere antes de criar, em vez de confiar.
- **`dias_limite` em etapa de Ganho ou Perdido não faz nada.** O campo nem aparece nessas naturezas, e a view ignora de qualquer forma: são duas travas para a mesma coisa, de propósito.

## 7. Fora do escopo

- Agenda, metas e WhatsApp na tela Hoje. A estrutura de blocos está pronta; os módulos não existem.
- Recado por pessoa ou por perfil: hoje todo recado vale para o time inteiro.
- Notificação de recado por e-mail ou push.
- Histórico de quem leu ou dispensou cada recado. A dispensa é gravada, mas ninguém a consulta: ela é da pessoa.
