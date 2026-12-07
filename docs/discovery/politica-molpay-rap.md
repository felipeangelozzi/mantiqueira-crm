# Discovery · Política comercial molPay e RAP com depreciador
Data: 30/10/2026 · Status: aprovado

Registro curto: a feature foi construída a partir do escopo do Felipe e da Política comercial molPay v1.0 (out/2026). Este documento guarda o problema, a solução e as decisões, para a Bíblia não ser o único lugar onde elas vivem.

## 1. Problema

A Receita Anual Potencial era uma conta só: únicas + 12 × mensais + anuais. Ela serve para Consultoria e Desenvolvimento, onde o cliente paga o mesmo todo mês desde o primeiro. Não serve para o molPay, onde o contrato tem fases:

- **o piloto é isento de mensalidade**, e a conta cobrava os doze meses cheios;
- **há faixas**: na Escala entra um percentual sobre o TPV splitado que não existe antes dela, e a conta ou somava esse percentual o ano inteiro, ou o ignorava;
- **o setup volta como abatimento** a partir do primeiro mês de Escala, e a conta não devolvia nada;
- **a Órbita também recebe do adquirente** (0,30% do TPV mais R$ 10 por revenda aderida por mês), e isso não entrava em lugar nenhum;
- **a adesão da carteira é gradual**, e a conta tratava a carteira inteira como se aderisse no mês 1.

O resultado era um número que não se parecia com o contrato: alto demais no começo, porque cobrava o piloto, e baixo demais no fim, porque esquecia o adquirente. Comparar um negócio molPay com um de Consultoria pelo mesmo indicador levava à decisão errada.

Faltava também onde guardar a premissa que sustenta tudo isso: quantas revendas o cliente tem, quanto cada uma compra por mês e quanto disso passa pelo split. O número existia nas conversas e no dossiê, nunca no sistema.

## 2. Solução

**A linha de negócio diz como calcula.** `linhas_negocio.calculo` é `padrao` ou `molpay`. Na padrão nada muda. Na molPay entra `linha_politica`, 1:1 com a linha, com os parâmetros que o admin edita em Configurações: marcos do piloto, início da Escala, prazo e teto da devolução do setup, a comissão do adquirente, o desconto máximo no único e os padrões de adesão e rampa. Nenhum desses números vive no código.

**O produto tem papel na composição.** `produtos.papel` é `base`, `adicional` ou `pacote`. O Programa de Mercado é a base e é obrigatório; Marketplace e Contratos são adicionais dele; o Completo é pacote e já traz os três. O formulário do negócio oferece o Completo primeiro, marcado como Recomendado, e só mostra os adicionais depois que a base ou o pacote entra.

**A cobrança tem faixa.** `faixa` é `todas` (vale assim que o piloto acaba) ou `escala` (só na faixa Escala), em `produto_cobrancas`, `negocio_cobrancas` e `proposta_cobrancas`. A cobrança de faixa Escala não entra no total mensal da proposta.

**O negócio guarda as premissas de TPV.** `negocio_premissas`, 1:1 com o negócio: revendas da carteira, ticket médio mensal por revenda, % splitado, % de adesão esperada, meses até a adesão completa, origem (`informado`, `dossie`, `estimado`) e observação. Adesão e rampa em branco valem o padrão da linha, que é diferente de valer zero.

**A RAP passa a ser simulada mês a mês.** `simular_rap(negocio, premissas?)` devolve doze linhas com revendas aderidas, TPV total e splitado, faixa do mês (Piloto, Ativo ou Escala), único, anual, mensalidade, abatimento do setup, receita do cliente, comissão do adquirente e total. `recalcular_valores_negocio` soma essas colunas e grava `negocios.rap_cliente`, `rap_adquirente` e `rap`, que continua sendo o total.

**Os avisos são do banco.** `alertas_negocio` monta a lista em `negocios.rap_alertas`: composição errada, desconto fora da política, percentual da Escala alterado, mensalidade abaixo da tabela e falta de premissas. Eles aparecem em faixa amarela no negócio e **não bloqueiam nada**: o que exigem é a aprovação da proposta, que já existe.

**A proposta carrega o retrato.** As cobranças viajam com a faixa, a mensalidade leva a nota do piloto com os marcos gravados, a cobrança da Escala aparece como condição futura e fora do total mensal, e `propostas.alertas_politica` guarda os avisos no envio para aprovação. A RAP e a comissão do adquirente nunca entram em material de cliente.

**O popup "Como chegamos na RAP"** mostra os doze meses, com as premissas editáveis no topo e recálculo ao vivo (debounce de 400 ms) chamando `simular_rap` sem gravar. O rodapé traz Cliente, Adquirente e RAP, mais a conta da comissão lida da política. É o único lugar que grava as premissas, e a tabela sai em Excel.

## 3. Decisões

| Data | Decisão | Motivo |
|---|---|---|
| 30/10/2026 | O Completo é produto próprio do catálogo, com papel `pacote`, e não uma combinação dos outros três | O preço do Completo não é a soma das partes, e tratá-lo como combinação faria toda proposta recalcular o desconto na mão |
| 30/10/2026 | Depreciador por adesão e rampa linear: a carteira adere em `pct_adesao`, crescendo em partes iguais até `meses_rampa` | A carteira inteira no mês 1 inflava a RAP; a rampa linear é a hipótese mais simples que ninguém precisa explicar |
| 30/10/2026 | A comissão do adquirente (0,30% do TPV + R$ 10 por revenda aderida/mês) entra na RAP, separada em `rap_adquirente` | É receita da Órbita pelo mesmo contrato; separada porque nunca pode ir para material de cliente |
| 30/10/2026 | Desconto fora da política gera AVISO, não bloqueio, e exige a aprovação de proposta que já existe | Travar o comercial numa régua fixa trava também o caso legítimo; e não existe alçada de diretoria no sistema |
| 30/10/2026 | O piloto termina no primeiro marco (R$ 1.000.000 de TPV acumulado ou 180 dias), e a cobrança começa no mês seguinte | Dois marcos protegem os dois lados: o cliente que cresce rápido e o que não sai do lugar |
| 30/10/2026 | A devolução do setup começa no primeiro mês de Escala, limitada a 50% de cada fatura | Devolver tudo de uma vez zeraria uma fatura inteira e tiraria a previsibilidade do caixa |
| 30/10/2026 | O setup é cobrado em duas parcelas, nos meses 1 e 2 | É o que a proposta já dizia: 50% na assinatura e 50% em 30 dias |
| 30/10/2026 | Só o popup "Como chegamos na RAP" grava as premissas; o bloco no negócio é leitura | Dois lugares gravando a mesma coisa viram duas regras na primeira correção, como já aconteceu com o estágio da empresa e o funil |
| 30/10/2026 | A Política comercial é uma seção dentro da linha, na aba Funil de negócios, e não uma aba nova de Configurações | As abas de Configurações são áreas do sistema, não registros; a política é de uma linha específica |
| 30/10/2026 | `linhas_negocio.calculo` é editável só pelo Super Admin, com trava no banco impedindo a troca em linha com negócio aberto | Trocar o cálculo recalcula todos os negócios da linha de uma vez, e o número combinado com o cliente mudaria sozinho |
| 30/10/2026 | Os avisos que a tela de aprovação mostra são o RETRATO gravado em `propostas.alertas_politica`, não os do negócio hoje | A proposta é retrato do dia; o negócio mudar depois não pode mudar o que quem aprovou estava lendo |
| 30/10/2026 | Indicador renomeado de FAP para Receita Anual Potencial (RAP), na tela e no banco | "fap" tem duplo sentido em inglês; o número segue interno |
| 30/10/2026 | O dossiê estima revendas (com fonte) e ticket = faturamento ÷ revendas ÷ 12; % splitado no padrão da linha (30%) até haver dados reais; negócio sem produto molPay recebe o Completo como hipótese | O dossiê sabe estimar carteira e faturamento, não a fatia que passa pelo split; e sem produto não há política para aplicar (ADM-71) |
| 30/10/2026 | Em `atualizar_premissas_negocio`, campo não enviado MANTÉM o valor gravado; para limpar, o chamador manda null explícito | O dossiê manda só revendas e ticket, e não pode apagar o % splitado que alguém informou à mão numa conversa (ADM-71) |

## 4. MCP

Protocolo da Bíblia, seção 3: toda funcionalidade diz o que o MCP faz com ela.

| Ferramenta | O que muda |
|---|---|
| `ver_negocio` | Passa a trazer `premissas` (as cinco, com o padrão da linha quando em branco), `rapCliente`, `rapAdquirente`, `calculo` e `avisosDaPolitica` |
| `ver_proposta` | Passa a trazer `avisosDaPolitica`, o retrato gravado no envio para aprovação |
| `simular_rap` (nova) | Os doze meses sem gravar nada, com premissas opcionais. É a mesma função que o popup chama |
| `atualizar_premissas_negocio` (nova) | Grava as premissas e devolve a RAP recalculada. É por ela que o dossiê grava o TPV, com `origem = dossie`. Campo não enviado mantém o gravado; `null` explícito limpa e devolve o campo ao padrão da política (ADM-71) |

O campo `fap` continua saindo ao lado de `rap`, com o mesmo número, só nesta versão, para não quebrar skills que já o leem. Fica marcado como obsoleto nas instruções do servidor.

Continua fora, pela decisão de 16/10/2026: configuração de qualquer tipo. Editar a política comercial e trocar o cálculo da linha são configuração, e não entram no MCP.

## 5. Como foi testado

- **No banco** (`docs/banco/manual/2026-10-30-molpay-faixa-na-proposta-e-rap-na-lista-testes.sql`, dentro de `rollback`): a faixa chega na proposta pelos três caminhos, a cobrança da Escala fica fora do total mensal, a view expõe a quebra da RAP e a trava do cálculo recusa a troca com negócio aberto.
- **Na tela** (`src/lib/testes/molpay.test.ts`): os quatro cenários do popup, com as tabelas de doze meses capturadas da saída real de `simular_rap` no HML. Piloto que acaba por TPV, piloto que acaba por prazo, negócio que entra na Escala com abatimento do setup e negócio sem premissas. Mais a composição molPay, a nota do piloto e o que a tela manda ao banco.

- **Nas permissões** (`docs/banco/manual/2026-10-30-molpay-permissoes-testes.sql`): toda tabela com RLS dá SELECT a `authenticated`, fora duas exceções declaradas com motivo, e nenhuma função nova escapa para `anon`. A conferência lê o CATÁLOGO, não os dados: os testes de 30/10 rodam como `postgres`, que ignora GRANT, e foi por isso que a falta do GRANT em `linha_politica` e `negocio_premissas` passou batida e fez todo negócio molPay aparecer como cálculo padrão.

Nenhum teste de tela refaz a conta: quem calcula é o banco, e o que eles provam é que a tela lê certo o que ele devolve.

## 6. Pendências

- **Validar os padrões do depreciador** com o Felipe: 50% de adesão em 6 meses de rampa e 30% de TPV splitado são o chute inicial, não números medidos. A primeira venda molPay real é quem calibra. O % splitado padrão entrou em 30/10/2026 justamente para esse número ter um lugar só, e não ficar espalhado por negócio (ADM-71).
- **Repetir a migração no PROD**, nesta ordem, imediatamente antes da promoção: `supabase/sql/molpay-politica-fap.sql`, `supabase/sql/renomear-fap-para-rap.sql`, `docs/banco/manual/2026-10-30-molpay-faixa-na-proposta-e-rap-na-lista.sql`, `docs/banco/manual/2026-10-30-molpay-alertas-aprovacao.sql`, `docs/banco/manual/2026-10-30-molpay-alertas-concatenacao.sql` e `docs/banco/manual/2026-10-30-molpay-permissoes.sql`, e `docs/banco/manual/2026-10-30-molpay-splitado-padrao.sql`.
- **O PDF da proposta é a etapa B do ADM-36 e não existe.** A nota do piloto e a cobrança da Escala estão só na tela. Quando o PDF for feito, valem os critérios 19 e 20 de `propostas.md`.
- **Valores reais da política** para outras linhas: hoje só a molPay tem `linha_politica`.
