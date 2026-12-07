import { readFileSync } from "node:fs";
import type { NextConfig } from "next";

/**
 * A etiqueta de versão da barra lateral precisa destes quatro valores no
 * navegador, e nenhum deles existe em tempo de execução: a versão vem do
 * package.json, e o commit, a branch e o ambiente são variáveis de sistema
 * da Vercel, que só existem durante o build.
 *
 * O `env` do Next é o que embute valor de build no pacote do cliente. Os
 * nomes saem com `NEXT_PUBLIC_` por costume do projeto: é assim que se
 * reconhece, aqui, o que pode aparecer no navegador.
 */
const { version } = JSON.parse(readFileSync("./package.json", "utf8")) as {
  version: string;
};

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_VERSAO: version,
    NEXT_PUBLIC_COMMIT: process.env.VERCEL_GIT_COMMIT_SHA ?? "",
    NEXT_PUBLIC_BRANCH: process.env.VERCEL_GIT_COMMIT_REF ?? "",
    // Vazio quer dizer que não é build da Vercel, ou seja, máquina local.
    NEXT_PUBLIC_VERCEL_ENV: process.env.VERCEL_ENV ?? "",
    NEXT_PUBLIC_BUILD_EM: new Date().toISOString(),
  },
  // Cache Components fica desligado: o tema vem de um cookie lido no layout raiz
  // e, depois do login, toda rota é dinâmica por usuário. Com tudo dinâmico o
  // modo só adicionaria Suspense sem ganho.
  cacheComponents: false,

  /**
   * Marca que esta app adota o upgrade de segurança assistido (ADM-70). É o
   * `next upgrade --agent=security` que pede, e serve para o Next saber que
   * a atualização por advisory já é acompanhada aqui.
   */
  experimental: {
    agentUpgrade: "security",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
