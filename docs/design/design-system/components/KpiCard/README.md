# KpiCard

Contador com rótulo em caixa alta, número grande em `numero` e uma linha de contexto, com barra de progresso opcional.

## Regras

- Só para números que importam na decisão do dia. Na tela Hoje: enviados/limite, respostas da semana, taxa de resposta, próximo envio.
- Número sempre com `tabular-nums` e vírgula decimal ("7,8%").
- O `detalhe` explica de onde vem o número ("Semana · 115 enviados").
- `progresso` de 0 a 1. Use `tom="atencao"` quando o limite diário foi atingido.
- Sem ícones decorativos e sem setas de variação inventadas.
