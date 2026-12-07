import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Ação de servidor recebe (estadoAnterior, formData) por contrato do
      // useActionState, mesmo quando não usa os dois. O prefixo _ marca isso.
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  globalIgnores([
    // Padrão do eslint-config-next.
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Handoff de design: material de referência, não é código do app.
    "docs/**",
    // A Edge Function roda em Deno, com outras globais e import por URL. O que
    // ela compartilha com o app está coberto pelos testes do node.
    "supabase/functions/**",
    // O portal molPay é um build pronto, publicado pelo molpay-app (ADM-58).
    // É pacote minificado de outro repositório, não código deste: lintá-lo
    // só rende ruído sobre código que ninguém edita aqui.
    "public/molpay-demo/**",
  ]),
]);

export default eslintConfig;
