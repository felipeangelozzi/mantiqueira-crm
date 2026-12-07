"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  Banner,
  Button,
  Explicacao,
  Icone,
  StatusBadge,
} from "@/components/ui";
import {
  EditorDeTexto,
  ListaDeInclusos,
} from "@/components/texto/TextoFormatado";
import { cn } from "@/lib/cn";
import { formatarData, formatarDataHora } from "@/lib/datas";
import { formatarMoeda, lerMoeda } from "@/lib/dinheiro";
import { notaDoPiloto, textoDaCobrancaEscala } from "@/lib/molpay";
import {
  cobrancaPendente,
  resumoDaCobranca,
  valorDaCobranca,
} from "@/lib/produto";
import {
  acoesDaProposta,
  podeEditar,
  resumoDaProposta,
  type ProdutoParaProposta,
} from "@/lib/proposta";
import {
  EXPLICACAO_RAP,
  ROTULO_VALOR,
  FORMATOS_PROPOSTA,
  FORMATO_PROPOSTA,
  STATUS_PROPOSTA,
  rotuloDe,
} from "@/lib/rotulos";
import type {
  CobrancaDaProposta,
  ItemComCobrancas,
  PoliticaDaLinha,
  PropostaDaLista,
} from "@/lib/consultas/propostas";
import {
  removerCobranca,
  removerItem,
  salvarCobranca,
  salvarCondicoes,
  salvarDadosDaProposta,
  salvarItem,
  trocarOrdemItens,
  type EstadoProposta,
} from "../acoes";
import { AcoesDaProposta } from "./AcoesDaProposta";
import { AdicionarProduto } from "./AdicionarProduto";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

const ENTRADA_CURTA =
  "h-[34px] w-full rounded-controle border border-linha bg-fundo px-2.5 text-[13px] tabular-nums text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

export interface EditorPropostaProps {
  proposta: PropostaDaLista;
  /** Os textos longos, que a view da lista não carrega. */
  textos: {
    condicoes_gerais: string | null;
    observacoes: string | null;
    contato_email: string | null;
  };
  itens: ItemComCobrancas[];
  motivos: { id: string; nome: string; exige_observacao: boolean }[];
  /** Produtos ativos do catálogo, para o "Adicionar produto" do rascunho. */
  catalogo: ProdutoParaProposta[];
  /** Permissão de aprovar propostas, do perfil da pessoa (ADM-64). */
  podeAprovar: boolean;
  /**
   * O retrato dos avisos de política, gravado quando a proposta foi para
   * aprovação. É o que quem aprova lê (30/10/2026).
   */
  alertasDaProposta: string[];
  /** Os avisos do negócio hoje. Só o rascunho os mostra. */
  alertasDoNegocio: string[];
  /** A política molPay desta proposta, de onde sai a nota do piloto. */
  politica: PoliticaDaLinha | null;
}

/**
 * O rascunho da proposta, no molde do editor de sequências: seções
 * recolhíveis e, no desktop, o resumo fixo ao lado.
 *
 * Fora do rascunho tudo fica em leitura: a trava de verdade é do banco, que
 * recusa a edição com a mensagem "Para alterar, crie uma nova versão"
 * (ADM-36). Editar aqui nunca mexe no negócio nem no catálogo: cada item é
 * um retrato, tirado quando a proposta nasceu.
 */
export function EditorProposta({
  proposta,
  textos,
  itens,
  motivos,
  catalogo,
  podeAprovar,
  alertasDaProposta,
  alertasDoNegocio,
  politica,
}: EditorPropostaProps) {
  const id = proposta.id as string;
  const status = proposta.status ?? "rascunho";
  const editavel = podeEditar(status);
  const acoes = acoesDaProposta(status, podeAprovar);

  const [aberta, setAberta] = useState<string | null>(
    itens[0]?.id ?? "condicoes",
  );
  /** O item recém-adicionado, para a tela rolar até ele depois de desenhar. */
  const [recemAdicionado, setRecemAdicionado] = useState<string | null>(null);
  const secoes = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    if (!recemAdicionado) return;
    // Só rola depois que a seção existe, que é quando o servidor devolveu.
    const alvo = secoes.current.get(recemAdicionado);
    if (!alvo) return;
    alvo.scrollIntoView({ behavior: "smooth", block: "start" });
    setRecemAdicionado(null);
  }, [recemAdicionado, itens]);

  function alternar(chave: string) {
    setAberta((atual) => (atual === chave ? null : chave));
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
      <div className="flex flex-col gap-3">
        {/*
          Avisos da política comercial.

          Fora do rascunho vale o RETRATO gravado na proposta: ela é retrato
          do dia, e o negócio mudar depois não pode mudar o que quem aprova
          está lendo. No rascunho valem os avisos de hoje do negócio, com a
          nota de que serão gravados no envio (30/10/2026).

          O texto vem pronto do banco, sempre: a tela nunca monta um aviso.
        */}
        <AvisosDaPolitica
          avisos={editavel ? alertasDoNegocio : alertasDaProposta}
          rascunho={editavel}
        />

        {/* Devolvida: o motivo é a primeira coisa que precisa ser lida. */}
        {editavel && proposta.comentario_aprovacao ? (
          <Banner
            tom="atencao"
            titulo="Esta proposta foi devolvida"
            texto={proposta.comentario_aprovacao}
          />
        ) : null}

        {!editavel ? (
          <p className="m-0 rounded-card border border-linha bg-superficie px-4 py-3 text-[12.5px] text-texto-suave">
            Esta proposta está em {rotuloDe(STATUS_PROPOSTA, status).toLowerCase()} e
            não pode mais ser alterada. Para alterar, crie uma nova versão.
          </p>
        ) : (
          <p className="m-0 rounded-card border border-linha bg-superficie px-4 py-3 text-[12.5px] text-texto-suave">
            Enquanto a proposta é rascunho, o negócio não muda: dá para incluir
            produto, mexer em valor e texto sem medo. Se o cliente aceitar, o
            negócio passa a ter os produtos e valores desta proposta.
          </p>
        )}

        <Cabecalho
          proposta={proposta}
          contatoEmail={textos.contato_email ?? ""}
          editavel={editavel}
        />

        {itens.length === 0 ? (
          <p className="m-0 rounded-card border border-dashed border-linha px-4 py-6 text-center text-[12.5px] text-texto-suave">
            Esta proposta não tem produto nenhum. Ela precisa de pelo menos um
            para ir à aprovação.
          </p>
        ) : null}

        {itens.map((item, i) => (
          <SecaoDoItem
            key={item.id}
            item={item}
            propostaId={id}
            editavel={editavel}
            politica={politica}
            aberta={aberta === item.id}
            aoAbrir={() => alternar(item.id)}
            podeSubir={i > 0}
            podeDescer={i < itens.length - 1}
            anterior={itens[i - 1]}
            proximo={itens[i + 1]}
            aoMontar={(elemento) => {
              if (elemento) secoes.current.set(item.id, elemento);
              else secoes.current.delete(item.id);
            }}
          />
        ))}

        {editavel ? (
          <AdicionarProduto
            propostaId={id}
            catalogo={catalogo}
            idsNaProposta={itens
              .map((i) => i.produto_id)
              .filter((v): v is string => !!v)}
            aoAdicionar={(itemId) => {
              setAberta(itemId);
              setRecemAdicionado(itemId);
            }}
          />
        ) : null}

        <SecaoCondicoes
          propostaId={id}
          condicoesIniciais={textos.condicoes_gerais ?? ""}
          observacoesIniciais={textos.observacoes ?? ""}
          editavel={editavel}
          aberta={aberta === "condicoes"}
          aoAbrir={() => alternar("condicoes")}
        />

        <Historico proposta={proposta} />
      </div>

      <div className="flex flex-col gap-3 lg:sticky lg:top-4">
        <Resumo proposta={proposta} />
        <AcoesDaProposta
          propostaId={id}
          status={status}
          acoes={acoes}
          motivos={motivos}
          temItens={itens.length > 0}
        />
      </div>
    </div>
  );
}

/* --------------------------------------------------------- Cabeçalho */

function Cabecalho({
  proposta,
  contatoEmail: emailInicial,
  editavel,
}: {
  proposta: PropostaDaLista;
  contatoEmail: string;
  editavel: boolean;
}) {
  const { pendente, erro, salvo, rodar } = useAcao();
  const [formato, setFormato] = useState(proposta.formato ?? "completa");
  const [titulo, setTitulo] = useState(proposta.titulo ?? "");
  const [clienteNome, setClienteNome] = useState(proposta.cliente_nome ?? "");
  const [contatoNome, setContatoNome] = useState(proposta.contato_nome ?? "");
  const [contatoEmail, setContatoEmail] = useState(emailInicial);
  const [validade, setValidade] = useState(proposta.validade ?? "");

  function salvar() {
    rodar(() =>
      salvarDadosDaProposta(proposta.id as string, {
        formato,
        titulo,
        clienteNome,
        contatoNome,
        contatoEmail,
        validade,
      }),
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-card border border-linha bg-superficie px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[15px] font-semibold tabular-nums">
            {proposta.numero_versao}
          </span>
          <SeloStatus status={proposta.status} />
          {proposta.versao_atual === false ? (
            <span className="text-[12px] text-texto-suave">
              Existe uma versão mais nova
            </span>
          ) : null}
        </div>

        {proposta.negocio_id ? (
          <Link
            href={`/negocios/${proposta.negocio_id}`}
            className="text-[12.5px] text-acento no-underline hover:underline"
          >
            Ver o negócio
          </Link>
        ) : null}
      </div>

      {editavel ? (
        <>
          <Campo rotulo="Título da proposta">
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className={ENTRADA}
            />
          </Campo>

          <div className="grid gap-3 md:grid-cols-2">
            <Campo rotulo="Formato">
              <select
                value={formato}
                onChange={(e) => setFormato(e.target.value)}
                className={ENTRADA}
              >
                {FORMATOS_PROPOSTA.map((f) => (
                  <option key={f} value={f}>
                    {FORMATO_PROPOSTA[f]}
                  </option>
                ))}
              </select>
            </Campo>

            <Campo rotulo="Validade">
              <input
                type="date"
                value={validade}
                onChange={(e) => setValidade(e.target.value)}
                className={ENTRADA}
              />
            </Campo>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <Campo rotulo="Cliente">
              <input
                value={clienteNome}
                onChange={(e) => setClienteNome(e.target.value)}
                className={ENTRADA}
              />
            </Campo>
            <Campo rotulo="Contato">
              <input
                value={contatoNome}
                onChange={(e) => setContatoNome(e.target.value)}
                className={ENTRADA}
              />
            </Campo>
          </div>

          <Campo rotulo="E-mail do contato">
            <input
              type="email"
              value={contatoEmail}
              onChange={(e) => setContatoEmail(e.target.value)}
              placeholder="nome@empresa.com.br"
              className={ENTRADA}
            />
          </Campo>

          <Erro texto={erro} />

          <div className="flex items-center justify-end gap-3">
            {salvo && !pendente ? (
              <span className="text-[12px] text-sucesso">Salvo</span>
            ) : null}
            <Button variante="primario" disabled={pendente} onClick={salvar}>
              {pendente ? "Salvando…" : "Salvar dados"}
            </Button>
          </div>
        </>
      ) : (
        <dl className="m-0 grid gap-x-6 gap-y-1.5 text-[13px] md:grid-cols-2">
          <Linha rotulo="Título">{proposta.titulo ?? "—"}</Linha>
          <Linha rotulo="Formato">
            {rotuloDe(FORMATO_PROPOSTA, proposta.formato, "—")}
          </Linha>
          <Linha rotulo="Cliente">{proposta.cliente_nome ?? "—"}</Linha>
          <Linha rotulo="Contato">{proposta.contato_nome ?? "—"}</Linha>
          <Linha rotulo="Validade">
            {proposta.validade ? formatarData(proposta.validade) : "—"}
            {proposta.vencida ? (
              <span className="ml-1.5 font-semibold text-erro">vencida</span>
            ) : null}
          </Linha>
          <Linha rotulo="Negócio">{proposta.negocio_titulo ?? "—"}</Linha>
        </dl>
      )}
    </section>
  );
}

function Linha({
  rotulo,
  children,
}: {
  rotulo: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-2 py-0.5">
      <dt className="flex-none text-texto-suave">{rotulo}</dt>
      <dd className="m-0 min-w-0 flex-1 truncate text-texto">{children}</dd>
    </div>
  );
}

export function SeloStatus({ status }: { status: string | null }) {
  const item =
    status && status in STATUS_PROPOSTA
      ? STATUS_PROPOSTA[status as keyof typeof STATUS_PROPOSTA]
      : null;
  if (!item) return null;
  return <StatusBadge tom={item.tom}>{item.rotulo}</StatusBadge>;
}

/* ------------------------------------------------------- Seção do item */

function SecaoDoItem({
  item,
  propostaId,
  editavel,
  politica,
  aberta,
  aoAbrir,
  podeSubir,
  podeDescer,
  anterior,
  proximo,
  aoMontar,
}: {
  item: ItemComCobrancas;
  propostaId: string;
  editavel: boolean;
  politica: PoliticaDaLinha | null;
  aberta: boolean;
  aoAbrir: () => void;
  podeSubir: boolean;
  podeDescer: boolean;
  anterior?: ItemComCobrancas;
  proximo?: ItemComCobrancas;
  /** Guarda a seção, para o editor rolar até o produto recém-adicionado. */
  aoMontar: (elemento: HTMLElement | null) => void;
}) {
  const router = useRouter();
  const { pendente, erro, salvo, rodar } = useAcao();

  const [nome, setNome] = useState(item.nome);
  const [descricao, setDescricao] = useState(item.descricao ?? "");
  const [textoProposta, setTextoProposta] = useState(item.texto_proposta ?? "");
  const [incluso, setIncluso] = useState<string[]>(item.incluso ?? []);
  const [condicoes, setCondicoes] = useState(item.condicoes ?? "");
  const [quantidade, setQuantidade] = useState(String(item.quantidade));

  function salvar() {
    rodar(() =>
      salvarItem(item.id, propostaId, {
        nome,
        descricao,
        textoProposta,
        incluso,
        condicoes,
        quantidade,
      }),
    );
  }

  function tirar() {
    if (
      !window.confirm(
        `Tirar "${item.nome}" desta proposta? Enquanto ela é rascunho, o negócio não muda.`,
      )
    ) {
      return;
    }
    rodar(() => removerItem(item.id, propostaId), () => router.refresh());
  }

  const pendentes = item.cobrancas.filter((c) =>
    cobrancaPendente({
      forma: c.forma,
      frequencia: c.frequencia,
      valor: c.valor,
      volume_mensal_estimado: c.volume_mensal_estimado,
      quantidade: c.quantidade,
    }),
  ).length;

  return (
    <section
      ref={aoMontar}
      className={cn(
        "scroll-mt-4 rounded-card border bg-superficie",
        aberta ? "border-acento" : "border-linha",
      )}
    >
      <button
        type="button"
        onClick={aoAbrir}
        aria-expanded={aberta}
        className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold">
            {item.nome}
            {item.quantidade !== 1 ? (
              <span className="font-normal text-texto-2"> · {item.quantidade}x</span>
            ) : null}
          </span>
          <span className="block truncate text-[12px] text-texto-suave">
            {item.linha_nome ?? "Sem linha de negócio"} ·{" "}
            {item.cobrancas.length === 0
              ? "sem cobrança"
              : `${item.cobrancas.length} cobrança${item.cobrancas.length === 1 ? "" : "s"}`}
          </span>
        </span>
        {pendentes > 0 ? (
          <span className="flex-none text-[11.5px] font-semibold text-atencao">
            {pendentes} a informar
          </span>
        ) : null}
        <Icone nome="seta" tamanho={15} className={cn(aberta && "rotate-180")} />
      </button>

      {aberta ? (
        <div className="flex flex-col gap-4 border-t border-linha px-4 py-4">
          {editavel ? (
            <>
              <div className="grid gap-3 md:grid-cols-[1fr_110px]">
                <Campo rotulo="Nome">
                  <input
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    className={ENTRADA}
                  />
                </Campo>
                <Campo rotulo="Quantidade">
                  <input
                    value={quantidade}
                    onChange={(e) => setQuantidade(e.target.value)}
                    inputMode="decimal"
                    className={cn(ENTRADA, "tabular-nums")}
                  />
                </Campo>
              </div>

              <Campo rotulo="Descrição curta">
                <input
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  className={ENTRADA}
                />
              </Campo>
            </>
          ) : (
            <dl className="m-0 grid gap-x-6 gap-y-1.5 text-[13px] md:grid-cols-2">
              <Linha rotulo="Linha">{item.linha_nome ?? "—"}</Linha>
              <Linha rotulo="Quantidade">{item.quantidade}</Linha>
              {item.descricao ? (
                <Linha rotulo="Descrição">{item.descricao}</Linha>
              ) : null}
            </dl>
          )}

          <EditorDeTexto
            rotulo="Texto da proposta"
            valor={textoProposta}
            aoMudar={setTextoProposta}
            somenteLeitura={!editavel}
            linhas={6}
            placeholder="O que este produto entrega para o cliente."
          />

          <ListaDeInclusos
            itens={incluso}
            aoMudar={setIncluso}
            somenteLeitura={!editavel}
            vazio="Nenhum item incluso neste produto."
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
              Condições deste produto
            </span>
            {editavel ? (
              <textarea
                rows={3}
                value={condicoes}
                aria-label="Condições deste produto"
                placeholder="Prazo, forma de pagamento, o que o cliente precisa fornecer."
                onChange={(e) => setCondicoes(e.target.value)}
                className="w-full resize-y rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento"
              />
            ) : (
              <p className="m-0 whitespace-pre-line rounded-card border border-linha bg-fundo p-3 text-[13px] text-texto-2">
                {item.condicoes || "Sem condições próprias."}
              </p>
            )}
          </div>

          <Cobrancas
            politica={politica}
            item={item}
            propostaId={propostaId}
            editavel={editavel}
          />

          <Erro texto={erro} />

          <div className="flex flex-wrap items-center justify-between gap-2">
            {editavel ? (
              <div className="flex items-center gap-1">
                <Button
                  somenteIcone
                  icone="seta"
                  aria-label="Subir produto"
                  disabled={!podeSubir || pendente}
                  onClick={() =>
                    anterior && rodar(() => trocarOrdemItens(item, anterior, propostaId))
                  }
                  className="rotate-180"
                />
                <Button
                  somenteIcone
                  icone="seta"
                  aria-label="Descer produto"
                  disabled={!podeDescer || pendente}
                  onClick={() =>
                    proximo && rodar(() => trocarOrdemItens(item, proximo, propostaId))
                  }
                />
                <Button variante="perigo" disabled={pendente} onClick={tirar}>
                  Tirar da proposta
                </Button>
              </div>
            ) : (
              <span />
            )}

            {editavel ? (
              <div className="flex items-center gap-3">
                {salvo && !pendente ? (
                  <span className="text-[12px] text-sucesso">Salvo</span>
                ) : null}
                <Button variante="primario" disabled={pendente} onClick={salvar}>
                  {pendente ? "Salvando…" : "Salvar produto"}
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------ Avisos da política */

/**
 * Os avisos de política da proposta, em faixa amarela, uma linha por aviso.
 *
 * O texto vem pronto do banco (`alertas_negocio`), e a tela nunca monta um:
 * eles mudam quando a política muda, e duas versões do mesmo aviso viram
 * duas regras diferentes.
 *
 * Não bloqueiam nada: o que eles exigem é a aprovação que já existe, pela
 * permissão "Aprovar propostas". Não há alçada de diretoria no sistema.
 */
function AvisosDaPolitica({
  avisos,
  rascunho,
}: {
  avisos: string[];
  rascunho: boolean;
}) {
  if (!avisos.length) return null;

  return (
    <section
      aria-label="Avisos da política comercial"
      className="flex flex-col gap-1 rounded-card border border-atencao bg-atencao-fundo px-4 py-3"
    >
      <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-atencao">
        Avisos da política comercial
      </span>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {avisos.map((aviso) => (
          <li key={aviso} className="text-[12.5px] text-atencao">
            {aviso}
          </li>
        ))}
      </ul>
      <p className="m-0 text-[12px] text-atencao">
        {rascunho
          ? "Serão gravados na proposta ao enviar para aprovação."
          : "Esta proposta precisa da aprovação de quem tem a permissão de aprovar propostas."}
      </p>
    </section>
  );
}

/* ---------------------------------------------------------- Cobranças */

function Cobrancas({
  item,
  propostaId,
  editavel,
  politica,
}: {
  item: ItemComCobrancas;
  propostaId: string;
  editavel: boolean;
  politica: PoliticaDaLinha | null;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
        Cobranças
      </span>

      {item.cobrancas.length === 0 ? (
        <p className="m-0 text-[12.5px] text-atencao">
          Este produto não tem cobrança, e por isso não soma nada na proposta.
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {item.cobrancas.map((cobranca) => (
            <LinhaDaCobranca
              key={cobranca.id}
              cobranca={cobranca}
              quantidadeDoItem={item.quantidade}
              propostaId={propostaId}
              editavel={editavel}
              politica={politica}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function LinhaDaCobranca({
  cobranca,
  quantidadeDoItem,
  propostaId,
  editavel,
  politica,
}: {
  cobranca: CobrancaDaProposta;
  quantidadeDoItem: number;
  propostaId: string;
  editavel: boolean;
  politica: PoliticaDaLinha | null;
}) {
  const { pendente, erro, rodar } = useAcao();
  const [valor, setValor] = useState(String(cobranca.valor));
  const [volumeMensal, setVolumeMensal] = useState(
    cobranca.volume_mensal_estimado == null
      ? ""
      : String(cobranca.volume_mensal_estimado),
  );
  const [quantidade, setQuantidade] = useState(
    cobranca.quantidade == null ? "" : String(cobranca.quantidade),
  );
  const [descricao, setDescricao] = useState(cobranca.descricao ?? "");

  const ehPercentual = cobranca.forma === "percentual";
  const ehPorUnidade = cobranca.forma === "por_unidade";

  /*
    Cobrança da faixa Escala: ela não vale ainda, e por isso NÃO entra no
    total mensal da proposta (o banco a exclui em
    `recalcular_totais_proposta`). Na tela ela aparece dita por extenso, para
    o cliente ler como condição futura e não como mensalidade de hoje.
  */
  const ehEscala = cobranca.faixa === "escala";

  /*
    Mensalidade da faixa normal numa proposta molPay: a nota do piloto vai
    junto, com os marcos que estão gravados na política. Nenhum número dela
    está escrito aqui.
  */
  const mostraNotaDoPiloto =
    !!politica && !ehEscala && cobranca.frequencia === "mensal";

  const comoEsta = {
    forma: cobranca.forma,
    frequencia: cobranca.frequencia,
    valor: lerMoeda(valor),
    unidade: cobranca.unidade,
    descricao,
    volume_mensal_estimado: volumeMensal.trim() ? lerMoeda(volumeMensal) : null,
    quantidade: quantidade.trim() ? lerMoeda(quantidade) : null,
  };

  /*
    Na faixa Escala não há pendência possível: o volume não é informado à
    mão, é a RAP que o calcula a partir das premissas do negócio. Deixar
    `falta` ligado punia o cartão com a borda de alerta para sempre.
  */
  const falta = !ehEscala && cobrancaPendente(comoEsta);
  const emReais = valorDaCobranca(comoEsta, quantidadeDoItem);

  const mudou =
    lerMoeda(valor) !== cobranca.valor ||
    (volumeMensal.trim() ? lerMoeda(volumeMensal) : null) !==
      cobranca.volume_mensal_estimado ||
    (quantidade.trim() ? lerMoeda(quantidade) : null) !== cobranca.quantidade ||
    descricao !== (cobranca.descricao ?? "");

  function salvar() {
    rodar(() =>
      salvarCobranca(cobranca.id, propostaId, {
        valor,
        volumeMensal,
        quantidade,
        descricao,
      }),
    );
  }

  function tirar() {
    if (
      !window.confirm(
        `Tirar "${resumoDaCobranca(cobranca)}" desta proposta? O negócio não muda.`,
      )
    ) {
      return;
    }
    rodar(() => removerCobranca(cobranca.id, propostaId));
  }

  return (
    <li
      className={cn(
        "flex flex-col gap-2 rounded-card border px-3 py-2.5",
        falta ? "border-atencao" : "border-linha",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 text-[12.5px] tabular-nums text-texto-2">
          {ehEscala
            ? textoDaCobrancaEscala(cobranca)
            : resumoDaCobranca(cobranca)}
        </span>
        {editavel ? (
          <button
            type="button"
            aria-label={`Tirar ${resumoDaCobranca(cobranca)}`}
            onClick={tirar}
            disabled={pendente}
            className="inline-flex size-7 flex-none cursor-pointer items-center justify-center rounded-sm text-texto-suave hover:bg-superficie-2"
          >
            <Icone nome="fechar" tamanho={13} />
          </button>
        ) : null}
      </div>

      {editavel ? (
        <>
          <div className="grid gap-2 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-[12px] text-texto-suave">
              {ehPercentual ? "Percentual (%)" : "Valor (R$)"}
              <input
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                inputMode="decimal"
                className={ENTRADA_CURTA}
              />
            </label>

            {ehPercentual && !ehEscala ? (
              <label className="flex flex-col gap-1 text-[12px] text-texto-suave">
                Volume mensal estimado (R$)
                <input
                  value={volumeMensal}
                  onChange={(e) => setVolumeMensal(e.target.value)}
                  inputMode="decimal"
                  placeholder="0,00"
                  className={ENTRADA_CURTA}
                />
              </label>
            ) : null}

            {ehPorUnidade ? (
              <label className="flex flex-col gap-1 text-[12px] text-texto-suave">
                Quantidade de {cobranca.unidade?.trim() || "unidades"}
                <input
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                  inputMode="decimal"
                  placeholder="0"
                  className={ENTRADA_CURTA}
                />
              </label>
            ) : null}
          </div>

          <label className="flex flex-col gap-1 text-[12px] text-texto-suave">
            Descrição (opcional)
            <input
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Como esta cobrança aparece na proposta"
              className={ENTRADA_CURTA}
            />
          </label>
        </>
      ) : null}

      {/* A nota do piloto, com os marcos da política gravada. */}
      {mostraNotaDoPiloto && politica ? (
        <p className="m-0 text-[12px] text-texto-2">{notaDoPiloto(politica)}</p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        {ehEscala ? (
          <p className="m-0 text-[12px] text-texto-suave">
            Não entra no total mensal: passa a valer na faixa Escala.
          </p>
        ) : falta ? (
          <p className="m-0 text-[12px] font-semibold text-atencao">
            {ehPercentual
              ? "Informe o volume para calcular"
              : "Informe a quantidade para calcular"}
          </p>
        ) : (
          <p className="m-0 text-[12px] tabular-nums text-texto-suave">
            {formatarMoeda(emReais)}{" "}
            {cobranca.frequencia === "unica"
              ? "uma vez"
              : cobranca.frequencia === "mensal"
                ? "por mês"
                : "por ano"}
          </p>
        )}

        {editavel && mudou ? (
          <Button disabled={pendente} onClick={salvar}>
            {pendente ? "Salvando…" : "Salvar cobrança"}
          </Button>
        ) : null}
      </div>

      <Erro texto={erro} />
    </li>
  );
}

/* ------------------------------------------- Condições e observações */

function SecaoCondicoes({
  propostaId,
  condicoesIniciais,
  observacoesIniciais,
  editavel,
  aberta,
  aoAbrir,
}: {
  propostaId: string;
  condicoesIniciais: string;
  observacoesIniciais: string;
  editavel: boolean;
  aberta: boolean;
  aoAbrir: () => void;
}) {
  const { pendente, erro, salvo, rodar } = useAcao();
  const [condicoes, setCondicoes] = useState(condicoesIniciais);
  const [observacoes, setObservacoes] = useState(observacoesIniciais);

  const resumo = [
    condicoes.trim() ? "condições escritas" : "sem condições gerais",
    observacoes.trim() ? "com observações" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section
      className={cn(
        "rounded-card border bg-superficie",
        aberta ? "border-acento" : "border-linha",
      )}
    >
      <button
        type="button"
        onClick={aoAbrir}
        aria-expanded={aberta}
        className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold">
            Condições gerais e observações
          </span>
          <span className="block truncate text-[12px] text-texto-suave">
            Valem para a proposta inteira · {resumo}
          </span>
        </span>
        <Icone nome="seta" tamanho={15} className={cn(aberta && "rotate-180")} />
      </button>

      {aberta ? (
        <div className="flex flex-col gap-4 border-t border-linha px-4 py-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
              Condições gerais
            </span>
            {editavel ? (
              <textarea
                rows={4}
                value={condicoes}
                aria-label="Condições gerais"
                placeholder="Validade, forma de pagamento, reajuste, prazo de implantação."
                onChange={(e) => setCondicoes(e.target.value)}
                className="w-full resize-y rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento"
              />
            ) : (
              <p className="m-0 whitespace-pre-line rounded-card border border-linha bg-fundo p-3 text-[13px] text-texto-2">
                {condicoes || "Sem condições gerais."}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
              Observações internas
            </span>
            <p className="m-0 text-[12px] text-texto-suave">
              Não aparecem para o cliente.
            </p>
            {editavel ? (
              <textarea
                rows={3}
                value={observacoes}
                aria-label="Observações internas"
                placeholder="O que o time precisa saber sobre esta proposta."
                onChange={(e) => setObservacoes(e.target.value)}
                className="w-full resize-y rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento"
              />
            ) : (
              <p className="m-0 whitespace-pre-line rounded-card border border-linha bg-fundo p-3 text-[13px] text-texto-2">
                {observacoes || "Sem observações."}
              </p>
            )}
          </div>

          <Erro texto={erro} />

          {editavel ? (
            <div className="flex items-center justify-end gap-3">
              {salvo && !pendente ? (
                <span className="text-[12px] text-sucesso">Salvo</span>
              ) : null}
              <Button
                variante="primario"
                disabled={pendente}
                onClick={() =>
                  rodar(() => salvarCondicoes(propostaId, condicoes, observacoes))
                }
              >
                {pendente ? "Salvando…" : "Salvar condições"}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------ Resumo */

function Resumo({ proposta }: { proposta: PropostaDaLista }) {
  const linhas = resumoDaProposta({
    total_unico: proposta.total_unico,
    total_mensal: proposta.total_mensal,
    total_anual: proposta.total_anual,
    rap: proposta.rap,
  });

  const doCliente = linhas.filter((l) => !l.interno);
  const interno = linhas.filter((l) => l.interno);

  return (
    <section className="flex flex-col gap-3 rounded-card border border-linha bg-superficie px-4 py-4">
      <h2 className="m-0 text-[13.5px] font-semibold">Resumo de valores</h2>

      <dl className="m-0 flex flex-col gap-2">
        {doCliente.map((l) => (
          <div key={l.chave} className="flex items-baseline justify-between gap-3">
            <dt className="text-[12.5px] text-texto-suave">{l.rotulo}</dt>
            <dd className="m-0 text-[15px] font-semibold tabular-nums text-texto">
              {l.texto}
            </dd>
          </div>
        ))}
      </dl>

      {/* A RAP é número de gestão: fica separado e dito com todas as letras. */}
      {interno.map((l) => (
        <div
          key={l.chave}
          className="flex flex-col gap-0.5 rounded-card border border-dashed border-linha bg-fundo px-3 py-2"
        >
          <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
            Interno · não aparece para o cliente
            <Explicacao titulo={ROTULO_VALOR.rap} largura={320}>
              <p className="m-0">{EXPLICACAO_RAP.padrao}</p>
            </Explicacao>
          </span>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[12.5px] text-texto-suave">{l.rotulo}</span>
            <span className="text-[15px] font-semibold tabular-nums text-texto-2">
              {l.texto}
            </span>
          </div>
        </div>
      ))}

      <p className="m-0 text-[11.5px] text-texto-suave">
        Os totais vêm das cobranças e são recalculados a cada mudança.
      </p>
    </section>
  );
}

/* --------------------------------------------------------- Histórico */

function Historico({ proposta }: { proposta: PropostaDaLista }) {
  const marcos = [
    { rotulo: "Criada", quando: proposta.criado_em, quem: proposta.criado_por_nome },
    {
      rotulo: "Enviada para aprovação",
      quando: proposta.enviado_aprovacao_em,
      quem: null,
    },
    {
      rotulo: proposta.status === "rascunho" ? "Devolvida" : "Aprovada",
      quando: proposta.aprovado_em,
      quem: proposta.aprovado_por_nome,
    },
    { rotulo: "Enviada ao cliente", quando: proposta.enviado_em, quem: null },
    { rotulo: "Desfecho", quando: proposta.desfecho_em, quem: null },
  ].filter((m) => !!m.quando);

  if (!marcos.length) return null;

  return (
    <section className="flex flex-col gap-2 rounded-card border border-linha bg-superficie px-4 py-4">
      <h2 className="m-0 text-[13.5px] font-semibold">Histórico</h2>
      <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
        {marcos.map((m) => (
          <li
            key={m.rotulo}
            className="flex flex-wrap items-baseline justify-between gap-2 text-[12.5px]"
          >
            <span className="text-texto-2">{m.rotulo}</span>
            <span className="tabular-nums text-texto-suave">
              {formatarDataHora(m.quando as string)}
              {m.quem ? ` · ${m.quem}` : ""}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ------------------------------------------------------------ Apoio */

function Campo({
  rotulo,
  children,
}: {
  rotulo: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
      {rotulo}
      {children}
    </label>
  );
}

function Erro({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p role="alert" className="text-[12.5px] text-erro">
      {texto}
    </p>
  );
}

/** Roda uma ação e mostra a mensagem que o banco devolveu. */
function useAcao() {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);

  function rodar(
    acao: () => Promise<EstadoProposta>,
    aoTerminar?: () => void,
  ) {
    setErro(null);
    setSalvo(false);
    iniciar(async () => {
      const estado = await acao();
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      setSalvo(true);
      aoTerminar?.();
      router.refresh();
    });
  }

  return { pendente, erro, salvo, rodar };
}
