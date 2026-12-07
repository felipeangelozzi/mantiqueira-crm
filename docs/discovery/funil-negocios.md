# Discovery · Funil de Negócios
Data: 14/10/2026 · Status: aprovado · Jira: ADM-33 · Apetite: 3 etapas (A · Base, B · Tarefas, C · Campos da etapa) · Prazo: a definir

**Sem design no Claude Design.** Por decisão do Felipe, este discovery não passou pelo Claude Design. O desenvolvimento DEVE seguir o Design System "Órbita Solutions" (`docs/design/`, componentes ob-*, tema escuro padrão, tema claro, Inter) e reaproveitar os padrões das telas já construídas: consulta de Empresas e Contatos (filtros na URL, paginação, ordenação, Exportar Excel), editor de Sequências (cartões recolhíveis, prévia), funil da sequência (colunas por etapa) e tela Hoje (seções, KPIs, versão celular). Nenhum componente novo sem necessidade; quando precisar, ele segue os tokens do Design System e é registrado em `/dev/componentes`.

## 1. Problema e resultado esperado
**Problema.** As sequências cuidam da prospecção, mas não existe lugar para as tratativas. São cerca de 10 negócios abertos, espalhados entre o HubSpot e um uso antigo do Agendor (abandonado por custo, não por produto). Sem follow-up, o comercial inteiro esfriou. Quem responde à sequência cai no vazio.

**Resultado.** Em 30 dias, 100% dos negócios abertos com pelo menos uma tarefa em aberto e com data. Tarefa concluída não conta; tarefa vencida conta como alerta.

## 2. Usuários e ganho
- Três pessoas, hoje todas com o mesmo acesso. Usam o dia todo, no computador e no celular.
- Só o admin configura funis, etapas, campos, produtos e motivos de perda.
- **Ganho:** um lugar único que diz o que fazer agora e por quê. Cada tarefa aparece com o negócio e o valor que destrava. Hoje o follow-up não acontece; o ganho é passar a fazer.

## 3. Solução escolhida
**Funis.** Vários funis, criados só pelo admin. Exemplo: molPay, com Contato, Reunião, Proposta, Negociação, Ganho e Perdido. Cada etapa tem nome, ordem e **natureza**: Novo, Andamento, Finalizado, Cancelado, Congelado, Ganho ou Perdido. Quem monta o funil usa as naturezas que quiser; nenhuma é obrigatória.

**Negócio.** Título, funil, etapa, empresa ou contato (pelo menos um; pode ser contato solto, sem empresa), responsável, previsão de fechamento, produtos do catálogo e valor.
- **Valor:** setup (único) e mensal, guardados no negócio. Podem ser digitados à mão. O botão "Somar produtos" preenche com a soma dos itens. Se o valor for diferente da soma, a tela mostra uma dica discreta, sem travar.
- **Produtos:** catálogo novo, cerca de 20 itens, com nome, descrição, setup e mensal. No negócio, o item copia os valores do catálogo e pode ser editado, para mudar o preço do catálogo não alterar negócios antigos.
- **Perdido:** ao entrar numa etapa de natureza Perdido, motivo obrigatório, escolhido de uma lista editável pelo admin, com observação opcional.

**Campos por etapa.** O admin adiciona campos ao formulário de cada etapa: escolhe o tipo, dá um nome e marca obrigatório ou opcional. Para entrar na etapa, os obrigatórios dela precisam estar preenchidos. Tipos da primeira versão (referência: Pipefy): texto curto, texto longo, número, moeda (R$), data, data e hora, lista de opções (uma escolha), seleção múltipla, sim/não, e-mail, telefone, CPF/CNPJ e anexo.

**Tarefa.** Tipo (ligação, reunião, e-mail, WhatsApp), título, data e hora, responsável, ligada a um negócio. A lista é fechada, sem tipo genérico: se faltar um tipo, ele é acrescentado. O valor `tarefa`, que já existe em atividades.tipo, não é oferecido para tarefas novas. Ao concluir, o sistema pede a próxima tarefa (pode pular, mas o negócio fica sem tarefa e entra no alerta).

**Telas.**
- Kanban por funil e lista de negócios.
- Detalhe do negócio: dados, valores, produtos, campos das etapas, tarefas, linha do tempo e histórico de etapas.
- Seção **Tarefas** na tela Hoje, ordenada por valor do negócio e vencimento, com filtro "Minhas tarefas". A seção Precisa de ação continua só com respostas (atividades tipo resposta não tratadas). Tarefas aparecem só na seção Tarefas, nunca em Precisa de ação. *(Decisão de 15/10/2026, seção 12: a seção mostra só as vencidas e as de hoje, com link "Ver todas as tarefas" para `/tarefas`.)*
- Alerta de **negócio sem tarefa aberta**.
- Atalho **"Criar negócio"** em quem respondeu, no "Precisa de ação" da tela Hoje, já preenchido com contato e empresa.
- Configurações (admin): funis e etapas, campos por etapa, produtos e motivos de perda.

**Nada é excluído, só inativado.** Etapa só pode ser inativada se estiver vazia; inativada, some do kanban e dos seletores. Campo inativado sai da tela e perde a obrigatoriedade, mas o valor fica guardado no negócio. Produto e motivo inativados somem dos seletores e continuam nos negócios antigos.

**Estágio da empresa.** Na tela de Empresas, o que vale é o funil: ela mostra os negócios abertos da empresa. `empresas.estagio` passa a ser um campo informativo até existir a automação que o liga ao funil.

**Alternativas descartadas**
- A. Só kanban, com a tarefa escondida dentro do negócio: não resolve a priorização.
- B. Só lista de tarefas, sem visão de funil: perde a gestão das etapas.
- Valor sempre calculado pela soma dos produtos: o Felipe quer poder digitar.
- Criar negócio automaticamente na resposta da sequência: virou atalho manual; a automação fica para depois.
- Campos por etapa numa segunda fase: o Felipe decidiu manter no MVP.
- Tabela própria de tarefas: as tarefas usam `atividades`, que já tem tipo, vencimento e conclusão, mantendo uma só linha do tempo.

## 4. Hipóteses e como medir
- **H1 · Próximo passo.** Acreditamos que pedir a próxima tarefa ao concluir, mais o alerta de negócio sem tarefa, faz 100% dos negócios abertos terem tarefa em aberto. Saberemos quando, em 30 dias, a contagem de negócios sem tarefa aberta for zero.
- **H2 · Priorização.** Acreditamos que ordenar tarefas pelo valor do negócio faz o time atacar primeiro o que vale mais. Saberemos quando a maioria das tarefas concluídas na semana for de negócios da metade de cima em valor.
- **H3 · Uso.** Acreditamos que, com o funil no computador e no celular, os três registram as tratativas no sistema. Saberemos quando os três registrarem tarefas em pelo menos 4 de 5 dias úteis.

## 5. Maior risco e versão mínima
**Maior risco:** o funil virar mais um lugar que ninguém atualiza, como aconteceu com o HubSpot.

**Versão mínima:** tudo da seção 3, incluindo campos por etapa (decisão do Felipe). Os cerca de 10 negócios atuais são cadastrados no primeiro dia de uso. Durante o piloto, o funil roda em paralelo ao pipeline do HubSpot, que será desligado depois.

**Etapas de entrega**
- **A · Base:** produtos, funis e etapas com natureza, motivos de perda, negócios com produtos e valor, kanban, lista com filtros e Excel, detalhe do negócio com histórico de etapas.
- **B · Tarefas:** atividades como tarefa, "próxima tarefa" ao concluir, alerta de negócio sem tarefa, seção Tarefas na tela Hoje, atalho "Criar negócio".
- **C · Campos da etapa:** construtor de campos, 13 tipos, obrigatório ao avançar, anexos no Storage, campos dinâmicos na lista e no Excel.

## 6. Tela aprovada
Não houve design no Claude Design. Seguir o Design System e os padrões existentes (ver o aviso no topo). Referências de mercado: Pipedrive e Agendor para kanban e negócio, Pipefy para o construtor de campos.

## 7. Dados e regras
Proposta, nada aplicado. O Claude aplica no HML antes de cada etapa e gera os tipos.

| Tabela | Conteúdo |
|---|---|
| produtos (nova) | nome, descricao, valor_setup, valor_mensal, ativo |
| funis (nova) | nome, descricao, ativo |
| funil_etapas (nova) | funil_id, nome, ordem, natureza (novo, andamento, finalizado, cancelado, congelado, ganho, perdido), ativa |
| motivos_perda (nova) | nome, ativo |
| negocios (nova) | titulo, funil_id, etapa_id, empresa_id, contato_id, responsavel_id, previsao_fechamento, valor_setup, valor_mensal, motivo_perda_id, motivo_perda_obs, etapa_desde, fechado_em, criado_por, criado_em, atualizado_em |
| negocio_produtos (nova) | negocio_id, produto_id, quantidade, valor_setup, valor_mensal (copiados e editáveis) |
| negocio_historico (nova) | negocio_id, etapa_de, etapa_para, por, em |
| etapa_campos (nova) | etapa_id, nome, tipo, opcoes, obrigatorio, ordem, ativo |
| negocio_valores (nova) | negocio_id, campo_id, valor_texto, valor_numero, valor_data, valor_bool, valor_lista (colunas tipadas, para filtrar e exportar) |
| negocio_anexos (nova) | negocio_id, campo_id, caminho no Storage, nome, tamanho, enviado_por, enviado_em |
| atividades (alterar) | + negocio_id, + responsavel_id, + concluida_em, + tipo email. Tarefa = atividade com vence_em e concluida = false. Os tipos oferecidos para tarefa são ligacao, reuniao, email e whatsapp. As queries de Precisa de ação filtram tipo = resposta explicitamente. |

Views propostas: vw_negocios_kanban (cartão com valor, próxima tarefa, dias na etapa), vw_tarefas_abertas (ordenada por valor e vencimento), vw_negocios_sem_tarefa.

**Travas no banco (não só na tela)**
1. Negócio precisa de empresa ou contato.
2. Entrar numa etapa exige os campos obrigatórios dela preenchidos.
3. Entrar numa etapa de natureza Perdido exige motivo.
4. Etapa só é inativada se estiver vazia. Nada é apagado (sem DELETE para membros em funis, etapas, campos, produtos, motivos e negócios).
5. Toda mudança de etapa grava em negocio_historico e atualiza etapa_desde.

**Permissões (RLS):** todo membro vê e edita negócios, produtos dos negócios, valores, anexos e tarefas. Funis, etapas, campos, produtos do catálogo e motivos: escrita só para admin. O responsável fica gravado para permitir, no futuro, regras por papel sem migração de dados.

**Rótulos:** valores configuráveis pelo admin (funis, etapas, produtos, motivos de perda, campos e opções de campo) vêm do banco em tempo de execução. Valores fixos (naturezas de etapa, tipos de tarefa, tipos de campo) continuam em src/lib/rotulos.ts.

**Volume:** dezenas de negócios e centenas de tarefas no primeiro ano. Paginação prevista pela regra interna.

## 8. Decisões de UX
- **Visibilidade:** cartão mostra etapa, valor (setup e mensal), próxima tarefa e dias na etapa. Negócio sem tarefa aberta tem faixa de alerta.
- **Controle:** mudança de etapa pode ser revertida; o histórico mostra quem mudou e quando. Inativar pede confirmação.
- **Prevenção de erros:** ao mover para etapa com campos obrigatórios, abre formulário curto só com eles; sem preencher, o cartão volta. Perdido abre a escolha de motivo.
- **Reconhecimento:** tipo de tarefa com ícone; filtros "Meus negócios" e "Minhas tarefas" visíveis.
- **Fitts:** "+ Negócio" fixo no topo do kanban; "+ Tarefa" sempre visível no negócio; "Concluir" grande no item da tarefa.
- **Hick:** construtor mostra os tipos em 4 grupos: Texto, Números e datas, Escolhas, Arquivo.
- **Jakob:** kanban como Pipedrive e Agendor; construtor como Pipefy.
- **Doherty:** arrastar é otimista (o cartão já muda de coluna) e volta com aviso se der erro.
- **Miller:** formulário de etapa com mais de 7 campos vira seções recolhíveis.
- **Celular:** lista como visão padrão; kanban com uma aba por etapa; mudança de etapa pelo menu "Mover para…".
- **Totais:** coluna do kanban soma setup e mensal separados, nunca misturados.
- **Regras internas:** lista de negócios e lista de tarefas com filtros (funil, etapa, natureza, responsável, produto, previsão, sem tarefa), ordenação, paginação e Exportar Excel, incluindo os campos dinâmicos.

## 9. Critérios de aceite
**Configuração (admin)**
1. Dado um admin, quando cria um funil com etapas e naturezas, então o funil aparece no seletor do kanban com as etapas na ordem definida.
2. Dado um membro não admin, quando tenta criar ou editar funil, etapa, campo, produto ou motivo, então o banco recusa e a tela não mostra a ação. (Testado quando existir o primeiro membro com papel comercial; hoje todos são admin.)
3. Dada uma etapa com negócios, quando o admin tenta inativá-la, então o sistema recusa e explica que a etapa precisa estar vazia.
4. Dada uma etapa vazia, quando o admin a inativa, então ela some do kanban e dos seletores, e o histórico dos negócios que passaram por ela continua mostrando o nome.
5. Dado um produto inativado, quando alguém cria um negócio, então ele não aparece no seletor, mas continua nos negócios antigos.

**Negócios**
6. Dado um negócio sem empresa e sem contato, quando tento salvar, então o banco recusa e a tela pede um dos dois.
7. Dado um contato solto (sem empresa), quando crio um negócio para ele, então o negócio é salvo e aparece no kanban.
8. ~~Dados produtos no negócio, quando clico em "Somar produtos", então setup e mensal recebem a soma dos itens.~~ **Aposentado em 15/10/2026 pelo ADM-39: o valor do negócio passou a ser calculado pelas cobranças.**
9. ~~Dado um valor digitado diferente da soma, quando salvo, então o valor é mantido e a tela mostra a dica com a soma.~~ **Aposentado em 15/10/2026 pelo ADM-39: o valor do negócio passou a ser calculado pelas cobranças.**
10. Dado um item de produto no negócio, quando o admin muda o preço do catálogo, então o item do negócio não muda.
11. Dado um negócio, quando o movo para etapa de natureza Perdido, então o sistema exige o motivo antes de concluir.
12. Dado qualquer movimento de etapa, então o histórico registra de, para, quem e quando, e os dias na etapa recomeçam.
13. Dado o kanban, quando arrasto um cartão e o salvamento falha, então o cartão volta para a coluna original com mensagem de erro.
14. Dado o celular, quando abro um negócio, então consigo mudar de etapa pelo menu "Mover para…".

**Tarefas**
15. Dado um negócio, quando crio uma tarefa com tipo, data, hora e responsável, então ela aparece no negócio e na seção Tarefas do responsável.
16. Dada uma tarefa, quando a concluo, então o sistema pede a próxima tarefa; se eu pular e o negócio ficar sem tarefa aberta, ele entra no alerta.
17. Dado um negócio aberto (natureza diferente de Ganho, Perdido, Cancelado e Finalizado) sem tarefa aberta, então ele aparece no alerta "sem tarefa" e o cartão mostra a faixa.
18. Dada a seção Tarefas na tela Hoje, então as tarefas aparecem ordenadas por vencimento (vencidas primeiro) e, no mesmo dia, pelo valor do negócio.
19. Dado um contato que respondeu a uma sequência, quando clico em "Criar negócio" no "Precisa de ação", então o formulário abre com contato e empresa preenchidos.
20. Dada uma tarefa vencida, então ela aparece destacada como vencida e não conta como próximo passo no alerta.

**Campos da etapa**
21. Dado o admin no construtor, quando adiciona um campo, então escolhe o tipo entre os 13, dá nome e marca obrigatório ou opcional.
22. Dada uma etapa com campo obrigatório, quando movo um negócio para ela sem preencher, então abre o formulário curto e, se cancelar, o negócio fica onde estava. A trava vale também no banco.
23. Dado um campo inativado, então ele some do formulário e deixa de ser obrigatório, e o valor já gravado continua no banco e no Excel.
24. Dado um campo de anexo, quando envio um arquivo, então ele fica no Storage, só membros conseguem baixar, e arquivos acima do limite de tamanho são recusados com mensagem clara.
25. Dados campos de CPF/CNPJ, e-mail e telefone, quando o valor é inválido, então a tela avisa antes de salvar.

**Consultas e estados**
26. Dadas a lista de negócios e a de tarefas, então ambas têm filtros, ordenação, paginação e Exportar Excel; o Excel de negócios inclui os campos dinâmicos.
27. Dado um funil sem negócios, então o kanban mostra estado vazio com "+ Negócio".
28. Dado um erro de carregamento, então a tela mostra mensagem simples com "Tentar de novo".
29. Dado o carregamento, então as telas mostram skeleton, seguindo o padrão das telas existentes.
30. Dado o tema claro, então todas as telas novas funcionam nele.
31. Dada uma tarefa aberta, então ela aparece na seção Tarefas da tela Hoje e não aparece em Precisa de ação.

## 10. Armadilhas
- Campos dinâmicos precisam ser filtráveis e exportáveis sem criar uma coluna por campo (colunas tipadas em negocio_valores).
- A trava de campo obrigatório precisa estar no banco, num gatilho ou numa função de mudança de etapa.
- Anexos: bucket privado no Storage, policies por membro, limite de tamanho.
- Arrastar no celular não funciona bem: menu "Mover para…".
- Totais: setup e mensal nunca somados juntos.
- O papel do membro e o responsável precisam existir desde já, para a hierarquia futura não exigir migração.

## 11. Fora do escopo
- Hierarquia (gestor vê o time) e permissões por papel ou por funil. Merece discovery próprio, para o sistema inteiro.
- Automações: criar negócio na resposta da sequência, mudar o estágio da empresa pelo funil, tarefa automática por etapa.
- Tipos de campo extras: checklist, conexão com outro registro, responsável, etiqueta, hora, vencimento, fórmula.
- Relatórios e previsão de receita.
- Integração com Google Agenda.
- Importação do HubSpot ou do Agendor (os cerca de 10 negócios entram à mão).

## 12. Decisões para a Bíblia do produto
| Data | Feature | Decisão | Motivo |
|---|---|---|---|
| 14/10/2026 | Funil de Negócios | Funil de negócios antecipado da Fase 2 | O comercial esfriou sem follow-up; é o centro das tratativas |
| 14/10/2026 | Funil de Negócios | Vários funis; etapas com natureza (novo, andamento, finalizado, cancelado, congelado, ganho, perdido), sem natureza obrigatória | Funis diferentes por tipo de negócio |
| 14/10/2026 | Funil de Negócios | Todo negócio aberto deve ter uma tarefa em aberto; ao concluir, pedir a próxima | Meta de 100% com próximo passo |
| 14/10/2026 | Funil de Negócios | Tarefas usam a tabela atividades | Uma só linha do tempo |
| 14/10/2026 | Funil de Negócios | Valor do negócio em setup e mensal, à mão ou somado dos produtos | Flexibilidade com atalho |
| 14/10/2026 | Funil de Negócios | Catálogo de produtos; o item no negócio copia o preço | Mudar o catálogo não altera negócios antigos |
| 14/10/2026 | Funil de Negócios | Campos por etapa no MVP, obrigatório ou opcional, com trava no banco | Decisão do Felipe |
| 14/10/2026 | Sistema | Nada é excluído, só inativado; etapa só se vazia; campo inativado guarda o valor | Preservar histórico |
| 14/10/2026 | Sistema | Todos veem tudo por enquanto; responsável gravado para hierarquia futura | Três usuários iguais hoje |
| 14/10/2026 | Processo | Discovery sem Claude Design: seguir o Design System e os padrões das telas existentes | Limite de uso do Felipe |
| 14/10/2026 | Funil de Negócios | Tipos de tarefa fechados (ligação, reunião, e-mail, WhatsApp), sem tipo genérico | Tipo genérico vira gaveta de tudo; faltou um, cria-se |
| 14/10/2026 | Funil de Negócios | Na tela Hoje, Precisa de ação só com respostas; tarefas só na seção Tarefas | Cada seção com um propósito |
| 14/10/2026 | Funil de Negócios | Na tela de Empresas manda o funil; estágio da empresa vira informativo | Evitar dois lugares dizendo onde a empresa está |
| 14/10/2026 | Sistema | Valores configuráveis pelo admin vêm do banco; fixos ficam em rotulos.ts | Funis, produtos e campos são criados em uso |
| 14/10/2026 | Funil de Negócios | Funil roda em paralelo ao pipeline do HubSpot, que será desligado depois | Transição sem pressa durante o piloto |
| 15/10/2026 | Funil de Negócios | Seção Tarefas da tela Hoje só com vencidas e de hoje, com link para /tarefas | Tela Hoje é o que fazer agora (lei de Miller) |
| 15/10/2026 | Funil de Negócios | Produto com cobranças (forma × frequência); % sempre mensal; valor do negócio calculado das cobranças | Modelos de preço reais (setup, mensalidade, % de volume, por unidade) |
| 15/10/2026 | Funil de Negócios | Receita Anual Potencial (RAP) = únicas + 12 × mensais + anuais; é o valor principal do negócio | Comparar negócios por um número só |
| 15/10/2026 | Funil de Negócios | Indicador renomeado para Receita Anual Potencial (RAP); Setup passa a se chamar Único | Clareza: é receita, não lucro; um nome por número |

As duas linhas acima vêm da ADM-39 e substituem o valor digitado à mão e o botão "Somar produtos" desta seção 3 (critérios 8 e 9): o valor do negócio passa a ser calculado pelo banco a partir das cobranças dos produtos, e a tela nunca o grava.

## 13. Pendências
- Prazo de entrega das etapas A, B e C.
- Lista inicial de produtos (cerca de 20) e motivos de perda, a definir com o Felipe antes da etapa A.
- Primeiro funil (molPay): confirmar etapas e naturezas antes da etapa A.
- Limite de tamanho de anexo (sugestão: 10 MB).
- Papéis dos membros (quem é admin e quem é comercial): decidir quando entrar o primeiro membro comercial.
- Data para desligar o pipeline do HubSpot.
