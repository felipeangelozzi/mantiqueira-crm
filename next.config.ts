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

  /**
   * O portal molPay (ADM-58) é um site estático em `public/molpay-demo/`, com
   * três rotas e nenhum router: `/molpay-demo/`, `/molpay-demo/pos` e
   * `/molpay-demo/admin`. As duas últimas não são arquivo, e um servidor de
   * arquivos devolveria 404 nelas.
   *
   * `fallback` é o estágio certo: ele roda depois dos arquivos de `public/` e
   * depois das rotas dinâmicas, antes do 404. Assim, arquivo que existe
   * continua sendo servido como arquivo, e só o que sobra vira o index.html.
   *
   * O `([^.]*)` é o que separa rota de arquivo: um caminho com ponto é um
   * pedido de arquivo, e pedir um arquivo que não existe tem de dar 404, não
   * o HTML do portal. Sem isso, `/molpay-demo/assets/nao-existe.js` voltaria
   * 200 com o index.html, e o navegador tentaria executar HTML como módulo.
   */
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      fallback: [
        { source: "/molpay-demo", destination: "/molpay-demo/index.html" },
        {
          source: "/molpay-demo/:caminho([^.]*)",
          destination: "/molpay-demo/index.html",
        },
      ],
    };
  },

  /**
   * Os nomes dos assets do portal têm hash do conteúdo, então o arquivo
   * daquele nome nunca muda: cache de um ano e imutável. A publicação de um
   * portal novo troca os nomes, e o navegador busca os novos sozinho.
   *
   * O index.html fica de fora de propósito: é ele que aponta para os assets, e
   * guardá-lo congelaria o portal na versão antiga depois de um deploy.
   */
  async headers() {
    return [
      {
        source: "/molpay-demo/assets/:arquivo*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
};

export default nextConfig;
