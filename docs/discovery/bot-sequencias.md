# Discovery · Bot de Sequências
Data: 14/10/2026 · Status: aprovado · Jira: ADM-29 · Apetite: até sexta, 16/10/2026 (2 a 3 etapas)

Design aprovado: https://claude.ai/artifact/MPZgsy9A52Kw1abDWYjpaT · Handoff de telas: `docs/design/BOT-SEQUENCIAS.md`

## 1. Problema e resultado esperado

**Problema.** A prospecção está parada por falta de tempo. Sem automação, nenhuma reunião acontece. A visão é um agente de vendas próprio, que começa pelo e-mail e cresce para WhatsApp, Instagram e agenda, sem depender de CRM pago.

**Resultado da feature.** O Felipe escreve e ativa uma sequência automática de e-mails dentro do sistema.

- Rotina diária de no máximo 15 minutos, concentrada na tela Hoje.
- Limite de 40 envios por dia por conta.
- Metas de resposta e reunião **não** são da feature. Dependem de copy, ICP e seleção da lista e são medidas na campanha.

## 2. Usuários e ganho

- **Usuário:** só o Felipe, papel admin. O papel comercial fica para depois.
- **Contexto:** a tela Hoje fica aberta no computador o dia todo. No celular, acompanha a fila, libera e pausa. Os textos são ajustados toda semana.
- **Ganho:** em 15 minutos por dia, ver quem respondeu, responder pelo Gmail e decidir o que fazer com quem tem aviso na fila do dia.

## 3. Solução escolhida

**Sequência é um funil de etapas** (como o funil do Pipedrive). Cada etapa tem:
- **Gatilho:** quando a etapa roda. Agora só existe o temporal: "X dias úteis após a etapa anterior" (na etapa 1, após entrar na lista).
- **Ação:** o que a etapa faz. Agora só "Enviar e-mail".
- **Conteúdo:** o toque (assunto e corpo, texto puro).
- **Tipo de envio**, escolhido por etapa: **Novo e-mail** (assunto próprio, conversa nova) ou **Resposta ao anterior** (mesma conversa do Gmail, assunto "Re: <assunto do e-mail anterior>"). A etapa 1 é sempre novo e-mail.

A estrutura da etapa já nasce com os campos de gatilho e ação, para receber outros gatilhos (abriu, clicou, preencheu, mudou de estágio) e outras ações (WhatsApp, tarefa) sem migração.

**O e-mail sai como está no dia do envio.** Editar um toque vale para todos que ainda não chegaram naquela etapa. O que já saiu fica gravado como saiu. Para uma variação, clona-se a sequência.

**Sem limite de etapas.** O editor usa cartões recolhíveis para continuar legível.

**Lista.** A sequência é ativada para uma Lista, entidade separada e reaproveitável:
- 4 filtros fixos: segmento, lote, qualidade do e-mail e score molPay mínimo. Dentro do filtro vale "ou"; entre filtros vale "e".
- Inclusões e exclusões à mão.
- **Lista viva:** quem passa a bater nos filtros entra na etapa 1 de cada sequência ativa ligada à lista.
- **Lista de teste:** só contatos adicionados à mão; cada dia de espera vira 15 minutos.

**Fila do dia.** Ativar a sequência já autoriza os envios: quem não tem aviso entra marcado e sai sozinho na janela. Quem tem aviso entra desmarcado e só sai se o Felipe marcar. Desmarcar segura o envio enquanto ele não saiu.

**Avisos, não travas.** O sistema avisa e o Felipe decide. Quem tem aviso entra **desmarcado** na fila:
- Já passou por esta sequência.
- Está em outra sequência ativa.
- Saiu da lista.
- Variável vazia (nome ou cargo).

**Alternativas descartadas**
- Inscrição contato por contato, sem lista: não escala e não forma funil.
- Lista como "foto" na ativação: o Felipe quer funil vivo.
- Filtro dentro da sequência: não reaproveita entre sequências e canais.
- Envio sem aprovação diária: menos controle no início.
- Aprovar e-mail por e-mail: estoura os 15 minutos.
- Versão do toque congelada na entrada: substituída por "sai como está no dia + clonar para variar".
- Travas de reentrada e de sequência simultânea: viraram avisos, porque no futuro um contato pode estar numa sequência de e-mail e numa de WhatsApp.
- Limite de etapas: retirado a pedido do Felipe.

## 4. Hipóteses e como medir

- **H1 · Tempo.** Acreditamos que o funil com lista viva e aprovação diária faz o Felipe prospectar com no máximo 15 minutos por dia. Saberemos quando ele aprovar a fila em pelo menos 4 de 5 dias úteis, dentro desse tempo.
- **H3 · Entrega (pré-requisito da campanha).** Acreditamos que o envio 1:1 pela caixa do Felipe, com domínio autenticado, chega à caixa de entrada. Saberemos quando os e-mails de teste caírem na entrada no Gmail e no Outlook.
- **H4 · Escrita.** Acreditamos que o editor permite escrever ou ajustar uma sequência de 4 etapas em menos de 30 minutos. Saberemos quando o ajuste semanal couber nesse tempo.

A parada por resposta (antiga H2) não é hipótese: é regra inviolável e critério de aceite.

## 5. Maior risco e versão mínima

**Maior risco:** o bot violar uma das 4 regras invioláveis com um prospect real.
1. Nunca enviar o mesmo e-mail duas vezes para a mesma pessoa.
2. Nunca enviar para quem respondeu ou se descadastrou.
3. Nunca enviar fora da janela (8h30 a 17h30, dias úteis, sem feriados).
4. Nunca enviar sem autorização: a sequência ativa, e o contato marcado.

**Versão mínima:** modo teste com uma lista de teste só com endereços do Felipe. Cinco cenários precisam passar antes do primeiro prospect:
1. Responder o e-mail da etapa 1 e a etapa 2 não sai.
2. Clicar em descadastrar e nada mais sai.
3. Desmarcar o contato e conferir que nada sai.
4. Rodar o motor duas vezes no mesmo ciclo e nada duplica.
5. Simular horário fora da janela ou feriado e nada sai.

## 6. Tela aprovada

Canvas: https://claude.ai/artifact/MPZgsy9A52Kw1abDWYjpaT · Handoff: `docs/design/BOT-SEQUENCIAS.md` · Telas: `docs/design/telas/` (png, html).

- **Hoje** (computador, celular, tema claro): faixa de resumo do dia, linha do motor, KPIs, "Precisa de ação" com quem respondeu, fila do dia com avisos e erros, "Pausar todas as sequências". Estados: feriado, fora da janela, vazia, erro no Gmail, pausado, carregando.
- **Listas:** consulta e editor com 4 filtros, inclusões e exclusões à mão, prévia ao vivo e opção de lista de teste.
- **Sequências:** consulta, editor de funil com etapas recolhíveis e prévia com contato real, modal de ativação com a quantidade de contatos, inscrições com pausa em lote.
- **Descadastro público:** confirmado, voltar a receber, link inválido, celular e tema claro.
- **Barra lateral:** novo item Listas entre Contatos e Sequências.

**Ajuste sobre o design aprovado:** o Switch "Na mesma conversa" vira a escolha **"Novo e-mail" ou "Resposta ao anterior"** em cada etapa. Em "Resposta ao anterior", o campo assunto mostra "Re: <assunto do e-mail anterior>" sem edição.

## 7. Dados e regras

**Existe hoje (vazio):** `sequencias`, `sequencia_passos`, `inscricoes`, `envios`, `contas_envio`, `descadastros`, `vw_fila_envios`. 188 contatos, 88 com e-mail nominal.

**Valores que aparecem na tela**
- Status da inscrição: ativa, pausada, respondeu, concluida, cancelada, descadastrou, erro.
- Status da sequência (novo): rascunho, ativa, pausada.
- Segmento e qualidade do e-mail com os rótulos do `HANDOFF.md`.

**Mudanças de banco propostas (nada aplicado; o Claude modela no HML antes da etapa de construção)**
- `listas`: nome, teste, segmentos, lotes, qualidades, score mínimo, datas.
- `lista_contatos_manuais`: lista, contato, tipo (incluido ou excluido), motivo.
- Função ou view que calcula quem está na lista agora.
- `sequencias`: `lista_id` e `status` (rascunho, ativa, pausada).
- `sequencia_passos`: `gatilho` (padrão tempo), `acao` (padrão enviar_email) e `tipo_envio` (novo ou resposta), no lugar de `mesma_conversa`.
- `inscricoes`: trocar a trava única (sequencia_id, contato_id) por "uma inscrição **ativa** por sequência e contato", permitindo reentrada com aviso.
- `envios`: trava única por inscrição e etapa (regra inviolável 1).
- Fila do dia: itens por dia (inscrição, etapa, avisos, marcado) e registro da liberação (hora, quem, desfeita).
- `feriados`: data, nome, abrangência. Começa com os nacionais e serve também para planejamentos da Órbita.
- Respostas viram `atividades` do tipo resposta com `concluida = false`.
- Extensões pg_cron e pg_net para o motor a cada 15 minutos.

**Volume:** 188 contatos e no máximo 40 envios por dia. Sem risco de desempenho; paginação por regra.

## 8. Decisões de UX

- **Visibilidade:** status do motor, da fila e de cada inscrição sempre à vista.
- **Mundo real:** termos sequência, etapa, toque, lista, fila do dia, aviso e enviar. Nunca nomes técnicos.
- **Controle:** pausar e retomar inscrição, sequência ou todas; desmarcar para segurar o envio enquanto ele não saiu.
- **Prevenção de erros:** quem tem aviso vem desmarcado; modal de ativação com a quantidade de contatos; prévia com dados reais; ativar só com lista, etapas completas e conta conectada.
- **Reconhecimento:** variáveis {Nome}, {Empresa} e {Cargo} como botões; filtros como Tags.
- **Eficiência:** o que não tem aviso sai sem nenhum clique; clonar sequência; pausar em lote.
- **Minimalismo:** Hoje mostra só fila, respostas e erros.
- **Erros:** mensagem diz o problema e o que fazer.
- **Ajuda:** estados vazios com a próxima ação.
- **Fitts:** o resumo do dia e o Pausar ficam no topo, onde o olho cai primeiro.
- **Hick:** só 4 filtros fixos.
- **Jakob:** editor como funil do Pipedrive.
- **Doherty:** indicador de salvo imediato e esqueleto ao carregar.
- **Muitas etapas:** cartões recolhíveis, sem limite.
- **Regras internas:** Listas, Sequências, Inscrições e Contatos da lista com busca, filtros, ordenação, paginação e Exportar Excel do que está filtrado.

## 9. Critérios de aceite

Todos testáveis no HML publicado.

**Regras invioláveis**
1. Dado um contato que já recebeu a etapa 2, quando o motor rodar de novo no mesmo ciclo ou em paralelo, então nenhum segundo e-mail da etapa 2 sai para ele.
2. Dado um contato que respondeu à conversa, quando chegar a etapa seguinte, então nada sai, a inscrição fica "respondeu" e ele aparece em "Precisa de ação".
3. Dado um contato descadastrado, quando qualquer etapa vencer em qualquer sequência, então nada sai.
4. Dado um horário fora de 8h30 a 17h30, um sábado, um domingo ou um feriado cadastrado, quando o motor rodar, então nada sai.
5. Dado um contato desmarcado na fila, quando o motor rodar, então nada sai para ele.

**Listas**
6. Dado o editor de lista, quando o Felipe marca filtros, então a prévia mostra "N contatos nesta lista" e a origem de cada um.
7. Dado um contato adicionado à mão, então ele entra mesmo sem bater nos filtros; dado um contato tirado à mão, então ele fica fora mesmo batendo.
8. Dada uma lista ligada a uma sequência ativa, quando um contato passa a bater nos filtros, então ele entra na etapa 1 no próximo ciclo do motor.
9. Dada uma lista de teste, então ela aceita só contatos adicionados à mão e cada dia de espera vale 15 minutos.

**Sequências**
10. Dado o editor, quando o Felipe adiciona etapas, então não há limite e cada cartão recolhido mostra "Etapa N · Dia X · Enviar e-mail · <assunto>".
11. Dada uma etapa 2 em diante, então o Felipe escolhe "Novo e-mail" ou "Resposta ao anterior"; em resposta, o e-mail sai na mesma conversa do Gmail com assunto "Re: <assunto do e-mail anterior>".
12. Dado um toque editado, quando um contato chegar nessa etapa depois da edição, então recebe o texto novo; o que já saiu continua gravado em `envios` como saiu.
13. Dada uma sequência sem lista, com etapa sem assunto ou corpo, ou com a conta de envio escolhida não conectada, então o botão Ativar fica desabilitado com o motivo. (ADM-44: a conta é a de quem envia, não "a conta do sistema", e o banco recusa ativar com conta desconectada.)
14. Dada uma sequência válida, quando o Felipe clica em Ativar, então o modal mostra a quantidade de contatos que entram na etapa 1.
15. Quando o Felipe clona uma sequência, então nasce "<nome> · cópia", em rascunho, com as etapas e sem lista.
16. Dada uma sequência pausada, então nenhuma inscrição dela aparece na fila até retomar.
17. Dado um toque com {Nome}, {Empresa} ou {Cargo}, então a prévia e o e-mail mostram os valores do contato.
18. Todo e-mail sai em texto puro, com o rodapé fixo: assinatura e "Se não fizer sentido para você, é só me responder e eu não envio mais." Sem link de descadastro e sem cabeçalho List-Unsubscribe, para o e-mail ser tratado como 1:1.

**Hoje**
19. Dado um dia útil, então a fila do dia mostra as inscrições ativas cuja próxima etapa vence hoje, uma linha por contato.
20. Dado um contato com aviso (já passou, outra sequência ativa, saiu da lista, variável vazia), então ele entra desmarcado com a Tag do aviso, e o Felipe pode marcar.
21. Dada uma sequência ativada, então os contatos sem aviso entram marcados e os e-mails saem um por vez dentro da janela, respeitando o limite de 40 **da conta daquela sequência**, sem nenhum clique a mais. (ADM-44: o limite e o máximo de 3 por execução valem por conta.)
22. Dado um contato ainda não enviado, então desmarcar segura o envio; depois que o e-mail saiu, a caixa fica desabilitada.
23. Dado um contato com aviso que não foi marcado até o fim da janela, então a etapa não anda e ele volta na fila do próximo dia útil.
24. Dado um feriado ou o Gmail com erro, então o Banner correspondente aparece e nada sai, mesmo marcado.
25. Dado um e-mail que voltou, então a linha mostra "E-mail voltou. Corrija o endereço ou tire da sequência.", a caixa fica desabilitada e a inscrição vai para erro.
26. Dado alguém que respondeu, então "Abrir no Gmail" abre a conversa e "Marcar como tratado" tira a pessoa de "Precisa de ação".
27. Quando o Felipe clica em "Pausar todas as sequências", então nenhuma inscrição aparece na fila até retomar.
28. No celular, a tela Hoje permite marcar, desmarcar, acompanhar, pausar e marcar como tratado; o editor de sequência não aparece.

**Descadastro**
29. Quando o Felipe clica em Descadastrar em quem respondeu, na tela Hoje ou no funil, então o contato sai de todas as sequências: o descadastro é gravado, `contatos.descadastrado_em` é preenchido, as inscrições ativas e pausadas viram "descadastrou" e as respostas dele ficam tratadas.
30. A página pública `/descadastro/<token>` continua de pé para os e-mails já enviados, que ainda levam o link: abrir descadastra, e "Voltar a receber" desfaz, sem prazo. As inscrições encerradas não voltam sozinhas.
31. Dado um token inválido na página pública, então aparece "Link inválido ou expirado."

**Consultas e estados**
32. Listas, Sequências, Inscrições e Contatos da lista têm busca, filtros, ordenação, paginação e Exportar Excel do que está filtrado.
33. Toda tela tem estados de carregando, vazio, erro e sucesso.

**Modo teste**
34. Dada uma lista de teste com os endereços do Felipe, então os 5 cenários da seção 5 passam antes da primeira sequência real.

## 10. Armadilhas

- Conversa no Gmail: enviar com In-Reply-To, References e threadId, não só o mesmo assunto.
- Duplicidade: trava no banco, não só no código.
- Variável vazia: aviso e contato desmarcado.
- Bounce: inscrição em erro e para.
- Fuso: motor em UTC, janela no horário de São Paulo.
- Texto puro, sem rastreio de abertura ou clique.
- Resposta automática (férias, fora do escritório) conta como resposta e para a sequência.
- Feriados nacionais pulados; tabela de feriados reaproveitável.
- Pré-requisitos fora do código: Google Cloud com OAuth Interno no Workspace e token no Vault (ADM-15); SPF, DKIM e DMARC conferidos (ADM-19).

## 11. Fora do escopo

Gatilhos por evento; outros canais (WhatsApp, Instagram, tarefa de ligação); responder de dentro do sistema; construtor livre de filtros; editor de sequência no celular; métricas de abertura e clique e painel semanal; ~~mais de uma conta de envio~~ (reaberto na ADM-44, ver abaixo); papel comercial; teste A/B; IA escrevendo toques; metas de resposta e reunião (são da campanha).

### A conta de envio, revista na ADM-44 (22/10/2026)

Este discovery foi escrito quando só o Felipe usava o sistema, e deixou "mais de uma conta de envio" fora de escopo. Com João e Tayclon no time, o Felipe decidiu, sem novo discovery, que **cada comercial envia do próprio Gmail**. O que vale a partir daqui:

- `contas_envio` tem dono (`user_id`), e cada membro tem no máximo uma conta.
- A conta do Google precisa ter o **mesmo e-mail do login** no Sistema Órbita, sem diferenciar maiúsculas. Diferente, a conexão é recusada com frase clara.
- No editor, a pessoa vê só as próprias contas; o Super Admin vê todas. A regra mora no banco (`pode_usar_conta_envio()` e um gatilho em `sequencias`), não na tela.
- O limite diário de 40 e o máximo de 3 envios por execução valem **por conta**.
- Conectar é feito pela Edge Function `conectar-gmail`, que tem as credenciais do Google e a chave de serviço para gravar no Vault. Reconectar troca o segredo e **mantém o id da conta**, para não quebrar sequências.
- Pausar envios passou a ser por conta: o botão do painel pausa a conta de quem clicou.
- O motor roda **uma volta por conta**: lê as respostas e as devoluções daquela caixa e envia só os itens das sequências dela. Uma conta desconectada não para as outras.


## 12. Decisões para a Bíblia do produto

1. **Regras invioláveis do bot** (vira princípio): nunca enviar duplicado; nunca para quem respondeu ou se descadastrou; nunca fora da janela, fim de semana ou feriado; nunca sem autorização (sequência ativa e contato marcado).
2. **Sequência é um funil de etapas** com gatilho, ação e conteúdo; a estrutura nasce pronta para outros gatilhos e canais.
3. **Toque sai como está no dia do envio**; variação se faz clonando a sequência.
4. **Lista é entidade separada e viva**, reaproveitável entre sequências e canais.
5. **Avisos em vez de travas** para reentrada, sequência simultânea e saída da lista; quem tem aviso vem desmarcado.
6. **Ativar a sequência libera os envios**; quem tem aviso espera confirmação e, sem ela, volta na fila do próximo dia útil.
7. **Tipo de envio por etapa**: novo e-mail ou resposta ao anterior ("Re:").
8. **Descadastro reversível sem prazo**; inscrições encerradas não voltam sozinhas.
9. **Tabela de feriados** é do sistema, não só do bot.
10. **Sem limite de etapas** na sequência.
11. **Resposta automática conta como resposta.**
12. Glossário: Etapa (fase do funil: gatilho + ação + conteúdo), Lista, Lista de teste, Fila do dia, Aviso.

## 13. Pendências

- Google Cloud, OAuth Interno e token no Vault (ADM-15): depende do login do Felipe.
- SPF, DKIM e DMARC (ADM-19): depende do painel do Workspace.
- Modelagem final do banco no HML e atualização da seção 6 do `BOT-SEQUENCIAS.md` com os nomes finais.
- Na fila, "Ver fila completa": confirmar na construção se a fila longa pagina ou rola.
