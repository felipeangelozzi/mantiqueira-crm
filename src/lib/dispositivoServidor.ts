import "server-only";
import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import {
  COOKIE_DISPOSITIVO,
  COOKIE_DISPOSITIVO_ID,
  nomeDoAparelho,
  opcoesDoCookie,
} from "@/lib/dispositivo";

/** 32 bytes aleatórios em base64url. */
export function novoToken() {
  return randomBytes(32).toString("base64url");
}

/** Token do aparelho desta requisição, ou null se o cookie ainda não existe. */
export async function tokenDoDispositivo(): Promise<string | null> {
  const armazem = await cookies();
  return armazem.get(COOKIE_DISPOSITIVO)?.value ?? null;
}

/**
 * Grava o cookie. Só funciona em server action ou rota: componente de
 * servidor não pode escrever cookie.
 */
export async function gravarCookieDispositivo(token: string) {
  const armazem = await cookies();
  armazem.set(COOKIE_DISPOSITIVO, token, opcoesDoCookie());
}

/**
 * Garante que existe um token e devolve ele. Sair da conta não apaga o
 * cookie: o aparelho continua aprovado para o próximo login.
 */
export async function garantirTokenDoDispositivo(): Promise<string> {
  const atual = await tokenDoDispositivo();
  if (atual) return atual;

  const token = novoToken();
  await gravarCookieDispositivo(token);
  return token;
}

/** Id do aparelho atual, para a lista marcar "Este aparelho". */
export async function idDoDispositivo(): Promise<string | null> {
  const armazem = await cookies();
  return armazem.get(COOKIE_DISPOSITIVO_ID)?.value ?? null;
}

export async function gravarIdDoDispositivo(id: string) {
  const armazem = await cookies();
  armazem.set(COOKIE_DISPOSITIVO_ID, id, { ...opcoesDoCookie(), httpOnly: false });
}

export async function apagarCookieDispositivo() {
  const armazem = await cookies();
  armazem.delete(COOKIE_DISPOSITIVO);
  armazem.delete(COOKIE_DISPOSITIVO_ID);
}

/** User agent desta requisição. */
export async function userAgentAtual(): Promise<string> {
  return (await headers()).get("user-agent") ?? "";
}

/** Nome sugerido para o aparelho desta requisição. */
export async function nomeSugerido(): Promise<string> {
  return nomeDoAparelho(await userAgentAtual());
}
