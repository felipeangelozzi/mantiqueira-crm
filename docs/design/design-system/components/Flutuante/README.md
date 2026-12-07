# Flutuante (Menu, Popover, FolhaInferior, Explicacao)

Tudo que flutua por cima da tela: menu de ações, seletor de filtro, explicação de um número. Um componente só, em `src/components/ui/Flutuante.tsx`, com a folha de baixo em `src/components/ui/FolhaInferior.tsx` e o botão "i" em `src/components/ui/Explicacao.tsx`.

Nasceu na ADM-74. Antes, cada tela desenhava o seu: uma `div absolute top-[calc(100%+6px)]` dentro do bloco do botão, mais um `button fixed inset-0` para fechar. O `Card`, os contêineres das tabelas, a `Paginacao` e o `Kanban` usam `overflow-hidden` pelos cantos arredondados, e recortavam o menu. No detalhe do negócio, o "Mover para…" perdia as etapas de baixo e não dava para clicar nelas.

## Regras

- **Proibido `div absolute` dentro de bloco com `overflow-hidden`.** Todo menu suspenso, seletor de filtro ou conteúdo flutuante usa este componente. O painel é desenhado num portal, em `position: fixed`, fora de qualquer recorte.
- **`Menu`** é lista de ações; **`Popover`** é conteúdo livre (é o que os filtros usam, onde marcar uma opção não fecha o painel); **`Explicacao`** é o botão "i" com o texto de um número.
- **Posicionamento**: `offset(6)`, `flip` (abre para cima quando falta espaço embaixo), `shift({ padding: 8 })` (nunca sai pela lateral), `size` limitando a altura ao espaço livre com rolagem dentro. `autoUpdate` reposiciona no scroll e no resize.
- **Fechar**: Esc, clique fora e, no `Menu`, escolher um item. O foco sempre volta ao botão que abriu.
- **Teclado**: setas andam pelos itens do `Menu`, Enter escolhe. `aria-haspopup` e `aria-expanded` saem do próprio gatilho.
- **Abaixo de 768 px vira folha de baixo** (`FolhaInferior`), no visual da folha "Mais" da barra inferior: véu, `raio-painel` nos cantos de cima, título no topo com botão de fechar, itens de 44 px (`altura-toque`), `max-h-[85dvh]` e padding de baixo somando `env(safe-area-inset-bottom)`.
- **Título da folha**: é o rótulo do gatilho, em `rotulo` (12 em caixa alta), **sem as reticências** — "Mover para…" vira "MOVER PARA". As reticências ficam no botão, onde anunciam que algo vai abrir. O `aria-label` do painel mantém o rótulo inteiro.
- **Na folha o painel é `role="dialog"`**, não `role="menu"`: ele carrega o cabeçalho com o botão de fechar, e um botão que não é item dentro de um menu é ARIA inválida.
- **Seletor de filtro não tem botão "Pronto".** A escolha já aplica o filtro, e "Pronto" prometeria uma confirmação que não existe. Sai pelo X, pelo toque fora e por Esc. A folha "Filtros" da tela inteira é outra coisa: essa tem "Ver resultados (n)", porque ali a pessoa junta vários filtros antes de olhar o resultado.
- **Camadas** saem do `tokens.css`, nunca de um número escolhido no olho: `--camada-folha-mais` (40, a folha "Mais", que fica sob a barra inferior), `--camada-barra` (50), `--camada-flutuante` (60) e `--camada-modal` (70). As classes estão em `src/styles/orbita-utilidades.css`.
- **Visual do painel no computador**: `raio-card`, borda `linha`, fundo `superficie`, `p-1.5` e `sombra-flutuante`.

## Dica ou Explicacao?

Duas coisas diferentes, decidido em 16/11/2026 (ADM-74):

| | `Dica` | `Explicacao` |
|---|---|---|
| Para quê | Repetir o **nome** de um botão só com ícone | Dar o **significado** de um número ou rótulo |
| Como abre | Hover e foco do teclado | Clique ou toque no botão "i" |
| No celular | **Não aparece** (não existe hover no dedo) | Folha de baixo |
| Exige | `aria-label` no botão, que é o rótulo de verdade | nada, o texto é o conteúdo |

A regra: se o balão some no celular e nada se perde, é `Dica`. Se some e a informação some junto, é `Explicacao`.

## Onde conferir

`/dev/componentes`, seção **Flutuante**: dentro de um `Card` com `overflow-hidden`, encostado na borda direita, com 15 itens rolando dentro e encostado na borda de baixo abrindo para cima. Estreitar a janela abaixo de 768 px troca os quatro para folha de baixo.
