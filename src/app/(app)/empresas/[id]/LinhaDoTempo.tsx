import { EmptyState, Icone, IconeTarefa, ViaClaude, type NomeIcone } from "@/components/ui";
import { formatarData, formatarDataHora } from "@/lib/datas";
import { ehRegistroDoSistema } from "@/lib/rotulos";
import { tipoNaTela, type TipoDeTarefa } from "@/lib/tiposTarefa";
import type { Atividade } from "@/lib/consultas/empresas";
import { BotaoTarefa } from "./BotaoTarefa";

/**
 * Os quatro registros do sistema têm desenho próprio e fixo. Os tipos de
 * tarefa não estão aqui: desde 19/11/2026 o ícone deles vem de
 * `tarefa_tipos`, e quem desenha é `IconeTarefa`.
 */
const ICONE_DO_SISTEMA: Record<string, NomeIcone> = {
  resposta: "responder",
  formulario: "email",
  nota: "info",
  tarefa: "check",
};

export function LinhaDoTempo({
  empresaId,
  atividades,
  autores,
  tipos,
}: {
  empresaId: string;
  atividades: Atividade[];
  autores: Map<string, string>;
  /** Todos os tipos cadastrados: o histórico também mostra os inativos. */
  tipos: TipoDeTarefa[];
}) {
  if (atividades.length === 0) {
    return (
      <EmptyState
        icone="info"
        titulo="Nenhuma atividade registrada"
        texto="Registre uma nota, uma ligação ou uma reunião para começar a linha do tempo desta empresa."
      />
    );
  }

  return (
    <ul className="divide-y divide-linha">
      {atividades.map((a) => {
        const doSistema = ehRegistroDoSistema(a.tipo);
        // Tipo de tarefa inativado, ou excluído, continua com nome e ícone.
        const tipo = tipoNaTela(tipos, a.tipo);
        const autor = a.criado_por ? autores.get(a.criado_por) : null;

        return (
          <li key={a.id} className="flex gap-3 px-5 py-4">
            <span className="mt-0.5 inline-flex size-8 flex-none items-center justify-center rounded-md bg-acento-fundo text-acento">
              {doSistema ? (
                <Icone nome={ICONE_DO_SISTEMA[a.tipo] ?? "info"} tamanho={16} />
              ) : (
                <IconeTarefa nome={tipo.icone} tamanho={16} cor={tipo.cor} />
              )}
            </span>

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="t-rotulo text-texto-suave">
                    {tipo.nome}
                  </span>
                  {a.titulo ? (
                    <span className="font-semibold text-texto">{a.titulo}</span>
                  ) : null}
                </div>
                <span className="flex-none text-[12.5px] text-texto-suave tabular-nums">
                  {formatarDataHora(a.ocorrido_em)}
                </span>
              </div>

              {a.descricao ? (
                <p className="whitespace-pre-line text-[13px] text-texto-2">{a.descricao}</p>
              ) : null}

              <div className="flex flex-wrap items-center gap-2 text-xs text-texto-suave">
                {a.tipo === "tarefa" && a.vence_em ? (
                  <span>Vence em {formatarData(a.vence_em)}</span>
                ) : null}
                {autor ? (
                  <span>
                    {autor} <ViaClaude origem={a.origem} />
                  </span>
                ) : (
                  <ViaClaude origem={a.origem} comPonto={false} />
                )}
                {a.tipo === "tarefa" ? (
                  <BotaoTarefa
                    empresaId={empresaId}
                    atividadeId={a.id}
                    concluida={a.concluida}
                  />
                ) : null}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
