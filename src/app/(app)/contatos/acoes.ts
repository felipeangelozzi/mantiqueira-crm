"use server";

import { revalidatePath } from "next/cache";
import { empresaDuplicada, normalizarEmail, type Duplicado } from "@/lib/cadastros";
import { contatoComEmail } from "@/lib/consultas/contatos";
import { empresasParecidas } from "@/lib/consultas/empresas";
import { emailValido } from "@/lib/validadores";
import * as operacao from "@/lib/operacoes/cadastros";

/**
 * As ações de cadastro de contato e de empresa.
 *
 * Desde a etapa 3 do ADM-52 o miolo mora em `src/lib/operacoes/cadastros.ts`,
 * que a tela e o MCP chamam igual. Aqui fica o que é só da tela: recarregar
 * as páginas e as buscas de repetido, que avisam sem travar.
 */

export interface EstadoCadastro {
  erro?: string;
  ok?: boolean;
  /** Id do registro criado ou salvo, para a tela abrir o detalhe. */
  id?: string;
  /** Nome, para o formulário de negócio já mostrar quem foi escolhido. */
  nome?: string;
}

export type { ContatoDigitado, EmpresaDigitada } from "@/lib/cadastros";
type ContatoDigitado = import("@/lib/cadastros").ContatoDigitado;
type EmpresaDigitada = import("@/lib/cadastros").EmpresaDigitada;

function atualizarTelas(contatoId?: string, empresaId?: string | null) {
  revalidatePath("/contatos");
  if (contatoId) revalidatePath(`/contatos/${contatoId}`);
  if (empresaId) revalidatePath(`/empresas/${empresaId}`);
}

function atualizarEmpresa(id?: string) {
  revalidatePath("/empresas");
  if (id) revalidatePath(`/empresas/${id}`);
}

export async function criarContato(dados: ContatoDigitado): Promise<EstadoCadastro> {
  const feito = await operacao.criarContato(dados);
  if (feito.ok) atualizarTelas(feito.id, feito.empresaId);
  return { erro: feito.erro, ok: feito.ok, id: feito.id, nome: feito.nome };
}

export async function salvarContato(
  id: string,
  dados: ContatoDigitado,
): Promise<EstadoCadastro> {
  const feito = await operacao.salvarContato(id, dados);
  if (feito.ok) atualizarTelas(id, feito.empresaId);
  return { erro: feito.erro, ok: feito.ok, id: feito.id };
}

/**
 * Procura contato com o mesmo e-mail enquanto a pessoa digita. Devolve o
 * achado para a tela avisar com link, sem travar o salvamento: contato
 * repetido acontece, e quem decide é quem está cadastrando.
 */
export async function procurarContatoRepetido(
  email: string,
  ignorar?: string,
): Promise<{ id: string; nome: string } | null> {
  if (!emailValido(normalizarEmail(email))) return null;
  return contatoComEmail(email, ignorar);
}

/* -------------------------------------------------------------- Empresa */

export async function criarEmpresa(dados: EmpresaDigitada): Promise<EstadoCadastro> {
  const feito = await operacao.criarEmpresa(dados);
  if (feito.ok) atualizarEmpresa(feito.id);
  return { erro: feito.erro, ok: feito.ok, id: feito.id, nome: feito.nome };
}

export async function salvarEmpresa(
  id: string,
  dados: EmpresaDigitada,
): Promise<EstadoCadastro> {
  const feito = await operacao.salvarEmpresa(id, dados);
  if (feito.ok) atualizarEmpresa(id);
  return { erro: feito.erro, ok: feito.ok, id: feito.id, nome: feito.nome };
}

/**
 * Empresa repetida por CNPJ ou por domínio do site. O banco reduz o que vem,
 * e `empresaDuplicada`, que é pura e testada, decide qual apontar.
 */
export async function procurarEmpresaRepetida(
  cnpj: string,
  site: string,
  ignorar?: string,
): Promise<Duplicado | null> {
  const candidatas = await empresasParecidas(cnpj, site, ignorar);
  return empresaDuplicada({ cnpj, site }, candidatas);
}

/* ----------------------------------------------------------- Logo */

export interface EstadoLogo {
  erro?: string;
  ok?: boolean;
  /** Caminho novo no bucket, para o formulário mostrar o logo sem recarregar. */
  logoPath?: string | null;
}

/**
 * Sobe o logo da empresa. O arquivo vem do formulário; o resto é da
 * operação, que o MCP também usa.
 */
export async function enviarLogo(
  empresaId: string,
  dados: FormData,
): Promise<EstadoLogo> {
  const arquivo = dados.get("logo");
  if (!(arquivo instanceof File) || !arquivo.size) {
    return { erro: "Escolha uma imagem para o logo." };
  }

  const feito = await operacao.definirLogoDaEmpresa(empresaId, {
    tipo: arquivo.type,
    tamanho: arquivo.size,
    conteudo: arquivo,
  });

  if (feito.ok) atualizarEmpresa(empresaId);
  return { erro: feito.erro, ok: feito.ok, logoPath: feito.logoPath };
}

export async function removerLogo(empresaId: string): Promise<EstadoLogo> {
  const feito = await operacao.removerLogoDaEmpresa(empresaId);
  if (feito.ok) atualizarEmpresa(empresaId);
  return { erro: feito.erro, ok: feito.ok, logoPath: null };
}
