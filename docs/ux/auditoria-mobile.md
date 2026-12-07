# Auditoria mobile · 375 px

ADM-74, 16/11/2026. Varredura de todas as telas de `src/app/(app)` na largura de referência de **375 px** (iPhone SE / 13 mini; o alvo de teste no HML é 390 px, o iPhone 14).

**Como a conta foi feita.** O `<main>` tem `px-4`, então sobram **343 px** de conteúdo. Dentro de um `Card` com `p-5` sobram **303 px**. Qualquer `min-w` acima disso estoura a tela na horizontal; qualquer `grid-cols-[NNNpx_1fr]` sem prefixo `md:` divide esses 303 px de novo.

**O que a varredura procurou:** grade com coluna em px sem prefixo de breakpoint, `min-w` de 1000 px ou mais sem versão em lista, ação que só aparece no hover, alvo de toque abaixo de 44 px, e conteúdo que só existe em `title=` (que no dedo não abre).

---

## Resumo

| | |
|---|---|
| Telas varridas | 26 páginas de `src/app/(app)` |
| Rolagem horizontal a 375 px | **nenhuma** — todas as tabelas largas já estão em `hidden md:block` com `overflow-x-auto` |
| Ação só no hover | **nenhuma** — `grep group-hover` e `hover:opacity` não acham nada |
| Problemas reais encontrados | 9, listados abaixo |
| Situação ao fim da ADM-74 | **9 resolvidos** (um deles em parte, por escolha: ver achado 9) |

A varredura derrubou duas suspeitas da partida: as tabelas largas **já têm** versão em lista no celular, e nenhuma ação depende de hover. O que sobra é menos grave e mais espalhado: filtro que ocupa a tela toda, ordenação que só existe na tabela do computador, e par rótulo/valor em duas colunas apertadas.

---

## Achados, por gravidade

### 1. Barra de filtros ocupa a primeira tela inteira · 9 telas

**O quê.** Só Negócios, Contatos e Empresas escondem os seletores atrás de um botão "Filtros (n)" no celular. Nas outras nove a barra inteira fica aberta e empilhada: em Tarefas são quatro `<select>` em `grid md:grid-cols-4` (no celular viram quatro linhas) mais duas faixas de etiquetas de tipo e situação. A 375 px isso come a dobra toda, e a lista — que é o conteúdo — começa fora da tela.

**Telas.** Tarefas, Listas, Prévia da lista, Sequências, Inscrições, Propostas, Acessos, Contas de envio, Recados.

**Resolvido (Parte C).** Padrão único: no celular a barra vira **um botão "Filtros (n)"** que abre uma `FolhaInferior` com os filtros e um **"Ver resultados (n)"** no fim. Busca e ordenação continuam visíveis fora da folha, porque são o que se usa a cada consulta.

**Por que "Ver resultados" aqui e não no seletor.** No seletor de um filtro só, a escolha aplica na hora e um "Pronto" prometeria uma confirmação que não existe. Na folha da tela inteira a pessoa junta vários filtros antes de olhar o resultado, e o botão dá a saída e o número de uma vez (heurística 1, visibilidade do estado).

### 2. Ordenação não existe no celular · 10 listas

**O quê.** `ColunaOrdenavel` vive no cabeçalho da tabela, e o cabeçalho está dentro do `hidden md:block`. No celular a lista em cartões sai na ordem padrão e **não há como trocar**. A regra do projeto é que exportar, paginar e ordenar continuam acessíveis no celular.

**Telas.** Negócios, Contatos, Empresas, Tarefas, Propostas, Sequências, Listas, Inscrições, Prévia da lista, Acessos.

**Resolvido (Parte C).** Seletor de ordenação ao lado da busca no celular, lendo as mesmas chaves do `ColunaOrdenavel`, para não existirem duas listas de ordens.

### 3. Par rótulo/valor em duas colunas apertadas · 4 telas

**O quê.** `grid-cols-[130px_1fr]` (negócio), `[120px_1fr]` (contato e empresa) e `[150px_1fr]` (campos da etapa), **sem prefixo de breakpoint**. A 375 px sobram 161 px para o valor no negócio e 171 px no contato — um e-mail, um nome de empresa ou uma data com hora quebram em três linhas ao lado de um rótulo de uma palavra.

**Arquivos.** `negocios/[id]/page.tsx:50`, `contatos/[id]/page.tsx:45`, `empresas/[id]/page.tsx:46`, `negocios/[id]/BlocoCampos.tsx:204`.

**Resolvido (Parte C).** No celular rótulo em cima e valor embaixo; as duas colunas voltam no `md:`.

### 4. A faixa de números do negócio quebra torta · detalhe do negócio

**O quê.** RAP, Único, Mensal, Anual e Dias na etapa num `flex flex-wrap items-end gap-6`. A 375 px o card da RAP (que tem borda e padding) ocupa uma linha inteira e os outros quatro quebram em 2 + 2 ou 1 + 2 + 1 conforme o tamanho do número — ragged, e a ordem visual muda sozinha quando o valor muda de casa decimal.

**Resolvido (Parte D, item a).** Grade de 2 colunas no celular, com o card da RAP ocupando as duas. No computador segue o `flex-wrap` de sempre.

### 5. Parágrafo da RAP rouba a dobra · detalhe do negócio

**O quê.** O texto de três linhas que explicava a RAP ficava embaixo da faixa de números, antes de qualquer conteúdo do negócio. É informação de primeira leitura, não de toda leitura.

**Resolvido (Parte A).** Virou o botão "i" (`Explicacao`), que no celular abre folha de baixo.

### 6. Explicação que só existe em `title=` · 8 pontos

**O quê.** `DICA_RAP` aparecia em 8 lugares pelo atributo `title` do HTML. `title` só abre com o ponteiro parado: **no dedo não existe**. Onde a RAP é o número principal da tela, a explicação simplesmente não existia no celular (heurística 10).

**Resolvido (Parte A).** Botão "i" **uma vez por região de tela**, onde a RAP é um número com nome: cabeçalho da coluna em Negócios e Propostas, total da coluna no kanban, card da RAP no detalhe, bloco "interno" do editor de proposta. Nos valores repetidos dentro de cartão e linha (cartão do kanban, linha de tarefa, bloco de produtos, bloco de propostas) o `title` fica como afordância de mouse e **deixa de ser o único caminho**, porque a mesma tela passa a ter o "i". Um botão de 44 px por linha de lista seria ruído, não ajuda.

### 7. Alvo de toque abaixo de 44 px · 2 pontos

**O quê.** O "⋯" do cartão do funil tinha `size-7` (28 px) — **corrigido na rodada anterior**. Sobra o X de dispensar recado na faixa da tela Hoje, com `size-7`.

**Resolvido (Parte D, itens c e e).** O X do recado foi a 44 px no dedo e 28 no computador. A varredura do painel de Sequências achou mais quatro, que entraram junto: o marcador de quem sai da fila do dia (a caixinha nativa, de uns 13 px, que é a ação da tela), "Abrir no Gmail", "Marcar como tratado" e "Descadastrar".

### 8. Faixa de recados empurra as tarefas para fora da primeira tela · Hoje

**O quê.** `FaixaDeRecados` sai antes de tudo e cada recado pode ter título, texto e link — três linhas por recado, sem limite de quantos. Com dois recados vigentes, a seção de tarefas (que é o motivo da tela existir) começa abaixo da dobra a 375 px.

**Resolvido (Parte D, item c).** A faixa continua antes, que é o lugar dela. No celular fica **um** recado à vista, com o texto em duas linhas (`line-clamp-2`), e o resto atrás de "Mais N recados". No computador nada muda: lá sobra altura.

### 9. Tabelas de Configurações usam grade de 2 colunas, não lista · 3 telas

**O quê.** Membros, Contas de envio e Recados não seguem o padrão `hidden md:block` + lista; elas reduzem a grade (`grid-cols-[1.4fr_1.2fr]` no celular, cinco colunas no `md:`). Funciona sem estourar, mas fica diferente de todas as outras listas do sistema (heurística 4, consistência) e o que sobra no celular são duas colunas sem selo de status.

**O que piora de verdade.** Não é só o formato: as colunas escondidas no celular levam junto **o selo de estado da conta**, **o tom e a vigência do recado** e **o perfil da pessoa** — justamente o que cada tela existe para mostrar.

**Resolvido (Parte C).** As três passam a mostrar essa informação no celular, como uma linha debaixo do nome. **A grade de duas colunas fica**, e a conversão para o padrão em cartão das outras listas fica como sugestão: ela mexeria também no computador, que não é o escopo desta rodada.

**Fica de fora, de propósito.** Trocar o perfil de alguém segue só no computador. O seletor é a ação de risco desta lista e pede a tabela inteira à vista; no celular a pessoa veria um seletor sem o contexto das outras colunas.

---

## Tela por tela

| Tela | A 375 px | Correção |
|---|---|---|
| `/hoje` | Blocos já empilham; sem rolagem horizontal. Faixa de recados empurrava as tarefas para baixo da dobra (achado 8) | **Feito** |
| `/negocios` (lista) | Tabela escondida, lista em cartões ok. Filtros já colapsam. Sem ordenação (achado 2) | Parte C |
| `/negocios` (kanban) | Abas por etapa com contagem e total da etapa: ok. Faltava o "i" da RAP no celular | **Feito**: o "i" entrou no cartão da lista por etapa |
| `/negocios/[id]` | Faixa de números quebrava torta (4); pares rótulo/valor apertados (3); parágrafo da RAP na dobra (5) | **Feito** |
| `/contatos` | Lista em cartões ok, filtros colapsam. Sem ordenação (2) | Parte C |
| `/contatos/[id]` | Pares rótulo/valor em `[120px_1fr]` (3). Coluna lateral de 340 px só a partir do `lg:`: ok | Parte C |
| `/empresas` | Lista em cartões ok, filtros colapsam. Sem ordenação (2) | Parte C |
| `/empresas/[id]` | Pares rótulo/valor em `[120px_1fr]` (3) | Parte C |
| `/tarefas` | **Pior caso dos filtros** (1): quatro `<select>` empilhados mais duas faixas de etiquetas antes da lista. Sem ordenação (2) | Parte C |
| `/propostas` | Filtros abertos (1); sem ordenação (2) | Parte C |
| `/propostas/[id]` | Editor já responsivo (`lg:`/`md:`). **Salva por bloco**, cada botão ao lado dos campos que grava | **Avaliado, sem mudança**: rodapé de página teria de decidir "salvar o quê" |
| `/listas` | Filtros abertos (1); sem ordenação (2) | Parte C |
| `/listas/nova` e `/listas/[id]` | Duas colunas só a partir do `lg:`: ok. Filtros da prévia abertos (1) | Parte C |
| `/sequencias` | Filtros abertos (1); sem ordenação (2) | Parte C |
| `/sequencias/[id]` (funil) | Colunas roláveis; "⋯" já em 44 px | — |
| `/sequencias/[id]/inscricoes` | Filtros abertos (1); sem ordenação (2) | Parte C |
| `/sequencias/[id]/editar` | `min-w-[240px]` cabe nos 303 px. Duas colunas só no `xl:`. O Salvar mora no cabeçalho | **Feito**: o cabeçalho gruda no topo no celular |
| `/sequencias/nova` | Formulário curto: ok | — |
| Painel de Sequências | Tabela escondida, lista no celular: ok. Faltavam alvos de toque e o resumo era uma frase corrida | **Feito** |
| `/configuracoes` | Abas roláveis: ok | — |
| `/configuracoes/acessos` | Grade de 2 colunas em vez de lista (9); filtros abertos (1) | Parte C |
| `/configuracoes/acessos/perfis/[id]` | Matriz em `lg:grid-cols-[1.7fr_1fr]`; no celular empilha. `min-w-[280px]` cabe. Salvar ficava no fim de cinco cards | **Feito**: rodapé grudado (`RodapeAcoes`) |
| `/configuracoes/contas-envio` | Grade de 2 colunas (9); filtros abertos (1) | Parte C |
| `/configuracoes/produtos/[id]` | Tudo com `md:`; no celular empilha. **Salva por bloco** | **Avaliado, sem mudança**, mesmo motivo do editor de proposta |
| `/configuracoes/recados` | Grade de 2 colunas (9); filtros abertos (1) | Parte C |
| `/descadastros` | Lista simples: ok | — |
| `/formularios` | Lista simples: ok | — |

---

---

## Fechamento da ADM-74

Os nove achados foram tratados. A rodada entrou em dois PRs: o primeiro com o componente flutuante, a base do celular, as decisões do PO (Parte A), esta auditoria (Parte B) e os padrões das listas (Parte C); o segundo com as cinco telas prioritárias (Parte D).

| # | Achado | Onde foi resolvido |
|---|---|---|
| 1 | Barra de filtros ocupa a primeira tela | Parte C · as doze barras no mesmo `BarraDeFiltros` |
| 2 | Ordenação não existe no celular | Parte C · `SeletorDeOrdem` com as chaves das colunas |
| 3 | Par rótulo/valor apertado | Parte C · empilha no celular |
| 4 | Faixa de números quebra torta | Parte D (a) · grade de 2 colunas |
| 5 | Parágrafo da RAP na dobra | Parte A · virou o botão "i" |
| 6 | Explicação só em `title=` | Parte A e Parte D (b) · `Explicacao` nas telas e no cartão do kanban |
| 7 | Alvo abaixo de 44 px | Rodada 1 (funil), Parte D (c) e (e) · recado, fila do dia e ações do painel |
| 8 | Faixa de recados empurra as tarefas | Parte D (c) · um recado à vista, resto atrás de "Mais N" |
| 9 | Configurações escondem selo, perfil e tom | Parte C · **em parte, por escolha**: a informação voltou ao celular, a grade de 2 colunas ficou |

**Os três avaliados sem mudança, e por quê.** `EditorProposta`, `EditorProduto` e `FunilDeNegocios` salvam **por bloco**, cada botão ao lado dos campos que ele grava. Um rodapé de página ali teria de decidir "salvar o quê" e seria uma promessa falsa. Os outros dois pontos do item valiam para eles e foram conferidos: nenhum `min-w` passa dos 303 px que sobram dentro de um `Card` a 375 px, e os campos lado a lado já usam `flex-wrap` ou `grid` com `md:`, então já viram coluna no celular.

**A ordem dos blocos no detalhe do negócio ficou como estava, por decisão.** No celular as duas colunas do `lg:grid-cols-[340px_1fr]` empilham na ordem do HTML: **Dados → Tarefas → Produtos → Premissas → Propostas → Campos → Histórico de etapas**. Isso já é "informação-chave antes do histórico": os dados do negócio abrem e o histórico fecha. Foi considerado subir Tarefas para antes de Dados, com o argumento de que "o que eu faço agora" vale mais que "o que isto é" — e rejeitado por dois motivos: o card de destaque no topo já avisa "Sem tarefa em aberto" quando é o caso, e trocar a ordem no celular faria a mesma página ter duas leituras diferentes conforme a largura, o que a heurística 4 desaconselha. Se o time quiser Tarefas primeiro, vale para as duas larguras, e aí é decisão de produto sobre a tela.

## Heurísticas de Nielsen e leis de UX

Passagem feita sobre as telas acima. **Nada aqui muda regra de negócio**: o que exigiria isso está marcado como sugestão para outra rodada.

### Corrigido na ADM-74

| Princípio | Onde doía | O que mudou |
|---|---|---|
| **1 · Visibilidade do estado** | No celular, com a folha de filtros fechada, não dá para saber o que está filtrando | O botão traz a contagem — "Filtros (3)" — e a folha fecha com "Ver resultados". **A contagem do resultado ficou de fora**: ela mora dentro do `Suspense` da tabela, e levá-la até a barra exigiria uma segunda consulta a cada mudança de filtro |
| **4 · Consistência** | Três telas colapsavam os filtros, nove não; três listas de Configurações usavam grade em vez de lista | Um padrão só de filtro e um só de lista, em todas |
| **7 · Flexibilidade e eficiência** | Ordenar só existia no computador | Seletor de ordenação no celular, lendo as mesmas chaves |
| **8 · Estética e design minimalista** | Parágrafo da RAP e faixa de recados consumiam a dobra; o resumo do painel era uma frase corrida | Explicação atrás do "i"; um recado à vista no celular; o resumo virou três números |
| **10 · Ajuda e documentação** | Explicação só em `title=`, que no dedo não abre | `Explicacao`, botão "i" com folha de baixo |
| **Fitts** | "⋯" de 28 px no cartão do funil; X de recado de 28 px; marcador da fila do dia com a caixinha nativa de ~13 px; quatro ações do painel em 36 px | Todos a 44 px no celular, voltando a 28 ou 36 no computador |
| **Hick-Hyman** | Tarefas mostrava 4 seletores e ~12 etiquetas de uma vez | Tudo atrás de um botão, aberto por escolha |
| **Doherty** | A lista começava fora da tela: a primeira coisa a fazer era rolar | A lista volta para a dobra |
| **Jakob** | Menu suspenso cortado e filtro empilhado não se parecem com nenhum app de celular | Folha de baixo, que é o padrão que o sistema operacional usa |
| **Miller** | A faixa de números do negócio variava de posição conforme o tamanho do valor | Grade de 2 colunas, posição fixa |

### Sugestões para outra rodada

Não entraram porque mudam regra, escopo ou dado, e a ADM-74 é ajuste de interface.

1. **Hoje no celular merece uma ordem própria.** Hoje a ordem dos blocos é a mesma do computador. No dedo, "o que eu prometi fazer" provavelmente vale mais que "o que a empresa está dizendo". Mudar isso é decisão de produto sobre a tela Hoje, não de layout.
2. **Tabela de Negócios tem 14 colunas.** No computador já pede rolagem horizontal. Vale perguntar quais colunas o time realmente usa, ou dar escolha de colunas. É escopo de funcionalidade.
3. **Ordenação no celular começa sem indicação de qual é a ordem padrão.** Mostrar "ordenado por Previsão" ao lado da lista ajudaria (heurística 1), mas acrescenta uma linha na dobra; vale medir antes.
4. **Dica da RAP nos valores repetidos que sobraram.** O cartão do kanban no celular ganhou o "i"; a linha de tarefa, o bloco de produtos e o bloco de propostas seguem só no `title`. Se o time quiser a explicação em todo lugar no celular, vale decidir antes se um botão por linha de lista ajuda ou vira ruído — a alternativa é o rótulo da coluna ser o único lugar que explica, e aí a lista em cartões precisa de um cabeçalho que hoje não tem.
5. **Exportar Excel no celular abre download no navegador do aparelho.** Funciona, mas ninguém abre planilha no celular. Vale decidir se o botão some no celular ou vira "mandar por e-mail".
6. **Filtro por data no celular** usa `<input type="date">` nativo, que no iOS abre uma roleta estreita. Um seletor de período ("últimos 7 dias", "este mês") resolveria melhor, mas é desenho novo.
