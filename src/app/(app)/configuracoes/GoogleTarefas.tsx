import { Banner, Card } from "@/components/ui";
import { statusGoogleTarefas } from "@/lib/consultas/googleTarefas";
import {
  avisoAntesDeConectar,
  precisaReconectar,
  tempoDesde,
} from "@/lib/googleTarefas";
import { BotaoConectarTarefas, BotaoDesconectarTarefas } from "./BotoesGoogleTarefas";

/**
 * O cartão "Google Tarefas" de Configurações (ADM-76).
 *
 * Lê `vw_google_tarefas_status`, que só devolve a conta de quem está logado.
 * Três estados: desconectado (com o aviso de quantas tarefas vão subir),
 * conectado (última sincronização, quantas foram, fila e erros) e acesso
 * expirado (aviso e "Reconectar").
 */
export async function GoogleTarefas({ voltarPara }: { voltarPara: string }) {
  const status = await statusGoogleTarefas();
  const reconectar = precisaReconectar(status);

  if (!status || !status.conectado) {
    return (
      <Card>
        <div className="flex flex-col gap-3">
          <p className="m-0 max-w-[560px] text-[13px] text-texto-2">
            Suas tarefas do CRM aparecem numa lista &quot;Mantiqueira&quot; no seu Google, e o
            que você concluir lá conclui aqui.
          </p>
          <p className="m-0 text-[13px] text-texto">
            {avisoAntesDeConectar(status?.abertas ?? 0, status?.abertasVencidas ?? 0)}
          </p>
          <BotaoConectarTarefas voltarPara={voltarPara} />
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex flex-col gap-3">
        {reconectar ? (
          <Banner
            tom="atencao"
            titulo="O acesso ao Google Tarefas expirou."
            texto="Reconecte para voltar a sincronizar."
            acao={<BotaoConectarTarefas reconectar voltarPara={voltarPara} />}
          />
        ) : null}

        <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-[max-content_1fr]">
          <dt className="text-texto-suave">Conta</dt>
          <dd className="m-0 text-texto">{status.email}</dd>
          <dt className="text-texto-suave">Lista</dt>
          <dd className="m-0 text-texto">Mantiqueira</dd>
          <dt className="text-texto-suave">Última sincronização</dt>
          <dd className="m-0 text-texto">{tempoDesde(status.ultimaSincronizacao)}</dd>
          <dt className="text-texto-suave">Sincronizadas</dt>
          <dd className="m-0 tabular-nums text-texto">
            {status.sincronizadas} {status.sincronizadas === 1 ? "tarefa" : "tarefas"}
          </dd>
        </dl>

        {status.pendentes > 0 ? (
          <p role="status" className="m-0 text-[13px] text-texto-2">
            Enviando {status.pendentes} {status.pendentes === 1 ? "tarefa" : "tarefas"} para o
            Google…
          </p>
        ) : null}
        {status.comErro > 0 ? (
          <p className="m-0 text-[13px] text-atencao">
            {status.comErro} {status.comErro === 1 ? "tarefa não sincronizou" : "tarefas não sincronizaram"}.
            Elas mostram o motivo na lista de tarefas.
          </p>
        ) : null}

        <BotaoDesconectarTarefas />
      </div>
    </Card>
  );
}

export function EsqueletoGoogleTarefas() {
  return <div className="h-[140px] animate-pulse rounded-card border border-linha bg-superficie" />;
}
