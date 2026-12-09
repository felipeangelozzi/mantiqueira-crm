# Placar de prospecção (Receita Previsível)

09/12/2026 · pedido do Felipe · proposta desenhada com ele em "Proposta · Dashboard de Prospecção (Receita Previsível)".

## Decisões do Felipe
- A atividade é contada **só pelo movimento do card** no funil Prospecção Instagram (sem botão +1, sem digitação dupla). Um movimento conta para toda etapa que cruzou.
- Por enquanto **só o Felipe prospecta**: placar único, sem ranking nem meta por pessoa.
- A **meta do mês** (Ganhos: clínicas passadas à Cromatic) é um campo editável no próprio placar e alimenta a conta de trás para frente.
- Oportunidade qualificada: padrão **Pré-análise**, trocável nos ajustes do placar.

- 09/12: a etapa "Passada à Cromatic" virou **Ganho** (`2026-12-09-etapa-ganho.sql`). Card movido por engano e trazido de volta não conta; Ganho seguido de Descartada também não (desfaz o pulo que levou ao Ganho).

## O que a tela mostra (`/negocios/prospeccao`, item "Placar" no grupo Prospecção)
1. **Hoje**: seguidas, primeiras mensagens, respostas e ligações contra a meta do dia; sequência de dias batendo a meta; fila de hoje com links para o kanban filtrado.
2. **Mês**: Ganhos contra a meta, com projeção pelo ritmo; qualificadas; gráfico de 8 semanas.
3. **Conta de trás para frente**: meta do mês → directs e seguidas por dia, com a taxa real de cada etapa quando há 20+ clínicas na anterior (90 dias), senão a hipótese.
4. **Funil**: conversão por fluxo em 7, 30 ou 90 dias, meta, dias na etapa, em aberto, gargalo, motivos de descarte.
5. **Combustível**: clínicas A/B ainda em Raspada e dias de fila; alerta abaixo de 10 dias.
6. **Instagram e ajustes**: rampa de seguidas por semana da conta, teto de directs, botão "O Instagram bloqueou hoje" (corta a meta por 3 dias), dias de prospecção.

A meta do dia nunca passa do teto do Instagram; quando a meta do mês pede mais, a tela avisa.

## Banco
`docs/banco/manual/2026-12-09-placar-prospeccao.sql`: `prospeccao_config`, `prospeccao_metas`, `prospeccao_bloqueios` (RLS pela área Negócios) e a função `prospeccao_painel(p_inicio, p_fim)` (security invoker).

## MCP
`placar_prospeccao` (só leitura). Meta, ajustes e bloqueios ficam só na tela.
