/**
 * Google Tarefas (ADM-38 / ADM-76): o que não depende do banco nem da tela.
 *
 * Quem decide o que sincroniza é o banco (gatilho em `atividades`, fila e
 * `google_tarefas_proximos`) e quem fala com o Google é a Edge Function
 * `google-tarefas-sync`. Aqui ficam só os textos e as contas pequenas que a
 * tela e o MCP mostram, para serem testados sozinhos com `node --test`.
 */

export const META_DE_ATRASO = 10;

/** Uma linha de `vw_google_tarefas_status`, como a tela e o MCP leem. */
export interface StatusGoogleTarefas {
  email: string | null;
  conectado: boolean;
  temPermissao: boolean;
  listaCriada: boolean;
  ultimaSincronizacao: string | null;
  erro: string | null;
  sincronizadas: number;
  comErro: number;
  pendentes: number;
  abertas: number;
  abertasVencidas: number;
}

/** A frase de antes de conectar, para ninguém se assustar com a lista cheia. */
export function avisoAntesDeConectar(abertas: number, vencidas: number): string {
  if (abertas <= 0) {
    return "Você não tem tarefas abertas agora. As próximas vão para a lista Mantiqueira assim que forem criadas.";
  }
  const base = `${abertas} ${abertas === 1 ? "tarefa aberta vai" : "tarefas abertas vão"} para a lista Mantiqueira`;
  if (vencidas <= 0) return `${base}.`;
  return `${base}, incluindo ${vencidas} ${vencidas === 1 ? "atrasada" : "atrasadas"}.`;
}

/** O acesso ao Google caiu e a pessoa precisa autorizar de novo. */
export function precisaReconectar(status: StatusGoogleTarefas | null): boolean {
  if (!status) return false;
  if (status.erro === "acesso_expirado" || status.erro === "sem_permissao") return true;
  return status.conectado && !status.temPermissao;
}

/** "há 3 min", no fuso de quem lê. Nulo vira "ainda não sincronizou". */
export function tempoDesde(iso: string | null | undefined, agora: Date = new Date()): string {
  if (!iso) return "ainda não sincronizou";
  const passado = new Date(iso).getTime();
  if (Number.isNaN(passado)) return "ainda não sincronizou";
  const minutos = Math.floor((agora.getTime() - passado) / 60_000);
  if (minutos < 1) return "agora há pouco";
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  return `há ${dias} ${dias === 1 ? "dia" : "dias"}`;
}

/** A volta do Google para `/configuracoes?tarefas=...`. */
export function mensagemDoRetornoDoTarefas(
  resultado: string,
  motivo: string,
  enviando: string,
): { tom: "acento" | "erro"; texto: string } | null {
  if (resultado === "conectado") {
    const n = Number.parseInt(enviando, 10);
    return {
      tom: "acento",
      texto:
        Number.isFinite(n) && n > 0
          ? `Google Tarefas conectado. Enviando ${n} ${n === 1 ? "tarefa" : "tarefas"} para a lista Mantiqueira.`
          : "Google Tarefas conectado. Suas próximas tarefas vão para a lista Mantiqueira.",
    };
  }
  if (resultado === "erro") {
    if (motivo === "sem_permissao_tarefas") {
      return {
        tom: "erro",
        texto: "Você não marcou a permissão do Google Tarefas. Conecte de novo e marque a caixa do Google Tarefas.",
      };
    }
    return { tom: "erro", texto: "Não foi possível ligar o Google Tarefas. Tente de novo." };
  }
  return null;
}

/** Por onde a tarefa foi concluída, para o histórico. App não ganha marca. */
export function marcaDaConclusao(via: string | null | undefined): string | null {
  if (via === "claude") return "via Claude";
  if (via === "google_tarefas") return "via Google Tarefas";
  return null;
}

/** O cartão "Atraso no mês" da tela Hoje e a resposta do MCP. */
export function resumoDoAtraso(dados: {
  venceram: number;
  atrasadas: number;
  pct: number | null;
}): { valor: string; detalhe: string; dentroDaMeta: boolean } {
  const pct = Math.round(dados.pct ?? 0);
  return {
    valor: `${pct}%`,
    detalhe: `meta ${META_DE_ATRASO}% · ${dados.atrasadas} de ${dados.venceram} ${dados.venceram === 1 ? "tarefa que venceu" : "tarefas que venceram"}`,
    dentroDaMeta: pct <= META_DE_ATRASO,
  };
}

/* ------------------------------------------------- Datas em São Paulo */

const FUSO = "America/Sao_Paulo";

/** "2026-11-30", o dia de hoje em São Paulo. */
export function diaEmSaoPaulo(agora: Date = new Date()): string {
  return agora.toLocaleDateString("en-CA", { timeZone: FUSO });
}

/** "2026-11", o mês de hoje em São Paulo. */
export function mesEmSaoPaulo(agora: Date = new Date()): string {
  return diaEmSaoPaulo(agora).slice(0, 7);
}

/** O começo de um dia de São Paulo, como instante (o Brasil não tem horário de verão). */
export function inicioDoDia(dia: string): string {
  return `${dia}T00:00:00-03:00`;
}

/** O dia seguinte, em texto, sem depender do fuso de quem roda. */
export function diaSeguinte(dia: string): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
