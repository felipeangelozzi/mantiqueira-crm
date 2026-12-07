# Handoff de design · Sistema Órbita (Fase 1)

Atualizado em 15/10/2026. Esta pasta é a referência visual e de comportamento para construir o app em Next.js + Tailwind + Supabase. Leia este arquivo primeiro.

## O que tem aqui

| Pasta | Conteúdo | Para que serve |
|---|---|---|
| `design-system/` | O Design System completo: manual (`README.md`), `tokens.json`, `tokens.css`, cada componente com guia e prévia, logos. Abra `design-system/index.html` no navegador para ver a vitrine de todos os componentes, com botão de tema claro e escuro. | Referência viva do visual |
| `tokens/tokens.css` | Variáveis CSS dos dois temas (escuro padrão, claro com `data-theme="claro"`), espaçamentos, raios, alturas e classes de texto `.t-*` | Importar no CSS global. Fonte de verdade de cor e medida. |
| `tokens/tokens.json` | Os mesmos tokens em JSON, com nota de uso em cada um | Consulta |
| `tokens/tailwind-tema.css` | Mapeamento dos tokens para o tema do Tailwind v4 (`@theme inline`) | Colar no CSS global |
| `componentes/` | Código de referência dos 15 componentes (`bundle.js`, `bundle.css`), tipos (`index.d.ts`) e guia de uso (`README.md`) | Reescrever em TSX com os mesmos nomes e props |
| `marca/MARCA.md` | Manual da marca aplicado: cores, tipografia, logotipo, tom de voz, regras de escrita | Consulta para qualquer texto ou peça |
| `marca/logos/` | Logos oficiais: negativo, positivo, símbolo, avatares, animados | Copiar para `public/marca/` |
| `favicon-orbita-1024.png` | Arte base do ícone do app, em 1024 px | Gera `src/app/favicon.ico` (16, 32 e 48), `src/app/icon.png` (512) e `src/app/apple-icon.png` (180). Os três são descobertos pelo Next: não declare `icons` no `metadata` do layout, ou eles são sobrescritos (ADM-42) |
| `telas/png/` | Imagem de cada tela, em 1440 px (celular em 390 px) | Comparar o resultado visual |
| `telas/html/` | Cada tela como HTML estático, com estilos inline | Ler medidas, espaçamentos e textos exatos |
| `telas/fonte/` | Fonte original das telas (formato do canvas de design, com os dados de exemplo no script do fim do arquivo) | Consulta, quando o HTML estático não bastar |
| `prompts/` | Prompts prontos para o Claude Code, um por etapa | Rodar em ordem |

Links (privados, só o Felipe abre):
- Design System: https://claude.ai/artifact/WT8ENrvBjhXHnifyK5Fq1K
- Canvas das telas: https://claude.ai/artifact/MPZgsy9A52Kw1abDWYjpaT

## Regras que valem para todo o app

1. **Tema escuro é o padrão.** Tema claro só troca valores de variáveis (`data-theme="claro"` no `<html>`). Nunca escreva cor em hexadecimal num componente: use as classes do tema (`bg-superficie`, `text-texto-suave`, `border-linha`...).
2. **Um azul só, usado pouco.** `acento` para link, foco, aba ativa, barra de destaque e progresso. Botão principal com o Gradiente Órbita (`bg-orbita`) e texto escuro (`text-texto-sobre-acento`), um por tela.
3. **Status em forma.** Use sempre `StatusBadge`, `EmailQualityBadge` e `ToqueMeter`. Verde só para respondeu, âmbar para pausa e alerta, vermelho para erro e descadastro.
4. **Cards sem sombra.** Superfície sobre fundo, borda `linha`, raio 14. Barra azul no topo (`shadow-[var(--barra-destaque)]`) só no card que pede ação, no máximo um por tela.
5. **Fonte Inter** (300, 400, 600, 700) via `next/font/google`, ligada a `--font-sans`. Números com `tabular-nums` e vírgula decimal.
6. **Textos em português do Brasil, frases curtas, sem travessões.** Botão diz o que acontece. Erro diz o que corrigir. Exemplos em `marca/MARCA.md`, seção "Textos de interface".
7. **Celular de verdade.** Alvos de toque com 44 px. Abaixo de 768 px a barra lateral vira barra inferior (Hoje, Negócios, Empresas, Contatos, Mais). A tela Hoje é a prioridade no celular.
8. **Navegação.** `src/lib/navegacao.ts` é a fonte única da barra lateral, da barra inferior, do "Mais" e da busca. Os itens vêm em grupos, nesta ordem: Hoje (sem título), Cadastros, Comercial, Prospecção; Configurações fica fora deles, no pé da barra. Nenhum grupo passa de 7 itens. A barra recolhe para 64 px, só com ícones e o nome em dica, pelo botão ao lado do logo ou por Ctrl+B, e a escolha fica no cookie `menu_recolhido`. Ctrl+K abre a busca de páginas de qualquer tela; no celular ela abre pela lupa do cabeçalho. Cada página pode ter sinônimos para a busca, e a busca ignora acento e maiúscula.
9. **Cadastro.** Empresa e contato são cadastrados pelo mesmo formulário em toda tela: topo da consulta, bloco da empresa e atalho "Não achou? Cadastrar" dentro das buscas. Repetido é aviso com link, nunca trava: quem decide é quem está cadastrando. Nada oferece excluir.
10. **Acessibilidade.** Botões e links reais, campo com rótulo, `aria-label` em botão só com ícone, foco visível.
11. **Nada flutua à mão.** Todo menu suspenso, seletor de filtro ou conteúdo flutuante usa `Flutuante.tsx` (`Menu`, `Popover`, `FolhaInferior`, `Explicacao`); **proibido `div absolute` dentro de bloco com `overflow-hidden`**, que é o que recortava os menus até a ADM-74. Abaixo de 768 px o painel vira folha de baixo. Dica por hover só repete o nome curto de um botão; explicação de conteúdo vai no botão "i" (`Explicacao`), porque no dedo não existe hover. Guia em `design-system/components/Flutuante/README.md`.
12. **Dados de exemplo das telas não são reais.** Nomes, números e e-mails nos PNGs são ilustrativos. Os valores de listas (status, estágios, segmentos) são os reais do banco.

## Estados obrigatórios em toda lista

Ver `telas/png/Estados.png`.
- **Carregando:** esqueleto com o formato real das linhas (barras em `linha`).
- **Vazio:** `EmptyState` com título do fato e, se houver, a ação ("Nenhum envio para hoje" + "Inscrever contatos").
- **Erro de envio:** linha com fundo `erro-fundo` e ação "Tentar de novo"; aviso temporário com "Editar e-mail".
- **Gmail desconectado:** `Banner` tom erro no topo das telas até reconectar. Desde a ADM-44 a faixa fala da conta de QUEM ESTÁ OLHANDO e só aparece para quem alcança a área Sequências: quem não abre a área não tem o que fazer a respeito.
- **Limite diário atingido:** `Banner` tom atenção no topo da tela Hoje; contador em âmbar.

## Rótulos dos valores do banco

Centralize em `src/lib/rotulos.ts`.

| Campo | Valor no banco → rótulo na tela |
|---|---|
| `inscricoes.status` | ativa → Ativa · pausada → Pausada · respondeu → Respondeu · concluida → Concluída · cancelada → Cancelada · descadastrou → Descadastrou · erro → Erro |
| `contatos.qualidade_email` | nominal_validado → Nominal validado · nominal → Nominal · generico → Genérico · sem_email → Sem e-mail · nao_avaliado → Não avaliado |
| `contatos.papel` | fornecedor → Fornecedor · revenda → Revenda |
| `contatos.origem_consentimento` | formulario → Formulário do site · cliente_molpay → Cliente molPay · evento → Evento · resposta_1a1 → Resposta 1:1 · prospeccao_b2b → Prospecção B2B |
| `empresas.segmento` | industria → Indústria · distribuidora → Distribuidora · marca_com_revenda → Marca com revenda · revenda_cliente → Revenda de cliente · outro → Outro |
| `empresas.estagio` | lead → Lead (neutro) · qualificado → Qualificado (acento) · oportunidade → Oportunidade (acento) · cliente → Cliente (sucesso) · perdido → Perdido (erro) |
| `atividades.tipo` | resposta · formulario · nota · ligacao · whatsapp · reuniao · email · tarefa → Resposta, Formulário, Nota, Ligação, WhatsApp, Reunião, E-mail, Tarefa. Tarefa nova de negócio usa só ligacao, reuniao, email e whatsapp; `tarefa` é histórico e não é oferecido (ADM-33) |
| `funil_etapas.natureza` | novo → Novo (neutro) · andamento → Em andamento (acento) · finalizado → Finalizado (neutro) · cancelado → Cancelado (neutro) · congelado → Congelado (atenção) · ganho → Ganho (sucesso) · perdido → Perdido (erro) |
| Tipo de tarefa (`TIPO_DE_TAREFA`) | ligacao → Ligação (telefone) · reuniao → Reunião (calendário) · email → E-mail (envelope) · whatsapp → WhatsApp (balão). Lista fechada: tarefa nova nunca usa `tarefa`, que é histórico e cai no ícone de relógio (ADM-33) |
| Situação da tarefa (`SITUACAO_TAREFA`) | vencida → Vencida (erro) · hoje → Hoje (atenção) · futura → Futura (neutro). Sai das colunas `vencida` e `hoje` de `vw_tarefas_abertas`, que o banco calcula em São Paulo |
| `etapa_campos.tipo` (`TIPO_DE_CAMPO`) | texto_curto → Texto curto · texto_longo → Texto longo · email → E-mail · telefone → Telefone · cpf_cnpj → CPF/CNPJ · numero → Número · moeda → Moeda · data → Data · data_hora → Data e hora · lista → Lista de opções · multipla → Seleção múltipla · sim_nao → Sim/Não · anexo → Anexo. O construtor mostra os 13 em 4 grupos (`GRUPOS_DE_CAMPO`): Texto, Números e datas, Escolhas, Arquivo |
| `produto_cobrancas.forma` e `negocio_cobrancas.forma` (`FORMA_COBRANCA`) | fixo → Valor fixo · percentual → Percentual · por_unidade → Por unidade (ADM-39) |
| `produto_cobrancas.frequencia` e `negocio_cobrancas.frequencia` (`FREQUENCIA_COBRANCA`) | unica → Única · mensal → Mensal · anual → Anual. Percentual só aceita mensal, e o seletor fica travado (ADM-39) |
| Valores do negócio (`ROTULO_VALOR`) | `valor_setup` → Único · `valor_mensal` → Mensal · `valor_anual` → Anual · `rap` → Receita anual potencial, **RAP** em espaço curto, com a dica "Receita anual potencial: o que a Órbita recebe do cliente e do adquirente em 12 meses". A RAP é feminina: "a RAP", "RAP prevista". Nas linhas molPay ela sai quebrada em `rap_cliente` → RAP cliente e `rap_adquirente` → RAP adquirente (30/10/2026). O indicador se chamou FAP até 30/10/2026, quando foi renomeado na tela E no banco |
| `linhas_negocio.calculo` (`CALCULO_LINHA`) | padrao → Padrão · molpay → Política molPay (30/10/2026) |
| `produtos.papel` (`PAPEL_PRODUTO`) | base → Base · adicional → Adicional · pacote → Pacote. Só aparece quando a linha do produto é molPay (30/10/2026) |
| `faixa` das cobranças (`FAIXA_COBRANCA`) | todas → Fora do piloto · escala → Só na Escala. Só aparece na linha molPay; a da Escala é sempre mensal e não entra no total mensal da proposta (30/10/2026) |
| Faixa do mês na simulação (`FAIXA_SIMULACAO`) | piloto → Piloto · ativo → Ativo · escala → Escala. Não é coluna: é o estado do contrato naquele mês, como `simular_rap` devolve (30/10/2026) |
| `negocio_premissas.origem` (`ORIGEM_PREMISSA`) | informado → Informado pelo cliente · dossie → Dossiê da empresa · estimado → Estimado pelo comercial (30/10/2026) |
| `propostas.status` (`STATUS_PROPOSTA`) | rascunho → Rascunho (neutro) · aguardando_aprovacao → Aguardando aprovação (atenção) · aprovada → Aprovada (acento) · enviada → Enviada (acento) · aceita → Aceita (sucesso) · recusada → Recusada (erro) · cancelada → Cancelada (neutro) |
| `propostas.formato` (`FORMATO_PROPOSTA`) | completa → Completa · simples → Simples |
| `membros.papel` | admin → Admin · comercial → Comercial |

Observações sobre os dados atuais (230 empresas, 188 contatos):
- `empresas.lote` é texto livre ("Lote 2 - 138-170km de SJBV", "Lote 4 - Móveis"...). O filtro Lote 1 a 4 agrupa pelo prefixo "Lote N".
- `empresas.faixa_faturamento` tem hoje dois valores: "R$ 4,8 mi a R$ 78 mi" e "R$ 78 mi a R$ 340 mi". O filtro lista os valores distintos do banco.
- `contatos` tem `nome` e `sobrenome` separados. Exiba juntos.
- Nome de funil, etapa, produto, linha de negócio e motivo de perda vem do banco em tempo de execução: o admin cria e renomeia em Configurações, então não há rótulo fixo em `rotulos.ts` para eles (exceção registrada na Bíblia, seção 3).
- A cobrança aparece em linguagem simples, montada por `resumoDaCobranca` em `src/lib/produto.ts`: "R$ 5.000,00 · única", "1,5% do volume · mensal", "R$ 50,00 por loja · mensal", com a descrição no fim quando existe. A unidade sai como o admin digitou, porque baixar a caixa estragaria "CNPJ" e "NF-e".

## Mapa tela → dados

| Tela | Arquivo de referência | Fonte dos dados | Ações |
|---|---|---|---|
| Hoje | `Main` (desktop), `HojeMobile`, `HojeClaro` | Fila: `vw_fila_envios` (inscrições ativas) com `proximo_envio_em` hoje, mais `envios` de hoje (enviado e erro). Precisa de ação: `atividades` com `tipo = 'resposta'` e `concluida = false`. Contadores: `envios` de hoje ÷ `contas_envio.limite_diario`; respostas e taxa dos últimos 7 dias. | Abrir conversa no Gmail (`https://mail.google.com/mail/u/0/#inbox/<gmail_thread_id>`), registrar atividade, marcar como tratada (`atividades.concluida = true`), pausar envios (`sequencias.ativa = false`) |
| Empresas · lista | `Empresas` | `empresas` + contagem de `contatos` + última `atividades.ocorrido_em` | Filtros: lote, segmento, estágio, UF, faixa de faturamento, score molPay (0 a 100). Busca por nome ou CNPJ. "+ Empresa" e Exportar Excel no topo. |
| Empresas · detalhe | `EmpresaDetalhe` | `empresas`, `contatos` por `empresa_id`, `atividades` por `empresa_id` (mais recentes primeiro) | Mudar estágio, registrar atividade (nota, ligação, WhatsApp, reunião, tarefa), Editar empresa, "+ Contato" no bloco de contatos já com a empresa preenchida |
| Contatos | `Contatos` | `contatos` + `empresas` + inscrição mais recente | Inscrever em sequência: insere em `inscricoes`. Bloquear se o e-mail está em `descadastros`, se `descadastrado_em` não é nulo ou se `qualidade_email = 'sem_email'`. Avisar antes se for genérico ou não avaliado. "+ Contato" e Exportar Excel no topo; o nome da linha abre o detalhe do contato, e a empresa continua link próprio. |
| Contatos · detalhe | Sem artboard: segue o detalhe de Empresa | `contatos` pelo id, `empresas` pelo `empresa_id`, `vw_negocios_lista` por `contato_id`, `inscricoes` + `sequencias(nome)` por `contato_id`, `atividades` por `contato_id` com os nomes de `membros` | Editar (mesmo formulário do cadastro), "+ Negócio" já com contato e empresa, "+ Tarefa" só quando há negócio. Cabeçalho com papel, qualidade do e-mail e o selo "Descadastrado em dd/mm/aaaa". Blocos: Dados, Negócios, Sequências (sequência, situação, etapa atual, próximo envio) e Linha do tempo, no mesmo componente da empresa. |
| Sequências · lista | `Sequencias` | `sequencias` + contagens de `inscricoes` por status | Nova sequência |
| Sequências · editor | `SequenciaEditor` | `sequencia_passos` (ordem, espera_dias, assunto, corpo, mesma_conversa) e `sequencias` (conta, janela, só dias úteis, fuso) | Editar passo, adicionar passo, salvar, pausar. Prévia substitui `{primeiro_nome}`, `{empresa}`, `{cidade}`, `{remetente}` com um contato real. |
| Sequências · inscrições | `SequenciaInscricoes` | `inscricoes` + `contatos` + `empresas` | Filtro por status, seleção em massa: pausar, retomar, cancelar |
| Formulários | `Formularios` | `formularios_site` (payload, campanha, UTMs, página). Status: sem `contato_id` = Novo; com `contato_id` = Contato criado ou Já existia. | Criar contato e empresa a partir do envio |
| Descadastros | `Descadastros` | `descadastros` (email, motivo, criado_em) cruzado com `contatos` pelo e-mail | Buscar, adicionar manualmente, exportar CSV |
| Configurações | `Configuracoes` | `contas_envio` (email, nome_remetente, limite_diario, ativa, user_id; `vault_secret_id` nulo = Gmail desconectado) e `membros` (email, perfil_id, super_admin) | Conectar, reconectar, pausar e desativar o PRÓPRIO Gmail (ADM-44); convidar membro. O limite diário é só de leitura na tela. `membros.papel` é coluna histórica desde 21/10/2026 |
| Contas de envio (Super Admin) | `/configuracoes/contas-envio` | `contas_envio` + `membros` (dono) + `envios` do dia + `sequencias` ativas | Consulta: dono, conta, estado, envios de hoje e sequências. Filtros, ordenação, paginação e Excel. Só leitura: conectar é do dono (ADM-44) |

### Funil de negócios (ADM-33)

Sem artboard: estas telas seguem o Design System e os padrões das consultas já construídas.

| Tela | Fonte dos dados | Ações |
|---|---|---|
| Negócios · kanban e lista | `vw_negocios_lista` (`rap` como valor principal, mais `valor_setup`, `valor_mensal` e `valor_anual`, próxima tarefa, `sem_tarefa`, `tarefas_vencidas`, dias na etapa) e `funil_etapas` ativas do funil. O total da coluna do kanban é a Receita Anual Potencial (RAP), com único e mensal pequenos ao lado; a lista tem as colunas RAP e Anual, ordenáveis. Filtro por campo de etapa busca os ids em `negocio_valores` antes, porque o PostgREST não junta a tabela com a view | Arrastar (otimista, volta com erro), "Mover para…" no celular, "+ Negócio", Exportar Excel |
| Negócios · detalhe | `vw_negocios_lista`, `negocio_produtos` com `negocio_cobrancas`, `negocio_historico`, `funil_etapas`, mais os blocos Tarefas, Produtos e cobranças e Campos abaixo | Editar, mover de etapa, criar e concluir tarefa, ajustar cobranças, preencher campos, enviar e baixar anexo. O cabeçalho traz o resumo de valores: Receita anual potencial em destaque, mais Único, Mensal e Anual |
| Negócios · bloco Tarefas | `vw_tarefas_abertas` por `negocio_id` (abertas) e `atividades` com `concluida = true` e `vence_em` não nulo (concluídas, recolhidas) | "+ Tarefa", "Concluir" (otimista, "Desfazer" por 5 s), "Qual é o próximo passo?" ao concluir, editar pelo título |
| Negócios · bloco Campos | `etapa_campos` das etapas por onde o negócio passou mais a atual (de `negocio_historico` e `etapa_id`), `negocio_valores`, `negocio_anexos` e `vw_negocio_valores` para os campos já inativados ("Campos antigos", só leitura) | Salvar campos por etapa, enviar e remover anexo. Acima de 7 campos a etapa vira seção recolhível |
| Hoje · seção Tarefas | `vw_tarefas_abertas` só com `vencida` ou `hoje` (todas ou só as minhas), mais a contagem de todas as abertas do mesmo filtro e a de `vw_negocios_lista` com `sem_tarefa` e `aberto` | Filtro "Minhas tarefas" (padrão) e "Todas" na URL, "Concluir", link "Ver todas as tarefas (N)" para `/tarefas` com o mesmo responsável, link para `/negocios?sem_tarefa=1` |
| Tarefas (`/tarefas`) | `vw_tarefas_abertas`. Só tarefas em aberto: concluída vira histórico do negócio | Filtros na URL (busca, responsável, tipo, situação, funil, período), ordenação, paginação, Exportar Excel |
| Configurações · Campos da etapa | `etapa_campos` por etapa, ativos e inativos | Admin cria, renomeia, marca obrigatório, define opções, reordena e inativa. Tipo e etapa não mudam depois de criado. Não admin vê só leitura |

### Catálogo de produtos (ADM-39)

Sem artboard: seguem o Design System, o padrão de Configurações e o editor de sequências (seções recolhíveis).

| Tela | Fonte dos dados | Ações |
|---|---|---|
| Configurações · Linhas de negócio | `linhas_negocio`, ativas e inativas, na ordem | Admin cria, renomeia, reordena e inativa. Sem excluir. Não admin vê só leitura |
| Configurações · lista de Produtos | `produtos` (nome, `linha_negocio_id`, `ativo`, `imagem_caminho`), `linhas_negocio` para o nome da linha e `produto_cobrancas` ativas para o resumo. A miniatura vem de URL assinada em lote (`imagensDosProdutos`, 10 min), porque o bucket é privado | Filtro por linha de negócio, na URL (`?aba=funil&linha=<id>`, ou `linha=sem`), "Novo produto" (diálogo curto), Editar (abre a página), Inativar, Exportar Excel com o mesmo recorte. Produto sem cobrança ativa mostra a tag "Sem cobrança" |
| Produto (`/configuracoes/produtos/[id]`) | `buscarProdutoDoCatalogo`: `produtos` pelo id, `produto_cobrancas` do produto (ativas e inativas, na ordem) e `linhas_negocio` (as inativas só aparecem se forem a do produto). A imagem vem assinada por `imagensDosProdutos` | Cinco seções recolhíveis, uma aberta por vez, cada uma salvando sozinha. **Dados:** nome, linha de negócio, descrição curta, ativo, ordem. **Imagem:** PNG, JPG ou WebP até 2 MB, com prévia, trocar e remover. **Cobranças:** "+ Cobrança", forma × frequência (com o seletor travado em Mensal no Percentual), valor em R$ ou %, unidade só em Por unidade, descrição opcional; reordenar e inativar. **Proposta:** texto com marcação simples (negrito, itálico e lista), prévia montada por `lerProposta` sem HTML cru, e a lista "O que está incluso" (`produtos.incluso`). **Anexo contratual padrão:** PDF ou Word até 10 MB, com nome, baixar, trocar e remover |

Dados do produto, campo a campo:

| Campo | Coluna | Onde aparece |
|---|---|---|
| Nome | `produtos.nome` | Lista do catálogo, seletor do negócio, bloco Produtos e cobranças, Excel |
| Linha de negócio | `produtos.linha_negocio_id` → `linhas_negocio.nome` | Lista do catálogo (abaixo do nome), filtro, Excel |
| Descrição curta | `produtos.descricao` | Página do produto e Excel |
| Imagem | `produtos.imagem_caminho`, no bucket `produto-arquivos`, caminho `produtos/<produto_id>/imagem-<uuid>.<ext>` | Miniatura de 40 px na lista, prévia de 120 px na página |
| Cobranças | `produto_cobrancas` (forma, frequencia, valor, unidade, descricao, ordem, ativo) | Resumo em chips na lista, seção Cobranças, cópia no negócio, Excel |
| Texto da proposta | `produtos.texto_proposta` | Seção Proposta, com prévia. Fora do Excel: é texto longo com marcação |
| O que está incluso | `produtos.incluso` (text[]) | Seção Proposta e Excel |
| Anexo contratual | `produtos.anexo_caminho` e `produtos.anexo_nome`, caminho `produtos/<produto_id>/anexo-<uuid>-<nome>` | Seção Anexo. No Excel sai só o nome, nunca o caminho: o bucket é privado |
| Ativo e ordem | `produtos.ativo`, `produtos.ordem` | Lista do catálogo e seletor do negócio |

`produtos.valor_setup` e `produtos.valor_mensal` ficaram **obsoletos** na ADM-39: não aparecem em tela nem são gravados. Quem diz o preço são as cobranças.

Resumo de valores do negócio, campo a campo. Todos são calculados pelo banco, e a tela nunca os grava:

| Rótulo na tela | Coluna | Como o banco calcula |
|---|---|---|
| Receita anual potencial (em destaque) | `negocios.rap` | linha padrão: únicas + 12 × mensais + anuais. Linha molPay: soma dos doze meses de `simular_rap`, receita do cliente mais comissão do adquirente |
| RAP cliente · RAP adquirente (só molPay) | `negocios.rap_cliente`, `negocios.rap_adquirente` | as duas colunas somadas de `simular_rap`. Aparecem abaixo da RAP no detalhe, e como colunas próprias na lista e no Excel (30/10/2026) |
| Único | `negocios.valor_setup` | soma das cobranças de frequência única |
| Mensal | `negocios.valor_mensal` | soma das cobranças mensais |
| Anual | `negocios.valor_anual` | soma das cobranças anuais |

O valor em reais de cada cobrança: **valor fixo** = valor × quantidade do item; **percentual** = valor% × volume mensal estimado; **por unidade** = valor × quantidade da cobrança. `recalcular_valores_negocio` roda a cada mudança em `negocio_produtos` ou `negocio_cobrancas`. A tela tem o espelho da conta em `calcularValoresDoNegocio` (`src/lib/produto.ts`), que serve só para a prévia antes de salvar.

| Tela | Fonte dos dados | Ações |
|---|---|---|
| Negócios · bloco Produtos e cobranças | `negocio_produtos` com `produtos(nome)` e `negocio_cobrancas(*)`, mais o valor de catálogo de cada cobrança (`produto_cobrancas` pelos `produto_cobranca_id`), que é a referência do "catálogo: R$ X" | Editar o valor, que é onde entra o desconto; informar "Volume mensal estimado (R$)" no Percentual e "Quantidade de <unidade>" no Por unidade; tirar uma cobrança deste negócio. Forma, frequência e unidade não mudam: vieram do catálogo. "Salvar cobranças" grava só o que mudou |

Regras que a tela precisa respeitar:
- **Valor do negócio**: a tela nunca grava `valor_setup`, `valor_mensal`, `valor_anual` nem `rap`. Quem calcula é o banco, a cada mudança em item ou cobrança (ADM-39).
- **Produtos do negócio item a item**: ao salvar o formulário, tira só os itens que saíram, atualiza a quantidade dos que mudaram e insere os novos. Apagar tudo e reinserir levaria junto `negocio_cobrancas` em cascata, e com ela o desconto, o volume e a quantidade já informados.
- **Cobrança pendente**: percentual sem volume mensal estimado e por unidade sem quantidade valem zero e mostram "Informe o volume / a quantidade para calcular". É aviso, não trava.
- **Arquivos do produto**: bucket privado `produto-arquivos`, 10 MB no bucket, leitura para membros e escrita só para admin. A tela valida antes de subir: imagem até 2 MB (PNG, JPG ou WebP), anexo até 10 MB (PDF ou Word). Download por URL assinada de 60 segundos.
- **Ordem das tarefas** (`src/lib/tarefas.ts`): vencidas primeiro, depois o dia do vencimento e, no mesmo dia, o negócio de maior Receita Anual Potencial (ADM-39, no lugar de mensal e, empatado, único). Único e mensal continuam mostrados separados; quem junta os dois numa régua só é o RAP.
- **Gravar antes de mover**: a trava do banco recusa a mudança de etapa se faltar obrigatório, então a tela faz o upsert de `negocio_valores`, sobe os anexos e só então troca `etapa_id`.
- **Colunas de valor**: `montarValor` em `src/lib/campos.ts` escolhe a coluna pelo tipo e zera as outras, para trocar o valor não deixar lixo na coluna antiga.
- **Anexos**: bucket privado `negocio-anexos`, caminho `<negocio_id>/<campo_id>/<uuid>-<nome>`, limite de 10 MB, download por URL assinada de 60 segundos.
- **Precisa de ação** continua só com `tipo = 'resposta'`. Tarefa nunca aparece lá (critério 31).

## Mapa tela → dados · Propostas (ADM-36, etapa A)

Design do PDF em `docs/design/propostas/modelo-proposta.html` (referência visual; o PDF em si é a etapa B). As telas do sistema seguem o Design System e os padrões existentes: consulta com filtros na URL e Excel, e editor com seções recolhíveis como o de sequências.

| Tela | Fonte dos dados | Ações |
|---|---|---|
| Propostas (`/propostas`) | `vw_propostas_lista` (numero_versao, formato, status, cliente, negócio, totais, `rap`, validade, `vencida`, `criado_por_nome`, datas, `qtd_itens`, `versao_atual`) | Filtros na URL (busca, status, formato, criada por, período e "só versão atual", ligado por padrão), ordenação, paginação, Exportar Excel. Não há "+ Proposta": ela nasce no negócio |
| Proposta (`/propostas/[id]`) | `buscarProposta`: a view, mais `condicoes_gerais`, `observacoes` e `contato_email` da tabela (a view da lista não os carrega), `proposta_itens` com `proposta_cobrancas` e os motivos de perda ativos para o diálogo de recusa. Em rascunho, também `produtosParaAdicionar` (catálogo ativo com linha e resumo das cobranças) | Rascunho editável em seções recolhíveis, uma por produto, mais Condições gerais e observações. "Adicionar produto" abre um diálogo com busca, sem os que já estão na proposta. Resumo fixo ao lado no desktop. Ações por status e papel, todas com confirmação |
| Negócio · bloco Propostas | `propostasDoNegocio` (a view por `negocio_id`, da mais nova para a mais velha) | "Gerar proposta" pede o formato e chama `criar_proposta`; desabilitado com explicação quando o negócio não tem produto |
| Hoje · propostas aguardando | `propostasAguardandoAprovacao` (contagem da view com status `aguardando_aprovacao`) | Só para admin, e só quando há alguma: link para `/propostas?status=aguardando_aprovacao` |
| Configurações · Propostas | `configuracoes` (`sobre_orbita_pdf`, `proposta_validade_dias`) e `linhas_negocio.proximos_passos` | Admin envia o PDF institucional, edita os próximos passos de cada linha e a validade padrão. Não admin vê só leitura |
| Configurações · produto, seção Proposta | `produtos.condicoes_padrao`, junto com `texto_proposta` e `incluso` | Admin escreve as condições que a proposta copia para cada item |

O que a tela mostra de cada status:

| Status | Rótulo e tom | O que aparece |
|---|---|---|
| rascunho | Rascunho (neutro) | Tudo editável, inclusive "Adicionar produto". "Enviar para aprovação" e "Cancelar proposta". O comentário da devolução, quando houver, vira faixa no topo |
| aguardando_aprovacao | Aguardando aprovação (atenção) | Leitura. Admin vê "Aprovar" e "Devolver" (que pede o comentário); os outros veem só o aviso de que está com o admin. Cancelar continua disponível |
| aprovada | Aprovada (acento) | Leitura. "Marcar como enviada", "Nova versão" e "Cancelar". "Baixar PDF" e "Enviar por e-mail" aparecem desabilitados, com "Disponível na próxima etapa" |
| enviada | Enviada (acento) | Leitura. "Cliente aceitou", "Cliente recusou", "Nova versão" e "Cancelar" |
| aceita | Aceita (sucesso) | Só leitura. O negócio recebeu os produtos e valores da proposta e foi para a etapa de Ganho |
| recusada | Recusada (erro) | Só leitura, com "Nova versão" |
| cancelada | Cancelada (neutro) | Só leitura, sem ação |

Regras que a tela precisa respeitar:
- **Só rascunho edita.** A trava é do banco, em `proposta_validar_edicao` e `proposta_filho_validar`, que levantam "Esta proposta não pode mais ser alterada. Para alterar, crie uma nova versão." A tela repete a mensagem em vez de inventar texto.
- **Status, número, versão e totais só mudam pelas funções** do fluxo (`criar_proposta`, `nova_versao_proposta`, `enviar_proposta_para_aprovacao`, `aprovar_proposta`, `devolver_proposta`, `marcar_proposta_enviada`, `registrar_aceite_proposta`, `registrar_recusa_proposta`, `cancelar_proposta`). Aprovar e devolver são só de admin, e a trava é do banco.
- **O que cada status permite** está espelhado em `acoesDaProposta` (`src/lib/proposta.ts`), para a tela só oferecer o que vai funcionar. Nova versão sai de aprovada, enviada ou recusada; nunca de aceita nem de cancelada.
- **Enquanto é rascunho, editar a proposta não muda o negócio nem o catálogo:** cada item é um retrato, tirado quando ela nasceu, e mudar o negócio depois também não altera proposta já gerada. **No aceite isso se inverte:** `registrar_aceite_proposta` chama `alinhar_negocio_com_proposta`, que recria os `negocio_produtos` a partir dos itens da proposta, com as cobranças dela (não as do catálogo), e recalcula os valores e a RAP do negócio. A tela diz isso no aviso do rascunho e na confirmação do aceite.
- **Adicionar produto é só em rascunho**, pela RPC `adicionar_produto_proposta`, que recusa produto inativo e repetido. A tela tira da lista os que já estão na proposta (`produtosDisponiveis`, em `src/lib/proposta.ts`), para a pessoa ver só o que dá para escolher.
- **Totais calculados pelo banco** a cada mudança em item ou cobrança, pela mesma conta do negócio. A tela nunca os grava.
- **A RAP é interno.** Aparece no resumo, na lista, no Excel e no bloco do negócio, sempre marcado como "Interno · não aparece para o cliente", e nunca no PDF (ADM-36, seção 3).
- **PDF institucional:** só A4 retrato, conferido no navegador com `pdf-lib` antes de subir (`problemaDoPdfInstitucional`, tolerância de 2 pt). O bucket `proposta-arquivos` aceita só PDF, até 20 MB, e `institucional/` tem escrita só de admin.
- **Texto com formatação simples:** o mesmo editor do produto (`src/components/texto/TextoFormatado.tsx`), em marcação restrita a negrito, itálico e lista, com prévia montada da estrutura, nunca de HTML cru.

O que ainda não existe no banco e o Claude cria no Supabase quando a tela chegar:
- View de contadores da tela Hoje (enviados hoje, limite, respostas e taxa da semana).
- View da lista de empresas com contagem de contatos e última atividade.
- Status "arquivado" de formulários (`formularios_site.arquivado_em`).
- Convites de membros (via Supabase Auth, numa rota do servidor).

## Ordem de construção

1. Base visual: tokens, Tailwind, fonte, temas e os 15 componentes, com uma página `/dev/componentes` para conferir. (`prompts/01-base.md`)
2. Layout e acesso: barra lateral, barra inferior no celular, login com Supabase Auth, guarda por `membros`, faixas de aviso globais.
3. Hoje.
4. Empresas e Contatos.
5. Sequências: lista, editor com prévia, inscrições.
6. Formulários, Descadastros e Configurações.

O envio pelo Gmail (agendador, verificação de resposta, descadastro em um clique) roda no Supabase e é tocado à parte.
