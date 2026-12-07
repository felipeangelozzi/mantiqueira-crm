import Link from "next/link";
import { Abas, Banner, Card, EmptyState } from "@/components/ui";
import { EsqueletoDeLista } from "@/components/listas/Paginacao";
import { tarefasDeHoje } from "@/lib/consultas/tarefas";
import { getTiposTarefa } from "@/lib/consultas/tiposTarefa";
import { sincronizacaoDasTarefas } from "@/lib/consultas/googleTarefas";
import { queryDeTarefas, FILTROS_TAREFAS_PADRAO } from "@/lib/filtros";
import { ListaDeTarefas, type Responsavel } from "../negocios/Tarefas";

export interface SecaoTarefasProps {
  /** "minhas" (padrão) ou "todas". */
  visao: string;
  meuId: string | null;
  responsaveis: Responsavel[];
  feriados: string[];
}

/**
 * Seção Tarefas da tela Hoje: só o que está vencido e o que vence hoje
 * (decisão do Felipe em 15/10/2026). A tela Hoje é o que fazer agora, e
 * listar semanas à frente ali enterra o que importa (lei de Miller). O que
 * vence depois está inteiro em `/tarefas`, a um clique.
 *
 * Fica separada de "Precisa de ação", que é só resposta de sequência: cada
 * seção com um propósito (BIBLIA.md, seção 3).
 */
export async function SecaoTarefas({
  visao,
  meuId,
  responsaveis,
  feriados,
}: SecaoTarefasProps) {
  const minhas = visao !== "todas";
  // Os tipos vêm de `tarefa_tipos`. O `cache` da requisição faz a tela
  // inteira consultar uma vez só, mesmo com vários blocos pedindo.
  const [resultado, tiposDeTarefa] = await Promise.all([
    tarefasDeHoje(meuId, minhas),
    getTiposTarefa(),
  ]);

  if (resultado.situacao === "erro") {
    return (
      <Card titulo="Tarefas" semPadding>
        <div className="border-t border-linha p-5">
          <Banner
            tom="erro"
            titulo="Não foi possível carregar as tarefas."
            texto="Tente de novo em instantes. Nada do que está marcado se perde."
          />
        </div>
      </Card>
    );
  }

  const { tarefas, totalAbertas, negociosSemTarefa } = resultado.dados;
  const sincronizacao = await sincronizacaoDasTarefas(tarefas.map((t) => t.id));

  // O link leva o mesmo recorte de responsável, para a consulta continuar de
  // onde a seção parou.
  const hrefTodas = `/tarefas${queryDeTarefas({
    ...FILTROS_TAREFAS_PADRAO,
    responsavel: minhas && meuId ? [meuId] : [],
  })}`;

  const verTodas = (
    <Link
      href={hrefTodas}
      className="text-[12.5px] text-acento no-underline hover:underline"
    >
      Ver todas as tarefas ({totalAbertas})
    </Link>
  );

  return (
    <Card
      titulo={`Tarefas ${tarefas.length}`}
      subtitulo="Vencidas e de hoje, com o negócio que vale mais na frente."
      acao={
        <Abas
          rotulo="De quem são as tarefas"
          atual={minhas ? "minhas" : "todas"}
          abas={[
            { valor: "minhas", rotulo: "Minhas tarefas", href: "/hoje" },
            { valor: "todas", rotulo: "Todas", href: "/hoje?tarefas=todas" },
          ]}
        />
      }
      semPadding
    >
      <div className="border-t border-linha">
        <ListaDeTarefas
          tarefas={tarefas}
          tipos={tiposDeTarefa}
          responsaveis={responsaveis}
          meuId={meuId}
          feriados={feriados}
          comNegocio
          sincronizacao={sincronizacao}
          vazio={
            <EmptyState
              icone="check"
              titulo="Nada vencido nem para hoje"
              texto={
                totalAbertas
                  ? "O que vence mais para a frente está na lista de tarefas."
                  : "Todo negócio aberto precisa de um próximo passo com data."
              }
              acao={verTodas}
            />
          }
        />

        {/*
         * O contador é sempre de todos os negócios abertos, mesmo com o
         * filtro em "Minhas tarefas": ele mede a meta do time, que é toda
         * tratativa aberta ter um próximo passo (discovery, seção 4, H1).
         */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-linha px-5 py-3">
          <span className="text-[12.5px] text-texto-suave">
            Negócios sem tarefa (todos):{" "}
            <span
              className={
                negociosSemTarefa
                  ? "font-semibold tabular-nums text-atencao"
                  : "font-semibold tabular-nums text-sucesso"
              }
            >
              {negociosSemTarefa}
            </span>
          </span>
          <div className="flex flex-wrap items-center gap-4">
            {negociosSemTarefa ? (
              <Link
                href="/negocios?sem_tarefa=1"
                className="text-[12.5px] text-acento no-underline hover:underline"
              >
                Ver os negócios sem tarefa
              </Link>
            ) : null}
            {verTodas}
          </div>
        </div>
      </div>
    </Card>
  );
}

/** Esqueleto da seção, no formato real das linhas. */
export function EsqueletoTarefas() {
  return <EsqueletoDeLista linhas={4} colunas={4} />;
}
