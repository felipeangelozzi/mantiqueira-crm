# CRM Mantiqueira

CRM da Mantiqueira Estética Tech: clínicas, negócios, tarefas, a tela Hoje e a
passagem das oportunidades de equipamentos Cromatic.

Nasceu como cópia do Sistema Órbita (`felipeangelozzi/orbita-admin`, `main` em
195db70, v1.0.22) e segue a mesma base: Next.js 16, Supabase, Tailwind 4 e o
MCP para o Claude operar o CRM. As regras herdadas estão em
`docs/produto/BIBLIA.md`; o que é próprio da Mantiqueira vai sendo registrado
lá à medida que cada fase entra.

## Rodar

```bash
cp .env.example .env.local   # preencha com o projeto Supabase da Mantiqueira
npm ci
npm run dev
```

`npm test`, `npm run lint` e `npx tsc --noEmit` antes de cada PR.

## Marca

Manual da Marca v1 (dezembro de 2026): paleta "Crepúsculo da serra" em
`src/styles/tokens.css` (Noite, Névoa, Índigo, Âmbar e o gradiente só no
símbolo), Inter e JetBrains Mono, logos em `public/marca/`. Os ícones do app
saem de `src/app/icon.png` com `node scripts/gerar-icones.mjs`.
