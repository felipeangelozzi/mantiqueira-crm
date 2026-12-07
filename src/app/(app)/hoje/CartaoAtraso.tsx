import Link from "next/link";
import { Banner, Button, KpiCard } from "@/components/ui";
import { pontualidadeDoMes, statusGoogleTarefas } from "@/lib/consultas/googleTarefas";
import { mesEmSaoPaulo, precisaReconectar, resumoDoAtraso } from "@/lib/googleTarefas";

/**
 * A meta do ADM-38 na tela Hoje: "Atraso no mês: X% · meta 10%".
 *
 * A conta é de `vw_pontualidade_tarefas` (tarefa que venceu no mês e foi
 * concluída depois do dia do vencimento, em São Paulo, ou segue aberta). É a
 * mesma que o MCP devolve em `pontualidade_tarefas`.
 *
 * Junto, o aviso de acesso expirado do Google Tarefas: a pessoa planeja o dia
 * pela agenda, e uma sincronização parada sem aviso derruba a meta calada.
 */
export async function CartaoAtraso({ usuarioId }: { usuarioId: string }) {
  const [pontualidade, status] = await Promise.all([
    pontualidadeDoMes(usuarioId, mesEmSaoPaulo()),
    statusGoogleTarefas(),
  ]);

  const resumo = pontualidade ? resumoDoAtraso(pontualidade) : null;

  return (
    <div className="flex flex-col gap-3">
      {precisaReconectar(status) ? (
        <Banner
          tom="atencao"
          titulo="O acesso ao Google Tarefas expirou."
          texto="Suas tarefas pararam de ir para a lista Mantiqueira."
          acao={<Button href="/configuracoes">Reconectar</Button>}
        />
      ) : null}

      <KpiCard
        rotulo="Atraso no mês"
        valor={resumo ? resumo.valor : "0%"}
        tom={resumo && !resumo.dentroDaMeta ? "atencao" : "acento"}
        detalhe={
          resumo ? (
            <Link href="/tarefas" className="text-texto-suave no-underline hover:underline">
              {resumo.detalhe}
            </Link>
          ) : (
            "Nenhuma tarefa venceu este mês ainda."
          )
        }
        className="max-w-[360px]"
      />
    </div>
  );
}
