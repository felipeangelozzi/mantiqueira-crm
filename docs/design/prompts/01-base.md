# Prompt 01 · Base visual do Sistema Órbita

Cole o texto abaixo no Claude Code, na raiz do repositório `sistema-orbita`, com a pasta `docs/design/` já copiada para dentro dele.

---

Você vai montar a base visual do Sistema Órbita, o CRM interno da Órbita Solutions. Ainda não é para construir telas de negócio, só a fundação que todas as telas vão usar.

## Contexto

- Stack: Next.js (App Router, TypeScript), Tailwind CSS, Supabase (o banco já existe e não faz parte desta etapa).
- Toda a referência de design está em `docs/design/`. Leia primeiro `docs/design/HANDOFF.md`, depois `docs/design/componentes/README.md` e `docs/design/componentes/index.d.ts`. Use `docs/design/marca/MARCA.md` para qualquer dúvida de marca ou texto.
- Os tokens estão em `docs/design/tokens/tokens.css` (variáveis dos dois temas) e o mapeamento para o Tailwind v4 em `docs/design/tokens/tailwind-tema.css`.
- O código de referência dos componentes está em `docs/design/componentes/bundle.js` e `bundle.css` (React com createElement e classes `ob-*`). Ele mostra o comportamento e a aparência certos. Não importe esses arquivos no app: reescreva cada componente em TSX com Tailwind.
- O Design System completo está em `docs/design/design-system/`. A vitrine `docs/design/design-system/index.html` mostra todos os componentes funcionando: é o alvo visual da página `/dev/componentes`.
- As imagens de referência estão em `docs/design/telas/png/`. `Componentes.png` e `Estados.png` mostram os componentes e os estados.

## Passo 0 · Projeto

Se o repositório ainda não tiver um app Next.js, crie com `create-next-app` usando: TypeScript, ESLint, Tailwind, App Router, pasta `src/`, alias `@/*`. Se já existir, use o que está lá e não recrie nada.

Descubra a versão do Tailwind instalada. Em v4, use `tailwind-tema.css` como está. Em v3, leve os mesmos pares de `@theme inline` para `theme.extend` no `tailwind.config` e crie a utilidade `bg-orbita` como plugin ou classe em `@layer utilities`.

## Passo 1 · Tokens, tema e fonte

1. Copie `docs/design/tokens/tokens.css` e `docs/design/tokens/tailwind-tema.css` para `src/styles/`. Importe no `src/app/globals.css` nesta ordem: Tailwind, `tokens.css`, `tailwind-tema.css`. Remova os estilos de exemplo que o create-next-app colocou.
2. No `body`: `bg-fundo text-texto font-sans antialiased`, tamanho base 14px e line-height 1.45.
3. Fonte Inter com `next/font/google`, pesos 300, 400, 600 e 700, subset latin, variável CSS `--font-inter`, aplicada no `<html>`.
4. Tema: `<html lang="pt-BR" data-theme="escuro">` por padrão. Crie `src/components/ui/AlternarTema.tsx`, um botão só com ícone (`aria-label="Alternar tema claro e escuro"`) que troca entre `escuro` e `claro`, guarda a escolha num cookie `tema` e a aplica no carregamento sem piscar. Leia o cookie no layout do servidor para já renderizar o `data-theme` certo.
5. Copie `docs/design/marca/logos/` para `public/marca/`. Metadados: título "Sistema Órbita", ícone `public/marca/simbolo-app.png`.

## Passo 2 · Componentes em `src/components/ui/`

Crie um arquivo por componente, com os nomes e as props de `docs/design/componentes/index.d.ts`, e um `index.ts` que exporta todos:

Button, Icone, Tag, StatusBadge, EmailQualityBadge, ToqueMeter, Card, KpiCard, Banner, EmptyState, TextField, SearchField, Segmented, Switch, Avatar.

Regras:
- Só classes do tema (`bg-superficie`, `border-linha`, `text-texto-suave`, `text-acento`, `bg-orbita`, `rounded-card`, `rounded-controle`...). Nenhum hexadecimal dentro de componente.
- Use `clsx` ou `tailwind-merge` para compor classes e aceite `className` em todos.
- `Icone`: use `lucide-react` e mapeie os nomes do `index.d.ts` (mais → Plus, check → Check, pausa → Pause, busca → Search, alerta → TriangleAlert, relogio → Clock, info → Info, enviar → Send, externo → ExternalLink, fechar → X, seta → ChevronDown, email → Mail, responder → Reply, bloqueio → Ban). Traço 1,8.
- `Button`: variantes primario (`bg-orbita text-texto-sobre-acento`), secundario, fantasma, perigo; tamanho padrão 36 px e `toque` 44 px; `active:scale-[0.97]`; foco com `outline-2 outline-acento outline-offset-2`; com `href`, renderiza `next/link`.
- `StatusBadge` e `EmailQualityBadge`: tabelas de valor → rótulo → tom iguais às do `README.md` dos componentes. Coloque os rótulos em `src/lib/rotulos.ts`, com todos os mapas da seção "Rótulos dos valores do banco" do `HANDOFF.md`, e exporte os tipos dos valores.
- `KpiCard`: barra de progresso com `role="progressbar"`. `Segmented` e `Switch` funcionam controlados e não controlados.
- Componentes interativos com `"use client"`; os outros ficam como componentes de servidor.

## Passo 3 · Página de conferência

Crie `src/app/dev/componentes/page.tsx` mostrando todos os componentes com os mesmos exemplos dos `preview.html` descritos no `README.md` dos componentes e na imagem `docs/design/telas/png/Componentes.png`, mais o `AlternarTema` no topo. Essa página é só para desenvolvimento.

## Critérios de pronto

- `npm run build` e `npm run lint` passam sem erro.
- `/dev/componentes` mostra os 15 componentes nos dois temas, com o visual das imagens de referência: fundo Espaço Profundo, cards em Superfície com borda Linha de Órbita, um único azul, botão principal com gradiente e texto escuro.
- Nenhuma cor em hexadecimal fora de `src/styles/`.
- Textos em português do Brasil, sem travessões.

Ao terminar, faça um commit com a mensagem "Base visual do Sistema Órbita: tokens, temas e componentes" e me mostre um resumo do que foi criado, com a lista de arquivos e qualquer decisão que você precisou tomar.
