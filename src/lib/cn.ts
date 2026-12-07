import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** Cores do tema (src/styles/tailwind-tema.css). */
const CORES = [
  "fundo",
  "superficie",
  "superficie-2",
  "linha",
  "texto",
  "texto-2",
  "texto-suave",
  "texto-sobre-acento",
  "acento",
  "acento-fundo",
  "tag-fundo",
  "tag-texto",
  "sucesso",
  "sucesso-fundo",
  "atencao",
  "atencao-fundo",
  "erro",
  "erro-fundo",
  "azul-orbita",
  "azul-noturno",
  "espaco-profundo",
  "branco-estelar",
] as const;

const RAIOS = ["controle", "card", "painel"] as const;
const SOMBRAS = ["destaque", "flutuante"] as const;
const ALTURAS = ["controle", "toque", "linha"] as const;
/** Camadas do tokens.css (src/styles/orbita-utilidades.css). */
const CAMADAS = [
  "folha-mais",
  "barra",
  "flutuante",
  "modal",
  "modal-acima",
  "modal-topo",
] as const;

/**
 * O tailwind-merge não enxerga o tema do Tailwind v4, então os nomes da Órbita
 * precisam entrar nos grupos certos. Sem isso, `cn("bg-superficie", "bg-fundo")`
 * deixaria as duas classes e a ordem no CSS decidiria.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "bg-color": [{ bg: [...CORES] }],
      "bg-image": ["bg-orbita"],
      "text-color": [{ text: [...CORES] }],
      "border-color": [{ border: [...CORES] }],
      "outline-color": [{ outline: [...CORES] }],
      "ring-color": [{ ring: [...CORES] }],
      rounded: [{ rounded: [...RAIOS] }],
      "shadow-color": [],
      shadow: [{ shadow: [...SOMBRAS] }],
      h: [{ h: [...ALTURAS] }],
      w: [{ w: [...ALTURAS] }],
      z: [{ z: [...CAMADAS] }],
    },
  },
});

/** Junta classes do Tailwind resolvendo conflitos. */
export function cn(...valores: ClassValue[]) {
  return twMerge(clsx(valores));
}
