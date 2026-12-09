/**
 * Regras de cadastro de empresa e contato que não dependem do banco nem da
 * tela: como o formulário vira linha, e o que conta como duplicado.
 *
 * Tudo aqui é função pura, como `negocio.ts` e `campos.ts`, para ser testada
 * sozinha e valer nos dois lados: a tela avisa na hora e a ação de servidor
 * confere de novo, porque a tela pode ser contornada.
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { normalizarCnpj } from "./filtros.ts";
import { cidadeDaCarteira } from "./seletorCidades.ts";
import { SEGMENTO_EMPRESA } from "./rotulos.ts";
import { perfilDoInstagram } from "./raspagem.ts";

/* ----------------------------------------------------------- Duplicados */

/** E-mail comparável: sem espaço e sem maiúscula. */
export function normalizarEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

/**
 * O domínio de um site, sem protocolo, sem "www." e sem caminho.
 * "https://www.Alfa.com.br/contato" vira "alfa.com.br".
 */
export function dominioDoSite(site: string | null | undefined): string {
  const bruto = (site ?? "").trim().toLowerCase();
  if (!bruto) return "";

  const semProtocolo = bruto.replace(/^[a-z]+:\/\//, "");
  const semCaminho = semProtocolo.split(/[/?#]/)[0];
  const semPorta = semCaminho.split(":")[0];
  const semWww = semPorta.replace(/^www\./, "");

  // Sem ponto não é domínio: é texto solto que alguém digitou no campo.
  return semWww.includes(".") ? semWww : "";
}

/** O domínio da parte depois do arroba, para comparar com o site. */
export function dominioDoEmail(email: string | null | undefined): string {
  const limpo = normalizarEmail(email);
  const depois = limpo.split("@")[1] ?? "";
  return dominioDoSite(depois);
}

export function mesmoEmail(a: string | null | undefined, b: string | null | undefined) {
  const um = normalizarEmail(a);
  return !!um && um === normalizarEmail(b);
}

export function mesmoCnpj(a: string | null | undefined, b: string | null | undefined) {
  const um = normalizarCnpj(a ?? "");
  return um.length === 14 && um === normalizarCnpj(b ?? "");
}

export function mesmoDominio(a: string | null | undefined, b: string | null | undefined) {
  const um = dominioDoSite(a);
  return !!um && um === dominioDoSite(b);
}

/** O que a tela mostra quando acha um possível repetido. Nunca trava. */
export interface Duplicado {
  id: string;
  nome: string;
  /** Por que este registro foi apontado, já escrito para a tela. */
  motivo: string;
}

export interface EmpresaComparavel {
  id: string;
  nome: string;
  cnpj?: string | null;
  site?: string | null;
}

/**
 * Empresa repetida: mesmo CNPJ vale mais que mesmo domínio, porque CNPJ é
 * identidade e domínio é indício (duas marcas podem dividir um site).
 */
export function empresaDuplicada(
  nova: { cnpj?: string | null; site?: string | null },
  existentes: readonly EmpresaComparavel[],
): Duplicado | null {
  const porCnpj = existentes.find((e) => mesmoCnpj(e.cnpj, nova.cnpj));
  if (porCnpj) {
    return { id: porCnpj.id, nome: porCnpj.nome, motivo: "o mesmo CNPJ" };
  }

  const porDominio = existentes.find((e) => mesmoDominio(e.site, nova.site));
  if (porDominio) {
    return {
      id: porDominio.id,
      nome: porDominio.nome,
      motivo: `o mesmo site (${dominioDoSite(nova.site)})`,
    };
  }

  return null;
}

/* ------------------------------------------------- Dados do formulário */

/** O que o formulário de contato manda. Tudo texto, como o input devolve. */
export interface ContatoDigitado {
  nome: string;
  sobrenome: string;
  email: string;
  cargo: string;
  telefone: string;
  empresaId: string | null;
  papel: string;
  origem: string;
  qualidade: string;
}

/** A linha de `contatos`, pronta para o insert ou o update. */
export interface ContatoParaGravar {
  nome: string;
  sobrenome: string | null;
  email: string | null;
  cargo: string | null;
  telefone: string | null;
  empresa_id: string | null;
  papel: string;
  origem_consentimento: string;
  qualidade_email: string;
}

/**
 * Campo em branco vira nulo, não string vazia: a busca e os filtros tratam
 * nulo como "não informado", e "" ficaria no meio do caminho.
 *
 * Contato sem e-mail nasce como `sem_email`, independente do que a tela
 * escolheu: é o que `podeInscrever` lê para barrar a inscrição, e deixar
 * "não avaliado" num contato sem e-mail mentiria para a sequência.
 */
export function dadosDoContato(digitado: ContatoDigitado): ContatoParaGravar {
  const email = normalizarEmail(digitado.email);

  return {
    nome: digitado.nome.trim(),
    sobrenome: digitado.sobrenome.trim() || null,
    email: email || null,
    cargo: digitado.cargo.trim() || null,
    telefone: digitado.telefone.trim() || null,
    empresa_id: digitado.empresaId || null,
    papel: digitado.papel,
    origem_consentimento: digitado.origem,
    qualidade_email: email ? digitado.qualidade : "sem_email",
  };
}

export interface EmpresaDigitada {
  nome: string;
  cnpj: string;
  site: string;
  cidade: string;
  uf: string;
  segmento: string;
  /** Todos os segmentos marcados. Quando vem, o primeiro vira o segmento. */
  segmentos?: string[];
  lote: string;
  faixaFaturamento: string;
  estagio: string;
  /**
   * Campos que o formulário da tela não tem, e o MCP manda (ADM-52, etapa 3).
   * Opcionais de propósito: ausente quer dizer "não mexa", e não "apague".
   */
  razaoSocial?: string;
  score?: number | null;
  descricao?: string;
  /**
   * Instagram e WhatsApp: a raspagem preenche, e a tela e o MCP corrigem.
   * Ausente quer dizer "não mexa"; texto vazio apaga.
   */
  instagram?: string;
  whatsapp?: string;
}

export interface EmpresaParaGravar {
  nome: string;
  cnpj: string | null;
  site: string | null;
  cidade: string | null;
  uf: string | null;
  segmento: string | null;
  segmentos?: string[];
  lote: string | null;
  faixa_faturamento: string | null;
  estagio: string;
  razao_social?: string | null;
  score_total?: number | null;
  descricao?: string | null;
  instagram?: string | null;
  whatsapp?: string | null;
}

/** 12.345.678/0001-95, que é como o banco já guarda os CNPJ importados. */
export function formatarCnpj(bruto: string | null | undefined): string | null {
  const numero = normalizarCnpj(bruto ?? "");
  if (numero.length !== 14) return (bruto ?? "").trim() || null;
  return `${numero.slice(0, 2)}.${numero.slice(2, 5)}.${numero.slice(5, 8)}/${numero.slice(8, 12)}-${numero.slice(12)}`;
}

export function dadosDaEmpresa(digitada: EmpresaDigitada): EmpresaParaGravar {
  // Cidade da carteira sai sempre escrita igual (nome e UF do IBGE), porque o
  // filtro regional de Negócios compara o texto exato.
  const daCarteira = cidadeDaCarteira(digitada.cidade, digitada.uf);
  return {
    nome: digitada.nome.trim(),
    cnpj: formatarCnpj(digitada.cnpj),
    site: digitada.site.trim() || null,
    cidade: daCarteira?.nome ?? (digitada.cidade.trim() || null),
    // UF em maiúscula: o filtro de UF compara com o que está no banco.
    uf: daCarteira?.uf ?? (digitada.uf.trim().toUpperCase() || null),
    ...segmentosParaGravar(digitada),
    lote: digitada.lote.trim() || null,
    faixa_faturamento: digitada.faixaFaturamento.trim() || null,
    estagio: digitada.estagio || "lead",
    // Os opcionais só entram quando vieram. A tela não os edita, e mandar
    // null no update apagaria o que já está gravado.
    ...(digitada.razaoSocial !== undefined
      ? { razao_social: digitada.razaoSocial.trim() || null }
      : {}),
    ...(digitada.score !== undefined
      ? { score_total: digitada.score }
      : {}),
    ...(digitada.descricao !== undefined
      ? { descricao: digitada.descricao.trim() || null }
      : {}),
    ...(digitada.instagram !== undefined
      ? { instagram: instagramParaGravar(digitada.instagram) }
      : {}),
    ...(digitada.whatsapp !== undefined
      ? { whatsapp: whatsappParaGravar(digitada.whatsapp) }
      : {}),
  };
}

/**
 * "@perfil" em minúsculas, como a raspagem grava, a partir de "perfil",
 * "@perfil" ou do link do perfil. Vazio vira null; o que não parece perfil
 * também (quem barra antes é `instagramValido`).
 */
export function instagramParaGravar(bruto: string): string | null {
  const v = bruto.trim();
  if (!v) return null;
  return perfilDoInstagram(v, v.startsWith("@") ? v : `@${v.replace(/\/+$/, "")}`);
}

export function instagramValido(bruto: string): boolean {
  return !bruto.trim() || instagramParaGravar(bruto) !== null;
}

/** Só dígitos, com o 55 na frente: DDD + número, celular ou fixo. */
export function whatsappParaGravar(bruto: string): string | null {
  let d = bruto.replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) d = d.slice(2);
  return d.length === 10 || d.length === 11 ? `55${d}` : null;
}

export function whatsappValido(bruto: string): boolean {
  return !bruto.trim() || whatsappParaGravar(bruto) !== null;
}

/**
 * Segmento e segmentos andam juntos: o primeiro marcado é o principal. Sem a
 * lista (conector antigo), só o segmento vai, e o banco acerta a lista.
 * Valor fora do catálogo é descartado, porque o banco o recusaria.
 */
function segmentosParaGravar(d: EmpresaDigitada): { segmento: string | null; segmentos?: string[] } {
  if (d.segmentos === undefined) return { segmento: d.segmento || null };
  const validos = [...new Set(d.segmentos)].filter((s) => s in SEGMENTO_EMPRESA);
  return { segmento: validos[0] ?? null, segmentos: validos };
}
