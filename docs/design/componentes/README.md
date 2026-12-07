# Componentes de referência

Guia de uso dos 15 componentes do Design System. O código de referência está em bundle.js e bundle.css nesta pasta (React 18 com createElement, classes ob-*). Reescreva em TSX + Tailwind mantendo nomes, props e comportamento. Tipos em index.d.ts.

## Button

Botão de ação da Órbita, com quatro variantes e um tamanho de toque para celular.

## Quando usar

- **primario**: a ação principal da tela, com o Gradiente Órbita (`azul-orbita` para `azul-orbita-fim`). Um por tela. O texto é `texto-sobre-acento` (Espaço Profundo), porque branco sobre esse azul fica abaixo de 4,5:1.
- **secundario**: o padrão para todo o resto. Fundo `superficie`, borda `linha`.
- **fantasma**: ação de texto em `acento`, como "Ver fila completa".
- **perigo**: cancelar inscrição, remover, descadastrar manualmente. Texto em `erro`, nunca fundo vermelho cheio.

## Regras

- Rótulo é um verbo curto que diz o que acontece: "Inscrever contatos", "Reconectar Gmail". Sem "Clique aqui".
- `tamanho="toque"` (44px) em toda tela de celular.
- Botão só com ícone exige `aria-label`.
- Ao pressionar, encolhe para 97%. Foco visível com contorno `acento`.
- Desativado só quando a ação é impossível, e a tela diz por quê (por exemplo, "Limite de hoje atingido").

## O que o consumidor fornece

O texto, o `onClick` ou o `href`. O componente cuida de cor, altura, raio (`raio-controle`) e foco.


## Icone

Conjunto pequeno de ícones de traço usados nos componentes, sempre na cor do texto ao redor.

## Regras

- Traço de 1,8 (2 a 2,6 dentro de botões principais e selos pequenos), cantos arredondados, sem preenchimento.
- Tamanhos: 15 em botões, 16 em linhas, 18 em faixas de aviso, 20 em estados vazios.
- Ícone acompanha texto. Ícone sozinho só em botão com `aria-label`.
- Nunca emoji como ícone.
- Nomes disponíveis: mais, check, pausa, busca, alerta, relogio, info, enviar, externo, fechar, seta, email, responder, bloqueio. Para um ícone novo, siga o mesmo traço (grade de 24, estilo Lucide).


## Tag

Etiqueta da marca para categorizar: fundo `tag-fundo` (Azul Noturno), borda `acento`, cantos totalmente arredondados.

## Quando usar

- Categorias que não mudam com o tempo: lote, segmento, cidade, frente de atuação, seção de um slide ("01 · Propósito").
- Variante `contorno` para atributos neutros, como o papel do contato (Fornecedor ou Revenda).

## Quando não usar

- Para estado que muda (ativa, pausada, erro): use `StatusBadge`.
- Mais de quatro tags lado a lado. Se precisar, a informação é dado de tabela, não etiqueta.


## StatusBadge

Selo de estado com ponto e cor semântica discreta, ligado aos valores do campo `inscricoes.status`.

## Mapa de status

| status | rótulo | tom |
|---|---|---|
| ativa | Ativa | acento |
| pausada | Pausada | atencao |
| respondeu | Respondeu | sucesso |
| concluida | Concluída | neutro |
| cancelada | Cancelada | neutro |
| descadastrou | Descadastrou | erro |
| erro | Erro | erro |
| agendado | Agendado | acento (fila do dia) |
| enviado | Enviado | neutro (fila do dia) |

## Regras

- Verde só para "respondeu" e o que é bom de verdade. Âmbar para pausa e alerta. Vermelho para erro e descadastro.
- Sempre com texto. A cor nunca carrega o significado sozinha.
- Para um selo livre, passe `tom` e o texto como filho.
- Nunca use o Gradiente OrbitaLab em status.


## EmailQualityBadge

Selo da qualidade do e-mail de um contato, ligado aos valores do campo `contatos.qualidade_email`.

| valor | rótulo | tom | significa |
|---|---|---|---|
| nominal_validado | Nominal validado (com check) | sucesso | caixa de uma pessoa, verificada |
| nominal | Nominal | acento | caixa de uma pessoa, sem verificação |
| generico | Genérico | atencao | contato@, financeiro@, sac@ |
| sem_email | Sem e-mail | erro | só telefone ou WhatsApp |
| nao_avaliado | Não avaliado | contorno tracejado | ainda sem classificação |

## Regras

- Mostre o selo logo abaixo do endereço, na lista e no detalhe.
- Ao inscrever um contato genérico ou não avaliado numa sequência, avise antes de confirmar.
- Lembrete do contexto: muitos "nominais" importados são de outra pessoa da empresa, não do decisor.


## ToqueMeter

Medidor do toque atual da sequência: segmentos preenchidos em `acento` e o texto "2 de 4".

## Regras

- `total` padrão 4, a sequência principal do molPay.
- Use `tom="neutro"` quando a inscrição não está ativa (pausada, concluída, respondeu): mostra até onde foi sem parecer que ainda vai seguir.
- `semTexto` só onde o espaço é muito curto (celular). O texto continua disponível para leitores de tela.


## Card

Superfície que agrupa um assunto: fundo `superficie`, borda `linha`, raio `raio-card` e, quando pede ação, a barra azul no topo.

## Regras

- `destaque` liga a barra (`barra-destaque`, 2px de `acento` no topo). É o "card com barra" do manual. No máximo um por tela, sempre no que exige ação (respostas a tratar, inscrição em sequência).
- Barra no topo, não na esquerda, dentro do sistema.
- Cards não têm sombra. A separação vem da cor da superfície sobre o `fundo`.
- Título em `titulo-secao`. Ação do card (selo, link, botão) no canto direito do topo.
- Tabelas vão dentro de um Card com `semPadding`.


## KpiCard

Contador com rótulo em caixa alta, número grande em `numero` e uma linha de contexto, com barra de progresso opcional.

## Regras

- Só para números que importam na decisão do dia. Na tela Hoje: enviados/limite, respostas da semana, taxa de resposta, próximo envio.
- Número sempre com `tabular-nums` e vírgula decimal ("7,8%").
- O `detalhe` explica de onde vem o número ("Semana · 115 enviados").
- `progresso` de 0 a 1. Use `tom="atencao"` quando o limite diário foi atingido.
- Sem ícones decorativos e sem setas de variação inventadas.


## Banner

Faixa de aviso com ícone, uma frase do que aconteceu, uma linha de contexto e a ação que resolve.

## Tons

- `erro`: algo parou e precisa de você. Ex.: Gmail desconectado. Fica no topo de todas as telas até resolver.
- `atencao`: algo limitou, mas segue sozinho. Ex.: limite diário atingido. Fica no topo da tela Hoje.
- `acento`: informação útil, sem urgência.

## Regras

- Título diz o fato e a consequência em uma frase: "Gmail desconectado. Os envios estão pausados."
- Sempre com a ação que resolve, quando existe uma.
- Nunca dois banners de erro ao mesmo tempo. Junte em um.


## EmptyState

Estado de lista vazia: ícone, título curto, uma frase do que fazer e, quando faz sentido, a ação que tira a tela do vazio.

## Regras

- Título diz o fato: "Nenhum envio para hoje", "Ninguém respondeu hoje".
- O texto explica o próximo passo, sem culpa e sem exclamação.
- Ação só quando existe uma óbvia. Em buscas e filtros, prefira um link "Limpar filtros" no lugar do botão.
- `icone={null}` para a versão compacta dentro de cards pequenos.


## TextField

Campo de texto com rótulo acima, ajuda opcional abaixo e estado de erro.

## Regras

- Rótulo sempre visível, nunca só placeholder.
- Fundo do campo é o `fundo` da página, para destacar dentro de cards.
- Erro diz o que corrigir: "Falta o domínio do e-mail", não "Campo inválido".
- Altura 38px, raio `raio-controle`.


## SearchField

Campo de busca em formato de pílula, com ícone de lupa e rótulo escondido para leitores de tela.

## Regras

- Placeholder diz pelo que dá para buscar: "Buscar por nome ou CNPJ", "Buscar e-mail, domínio ou empresa".
- Fica no início da barra de filtros, antes dos chips.
- Sempre passe `rotulo`.


## Segmented

Controle segmentado em pílula para escolher uma opção entre poucas, com contagem opcional ao lado do rótulo.

## Regras

- De 2 a 5 opções. Mais que isso, use um seletor.
- Opção escolhida com `tag-fundo`. As outras em `texto-suave`.
- Contagem mostra o tamanho de cada recorte ("Agendados 21").
- Funciona controlado (`valor` + `onChange`) ou sozinho (`valorInicial`).


## Switch

Chave de liga e desliga para configurações que valem na hora, como "Só dias úteis" e "Seguir na mesma conversa".

## Regras

- Ligada em `acento`, desligada em `linha`.
- O texto ao lado diz o que fica ligado, não a pergunta.
- Para regras fixas do sistema (a sequência para quando a pessoa responde), não use chave. Mostre como selo e explique que não dá para desligar.
- Sem texto visível, passe `rotulo` para o leitor de tela.


## Avatar

Círculo com as iniciais de uma pessoa, em `tag-fundo` com texto `tag-texto`.

## Regras

- Duas iniciais, do primeiro e do segundo nome.
- 36px em listas e cards, 28px (`sm`) em linhas densas.
- Sem fotos na Fase 1. Para a marca Órbita em redes e WhatsApp, use os avatares em Logos.


