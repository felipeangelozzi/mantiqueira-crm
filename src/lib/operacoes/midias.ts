import "server-only";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";
import { dataHoraLocalParaIso } from "@/lib/datas";
import { ehEtapaMidia, ehFormatoMidia, type EtapaMidia, type FormatoMidia } from "@/lib/rotulos";
import {
  METRICAS_MIDIA,
  ehDia,
  normalizarLink,
  numeroOuNulo,
  problemaDaPauta,
  type PautaDigitada,
} from "@/lib/midias";
import { abrir, type FonteDoCliente, type ResultadoOperacao } from "./comum";

/**
 * Escrita do calendário de mídias (08/12/2026). A tela e o MCP chamam estas
 * funções. A trava final é do banco: gatilho `midia_pauta_preparar`, RLS da
 * área Mídias e as funções `midia_planejar` e `midia_proximo_pilar`.
 */

function linhaDaPauta(d: PautaDigitada) {
  const linha: Record<string, unknown> = {
    titulo: d.titulo.trim(),
    canal_id: d.canalId,
    pilar_id: d.pilarId || null,
    formato: d.formato,
    etapa: d.etapa,
    publicar_em: d.publicarEm.trim() ? dataHoraLocalParaIso(d.publicarEm) : null,
    responsavel_id: d.responsavelId || null,
    roteiro: d.roteiro.trim() || null,
    legenda: d.legenda.trim() || null,
    link_arquivos: normalizarLink(d.linkArquivos),
    link_publicado: normalizarLink(d.linkPublicado),
    checklist_feito: d.checklistFeito,
  };
  for (const [chave] of METRICAS_MIDIA) linha[chave] = numeroOuNulo(d.metricas[chave]);
  return linha;
}

export async function criarPauta(d: PautaDigitada, fonte?: FonteDoCliente): Promise<ResultadoOperacao> {
  const problema = problemaDaPauta(d);
  if (problema) return { erro: problema };
  const { supabase } = await abrir(fonte);
  const { data, error } = await supabase
    .from("midia_pautas")
    .insert(linhaDaPauta(d) as never)
    .select("id")
    .single();
  if (error || !data) {
    registrarFalha("midia_pautas.insert", error);
    return { erro: mensagemDoBanco(error, "Não foi possível criar a pauta.") };
  }
  return { ok: true, id: data.id };
}

export async function salvarPauta(id: string, d: PautaDigitada, fonte?: FonteDoCliente): Promise<ResultadoOperacao> {
  const problema = problemaDaPauta(d);
  if (problema) return { erro: problema };
  return alterar(id, linhaDaPauta(d), "Não foi possível salvar a pauta.", fonte);
}

/** Alteração parcial: o MCP e os arrastos mandam só o que muda. */
export interface MudancaDePauta {
  titulo?: string;
  canalId?: string;
  pilarId?: string | null;
  formato?: FormatoMidia;
  etapa?: EtapaMidia;
  /** "2027-01-04T11:30" em São Paulo, ou null para tirar a data. */
  publicarEm?: string | null;
  responsavelId?: string | null;
  roteiro?: string | null;
  legenda?: string | null;
  linkArquivos?: string | null;
  linkPublicado?: string | null;
  checklistFeito?: string[];
  metricas?: Partial<Record<(typeof METRICAS_MIDIA)[number][0], number | null>>;
  ativo?: boolean;
}

export async function alterarPauta(id: string, m: MudancaDePauta, fonte?: FonteDoCliente): Promise<ResultadoOperacao> {
  const linha: Record<string, unknown> = {};
  if (m.titulo !== undefined) {
    if (!m.titulo.trim()) return { erro: "Dê um título à pauta." };
    linha.titulo = m.titulo.trim();
  }
  if (m.canalId !== undefined) linha.canal_id = m.canalId;
  if (m.pilarId !== undefined) linha.pilar_id = m.pilarId;
  if (m.formato !== undefined) {
    if (!ehFormatoMidia(m.formato)) return { erro: "Formato inválido." };
    linha.formato = m.formato;
  }
  if (m.etapa !== undefined) {
    if (!ehEtapaMidia(m.etapa)) return { erro: "Etapa inválida." };
    linha.etapa = m.etapa;
  }
  if (m.publicarEm !== undefined) {
    if (m.publicarEm === null) linha.publicar_em = null;
    else {
      const iso = dataHoraLocalParaIso(m.publicarEm);
      if (!iso) return { erro: "Data de publicação inválida. Use dia e hora." };
      linha.publicar_em = iso;
    }
  }
  if (m.responsavelId !== undefined) linha.responsavel_id = m.responsavelId;
  if (m.roteiro !== undefined) linha.roteiro = m.roteiro?.trim() || null;
  if (m.legenda !== undefined) linha.legenda = m.legenda?.trim() || null;
  if (m.linkArquivos !== undefined) linha.link_arquivos = m.linkArquivos ? normalizarLink(m.linkArquivos) : null;
  if (m.linkPublicado !== undefined) linha.link_publicado = m.linkPublicado ? normalizarLink(m.linkPublicado) : null;
  if (m.checklistFeito !== undefined) linha.checklist_feito = m.checklistFeito;
  if (m.metricas) {
    for (const [chave, valor] of Object.entries(m.metricas)) {
      if (valor !== null && valor !== undefined && (!Number.isInteger(valor) || valor < 0)) {
        return { erro: "Os números do post são inteiros, de zero para cima." };
      }
      linha[chave] = valor ?? null;
    }
  }
  if (m.ativo !== undefined) linha.ativo = m.ativo;
  if (!Object.keys(linha).length) return { erro: "Nada para alterar." };
  return alterar(id, linha, "Não foi possível alterar a pauta.", fonte);
}

async function alterar(
  id: string,
  linha: Record<string, unknown>,
  padrao: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  const { supabase } = await abrir(fonte);
  const { data, error } = await supabase
    .from("midia_pautas")
    .update(linha as never)
    .eq("id", id)
    .select("id");
  if (error) {
    registrarFalha("midia_pautas.update", error);
    return { erro: mensagemDoBanco(error, padrao) };
  }
  if (!data?.length) return { erro: "A pauta não foi encontrada, ou você não pode editá-la." };
  return { ok: true, id };
}

export async function planejarPeriodo(
  canalId: string,
  inicio: string,
  fim: string,
  simular: boolean,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao & { quantas?: number }> {
  if (!canalId) return { erro: "Escolha o canal." };
  if (!ehDia(inicio) || !ehDia(fim)) return { erro: "Informe o início e o fim do período." };
  const { supabase } = await abrir(fonte);
  const { data, error } = await supabase.rpc("midia_planejar", {
    p_canal: canalId,
    p_inicio: inicio,
    p_fim: fim,
    p_simular: simular,
  });
  if (error) {
    registrarFalha("midia_planejar", error);
    return { erro: mensagemDoBanco(error, "Não foi possível planejar o período.") };
  }
  return { ok: true, quantas: Number(data ?? 0) };
}

/* ------------------------------------------------------- Configurar */

export interface CanalDigitado {
  nome: string;
  cor: string;
  checklist: string[];
  rotacaoPilares: string[];
  ativo: boolean;
  ordem: number;
}

export async function salvarCanal(id: string | null, c: CanalDigitado, fonte?: FonteDoCliente): Promise<ResultadoOperacao> {
  if (!c.nome.trim()) return { erro: "Dê um nome ao canal." };
  if (!/^#[0-9A-Fa-f]{6}$/.test(c.cor)) return { erro: "Escolha uma cor." };
  const linha = {
    nome: c.nome.trim(),
    cor: c.cor,
    checklist: c.checklist.map((i) => i.trim()).filter(Boolean),
    rotacao_pilares: c.rotacaoPilares.filter(Boolean),
    ativo: c.ativo,
    ordem: c.ordem,
  };
  return gravar("midia_canais", id, linha, "Não foi possível salvar o canal.", fonte);
}

export interface PilarDigitado {
  nome: string;
  pergunta: string;
  cor: string;
  peso: number | null;
  ordem: number;
  ativo: boolean;
}

export async function salvarPilar(id: string | null, p: PilarDigitado, fonte?: FonteDoCliente): Promise<ResultadoOperacao> {
  if (!p.nome.trim()) return { erro: "Dê um nome ao pilar." };
  if (!/^#[0-9A-Fa-f]{6}$/.test(p.cor)) return { erro: "Escolha uma cor." };
  if (p.peso !== null && (!Number.isInteger(p.peso) || p.peso < 0 || p.peso > 100)) {
    return { erro: "O peso vai de 0 a 100%." };
  }
  const linha = {
    nome: p.nome.trim(),
    pergunta: p.pergunta.trim() || null,
    cor: p.cor,
    peso: p.peso,
    ordem: p.ordem,
    ativo: p.ativo,
  };
  return gravar("midia_pilares", id, linha, "Não foi possível salvar o pilar.", fonte);
}

export interface MetaDigitada {
  canalId: string;
  formato: string;
  porSemana: number;
  diasSemana: number[];
  hora: string;
  segueRotacao: boolean;
  ativo: boolean;
}

export async function salvarMeta(id: string | null, m: MetaDigitada, fonte?: FonteDoCliente): Promise<ResultadoOperacao> {
  if (!ehFormatoMidia(m.formato)) return { erro: "Escolha o formato." };
  if (!Number.isInteger(m.porSemana) || m.porSemana < 1 || m.porSemana > 21) {
    return { erro: "A meta vai de 1 a 21 por semana." };
  }
  if (!/^\d{2}:\d{2}$/.test(m.hora)) return { erro: "Informe o horário." };
  const linha = {
    canal_id: m.canalId,
    formato: m.formato,
    por_semana: m.porSemana,
    dias_semana: [...new Set(m.diasSemana.filter((d) => d >= 1 && d <= 7))].sort(),
    hora: m.hora,
    segue_rotacao: m.segueRotacao,
    ativo: m.ativo,
  };
  return gravar("midia_metas", id, linha, "Não foi possível salvar o ritmo.", fonte);
}

async function gravar(
  tabela: "midia_canais" | "midia_pilares" | "midia_metas",
  id: string | null,
  linha: Record<string, unknown>,
  padrao: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoOperacao> {
  const { supabase } = await abrir(fonte);
  const consulta = id
    ? supabase.from(tabela).update(linha as never).eq("id", id).select("id")
    : supabase.from(tabela).insert(linha as never).select("id");
  const { data, error } = await consulta;
  if (error) {
    registrarFalha(`${tabela}.gravar`, error);
    const texto = mensagemDoBanco(error, padrao);
    if (error.code === "23505") return { erro: "Já existe um cadastro com esse nome ou formato." };
    return { erro: texto };
  }
  if (!data?.length) return { erro: "Não encontrado, ou você não pode editar." };
  return { ok: true, id: data[0].id };
}
