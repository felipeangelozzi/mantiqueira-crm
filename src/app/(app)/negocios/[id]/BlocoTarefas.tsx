import { Card, EmptyState, IconeTarefa, ViaClaude } from "@/components/ui";
import { formatarDataHora } from "@/lib/datas";
import { tipoNaTela, type TipoDeTarefa } from "@/lib/tiposTarefa";
import type { TarefasDoNegocio } from "@/lib/consultas/tarefas";
import type { SincronizacaoDaTarefa } from "@/lib/consultas/googleTarefas";
import { BotaoNovaTarefa, ListaDeTarefas, type Responsavel } from "../Tarefas";

/**
 * Bloco Tarefas do detalhe do negócio: as abertas na frente, vencidas em
 * destaque, e as concluídas recolhidas, porque elas são histórico e não
 * próximo passo (discovery, seção 3).
 */
export function BlocoTarefas({
  negocioId,
  tarefas,
  tipos,
  responsaveis,
  meuId,
  feriados,
  sincronizacao,
}: {
  negocioId: string;
  tarefas: TarefasDoNegocio;
  /** Todos os tipos: o histórico de concluídas também mostra os inativos. */
  tipos: TipoDeTarefa[];
  responsaveis: Responsavel[];
  meuId: string | null;
  feriados: string[];
  sincronizacao?: Record<string, SincronizacaoDaTarefa>;
}) {
  const { abertas, concluidas } = tarefas;

  return (
    <Card
      titulo={`Tarefas ${abertas.length}`}
      subtitulo="Todo negócio aberto precisa de uma tarefa com data."
      acao={
        <BotaoNovaTarefa
          negocioId={negocioId}
          tipos={tipos}
          responsaveis={responsaveis}
          meuId={meuId}
          feriados={feriados}
        />
      }
      semPadding
    >
      <div className="border-t border-linha">
        <ListaDeTarefas
          tarefas={abertas}
          tipos={tipos}
          responsaveis={responsaveis}
          meuId={meuId}
          feriados={feriados}
          comEdicao
          sincronizacao={sincronizacao}
          vazio={
            <EmptyState
              icone="relogio"
              titulo="Nenhuma tarefa em aberto"
              texto="Sem um próximo passo com data, este negócio entra no alerta."
            />
          }
        />

        {concluidas.length ? (
          <details className="border-t border-linha">
            <summary className="cursor-pointer px-5 py-3 text-[12.5px] text-texto-suave">
              Concluídas ({concluidas.length})
            </summary>
            <ul className="m-0 flex list-none flex-col divide-y divide-linha border-t border-linha p-0">
              {concluidas.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-5 py-3">
                  <span
                    aria-hidden="true"
                    className="inline-flex size-7 flex-none items-center justify-center rounded-lg bg-sucesso-fundo text-sucesso"
                  >
                    <IconeTarefa nome={tipoNaTela(tipos, t.tipo).icone} tamanho={14} />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[12.5px] text-texto-2 line-through">
                      {t.titulo ?? "Tarefa"}
                    </span>
                    <span className="text-[11.5px] text-texto-suave">
                      Concluída em {formatarDataHora(t.concluida_em ?? t.vence_em)}{" "}
                      <ViaClaude origem={t.concluida_via ?? t.origem} />
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </Card>
  );
}
