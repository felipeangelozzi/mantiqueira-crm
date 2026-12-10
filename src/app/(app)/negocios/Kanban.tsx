"use client";

import Link from "next/link";
import { COR_DO_GRUPO } from "@/lib/regiao";
import { LinkInstagram } from "@/components/ui/LinkInstagram";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  Button,
  EmptyState,
  Explicacao,
  Icone,
  LogoEmpresa,
  Menu,
  StatusBadge,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatarDataCurta } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import {
  DICA_RAP,
  EXPLICACAO_RAP,
  ROTULO_VALOR,
  SIGLA_RAP,
  tomDaNatureza,
} from "@/lib/rotulos";
import { tipoNaTela, type TipoDeTarefa } from "@/lib/tiposTarefa";
import type { MotivoPerda, NegocioDaLista } from "@/lib/consultas/negocios";
import type { Etapa } from "@/lib/consultas/negocios";
import type { CampoDaEtapa } from "@/lib/campos";
import { moverEtapa } from "./acoes";
import { camposPendentesDaEtapa } from "./acoesCampos";
import { DialogoMover } from "./DialogoMover";

export interface ColunaEnviada {
  etapa: Etapa;
  cartoes: NegocioDaLista[];
  total: number;
  /** O total da coluna: a Receita Anual Potencial, valor principal
   * do negócio desde a ADM-39. No banco a coluna é `rap`. */
  somaGanhoAnual: number;
  somaSetup: number;
  somaMensal: number;
}

export interface KanbanProps {
  colunas: ColunaEnviada[];
  motivos: MotivoPerda[];
  /**
   * Todos os tipos cadastrados. O cartão mostra o tipo da próxima tarefa, que
   * pode ser de um tipo já inativado: o nome continua o certo.
   */
  tipos: TipoDeTarefa[];
  /** Endereço da visão Lista com os filtros atuais, para "ver todos". */
  hrefDaLista: string;
  /** Caminho do logo por id de empresa. A view do negócio não traz o logo. */
  logos?: Record<string, string>;
  /**
   * Falso quando a pessoa só visualiza este funil (ADM-65). O cartão deixa de
   * ser arrastável: oferecer o arrasto e desfazer o movimento depois seria
   * pior do que não oferecer (heurística 5, prevenção de erros). A trava de
   * verdade é a policy, que recusa o UPDATE.
   */
  podeMover?: boolean;
}

/** Para onde o cartão foi solto, enquanto o banco não confirma. */
interface Movido {
  negocioId: string;
  etapaId: string;
}

export function Kanban({
  colunas,
  motivos,
  tipos,
  hrefDaLista,
  logos = {},
  podeMover = true,
}: KanbanProps) {
  const router = useRouter();
  const [, iniciar] = useTransition();
  const [movidos, setMovidos] = useState<Movido[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<string | null>(null);
  /**
   * O que o diálogo da mudança precisa: a etapa de destino, os obrigatórios
   * ainda vazios dela e se ela pede motivo de perda. Os dois vêm juntos num
   * diálogo só (critérios 11 e 22).
   */
  const [pedindo, setPedindo] = useState<{
    negocio: NegocioDaLista;
    etapa: Etapa;
    campos: CampoDaEtapa[];
  } | null>(null);

  /**
   * As colunas da tela são as do servidor mais os movimentos otimistas que
   * ainda não voltaram. Assim o cartão troca de coluna na hora (lei de
   * Doherty) e volta sozinho se o banco recusar (critério 13).
   */
  const colunasNaTela = useMemo(() => {
    if (!movidos.length) return colunas;

    const destino = new Map(movidos.map((m) => [m.negocioId, m.etapaId]));
    const todos = colunas.flatMap((c) => c.cartoes);

    return colunas.map((coluna) => {
      const cartoes = todos.filter((n) => {
        const paraOndeFoi = n.id ? destino.get(n.id) : undefined;
        return paraOndeFoi
          ? paraOndeFoi === coluna.etapa.id
          : n.etapa_id === coluna.etapa.id;
      });
      return {
        ...coluna,
        cartoes,
        total: cartoes.length,
        somaGanhoAnual: cartoes.reduce(
          (s, n) => s + (n.rap ?? 0),
          0,
        ),
        somaSetup: cartoes.reduce((s, n) => s + (n.valor_setup ?? 0), 0),
        somaMensal: cartoes.reduce((s, n) => s + (n.valor_mensal ?? 0), 0),
      };
    });
  }, [colunas, movidos]);

  const total = colunas.reduce((soma, c) => soma + c.total, 0);

  /** Põe o cartão na coluna nova antes de o banco responder (lei de Doherty). */
  function marcarOtimista(negocioId: string, etapaId: string) {
    setMovidos((atuais) => [
      ...atuais.filter((m) => m.negocioId !== negocioId),
      { negocioId, etapaId },
    ]);
  }

  function desfazerOtimista(negocioId: string) {
    setMovidos((atuais) => atuais.filter((m) => m.negocioId !== negocioId));
  }

  /**
   * Soltar o cartão: o movimento aparece na hora e, enquanto isso, a tela
   * pergunta ao banco o que a etapa de destino exige. Com obrigatório vazio
   * ou com natureza Perdido, abre o formulário curto; cancelar devolve o
   * cartão (critérios 11, 13 e 22).
   */
  function soltar(negocio: NegocioDaLista, etapa: Etapa) {
    if (!negocio.id || negocio.etapa_id === etapa.id) return;

    const id = negocio.id;
    setErro(null);
    marcarOtimista(id, etapa.id);

    iniciar(async () => {
      const pendentes = await camposPendentesDaEtapa(id, etapa.id);

      if (pendentes.erro) {
        desfazerOtimista(id);
        setErro(pendentes.erro);
        return;
      }

      if (pendentes.campos.length || etapa.natureza === "perdido") {
        setPedindo({ negocio, etapa, campos: pendentes.campos });
        return;
      }

      const estado = await moverEtapa(id, etapa.id);
      if (estado.erro) {
        desfazerOtimista(id);
        setErro(estado.erro);
        return;
      }
      desfazerOtimista(id);
      router.refresh();
    });
  }

  if (total === 0) {
    return (
      <div className="overflow-hidden rounded-card border border-linha bg-superficie">
        <EmptyState
          icone="mais"
          titulo="Nenhum negócio neste funil"
          texto="Comece pelo primeiro: título, empresa ou contato, e o valor."
          acao={
            <Button href={hrefDaLista} variante="fantasma">
              Ver na Lista
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <>
      {erro ? (
        <p
          role="alert"
          className="rounded-card border border-erro bg-erro-fundo px-3.5 py-2.5 text-[12.5px] text-erro"
        >
          {erro}
        </p>
      ) : null}

      {/* Celular: uma aba por etapa, porque arrastar não funciona bem no dedo. */}
      <AbasDoCelular
        colunas={colunasNaTela}
        aoMover={soltar}
        logos={logos}
        podeMover={podeMover}
        className="md:hidden"
      />

      <div
        className="hidden snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:flex"
        aria-label="Funil de negócios"
      >
        {colunasNaTela.map((coluna) => (
          <section
            key={coluna.etapa.id}
            aria-label={coluna.etapa.nome}
            onDragOver={(e) => {
              if (!podeMover) return;
              e.preventDefault();
              setAlvo(coluna.etapa.id);
            }}
            onDragLeave={() => setAlvo((a) => (a === coluna.etapa.id ? null : a))}
            onDrop={(e) => {
              if (!podeMover) return;
              e.preventDefault();
              setAlvo(null);
              const id = e.dataTransfer.getData("text/plain") || arrastando;
              const negocio = colunasNaTela
                .flatMap((c) => c.cartoes)
                .find((n) => n.id === id);
              if (negocio) soltar(negocio, coluna.etapa);
            }}
            className={cn(
              "flex w-[300px] flex-none snap-start flex-col rounded-card border bg-fundo",
              alvo === coluna.etapa.id ? "border-acento" : "border-linha",
            )}
          >
            <header className="flex flex-col gap-1 border-b border-linha px-3 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="min-w-0 text-[12.5px] font-semibold">
                  <span className="block truncate" title={coluna.etapa.nome}>
                    {coluna.etapa.nome}
                  </span>
                </h3>
                <span className="flex-none rounded-full border border-linha px-2 text-[12px] tabular-nums text-texto-2">
                  {coluna.total}
                </span>
              </div>
              {/* O total é a Receita Anual Potencial; único e mensal
                  ficam pequenos ao lado, somados separados entre si. */}
              <div className="flex flex-col gap-0.5">
                <span className="flex items-baseline gap-1.5 text-[13px] font-semibold tabular-nums text-texto">
                  {formatarMoeda(coluna.somaGanhoAnual)}
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
                    {SIGLA_RAP}
                  </span>
                  {/* Uma explicação por coluna, no total: no cartão ela se
                      repetiria em cada negócio e viraria ruído. */}
                  <Explicacao titulo={ROTULO_VALOR.rap} largura={320}>
                    <p className="m-0">{EXPLICACAO_RAP.padrao}</p>
                  </Explicacao>
                </span>
                <div className="flex flex-wrap gap-x-3 text-[11.5px] tabular-nums text-texto-suave">
                  <span>{formatarMoeda(coluna.somaSetup)} único</span>
                  <span>{formatarMoeda(coluna.somaMensal)}/mês</span>
                </div>
              </div>
            </header>

            <div className="flex max-h-[62dvh] flex-col gap-2 overflow-y-auto p-2">
              {coluna.cartoes.length === 0 ? (
                <p className="px-2 py-6 text-center text-[12.5px] text-texto-suave">
                  Nenhum negócio nesta etapa
                </p>
              ) : null}

              {coluna.cartoes.map((negocio) => (
                <Cartao
                  key={negocio.id}
                  negocio={negocio}
                  tipos={tipos}
                  logoPath={logos[negocio.empresa_id ?? ""] ?? null}
                  arrastando={arrastando === negocio.id}
                  podeMover={podeMover}
                  colunas={colunasNaTela}
                  aoMover={(etapa) => soltar(negocio, etapa)}
                  aoComecar={() => setArrastando(negocio.id ?? null)}
                  aoTerminar={() => setArrastando(null)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      {pedindo ? (
        <DialogoMover
          negocioId={pedindo.negocio.id as string}
          negocioTitulo={pedindo.negocio.titulo ?? "Negócio"}
          etapaId={pedindo.etapa.id}
          etapaNome={pedindo.etapa.nome}
          campos={pedindo.campos}
          pedeMotivo={pedindo.etapa.natureza === "perdido"}
          motivos={motivos}
          aoCancelar={() => {
            desfazerOtimista(pedindo.negocio.id as string);
            setPedindo(null);
          }}
          aoMover={() => {
            desfazerOtimista(pedindo.negocio.id as string);
            setPedindo(null);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}

function Cartao({
  negocio,
  tipos,
  logoPath,
  arrastando,
  podeMover,
  colunas,
  aoMover,
  aoComecar,
  aoTerminar,
}: {
  negocio: NegocioDaLista;
  tipos: TipoDeTarefa[];
  logoPath: string | null;
  arrastando: boolean;
  podeMover: boolean;
  colunas: ColunaEnviada[];
  aoMover: (etapa: Etapa) => void;
  aoComecar: () => void;
  aoTerminar: () => void;
}) {
  return (
    <article
      draggable={podeMover}
      onDragStart={(e) => {
        if (!podeMover) return;
        e.dataTransfer.setData("text/plain", negocio.id ?? "");
        e.dataTransfer.effectAllowed = "move";
        aoComecar();
      }}
      onDragEnd={aoTerminar}
      className={cn(
        "rounded-card border bg-superficie p-2.5",
        podeMover && "cursor-grab active:cursor-grabbing",
        arrastando ? "border-acento opacity-60" : "border-linha",
        negocio.sem_tarefa && "border-l-2 border-l-atencao",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          href={`/negocios/${negocio.id}`}
          className="block min-w-0 flex-1 text-[13px] font-semibold text-texto no-underline hover:underline"
        >
          {negocio.titulo}
        </Link>
        {/* Mover sem arrastar: atalho para funil comprido, em que a etapa de
            destino fica fora da tela. Passa pelas mesmas regras do arrasto
            (obrigatórios da etapa, motivo de perda). */}
        {podeMover ? (
          <MenuMover
            colunas={colunas}
            etapaAtual={negocio.etapa_id}
            aoEscolher={aoMover}
            compacto
          />
        ) : null}
      </div>
      <p className="flex min-w-0 items-center gap-1.5 text-[12px] text-texto-suave">
        {negocio.empresa_id ? (
          <LogoEmpresa
            empresa={{ nome: negocio.empresa_nome, logo_path: logoPath }}
            tamanho={16}
          />
        ) : null}
        <span className="truncate">
          {negocio.empresa_nome ?? negocio.contato_nome ?? "Sem empresa"}
        </span>
        {negocio.empresa_grupo ? (
          <span
            className="ml-auto flex-none rounded-full px-1.5 text-[10.5px] font-semibold"
            style={{ color: "#12192B", background: COR_DO_GRUPO[negocio.empresa_grupo as "A" | "B" | "C"] ?? COR_DO_GRUPO.sem }}
            title={negocio.empresa_score !== null ? `Score ${negocio.empresa_score}` : undefined}
          >
            {negocio.empresa_grupo}
          </span>
        ) : null}
      </p>
      <LinkInstagram
        instagram={negocio.empresa_instagram}
        className="block truncate text-[11.5px] text-acento underline-offset-4 hover:underline"
      />

      {/* O valor potencial (a soma dos equipamentos) é o valor principal do
          negócio. Na prospecção ele ainda é zero: só aparece quando há equipamento. */}
      {(negocio.rap ?? 0) > 0 ? (
      <div className="mt-2 flex flex-col gap-0.5">
        <span
          className="flex items-baseline gap-1.5 text-[14px] font-semibold tabular-nums text-texto"
          title={DICA_RAP}
        >
          {formatarMoeda(negocio.rap)}
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
            {SIGLA_RAP}
          </span>
        </span>
        <div className="flex flex-wrap gap-x-3 text-[11.5px] tabular-nums text-texto-suave">
          <span>{formatarMoeda(negocio.valor_setup)} único</span>
          <span>{formatarMoeda(negocio.valor_mensal)}/mês</span>
        </div>
      </div>
      ) : null}

      <div className="mt-2 flex flex-col gap-1 text-[11.5px] text-texto-suave">
        {/* Tarefa vencida é alerta, não próximo passo (critério 20). */}
        {(negocio.tarefas_vencidas ?? 0) > 0 ? (
          <span className="font-semibold text-erro">
            {negocio.tarefas_vencidas} vencida
            {negocio.tarefas_vencidas === 1 ? "" : "s"}
          </span>
        ) : null}
        {negocio.sem_tarefa ? (
          <span className="font-semibold text-atencao">Sem tarefa</span>
        ) : (
          <span className="truncate">
            {negocio.proxima_tarefa_tipo
              ? tipoNaTela(tipos, negocio.proxima_tarefa_tipo).nome
              : ""}
            {negocio.proxima_tarefa_em
              ? ` · ${formatarDataCurta(negocio.proxima_tarefa_em)}`
              : ""}
          </span>
        )}
        <span>
          {negocio.responsavel_nome ?? "Sem responsável"} · {negocio.dias_na_etapa ?? 0}{" "}
          dia{(negocio.dias_na_etapa ?? 0) === 1 ? "" : "s"}
        </span>
      </div>
    </article>
  );
}

/**
 * Celular: uma aba por etapa e o menu "Mover para…" no cartão. Arrastar com o
 * dedo é impreciso e some com o cartão atrás do dedo (discovery, seção 10).
 */
function AbasDoCelular({
  colunas,
  aoMover,
  logos,
  podeMover,
  className,
}: {
  colunas: ColunaEnviada[];
  aoMover: (negocio: NegocioDaLista, etapa: Etapa) => void;
  logos: Record<string, string>;
  podeMover: boolean;
  className?: string;
}) {
  const [aba, setAba] = useState(0);
  const atual = colunas[Math.min(aba, colunas.length - 1)];
  if (!atual) return null;

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
        {colunas.map((coluna, i) => (
          <button
            key={coluna.etapa.id}
            type="button"
            onClick={() => setAba(i)}
            aria-pressed={i === aba}
            className={cn(
              "inline-flex h-toque flex-none cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[12.5px] font-semibold",
              i === aba
                ? "border-acento bg-tag-fundo text-tag-texto"
                : "border-linha bg-superficie text-texto-2",
            )}
          >
            {coluna.etapa.nome}
            <span className="tabular-nums opacity-80">{coluna.total}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-0.5">
        <span className="text-[14px] font-semibold tabular-nums text-texto">
          {formatarMoeda(atual.somaGanhoAnual)}
        </span>
        <div className="flex flex-wrap gap-x-3 text-[12px] tabular-nums text-texto-suave">
          <span>{formatarMoeda(atual.somaSetup)} único</span>
          <span>{formatarMoeda(atual.somaMensal)}/mês</span>
        </div>
      </div>

      <ul className="flex flex-col gap-2">
        {atual.cartoes.length === 0 ? (
          <li className="rounded-card border border-linha bg-superficie px-4 py-6 text-center text-[12.5px] text-texto-suave">
            Nenhum negócio nesta etapa
          </li>
        ) : null}

        {atual.cartoes.map((negocio) => (
          <li
            key={negocio.id}
            className={cn(
              "rounded-card border bg-superficie p-3",
              negocio.sem_tarefa ? "border-l-2 border-l-atencao border-linha" : "border-linha",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <Link
                href={`/negocios/${negocio.id}`}
                className="min-w-0 flex-1 text-sm font-semibold text-texto no-underline"
              >
                {negocio.titulo}
              </Link>
              {podeMover ? (
                <MenuMover
                  colunas={colunas}
                  etapaAtual={negocio.etapa_id}
                  aoEscolher={(etapa) => aoMover(negocio, etapa)}
                />
              ) : null}
            </div>
            <p className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-texto-suave">
              {negocio.empresa_id ? (
                <LogoEmpresa
                  empresa={{
                    nome: negocio.empresa_nome,
                    logo_path: logos[negocio.empresa_id] ?? null,
                  }}
                  tamanho={18}
                />
              ) : null}
              <span className="truncate">
                {negocio.empresa_nome ?? negocio.contato_nome ?? "Sem empresa"}
              </span>
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] tabular-nums text-texto-2">
              {/*
                No dedo não existe hover, e o `title` do cartão do computador
                nunca abria aqui: a RAP é o número que manda na ordem da
                coluna e ficava sem explicação no celular (ADM-74).
              */}
              <span className="flex items-baseline gap-1.5 font-semibold">
                {formatarMoeda(negocio.rap)}
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
                  {SIGLA_RAP}
                </span>
                <Explicacao titulo={ROTULO_VALOR.rap} largura={320}>
                  <p className="m-0">{EXPLICACAO_RAP.padrao}</p>
                </Explicacao>
              </span>
              <span className="text-texto-suave">
                {formatarMoeda(negocio.valor_setup)} único
              </span>
              <span className="text-texto-suave">
                {formatarMoeda(negocio.valor_mensal)}/mês
              </span>
              {(negocio.tarefas_vencidas ?? 0) > 0 ? (
                <span className="font-semibold text-erro">
                  {negocio.tarefas_vencidas} vencida
                  {negocio.tarefas_vencidas === 1 ? "" : "s"}
                </span>
              ) : null}
              {negocio.sem_tarefa ? (
                <span className="font-semibold text-atencao">Sem tarefa</span>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MenuMover({
  colunas,
  etapaAtual,
  aoEscolher,
  compacto = false,
}: {
  colunas: ColunaEnviada[];
  etapaAtual: string | null;
  aoEscolher: (etapa: Etapa) => void;
  /** No cartão do computador: botão pequeno, que não briga com o título. */
  compacto?: boolean;
}) {
  return (
    <div className="flex-none">
      <Menu
        titulo="Mover para…"
        largura={220}
        gatilho={(p) => (
          <button
            {...p}
            type="button"
            aria-label="Mover para…"
            title="Mover para…"
            draggable={false}
            className={cn(
              "inline-flex cursor-pointer items-center justify-center rounded-controle border border-linha text-texto-2",
              compacto
                ? "h-6 gap-1 px-1.5 text-[11px] font-semibold hover:border-acento hover:text-texto"
                : "h-toque w-toque",
            )}
          >
            {compacto ? "Mover" : null}
            <Icone nome="seta" tamanho={compacto ? 12 : 16} />
          </button>
        )}
        itens={colunas.map((coluna) => ({
          chave: coluna.etapa.id,
          desativado: coluna.etapa.id === etapaAtual,
          aoEscolher: () => aoEscolher(coluna.etapa),
          conteudo: (
            <StatusBadge tom={tomDaNatureza(coluna.etapa.natureza)}>
              {coluna.etapa.nome}
            </StatusBadge>
          ),
        }))}
      />
    </div>
  );
}
