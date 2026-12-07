/**
 * Motor do Google Tarefas (ADM-38).
 *
 * Roda a cada 2 minutos, o dia todo (pg_cron `google-tarefas-sync`), e também na hora em que
 * uma tarefa entra na fila (gatilho `t_google_tarefas_disparar`, só a ida).
 * Duas voltas por conta:
 *
 *   1. IDA. Esvazia `google_tarefas_fila`: cria, atualiza, conclui ou apaga a
 *      tarefa no Google. Quem decide a ação é `google_tarefas_proximos()`, no
 *      banco; aqui só se executa. Tela, funil e MCP chegam todos pela fila,
 *      porque quem enfileira é um gatilho em `atividades`.
 *
 *   2. VOLTA. Lê na lista "Mantiqueira" o que mudou desde a última leitura. Só o
 *      concluído volta (decisão do Felipe, 30/11/2026): título, data e
 *      desmarcar são ignorados. Quem conclui é `concluir_tarefa_google()`,
 *      que grava `concluida_via = 'google_tarefas'` para o histórico.
 *
 * Sem loop: concluir pelo Google não reenfileira (o gatilho reconhece
 * `concluida_via`), e concluir de novo no banco não faz nada.
 *
 * Uma conta quebrada não para as outras. Nenhum token vai para o log.
 */
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID")!;
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_CLIENT_SECRET")!;
const APP_URL = (Deno.env.get("APP_URL") ?? "").replace(/\/+$/, "");

const TASKS = "https://tasks.googleapis.com/tasks/v1";
const NOME_LISTA = "Mantiqueira";
const LIMITE_FILA = 100;

const banco = createClient(SUPABASE_URL, SERVICE_ROLE, {
  auth: { persistSession: false },
});

interface Conta {
  id: string;
  email: string;
  user_id: string;
  tarefas_ativo: boolean;
  tarefas_lista_id: string | null;
  tarefas_lido_em: string | null;
}

interface Item {
  atividade_id: string;
  acao: "criar" | "atualizar" | "apagar" | "mover" | "descartar";
  conta_id: string | null;
  conta_anterior: string | null;
  google_tarefa_id: string | null;
  titulo: string | null;
  tipo: string | null;
  horario: string | null;
  data: string | null;
  negocio_id: string | null;
  negocio: string | null;
  empresa_id: string | null;
  empresa: string | null;
  concluida: boolean;
  concluida_em: string | null;
}

class ListaPerdida extends Error {}
class SemAcesso extends Error {
  constructor(public motivo: "acesso_expirado" | "sem_permissao") {
    super(motivo);
  }
}

/* ------------------------------------------------------------- Acesso */

async function acessoDaConta(contaId: string): Promise<string> {
  const { data: refresh, error } = await banco.rpc("token_gmail", { p_conta: contaId });
  if (error || !refresh) throw new SemAcesso("acesso_expirado");

  const resposta = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refresh,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
    }),
  });

  if (!resposta.ok) {
    console.error("[tarefas] oauth recusou", resposta.status);
    throw new SemAcesso("acesso_expirado");
  }
  const corpo = await resposta.json();
  if (!corpo.access_token) throw new SemAcesso("acesso_expirado");

  const escopos = String(corpo.scope ?? "");
  if (escopos && !escopos.includes("https://www.googleapis.com/auth/tasks")) {
    throw new SemAcesso("sem_permissao");
  }
  return corpo.access_token;
}

async function google(
  acesso: string,
  metodo: string,
  caminho: string,
  corpo?: unknown,
): Promise<Response> {
  const resposta = await fetch(`${TASKS}${caminho}`, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${acesso}`,
      ...(corpo !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });
  if (resposta.status === 401) throw new SemAcesso("acesso_expirado");
  if (resposta.status === 403) {
    const texto = await resposta.clone().text();
    if (texto.toLowerCase().includes("insufficient")) throw new SemAcesso("sem_permissao");
  }
  return resposta;
}

/* -------------------------------------------------------------- Lista */

async function garantirLista(acesso: string, conta: Conta): Promise<string> {
  if (conta.tarefas_lista_id) return conta.tarefas_lista_id;

  const resposta = await google(acesso, "POST", "/users/@me/lists", { title: NOME_LISTA });
  if (!resposta.ok) {
    throw new Error(`Não foi possível criar a lista Mantiqueira (${resposta.status}).`);
  }
  const lista = await resposta.json();
  await banco.rpc("google_tarefas_marcar", { p_conta: conta.id, p_lista_id: lista.id });
  conta.tarefas_lista_id = lista.id;
  return lista.id;
}

/* -------------------------------------------------------------- Corpo */

function notas(item: Item): string {
  const linhas: string[] = [];
  const cabeca = [item.tipo, item.horario].filter(Boolean).join(" · ");
  if (cabeca) linhas.push(cabeca);
  if (item.negocio) linhas.push(`Negócio: ${item.negocio}`);
  if (item.empresa) linhas.push(`Empresa: ${item.empresa}`);
  if (APP_URL && item.negocio_id) linhas.push(`${APP_URL}/negocios/${item.negocio_id}`);
  else if (APP_URL && item.empresa_id) linhas.push(`${APP_URL}/empresas/${item.empresa_id}`);
  linhas.push("Concluir aqui conclui no CRM Mantiqueira.");
  return linhas.join("\n");
}

function corpoDaTarefa(item: Item): Record<string, unknown> {
  const corpo: Record<string, unknown> = {
    title: item.titulo ?? "(sem título)",
    notes: notas(item),
    status: item.concluida ? "completed" : "needsAction",
    // O Google guarda só a data. Meia-noite UTC do dia em São Paulo, para
    // a tarefa não cair no dia anterior (critério 6 do ADM-76).
    due: item.data ? `${item.data}T00:00:00.000Z` : null,
  };
  if (!item.concluida) corpo.completed = null;
  return corpo;
}

/* ---------------------------------------------------------------- Ida */

async function registrar(
  item: Item,
  contaId: string | null,
  acao: string,
  googleId: string | null = null,
  erro: string | null = null,
) {
  await banco.rpc("google_tarefas_registrar", {
    p_atividade: item.atividade_id,
    p_conta: contaId,
    p_acao: acao,
    p_google_id: googleId,
    p_erro: erro,
  });
}

async function criar(acesso: string, lista: string, item: Item): Promise<string> {
  const resposta = await google(acesso, "POST", `/lists/${lista}/tasks`, corpoDaTarefa(item));
  if (resposta.status === 404) throw new ListaPerdida();
  if (!resposta.ok) throw new Error(`Google recusou criar (${resposta.status}).`);
  return (await resposta.json()).id;
}

async function apagar(acesso: string, lista: string, googleId: string) {
  const resposta = await google(acesso, "DELETE", `/lists/${lista}/tasks/${googleId}`);
  // Já apagada no Google (ou a lista sumiu): o objetivo foi atingido.
  if (resposta.ok || resposta.status === 404 || resposta.status === 410) return;
  throw new Error(`Google recusou apagar (${resposta.status}).`);
}

async function executarItem(
  acesso: string,
  conta: Conta,
  item: Item,
  contas: Map<string, Conta>,
  acessos: Map<string, string>,
) {
  if (item.acao === "descartar") {
    await registrar(item, item.conta_id, "descartar");
    return;
  }

  if (item.acao === "apagar") {
    if (conta.tarefas_lista_id && item.google_tarefa_id) {
      await apagar(acesso, conta.tarefas_lista_id, item.google_tarefa_id);
    }
    await registrar(item, conta.id, "apagar");
    return;
  }

  const lista = await garantirLista(acesso, conta);

  if (item.acao === "mover") {
    const anterior = item.conta_anterior ? contas.get(item.conta_anterior) : undefined;
    if (anterior?.tarefas_lista_id && item.google_tarefa_id) {
      try {
        let acessoAnterior = acessos.get(anterior.id);
        if (!acessoAnterior) {
          acessoAnterior = await acessoDaConta(anterior.id);
          acessos.set(anterior.id, acessoAnterior);
        }
        await apagar(acessoAnterior, anterior.tarefas_lista_id, item.google_tarefa_id);
      } catch (falha) {
        // A tarefa nova é o que importa; a antiga fica para a pessoa apagar.
        console.error("[tarefas] não apagou na conta anterior", falha instanceof Error ? falha.message : falha);
      }
    }
    const novo = await criar(acesso, lista, item);
    await registrar(item, conta.id, "mover", novo);
    return;
  }

  if (item.acao === "criar") {
    const novo = await criar(acesso, lista, item);
    await registrar(item, conta.id, "criar", novo);
    return;
  }

  // atualizar
  const resposta = await google(
    acesso,
    "PATCH",
    `/lists/${lista}/tasks/${item.google_tarefa_id}`,
    corpoDaTarefa(item),
  );
  if (resposta.ok) {
    await registrar(item, conta.id, "atualizar", item.google_tarefa_id);
    return;
  }
  if (resposta.status === 404 || resposta.status === 410) {
    // A pessoa apagou no Google: a tarefa continua aberta no Órbita, então volta.
    const novo = await criar(acesso, lista, item);
    await registrar(item, conta.id, "atualizar", novo);
    return;
  }
  throw new Error(`Google recusou atualizar (${resposta.status}).`);
}

/* -------------------------------------------------------------- Volta */

async function lerConcluidas(acesso: string, conta: Conta): Promise<number> {
  if (!conta.tarefas_lista_id) return 0;

  const inicio = new Date();
  let concluidas = 0;
  let pagina: string | undefined;

  do {
    const params = new URLSearchParams({
      showCompleted: "true",
      showHidden: "true",
      showDeleted: "false",
      maxResults: "100",
    });
    if (conta.tarefas_lido_em) params.set("updatedMin", conta.tarefas_lido_em);
    if (pagina) params.set("pageToken", pagina);

    const resposta = await google(acesso, "GET", `/lists/${conta.tarefas_lista_id}/tasks?${params}`);
    if (resposta.status === 404) throw new ListaPerdida();
    if (!resposta.ok) throw new Error(`Google recusou a leitura (${resposta.status}).`);

    const corpo = await resposta.json();
    for (const tarefa of corpo.items ?? []) {
      if (tarefa.status !== "completed") continue;
      const { data } = await banco.rpc("concluir_tarefa_google", {
        p_conta: conta.id,
        p_google_id: tarefa.id,
        p_concluida_em: tarefa.completed ?? null,
      });
      if (data) concluidas++;
    }
    pagina = corpo.nextPageToken;
  } while (pagina);

  // Dois minutos de folga para não perder o que mudou durante a leitura.
  const lido = new Date(inicio.getTime() - 2 * 60_000).toISOString();
  await banco.rpc("google_tarefas_marcar", { p_conta: conta.id, p_lido_em: lido });
  conta.tarefas_lido_em = lido;
  return concluidas;
}

/* --------------------------------------------------------------- Rota */

function responder(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Uma rodada: esvazia a fila (ida) e, se `lerVolta`, lê no Google o que foi
 * concluído. Devolve o resumo para o log.
 */
async function rodada(lerVolta: boolean): Promise<Record<string, unknown>> {
  const { data: linhas, error: erroContas } = await banco
    .from("contas_envio")
    .select("id, email, user_id, tarefas_ativo, tarefas_lista_id, tarefas_lido_em")
    .eq("ativa", true)
    .not("vault_secret_id", "is", null);

  if (erroContas) {
    console.error("[tarefas] contas_envio falhou", erroContas.message);
    return { erro: "falha" };
  }

  const contas = new Map<string, Conta>((linhas as Conta[]).map((c) => [c.id, c]));
  const acessos = new Map<string, string>();

  const { data: itensBrutos, error: erroFila } = await banco.rpc("google_tarefas_proximos", {
    p_limite: LIMITE_FILA,
  });
  if (erroFila) {
    console.error("[tarefas] google_tarefas_proximos falhou", erroFila.message);
    return { erro: "falha" };
  }

  const itens = (itensBrutos ?? []) as Item[];
  const porConta = new Map<string, Item[]>();
  for (const item of itens) {
    const chave = item.conta_id ?? "sem_conta";
    porConta.set(chave, [...(porConta.get(chave) ?? []), item]);
  }

  const resumo: Record<string, string> = {};

  // Contas que têm algo a fazer: as da fila e as ativas (para a volta).
  const alvo = new Set<string>([
    ...[...porConta.keys()].filter((k) => k !== "sem_conta"),
    // A volta (ler o que foi concluído no Google) só nas rodadas agendadas.
    ...(lerVolta ? [...contas.values()].filter((c) => c.tarefas_ativo).map((c) => c.id) : []),
  ]);

  for (const item of porConta.get("sem_conta") ?? []) {
    await registrar(item, null, "descartar");
  }

  for (const contaId of alvo) {
    const conta = contas.get(contaId);
    const itensDaConta = porConta.get(contaId) ?? [];

    if (!conta) {
      for (const item of itensDaConta) await registrar(item, contaId, item.acao, null, "Conta Google não está mais ativa.");
      continue;
    }

    let feitos = 0;
    let erros = 0;
    let concluidas = 0;

    try {
      const acesso = await acessoDaConta(conta.id);
      acessos.set(conta.id, acesso);

      for (const item of itensDaConta) {
        try {
          await executarItem(acesso, conta, item, contas, acessos);
          feitos++;
        } catch (falha) {
          if (falha instanceof ListaPerdida || falha instanceof SemAcesso) throw falha;
          erros++;
          await registrar(item, conta.id, item.acao, null, falha instanceof Error ? falha.message : "Falha ao sincronizar.");
        }
      }

      if (conta.tarefas_ativo && lerVolta) concluidas = await lerConcluidas(acesso, conta);
      await banco.rpc("google_tarefas_marcar", { p_conta: conta.id, p_erro: null });
      resumo[conta.email] = `${feitos} enviada(s), ${concluidas} concluída(s) pelo Google, ${erros} erro(s)`;
    } catch (falha) {
      if (falha instanceof ListaPerdida) {
        // A pessoa apagou a lista "Mantiqueira": recria e reenvia tudo na próxima volta.
        await banco.rpc("google_tarefas_lista_perdida", { p_conta: conta.id });
        resumo[conta.email] = "lista recriada na próxima volta";
      } else if (falha instanceof SemAcesso) {
        await banco.rpc("google_tarefas_marcar", { p_conta: conta.id, p_erro: falha.motivo });
        resumo[conta.email] = falha.motivo;
      } else {
        console.error("[tarefas] conta falhou", conta.email, falha instanceof Error ? falha.message : falha);
        await banco.rpc("google_tarefas_marcar", { p_conta: conta.id, p_erro: "falha" });
        resumo[conta.email] = "falhou";
      }
    }
  }

  return { itens: itens.length, porConta: resumo };
}

/** Ainda tem item esperando na fila? */
async function filaTemItens(): Promise<boolean> {
  const { count } = await banco
    .from("google_tarefas_fila")
    .select("atividade_id", { count: "exact", head: true })
    .lt("tentativas", 5);
  return (count ?? 0) > 0;
}

/*
  DOIS JEITOS DE ACORDAR (decisão do Felipe, 30/11/2026):

  - pelo gatilho do banco, assim que uma tarefa entra na fila, com
    `{ "apenasIda": true }`: só a ida, para a tarefa chegar ao Google na hora;
  - pelo pg_cron, a cada 2 minutos: ida e volta, porque o Google não avisa
    quando a pessoa conclui uma tarefa lá.

  NUNCA DUAS AO MESMO TEMPO. Duas rodadas pegando o mesmo item da fila
  criariam a mesma tarefa duas vezes no Google. `google_tarefas_tentar_iniciar`
  é a trava (uma linha com prazo de validade, que sobrevive a uma rodada que
  morra no meio). Quem não pega a trava sai na hora; quem pega, antes de soltar,
  confere se entrou item novo durante a rodada e roda de novo.
*/
Deno.serve(async (requisicao) => {
  const token = requisicao.headers.get("x-motor-token") ?? "";
  const { data: valido } = await banco.rpc("motor_token_valido", { p_token: token });
  if (!valido) return responder({ erro: "nao autorizado" }, 401);

  let pedido: { apenasIda?: unknown } = {};
  try {
    pedido = await requisicao.json();
  } catch {
    /* corpo vazio: rodada completa */
  }
  const apenasIda = pedido.apenasIda === true;

  const { data: pegou } = await banco.rpc("google_tarefas_tentar_iniciar", { p_segundos: 120 });
  if (!pegou) return responder({ ocupado: true });

  const rodadas: Record<string, unknown>[] = [];
  try {
    rodadas.push(await rodada(!apenasIda));
    // Entrou tarefa enquanto rodava? Mais duas voltas de ida, no máximo.
    for (let i = 0; i < 2 && (await filaTemItens()); i++) {
      rodadas.push(await rodada(false));
    }
  } finally {
    await banco.rpc("google_tarefas_liberar");
  }

  return responder({ apenasIda, rodadas });
});
