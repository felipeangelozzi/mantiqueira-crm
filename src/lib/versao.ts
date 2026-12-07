/**
 * Que versão está no ar, e em qual ambiente.
 *
 * Os quatro valores entram no pacote durante o build, pelo `env` do
 * `next.config.ts`: a versão vem do package.json, e o commit, a branch e o
 * ambiente são variáveis de sistema da Vercel. Em tempo de execução nada
 * disso existe, então tudo aqui é leitura do que já foi embutido.
 *
 * A função de mapeamento é pura e separada da leitura do ambiente, para o
 * teste alcançar a regra sem mexer em `process.env`.
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { formatarDataHora } from "./datas.ts";

export type Ambiente = "PROD" | "HML" | "DEV";

/** O dono do repositório, para montar o link do commit. */
export const REPOSITORIO = "felipeangelozzi/orbita-admin";

/**
 * O ambiente, pela branch do build.
 *
 * `main` publica em produção e `hml` em homologação: é o que `docs/FLUXO.md`
 * combina, e é o que a Vercel segue. Qualquer outra branch é prévia de PR, e
 * prévia não é ambiente: vale DEV, como a máquina local.
 *
 * Sem Vercel não há build de ambiente nenhum, então a branch não importa:
 * rodar `next dev` na `main` continua sendo DEV.
 */
export function ambienteDaBranch(
  branch: string | null | undefined,
  naVercel: boolean,
): Ambiente {
  if (!naVercel) return "DEV";

  const nome = (branch ?? "").trim().toLowerCase();
  if (nome === "main") return "PROD";
  if (nome === "hml") return "HML";
  return "DEV";
}

export interface InfoDaVersao {
  versao: string;
  ambiente: Ambiente;
  /** SHA completo, ou vazio fora da Vercel. */
  commit: string;
  /** Os 7 primeiros caracteres, que é como o GitHub mostra. */
  commitCurto: string;
  branch: string;
  /** Quando o build rodou, em ISO. Vazio quando não há build. */
  buildEm: string;
}

export function versaoAtual(): InfoDaVersao {
  const commit = (process.env.NEXT_PUBLIC_COMMIT ?? "").trim();
  const branch = (process.env.NEXT_PUBLIC_BRANCH ?? "").trim();
  const naVercel = (process.env.NEXT_PUBLIC_VERCEL_ENV ?? "").trim().length > 0;

  return {
    versao: (process.env.NEXT_PUBLIC_VERSAO ?? "").trim() || "0.0.0",
    ambiente: ambienteDaBranch(branch, naVercel),
    commit,
    commitCurto: commit.slice(0, 7),
    branch,
    buildEm: (process.env.NEXT_PUBLIC_BUILD_EM ?? "").trim(),
  };
}

/** O endereço do commit no GitHub. Vazio quando não há commit. */
export function urlDoCommit(commit: string): string {
  const sha = commit.trim();
  return sha ? `https://github.com/${REPOSITORIO}/commit/${sha}` : "";
}

/**
 * O que a dica do mouse mostra: branch, SHA inteiro e a hora do build no
 * fuso de São Paulo, que é o fuso de quem lê.
 */
export function detalheDaVersao(info: InfoDaVersao): string {
  const partes: string[] = [];
  if (info.branch) partes.push(`Branch: ${info.branch}`);
  if (info.commit) partes.push(`Commit: ${info.commit}`);
  if (info.buildEm) partes.push(`Build: ${formatarDataHora(info.buildEm)}`);
  return partes.length ? partes.join("\n") : "Rodando fora da Vercel.";
}

/** Uma linha só, para o MCP e para qualquer lugar sem espaço de sobra. */
export function resumoDaVersao(info: InfoDaVersao): string {
  const commit = info.commitCurto ? ` · ${info.commitCurto}` : "";
  return `${info.ambiente} · v${info.versao}${commit}`;
}
