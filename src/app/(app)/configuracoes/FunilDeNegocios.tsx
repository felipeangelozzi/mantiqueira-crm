"use client";

import Link from "next/link";
import {
  IconeDaVisibilidade,
  QuemVeOFunil,
} from "@/components/funil/QuemVeOFunil";
import { ehVisibilidadeFunil, VISIBILIDADE_FUNIL } from "@/lib/rotulos";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Card, EmptyState, Icone, StatusBadge, Switch, Tag } from "@/components/ui";
import { BotaoExportar } from "@/components/listas/Ordem";
import { cn } from "@/lib/cn";
import { resumoDaCobranca } from "@/lib/produto";
import {
  lerPrazoDigitado,
  PRAZO_MINIMO,
  resumoDaCobrancaDaEtapa,
  SEM_PRAZO,
} from "@/lib/funilEtapas";
import { CALCULO_LINHA, NATUREZA_ETAPA, rotuloDe, tomDaNatureza } from "@/lib/rotulos";
import type {
  CampoDeEtapa,
  CobrancaDoCatalogo,
  Configuracao,
  Etapa,
  Funil,
  LinhaDeNegocio,
  MotivoPerda,
  PoliticaDaLinha,
  Produto,
} from "@/lib/consultas/negocios";
import { CamposDaEtapa } from "./CamposDaEtapa";
import { PoliticaComercial, TrocarCalculo } from "./PoliticaComercial";
import {
  ativarEtapa,
  ativarFunil,
  ativarMotivo,
  criarEtapa,
  criarFunil,
  criarMotivo,
  salvarEtapa,
  salvarFunil,
  salvarMotivo,
  trocarOrdemEtapas,
  trocarOrdemFunis,
  type EstadoAcao,
} from "./acoesFunil";
import {
  ativarLinha,
  ativarProduto,
  criarLinha,
  criarProduto,
  salvarLinha,
  trocarOrdemLinhas,
} from "./acoesProduto";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

const NATUREZAS = Object.keys(NATUREZA_ETAPA);

/** Nada tem Excluir: tudo é inativado, e inativar pede confirmação. */
function confirmarInativacao(oque: string, nome: string): boolean {
  return window.confirm(
    `Inativar ${oque} "${nome}"? Ele some dos seletores e continua nos registros antigos. Dá para reativar depois.`,
  );
}

export function FunilDeNegocios({
  dados,
  podeEditar,
  linhaFiltrada,
  superAdmin,
}: {
  dados: Configuracao;
  /** Quem tem `configuracoes = edita`. Quem não tem vê a mesma tela, sem as ações. */
  podeEditar: boolean;
  /** Id da linha de negócio escolhida no filtro de produtos, vinda da URL. */
  linhaFiltrada: string;
  /** Quem vê o funil é só do Super Admin, e não da área configuracoes (ADM-65). */
  superAdmin: boolean;
}) {
  const [funilAberto, setFunilAberto] = useState(dados.funis[0]?.id ?? "");

  return (
    <div className="flex flex-col gap-4">
      {!podeEditar ? (
        <p className="rounded-card border border-linha bg-superficie px-4 py-3 text-[12.5px] text-texto-suave">
          Seu perfil vê esta configuração sem editar.
        </p>
      ) : null}

      <Funis
        funis={dados.funis}
        podeEditar={podeEditar}
        superAdmin={superAdmin}
        aberto={funilAberto}
        aoAbrir={setFunilAberto}
        etapas={dados.etapas}
        campos={dados.campos}
        negociosPorEtapa={dados.negociosPorEtapa}
      />
      <LinhasDeNegocio
        linhas={dados.linhas}
        politicas={dados.politicas}
        podeEditar={podeEditar}
        superAdmin={superAdmin}
      />
      <Produtos
        produtos={dados.produtos}
        linhas={dados.linhas}
        cobrancas={dados.cobrancas}
        imagens={dados.imagens}
        podeEditar={podeEditar}
        linhaFiltrada={linhaFiltrada}
      />
      <Motivos motivos={dados.motivos} podeEditar={podeEditar} />
    </div>
  );
}

/** Roda uma ação e mostra o erro que o banco devolveu. */
function useAcao() {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function rodar(acao: () => Promise<EstadoAcao>, aoTerminar?: () => void) {
    setErro(null);
    iniciar(async () => {
      const estado = await acao();
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      aoTerminar?.();
      router.refresh();
    });
  }

  return { pendente, erro, setErro, rodar };
}

function Erro({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p role="alert" className="text-[12.5px] text-erro">
      {texto}
    </p>
  );
}

/* ----------------------------------------------------------------- Funis */

function Funis({
  funis,
  podeEditar,
  superAdmin,
  aberto,
  aoAbrir,
  etapas,
  campos,
  negociosPorEtapa,
}: {
  funis: Funil[];
  superAdmin: boolean;
  podeEditar: boolean;
  aberto: string;
  aoAbrir: (id: string) => void;
  etapas: Etapa[];
  campos: CampoDeEtapa[];
  negociosPorEtapa: Record<string, number>;
}) {
  const { pendente, erro, rodar } = useAcao();
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");

  const ativos = funis.filter((f) => f.ativo);
  const inativos = funis.filter((f) => !f.ativo);

  return (
    <Card
      titulo="Funis"
      subtitulo="Cada funil tem suas etapas. Nada é excluído, só inativado."
      acao={
        podeEditar ? (
          <Button icone="mais" onClick={() => setCriando((v) => !v)}>
            Novo funil
          </Button>
        ) : null
      }
    >
      <div className="flex flex-col gap-3">
        <Erro texto={erro} />

        {criando && podeEditar ? (
          <div className="flex flex-col gap-2 rounded-card border border-linha p-3">
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome do funil"
              className={ENTRADA}
            />
            <input
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descrição (opcional)"
              className={ENTRADA}
            />
            <div className="flex justify-end gap-2">
              <Button onClick={() => setCriando(false)}>Cancelar</Button>
              <Button
                variante="primario"
                disabled={pendente}
                onClick={() =>
                  rodar(
                    () => criarFunil(nome, descricao),
                    () => {
                      setNome("");
                      setDescricao("");
                      setCriando(false);
                    },
                  )
                }
              >
                Criar
              </Button>
            </div>
          </div>
        ) : null}

        {funis.length === 0 ? (
          <EmptyState
            icone="mais"
            titulo="Nenhum funil cadastrado"
            texto="O primeiro funil abre a tela de Negócios."
          />
        ) : null}

        <ul className="flex flex-col gap-2">
          {ativos.map((funil, i) => (
            <LinhaFunil
              key={funil.id}
              funil={funil}
              podeEditar={podeEditar}
              superAdmin={superAdmin}
              expandido={aberto === funil.id}
              aoExpandir={() => aoAbrir(aberto === funil.id ? "" : funil.id)}
              podeSubir={i > 0}
              podeDescer={i < ativos.length - 1}
              aoSubir={() => rodar(() => trocarOrdemFunis(funil, ativos[i - 1]))}
              aoDescer={() => rodar(() => trocarOrdemFunis(funil, ativos[i + 1]))}
              etapas={etapas.filter((e) => e.funil_id === funil.id)}
              campos={campos}
              negociosPorEtapa={negociosPorEtapa}
            />
          ))}
        </ul>

        {inativos.length ? (
          <details className="rounded-card border border-linha">
            <summary className="cursor-pointer px-3 py-2 text-[12.5px] text-texto-suave">
              Inativos ({inativos.length})
            </summary>
            <ul className="flex flex-col gap-2 p-2">
              {inativos.map((funil) => (
                <li
                  key={funil.id}
                  className="flex items-center justify-between gap-2 rounded-card border border-linha px-3 py-2"
                >
                  <span className="text-[13px] text-texto-suave">{funil.nome}</span>
                  {podeEditar ? (
                    <Button
                      disabled={pendente}
                      onClick={() => rodar(() => ativarFunil(funil.id, true))}
                    >
                      Reativar
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </Card>
  );
}

function LinhaFunil({
  funil,
  podeEditar,
  superAdmin,
  expandido,
  aoExpandir,
  podeSubir,
  podeDescer,
  aoSubir,
  aoDescer,
  etapas,
  campos,
  negociosPorEtapa,
}: {
  funil: Funil;
  podeEditar: boolean;
  superAdmin: boolean;
  expandido: boolean;
  aoExpandir: () => void;
  podeSubir: boolean;
  podeDescer: boolean;
  aoSubir: () => void;
  aoDescer: () => void;
  etapas: Etapa[];
  campos: CampoDeEtapa[];
  negociosPorEtapa: Record<string, number>;
}) {
  const { pendente, erro, rodar } = useAcao();
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState(funil.nome);
  const [descricao, setDescricao] = useState(funil.descricao ?? "");

  const visibilidade = ehVisibilidadeFunil(funil.visibilidade)
    ? funil.visibilidade
    : "todos";

  return (
    <li className="rounded-card border border-linha">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
        <button
          type="button"
          onClick={aoExpandir}
          aria-expanded={expandido}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
        >
          <span
            aria-hidden="true"
            className={cn("text-texto-suave transition-transform", expandido && "rotate-180")}
          >
            <Icone nome="seta" tamanho={14} />
          </span>
          <span className="truncate text-[13px] font-semibold">{funil.nome}</span>
          <span className="flex-none text-[12px] text-texto-suave">
            {etapas.filter((e) => e.ativa).length} etapas
          </span>
        </button>

        {/*
          O sinal de que o funil não é de todo mundo, para quem só olha a
          lista. Sem ícone quer dizer "todo mundo", que é o padrão.
        */}
        {visibilidade !== "todos" ? (
          <span
            title={VISIBILIDADE_FUNIL[visibilidade].explica}
            className="inline-flex items-center gap-1.5 text-[12px] text-texto-suave"
          >
            <IconeDaVisibilidade visibilidade={visibilidade} tamanho={13} />
            {VISIBILIDADE_FUNIL[visibilidade].rotulo}
          </span>
        ) : null}

        {superAdmin ? (
          <QuemVeOFunil funilId={funil.id} funilNome={funil.nome} />
        ) : null}

        {podeEditar ? (
          <div className="flex items-center gap-1">
            <Button
              somenteIcone
              icone="seta"
              aria-label="Subir funil"
              disabled={!podeSubir || pendente}
              onClick={aoSubir}
              className="rotate-180"
            />
            <Button
              somenteIcone
              icone="seta"
              aria-label="Descer funil"
              disabled={!podeDescer || pendente}
              onClick={aoDescer}
            />
            <Button disabled={pendente} onClick={() => setEditando((v) => !v)}>
              Renomear
            </Button>
            <Button
              disabled={pendente}
              onClick={() => {
                if (confirmarInativacao("o funil", funil.nome)) {
                  rodar(() => ativarFunil(funil.id, false));
                }
              }}
            >
              Inativar
            </Button>
          </div>
        ) : null}
      </div>

      {erro ? (
        <div className="px-3 pb-2">
          <Erro texto={erro} />
        </div>
      ) : null}

      {editando && podeEditar ? (
        <div className="flex flex-col gap-2 border-t border-linha p-3">
          <input value={nome} onChange={(e) => setNome(e.target.value)} className={ENTRADA} />
          <input
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Descrição (opcional)"
            className={ENTRADA}
          />
          <div className="flex justify-end gap-2">
            <Button onClick={() => setEditando(false)}>Cancelar</Button>
            <Button
              variante="primario"
              disabled={pendente}
              onClick={() =>
                rodar(
                  () => salvarFunil(funil.id, nome, descricao),
                  () => setEditando(false),
                )
              }
            >
              Salvar
            </Button>
          </div>
        </div>
      ) : null}

      {expandido ? (
        <div className="border-t border-linha p-3">
          <Etapas
            funilId={funil.id}
            etapas={etapas}
            campos={campos}
            podeEditar={podeEditar}
            negociosPorEtapa={negociosPorEtapa}
          />
        </div>
      ) : null}
    </li>
  );
}

/* ---------------------------------------------------------------- Etapas */

function Etapas({
  funilId,
  etapas,
  campos,
  podeEditar,
  negociosPorEtapa,
}: {
  funilId: string;
  etapas: Etapa[];
  campos: CampoDeEtapa[];
  podeEditar: boolean;
  negociosPorEtapa: Record<string, number>;
}) {
  const { pendente, erro, rodar } = useAcao();
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState("");
  const [natureza, setNatureza] = useState("andamento");

  const ativas = etapas.filter((e) => e.ativa);
  const inativas = etapas.filter((e) => !e.ativa);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
          Etapas
        </h3>
        {podeEditar ? (
          <Button icone="mais" onClick={() => setCriando((v) => !v)}>
            Nova etapa
          </Button>
        ) : null}
      </div>

      <Erro texto={erro} />

      {criando && podeEditar ? (
        <div className="flex flex-col gap-2 rounded-card border border-linha p-3 md:flex-row md:items-end">
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome da etapa"
            className={ENTRADA}
          />
          <select
            value={natureza}
            onChange={(e) => setNatureza(e.target.value)}
            className={ENTRADA}
          >
            {NATUREZAS.map((n) => (
              <option key={n} value={n}>
                {rotuloDe(NATUREZA_ETAPA, n)}
              </option>
            ))}
          </select>
          <div className="flex flex-none justify-end gap-2">
            <Button onClick={() => setCriando(false)}>Cancelar</Button>
            <Button
              variante="primario"
              disabled={pendente}
              onClick={() =>
                rodar(
                  () => criarEtapa(funilId, nome, natureza),
                  () => {
                    setNome("");
                    setCriando(false);
                  },
                )
              }
            >
              Criar
            </Button>
          </div>
        </div>
      ) : null}

      {ativas.length === 0 ? (
        <p className="text-[12.5px] text-texto-suave">
          Nenhuma etapa ativa. O funil só aparece em Negócios com pelo menos uma.
        </p>
      ) : null}

      <ul className="flex flex-col gap-1.5">
        {ativas.map((etapa, i) => (
          <LinhaEtapa
            key={etapa.id}
            etapa={etapa}
            campos={campos.filter((c) => c.etapa_id === etapa.id)}
            podeEditar={podeEditar}
            negocios={negociosPorEtapa[etapa.id] ?? 0}
            podeSubir={i > 0}
            podeDescer={i < ativas.length - 1}
            aoSubir={() => rodar(() => trocarOrdemEtapas(etapa, ativas[i - 1]))}
            aoDescer={() => rodar(() => trocarOrdemEtapas(etapa, ativas[i + 1]))}
          />
        ))}
      </ul>

      {inativas.length ? (
        <details className="rounded-card border border-linha">
          <summary className="cursor-pointer px-3 py-2 text-[12.5px] text-texto-suave">
            Inativas ({inativas.length})
          </summary>
          <ul className="flex flex-col gap-1.5 p-2">
            {inativas.map((etapa) => (
              <li
                key={etapa.id}
                className="flex items-center justify-between gap-2 rounded-card border border-linha px-3 py-2"
              >
                <span className="text-[12.5px] text-texto-suave">
                  {etapa.nome} · {rotuloDe(NATUREZA_ETAPA, etapa.natureza)}
                </span>
                {podeEditar ? (
                  <Button
                    disabled={pendente}
                    onClick={() => rodar(() => ativarEtapa(etapa.id, true))}
                  >
                    Reativar
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function LinhaEtapa({
  etapa,
  campos,
  podeEditar,
  negocios,
  podeSubir,
  podeDescer,
  aoSubir,
  aoDescer,
}: {
  etapa: Etapa;
  campos: CampoDeEtapa[];
  podeEditar: boolean;
  negocios: number;
  podeSubir: boolean;
  podeDescer: boolean;
  aoSubir: () => void;
  aoDescer: () => void;
}) {
  const { pendente, erro, rodar } = useAcao();
  const [editando, setEditando] = useState(false);
  const [camposAbertos, setCamposAbertos] = useState(false);
  const [nome, setNome] = useState(etapa.nome);
  const [natureza, setNatureza] = useState(etapa.natureza);
  const [diasLimite, setDiasLimite] = useState(
    etapa.dias_limite == null ? "" : String(etapa.dias_limite),
  );
  const [pedeTarefa, setPedeTarefa] = useState(etapa.pede_tarefa !== false);

  /*
    Ganho e Perdido fecham o negócio, e negócio fechado não é cobrado: os
    dois campos nem aparecem nelas, para ninguém configurar algo que a
    `vw_negocios_lista` vai ignorar por `aberto` (heurística 5).

    NÃO É A NATUREZA DECIDINDO A COBRANÇA — isso saiu na ADM-73. Aqui ela só
    esconde um formulário que não teria efeito; para qualquer etapa aberta,
    inclusive congelada, as duas perguntas aparecem e valem.
  */
  const etapaAberta = natureza !== "ganho" && natureza !== "perdido";

  const camposAtivos = campos.filter((c) => c.ativo).length;

  return (
    <li className="rounded-card border border-linha px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tom={tomDaNatureza(etapa.natureza)}>{etapa.nome}</StatusBadge>
        <span className="text-[12px] text-texto-suave">
          {rotuloDe(NATUREZA_ETAPA, etapa.natureza)} ·{" "}
          {negocios === 0
            ? "vazia"
            : `${negocios} negócio${negocios === 1 ? "" : "s"}`}
          {/*
            A cobrança só entra no resumo das etapas abertas: em Ganho e
            Perdido ela não tem efeito, e dizer "não pede tarefa" ali daria a
            entender que é configuração, quando é consequência.
          */}
          {etapa.natureza !== "ganho" && etapa.natureza !== "perdido"
            ? ` · ${resumoDaCobrancaDaEtapa({
                pedeTarefa: etapa.pede_tarefa !== false,
                diasLimite: etapa.dias_limite,
              })}`
            : ""}
        </span>

        {podeEditar ? (
          <div className="ml-auto flex items-center gap-1">
            <Button
              somenteIcone
              icone="seta"
              aria-label="Subir etapa"
              disabled={!podeSubir || pendente}
              onClick={aoSubir}
              className="rotate-180"
            />
            <Button
              somenteIcone
              icone="seta"
              aria-label="Descer etapa"
              disabled={!podeDescer || pendente}
              onClick={aoDescer}
            />
            <Button disabled={pendente} onClick={() => setEditando((v) => !v)}>
              Editar
            </Button>
            <Button
              disabled={pendente}
              onClick={() => {
                if (confirmarInativacao("a etapa", etapa.nome)) {
                  rodar(() => ativarEtapa(etapa.id, false));
                }
              }}
            >
              Inativar
            </Button>
          </div>
        ) : null}
      </div>

      {/* Campos da etapa (ADM-33, etapa C). Não admin vê só leitura. */}
      <button
        type="button"
        onClick={() => setCamposAbertos((v) => !v)}
        aria-expanded={camposAbertos}
        className="mt-1.5 flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-[12px] text-texto-suave hover:text-texto"
      >
        <span
          aria-hidden="true"
          className={cn("transition-transform", camposAbertos && "rotate-180")}
        >
          <Icone nome="seta" tamanho={13} />
        </span>
        Campos da etapa
        <span className="tabular-nums">
          {camposAtivos === 0 ? "nenhum" : camposAtivos}
        </span>
      </button>

      {camposAbertos ? (
        <div className="mt-2 border-t border-linha pt-2">
          <CamposDaEtapa
            etapaId={etapa.id}
            campos={campos}
            podeEditar={podeEditar}
          />
        </div>
      ) : null}

      <Erro texto={erro} />

      {editando && podeEditar ? (
        <div className="mt-2 flex flex-col gap-3 border-t border-linha pt-2">
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <input value={nome} onChange={(e) => setNome(e.target.value)} className={ENTRADA} />
            <select
              value={natureza}
              onChange={(e) => setNatureza(e.target.value)}
              className={ENTRADA}
            >
              {NATUREZAS.map((n) => (
                <option key={n} value={n}>
                  {rotuloDe(NATUREZA_ETAPA, n)}
                </option>
              ))}
            </select>
          </div>

          {/*
            As duas perguntas da cobrança (ADM-73), uma embaixo da outra e
            cada uma com a sua linha de ajuda: são independentes, e lado a
            lado pareciam uma configuração só.
          */}
          {etapaAberta ? (
            <div className="flex flex-col gap-3 rounded-controle border border-linha p-3">
              <div className="flex flex-col gap-1">
                <Switch
                  ligado={pedeTarefa}
                  onChange={setPedeTarefa}
                  texto="Pede tarefa"
                />
                <span className="text-[12px] text-texto-suave">
                  Se desligado, negócios nesta etapa não aparecem como sem tarefa.
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <label className="flex flex-wrap items-center gap-1.5 text-[13px] text-texto-2">
                  Prazo na etapa
                  <input
                    type="number"
                    min={PRAZO_MINIMO}
                    inputMode="numeric"
                    value={diasLimite}
                    onChange={(e) => setDiasLimite(e.target.value)}
                    placeholder={SEM_PRAZO}
                    aria-label={`Prazo na etapa ${etapa.nome}, em dias`}
                    className={`${ENTRADA} w-[120px]`}
                  />
                  dias
                  {/*
                    O botão é o que torna "Sem prazo" uma escolha, e não um
                    campo que se esvazia: apagar número é ação de digitação,
                    escolher é ação de configuração (heurística 6).
                  */}
                  {diasLimite.trim() ? (
                    <Button onClick={() => setDiasLimite("")}>{SEM_PRAZO}</Button>
                  ) : (
                    <span className="text-[12px] font-semibold text-texto-2">
                      {SEM_PRAZO}
                    </span>
                  )}
                </label>
                <span className="text-[12px] text-texto-suave">
                  Sem prazo: o negócio nunca aparece como parado.
                </span>
              </div>
            </div>
          ) : null}

          <div className="flex flex-none justify-end gap-2">
            <Button onClick={() => setEditando(false)}>Cancelar</Button>
            <Button
              variante="primario"
              disabled={pendente}
              onClick={() => {
                const prazo = lerPrazoDigitado(diasLimite);
                if (!prazo.ok) {
                  rodar(async () => ({ erro: prazo.erro }));
                  return;
                }
                rodar(
                  () =>
                    salvarEtapa(
                      etapa.id,
                      nome,
                      natureza,
                      // Etapa fechada não cobra: o formulário nem apareceu.
                      etapaAberta ? prazo.dias : null,
                      etapaAberta ? pedeTarefa : true,
                    ),
                  () => setEditando(false),
                );
              }}
            >
              Salvar
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

/* ------------------------------------------------- Linhas de negócio */

/**
 * Linhas de negócio do catálogo (ADM-39), no mesmo molde dos motivos de
 * perda: criar, renomear, ordenar e inativar. Nada é excluído.
 */
function LinhasDeNegocio({
  linhas,
  politicas,
  podeEditar,
  superAdmin,
}: {
  linhas: LinhaDeNegocio[];
  /** A política comercial de cada linha molPay, por id da linha. */
  politicas: Record<string, PoliticaDaLinha>;
  podeEditar: boolean;
  /** Trocar como a linha calcula é só do Super Admin (30/10/2026). */
  superAdmin: boolean;
}) {
  const { pendente, erro, rodar } = useAcao();
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState("");

  const ativas = linhas.filter((l) => l.ativo);
  const inativas = linhas.filter((l) => !l.ativo);

  return (
    <Card
      titulo="Linhas de negócio"
      subtitulo="Agrupam os produtos do catálogo. Nada é excluído, só inativado."
      acao={
        podeEditar ? (
          <Button icone="mais" onClick={() => setCriando((v) => !v)}>
            Nova linha
          </Button>
        ) : null
      }
    >
      <div className="flex flex-col gap-3">
        <Erro texto={erro} />

        {criando && podeEditar ? (
          <div className="flex flex-col gap-2 rounded-card border border-linha p-3 md:flex-row md:items-center">
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome da linha, por exemplo Consultoria"
              className={ENTRADA}
            />
            <div className="flex flex-none justify-end gap-2">
              <Button onClick={() => setCriando(false)}>Cancelar</Button>
              <Button
                variante="primario"
                disabled={pendente}
                onClick={() =>
                  rodar(
                    () => criarLinha(nome),
                    () => {
                      setNome("");
                      setCriando(false);
                    },
                  )
                }
              >
                Criar
              </Button>
            </div>
          </div>
        ) : null}

        {linhas.length === 0 ? (
          <EmptyState
            icone="mais"
            titulo="Nenhuma linha de negócio"
            texto="A linha aparece no cadastro do produto e no filtro do catálogo."
          />
        ) : null}

        <ul className="flex flex-col gap-1.5">
          {ativas.map((linha, i) => (
            <LinhaDaLinha
              key={linha.id}
              linha={linha}
              politica={politicas[linha.id] ?? null}
              podeEditar={podeEditar}
              superAdmin={superAdmin}
              podeSubir={i > 0}
              podeDescer={i < ativas.length - 1}
              aoSubir={() => rodar(() => trocarOrdemLinhas(linha, ativas[i - 1]))}
              aoDescer={() => rodar(() => trocarOrdemLinhas(linha, ativas[i + 1]))}
            />
          ))}
        </ul>

        {inativas.length ? (
          <details className="rounded-card border border-linha">
            <summary className="cursor-pointer px-3 py-2 text-[12.5px] text-texto-suave">
              Inativas ({inativas.length})
            </summary>
            <ul className="flex flex-col gap-1.5 p-2">
              {inativas.map((linha) => (
                <li
                  key={linha.id}
                  className="flex items-center justify-between gap-2 rounded-card border border-linha px-3 py-2"
                >
                  <span className="text-[12.5px] text-texto-suave">{linha.nome}</span>
                  {podeEditar ? (
                    <Button
                      disabled={pendente}
                      onClick={() => rodar(() => ativarLinha(linha.id, true))}
                    >
                      Reativar
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </Card>
  );
}

function LinhaDaLinha({
  linha,
  politica,
  podeEditar,
  superAdmin,
  podeSubir,
  podeDescer,
  aoSubir,
  aoDescer,
}: {
  linha: LinhaDeNegocio;
  politica: PoliticaDaLinha | null;
  podeEditar: boolean;
  superAdmin: boolean;
  podeSubir: boolean;
  podeDescer: boolean;
  aoSubir: () => void;
  aoDescer: () => void;
}) {
  const { pendente, erro, rodar } = useAcao();
  const [editando, setEditando] = useState(false);
  const [politicaAberta, setPoliticaAberta] = useState(false);
  const [nome, setNome] = useState(linha.nome);

  const molpay = linha.calculo === "molpay";

  return (
    <li className="rounded-card border border-linha px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[13px]">{linha.nome}</span>

        {/* Como a linha calcula fica à vista de todo mundo, inclusive de quem
            não edita: é o que explica por que o valor do negócio é o que é
            (heuristica 1, visibilidade do estado do sistema). */}
        {molpay ? <Tag variante="contorno">{CALCULO_LINHA.molpay}</Tag> : null}

        {molpay ? (
          <Button disabled={pendente} onClick={() => setPoliticaAberta((v) => !v)}>
            {politicaAberta ? "Fechar política" : "Política comercial"}
          </Button>
        ) : null}

        {podeEditar ? (
          <div className="flex items-center gap-1">
            <Button
              somenteIcone
              icone="seta"
              aria-label="Subir linha de negócio"
              disabled={!podeSubir || pendente}
              onClick={aoSubir}
              className="rotate-180"
            />
            <Button
              somenteIcone
              icone="seta"
              aria-label="Descer linha de negócio"
              disabled={!podeDescer || pendente}
              onClick={aoDescer}
            />
            <Button disabled={pendente} onClick={() => setEditando((v) => !v)}>
              Renomear
            </Button>
            <Button
              disabled={pendente}
              onClick={() => {
                if (confirmarInativacao("a linha de negócio", linha.nome)) {
                  rodar(() => ativarLinha(linha.id, false));
                }
              }}
            >
              Inativar
            </Button>
          </div>
        ) : null}
      </div>

      <Erro texto={erro} />

      {editando && podeEditar ? (
        <div className="mt-2 flex flex-col gap-3 border-t border-linha pt-2">
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <input value={nome} onChange={(e) => setNome(e.target.value)} className={ENTRADA} />
            <div className="flex flex-none justify-end gap-2">
              <Button onClick={() => setEditando(false)}>Cancelar</Button>
              <Button
                variante="primario"
                disabled={pendente}
                onClick={() =>
                  rodar(
                    () => salvarLinha(linha.id, nome),
                    () => setEditando(false),
                  )
                }
              >
                Salvar
              </Button>
            </div>
          </div>

          {superAdmin ? <TrocarCalculo linha={linha} /> : null}
        </div>
      ) : null}

      {politicaAberta && molpay ? (
        <div className="mt-2 border-t border-linha pt-3">
          <PoliticaComercial
            linhaId={linha.id}
            politica={politica}
            podeEditar={podeEditar}
          />
        </div>
      ) : null}
    </li>
  );
}

/* -------------------------------------------------------------- Produtos */

/** Quantas cobranças aparecem no resumo da lista antes do "+N". */
const COBRANCAS_NO_RESUMO = 3;

function Produtos({
  produtos,
  linhas,
  cobrancas,
  imagens,
  podeEditar,
  linhaFiltrada,
}: {
  produtos: Produto[];
  linhas: LinhaDeNegocio[];
  cobrancas: CobrancaDoCatalogo[];
  imagens: Record<string, string>;
  podeEditar: boolean;
  linhaFiltrada: string;
}) {
  const router = useRouter();
  const { pendente, erro, rodar } = useAcao();
  const [criando, setCriando] = useState(false);

  const nomeDaLinha = new Map(linhas.map((l) => [l.id, l.nome]));

  const porProduto = new Map<string, CobrancaDoCatalogo[]>();
  for (const c of cobrancas) {
    if (!c.ativo) continue;
    const atuais = porProduto.get(c.produto_id);
    if (atuais) atuais.push(c);
    else porProduto.set(c.produto_id, [c]);
  }

  // O filtro vive na URL, para o link ser compartilhável e o Excel sair com
  // o mesmo recorte da tela.
  const filtrados = linhaFiltrada
    ? produtos.filter((p) =>
        linhaFiltrada === "sem"
          ? !p.linha_negocio_id
          : p.linha_negocio_id === linhaFiltrada,
      )
    : produtos;

  const ativos = filtrados.filter((p) => p.ativo);
  const inativos = filtrados.filter((p) => !p.ativo);

  function trocarFiltro(valor: string) {
    const query = new URLSearchParams({ aba: "funil" });
    if (valor) query.set("linha", valor);
    router.push(`/configuracoes?${query.toString()}`);
  }

  return (
    <Card
      titulo="Produtos"
      subtitulo="O negócio copia as cobranças do catálogo. Mudar aqui não altera negócios antigos."
      acao={
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por linha de negócio"
            value={linhaFiltrada}
            onChange={(e) => trocarFiltro(e.target.value)}
            className="h-controle rounded-controle border border-linha bg-superficie px-2.5 text-[13px] text-texto-2"
          >
            <option value="">Todas as linhas</option>
            {linhas
              .filter((l) => l.ativo || l.id === linhaFiltrada)
              .map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome}
                </option>
              ))}
            <option value="sem">Sem linha de negócio</option>
          </select>

          <BotaoExportar
            href={`/configuracoes/produtos/exportar${
              linhaFiltrada ? `?linha=${encodeURIComponent(linhaFiltrada)}` : ""
            }`}
            desabilitado={filtrados.length === 0}
          />

          {podeEditar ? (
            <Button icone="mais" onClick={() => setCriando(true)}>
              Novo produto
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <Erro texto={erro} />

        {criando && podeEditar ? (
          <DialogoNovoProduto linhas={linhas} aoFechar={() => setCriando(false)} />
        ) : null}

        {produtos.length === 0 ? (
          <EmptyState
            icone="mais"
            titulo="Nenhum produto no catálogo"
            texto="Os produtos aparecem no formulário do negócio, com as cobranças."
          />
        ) : null}

        {produtos.length > 0 && filtrados.length === 0 ? (
          <EmptyState
            icone="busca"
            titulo="Nenhum produto nesta linha de negócio"
            texto="Troque a linha no filtro para ver os outros produtos."
            acao={
              <Button variante="fantasma" onClick={() => trocarFiltro("")}>
                Ver todas as linhas
              </Button>
            }
          />
        ) : null}

        <ul className="flex flex-col gap-1.5">
          {ativos.map((produto) => (
            <LinhaProduto
              key={produto.id}
              produto={produto}
              linhaNome={
                produto.linha_negocio_id
                  ? (nomeDaLinha.get(produto.linha_negocio_id) ?? null)
                  : null
              }
              cobrancas={porProduto.get(produto.id) ?? []}
              imagem={produto.imagem_caminho ? imagens[produto.imagem_caminho] : undefined}
              podeEditar={podeEditar}
            />
          ))}
        </ul>

        {inativos.length ? (
          <details className="rounded-card border border-linha">
            <summary className="cursor-pointer px-3 py-2 text-[12.5px] text-texto-suave">
              Inativos ({inativos.length})
            </summary>
            <ul className="flex flex-col gap-1.5 p-2">
              {inativos.map((produto) => (
                <li
                  key={produto.id}
                  className="flex items-center justify-between gap-2 rounded-card border border-linha px-3 py-2"
                >
                  <Link
                    href={`/configuracoes/produtos/${produto.id}`}
                    className="min-w-0 flex-1 truncate text-[12.5px] text-texto-suave no-underline hover:underline"
                  >
                    {produto.nome}
                  </Link>
                  {podeEditar ? (
                    <Button
                      disabled={pendente}
                      onClick={() => rodar(() => ativarProduto(produto.id, true))}
                    >
                      Reativar
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </Card>
  );
}

function LinhaProduto({
  produto,
  linhaNome,
  cobrancas,
  imagem,
  podeEditar,
}: {
  produto: Produto;
  linhaNome: string | null;
  cobrancas: CobrancaDoCatalogo[];
  imagem?: string;
  podeEditar: boolean;
}) {
  const { pendente, erro, rodar } = useAcao();
  const mostradas = cobrancas.slice(0, COBRANCAS_NO_RESUMO);
  const restantes = cobrancas.length - mostradas.length;

  return (
    <li className="rounded-card border border-linha px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <Miniatura url={imagem} nome={produto.nome} />

        <div className="min-w-0 flex-1">
          <Link
            href={`/configuracoes/produtos/${produto.id}`}
            className="block truncate text-[13px] font-semibold text-texto no-underline hover:underline"
          >
            {produto.nome}
          </Link>
          <span className="block truncate text-[12px] text-texto-suave">
            {linhaNome ?? "Sem linha de negócio"}
          </span>

          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {cobrancas.length === 0 ? (
              <Tag variante="contorno">Sem cobrança</Tag>
            ) : (
              <>
                {mostradas.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center rounded-full border border-linha px-2 py-0.5 text-[11.5px] tabular-nums text-texto-2"
                  >
                    {resumoDaCobranca(c)}
                  </span>
                ))}
                {restantes > 0 ? (
                  <span className="text-[11.5px] text-texto-suave">
                    +{restantes}
                  </span>
                ) : null}
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button href={`/configuracoes/produtos/${produto.id}`}>
            {podeEditar ? "Editar" : "Ver"}
          </Button>
          {podeEditar ? (
            <Button
              disabled={pendente}
              onClick={() => {
                if (confirmarInativacao("o produto", produto.nome)) {
                  rodar(() => ativarProduto(produto.id, false));
                }
              }}
            >
              Inativar
            </Button>
          ) : null}
        </div>
      </div>

      <Erro texto={erro} />
    </li>
  );
}

/**
 * Imagem quadrada do produto. O bucket é privado, então a URL vem assinada
 * do servidor; sem imagem, fica a inicial do nome.
 */
export function Miniatura({
  url,
  nome,
  tamanho = 40,
}: {
  url?: string;
  nome: string;
  tamanho?: number;
}) {
  if (url) {
    return (
      /* URL assinada e temporária do Storage: o otimizador do Next não
         serve este caso. */
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        width={tamanho}
        height={tamanho}
        style={{ width: tamanho, height: tamanho }}
        className="flex-none rounded-controle border border-linha object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{ width: tamanho, height: tamanho }}
      className="inline-flex flex-none items-center justify-center rounded-controle border border-dashed border-linha text-[13px] font-semibold text-texto-suave"
    >
      {nome.trim().charAt(0).toLocaleUpperCase("pt-BR") || "?"}
    </span>
  );
}

/**
 * Criar produto pede só o essencial. O resto (imagem, cobranças, proposta e
 * anexo) fica na página do produto, porque os arquivos precisam do id para
 * ter caminho no bucket.
 */
function DialogoNovoProduto({
  linhas,
  aoFechar,
}: {
  linhas: LinhaDeNegocio[];
  aoFechar: () => void;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [linhaId, setLinhaId] = useState("");
  const [descricao, setDescricao] = useState("");

  function criar() {
    setErro(null);
    iniciar(async () => {
      const estado = await criarProduto({
        nome,
        linhaNegocioId: linhaId || null,
        descricao,
      });

      if (estado.erro || !estado.id) {
        setErro(estado.erro ?? "Não foi possível criar o produto.");
        return;
      }

      // Segue direto para a página, que é onde o produto fica completo.
      router.push(`/configuracoes/produtos/${estado.id}`);
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-card border border-linha p-3">
      <input
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        placeholder="Nome do produto"
        autoFocus
        className={ENTRADA}
      />
      <select
        aria-label="Linha de negócio"
        value={linhaId}
        onChange={(e) => setLinhaId(e.target.value)}
        className={ENTRADA}
      >
        <option value="">Sem linha de negócio</option>
        {linhas
          .filter((l) => l.ativo)
          .map((l) => (
            <option key={l.id} value={l.id}>
              {l.nome}
            </option>
          ))}
      </select>
      <input
        value={descricao}
        onChange={(e) => setDescricao(e.target.value)}
        placeholder="Descrição curta (opcional)"
        className={ENTRADA}
      />

      <p className="text-[12px] text-texto-suave">
        Imagem, cobranças, proposta e anexo entram na próxima tela.
      </p>

      <Erro texto={erro} />

      <div className="flex justify-end gap-2">
        <Button onClick={aoFechar} disabled={pendente}>
          Cancelar
        </Button>
        <Button variante="primario" disabled={pendente} onClick={criar}>
          {pendente ? "Criando…" : "Criar e continuar"}
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------- Motivos de perda */

function Motivos({
  motivos,
  podeEditar,
}: {
  motivos: MotivoPerda[];
  podeEditar: boolean;
}) {
  const { pendente, erro, rodar } = useAcao();
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState("");
  const [exige, setExige] = useState(false);

  const ativos = motivos.filter((m) => m.ativo);
  const inativos = motivos.filter((m) => !m.ativo);

  return (
    <Card
      titulo="Motivos de perda"
      subtitulo="Pedidos ao mover um negócio para uma etapa de natureza Perdido."
      acao={
        podeEditar ? (
          <Button icone="mais" onClick={() => setCriando((v) => !v)}>
            Novo motivo
          </Button>
        ) : null
      }
    >
      <div className="flex flex-col gap-3">
        <Erro texto={erro} />

        {criando && podeEditar ? (
          <div className="flex flex-col gap-2 rounded-card border border-linha p-3">
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Motivo"
              className={ENTRADA}
            />
            <Switch
              texto="Exige observação"
              ligado={exige}
              onChange={setExige}
            />
            <div className="flex justify-end gap-2">
              <Button onClick={() => setCriando(false)}>Cancelar</Button>
              <Button
                variante="primario"
                disabled={pendente}
                onClick={() =>
                  rodar(
                    () => criarMotivo(nome, exige),
                    () => {
                      setNome("");
                      setExige(false);
                      setCriando(false);
                    },
                  )
                }
              >
                Criar
              </Button>
            </div>
          </div>
        ) : null}

        {motivos.length === 0 ? (
          <EmptyState
            icone="mais"
            titulo="Nenhum motivo cadastrado"
            texto="Sem motivo cadastrado não dá para marcar um negócio como perdido."
          />
        ) : null}

        <ul className="flex flex-col gap-1.5">
          {ativos.map((motivo) => (
            <LinhaMotivo key={motivo.id} motivo={motivo} podeEditar={podeEditar} />
          ))}
        </ul>

        {inativos.length ? (
          <details className="rounded-card border border-linha">
            <summary className="cursor-pointer px-3 py-2 text-[12.5px] text-texto-suave">
              Inativos ({inativos.length})
            </summary>
            <ul className="flex flex-col gap-1.5 p-2">
              {inativos.map((motivo) => (
                <li
                  key={motivo.id}
                  className="flex items-center justify-between gap-2 rounded-card border border-linha px-3 py-2"
                >
                  <span className="text-[12.5px] text-texto-suave">{motivo.nome}</span>
                  {podeEditar ? (
                    <Button
                      disabled={pendente}
                      onClick={() => rodar(() => ativarMotivo(motivo.id, true))}
                    >
                      Reativar
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </Card>
  );
}

function LinhaMotivo({
  motivo,
  podeEditar,
}: {
  motivo: MotivoPerda;
  podeEditar: boolean;
}) {
  const { pendente, erro, rodar } = useAcao();
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState(motivo.nome);
  const [exige, setExige] = useState(motivo.exige_observacao);

  return (
    <li className="rounded-card border border-linha px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[13px]">{motivo.nome}</span>
        {motivo.exige_observacao ? (
          <span className="text-[12px] text-texto-suave">Exige observação</span>
        ) : null}

        {podeEditar ? (
          <div className="flex items-center gap-1">
            <Button disabled={pendente} onClick={() => setEditando((v) => !v)}>
              Editar
            </Button>
            <Button
              disabled={pendente}
              onClick={() => {
                if (confirmarInativacao("o motivo", motivo.nome)) {
                  rodar(() => ativarMotivo(motivo.id, false));
                }
              }}
            >
              Inativar
            </Button>
          </div>
        ) : null}
      </div>

      <Erro texto={erro} />

      {editando && podeEditar ? (
        <div className="mt-2 flex flex-col gap-2 border-t border-linha pt-2">
          <input value={nome} onChange={(e) => setNome(e.target.value)} className={ENTRADA} />
          <Switch texto="Exige observação" ligado={exige} onChange={setExige} />
          <div className="flex justify-end gap-2">
            <Button onClick={() => setEditando(false)}>Cancelar</Button>
            <Button
              variante="primario"
              disabled={pendente}
              onClick={() =>
                rodar(
                  () => salvarMotivo(motivo.id, nome, exige),
                  () => setEditando(false),
                )
              }
            >
              Salvar
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}
