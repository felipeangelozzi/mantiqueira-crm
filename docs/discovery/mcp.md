# Discovery · Servidor MCP
Data: 16/10/2026 · Status: aprovado · Jira: ADM-52 (protocolo: ADM-53) · Apetite: 3 etapas (1 · Login e conexões, 2 · MCP de consulta, 3 · MCP de escrita)

## 1. Problema e resultado esperado
**Problema.** Para responder "o que tenho para hoje?" ou "me mostra o negócio da Colli Bike", o Felipe precisa abrir o sistema, achar a tela, filtrar e ler. O Claude, que já é onde ele pensa o trabalho, não enxerga nada do CRM.

**Resultado.**
- Perguntar ao Claude e receber a resposta com os dados reais do Sistema Órbita, sem copiar e colar.
- O acesso é do próprio membro, com as permissões dele, e pode ser cortado a qualquer momento.

## 2. Usuários e ganho
- Quem usa: Felipe e, depois, Tayclon. Cada um conecta a própria conta.
- Ganho: consultar o CRM na conversa, sem trocar de janela nem montar filtro.

## 3. Decisões (16/10/2026)
**Onde roda.** Na Vercel, como rota do próprio app: `https://hml.orbitasolutions.com.br/mcp` e, depois da promoção, `https://admin.orbitasolutions.com.br/mcp`. Não é serviço separado, não tem Redis e não tem sessão: cada requisição traz o token e monta o seu servidor.

**Login.** OAuth 2.1 Server do Supabase Auth (beta). O Claude entra como o usuário, e o RLS decide o que ele alcança. Nada de chave fixa, nada de service role. A tela de autorização é `/oauth/consent`, que exige sessão, MFA e aparelho aprovado como qualquer outra página.

**Como a conexão vale como aparelho.** `e_membro()` exige MFA (`aal2`) e o cabeçalho do aparelho aprovado. O Claude não tem cookie de aparelho, então veria tudo vazio. A conexão autorizada em `/oauth/consent`, que só um membro logado, com MFA, num aparelho aprovado consegue criar, passa a valer como aparelho para tokens que trazem `client_id`. `e_admin()` **não** muda: nada de admin passa pelo MCP.

**Revogação.** Em Configurações, aba Conexões. Corta o acesso na requisição seguinte (a rota chama `tocar_conexao_mcp()` a cada chamada) e revoga o grant no Supabase, para o Claude pedir autorização de novo em vez de reaproveitar o consentimento antigo.

**Primeira versão: só consulta.** Criar negócio, mover etapa, tarefas, anotação e anexos ficam para a etapa seguinte.

**Histórico.** Quando a escrita existir, o histórico registra a pessoa com a marca "via Claude". Na etapa de consulta não há nada a registrar: consultar não é atividade do comercial. O que fica guardado é o último uso da conexão, que a tela Conexões mostra.

**Protocolo (ADM-53).** Regra de negócio mora no banco (funções, triggers, RLS) ou numa camada de servidor compartilhada, nunca só na tela. A tela e o MCP chamam a mesma coisa: as funções de `src/lib/consultas` passaram a receber o cliente do Supabase como parâmetro, e o MCP entrega o cliente do token no lugar do de cookies.

## 4. Etapas 1 e 2: consulta (16/10/2026)
Todas só de leitura, com descrições em português, parâmetros validados com zod, limite padrão 20 e máximo 100, sempre devolvendo ids para uso futuro.

| Ferramenta | O que devolve |
|---|---|
| `listar_funis` | Funis ativos e as etapas de cada um (id, nome, ordem, natureza) |
| `buscar_empresas` | Empresas por nome ou CNPJ, na ordem da tela de Empresas |
| `ver_empresa` | Dados da empresa, contatos, negócios e histórico recente |
| `buscar_contatos` | Contatos por nome, e-mail ou empresa, com o sinal de descadastrado |
| `ver_contato` | Dados do contato, empresa, sequências, negócios e histórico |
| `listar_negocios` | Negócios por funil, etapa, texto e situação (abertos é o padrão) |
| `ver_negocio` | Produtos e cobranças, valores e RAP, contato, tarefas em aberto, propostas, campos da etapa, anexos (só nome e tipo) e histórico de etapas. Desde 30/10/2026 também as premissas de TPV, a quebra da RAP em cliente e adquirente e os avisos da política molPay |
| `simular_rap` | Os doze meses da RAP molPay, sem gravar nada. Premissas opcionais sobrescrevem as gravadas só na resposta (30/10/2026) |
| `atualizar_premissas_negocio` | Grava as premissas de TPV e devolve a RAP recalculada. É por ela que o dossiê grava o TPV, com `origem = dossie` (30/10/2026) |
| `listar_tarefas` | Tarefas em aberto, por situação e tipo |
| `hoje` | O mesmo da tela Hoje: fila do dia, Precisa de ação e tarefas vencidas e de hoje |
| `listar_propostas` | Propostas por status, só a versão atual de cada número |
| `ver_proposta` | Itens, cobranças, totais e condições. Os dados, nunca o PDF |
| `listar_sequencias` | Sequências com lista, etapas e contagem por situação |
| `ver_sequencia` | Passos (assunto e corpo) e inscrições por situação |
| `minhas_permissoes` | O que você alcança: Super Admin, perfil, nível de cada área e se pode aprovar proposta (ADM-64) |

**Regras que o MCP repete, não contorna.**
- O aviso de propostas aguardando aprovação em `hoje` só aparece para quem pode aprovar, como na tela (ADM-36, seção 8, e ADM-64). Até 21/10/2026 a regra era "só admin".
- Contato descadastrado vem marcado, e as instruções do servidor proíbem sugerir abordagem.
- A RAP vem com aviso na descrição: é número interno de gestão e nunca vai para material de cliente. O mesmo vale para RAP cliente, RAP adquirente e a comissão do adquirente (30/10/2026).
- O campo `fap` continua saindo ao lado de `rap`, com o mesmo número, só na v1.0.14: é alias obsoleto, para não quebrar skills que já o leem.

## 5. O que ficou fora das etapas 1 e 2
- **Escrita de qualquer tipo.** Criar negócio, mover etapa, criar ou concluir tarefa, anotação, anexo.
- **Conta de envio e token do Gmail.** O segredo mora no Vault (BIBLIA.md, seção 3). Nem o token, nem e-mail da conta, nem remetente, nem limite diário. **Revisto na ADM-44 (22/10/2026):** o e-mail da conta e o estado dela passaram a aparecer em `ver_sequencia`, `listar_sequencias` e `painel_sequencias`, pelo motivo da seção 7. Token, assinatura do remetente e a edição do limite continuam fora.
- **Token de descadastro** e qualquer dado que permita descadastrar alguém pelo MCP.
- **Arquivos.** Anexos do negócio saem só como nome e tipo; o conteúdo e as URLs assinadas de Storage ficam de fora. O PDF da proposta também.
- **Listas de prospecção** (`/listas`): entraram na ADM-62, em 20/10/2026. Até ali não havia ferramenta nenhuma.
- **Descadastros, formulários do site e configurações do sistema.**
- **Admin ver as conexões dos outros membros.** A tela mostra só as suas, mesmo que a política de linha permita mais.

## 6. Etapa 3: escrita (17/10/2026)

As ferramentas de escrita. Todas com `readOnlyHint: false` e `destructiveHint: false`, parâmetros validados com zod e ids em formato uuid.

| Ferramenta | O que faz |
|---|---|
| `listar_produtos` | Produtos ativos do catálogo, com linha de negócio e resumo das cobranças |
| `listar_membros` | Pessoas do time, para escolher responsável |
| `listar_motivos_perda` | Motivos de perda ativos |
| `criar_empresa` | Cadastra empresa, com logo opcional. Repetida por CNPJ, site ou nome não é criada |
| `atualizar_empresa` | Muda os dados da empresa e o logo: troca, ou tira |
| `criar_contato` | Cadastra contato. Mesmo e-mail não é criado; e-mail descadastrado é recusado |
| `criar_negocio` | Cria negócio no funil, com produtos opcionais |
| `mover_negocio` | Move de etapa, com os campos obrigatórios e o motivo de perda |
| `preencher_campos` | Grava valores dos campos da etapa |
| `adicionar_produto_negocio` | Põe produto no negócio e devolve os valores recalculados |
| `criar_tarefa` | Cria tarefa com data e hora de São Paulo |
| `concluir_tarefa` | Conclui, ou reabre com `concluida: false` |
| `registrar_anotacao` | Anotação na linha do tempo do negócio, da empresa e do contato |
| `anexar_arquivo` | Anexa arquivo de até 3 MB, em base64 |
| `preparar_envio_anexo` e `confirmar_envio_anexo` | Arquivos maiores, por endereço assinado do Storage |
| `listar_listas` | As listas de prospecção, com critérios, contagem e sequências que usam. Só as ativas, por padrão |
| `ver_lista` | Uma lista por inteiro: critérios, contatos à mão, amostra dos membros e a contagem total |
| `criar_lista` | Cria lista por critério e/ou com contatos à mão. Recusa lista sem nenhum dos dois |
| `editar_lista` | Muda nome, critérios e contatos à mão. Avisa o efeito quando há sequência ativa |
| `inativar_lista` e `reativar_lista` | Tira e devolve a lista à circulação. Sequência ativa segura a inativação |

### Decisões desta etapa

**A regra mora numa camada só.** O núcleo de cada escrita saiu das server actions para `src/lib/operacoes/*`, no mesmo desenho de `src/lib/consultas`: a função recebe de onde vem o cliente do Supabase. A tela não passa nada e segue com o cliente de cookies; o MCP passa o cliente do token. As actions viraram cascas que chamam a operação e recarregam as telas. Sem isso, a mesma regra existiria em dois lugares, e duas cópias viram duas regras na primeira correção.

**Funil fica fora.** Criar e editar funil, etapa, campo, produto, usuário e aparelho continua só na tela. É configuração de admin, e `e_admin()` exige aparelho aprovado, que o MCP não tem. Não é limitação a contornar: é a decisão de 16/10/2026 valendo.

**Duplicidade.** `criar_negocio` não cria quando já existe negócio aberto da mesma empresa no mesmo funil; devolve o que existe, e só cria com `permitirDuplicado` depois que a pessoa confirmar. Vale igual pelo contato, quando o negócio não tem empresa. Negócio fechado não conta. `criar_empresa` usa a mesma `empresaDuplicada` da tela (CNPJ e domínio do site), mais o nome, que é o que o Claude tem quando vem do Apollo e ainda não sabe o CNPJ. `criar_contato` compara pelo e-mail.

Na tela, repetido é aviso com link, nunca trava. Pelo MCP vale o mesmo, de outro jeito: a ferramenta devolve o que achou, o Claude mostra à pessoa, e ela decide. O que muda é o formato, não o princípio.

**O logo em dois caminhos.** `criar_empresa` e `atualizar_empresa` aceitam `logoUrl`, um endereço que o servidor baixa, e `logoConteudo`, a imagem em base64 na própria chamada — que é o caminho de quando a pessoa colou a imagem no chat e não existe URL pública. Os dois terminam na mesma gravação, com as regras de `problemaDoLogo`: PNG, JPG ou WEBP, até 2 MB já decodificados. O tipo quem decide são os bytes, não o `logoTipo` informado: o caminho no bucket leva a extensão derivada do tipo, e aceitar o que foi anunciado gravaria um JPEG chamado `.png` num bucket público. `logoUrl`, `logoConteudo` e `removerLogo` são um caminho só por chamada; mais de um é recusado. Desde 20/10/2026 a estrutura do arquivo é conferida antes de gravar (`problemaNaEstrutura`), porque a assinatura inicial sozinha deixou passar um PNG corrompido: no PNG vale o CRC-32 de cada bloco; no JPEG e no WEBP, que não têm soma de verificação, dá para pegar truncado e cabeçalho mentiroso, e nada além disso. Falhar o logo não derruba o cadastro: a empresa fica e o retorno traz `avisoDoLogo`.

**Listas entraram, e com uma trava.** Até 20/10/2026 listas de prospecção estavam fora do MCP de propósito. Entraram na ADM-62 junto com a correção do defeito que as motivou: `lista_membros` tratava critério vazio como "sem filtro", e lista sem critério nenhum devolvia a base inteira — duas listas nasceram assim em produção, pelo salvamento automático do editor.

A regra nova é uma só, e vale nos três lados: **lista sem critério resolve só os contatos postos à mão**. Ela mora em `temCriterio` e `problemaDaLista`, em `src/lib/listas.ts`, que é função pura; a tela usa para desabilitar o botão com o motivo à vista, `src/lib/operacoes/listas.ts` usa antes de gravar, o MCP usa antes de chamar a operação, e `lista_membros` aplica no banco. Quatro lugares, um texto.

Duas decisões de desenho das ferramentas:

- **Toda resposta traz a contagem de contatos.** `criar_lista`, `editar_lista`, `reativar_lista` e as duas de leitura devolvem quantos a lista resolve agora. É o número que separa "a lista certa" de "a base inteira", e foi a falta dele que deixou o engano passar. `editar_lista` ainda compara antes e depois quando há sequência ativa, dizendo quantos entram e quantos saem — e que quem já está inscrito continua inscrito, porque sair da lista não desinscreve ninguém.
- **Os valores válidos vão na descrição.** Segmento e qualidade são listas fechadas e aparecem por extenso nos parâmetros. Lote é texto livre vindo da importação, então não cabe em enum: `listar_listas` devolve `lotesDisponiveis` junto, e a descrição manda buscar lá em vez de adivinhar.

Lista de teste virou trava explícita: ela não aceita critério, nem pela tela, nem pelo MCP, nem pelo banco. Antes a flag ignorava os filtros em silêncio, o que permitia uma lista de teste com critério mandar a sequência inteira para prospect de verdade em cerca de uma hora.

**Anexos em dois caminhos.** Até 3 MB o conteúdo vai em base64 na própria chamada. Acima disso, `preparar_envio_anexo` devolve um endereço assinado do Storage e `confirmar_envio_anexo` grava a linha, só depois de conferir que o arquivo chegou. O 3 MB é limite de transporte, não do sistema: o anexo continua indo até 10 MB, que é o limite de `TAMANHO_MAXIMO_ANEXO`. O corpo da requisição na Vercel tem teto de 4,5 MB, e o base64 engorda o arquivo em cerca de um terço.

**Origem por default de coluna.** `negocios`, `negocio_historico`, `atividades` e `negocio_anexos` ganharam `origem`, com default `public.origem_requisicao()`, que devolve `claude` quando o token tem `client_id`. É default de coluna, e não campo que o app manda, por dois motivos: o histórico de etapa é gravado por gatilho, que o app não controla, e assim nenhum insert pode mentir sobre a própria origem.

**Etapa de entrada.** Sem etapa informada, o negócio entra na primeira etapa ativa que não fecha o negócio, na ordem do funil. Congelado conta como aberta. Funil só com etapa fechada recusa a criação: nascer em Ganho ou Perdido é pior que não nascer.

**Confirmação de ganho e perda.** `mover_negocio` para etapa de natureza `ganho` ou `perdido` exige o parâmetro `confirmacao` com o texto "confirmo". Sem ele a ferramenta não move e devolve o que fazer. Etapa aberta não pede confirmação: mover entre etapas abertas é o dia a dia do funil, e pedir confirmação para isso só ensinaria a confirmar no automático. A razão de ser trava, e não recado nas instructions, é a da Bíblia: orientação em texto não é trava, e as duas etapas fecham o negócio.

**Onde a marca "via Claude" aparece.** Só onde a tela já mostra autoria: histórico de etapas do negócio, anexos, anotações e linha do tempo de empresa e de contato, tarefas concluídas do negócio, e o cadastro no perfil da empresa e do contato. Não aparece nas telas de trabalho, que são `/tarefas`, a seção Tarefas da tela Hoje e o cartão do kanban: ali quem fez não ajuda a decidir o que fazer agora, e a marca repetida em toda linha briga com a lei de Miller. O Excel exportado também fica sem coluna de origem por enquanto.

**O aviso de duplicidade na tela fica no ADM-54.** Hoje o MCP avisa que já existe negócio aberto da mesma empresa no funil, e a tela de criar negócio não avisa. A diferença está registrada e some quando o ADM-54 levar o mesmo aviso para a tela.

## 7. O que ainda fica fora
- **Excluir qualquer coisa.** Nada no sistema é excluído, só inativado, e inativar é configuração.
- **Proposta:** gerar, enviar, aprovar, recusar. Sai da empresa e vai para o cliente.
- **Sequências:** ativar, pausar, inscrever contato, disparar e-mail.
- **Configurações:** funis, etapas, campos, produtos, cobranças do catálogo, motivos de perda, usuários e aparelhos.
- **Conectar, reconectar e desativar o Gmail de alguém.** Decisão 6 do Felipe na ADM-44: configuração e segurança ficam fora do MCP, como já valia para perfis, membros e aparelhos. Conectar depende do consentimento da pessoa na tela do Google, que não existe num conector; e dar a um agente o caminho de trocar a caixa de envio de alguém é exatamente o tipo de poder que a seção 3 da Bíblia mantém fora.
- **O token do Gmail**, sempre. Ele mora no Vault e não sai de lá nem para a tela.
- **O limite diário**, para ler e para escrever: quem o altera protege ou arrisca a reputação do domínio inteiro.
- **Descadastros e formulários do site.** Listas de prospecção saíram desta lista na ADM-62.

**O que ENTROU na ADM-44, e por quê.** `ver_sequencia`, `listar_sequencias` e `painel_sequencias` passaram a dizer por qual conta a sequência envia: o e-mail da conta, de quem ela é e se está conectada. Com um Gmail por comercial, "a sequência X está ativa" sem dizer de qual caixa ela sai é meia resposta, e no painel o total de envios do dia esconde uma pessoa no limite e duas paradas. É leitura de rotina sobre o próprio trabalho, não configuração, e o que o MCP mostra é o mesmo que a tela já mostra a quem alcança Sequências.

## 8. Banco
`docs/banco/manual/2026-10-17-mcp-conexoes.sql`: tabela `conexoes_mcp`, as funções `conexao_mcp_valida()`, `registrar_conexao_mcp()`, `revogar_conexao_mcp()` e `tocar_conexao_mcp()`, e `e_membro()` ampliada. Não apaga dados.

`docs/banco/manual/2026-10-17-mcp-origem.sql`: a função `origem_requisicao()` e a coluna `origem` em `negocios`, `negocio_historico`, `atividades`, `negocio_anexos`, `empresas` e `contatos`. Já aplicado em HML e PROD pelo Claude em 17/10/2026; o arquivo fica só como registro.

## 9. Decidido em 17/10/2026
O Felipe aprovou este discovery e fechou as pendências que o PO tinha levantado.

1. **Texto da tela de autorização.** Vale: "O Claude entra como você e enxerga só o que você enxerga. Nesta versão ele só consulta, não cria nem altera nada. Você pode revogar este acesso em Configurações, Conexões." A frase antiga prometia um registro no histórico que a etapa de consulta não tem. Quando a escrita existir, com a marca "via Claude", o texto volta a falar de registro.
2. **A tela Conexões mostra só as conexões da própria pessoa**, mesmo que a política de linha deixe o admin ver as de todos. Aparelho e aplicativo não se misturam na mesma lista, e agrupar por pessoa, como em Dispositivos, fica para a etapa de escrita, se fizer falta.
3. **`hoje` não devolve nada da conta de envio.** Devolve o dia, o feriado, quantos saíram, a fila, as respostas que precisam de ação e as tarefas. Limite diário, remetente e estado da conexão do Gmail ficam de fora: o segredo mora no Vault, e consultar não dispara envio nenhum.
4. **`ver_negocio` devolve o contato do negócio e a empresa, não todos os contatos da empresa.** Para a lista inteira o Claude chama `ver_empresa`, que já traz os contatos. Evita uma consulta pesada em toda abertura de negócio.

## 10. Pendências
Continuam abertas, e estão repetidas no relatório da rodada.

1. Existe log técnico das chamadas do MCP, e por quanto tempo é guardado? Hoje só existe o `ultimo_uso_em` da conexão, que é o que a tela Conexões mostra.
2. O Excel exportado ganha coluna de origem, para medir quanto do CRM vem do Claude? Hoje não tem.

## 11. Permissionamento (ADM-64, 21/10/2026)

Com os perfis por área, o MCP muda em três pontos. O discovery da feature é `docs/discovery/permissionamento.md`.

**As ferramentas que já existem respeitam o perfil sozinhas.** A sessão MCP usa o token da pessoa, e as policies novas valem igual para a tela e para o Claude. Área em `sem_acesso` devolve lista vazia na consulta; área em `visualiza` recusa a escrita.

**`minhas_permissoes` é ferramenta nova, de consulta.** Chama a função de mesmo nome no banco. Existe porque, sem ela, "não há negócios" e "você não tem acesso a Negócios" chegam iguais ao Claude, e o modelo inventa a explicação. A descrição manda consultar antes de concluir que algo não existe.

**Toda ferramenta de escrita confere a área antes de tentar.** Dois motivos. O primeiro: um erro de regra de linha chegaria como texto cru do Postgres, em inglês, e a Bíblia (seção 6) pede português simples. O segundo, e pior: um `update` barrado pela regra de linha não levanta erro nenhum, só não casa com nenhuma linha, e a ferramenta responderia "não encontrado", que é mentira. A frase devolvida é "Seu perfil não edita Negócios. Peça o acesso a quem administra o sistema.". A policy continua sendo a trava; a checagem só acrescenta a frase certa.

**Continuam fora do MCP, por serem configuração de usuários:** criar e editar perfil, trocar o perfil de alguém e promover ou remover Super Admin. Vale a decisão de 16/10/2026: configurações e usuários não entram sem decisão explícita, e não há nenhuma. Convidar membro também segue fora.

## 12. Visibilidade de funil (ADM-65, 21/10/2026)

**As ferramentas respeitam o funil sozinhas.** `listar_funis`, `listar_negocios`, `ver_negocio`, `ver_empresa` (os negócios dela), `listar_tarefas` e `hoje` leem as mesmas tabelas e views que a tela, e as policies novas valem igual para as duas. Funil privado some da resposta; negócio de funil que a pessoa não alcança também.

**`minhas_permissoes` passou a devolver os funis**, com o nível em cada um e a marca de quando o funil mostra só os próprios negócios. É o que separa "não há negócios" de "este funil não é seu".

**As ferramentas de escrita conferem o funil antes de tentar**, além da área: `criar_negocio` pelo funil de destino, e `preencher_campos`, `adicionar_produto_negocio`, `criar_tarefa` e `anexar_arquivo` pelo negócio. O motivo é o mesmo da ADM-64: um `update` barrado pela regra de linha não levanta erro, só não casa com nenhuma linha, e a ferramenta responderia "não encontrado" para quem apenas não alcança o funil. A frase devolvida é "Você não tem acesso de edição ao funil deste negócio.".

**Continuam fora do MCP:** mudar visibilidade, dono e acessos de funil. É configuração, e vale a decisão de 16/10/2026.

## 13. A nova tela Hoje (ADM-66, 21/10/2026)

**`hoje` mudou de conteúdo**, acompanhando a tela: agora devolve os recados no ar, as minhas tarefas vencidas e de hoje, os negócios que pedem atenção (com o motivo, os dias na etapa e o prazo dela) e o que espera em outras áreas. Tudo conforme o perfil, e sem filtro próprio: quem recorta são as policies da ADM-64 e da ADM-65.

Para Super Admin ela aceita **`pessoa`**, que **só aceita `"time"`**: traz o dia do time inteiro. Omitido, é o dia de quem está conectado. É o seletor da tela, que tem duas posições desde 21/10/2026 — o filtro por pessoa saiu, e para olhar o trabalho de alguém em particular valem `listar_tarefas` e `listar_negocios`, que filtram por responsável. Para quem não é Super Admin o parâmetro é ignorado, e não por gentileza: pedir "time" sem ser Super Admin devolveria o mesmo recorte de sempre.

**`painel_sequencias` é a ferramenta nova**, com o que saiu da `hoje`: a fila de envios do dia, o estado do motor, quantos saíram e as respostas que precisam de ação. **Exige a área `sequencias`** e devolve uma frase clara a quem não a tem, em vez de uma resposta vazia: vazio e "não é seu" se parecem demais, e o Claude concluiria que não há fila.

**Fora do MCP:** criar, editar ou inativar recado. É comunicação do Super Admin para o time, e entra na regra de configurações de 16/10/2026, como usuários e funis.

## 14. Tipos de tarefa e Google Tarefas (19/11 e 30/11/2026, ADM-76)

| Ferramenta | O que faz |
|---|---|
| `listar_tipos_tarefa` | Os tipos de tarefa de `tarefa_tipos`, na ordem do cadastro. A chave é o que `criar_tarefa` e `listar_tarefas` aceitam. Criar, editar e excluir tipo continua só na tela |
| `status_google_tarefas` | Se as tarefas da pessoa estão indo para a lista Órbita do Google Tarefas: conectado, última sincronização, quantas foram, fila e acesso expirado (`vw_google_tarefas_status`) |
| `listar_tarefas_concluidas` | Concluídas num período (dias de São Paulo), com o filtro "via" (app, claude, google_tarefas) |
| `pontualidade_tarefas` | O atraso do mês contra a meta de 10% (`vw_pontualidade_tarefas`), o mesmo número do cartão da tela Hoje |

`criar_tarefa` e `concluir_tarefa` não mudaram: a sincronização com o Google sai do gatilho em `atividades`, então o que o Claude cria ou conclui também vai para o Google. Conectar, desconectar e forçar sincronização ficam de fora (configuração e conta Google). Discovery: `docs/discovery/google-tarefas.md`.
