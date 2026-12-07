# Handoff · Bot de Sequências

Atualizado em 14/10/2026. Este arquivo **substitui** as partes de Hoje e Sequências do `HANDOFF.md` e acrescenta as telas novas **Listas** e **Descadastro (pública)**. O resto do `HANDOFF.md` continua valendo: regras gerais, componentes, rótulos, Empresas, Contatos, Formulários, Descadastros e Configurações.

Canvas: https://claude.ai/artifact/MPZgsy9A52Kw1abDWYjpaT (páginas Hoje, Listas, Sequências, Descadastro pública e Estados e componentes).

## 1 · O que mudou

| Antes | Agora |
|---|---|
| Hoje mostrava uma fila que saía sozinha | Hoje é a **fila do dia**: ativar a sequência autoriza os envios, e quem tem **aviso** espera a confirmação do Felipe |
| Inscrição feita contato por contato, na tela Contatos | A sequência é **ativada para uma lista**. A lista é viva: quem passa a bater nos filtros entra na etapa 1 |
| Editor de passos em lista simples | Editor em **funil de etapas** (como o Pipedrive), cartões recolhíveis, sem limite de etapas |
| Não havia listas | Tela **Listas**: consulta e editor com 4 filtros fixos, inclusões e exclusões à mão e prévia ao vivo |
| Descadastro só interno | Página **pública de descadastro**, aberta pelo link do rodapé de cada e-mail |

## 2 · Conceito e termos

- **Sequência**: um funil de etapas. Status: rascunho, ativa ou pausada.
- **Etapa**: gatilho + ação + conteúdo.
  - Gatilho: "X dias após a etapa anterior" (etapa 1: "X dias após entrar na lista"). Único tipo agora, mas o card já mostra o gatilho como um campo, preparado para outros tipos.
  - Ação: "Enviar e-mail". Única agora, também exibida como campo.
  - Conteúdo: o **toque** (assunto e corpo, texto puro).
- **Lista**: quem recebe. 4 filtros fixos mais inclusões e exclusões à mão. Pode ser **lista de teste**.
- **Fila do dia**: os envios previstos para hoje. Saem sozinhos, menos os que têm **aviso**, que esperam a confirmação do Felipe.
- Na interface use só estes termos: sequência, etapa, toque, lista, fila do dia, aviso, enviar. Nunca nomes técnicos (job, cron, worker, payload, thread).

## 3 · Arquivos

`telas/png/` (imagem), `telas/html/` (HTML estático com medidas e textos exatos) e `telas/fonte/` (fonte do canvas, com os dados de exemplo no script do fim do arquivo).

| Tela | Arquivos | Variações e estados |
|---|---|---|
| Hoje · computador | `Main` | Tema escuro. Interativo no canvas: marcar e desmarcar, liberar, desfazer, ver e-mail |
| Hoje · estados | `HojeLiberada`, `HojeFeriado`, `HojeVazia`, `HojeErroGmail`, `HojeCarregando` | Fila já liberada, feriado, fila vazia, erro no Gmail, carregando. Fora da janela: prop `estado="fora_janela"` em `Main` |
| Hoje · celular 390 | `HojeMobile` | Liberar, acompanhar, pausar, marcar como tratado |
| Hoje · tema claro | `HojeClaro` | |
| Listas · consulta | `Listas`, `ListasClaro` | Props `estado`: normal, vazia, carregando, erro |
| Listas · editor | `ListaEditor`, `ListaEditorClaro` | Prévia muda ao mexer nos filtros |
| Sequências · consulta | `Sequencias`, `SequenciasClaro` | Props `estado`: normal, vazia, carregando, erro |
| Sequências · editor | `SequenciaEditor`, `SequenciaEditorClaro` | Etapa 2 aberta; prévia com contato real |
| Sequências · ativar | `SequenciaAtivar` | Modal de confirmação |
| Sequências · inscrições | `SequenciaInscricoes`, `SequenciaInscricoesClaro` | Seleção e "Pausar selecionados" |
| Descadastro público | `DescadastroPublico`, `DescadastroErro`, `DescadastroCelular`, `DescadastroClaro` | Confirmado, voltou a receber (clique no canvas), link inválido |
| Estados | `EstadosBot` | Carregando, vazio, erro e sucesso de cada tela e do Exportar Excel |
| Barra lateral | `Sidebar` | Novo item **Listas** entre Contatos e Sequências |

Os dados das imagens são fictícios. Os valores de listas (segmentos, qualidades, status) são os reais do banco.

## 4 · Regras de comportamento

### 4.1 Hoje

1. **Fila do dia**: montada às 8h nos dias úteis, com as inscrições ativas cuja próxima etapa vence hoje. Uma linha por contato.
2. **Avisos** (Tag âmbar). Quem tem aviso entra **desmarcado**. O Felipe pode marcar e enviar mesmo assim.
   - "Já passou por esta sequência": o contato já teve inscrição encerrada nesta sequência.
   - "Está em outra sequência ativa: <nome>": o contato tem inscrição ativa em outra sequência.
   - "Saiu da lista": não bate mais nos filtros ou foi tirado à mão. A inscrição não é cancelada sozinha.
   - "Variável vazia: nome" (ou cargo): o toque usa uma variável que o contato não tem.
3. **Erro** (StatusBadge vermelho): "E-mail voltou. Corrija o endereço ou tire da sequência." A caixa fica desabilitada e a inscrição vai para o status erro.
4. **Não existe liberação diária** (mudou em 14/10/2026). Ativar a sequência já autoriza os envios. Na fila, a caixa é **Enviar**: quem não tem aviso entra marcado e sai sozinho, um por vez, espaçado, dentro da janela de 8h30 a 17h30 e respeitando o limite diário da conta (40).
5. O topo da tela é uma **faixa de resumo**: "N para enviar hoje · X enviados · Y aguardando sua confirmação", com "Pausar todas as sequências" à direita. Marcar é liberar; desmarcar segura o envio, enquanto o e-mail não saiu. Depois que saiu, a caixa fica desabilitada.
6. Contato com aviso que não for marcado até o fim da janela: a etapa não anda e ele volta na fila do próximo dia útil.
7. **Linha do motor**: "Última execução há 6 min · próxima às 10h45 · janela 8h30 a 17h30". O motor roda a cada 15 minutos.
8. **Feriado**: Banner âmbar "Hoje é feriado (Finados). Nenhum envio sai." Nada sai, mesmo marcado.
9. **Fora da janela**: Banner azul. A fila sai no próximo dia útil a partir das 8h30.
10. **Gmail com erro**: Banner vermelho "Não conseguimos acessar o Gmail. Reconecte a conta em Configurações." Nada sai até reconectar.
11. **Precisa de ação**: quem respondeu (a sequência dessa pessoa para sozinha). Ações: "Abrir no Gmail" (abre a conversa) e "Marcar como tratado".
12. **Ver e-mail**: prévia com as variáveis preenchidas e o rodapé fixo.
13. **Celular**: só Hoje (marcar, desmarcar, acompanhar, pausar) e consultas. O editor de sequência é só no computador.

### 4.2 Listas

1. Filtros fixos, **só estes quatro**: Segmento, Lote, Qualidade do e-mail e Score molPay mínimo. Dentro de um filtro vale "ou"; entre filtros vale "e". Filtro sem nada marcado não restringe.
2. **Adicionados à mão**: entram mesmo sem bater nos filtros. **Tirados à mão**: batem nos filtros, mas ficam fora.
3. A **prévia ao vivo** mostra "N contatos nesta lista" e a tabela com a origem de cada um (filtro ou manual).
4. A lista é **viva**: recalculada a cada execução do motor. Quem passa a bater entra na etapa 1 de cada sequência ativa ligada à lista.
5. **Lista de teste**: aceita só contatos adicionados à mão. Cada dia de espera vira 15 minutos, para testar a sequência inteira em cerca de 1 hora. Os envios de teste seguem a mesma regra: sem aviso saem sozinhos, com aviso esperam confirmação.
6. Salvar mostra o indicador "Salvo agora".

### 4.3 Sequências

1. **Consulta**: nome, lista ativa, status, etapas, inscritos ativos, responderam, concluíram. Ações: Abrir, Clonar e Pausar (ou Retomar).
   - **Navegação** (mudou em 14/10/2026): clicar na linha ou em "Abrir" leva para `/sequencias/<id>`, que é a tela de **Inscrições** (Funil | Lista). O editor saiu da rota principal e vive em `/sequencias/<id>/editar`.
   - Na tela de Inscrições, o cabeçalho traz o nome (texto, não editável ali) e, abaixo, status, lista, conta de envio e quantidade de etapas. À direita, nesta ordem: **Clonar · Pausar** (ou Retomar, ou Ativar em rascunho) **· Editar**, que é o botão principal.
   - No editor, um link **← Inscrições** volta para a tela principal. Com alterações não salvas, ele confirma antes de sair. Clonar não fica mais no editor.
   - **Rascunho que nunca teve inscrição** abre direto no editor: não há o que acompanhar. Nesse caso o link de voltar não aparece. Sequência nova segue no editor depois de criada.
   - `/sequencias/<id>/inscricoes` continua respondendo e redireciona para `/sequencias/<id>`, para os links antigos não quebrarem.
2. **Editor**:
   - O cabeçalho tem lista, conta de envio, janela e dias.
   - Cards de etapa recolhíveis. Recolhido mostra "Etapa 2 · Dia 3 · Enviar e-mail · o boleto que não volta".
   - "Dia" é a soma das esperas. A espera conta dias úteis sem feriados.
   - Variáveis como botões que inserem no texto: `{Nome}` (primeiro nome), `{Empresa}` e `{Cargo}`.
   - **Rodapé fixo, não editável**, em todo e-mail: assinatura e "Para não receber mais estes e-mails, clique aqui" (link de descadastro).
   - **Tipo de envio**, escolhido por etapa: **Novo e-mail** (assunto próprio, conversa nova) ou **Resposta ao anterior** (mesma conversa do Gmail, assunto "Re: <assunto do e-mail anterior>", sem edição do assunto). A etapa 1 é sempre novo e-mail. Substitui o Switch "Na mesma conversa" das telas.
   - Aviso fixo: "Editar um toque vale para todos que ainda não chegaram nesta etapa. Para uma variação, clone a sequência."
   - A prévia ao lado usa um contato real escolhido no seletor e aponta variável vazia.
3. **Ativar** só com: lista vinculada, todas as etapas com assunto e corpo, e conta de envio conectada. O modal de confirmação mostra a quantidade de contatos: "Ativar 'molPay · Distribuidoras' para a lista 'Segmento B · Piloto'? 20 contatos entram na etapa 1. Os e-mails começam a sair na janela de envio, sem precisar liberar. Contatos com aviso esperam sua confirmação na tela Hoje."
4. **Clonar** copia as etapas, sem lista, com status rascunho e nome "<nome> · cópia".
5. **Pausar a sequência** tira todas as inscrições dela da fila até retomar.
6. **Inscrições**: nome, empresa, ToqueMeter, status, próximo envio, último envio e motivo de encerramento. Ações por linha: Pausar, Retomar e Tirar da sequência. Ação em lote: Pausar selecionados. Ao retomar, o tempo de espera da etapa recomeça.
7. **Funil da sequência** (só leitura, sem arrastar cartões). Na página de inscrições, um Segmented **Funil | Lista** troca a visão. A escolha fica guardada no navegador. A busca e os filtros valem para as duas, e o Exportar Excel continua levando o que está filtrado.
   - **Colunas, da esquerda para a direita**: uma por etapa, "Toque N · <assunto da etapa>" (em resposta, "Re: <assunto anterior>"), com a quantidade no cabeçalho; depois as fixas **Respondeu** e **Erro**.
   - Entra na coluna N quem tem `passo_atual = N` e status ativa ou pausada: já recebeu o toque N e aguarda o próximo.
   - A coluna do **último toque** também mostra quem tem status concluída, com a Tag "Concluiu". Sem isso ela ficaria sempre vazia.
   - **Respondeu**: status respondeu, mais recentes primeiro. **Erro**: status erro, com a mensagem do motivo.
   - **Não aparecem no funil**: quem ainda não recebeu o primeiro toque (`passo_atual = 0`), quem descadastrou e quem foi cancelado. Todos continuam na Lista.
   - **Cartão**: avatar, nome e empresa; nas colunas de toque, "Recebeu em DD/MM às HHhMM" e "Próximo toque: DD/MM" (ou "Último toque" na última coluna); Tag "Pausado" quando pausada. Em Respondeu, o trecho da resposta, "na etapa N · <quando>" e a Tag "Resposta automática" quando for o caso. Em Erro, a mensagem de encerramento.
   - **Menu do cartão (⋯)**: Abrir conversa no Gmail (nova aba), Pausar ou Retomar, Tirar da sequência (com confirmação).
   - **Layout**: colunas de largura fixa com rolagem horizontal; cada coluna rola na vertical. No celular, as colunas encaixam (snap). Estado vazio por coluna ("Ninguém neste toque") e geral ("Ninguém recebeu e-mail desta sequência ainda").
   - Acima de 200 cartões numa coluna, mostra os 200 primeiros e um "Ver todos na Lista".

### 4.4 Descadastro (pública)

0. **O e-mail não leva mais link de descadastro** (mudou em 14/10/2026). O rodapé termina em "Se não fizer sentido para você, é só me responder e eu não envio mais." Qualquer resposta para a sequência, e quem pede para sair o Felipe descadastra pelo botão **Descadastrar**, em "Precisa de ação" na tela Hoje e no cartão da coluna Respondeu do funil. O botão chama `descadastrar_contato` e vale para **todas** as sequências.
1. Rota pública, sem login e sem menu: `/descadastro/<token>`. O token é `inscricoes.token_descadastro`. Continua de pé para os e-mails já enviados, que ainda levam o link.
2. Abrir o link já descadastra, em um clique. Grava em `descadastros`, preenche `contatos.descadastrado_em` e encerra as inscrições ativas com o status descadastrou.
3. "Foi engano? Voltar a receber" desfaz o descadastro. As inscrições encerradas **não** voltam sozinhas.
4. Token inválido ou expirado: "Link inválido ou expirado."
5. **Sem cabeçalho `List-Unsubscribe`** (retirado em 14/10/2026). Ele marcava a mensagem como envio de lista e levou o e-mail de teste para a aba Promoções do Gmail. Como cada toque é 1:1, da caixa do Felipe, com no máximo 40 por dia, o botão "Cancelar inscrição" do Gmail não compensa o custo de entrega. O descadastro continua no rodapé do texto, em um clique. A rota `POST /api/descadastro/<token>` segue de pé, para o dia em que o volume justificar voltar com o cabeçalho.

### 4.5 Consultas (Listas, Sequências, Inscrições e Contatos da lista)

Sempre com busca, filtros, ordenação por coluna, paginação e **Exportar Excel**, que exporta o que está filtrado. Filtros:

- Listas: teste ou não; em uso ou sem uso.
- Sequências: status e lista.
- Inscrições: status e etapa.
- Contatos da lista: segmento, qualidade e origem (filtro ou manual).

## 5 · Estados obrigatórios

Toda tela tem carregando (esqueleto no formato real), vazio (fato + ação), erro (o problema + o que fazer) e sucesso. Veja `EstadosBot.png` e as variações de Hoje.

## 6 · Dados

Nomes finais, já aplicados no banco de HML (etapas 05a e 05b).

| Necessidade | No banco |
|---|---|
| Listas | `listas` (nome, `teste`, `segmentos`, `lotes`, `qualidades`, `score_minimo`) |
| Inclusões e exclusões à mão | `lista_contatos_manuais` (lista, contato, `tipo` incluido ou excluido, motivo) |
| Quem está na lista agora | `lista_membros(p_lista)` → (contato_id, origem filtro ou manual) |
| Sequência ligada a uma lista | `sequencias.lista_id` e `sequencias.status` (rascunho, ativa, pausada) |
| Etapa do funil | `sequencia_passos.gatilho` (tempo), `.acao` (enviar_email) e `.tipo_envio` (novo ou resposta) |
| Ativar e clonar | `previa_ativacao(p_sequencia)`, `ativar_sequencia(p_sequencia)`, `clonar_sequencia(p_sequencia)` |
| Inscrições | `inscricoes` (status, `passo_atual`, `proximo_envio_em`, `motivo_encerramento`) e `retomar_inscricoes(p_ids)` |
| Fila do dia | `fila_itens` (dia, inscrição, etapa, `avisos`, `marcado`, `liberado`, status) |
| Montar a fila | `montar_fila_do_dia()`. Um gatilho faz `liberado` acompanhar `marcado` enquanto o item está pendente |
| Liberação diária (desativada) | `fila_liberacoes`, `liberar_fila()` e `desfazer_liberacao()` continuam no banco, mas o app não usa mais desde 14/10/2026 |
| Avisos | calculados em `montar_fila_do_dia`, gravados em `fila_itens.avisos` |
| Feriados | `feriados` (data, nome, tipo, abrangência) e `e_dia_util(data)`, `somar_dias_uteis(data, dias)`, `hoje_sp()` |
| Lista de teste | `listas.teste`: cada dia de espera vira 15 minutos |
| Envios | `envios` (+ `message_id_rfc`, para o motor responder na mesma conversa) |
| Execuções do motor | `motor_execucoes` (iniciada_em, terminada_em, enviados, respostas, erros, observacao) |
| Pausa geral | `contas_envio.envios_pausados_em` e `pausar_todos_envios(p_pausar)` |
| Descadastro público | `descadastrar(p_token)` e `recadastrar(p_token)`, liberados para anon |

**Views da tela Hoje** (respeitam o RLS):

- `vw_fila_hoje`: a fila do dia com contato, empresa, sequência, etapa, total de etapas, tipo de envio, assunto e corpo da etapa, assunto anterior e token de descadastro.
- `vw_precisa_acao`: respostas ainda não tratadas, com nome, empresa, trecho, etapa, sequência, `gmail_thread_id` e `automatica`.

**Motor**: Edge Function `motor-envios`, em
`https://uqtyqpkzcocsaaoamlhy.supabase.co/functions/v1/motor-envios`.
Sem JWT: autentica pelo cabeçalho `x-motor-token`, conferido por
`motor_token_valido`. Usa `motor_iniciar`, `itens_para_envio`,
`reservar_envio`, `registrar_envio`, `registrar_erro_envio`,
`conversas_para_verificar`, `registrar_resposta`, `registrar_bounce`,
`token_gmail` e `motor_finalizar`. Quem decide se um e-mail pode sair é
`reservar_envio`, não o código do motor.

## 7 · Fora do escopo (não construir)

Gatilhos por evento; outros canais (WhatsApp, Instagram, tarefa); responder dentro do sistema; construtor livre de filtros; editor no celular; métricas de abertura e clique; ~~mais de uma conta de envio~~ (feito na ADM-44, 22/10/2026: cada comercial envia do próprio Gmail; ver `docs/discovery/bot-sequencias.md`); teste A/B; IA escrevendo toques.

## 8 · Decisões confirmadas (14/10/2026)

1. Assunto: escolha por etapa entre Novo e-mail e Resposta ao anterior (Re:). Ver 4.3.
2. Ativar a sequência libera os envios. Contato com aviso que não for marcado até o fim da janela volta na fila do próximo dia útil.
3. "Voltar a receber" no descadastro vale sem prazo.
