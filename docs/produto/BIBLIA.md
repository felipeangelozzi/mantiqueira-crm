# Bíblia do Produto · Sistema Órbita

Fonte de verdade das regras do produto. Vale para todas as funcionalidades.
Cada discovery em `docs/discovery/` detalha uma feature e não pode contradizer este documento.
Precedência: Bíblia > discovery da feature > código. Em caso de conflito, a dúvida vira pendência para o Felipe decidir.
Atualizado ao fim de cada discovery.

## 1. Visão
CRM próprio da Órbita Solutions. Nasceu para executar a estratégia de e-mail do molPay sem depender de planos pagos de CRM (o HubSpot grátis não tem sequências, workflows nem pontuação de lead). Começa pelo comercial e cresce com outros módulos.

## 2. Usuários e acessos
- Só quem está na tabela `membros` acessa o sistema (RLS em todas as tabelas).
- **Super Admin**: vê e edita tudo, sempre. É o único que gerencia membros, perfis e a visibilidade de funil. Pode haver mais de um, e o banco impede o sistema de ficar com zero.
- **Perfil**: todo membro tem um, e é ele que diz o que a pessoa alcança. Um perfil serve a quantas pessoas precisar; mudar o perfil muda o acesso de todas.
- **Matriz por área**, com três níveis: sem acesso, visualiza e edita. Não existe "exclui", porque nada é excluído, só inativado. As doze áreas são Hoje, Negócios, Tarefas, Propostas, Empresas, Contatos, Listas, Sequências, Formulários, Descadastros, Mídias e Configurações.
- **Aprovar propostas** é permissão à parte da matriz, sim ou não. Exige pelo menos visualizar a área Propostas.
- Área em sem acesso some do menu, da busca e do celular, e a URL direta leva a "Você não tem acesso a esta área.". Área em visualiza abre a página sem botões de criar e editar, com o selo "Somente leitura". A área Hoje nunca fica em sem acesso: é a tela de entrada.
- Configurações continua no menu de todo membro, porque lá moram a senha, os aparelhos aprovados e a revogação do acesso do Claude. A área Configurações governa as abas de administração; Acessos é exclusiva do Super Admin.
- **Visibilidade de funil** (segunda dimensão, ADM-65): cada funil é de **Todo mundo**, **Só eu** (privado, do dono e dos Super Admins) ou **Pessoas específicas**, cada uma com visualiza ou edita. O acesso final a um negócio é o **menor** entre o nível da área Negócios e o nível no funil. Cada funil pode ainda mostrar a cada pessoa só os negócios em que ela é responsável; o Super Admin e o dono do funil continuam vendo todos.
- Tudo que pertence ao negócio segue o funil dele: produtos, cobranças, valores, anexos, histórico, tarefas e propostas. Empresa e contato não seguem: uma empresa não pertence a um funil.
- Só o Super Admin muda visibilidade, dono e acessos de um funil.
- Quem decide é o banco, pelas funções `pode()`, `e_super_admin()`, `pode_aprovar_propostas()`, `nivel_no_funil()` e `pode_negocio()` e pelas regras de linha. A tela esconde o que a pessoa não alcança, e esconder não é proteger.
- Detalhes e armadilhas: `docs/discovery/permissionamento.md`.

## 3. Princípios de produto
- E-mails saem um a um da caixa de quem envia, na mesma conversa a cada toque. Nada de disparo em massa. Cada membro conecta o próprio Gmail, e a sequência diz por qual conta ela sai (ADM-44).
- Volume controlado: limite diário por conta de envio (padrão 40) e no máximo 3 envios por execução do motor, também por conta. Duas contas não dividem um limite: cada uma tem o seu.
- Antes de cada envio, o sistema verifica a conversa no Gmail. Se a pessoa respondeu, a sequência para.
- Todo e-mail convida a responder para não receber mais (LGPD). Qualquer resposta para a sequência; pedido de saída vira descadastro global pelo botão Descadastrar. A lista de descadastro é global e vale para qualquer sequência.
- Janela de envio: 8h30 a 17h30, só dias úteis, fuso de São Paulo.
- Token do Gmail fica no Vault do Supabase, nunca em tabela comum. Quem grava é a Edge Function `conectar-gmail`, com a chave de serviço; o app nunca vê o token.
- A conta de envio é da pessoa: o e-mail da conta do Google tem de ser o mesmo com que ela entra no sistema. Cada um só escolhe a própria conta na sequência; o Super Admin alcança todas.
- Até a Fase 1 estar estável, o HubSpot grátis roda em paralelo.
- Regras invioláveis do bot de sequências: nunca enviar o mesmo e-mail duas vezes para a mesma pessoa; nunca enviar para quem respondeu (resposta automática conta) ou se descadastrou; nunca enviar fora de 8h30 a 17h30, em fim de semana ou feriado; nunca enviar sem autorização: ativar a sequência autoriza os envios, e contato com aviso só sai com confirmação individual na tela Hoje. Cada regra tem trava no banco ou no motor, não só na tela.
- Sequência é um funil de etapas. Cada etapa tem gatilho, ação e conteúdo (toque), e nasce pronta para outros gatilhos e canais.
- O toque sai como está no dia do envio. Variação se faz clonando a sequência. Não há limite de etapas.
- Cada etapa escolhe Novo e-mail ou Resposta ao anterior (Re:). A etapa 1 é sempre novo e-mail.
- Lista é entidade separada e viva, reaproveitável entre sequências e canais.
- Reentrada, sequência simultânea e saída da lista geram avisos, não travas. Quem tem aviso entra desmarcado na fila do dia.
- Ativar a sequência libera os envios. Contato com aviso só sai se marcado. Desmarcar segura o envio.
- Descadastro é reversível sem prazo. Inscrições encerradas não voltam sozinhas.
- Feriados ficam em tabela do sistema, usada pelo bot e por outros planejamentos.
- Nada é excluído, só inativado. Etapa de funil só é inativada se estiver vazia; campo inativado sai da tela e guarda o valor.
- Todo negócio aberto tem pelo menos uma tarefa em aberto. Ao concluir uma tarefa, o sistema pede a próxima.
- O que cada pessoa alcança vem do perfil dela (seção 2), e o responsável é sempre gravado. Hierarquia de gestor continua fora do escopo.
- Valores configuráveis por quem edita Configurações (funis, etapas, produtos, motivos, campos) vêm do banco; valores fixos ficam em `src/lib/rotulos.ts`.
- Tipos de tarefa são cadastro em `tarefa_tipos` (Configurações > Tipos de tarefa), sem tipo genérico: o seletor oferece os ativos, e tarefa de tipo inativado continua com nome e ícone. A chave nasce do nome e não muda; quem confere tipo ativo ao gravar é o banco.
- Sincronização com sistema externo é fila + gatilho no banco + Edge Function agendada. A regra fica no banco, e tela, funil e MCP chegam pelo mesmo caminho (Google Tarefas, ADM-38). Do Google Tarefas volta só o concluído, marcado "via Google Tarefas".
- Toda funcionalidade nasce com a sua parte no MCP. Uma funcionalidade só está pronta quando as ferramentas do MCP cobrem o que a tela mostra, ou quando a falta está registrada no Jira, ligada ao ADM-52.
- O MCP repete as regras da tela, nunca as contorna. O que depende do perfil ou de RLS continua dependendo pelo MCP.
- Versão em MAJOR.MINOR.PATCH, no `package.json`. O PATCH sobe 1 a cada rodada que entra no `hml`, seja ajuste ou funcionalidade, no mesmo PR. MINOR e MAJOR só mudam quando o Felipe pedir. Rodada só de documentação não sobe o PATCH, e promover `hml` para `main` também não: a versão em PROD é a mesma que foi validada no HML. A barra lateral aberta mostra a versão, o ambiente e o commit; recolhida, não mostra.

## 4. Valores do banco
Os rótulos de tela estão em `docs/design/HANDOFF.md`.
- empresas.segmento: industria, distribuidora, marca_com_revenda, revenda_cliente, outro.
- empresas.estagio: lead, qualificado, oportunidade, cliente, perdido.
- contatos.papel: fornecedor, revenda.
- contatos.qualidade_email: nominal_validado, nominal, generico, sem_email, nao_avaliado.
- contatos.origem_consentimento: formulario, cliente_molpay, evento, resposta_1a1, prospeccao_b2b.
- inscricoes.status: ativa, pausada, respondeu, concluida, cancelada, descadastrou, erro.
- atividades.tipo: resposta, formulario, nota, ligacao, whatsapp, reuniao, tarefa. O valor `tarefa` é histórico e não é oferecido para tarefas novas.
- recados.tom: informativo, atencao, comemoracao (ADM-66).
- vw_negocios_atencao.motivo: sem_tarefa, parado, fecha_semana (ADM-66).
- funil_etapas.pede_tarefa: boolean, not null, default true. Etapa que não pede tarefa nunca gera o alerta sem_tarefa (ADM-73).
- funil_etapas.dias_limite: inteiro maior que zero, ou null para "Sem prazo". Null nunca gera o alerta parado (ADM-66, ADM-73).
- funis.visibilidade: todos, privado, pessoas (ADM-65).
- funil_acessos.nivel: visualiza, edita (ADM-65).
- membros.papel: admin, comercial. Coluna **histórica** desde 21/10/2026: o acesso passou a vir de `membros.perfil_id` e `membros.super_admin`, e nenhum código novo lê `papel`.
- perfil_permissoes.nivel: sem_acesso, visualiza, edita (ADM-64).
- perfil_permissoes.area: hoje, negocios, tarefas, propostas, empresas, contatos, listas, sequencias, formularios, descadastros, configuracoes (ADM-64), midias (08/12/2026).
- midia_pautas.formato: carrossel, story, post, reels, video (08/12/2026).
- midia_pautas.etapa: ideia, roteiro, design, revisao, agendado, publicado (08/12/2026).
- midia_pautas.criado_via e atualizado_via: app, claude (08/12/2026).
- sequencias.status: rascunho, ativa, pausada (proposto no discovery ADM-29).
- sequencia_passos.tipo_envio: novo, resposta (proposto no discovery ADM-29).
- funil_etapas.natureza: novo, andamento, finalizado, cancelado, congelado, ganho, perdido (proposto no discovery ADM-33).
- atividades.tipo: + email (proposto no discovery ADM-33), + plano e dossie (16/10/2026). Tarefa nova usa só ligacao, reuniao, email, whatsapp, plano ou dossie; a lista é fechada, sem tipo genérico. Plano é estudar a empresa antes do contato, na fase de planejamento; Dossiê é montar o dossiê da empresa quando ele ainda for necessário.
- etapa_campos.tipo: texto_curto, texto_longo, numero, moeda, data, data_hora, lista, multipla, sim_nao, email, telefone, cpf_cnpj, anexo (proposto no discovery ADM-33).
- produto_cobrancas.forma e negocio_cobrancas.forma: fixo, percentual, por_unidade (ADM-39).
- produto_cobrancas.frequencia e negocio_cobrancas.frequencia: unica, mensal, anual (ADM-39). Percentual é sempre mensal, com trava no banco.
- propostas.status: rascunho, aguardando_aprovacao, aprovada, enviada, aceita, recusada, cancelada (ADM-36).
- propostas.formato: completa, simples (ADM-36).
- linhas_negocio.calculo: padrao, molpay (30/10/2026). Diz como a linha calcula a RAP. Só o Super Admin troca, e o banco recusa a troca em linha com negócio aberto.
- produtos.papel: base, adicional, pacote (30/10/2026). O lugar do produto na composição da linha molPay. Vazio fora dela.
- produto_cobrancas.faixa, negocio_cobrancas.faixa e proposta_cobrancas.faixa: todas, escala (30/10/2026). `todas` vale assim que o piloto acaba; `escala` só na faixa Escala, e não entra no total mensal da proposta.
- negocio_premissas.origem: informado, dossie, estimado (30/10/2026). De onde veio o número do TPV.
- negocios.rap_calculo: padrao, molpay (30/10/2026). Qual conta o banco usou neste negócio.

## 5. Glossário
- Lote: grupo de empresas prospectadas juntas, com origem e critério próprios.
- Score molPay: nota de 0 a 100 do potencial da empresa como cliente.
- Sequência: série de e-mails (toques) enviados um a um, que para quando a pessoa responde.
- Toque: o conteúdo (assunto e corpo) que uma etapa envia.
- Inscrição: um contato dentro de uma sequência.
- Programa de Mercado: programa que o fornecedor oferece à rede; na venda no cartão da revenda, a parte do fornecedor volta como saldo de recompra.
- Saldo de recompra: valor que a revenda usa para repor estoque com o fornecedor ou quitar boletos, quando o fornecedor autoriza.
- Casca: empresa duplicada que o HubSpot criou só com o domínio do e-mail.
- Etapa: fase do funil de uma sequência, com gatilho (quando roda), ação (o que faz) e conteúdo (o toque).
- Lista: conjunto vivo de contatos definido por filtros fixos e por inclusões e exclusões à mão.
- Lista de teste: lista só com contatos adicionados à mão, em que cada dia de espera vale 15 minutos.
- Fila do dia: envios previstos para hoje; saem sozinhos, exceto os com aviso, que esperam confirmação.
- Funil: conjunto ordenado de etapas por onde um negócio passa. Pode haver vários. Cada um tem dono e visibilidade própria.
- Dono do funil: quem responde por ele. Enxerga e edita o funil mesmo quando privado, e vê todos os negócios dele.
- Negócio: tratativa comercial com uma empresa ou um contato, com valor único e mensal, produtos e responsável.
- Natureza da etapa: o que a etapa significa (novo, andamento, finalizado, cancelado, congelado, ganho, perdido). **Natureza não decide cobrança** (ADM-73).
- Pede tarefa (da etapa): a etapa cobra próximo passo? Desligada, negócio nela nunca aparece como "sem tarefa", em lugar nenhum do sistema.
- Prazo na etapa: em quantos dias um negócio parado nela vira alerta na tela Hoje. "Sem prazo" é a etapa nunca alertar, e o negócio fica nela o tempo que precisar.
- Recado: aviso curto do Super Admin na faixa do topo da tela Hoje, com período de exibição.
- Tarefa: atividade com data e hora ainda não concluída, ligada a um negócio.
- Cobrança: uma forma de o produto cobrar, combinando como cobra (valor fixo, percentual ou por unidade) com quando cobra (única, mensal ou anual). Um produto tem quantas precisar. O negócio copia as ativas e pode mudar o valor, que é onde entra o desconto.
- Receita Anual Potencial (RAP): o que a Órbita recebe em 12 meses. Na linha padrão: únicas + 12 × mensais + anuais. Nas linhas molPay: receita do cliente (único, mensalidades por faixa, menos a devolução do setup) + receita do adquirente (0,30% do TPV + R$ 10 por revenda aderida por mês), com depreciador de adesão. Interna, nunca aparece ao cliente. No banco: negocios.rap, rap_cliente, rap_adquirente; propostas.rap; RPC simular_rap.
- Política comercial: os parâmetros de uma linha molPay (marcos do piloto, início da Escala, devolução do setup, comissão do adquirente, desconto máximo e padrões de adesão e rampa). Fica em linha_politica, e o admin edita em Configurações. Nenhum desses números vive no código.
- Faixa: em que fase do contrato uma cobrança vale. Fora do piloto (todas) ou só na Escala (escala). A da Escala não soma no total mensal da proposta.
- Piloto: a fase inicial do contrato molPay, isenta de mensalidade. Acaba no primeiro marco, TPV acumulado ou prazo, e a cobrança começa no mês seguinte.
- Escala: a faixa em que o TPV do mês passa do marco da política. Nela entra o percentual sobre o TPV splitado e começa a devolução do setup.
- Premissas de TPV: o que sustenta a RAP molPay de um negócio: revendas da carteira, ticket médio mensal por revenda, % splitado, % de adesão esperada e meses até a adesão completa. Em negocio_premissas.
- Depreciador: a parte da carteira que de fato adere, crescendo em rampa linear até o mês combinado. Sem ele a conta trataria a carteira inteira como se aderisse no primeiro mês.
- TPV splitado: a parte do volume transacionado que passa pelo split, e sobre a qual incide o percentual da Escala.
- Linha de negócio: agrupamento dos produtos do catálogo por tipo de trabalho (Consultoria, Desenvolvimento, SaaS).
- Proposta: documento comercial gerado a partir de um negócio, com versão e status.
- Versão da proposta: nova cópia editável de uma proposta aprovada.
- Super Admin: quem vê e edita tudo e é o único a gerenciar membros, perfis e visibilidade de funil. O sistema nunca fica sem um.
- Perfil: conjunto reutilizável de níveis por área. Todo membro tem um, e ele é quem diz o que a pessoa alcança.
- Área: um pedaço do sistema que o perfil permissiona, do tamanho de uma tela do menu (Negócios, Listas, Configurações).
- Nível: o que o perfil permite numa área: sem acesso, visualiza ou edita.

## 6. Regras de texto
- Interface em português do Brasil, linguagem simples, frases curtas.
- Sem travessões. Use vírgula, dois-pontos ou ponto.
- "Órbita" com acento em texto corrido.
- Termos do comercial, nunca nomes de coluna ou jargão técnico.
- Em conteúdo voltado a clientes do molPay: não usar "Orbita" nem "split"; o conceito é Programa de Mercado com saldo de recompra, não empréstimo.

## 7. Princípios de UX

### 7.1 Heurísticas de Nielsen, e como aplicamos
1. Visibilidade do estado do sistema: status sempre visível (StatusBadge), estados de carregando, enviado, pausado e erro em toda ação.
2. Correspondência com o mundo real: linguagem do comercial, rótulos do HANDOFF, nunca valores crus do banco.
3. Controle e liberdade: toda ação tem como cancelar, voltar ou desfazer; pausar sequência é sempre possível.
4. Consistência e padrões: só componentes do Design System (ob-*), mesmos ícones e posições em todas as telas.
5. Prevenção de erros: confirmação em ação destrutiva ou em massa; validação antes de salvar ou enviar; respeitar descadastro antes de qualquer envio.
6. Reconhecimento em vez de recordação: ações e filtros visíveis; nada que dependa de lembrar código ou comando.
7. Flexibilidade e eficiência: ações em lote e atalhos para quem usa todo dia, sem atrapalhar quem está começando. Atalhos globais: Ctrl+K busca, Ctrl+B recolhe o menu.
8. Estético e minimalista: cada tela mostra só o que serve ao objetivo principal.
9. Recuperação de erros: mensagem simples que diz o problema e o que fazer.
10. Ajuda e documentação: estados vazios e dicas curtas que orientam o próximo passo.

### 7.2 Leis de UX
- Fitts: ação principal grande e perto de onde o usuário já está.
- Hick-Hyman: poucas opções por decisão; o secundário fica escondido.
- Jakob: funcionar como CRMs e planilhas que o usuário já conhece.
- Doherty: resposta em menos de 400 ms; quando não der, mostrar progresso (skeleton ou indicador).
- Miller: no máximo 7 itens por grupo; formulários longos divididos em etapas.

## 8. Regras internas de tela
- A tela Hoje é a tela de quem vende: recados, as tarefas do dia, os negócios que pedem atenção, os negócios parados e um atalho para o que espera em outras áreas, nesta ordem. O painel de envios do bot mora no topo de Sequências. Cada bloco da Hoje declara a área que exige, e a tela mostra o que o perfil permite.
- Os negócios parados além do prazo da etapa ficam num bloco próprio, recolhido por padrão e abaixo de Tarefas e de Negócios, com o contador sempre visível no cabeçalho. Parado é informação de apoio, não o trabalho de hoje: nunca aparece acima do conteúdo prioritário, nem em banner, modal ou aviso que cubra a tela. Sem nenhum parado, o bloco não aparece.
- Recado da tela Hoje é comunicação do Super Admin para o time: só ele publica, o recado vale por um período e some sozinho no fim dele. Quem não fixou pode ser dispensado por cada pessoa, e a dispensa é dela.
- **A cobrança de um negócio é configurada na etapa, em duas perguntas independentes** (ADM-73): "Pede tarefa?" (sim/não) e "Prazo na etapa" (dias ou "Sem prazo"). São as únicas coisas que os alertas `sem_tarefa` e `parado` leem. A natureza da etapa NÃO entra nesse cálculo: quem quiser uma etapa de espera configura a etapa, sem depender de ela ser congelada. Negócio fechado (Ganho, Perdido, Cancelado e Finalizado) continua fora dos alertas, por ser fechado e não pela natureza ser consultada à parte.
- Etapa nova nasce pedindo tarefa e sem prazo. Etapa de natureza congelada nasceu, na migração da ADM-73, sem pedir tarefa e sem prazo — depois disso quem manda é o que está configurado na tela.
- O alerta de fechamento desta semana não depende da etapa: ele é a previsão de fechamento do negócio.
- Tarefa marcada à mão aparece normalmente em qualquer negócio, mesmo em etapa que não cobra nada. A configuração da etapa vale para o ALERTA AUTOMÁTICO, não para as tarefas.
- Toda página de consulta (lista ou perfil de consulta) prevê exportação de dados em Excel.
- Toda página de consulta prevê filtros, paginação e ordenação.

## 9. Fases
- Fase 1: empresas e contatos, importação do HubSpot, sequências com envio pelo Gmail e parada automática, descadastro, formulário do site gravando no sistema, tela Hoje.
- Fase 2: pipeline de negócios e tarefas (antecipado para depois da Fase 1, ver ADM-33), pontuação de lead e alertas, painel semanal.
- Fase 3: módulos além do comercial (propostas (antecipado, ver ADM-36), clientes ativos, programas de mercado).
- O que não está na fase atual está fora de escopo, a menos que um discovery aprovado diga o contrário.

## 10. Registro de decisões
| Data | Feature | Decisão | Motivo |
|---|---|---|---|
| 13/10/2026 | Sistema | CRM próprio em vez de HubSpot pago ou Apollo | Sequências só no Sales Hub Professional, caro para o momento |
| 14/10/2026 | Processo | Toda feature passa por discovery (Lean UX Canvas + Shape Up) antes de desenvolver | Validar antes do código |
| 14/10/2026 | UX | Heurísticas de Nielsen, leis de UX e regras internas de consulta viram checklist obrigatório | Padrão único de qualidade de tela |
| 14/10/2026 | Bot de Sequências | Regras invioláveis: sem duplicado, sem envio a quem respondeu ou se descadastrou, só na janela e em dia útil, só com aprovação | Erro com prospect real não se desfaz |
| 14/10/2026 | Bot de Sequências | Sequência como funil de etapas (gatilho, ação, toque) | Crescer para outros gatilhos e canais sem migração |
| 14/10/2026 | Bot de Sequências | Toque sai como está no dia; variação por clonagem; sem limite de etapas | Ajuste semanal simples |
| 14/10/2026 | Bot de Sequências | Lista viva e separada, com 4 filtros fixos e ajustes à mão | Funil contínuo e reaproveitável; base pequena |
| 14/10/2026 | Bot de Sequências | Avisos em vez de travas; quem tem aviso vem desmarcado | Decisão caso a caso, inclusive multicanal |
| 14/10/2026 | Bot de Sequências | ~~Fila do dia com aprovação; não liberado volta amanhã~~ · revista no mesmo dia, ver a última linha | Controle com no máximo 15 min/dia |
| 14/10/2026 | Bot de Sequências | Tipo de envio por etapa: novo e-mail ou resposta (Re:) | Flexibilidade de copy |
| 22/10/2026 | Bot de Sequências | Conta de envio por usuário: cada comercial envia do próprio Gmail (ADM-44) | Com João e Tayclon no time, a caixa do Felipe deixou de dar conta, e e-mail de prospecção precisa sair de quem vai responder |
| 22/10/2026 | Bot de Sequências | O e-mail da conta do Google precisa ser igual ao e-mail de login, sem diferenciar maiúsculas | Impede alguém ligar um Gmail pessoal, ou o de outra pessoa, à própria conta do sistema |
| 22/10/2026 | Bot de Sequências | Limite de 40 por dia e máximo de 3 por execução, os dois POR CONTA | O limite protege a reputação de cada caixa, e caixas diferentes não compartilham risco |
| 22/10/2026 | Bot de Sequências | A sequência só aceita conta do próprio dono; o Super Admin é exceção. Regra no banco, em gatilho | Esconder o seletor não protege: a trava precisa valer venha a chamada de onde vier |
| 22/10/2026 | Bot de Sequências | Pausar envios passou a ser por conta, não do sistema | Com um Gmail por comercial, um clique pararia a prospecção do time inteiro sem quem clicou saber |
| 22/10/2026 | MCP | Conectar e desconectar Gmail ficam FORA do MCP; `ver_sequencia`, `listar_sequencias` e `painel_sequencias` passam a dizer por qual conta a sequência envia | Configuração e segurança ficam fora (seção 3); saber de qual caixa a sequência sai é leitura de rotina |
| 14/10/2026 | Bot de Sequências | Descadastro reversível sem prazo | LGPD com correção de engano |
| 14/10/2026 | Sistema | Tabela de feriados do sistema | Bot e planejamentos da Órbita |
| 14/10/2026 | Bot de Sequências | Sem cabeçalho List-Unsubscribe; descadastro só pelo link do rodapé | O cabeçalho levou o e-mail para a aba Promoções do Gmail; volume baixo (até 40/dia) não exige o botão |
| 14/10/2026 | Bot de Sequências | Ativar a sequência libera; aviso exige confirmação; fim da liberação diária | Liberação diária travava itens que entravam depois; o controle fica nos avisos e no Pausar |
| 14/10/2026 | Bot de Sequências | Funil da sequência (só leitura): colunas por toque + Respondeu + Erro | Ver em que toque cada contato está sem abrir a lista |
| 14/10/2026 | Bot de Sequências | Sem link de descadastro; rodapé pede resposta; botão Descadastrar em quem respondeu | E-mail com cara de 1:1, menos links, menos cara de robô |
| 14/10/2026 | Funil de Negócios | Funil de negócios antecipado da Fase 2 | O comercial esfriou sem follow-up; é o centro das tratativas |
| 14/10/2026 | Funil de Negócios | Vários funis; etapas com natureza (novo, andamento, finalizado, cancelado, congelado, ganho, perdido), sem natureza obrigatória | Funis diferentes por tipo de negócio |
| 14/10/2026 | Funil de Negócios | Todo negócio aberto deve ter uma tarefa em aberto; ao concluir, pedir a próxima | Meta de 100% com próximo passo |
| 14/10/2026 | Funil de Negócios | Tarefas usam a tabela atividades | Uma só linha do tempo |
| 14/10/2026 | Funil de Negócios | ~~Valor do negócio em setup e mensal, à mão ou somado dos produtos~~ · revista em 15/10/2026, ver as linhas do catálogo de produtos | Flexibilidade com atalho |
| 14/10/2026 | Funil de Negócios | Catálogo de produtos; o item no negócio copia o preço | Mudar o catálogo não altera negócios antigos |
| 14/10/2026 | Funil de Negócios | Campos por etapa no MVP, obrigatório ou opcional, com trava no banco | Decisão do Felipe |
| 14/10/2026 | Sistema | Nada é excluído, só inativado; etapa só se vazia; campo inativado guarda o valor | Preservar histórico |
| 14/10/2026 | Sistema | ~~Todos veem tudo por enquanto; responsável gravado para hierarquia futura~~ · revista em 21/10/2026, ver a linha do permissionamento | Três usuários iguais hoje |
| 14/10/2026 | Processo | Discovery sem Claude Design: seguir o Design System e os padrões das telas existentes | Limite de uso do Felipe |
| 14/10/2026 | Funil de Negócios | Tipos de tarefa fechados (ligação, reunião, e-mail, WhatsApp), sem tipo genérico | Tipo genérico vira gaveta de tudo; faltou um, cria-se |
| 14/10/2026 | Funil de Negócios | Na tela Hoje, Precisa de ação só com respostas; tarefas só na seção Tarefas | Cada seção com um propósito |
| 14/10/2026 | Funil de Negócios | Na tela de Empresas manda o funil; estágio da empresa vira informativo | Evitar dois lugares dizendo onde a empresa está |
| 14/10/2026 | Sistema | Valores configuráveis pelo admin vêm do banco; fixos ficam em rotulos.ts | Funis, produtos e campos são criados em uso |
| 14/10/2026 | Funil de Negócios | Funil roda em paralelo ao pipeline do HubSpot, que será desligado depois | Transição sem pressa durante o piloto |
| 15/10/2026 | Funil de Negócios | Seção Tarefas da tela Hoje só com vencidas e de hoje, com link para /tarefas | Tela Hoje é o que fazer agora (lei de Miller) |
| 15/10/2026 | Sistema | Menu agrupado em Cadastros, Comercial e Prospecção (nesta ordem, abaixo de Hoje), recolhível para ícones (Ctrl+B) | Telas com mais espaço e navegação por assunto |
| 15/10/2026 | Sistema | Busca de páginas com Ctrl+K, com sinônimos; busca de registros fica para depois | Achar qualquer tela sem procurar no menu |
| 15/10/2026 | Sistema | Catálogo de produtos fica em Configurações, nível de admin da empresa | Facilita o permissionamento futuro |
| 15/10/2026 | Funil de Negócios | Produto com cobranças (forma × frequência); % sempre mensal; valor do negócio calculado das cobranças | Modelos de preço reais (setup, mensalidade, % de volume, por unidade) |
| 15/10/2026 | Funil de Negócios | ~~RAP = únicas + 12 × mensais + anuais~~ · continua valendo na linha padrão; nas linhas molPay, ver a decisão de 30/10/2026 | Comparar negócios por um número só |
| 15/10/2026 | Propostas | Proposta gerada pelo sistema; Canva sai de cena | Padronizar preço e formato, de 1 hora para minutos |
| 15/10/2026 | Propostas | Dois formatos, Completa e Simples, em PDF A4 com o Manual de Marca | Qualidade Órbita em qualquer tamanho de negócio |
| 15/10/2026 | Propostas | No MVP, 100% das propostas passam por aprovação do admin, inclusive a do próprio admin | Simples e cria o hábito |
| 15/10/2026 | Propostas | Proposta aprovada não muda; ajuste gera nova versão; valores são retrato do dia | Rastreabilidade do que o cliente recebeu |
| 15/10/2026 | Propostas | RAP é interna e nunca aparece ao cliente. Desde 30/10/2026 vale igual para RAP cliente, RAP adquirente e a comissão do adquirente | Número de gestão, não comercial |
| 15/10/2026 | Propostas | Aceita move o negócio para Ganho; Recusada pergunta por Perdido com motivo | Funil sempre em dia |
| 15/10/2026 | Propostas | Anexos contratuais ficam para o contrato, não para a proposta | Proposta enxuta |
| 15/10/2026 | Funil de Negócios | Indicador renomeado para Receita Anual Potencial (RAP); Setup passa a se chamar Único | Clareza: é receita, não lucro; um nome por número |
| 15/10/2026 | Propostas | Sobre a Órbita é um PDF institucional A4 enviado pelo admin, juntado após a capa na Completa | Liberdade de design na página institucional |
| 15/10/2026 | Propostas | Produto pode ser adicionado no rascunho; o aceite alinha o negócio com a proposta aceita | A proposta é onde a conversa acontece, e o negócio precisa terminar igual ao que foi fechado |
| 16/10/2026 | Funil de Negócios | Tipos de tarefa Plano e Dossiê incluídos na lista fechada | Planejamento da prospecção (estudo da empresa e dossiê) precisa de próximo passo próprio; cadastro de tipos em Configurações fica para quando a lista crescer |
| 16/10/2026 | Sistema | Protocolo MCP: toda funcionalidade nova define o que o MCP do sistema faz com ela (ferramentas de consultar, criar, alterar) ou por que fica de fora. Regra de negócio mora no banco (funções, triggers, RLS) ou numa camada de servidor compartilhada, nunca só na tela. Ações irreversíveis ou que saem da empresa (excluir, enviar proposta, disparar e-mail, configurações e usuários) não entram no MCP sem decisão explícita. Histórico registra a pessoa com a marca 'via Claude'. MCP roda na Vercel como rota do app (/mcp); login pelo OAuth 2.1 Server do Supabase Auth, com tela /oauth/consent e revogação em Configurações | O Claude é onde o trabalho é pensado; o CRM precisa estar lá, com as permissões de quem pergunta e sem regra duplicada entre tela e integração |
| 17/10/2026 | Sistema | MCP ganha escrita: criar empresa, contato, negócio e tarefa, mover etapa, preencher campos, concluir tarefa, registrar anotação e anexar arquivo. A regra de escrita saiu das telas para `src/lib/operacoes`, que a tela e o MCP chamam igual. Continua fora: excluir, proposta, sequência, e-mail e configurações. Toda linha gravada pelo Claude nasce com `origem = 'claude'`, por default de coluna, e as telas mostram a marca "via Claude" | Consultar sem poder agir obrigava a voltar para a tela a cada passo; e regra duplicada entre tela e integração vira duas regras na primeira correção |
| 17/10/2026 | Sistema | Coluna do tipo `date` nunca passa por `new Date()`: dia sem horário é dia, não instante | "2026-10-17" virava meia-noite em UTC e aparecia como 16/10 em São Paulo, na previsão de fechamento do negócio e na validade da proposta |
| 17/10/2026 | Sistema | Versionamento em MAJOR.MINOR.PATCH, começando em 1.0.0. O PATCH sobe a cada rodada que entra no hml, pelo próprio Claude Code, no mesmo PR; MINOR e MAJOR só por pedido do Felipe. A barra lateral mostra ambiente, versão e commit, e o MCP informa os três ao Claude | Saber de relance se o que está na tela já é a versão nova, e não confundir homologação com produção |
| 17/10/2026 | Sistema | Com o menu recolhido a barra lateral não mostra nada da etiqueta de versão: nem selo de ambiente, nem versão, nem commit, e sem espaço reservado. A sugestão de manter o selo em HML foi recusada | A barra recolhida tem 64 px e existe para dar espaço à tela; um selo sozinho não diz versão nem commit, só ocupa altura. Quem precisa do dado abre o menu, ou olha o celular |
| 17/10/2026 | Marca | A assinatura em movimento ganha uma exceção de uso: a barra lateral do Sistema Órbita com o menu aberto, em laço contínuo, respeitando `prefers-reduced-motion`. Fora isso, segue valendo só para aberturas e vídeos | Aprovado pelo Felipe por ser sutil; a marca viva na tela de trabalho sem atrapalhar |
| 17/10/2026 | Processo | Pequeno ajuste dispensa discovery, flexibilizando a decisão de 14/10. É pequeno ajuste o que não cria funcionalidade nova, não muda o fluxo de trabalho do comercial e cabe numa rodada só (campo novo, tipo novo de tarefa, troca de logo, etiqueta de versão). Leva a etiqueta `ajuste` no Jira. Continua valendo o protocolo do MCP: todo ajuste diz o que muda no MCP, mesmo que seja nada. Na dúvida, o Claude pergunta ao Felipe antes de tratar como ajuste | Discovery para troca de logo custa mais do que entrega; o critério protege o que é funcionalidade de verdade |
| 17/10/2026 | Sistema | Rodada só de documentação não sobe o PATCH, e promover `hml` para `main` também não: a versão em PROD é a mesma validada no HML | O número da versão serve para saber o que foi validado; subir por texto ou por promoção faria PROD e HML divergirem sem nenhuma mudança de código |
| 21/10/2026 | Permissionamento | Super Admin, perfil com matriz por área e três níveis (sem acesso, visualiza, edita). Sem "exclui": nada é excluído, só inativado. Aprovar propostas vira permissão à parte, e substitui o "admin aprova". A coluna `membros.papel` fica como histórica, sem uso novo | O João entrou como admin, que não é o acesso dele, e o Tayclon entraria igual. "Tudo" e "quase tudo" eram as duas únicas opções |
| 21/10/2026 | Permissionamento | A área Hoje nunca fica em sem acesso, com trava no banco. O item Configurações fica no menu de todo membro, e a área governa só as abas de administração | Hoje é o fim da cadeia do login e o destino do botão de bloqueio: em sem acesso a pessoa entraria num laço. E dentro de Configurações moram a senha, os aparelhos aprovados e a revogação do acesso do Claude, que são do próprio usuário |
| 21/10/2026 | Permissionamento | Empresas, contatos e as tabelas de configuração são lidos por quem tem algum acesso; a escrita segue a área própria. As áreas Empresas e Contatos governam a tela delas | O negócio, a lista, a sequência e a tarefa mostram empresa e contato. Negar a leitura abriria a tela com o nome da empresa vazio, que é pior do que negar a tela |
| 21/10/2026 | Permissionamento | A área Tarefas governa a tela /tarefas e a seção Tarefas da tela Hoje; a tarefa dentro do negócio segue a área Negócios | Senão quem edita negócio não criaria a próxima tarefa, e a trava "todo negócio aberto tem tarefa em aberto" deixaria o negócio num beco sem saída |
| 21/10/2026 | Permissionamento | A tela Hoje mostra cada bloco conforme a área dele: fila e respostas por Sequências, seção Tarefas por Tarefas, aviso de proposta por quem aprova | A tela agrega quatro origens; permissionar a tela inteira esconderia demais, e não permissionar exporia trabalho que a pessoa não pode tocar |
| 21/10/2026 | Processo | O design do permissionamento não passou pelo Claude Design, por decisão do Felipe: valem o Design System e os padrões das telas existentes | Mesma razão da decisão de 14/10/2026, limite de uso |
| 21/10/2026 | Permissionamento | Visibilidade por funil: Todo mundo, Só eu ou Pessoas específicas, cada pessoa com visualiza ou edita. O acesso a um negócio é o menor entre o nível da área Negócios e o nível no funil. Cada funil pode mostrar a cada pessoa só os negócios em que ela é responsável | Uma área só para Negócios não separa o que é de um e o que é de outro, e há funil que não é da conta de todo mundo |
| 21/10/2026 | Permissionamento | Tudo que pertence ao negócio segue o funil dele, inclusive proposta. Empresa e contato não seguem | A proposta é do negócio; a empresa existe antes dele e aparece em várias áreas |
| 21/10/2026 | Permissionamento | Escrever proposta exige editar o funil do negócio, não só a área Propostas | Quem só visualiza o funil não arrasta cartão nem cria negócio: criar proposta é a mesma classe de ação |
| 21/10/2026 | Sistema | `e_admin()` sai das policies: a última que a usava, a de `conexoes_mcp`, passa a `e_super_admin()`. A função em si só é removida quando nada mais a chamar, e o SQL confere antes de apagar | O papel "admin" deixou de existir na ADM-64; apagar uma função que outra ainda chama quebraria em silêncio |
| 21/10/2026 | Tela Hoje | O painel de envios sai da tela Hoje e vira o topo da página Sequências. Hoje passa a ser a tela de quem vende: recados, tarefas do dia, negócios que pedem atenção e atalho para outras áreas | Com os perfis da ADM-64, quem não alcança Sequências abria a tela de entrada do sistema quase vazia |
| 21/10/2026 | Tela Hoje | Cada bloco da Hoje declara a área que exige, e a tela mostra o que o perfil permite. Agenda, metas e WhatsApp entram como uma linha nessa lista | Senão a tela vira uma pilha de condições, e cada módulo novo mexe na tela inteira |
| 21/10/2026 | Tela Hoje | Recado na faixa do topo, só publicado pelo Super Admin, com período de exibição e dispensa por pessoa. Fora do período, some sozinho | Comunicação do time não tinha lugar no sistema, e mural que não expira vira entulho |
| 21/10/2026 | Tela Hoje | "Parado" é por etapa, com `funil_etapas.dias_limite`. Etapa sem prazo não alerta; Ganho e Perdido nunca alertam | Um prazo único para o funil inteiro cobraria igual a etapa de uma semana e a de três meses |
| 21/10/2026 | Tela Hoje | O Super Admin escolhe de quem é o dia, em duas posições: Meu dia ou Dia do time. Membro comum não vê o seletor. O filtro por pessoa, que a primeira versão tinha, saiu no mesmo dia | Quem administra precisa olhar o time sem trocar de conta; olhar uma pessoa em particular é trabalho das consultas de Negócios e Tarefas, que filtram por responsável |
| 30/10/2026 | Funil de Negócios | Indicador renomeado de FAP para Receita Anual Potencial (RAP), na tela e no banco | 'fap' tem duplo sentido em inglês; o número segue interno |
| 30/10/2026 | Política molPay | A linha de negócio diz como calcula (`linhas_negocio.calculo`), e a linha molPay ganha política comercial própria em `linha_politica`. Nenhum número da política vive no código | A conta única servia a Consultoria e Desenvolvimento, não a um contrato com piloto, faixas e devolução |
| 30/10/2026 | Política molPay | A RAP molPay soma receita do cliente e receita do adquirente (0,30% do TPV + R$ 10 por revenda aderida/mês), gravadas separadas em `rap_cliente` e `rap_adquirente` | É receita da Órbita pelo mesmo contrato; separada porque o adquirente nunca pode ir para material de cliente |
| 30/10/2026 | Política molPay | Depreciador por adesão e rampa linear: a carteira adere em `pct_adesao`, crescendo em partes iguais até `meses_rampa` | A carteira inteira no mês 1 inflava a RAP; a rampa linear é a hipótese mais simples que ninguém precisa explicar |
| 30/10/2026 | Política molPay | O piloto termina no primeiro marco (TPV acumulado ou prazo) e a cobrança começa no mês seguinte; a devolução do setup começa no primeiro mês de Escala, até 50% da fatura; o setup sai em duas parcelas, meses 1 e 2 | Dois marcos protegem os dois lados, e devolver tudo de uma vez zeraria uma fatura inteira |
| 30/10/2026 | Política molPay | O Completo é produto próprio do catálogo, com papel `pacote` | O preço do Completo não é a soma das partes |
| 30/10/2026 | Política molPay | Desconto fora da política gera AVISO, não bloqueio, e exige a aprovação de proposta que já existe. Não há alçada de diretoria no sistema | Travar o comercial numa régua fixa trava também o caso legítimo |
| 30/10/2026 | Política molPay | Os avisos que a tela de aprovação mostra são o retrato gravado em `propostas.alertas_politica`, não os do negócio hoje | A proposta é retrato do dia; o negócio mudar depois não pode mudar o que quem aprovou leu |
| 30/10/2026 | Política molPay | Só o popup "Como chegamos na RAP" grava as premissas de TPV; o bloco no negócio é leitura | Dois lugares gravando a mesma coisa viram duas regras na primeira correção |
| 30/10/2026 | Política molPay | A Política comercial é seção dentro da linha, na aba Funil de negócios, e `linhas_negocio.calculo` só o Super Admin troca, com trava no banco para linha com negócio aberto | Aba de Configurações é área do sistema, não registro; e trocar o cálculo recalcularia todos os negócios da linha de uma vez |
| 09/11/2026 | Tela Hoje | Os negócios parados saem de dentro de "Negócios que pedem atenção" e viram bloco próprio, "Negócios parados", recolhido por padrão, com contador no cabeçalho, abaixo de Tarefas e de Negócios e acima do atalho para outras áreas. Some quando não há nenhum. A regra de cálculo e os dados não mudam | Parado era o grupo mais numeroso e o único com selo vermelho, e no meio do bloco empurrava para baixo o que a tela existe para priorizar. Dívida acumulada informa; ela não decide o próximo passo de hoje |
| 09/11/2026 | Funil de Negócios | A cobrança passa a ser configuração da etapa, em duas perguntas independentes: "Pede tarefa?" (sim/não, nova em `funil_etapas.pede_tarefa`) e "Prazo na etapa" (`dias_limite`, null = sem prazo). Os alertas `sem_tarefa` e `parado` leem só essas duas, e a natureza da etapa sai do cálculo. Negócio fechado segue fora por ser fechado | Negócio em etapa congelada continuava cobrado na tela Hoje, e congelar é dizer "não quero ver isso agora". Uma exceção para `congelado` resolveria o sintoma e deixaria cada natureza nova virando um `case` na view; configuração serve a qualquer etapa de espera, com a natureza que for |
| 09/11/2026 | Funil de Negócios | `sem_tarefa` passa a respeitar "Pede tarefa?" dentro da `vw_negocios_lista`, e não só na `vw_negocios_atencao` | É de lá que a Hoje, o kanban, a lista, o Excel, o filtro "sem tarefa" e o contador de negócios sem tarefa leem. Só na view de cima, o kanban continuaria marcando "Sem tarefa" num negócio que a Hoje já tinha parado de cobrar |
| 19/11/2026 | Tarefas | Os tipos de tarefa saem da lista fixa do código e viram cadastro em `tarefa_tipos` (Configurações > Tipos de tarefa): nome, ícone e cor de grades curtas, ordem, ativo. A chave nasce do nome e não muda; tipo do sistema e tipo com tarefa não se excluem, só se inativam. O MCP só lê (`listar_tipos_tarefa`) | Cada tipo novo exigia mudança em sete lugares do código; e tarefa antiga não pode perder nome nem ícone quando um tipo sai de uso |
| 30/11/2026 | Integrações | Integrações com o Google de um usuário reaproveitam a conta Google de `contas_envio` por enquanto. Quando houver mais de uma integração por pessoa, a conta de agenda e tarefas vira separada da conta de envio | O usuário pode enviar por um e-mail e sincronizar com outro (decisão do Felipe) |
| 30/11/2026 | Tarefas | Toda conclusão de tarefa guarda por onde aconteceu (`atividades.concluida_via`: app, claude ou google_tarefas), e o histórico mostra a marca "via Claude" ou "via Google Tarefas" | Quem fez continua sendo a pessoa; a marca só diz por onde veio, como já era com o Claude |
| 30/11/2026 | Integrações | Sincronização com sistema externo segue o padrão fila + gatilho no banco + Edge Function agendada (`google_tarefas_fila`, `t_google_tarefas_enfileirar`, `google-tarefas-sync`: ida imediata pelo gatilho, volta a cada 2 min; o motor tem trava para não rodar duas vezes ao mesmo tempo). Do Google Tarefas volta só o concluído | A regra fica no banco, e tela, funil e MCP chegam pelo mesmo caminho; trazer edição de volta amarraria negócio a evento sem mudar a meta |
| 08/12/2026 | Calendário de mídias | Área nova Mídias (grupo Marketing): pautas com canal, formato, pilar, data e etapa; calendário de mês e semana, kanban de produção e lista com Excel. Canais, pilares e ritmo configurados dentro da própria área, por quem edita Mídias, como exceção à regra de Configurações. Regra no banco: `midia_pauta_preparar`, `midia_ritmo`, `midia_proximo_pilar`, `midia_planejar`. Nada se exclui, nem o ritmo | O Manual de Publicação do Instagram pede ritmo e rodízio de pilares, e o aquecimento das clínicas depende do perfil passar autoridade |
| 08/12/2026 | MCP | Criação em lote pelo Claude (planejar_midias) sempre passa por prévia com o número e pela confirmação da pessoa. Inativar pauta e configurar canais, pilares e ritmo ficam fora do MCP | Criar dezenas de registros de uma vez é o tipo de erro que ninguém desfaz à mão |
| 08/12/2026 | Sistema | O aviso "Você ainda não conectou seu Gmail" aparece só em Configurações. Gmail desconectado, conta desativada e erro de carga continuam no topo das telas | Na Mantiqueira a prospecção é pelo direct do Instagram; o aviso ocupava quase toda tela sem nada a fazer ali (decisão do Felipe) |
