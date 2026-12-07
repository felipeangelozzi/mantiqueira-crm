"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { Button, Icone, IconeTarefa, StatusBadge, TextField } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatarDataHora, isoParaDataHoraLocal } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import {
  SITUACAO_TAREFA,
  DICA_RAP,
  SIGLA_RAP,
  situacaoDaTarefa,
} from "@/lib/rotulos";
import {
  tipoNaTela,
  tiposAtivos,
  type TipoDeTarefa,
} from "@/lib/tiposTarefa";
import { ordenarTarefas, proximaTarefaPadrao } from "@/lib/tarefas";
import type { TarefaAberta } from "@/lib/consultas/tarefas";
import type { SincronizacaoDaTarefa } from "@/lib/consultas/googleTarefas";
import {
  concluirTarefa,
  criarTarefa,
  salvarTarefa,
  type DadosDaTarefa,
} from "./acoesTarefa";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

/** Quanto tempo o "Desfazer" fica na tela depois de concluir. */
const SEGUNDOS_PARA_DESFAZER = 5;

export interface Responsavel {
  id: string;
  nome: string;
}

/* --------------------------------------------------------- Formulário */

export interface ValoresDaTarefa {
  id?: string;
  /** A chave do tipo, como está em `tarefa_tipos`. Não é mais lista fechada. */
  tipo: string;
  titulo: string;
  /** "2026-10-16T09:00" */
  venceEm: string;
  responsavelId: string | null;
  descricao: string;
}

export interface DialogoTarefaProps {
  negocioId: string;
  /** Todos os tipos cadastrados. O seletor mostra os ativos. */
  tipos: TipoDeTarefa[];
  cabecalho: string;
  subtitulo?: string;
  inicial?: Partial<ValoresDaTarefa>;
  responsaveis: Responsavel[];
  meuId: string | null;
  feriados: string[];
  rotuloSalvar?: string;
  rotuloCancelar?: string;
  aoFechar: () => void;
  /** Recebe o id da tarefa gravada. */
  aoSalvar?: (id: string) => void;
}

/**
 * O formulário da tarefa, um diálogo só, usado pelo "+ Tarefa", pela edição e
 * pelo "Qual é o próximo passo?" que abre ao concluir.
 */
export function DialogoTarefa({
  negocioId,
  tipos,
  cabecalho,
  subtitulo,
  inicial,
  responsaveis,
  meuId,
  feriados,
  rotuloSalvar,
  rotuloCancelar = "Cancelar",
  aoFechar,
  aoSalvar,
}: DialogoTarefaProps) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  /*
    O seletor mostra os tipos ATIVOS. A exceção é a tarefa que já está
    gravada com um tipo inativado depois: ele continua na lista, marcado,
    para editar o título de uma tarefa antiga não trocar o tipo dela sem
    ninguém pedir.
  */
  const oferecidos = useMemo(() => {
    const ativos = tiposAtivos(tipos);
    const atual = inicial?.tipo;
    if (!atual || ativos.some((t) => t.chave === atual)) return ativos;
    const inativo = tipos.find((t) => t.chave === atual);
    return inativo ? [...ativos, inativo] : ativos;
  }, [tipos, inicial?.tipo]);

  const [tipo, setTipo] = useState<string>(
    inicial?.tipo ?? oferecidos[0]?.chave ?? "",
  );
  const [titulo, setTitulo] = useState(inicial?.titulo ?? "");
  // Padrão: próximo dia útil às 9h, que é quando o comercial liga de novo.
  const [venceEm, setVenceEm] = useState(
    inicial?.venceEm || proximaTarefaPadrao(new Date(), new Set(feriados)),
  );
  const [responsavelId, setResponsavelId] = useState(
    inicial?.responsavelId ?? meuId ?? "",
  );
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");

  const editando = !!inicial?.id;

  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape" && !pendente) aoFechar();
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aoFechar, pendente]);

  function salvar() {
    setErro(null);
    const dados: DadosDaTarefa = {
      negocioId,
      tipo,
      titulo,
      venceEm,
      responsavelId: responsavelId || null,
      descricao,
    };

    iniciar(async () => {
      const estado = inicial?.id
        ? await salvarTarefa(inicial.id, dados)
        : await criarTarefa(dados);

      if (estado.erro) {
        setErro(estado.erro);
        return;
      }

      aoSalvar?.(estado.id ?? inicial?.id ?? "");
      aoFechar();
      router.refresh();
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={cabecalho}
      className="fixed inset-0 z-modal flex items-end justify-center overflow-y-auto bg-espaco-profundo/70 p-0 md:items-center md:p-6"
    >
      <div className="flex max-h-full w-full max-w-[520px] flex-col overflow-y-auto rounded-t-painel border border-linha bg-superficie md:rounded-painel">
        <header className="flex items-start justify-between gap-3 border-b border-linha px-5 py-4">
          <div>
            <h2 className="m-0 text-[17px] font-semibold">{cabecalho}</h2>
            {subtitulo ? (
              <p className="mt-1 text-[12.5px] text-texto-suave">{subtitulo}</p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={aoFechar}
            disabled={pendente}
            className="inline-flex size-9 flex-none cursor-pointer items-center justify-center rounded-controle text-texto-suave hover:bg-superficie-2"
          >
            <Icone nome="fechar" tamanho={16} />
          </button>
        </header>

        <div className="flex flex-col gap-4 px-5 py-4">
          <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
            <legend className="p-0 text-[12.5px] text-texto-suave">Tipo</legend>
            <div className="flex flex-wrap gap-2">
              {oferecidos.map((item) => (
                <button
                  key={item.chave}
                  type="button"
                  aria-pressed={tipo === item.chave}
                  onClick={() => setTipo(item.chave)}
                  className={cn(
                    "inline-flex h-toque cursor-pointer items-center gap-2 rounded-controle border px-3.5 text-[12.5px] font-semibold md:h-controle",
                    tipo === item.chave
                      ? "border-acento bg-acento-fundo text-acento"
                      : "border-linha bg-superficie text-texto-2 hover:bg-superficie-2",
                  )}
                >
                  <IconeTarefa
                    nome={item.icone}
                    tamanho={15}
                    cor={tipo === item.chave ? undefined : item.cor}
                  />
                  {item.nome}
                  {item.ativo ? null : (
                    <span className="font-normal text-texto-suave">(inativo)</span>
                  )}
                </button>
              ))}
              {oferecidos.length === 0 ? (
                <p className="m-0 text-[12.5px] text-texto-suave">
                  Nenhum tipo de tarefa ativo. Cadastre em Configurações &gt; Tipos
                  de tarefa.
                </p>
              ) : null}
            </div>
          </fieldset>

          <TextField
            rotulo="O que precisa ser feito"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Ligar para confirmar a proposta"
            autoFocus
          />

          <div className="grid gap-3 md:grid-cols-2">
            <TextField
              rotulo="Data e hora"
              type="datetime-local"
              value={venceEm}
              onChange={(e) => setVenceEm(e.target.value)}
            />

            <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
              Responsável
              <select
                value={responsavelId}
                onChange={(e) => setResponsavelId(e.target.value)}
                className={ENTRADA}
              >
                <option value="">Sem responsável</option>
                {responsaveis.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nome}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
            Descrição (opcional)
            <textarea
              rows={3}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              className="rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
            />
          </label>

          {erro ? (
            <p role="alert" className="m-0 text-[12.5px] text-erro">
              {erro}
            </p>
          ) : null}
        </div>

        <footer className="sticky bottom-0 flex justify-end gap-2 border-t border-linha bg-superficie px-5 pb-[calc(14px+env(safe-area-inset-bottom,0px))] pt-3.5 md:pb-3.5">
          <Button onClick={aoFechar} disabled={pendente}>
            {rotuloCancelar}
          </Button>
          <Button variante="primario" onClick={salvar} disabled={pendente}>
            {pendente
              ? "Salvando…"
              : (rotuloSalvar ?? (editando ? "Salvar" : "Criar tarefa"))}
          </Button>
        </footer>
      </div>
    </div>
  );
}

/** "+ Tarefa", sempre visível no negócio (lei de Fitts, discovery seção 8). */
export function BotaoNovaTarefa({
  negocioId,
  tipos,
  responsaveis,
  meuId,
  feriados,
  rotulo = "+ Tarefa",
  variante = "secundario",
}: {
  negocioId: string;
  tipos: TipoDeTarefa[];
  responsaveis: Responsavel[];
  meuId: string | null;
  feriados: string[];
  rotulo?: string;
  variante?: "primario" | "secundario" | "fantasma";
}) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <Button variante={variante} onClick={() => setAberto(true)}>
        {rotulo}
      </Button>
      {aberto ? (
        <DialogoTarefa
          negocioId={negocioId}
          tipos={tipos}
          cabecalho="Nova tarefa"
          subtitulo="Todo negócio aberto precisa de um próximo passo com data."
          responsaveis={responsaveis}
          meuId={meuId}
          feriados={feriados}
          aoFechar={() => setAberto(false)}
        />
      ) : null}
    </>
  );
}

/* ----------------------------------------------------------- Conclusão */

/** A tarefa que acabou de ser concluída e ainda dá para desfazer. */
interface Desfazivel {
  id: string;
  titulo: string;
}

/**
 * Concluir é otimista: a tarefa some da lista na hora, o "Qual é o próximo
 * passo?" abre em seguida e o "Desfazer" fica 5 segundos na tela. Quem pula
 * deixa o negócio sem tarefa, e ele cai no alerta (critério 16).
 */
function useConclusao(aoMudar: () => void) {
  const [concluidas, setConcluidas] = useState<string[]>([]);
  const [desfazivel, setDesfazivel] = useState<Desfazivel | null>(null);
  const [proximoPasso, setProximoPasso] = useState<TarefaAberta | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [, iniciar] = useTransition();
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (relogio.current) clearTimeout(relogio.current);
    };
  }, []);

  const concluir = useCallback(
    (tarefa: TarefaAberta) => {
      const id = tarefa.id;
      if (!id) return;

      setErro(null);
      setConcluidas((atuais) => [...atuais, id]);
      // O próximo passo é pedido já, com tipo e responsável repetidos: é a
      // mesma conversa continuando.
      setProximoPasso(tarefa);
      setDesfazivel({ id, titulo: tarefa.titulo ?? "Tarefa" });

      if (relogio.current) clearTimeout(relogio.current);
      relogio.current = setTimeout(() => {
        setDesfazivel(null);
        // Só agora o servidor recarrega: durante a janela de desfazer, o
        // alerta "sem tarefa" ficaria piscando.
        aoMudar();
      }, SEGUNDOS_PARA_DESFAZER * 1000);

      iniciar(async () => {
        const estado = await concluirTarefa(id, true);
        if (estado.erro) {
          setConcluidas((atuais) => atuais.filter((v) => v !== id));
          setDesfazivel(null);
          setProximoPasso(null);
          setErro(estado.erro);
        }
      });
    },
    [aoMudar],
  );

  const desfazer = useCallback(() => {
    const alvo = desfazivel;
    if (!alvo) return;

    if (relogio.current) clearTimeout(relogio.current);
    setDesfazivel(null);
    setProximoPasso(null);
    setConcluidas((atuais) => atuais.filter((v) => v !== alvo.id));

    iniciar(async () => {
      // Desfazer só reabre a tarefa: nada mais do negócio é tocado.
      const estado = await concluirTarefa(alvo.id, false);
      if (estado.erro) {
        setConcluidas((atuais) => [...atuais, alvo.id]);
        setErro(estado.erro);
        return;
      }
      aoMudar();
    });
  }, [desfazivel, aoMudar]);

  return {
    concluidas,
    desfazivel,
    proximoPasso,
    erro,
    concluir,
    desfazer,
    fecharProximoPasso: () => setProximoPasso(null),
    limparErro: () => setErro(null),
  };
}

/* ------------------------------------------------------- Lista e item */

export interface ListaDeTarefasProps {
  tarefas: TarefaAberta[];
  /** Todos os tipos cadastrados, ativos e inativos: a lista mostra os dois. */
  tipos: TipoDeTarefa[];
  responsaveis: Responsavel[];
  meuId: string | null;
  feriados: string[];
  /** Mostra o negócio em cada item. No detalhe do negócio ele é redundante. */
  comNegocio?: boolean;
  /** Deixa editar a tarefa pelo título. Vale no detalhe do negócio. */
  comEdicao?: boolean;
  /** Estado no Google Tarefas, por id da tarefa (ADM-76). Sem ele, nada aparece. */
  sincronizacao?: Record<string, SincronizacaoDaTarefa>;
  vazio?: ReactNode;
  className?: string;
}

/**
 * A lista de tarefas abertas, com "Concluir" em cada item. É a mesma nos
 * três lugares: bloco do negócio, seção Tarefas da tela Hoje e lista
 * `/tarefas`, para a ação não mudar de forma conforme a tela.
 */
export function ListaDeTarefas({
  tarefas,
  tipos,
  responsaveis,
  meuId,
  feriados,
  comNegocio = false,
  comEdicao = false,
  sincronizacao,
  vazio,
  className,
}: ListaDeTarefasProps) {
  const router = useRouter();
  const aoMudar = useCallback(() => router.refresh(), [router]);
  const conclusao = useConclusao(aoMudar);
  const [editando, setEditando] = useState<TarefaAberta | null>(null);

  // A ordem é a mesma em toda tela: vencidas primeiro, depois vencimento e,
  // no mesmo dia, o negócio que vale mais (critério 18).
  const visiveis = useMemo(
    () =>
      ordenarTarefas(tarefas).filter(
        (t) => !t.id || !conclusao.concluidas.includes(t.id),
      ),
    [tarefas, conclusao.concluidas],
  );

  return (
    <>
      {conclusao.erro ? (
        <p
          role="alert"
          className="m-0 border-b border-linha bg-erro-fundo px-5 py-2.5 text-[12.5px] text-erro"
        >
          {conclusao.erro}
        </p>
      ) : null}

      {visiveis.length === 0 ? (
        (vazio ?? null)
      ) : (
        <ul className={cn("m-0 flex list-none flex-col divide-y divide-linha p-0", className)}>
          {visiveis.map((tarefa) => (
            <ItemDeTarefa
              key={tarefa.id}
              tarefa={tarefa}
              tipos={tipos}
              comNegocio={comNegocio}
              sincronizacao={tarefa.id ? sincronizacao?.[tarefa.id] : undefined}
              aoConcluir={() => conclusao.concluir(tarefa)}
              aoEditar={comEdicao ? () => setEditando(tarefa) : undefined}
            />
          ))}
        </ul>
      )}

      {/* "Qual é o próximo passo?": repete tipo e responsável da que acabou. */}
      {conclusao.proximoPasso?.negocio_id ? (
        <DialogoTarefa
          negocioId={conclusao.proximoPasso.negocio_id}
          tipos={tipos}
          cabecalho="Qual é o próximo passo?"
          subtitulo={
            comNegocio && conclusao.proximoPasso.negocio_titulo
              ? `${conclusao.proximoPasso.negocio_titulo} ficou sem tarefa em aberto.`
              : "Sem uma próxima tarefa, o negócio entra no alerta."
          }
          inicial={{
            // O tipo da que acabou se repete: é a mesma conversa seguindo.
            tipo: conclusao.proximoPasso.tipo ?? undefined,
            responsavelId: conclusao.proximoPasso.responsavel_id,
          }}
          responsaveis={responsaveis}
          meuId={meuId}
          feriados={feriados}
          rotuloSalvar="Criar tarefa"
          rotuloCancelar="Agora não"
          aoFechar={conclusao.fecharProximoPasso}
        />
      ) : null}

      {editando?.id && editando.negocio_id ? (
        <DialogoTarefa
          negocioId={editando.negocio_id}
          tipos={tipos}
          cabecalho="Editar tarefa"
          inicial={{
            id: editando.id,
            tipo: editando.tipo ?? undefined,
            titulo: editando.titulo ?? "",
            venceEm: isoParaDataHoraLocal(editando.vence_em),
            responsavelId: editando.responsavel_id,
            descricao: editando.descricao ?? "",
          }}
          responsaveis={responsaveis}
          meuId={meuId}
          feriados={feriados}
          aoFechar={() => setEditando(null)}
        />
      ) : null}

      {conclusao.desfazivel ? (
        <AvisoDesfazer
          titulo={conclusao.desfazivel.titulo}
          aoDesfazer={conclusao.desfazer}
        />
      ) : null}
    </>
  );
}

export function ItemDeTarefa({
  tarefa,
  tipos,
  comNegocio,
  sincronizacao,
  aoConcluir,
  aoEditar,
}: {
  tarefa: TarefaAberta;
  tipos: TipoDeTarefa[];
  comNegocio?: boolean;
  sincronizacao?: SincronizacaoDaTarefa;
  aoConcluir: () => void;
  aoEditar?: () => void;
}) {
  const situacao = situacaoDaTarefa(tarefa);
  const vencida = situacao === "vencida";
  // Tarefa de tipo inativado, ou de tipo que não existe mais, continua com o
  // nome e o ícone certos: quem resolve isso é `tipoNaTela`.
  const tipo = tipoNaTela(tipos, tarefa.tipo);

  return (
    <li
      className={cn(
        "flex flex-col gap-2 px-5 py-3.5 md:flex-row md:items-center md:gap-4",
        // Vencida é alerta, e precisa saltar aos olhos (critério 20).
        vencida && "border-l-2 border-l-erro bg-erro-fundo/30",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex size-8 flex-none items-center justify-center rounded-xl",
          vencida ? "bg-erro-fundo text-erro" : "bg-acento-fundo text-acento",
        )}
      >
        <IconeTarefa nome={tipo.icone} tamanho={16} />
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          {aoEditar ? (
            <button
              type="button"
              onClick={aoEditar}
              className="cursor-pointer border-0 bg-transparent p-0 text-left text-[13px] font-semibold text-texto hover:underline"
            >
              {tarefa.titulo}
            </button>
          ) : (
            <span className="text-[13px] font-semibold text-texto">{tarefa.titulo}</span>
          )}
          <StatusBadge tom={SITUACAO_TAREFA[situacao].tom}>
            {SITUACAO_TAREFA[situacao].rotulo}
          </StatusBadge>
          {/* Google Tarefas (ADM-76): discreto quando foi, atenção quando falhou. */}
          {sincronizacao?.erro ? (
            <span
              title={`Não sincronizou com o Google Tarefas: ${sincronizacao.erro}`}
              className="inline-flex text-atencao"
            >
              <Icone nome="alerta" tamanho={14} />
              <span className="sr-only">
                Não sincronizou com o Google Tarefas: {sincronizacao.erro}
              </span>
            </span>
          ) : sincronizacao?.sincronizada ? (
            <span title="No Google Tarefas" className="inline-flex text-texto-suave">
              <IconeTarefa nome="calendar-days" tamanho={14} />
              <span className="sr-only">No Google Tarefas</span>
            </span>
          ) : null}
        </div>

        {comNegocio && tarefa.negocio_id ? (
          <Link
            href={`/negocios/${tarefa.negocio_id}`}
            className="truncate text-[12.5px] text-acento no-underline hover:underline"
          >
            {tarefa.negocio_titulo}
          </Link>
        ) : null}

        <span className="text-[12px] text-texto-suave">
          {tipo.nome}
          {" · "}
          {formatarDataHora(tarefa.vence_em)}
          {" · "}
          {tarefa.responsavel_nome ?? "Sem responsável"}
          {/* O valor que aparece é o mesmo que manda na ordem da lista. */}
          {comNegocio ? (
            <span title={DICA_RAP}>
              {` · ${formatarMoeda(tarefa.rap)} de ${SIGLA_RAP}`}
            </span>
          ) : null}
        </span>
      </div>

      {/* "Concluir" grande, porque é a ação do dia a dia (lei de Fitts). */}
      <Button
        variante="secundario"
        icone="check"
        tamanho="toque"
        onClick={aoConcluir}
        className="flex-none md:h-controle"
      >
        Concluir
      </Button>
    </li>
  );
}

/** A faixa de desfazer, que fica 5 segundos depois de concluir. */
function AvisoDesfazer({
  titulo,
  aoDesfazer,
}: {
  titulo: string;
  aoDesfazer: () => void;
}) {
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom,0px))] z-folha-mais mx-auto flex w-[min(420px,calc(100%-2rem))] items-center justify-between gap-3 rounded-card border border-linha bg-superficie px-4 py-3 shadow-flutuante md:bottom-6"
    >
      <span className="min-w-0 truncate text-[12.5px] text-texto-2">
        <span className="font-semibold text-texto">Concluída:</span> {titulo}
      </span>
      <Button variante="fantasma" onClick={aoDesfazer} className="flex-none">
        Desfazer
      </Button>
    </div>
  );
}
