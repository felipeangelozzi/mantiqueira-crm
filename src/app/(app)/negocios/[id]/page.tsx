import Link from "next/link";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import {
  Button,
  Card,
  EmptyState,
  Explicacao,
  StatusBadge,
  Tag,
  ViaClaude,
} from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { podeEditar, podeEditarFunil } from "@/lib/permissoes";
import {
  buscarNegocio,
  motivosAtivos,
  opcoesDeNegocios,
  simularRap,
} from "@/lib/consultas/negocios";
import { feriadosProximos, tarefasDoNegocio } from "@/lib/consultas/tarefas";
import { sincronizacaoDasTarefas } from "@/lib/consultas/googleTarefas";
import { getTiposTarefa } from "@/lib/consultas/tiposTarefa";
import { propostasDoNegocio } from "@/lib/consultas/propostas";
import {
  camposDasEtapas,
  valoresDoNegocio,
  valoresExibidos,
} from "@/lib/consultas/campos";
import { formatarData, formatarDataHora } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import {
  EXPLICACAO_RAP,
  NATUREZA_ETAPA,
  ROTULO_VALOR,
  SIGLA_RAP,
  rotuloDe,
  tomDaNatureza,
} from "@/lib/rotulos";
import { FormularioNegocio } from "../FormularioNegocio";
import { MoverPara } from "./AcoesDoNegocio";
import { BlocoCampos, type GrupoDeCampos } from "./BlocoCampos";
import { BlocoPremissas } from "./BlocoPremissas";
import { BlocoProdutos } from "./BlocoProdutos";
import { BlocoPropostas } from "./BlocoPropostas";
import { BlocoTarefas } from "./BlocoTarefas";

export const metadata = { title: "Negócio · CRM Mantiqueira" };

/** O detalhe lê e escreve: nunca pré-renderizar. */
export const dynamic = "force-dynamic";

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    /* No celular rótulo em cima e valor embaixo: a 375px sobravam 161px
       para o valor, e um e-mail ou uma data com hora quebrava em três
       linhas ao lado de um rótulo de uma palavra (ADM-74). */
    <div className="grid gap-x-3 py-1.5 md:grid-cols-[130px_1fr]">
      <dt className="text-[12.5px] text-texto-suave">{rotulo}</dt>
      <dd className="m-0 text-[13px] text-texto">{children}</dd>
    </div>
  );
}

export default async function PaginaNegocio({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [
    { envio, comErro, membro, permissoes },
    resultado,
    opcoes,
    motivos,
    tarefas,
    feriados,
    propostas,
    tiposDeTarefa,
  ] = await Promise.all([
    contextoApp(),
    buscarNegocio(id),
    opcoesDeNegocios(),
    motivosAtivos(),
    tarefasDoNegocio(id),
    feriadosProximos(),
    propostasDoNegocio(id),
    getTiposTarefa(),
  ]);

  if (resultado.situacao === "erro") {
    return <AvisosGlobais envio={envio} comErro />;
  }

  if (!resultado.dados) {
    return (
      <Card>
        <EmptyState
          icone="alerta"
          titulo="Negócio não encontrado"
          texto="Ele pode ter sido removido, ou o endereço está errado."
          acao={<Button href="/negocios">Ver todos os negócios</Button>}
        />
      </Card>
    );
  }

  const { negocio, itens, historico, etapas, valoresDoCatalogo, premissas, politica } =
    resultado.dados;

  // Estado no Google Tarefas das tarefas abertas (ADM-76), numa consulta só.
  const sincronizacao = await sincronizacaoDasTarefas(tarefas.abertas.map((t) => t.id));

  /*
    Negócio molPay: tem política comercial na linha de algum produto dele. É a
    mesma pergunta que o banco faz em `recalcular_valores_negocio` para
    decidir entre o cálculo padrão e o da política.

    Só nele aparecem o bloco de premissas, a quebra da RAP e o popup da
    memória de cálculo: fora da molPay não há piloto, faixa nem adquirente.
  */
  const ehMolpay = politica != null;

  // Os doze meses como estão gravados hoje, para o popup abrir preenchido.
  const simulacao = ehMolpay ? await simularRap(id) : [];

  // Os avisos da política, do jeito que o banco escreveu. A tela nunca monta
  // o texto de um aviso: ele muda quando a política muda (30/10/2026).
  const avisos = negocio.rap_alertas ?? [];

  /*
    Gravar premissas é editar o negócio: vale a área Negócios cruzada com o
    nível no funil dele (ADM-65). A trava de verdade é a policy de
    `negocio_premissas`; isto só decide o que a tela oferece.
  */
  const podeEditarNegocios =
    podeEditar(permissoes, "negocios") && podeEditarFunil(permissoes, negocio.funil_id);

  /*
   * Bloco Campos: as etapas por onde o negócio passou mais a atual, na ordem
   * do funil. Etapa à frente não entra, porque os obrigatórios dela são
   * pedidos no formulário curto da mudança de etapa.
   */
  const visitadas = new Set<string>(
    historico.flatMap((h) => [h.etapa_de, h.etapa_para].filter((v): v is string => !!v)),
  );
  if (negocio.etapa_id) visitadas.add(negocio.etapa_id);

  const porOndePassou = etapas.filter((e) => visitadas.has(e.id));
  const campos = await camposDasEtapas(porOndePassou.map((e) => e.id));
  const ativos = campos.filter((c) => c.ativo);

  const [valores, exibidos] = await Promise.all([
    valoresDoNegocio(id, ativos),
    valoresExibidos(id),
  ]);

  const grupos: GrupoDeCampos[] = porOndePassou
    .map((etapa) => ({
      etapaId: etapa.id,
      etapaNome: etapa.nome,
      atual: etapa.id === negocio.etapa_id,
      campos: ativos.filter((c) => c.etapa_id === etapa.id),
    }))
    .filter((g) => g.campos.length > 0);

  // Campo inativado some do formulário, mas o valor gravado continua à vista.
  const antigos = exibidos.filter((v) => v.campo_ativo === false && v.valor_exibicao);

  return (
    <>
      <nav aria-label="Caminho" className="pt-4 text-[13px] text-texto-suave md:pt-0">
        <Link
          href="/negocios"
          className="text-texto-suave underline-offset-4 hover:underline"
        >
          Negócios
        </Link>
        <span aria-hidden="true"> / </span>
        <span className="text-texto-2">{negocio.titulo}</span>
      </nav>

      <AvisosGlobais envio={envio} comErro={comErro} />

      <Card destaque={!!negocio.sem_tarefa}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-2">
              <h1 className="t-titulo-pagina">{negocio.titulo}</h1>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tom={tomDaNatureza(negocio.natureza)}>
                  {negocio.etapa_nome ?? "Sem etapa"}
                </StatusBadge>
                <Tag variante="contorno">{negocio.funil_nome ?? "Sem funil"}</Tag>
                {negocio.aberto ? null : <Tag variante="contorno">Fechado</Tag>}
                {negocio.sem_tarefa ? (
                  <span className="text-[12.5px] font-semibold text-atencao">
                    Sem tarefa em aberto
                  </span>
                ) : null}
              </div>
            </div>

            {/*
              No celular as ações descem para linha cheia, uma embaixo da
              outra: lado a lado elas ficavam com metade da largura cada e o
              alvo de toque encolhia junto (Fitts). O "Mover para…" é a ação
              principal e fecha o bloco.
            */}
            <div className="flex w-full flex-col items-stretch gap-2 md:w-auto md:flex-row md:flex-wrap md:items-center">
              <FormularioNegocio
                className="w-full md:w-auto"
                funis={opcoes.funis}
                etapas={opcoes.etapas}
                produtos={opcoes.produtos}
                produtosSemCobranca={opcoes.produtosSemCobranca}
                linhasMolpay={opcoes.linhasMolpay}
                motivos={motivos}
                responsaveis={opcoes.responsaveis}
                meuId={membro?.userId ?? null}
                rotuloBotao="Editar"
                varianteBotao="secundario"
                iniciais={{
                  id: negocio.id ?? undefined,
                  titulo: negocio.titulo ?? "",
                  funilId: negocio.funil_id ?? "",
                  etapaId: negocio.etapa_id ?? "",
                  empresaId: negocio.empresa_id,
                  empresaNome: negocio.empresa_nome,
                  contatoId: negocio.contato_id,
                  contatoNome: negocio.contato_nome,
                  responsavelId: negocio.responsavel_id,
                  previsao: negocio.previsao_fechamento,
                  motivoPerdaId: negocio.motivo_perda_id,
                  motivoPerdaObs: negocio.motivo_perda_obs,
                  itens: itens.map((i) => ({
                    id: i.id,
                    produtoId: i.produto_id,
                    quantidade: i.quantidade,
                  })),
                }}
              />
              <MoverPara negocio={negocio} etapas={etapas} motivos={motivos} />
            </div>
          </div>

          {/*
            Resumo de valores: tudo vem do banco, que recalcula a cada mudança
            em item ou cobrança. A tela nunca grava estes campos (ADM-39).
          */}
          {/*
            Avisos da política comercial, antes dos números: eles explicam por
            que o número é o que é. Não bloqueiam salvar nada; quem decide é
            quem aprova a proposta (30/10/2026).
          */}
          {avisos.length ? (
            <ul
              className="m-0 flex list-none flex-col gap-1 rounded-card border border-atencao bg-atencao-fundo px-3.5 py-2.5 p-0"
              aria-label="Avisos da política comercial"
            >
              {avisos.map((aviso) => (
                <li key={aviso} className="text-[12.5px] text-atencao">
                  {aviso}
                </li>
              ))}
            </ul>
          ) : null}

          {/*
            No celular estes cinco números viravam uma pilha torta: o card da
            RAP tem borda e padding e ocupava uma linha inteira, e os outros
            quatro quebravam em 2+2 ou 1+2+1 conforme o tamanho do valor — a
            posição de cada um mudava sozinha quando o número mudava de casa
            decimal (ADM-74). Grade de 2 colunas resolve: posição fixa, e a
            RAP ocupa as duas porque é o número principal da tela.
          */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-4 md:flex md:flex-wrap md:items-end md:gap-6">
            <div className="col-span-2 flex flex-col gap-1 rounded-card border border-acento bg-acento-fundo px-3.5 py-2 md:col-span-1">
              <span className="flex items-center gap-1 text-acento">
                <span className="t-rotulo">{ROTULO_VALOR.rap}</span>
                {/*
                  O parágrafo que explicava a RAP saía embaixo da faixa de
                  números e empurrava o resto da tela; no celular ele era o
                  primeiro a roubar a dobra. Virou este "i" (ADM-74): a
                  explicação continua a um toque, e some de quem já sabe.
                */}
                <Explicacao titulo={ROTULO_VALOR.rap} largura={320}>
                  <p className="m-0">
                    {ehMolpay ? EXPLICACAO_RAP.molpay : EXPLICACAO_RAP.padrao}
                  </p>
                  {ehMolpay ? (
                    <p className="m-0">
                      O bloco <strong className="text-texto">Premissas de TPV</strong>,
                      mais abaixo nesta página, mostra de onde sai o número e abre
                      o <strong className="text-texto">Como chegamos na {SIGLA_RAP}</strong>,
                      onde dá para simular os 12 meses.
                    </p>
                  ) : null}
                </Explicacao>
              </span>
              <span className="text-2xl font-semibold tabular-nums text-acento">
                {formatarMoeda(negocio.rap)}
              </span>
              {/* A quebra só existe na molPay: fora dela o cliente é tudo. */}
              {ehMolpay ? (
                <span className="text-[12px] tabular-nums text-acento">
                  Cliente {formatarMoeda(negocio.rap_cliente)} · Adquirente{" "}
                  {formatarMoeda(negocio.rap_adquirente)}
                </span>
              ) : null}
            </div>
            <div className="flex flex-col gap-1">
              <span className="t-rotulo text-texto-suave">
                {ROTULO_VALOR.unico}
              </span>
              <span className="text-xl font-semibold tabular-nums">
                {formatarMoeda(negocio.valor_setup)}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="t-rotulo text-texto-suave">Mensal</span>
              <span className="text-xl font-semibold tabular-nums">
                {formatarMoeda(negocio.valor_mensal)}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="t-rotulo text-texto-suave">Anual</span>
              <span className="text-xl font-semibold tabular-nums">
                {formatarMoeda(negocio.valor_anual)}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="t-rotulo text-texto-suave">Dias na etapa</span>
              <span className="text-xl font-semibold tabular-nums">
                {negocio.dias_na_etapa ?? 0}
              </span>
            </div>
          </div>

        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-4">
          <Card titulo="Dados">
            <dl className="m-0 flex flex-col">
              <Campo rotulo="Funil">{negocio.funil_nome ?? "—"}</Campo>
              <Campo rotulo="Etapa">
                {negocio.etapa_nome ?? "—"}{" "}
                <span className="text-texto-suave">
                  ({rotuloDe(NATUREZA_ETAPA, negocio.natureza, "—")})
                </span>
              </Campo>
              <Campo rotulo="Empresa">
                {negocio.empresa_id && negocio.empresa_nome ? (
                  <Link
                    href={`/empresas/${negocio.empresa_id}`}
                    className="text-acento underline-offset-4 hover:underline"
                  >
                    {negocio.empresa_nome}
                  </Link>
                ) : (
                  "—"
                )}
              </Campo>
              <Campo rotulo="Contato">
                {negocio.contato_nome ? (
                  <>
                    {negocio.contato_nome}
                    {negocio.contato_email ? (
                      <span className="block break-all text-[12px] text-texto-suave">
                        {negocio.contato_email}
                      </span>
                    ) : null}
                  </>
                ) : (
                  "—"
                )}
              </Campo>
              <Campo rotulo="Responsável">{negocio.responsavel_nome ?? "—"}</Campo>
              <Campo rotulo="Previsão">
                {negocio.previsao_fechamento
                  ? formatarData(negocio.previsao_fechamento)
                  : "—"}
              </Campo>
              <Campo rotulo="Criado em">
                {negocio.criado_em ? formatarDataHora(negocio.criado_em) : "—"}
              </Campo>
              {negocio.fechado_em ? (
                <Campo rotulo="Fechado em">
                  {formatarDataHora(negocio.fechado_em)}
                </Campo>
              ) : null}
              {negocio.motivo_perda_nome ? (
                <Campo rotulo="Motivo da perda">
                  {negocio.motivo_perda_nome}
                  {negocio.motivo_perda_obs ? (
                    <span className="block text-[12px] text-texto-suave">
                      {negocio.motivo_perda_obs}
                    </span>
                  ) : null}
                </Campo>
              ) : null}
            </dl>
          </Card>

        </div>

        <div className="flex flex-col gap-4">
          <BlocoTarefas
            negocioId={id}
            tarefas={tarefas}
            sincronizacao={sincronizacao}
            tipos={tiposDeTarefa}
            responsaveis={opcoes.responsaveis}
            meuId={membro?.userId ?? null}
            feriados={feriados}
          />

          <BlocoProdutos
            negocioId={id}
            itens={itens}
            valoresDoCatalogo={valoresDoCatalogo}
            rapGravada={negocio.rap ?? 0}
            politica={politica}
          />

          {/* Premissas de TPV: só no negócio que calcula pela molPay. */}
          {ehMolpay && politica ? (
            <BlocoPremissas
              negocioId={id}
              negocioTitulo={negocio.titulo ?? "este negócio"}
              politica={politica}
              premissas={premissas}
              simulacao={simulacao}
              podeEditar={podeEditarNegocios}
            />
          ) : null}

          <BlocoPropostas
            negocioId={id}
            propostas={propostas}
            temProdutos={itens.length > 0}
          />

          <BlocoCampos
            negocioId={id}
            grupos={grupos}
            iniciais={valores.porCampo}
            anexos={valores.anexos}
            antigos={antigos}
          />

          <Card titulo="Histórico de etapas" semPadding>
            {historico.length === 0 ? (
              <EmptyState
                icone={null}
                titulo="Sem movimentos ainda"
                texto="Cada mudança de etapa aparece aqui, com quem mudou e quando."
              />
            ) : (
              <ol className="m-0 flex list-none flex-col divide-y divide-linha border-t border-linha p-0">
                {historico.map((h) => (
                  <li key={h.id} className="flex flex-col gap-1 px-5 py-3">
                    <span className="text-[13px]">
                      {h.de ? (
                        <>
                          <span className="text-texto-2">{h.de}</span>
                          <span aria-hidden="true" className="text-texto-suave">
                            {" → "}
                          </span>
                        </>
                      ) : (
                        <span className="text-texto-suave">Criado em </span>
                      )}
                      <span className="font-semibold">{h.para}</span>
                    </span>
                    <span className="text-[12px] text-texto-suave">
                      {h.quem} <ViaClaude origem={h.origem} /> ·{" "}
                      {formatarDataHora(h.em)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
