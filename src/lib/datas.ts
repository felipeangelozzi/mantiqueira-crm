/**
 * Datas sempre no fuso de Brasília e em português do Brasil. O servidor da
 * Vercel roda em UTC, então sem o fuso explícito uma atividade das 23h aparece
 * como do dia seguinte.
 */

export const FUSO = "America/Sao_Paulo";
const LOCAL = "pt-BR";

const DATA = new Intl.DateTimeFormat(LOCAL, {
  timeZone: FUSO,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const DATA_CURTA = new Intl.DateTimeFormat(LOCAL, {
  timeZone: FUSO,
  day: "2-digit",
  month: "2-digit",
});

const DATA_HORA = new Intl.DateTimeFormat(LOCAL, {
  timeZone: FUSO,
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const HORA = new Intl.DateTimeFormat(LOCAL, {
  timeZone: FUSO,
  hour: "2-digit",
  minute: "2-digit",
});

const RELATIVO = new Intl.RelativeTimeFormat(LOCAL, { numeric: "auto" });

/**
 * Data de calendário, sem horário: o que uma coluna `date` do banco entrega,
 * como "2026-10-17". Vale a comparação exata; "2026-10-17T00:00:00Z" é
 * timestamp e segue o outro caminho.
 */
const SO_O_DIA = /^(\d{4})-(\d{2})-(\d{2})$/;

function partesDoDia(valor: string | Date | null | undefined) {
  if (typeof valor !== "string") return null;
  const achado = SO_O_DIA.exec(valor);
  return achado ? { ano: achado[1], mes: achado[2], dia: achado[3] } : null;
}

/**
 * O instante de uma data ou de um timestamp.
 *
 * Dia sem horário é dia, não instante: `new Date("2026-10-17")` dá meia-noite
 * em UTC, que em São Paulo ainda é 16/10 às 21h. Era assim que a previsão de
 * fechamento e a validade da proposta apareciam um dia antes. Aqui o dia vira
 * meia-noite de São Paulo, e não de Londres.
 */
function paraData(valor: string | Date | null | undefined): Date | null {
  if (!valor) return null;

  const partes = partesDoDia(valor);
  if (partes) {
    const { ano, mes, dia } = partes;
    // Primeiro palpite em UTC só para descobrir o deslocamento daquele dia,
    // como `dataHoraLocalParaIso` faz.
    const palpite = new Date(`${ano}-${mes}-${dia}T00:00:00Z`);
    if (Number.isNaN(palpite.getTime())) return null;
    const d = new Date(`${ano}-${mes}-${dia}T00:00:00${deslocamentoSP(palpite)}`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const d = valor instanceof Date ? valor : new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** 13/10/2026 */
export function formatarData(valor: string | Date | null | undefined) {
  // Dia sem horário sai das próprias partes: não há fuso para converter, e
  // nenhuma volta pelo Intl pode mudar o dia.
  const partes = partesDoDia(valor);
  if (partes) return `${partes.dia}/${partes.mes}/${partes.ano}`;

  const d = paraData(valor);
  return d ? DATA.format(d) : "—";
}

/** 13/10 */
export function formatarDataCurta(valor: string | Date | null | undefined) {
  const partes = partesDoDia(valor);
  if (partes) return `${partes.dia}/${partes.mes}`;

  const d = paraData(valor);
  return d ? DATA_CURTA.format(d) : "—";
}

/** 13/10/26 20:02 */
export function formatarDataHora(valor: string | Date | null | undefined) {
  const d = paraData(valor);
  return d ? DATA_HORA.format(d) : "—";
}

/** 20:02 */
export function formatarHora(valor: string | Date | null | undefined) {
  const d = paraData(valor);
  return d ? HORA.format(d) : "—";
}

const MINUTO = 60_000;
const HORA_MS = 60 * MINUTO;
const DIA = 24 * HORA_MS;

/**
 * "agora", "há 3 minutos", "há 2 horas", "ontem", "há 3 dias", "há 2 meses".
 * Passa de 60 dias, mostra a data.
 */
export function formatarRelativo(
  valor: string | Date | null | undefined,
  agora: Date = new Date(),
) {
  const d = paraData(valor);
  if (!d) return "—";

  const diferenca = d.getTime() - agora.getTime();
  const absoluta = Math.abs(diferenca);

  if (absoluta < MINUTO) return "agora";
  if (absoluta < HORA_MS) return RELATIVO.format(Math.round(diferenca / MINUTO), "minute");
  if (absoluta < DIA) return RELATIVO.format(Math.round(diferenca / HORA_MS), "hour");

  const dias = Math.round(diferenca / DIA);
  if (Math.abs(dias) <= 60) return RELATIVO.format(dias, "day");

  return formatarData(d);
}

/** Linha de lista: relativa quando recente, e "Sem atividade" quando nula. */
export function ultimaAtividade(
  valor: string | Date | null | undefined,
  agora?: Date,
) {
  return valor ? formatarRelativo(valor, agora) : "Sem atividade";
}

/* ---------------------------------------------------- Campo de data e hora */

const DESLOCAMENTO = new Intl.DateTimeFormat("en-US", {
  timeZone: FUSO,
  timeZoneName: "longOffset",
});

/** "-03:00" no instante dado. São Paulo não muda mais, mas a conta não custa. */
function deslocamentoSP(quando: Date): string {
  const parte = DESLOCAMENTO.formatToParts(quando).find(
    (p) => p.type === "timeZoneName",
  )?.value;
  const texto = (parte ?? "GMT-03:00").replace("GMT", "");
  return texto || "+00:00";
}

const PARTES_LOCAIS = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/**
 * "2026-10-15T09:00", como o input datetime-local manda, vira o instante
 * certo em São Paulo. Sem isso o servidor em UTC gravaria 9h como 6h.
 */
export function dataHoraLocalParaIso(local: string | null | undefined): string | null {
  const texto = (local ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(texto)) return null;

  const minuto = texto.slice(0, 16);
  // Primeiro palpite em UTC só para descobrir o deslocamento daquele dia.
  const palpite = new Date(`${minuto}:00Z`);
  if (Number.isNaN(palpite.getTime())) return null;

  const instante = new Date(`${minuto}:00${deslocamentoSP(palpite)}`);
  return Number.isNaN(instante.getTime()) ? null : instante.toISOString();
}

/** O caminho de volta: o instante do banco vira o valor do input, em SP. */
export function isoParaDataHoraLocal(
  valor: string | Date | null | undefined,
): string {
  const d = paraData(valor);
  if (!d) return "";

  const partes = Object.fromEntries(
    PARTES_LOCAIS.formatToParts(d).map((p) => [p.type, p.value]),
  ) as Record<string, string>;

  return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}`;
}

/** Só o dia ("2026-10-15") de um instante, em São Paulo. */
export function diaSP(valor: string | Date | null | undefined): string {
  return isoParaDataHoraLocal(valor).slice(0, 10);
}
