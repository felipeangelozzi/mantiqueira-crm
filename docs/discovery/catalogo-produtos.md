# Discovery · Catálogo de produtos
Data: 15/10/2026 · Status: aprovado · Jira: ADM-39

Registro curto: a feature foi construída a partir do escopo do Felipe, e este documento guarda o problema, a solução e as decisões para a Bíblia não ser o único lugar onde elas vivem.

## 1. Problema
O catálogo da etapa A do Funil de Negócios (ADM-33) tinha nome, descrição, setup e mensal. Isso não descreve o preço real do que a Órbita vende: há implantação única, mensalidade, percentual sobre volume e cobrança por unidade (loja, CNPJ, usuário), e um produto costuma combinar mais de uma. Sem isso, o valor do negócio acabava digitado à mão.

Faltava também um número que permitisse comparar negócios entre si: setup e mensal são duas réguas, e cada pessoa escolhia uma.

## 2. Solução
- **Linhas de negócio** (Consultoria, Desenvolvimento, SaaS) agrupam os produtos do catálogo. Admin cria, renomeia, ordena e inativa.
- **Cobranças por produto**, combinando como cobra (valor fixo, percentual, por unidade) com quando cobra (única, mensal, anual). Percentual é sempre mensal, com trava no banco, porque incide sobre o volume do mês. Por unidade exige a unidade escrita ("loja", "CNPJ", "usuário").
- **O negócio copia as cobranças ativas** quando o produto entra nele, como sempre copiou o preço. O comercial ajusta o valor (é onde entra o desconto), informa o volume mensal estimado do percentual e a quantidade do por unidade, ou tira uma cobrança daquela proposta. Mudar o catálogo depois não altera negócio antigo.
- **O valor do negócio passa a ser calculado pelo banco** a partir das cobranças, a cada mudança em item ou cobrança. A tela nunca grava esses campos.
- **Material para a proposta** no cadastro do produto: texto em Markdown restrito (negrito, itálico e lista), lista "O que está incluso", imagem quadrada de até 2 MB e anexo contratual padrão (PDF ou Word) de até 10 MB, num bucket privado com escrita só para admin.
- **Receita Anual Potencial (RAP)** = únicas + 12 × mensais + anuais. É o valor principal do negócio no cartão, na lista, no Excel e na ordem das tarefas. Interno: nunca aparece na proposta do cliente (ADM-36).

## 3. Decisões
| Data | Decisão | Motivo |
|---|---|---|
| 15/10/2026 | Catálogo de produtos fica em Configurações, nível de admin da empresa | Facilita o permissionamento futuro |
| 15/10/2026 | Produto com cobranças (forma × frequência); % sempre mensal; valor do negócio calculado das cobranças | Modelos de preço reais (setup, mensalidade, % de volume, por unidade) |
| 15/10/2026 | Receita Anual Potencial (RAP) = únicas + 12 × mensais + anuais; é o valor principal do negócio | Comparar negócios por um número só |
| 15/10/2026 | Indicador renomeado para Receita Anual Potencial (RAP); "Setup" passa a se chamar "Único" | Clareza: é receita, não lucro; um nome por número, e "Único" combina com o "Pagamento único" da proposta |
| 15/10/2026 | A RAP soma único e mensal na mesma régua | Exceção declarada à regra de nunca somar setup e mensal (discovery do Funil, seções 8 e 10). Os totais separados continuam existindo e continuam separados; a RAP é um indicador à parte, para comparação |

As três primeiras linhas estão na Bíblia, seção 10, junto com a quarta. `produtos.valor_setup` e `produtos.valor_mensal` ficaram obsoletos: não aparecem em tela nem são gravados. Os critérios 8 e 9 do discovery do Funil de Negócios foram aposentados por esta entrega.

O indicador se chamou Faturamento Anual Potencial (FAP) até 30/10/2026, quando virou Receita Anual Potencial (RAP) na tela E no banco: "fap" tem duplo sentido em inglês. A conta não mudou. A coluna, que nasceu `ganho_anual_potencial` e passou a `fap`, hoje é `negocios.rap`.

## 4. Pendências
- Valores reais das cobranças dos 5 produtos, a preencher com o Felipe. Até lá, produto sem cobrança entra no negócio valendo zero, com aviso "Sem cobrança" na lista e no seletor.
- Repetir `docs/banco/manual/2026-10-15-catalogo-produtos.sql` no PROD antes do release. Ele foi aplicado só no HML, pelo SQL Editor, e não está no histórico de migrations.
- Os buckets de Storage (`produto-arquivos` e `negocio-anexos`) exigem membro autenticado, mas não aparelho aprovado: o Storage não repassa o cabeçalho `x-dispositivo`, então `e_membro()` não enxerga o aparelho ali.
