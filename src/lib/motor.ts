/**
 * Contas da tela Hoje: janela de envio, próxima execução do motor e os rótulos
 * dos avisos da fila. Tudo aqui é função pura, no fuso de São Paulo, para o
 * servidor em UTC não mostrar um horário diferente do que o Felipe vê.
 * Ver docs/design/BOT-SEQUENCIAS.md, seção 4.1, e BIBLIA.md, seção 3.
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { FUSO } from "./datas.ts";

/** Janela de envio: 8h30 a 17h30 (BIBLIA.md, seção 3). */
export const JANELA_INICIO = 8 * 60 + 30;
export const JANELA_FIM = 17 * 60 + 30;

/** O motor roda a cada 15 minutos. */
export const PASSO_MINUTOS = 15;

const PARTES = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  weekday: "short",
});

const DIAS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 } as const;

export interface MomentoSP {
  /** "2026-10-14" */
  dia: string;
  /** Minutos desde a meia-noite. */
  minutos: number;
  /** 0 domingo, 6 sábado. */
  diaDaSemana: number;
}

/** Quebra um instante nas partes que importam, já no fuso de São Paulo. */
export function momentoSP(quando: Date = new Date()): MomentoSP {
  const partes = Object.fromEntries(
    PARTES.formatToParts(quando).map((p) => [p.type, p.value]),
  ) as Record<string, string>;

  return {
    dia: `${partes.year}-${partes.month}-${partes.day}`,
    minutos: Number(partes.hour) * 60 + Number(partes.minute),
    diaDaSemana: DIAS[partes.weekday as keyof typeof DIAS] ?? 0,
  };
}

/**
 * Instante da meia-noite de hoje em São Paulo. Serve para contar "envios de
 * hoje" sem o servidor em UTC virar o dia às 21h.
 */
export function inicioDoDiaSP(agora: Date = new Date()): Date {
  const { minutos } = momentoSP(agora);
  const zerado = new Date(agora);
  zerado.setUTCSeconds(0, 0);
  return new Date(zerado.getTime() - minutos * 60_000);
}

/** "8h30", "10h45", "17h30". */
export function horaCurta(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}

/** Soma dias a uma data no formato "2026-10-14", sem passar por fuso. */
export function somarDias(dia: string, dias: number): string {
  const [ano, mes, data] = dia.split("-").map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, data + dias));
  return d.toISOString().slice(0, 10);
}

/** Dia da semana de "2026-10-14", sem passar por fuso. */
export function diaDaSemanaDe(dia: string): number {
  const [ano, mes, data] = dia.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, data)).getUTCDay();
}

/** Dia útil é de segunda a sexta e fora da tabela de feriados. */
export function ehDiaUtil(dia: string, feriados: ReadonlySet<string>): boolean {
  const semana = diaDaSemanaDe(dia);
  return semana !== 0 && semana !== 6 && !feriados.has(dia);
}

export function proximoDiaUtil(dia: string, feriados: ReadonlySet<string>): string {
  let proximo = somarDias(dia, 1);
  // 14 passos cobrem qualquer emenda de feriado que exista na prática.
  for (let i = 0; i < 14; i++) {
    if (ehDiaUtil(proximo, feriados)) return proximo;
    proximo = somarDias(proximo, 1);
  }
  return proximo;
}

export interface ProximaExecucao {
  /** "2026-10-14" */
  dia: string;
  /** Minutos desde a meia-noite, no fuso de São Paulo. */
  minutos: number;
  /** Verdadeiro quando não é hoje. */
  outroDia: boolean;
  /** "10h45" */
  hora: string;
}

/**
 * Quando o motor roda de novo: o próximo múltiplo de 15 minutos dentro da
 * janela ou, se não couber mais hoje, o próximo dia útil às 8h30.
 */
export function proximaExecucao(
  agora: Date | MomentoSP = new Date(),
  feriados: ReadonlySet<string> = new Set(),
): ProximaExecucao {
  const momento = agora instanceof Date ? momentoSP(agora) : agora;

  if (ehDiaUtil(momento.dia, feriados)) {
    if (momento.minutos < JANELA_INICIO) {
      return {
        dia: momento.dia,
        minutos: JANELA_INICIO,
        outroDia: false,
        hora: horaCurta(JANELA_INICIO),
      };
    }

    const proximo =
      Math.floor(momento.minutos / PASSO_MINUTOS) * PASSO_MINUTOS + PASSO_MINUTOS;

    if (proximo <= JANELA_FIM) {
      return {
        dia: momento.dia,
        minutos: proximo,
        outroDia: false,
        hora: horaCurta(proximo),
      };
    }
  }

  const dia = proximoDiaUtil(momento.dia, feriados);
  return {
    dia,
    minutos: JANELA_INICIO,
    outroDia: true,
    hora: horaCurta(JANELA_INICIO),
  };
}

/** Dentro da janela quer dizer: dia útil, entre 8h30 e 17h30. */
export function dentroDaJanela(
  agora: Date | MomentoSP = new Date(),
  feriados: ReadonlySet<string> = new Set(),
): boolean {
  const momento = agora instanceof Date ? momentoSP(agora) : agora;
  if (!ehDiaUtil(momento.dia, feriados)) return false;
  return momento.minutos >= JANELA_INICIO && momento.minutos <= JANELA_FIM;
}

export const JANELA_TEXTO = `${horaCurta(JANELA_INICIO)} a ${horaCurta(JANELA_FIM)}`;

/* ---------------------------------------------------------------- Avisos */

/**
 * Rótulo de cada aviso da fila. Os avisos com dois pontos levam o complemento
 * no fim, como "outra_sequencia:molPay · Revendas".
 */
export function rotuloDoAviso(aviso: string): string {
  const [chave, ...resto] = aviso.split(":");
  const complemento = resto.join(":").trim();

  if (chave === "ja_passou") return "Já passou por esta sequência";
  if (chave === "outra_sequencia") {
    return complemento
      ? `Está em outra sequência ativa: ${complemento}`
      : "Está em outra sequência ativa";
  }
  if (chave === "saiu_da_lista") return "Saiu da lista";
  if (chave === "variavel_vazia") {
    return complemento ? `Variável vazia: ${complemento}` : "Variável vazia";
  }

  // Aviso novo no banco não pode quebrar a tela.
  return complemento ? `${chave}: ${complemento}` : chave;
}

/** O mínimo que a ordenação da fila precisa saber de um item. */
export interface ItemOrdenavel {
  status?: string | null;
  avisos?: string[] | null;
  criado_em?: string | null;
}

/**
 * Ordem da fila do dia: quem tem aviso primeiro, depois quem deu erro, e por
 * fim o que sai sozinho. O topo da lista é o que espera decisão.
 */
export function ordenarFila<T extends ItemOrdenavel>(fila: T[]): T[] {
  const peso = (i: T) => {
    if ((i.avisos ?? []).length) return 0;
    if (i.status === "erro") return 1;
    return 2;
  };

  return [...fila].sort((a, b) => {
    const diferenca = peso(a) - peso(b);
    if (diferenca !== 0) return diferenca;
    return (a.criado_em ?? "").localeCompare(b.criado_em ?? "");
  });
}

/** "há 6 min", "há 2 h", "agora". */
export function haQuantoTempo(
  valor: string | Date | null | undefined,
  agora: Date = new Date(),
): string {
  if (!valor) return "sem execução ainda";
  const d = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(d.getTime())) return "sem execução ainda";

  const minutos = Math.floor((agora.getTime() - d.getTime()) / 60_000);
  if (minutos < 1) return "agora";
  if (minutos < 60) return `há ${minutos} min`;

  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  return `há ${Math.floor(horas / 24)} d`;
}
