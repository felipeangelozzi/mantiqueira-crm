import type { MetadataRoute } from "next";

/**
 * Manifesto do app (ADM-42). O sistema abre no celular todo dia, e com ele o
 * atalho na tela de início fica com o ícone e as cores da marca em vez do
 * recorte branco padrão do navegador.
 *
 * As cores são as do tema escuro, que é o padrão do Design System: a tela de
 * abertura não pode piscar branco antes de o app carregar.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CRM Mantiqueira",
    short_name: "Mantiqueira",
    description:
      "CRM da Mantiqueira Estética Tech: clínicas, negócios, tarefas e a tela Hoje.",
    // `id` fixo: sem ele a identidade do app seria o `start_url`, e mudar
    // "/hoje" um dia criaria um app novo em vez de atualizar este. `scope`
    // em "/" para o app cobrir o sistema inteiro, não só a tela Hoje.
    id: "/",
    scope: "/",
    start_url: "/hoje",
    display: "standalone",
    lang: "pt-BR",
    theme_color: "#12192B",
    background_color: "#12192B",
    // O Chrome exige um 192 e um 512 "any" para oferecer a instalação, e o
    // "maskable" é o que o Android recorta sem comer a marca. Gerados por
    // scripts/gerar-icones.mjs a partir de src/app/icon.png.
    icons: [
      {
        src: "/icones/icone-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icones/icone-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icones/icone-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
