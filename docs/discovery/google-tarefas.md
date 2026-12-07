# Discovery · Google Tarefas (sincronização de tarefas)
Data: 30/11/2026 · Status: aprovado · Jira: ADM-38 (épico) e ADM-76 (história) · Apetite: 1 etapa

## 1. Problema e resultado esperado
O Felipe planeja o dia pela Agenda Google e as tarefas do Órbita não aparecem lá. Em 30/11/2026, 30 das 31 tarefas abertas dele estavam vencidas.

Resultado: fechar um mês com no máximo 10% de tarefas atrasadas. Conta: das tarefas que venceram no mês, quantas foram concluídas depois do dia do vencimento (São Paulo) ou seguem abertas. Tarefa sem data fica fora da conta.

## 2. Usuários e ganho
Só o Felipe, várias vezes por dia. Ganho: abrir a agenda e enxergar o dia inteiro, sem conferir duas telas.

## 3. Solução escolhida (e alternativas descartadas, com motivo)
Órbita → Google Tarefas, numa lista "Órbita" da conta Google do usuário. Do Google volta só o concluído.

Descartadas:
- Dois sentidos completos: amarrar negócio a evento para o caminho inteiro de volta custa muito e não muda a meta.
- Link de agenda (iCal): o Google atualiza com horas de atraso e não devolve o concluído.
- Só Google → Órbita (reuniões): não resolve a dor principal.
- Evento com horário na Agenda: o Felipe escolheu o Google Tarefas.

## 4. Hipóteses e como medir
Acreditamos que levar as tarefas do Órbita para o Google Tarefas, com o concluído voltando, faz o Felipe executar no prazo, porque elas aparecem onde ele planeja o dia. Saberemos quando um mês fechar com no máximo 10% de atraso (`vw_pontualidade_tarefas`, cartão "Atraso no mês" na tela Hoje).

## 5. Maior risco e versão mínima
Risco: o atraso vir de volume ou de tarefa em lote (13 reavaliações para o mesmo horário), não de falta de visibilidade.
Versão mínima: ida + concluído, só para o Felipe. Medir por 2 semanas.

## 6. Tela aprovada
Sem Claude Design, por decisão do Felipe: o canvas aprovado na conversa de 30/11/2026 é a referência.
- Configurações → cartão "Google Tarefas" (mesmo padrão do cartão do Gmail): conectar, conta, lista Órbita, última sincronização, quantas sincronizadas, erros, desconectar com confirmação, aviso de quantas tarefas vão subir antes de conectar.
- Tarefa (lista do negócio e tela Hoje): ícone discreto quando sincronizada; ícone de erro com dica.
- Histórico: "concluída · via Google Tarefas", no padrão do "via Claude".
- Tela Hoje: cartão "Atraso no mês: X% · meta 10%" e aviso "Reconectar" quando o acesso ao Google expira.

## 7. Dados e regras
Aplicado no HML em 30/11/2026 (pelo SQL Editor):
- `contas_envio`: `escopos`, `tarefas_ativo`, `tarefas_lista_id`, `tarefas_lido_em`, `tarefas_sincronizado_em`, `tarefas_erro`. Por enquanto usa o mesmo login e token do Gmail.
- `pedidos_conexao_gmail.incluir_tarefas`.
- `atividades.concluida_via` (`app`, `claude`, `google_tarefas`), preenchido por `atividade_preparar`.
- `atividade_google_tarefa` (vínculo) e `google_tarefas_fila` (fila), com RLS de leitura do próprio usuário.
- Gatilho `t_google_tarefas_enfileirar` em `atividades`: toda criação, edição relevante, conclusão, exclusão ou troca de responsável entra na fila. Tela, funil e MCP sincronizam pelo mesmo caminho.
- Funções: `google_tarefas_ativar`, `google_tarefas_desativar` (app), `google_tarefas_proximos`, `google_tarefas_registrar`, `concluir_tarefa_google`, `google_tarefas_marcar`, `google_tarefas_lista_perdida`.
- Visões: `vw_google_tarefas_status`, `vw_atividade_google`, `vw_pontualidade_tarefas`.
- Edge Functions: `conectar-gmail` (aceita `{ tarefas: true }` e pede o escopo `https://www.googleapis.com/auth/tasks`) e `google-tarefas-sync` (ida imediata: o gatilho `t_google_tarefas_disparar` acorda o motor assim que a tarefa entra na fila; volta pelo pg_cron a cada 2 min, porque o Google não avisa conclusões. Decisão do Felipe em 30/11/2026; antes era tudo a cada 5 min). O motor tem trava (`google_tarefas_execucao`) para nunca rodar duas vezes ao mesmo tempo.

Regras:
- Sobem as tarefas abertas do responsável com Tarefas ligado, inclusive vencidas e sem data.
- Título sem horário. Notas: tipo, horário, negócio, empresa, link e "Concluir aqui conclui no Órbita."
- Data: o dia em São Paulo, gravado como meia-noite UTC daquele dia.
- Concluiu no Órbita → concluída no Google. Excluiu ou trocou o responsável → apagada no Google.
- Do Google volta só o concluído. Título, data e desmarcar são ignorados.
- Sem loop: conclusão vinda do Google não volta para a fila.

Volume: ~31 tarefas abertas, algumas dezenas por semana.

## 8. Ferramentas do MCP
Entram agora:
- `status_google_tarefas` → `vw_google_tarefas_status`.
- `listar_tarefas_concluidas` (período e filtro "via") → `atividades` com RLS.
- `pontualidade_tarefas` (mês) → `vw_pontualidade_tarefas`.
- `criar_tarefa` e `concluir_tarefa` não mudam: o gatilho sincroniza.

Ficam de fora: conectar, desconectar e forçar sincronização (configuração e conta Google).

## 9. Decisões de UX
- Visibilidade do estado: última sincronização e erro no cartão, ícone na tarefa, "Enviando N tarefas…" enquanto há fila.
- Linguagem: "Google Tarefas", "lista Órbita", "via Google Tarefas".
- Controle: "Desconectar" pede confirmação e explica que a lista fica no Google, só para de atualizar.
- Prevenção: aviso de quantas tarefas vão subir antes de conectar; e-mail Google igual ao do login.
- Recuperação: acesso expirado mostra aviso na tela Hoje com "Reconectar".
- Consistência: componentes ob-*, padrão do cartão do Gmail.
- Página de consulta nova: não há, então exportar Excel, filtros e paginação não se aplicam.

## 10. Critérios de aceite
Os 24 critérios estão na ADM-76 (Conexão, Ida, Volta, Estados, Meta, MCP). Os principais:
- Conectar sobe todas as tarefas abertas em segundos, inclusive vencidas e sem data.
- Tarefa às 23h30 ou 00h15 de 24/11 aparece no dia 24.
- Concluir no Google conclui no Órbita em até 2 min, com "via Google Tarefas" no histórico.
- Editar ou desmarcar no Google não muda o Órbita.
- Conectar o Tarefas não quebra o envio do Gmail.
- `criar_tarefa` pelo MCP sobe para o Google sem código extra.
- `pontualidade_tarefas` dá o mesmo número do cartão da tela Hoje.

## 11. Armadilhas
Permissão nova no Google (reautorizar uma vez e ligar a Google Tasks API no Google Cloud), o Google não avisa conclusões (leitura a cada 2 min), dia trocado pelo fuso, refletir remarcar/excluir/trocar responsável, loop, lista "Órbita" apagada pela pessoa (o motor recria e reenvia).

## 12. Fora do escopo
Reuniões do Google voltando para o Órbita, edição pelo Google, desmarcar no Google para reabrir, eventos com horário, outros usuários, conta de agenda separada da conta de envio.

## 13. Decisões para a Bíblia do produto
- 30/11/2026 · Integrações com Google de um usuário reaproveitam a conta Google de `contas_envio` por enquanto. Quando houver mais de uma integração por pessoa, a conta de agenda/tarefas vira separada da conta de envio, porque o usuário pode enviar por um e-mail e sincronizar com outro.
- 30/11/2026 · Toda conclusão de tarefa guarda por onde aconteceu (`concluida_via`: app, claude, google_tarefas), e o histórico mostra a marca "via ...".
- 30/11/2026 · Sincronização com sistema externo segue o padrão fila + gatilho no banco + Edge Function agendada: a regra fica no banco, e tela, funil e MCP chegam pelo mesmo caminho.

## 14. Pendências
- Ligar a Google Tasks API e adicionar o escopo `tasks` na tela de consentimento do projeto Google Cloud.
- Agendamento `google-tarefas-sync` a cada 2 min: feito no HML em 30/11/2026; falta no PROD.
- Permissões de leitura para `authenticated` em `atividade_google_tarefa`, `google_tarefas_fila` e `tarefa_tipos`: aplicadas no HML em 30/11/2026; entram no SQL do PROD.
- Ponta a ponta validado no HML em 30/11/2026: tarefa criada às 12h08 chegou ao Google às 12h10; concluída no Google às 12h13, voltou como "via Google Tarefas". Com a ida imediata, tarefa de teste chegou ao Google em 2,4 s e a exclusão saiu do Google em segundos.
- SQL para o PROD em `docs/banco/manual/2026-11-30-google-tarefas.sql` e `2026-11-30-google-tarefas-disparo.sql` (trocar a URL do HML pela do PROD).
- Linha de base de novembro, pela `vw_pontualidade_tarefas`, depois de publicar em PROD.
- Promoção para PROD: migração, Edge Functions e agendamento.
