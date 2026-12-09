import Link from "next/link";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { Banner, Card, KpiCard, SeloSomenteLeitura } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { podeEditar, somenteLeitura } from "@/lib/permissoes";
import { carregarPlacar, type Placar } from "@/lib/consultas/prospeccao";
import { diaSP, formatarData } from "@/lib/datas";
import {
  DIAS_DE_AQUECIMENTO,
  ORDEM,
  PERIODOS_FUNIL,
  etapasDoCaminho,
  formatarPct,
  lerPeriodoFunil,
} from "@/lib/prospeccao";
import { Ajustes, BotaoBloqueio, FormularioMeta } from "./Controles";

export const metadata = { title: "Placar de prospecção · CRM Mantiqueira" };

/**
 * Placar de prospecção (09/12/2026), inspirado no Receita Previsível. Mora
 * dentro de /negocios para herdar a permissão da área Negócios. Tudo é
 * contado pelo movimento do card no funil "Prospecção Instagram".
 */
export default async function PaginaPlacar({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const periodo = lerPeriodoFunil(params.periodo);
  const hoje = diaSP(new Date());

  const [{ envio, iniciais, tema, comErro, permissoes }, { situacao, placar }] = await Promise.all([
    contextoApp(),
    carregarPlacar(hoje, periodo),
  ]);
  const edita = podeEditar(permissoes, "negocios");

  return (
    <>
      <CabecalhoPagina
        titulo="Placar de prospecção"
        subtitulo={
          placar
            ? `${formatarData(hoje)} · semana ${placar.semanaDaConta} da conta no Instagram`
            : "Atividade do dia, conversão do funil e meta do mês"
        }
        selo={somenteLeitura(permissoes, "negocios") ? <SeloSomenteLeitura /> : null}
        envio={envio}
        iniciais={iniciais}
        tema={tema}
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      {situacao === "sem_sql" ? (
        <Banner
          tom="atencao"
          titulo="O placar ainda não foi preparado"
          texto="Falta rodar o SQL do placar de prospecção (13-placar-prospeccao.sql) no Supabase."
        />
      ) : situacao === "sem_funil" ? (
        <Banner
          tom="atencao"
          titulo="Não achei o funil Prospecção Instagram"
          texto="O placar lê o funil com esse nome. Confira em Configurações > Funil de negócios."
        />
      ) : situacao === "erro" || !placar ? (
        <Banner tom="erro" titulo="Não foi possível carregar o placar" texto="Tente de novo em instantes." />
      ) : (
        <Conteudo placar={placar} edita={edita} />
      )}
    </>
  );
}

function linkEtapa(placar: Placar, ordem: number) {
  const etapa = placar.etapas.find((e) => e.ordem === ordem);
  if (!etapa || !placar.funilId) return "/negocios";
  return `/negocios?funil=${placar.funilId}&etapa=${etapa.id}`;
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 text-xs font-semibold uppercase tracking-[0.06em] text-texto-suave">{titulo}</h2>
      {children}
    </section>
  );
}

function Conteudo({ placar, edita }: { placar: Placar; edita: boolean }) {
  const { meta, hojeFeito, conta, mes, fila } = placar;
  const bloqueioDeHoje = placar.bloqueios.find((b) => b.dia === placar.hoje) ?? null;
  const taxaResposta7 =
    placar.respostas7Dias.directs > 0 ? placar.respostas7Dias.respostas / placar.respostas7Dias.directs : null;

  return (
    <div className="flex flex-col gap-8">
      {/* ------------------------------------------------------------ Hoje */}
      <Secao titulo="Hoje">
        {!placar.ehDiaDeProspeccao ? (
          <Banner tom="acento" titulo="Hoje não é dia de prospecção" texto="O placar de hoje não conta para a sequência." />
        ) : null}
        {placar.bloqueioHoje ? (
          <Banner
            tom="atencao"
            titulo={`O Instagram bloqueou em ${formatarData(placar.bloqueioHoje)}`}
            texto={`A meta de seguidas está em ${100 - placar.config.corteBloqueioPct}% por ${placar.config.diasBloqueio} dias.`}
          />
        ) : null}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiCard
            rotulo="Clínicas seguidas"
            valor={hojeFeito.seguidas}
            sufixo={`/ ${meta.seguidas}`}
            progresso={meta.seguidas ? hojeFeito.seguidas / meta.seguidas : 0}
            tom={hojeFeito.seguidas >= meta.seguidas ? "acento" : "atencao"}
            detalhe={`Teto do Instagram hoje: ${meta.tetoSeguidas}`}
          />
          <KpiCard
            rotulo="Primeiras mensagens"
            valor={hojeFeito.directs}
            sufixo={`/ ${meta.directs}`}
            progresso={meta.directs ? hojeFeito.directs / meta.directs : 0}
            tom={hojeFeito.directs >= meta.directs ? "acento" : "atencao"}
            detalhe={`${fila.prontasParaDirect} prontas para o direct`}
          />
          <KpiCard
            rotulo="Respostas"
            valor={hojeFeito.respostas}
            detalhe={`Taxa de resposta em 7 dias: ${formatarPct(taxaResposta7)}`}
          />
          <KpiCard
            rotulo="Ligações"
            valor={hojeFeito.ligacoes}
            detalhe={`${fila.esperandoLigacao} esperando ligação`}
          />
        </div>
        <p className="m-0 text-[13px] text-texto-suave">
          {placar.sequencia > 0
            ? `${placar.sequencia} ${placar.sequencia === 1 ? "dia" : "dias"} de prospecção seguidos batendo a meta de seguidas.`
            : "Bata a meta de seguidas hoje para começar a sequência."}
          {meta.limitadoPeloInstagram && meta.pedeSeguidas !== null
            ? ` A meta do mês pede ${meta.pedeSeguidas} seguidas e ${meta.pedeDirects} mensagens por dia; o placar cobra o que a conta aguenta hoje.`
            : ""}
        </p>
        <Card titulo="Fila de hoje" subtitulo="Clique para abrir o kanban já filtrado">
          <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-4">
            <ItemFila
              href={linkEtapa(placar, ORDEM.aquecendo)}
              numero={fila.prontasParaDirect}
              texto={`aquecendo há ${DIAS_DE_AQUECIMENTO}+ dias: prontas para o direct`}
            />
            <ItemFila
              href={linkEtapa(placar, ORDEM.respondeu)}
              numero={fila.esperandoLigacao}
              texto="responderam e esperam ligação"
            />
            <ItemFila
              href={linkEtapa(placar, ORDEM.seguindo)}
              numero={fila.paradasEmSeguindo}
              texto="paradas em Seguindo além do prazo"
            />
            <ItemFila href="/hoje" numero={fila.atrasadas} texto="atrasadas no funil inteiro" />
          </ul>
        </Card>
      </Secao>

      {/* ------------------------------------------------------------- Mês */}
      <Secao titulo="Mês">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <KpiCard
            rotulo="Passadas à Cromatic"
            valor={mes.passadas}
            sufixo={placar.metaPassadas ? `/ ${placar.metaPassadas}` : undefined}
            progresso={placar.metaPassadas ? mes.passadas / placar.metaPassadas : undefined}
            detalhe={
              mes.projecao !== null
                ? `No ritmo atual: ${mes.projecao} até o fim do mês`
                : "A projeção aparece depois do primeiro dia de prospecção"
            }
          />
          <KpiCard
            rotulo="Oportunidades qualificadas"
            valor={mes.qualificadas}
            detalhe={`Clínicas que entraram em ${placar.config.etapaQualificada}`}
          />
          <KpiCard
            rotulo="Primeiras mensagens no mês"
            valor={mes.directs}
            sufixo={conta ? `/ ${conta.directsNoMes}` : undefined}
            progresso={conta ? mes.directs / conta.directsNoMes : undefined}
            detalhe={`${mes.seguidas} seguidas em ${mes.diasPassados} de ${mes.diasNoMes} dias de prospecção`}
          />
        </div>
        <Card titulo="Últimas 8 semanas" subtitulo="A atividade de uma semana costuma virar resposta e qualificada 1 a 2 semanas depois">
          <GraficoSemanas placar={placar} />
        </Card>
      </Secao>

      {/* ----------------------------------------------- Conta reversa */}
      <Secao titulo="Conta de trás para frente">
        <Card>
          <div className="flex flex-col gap-4">
            <FormularioMeta atual={placar.metaPassadas} podeEditar={edita} />
            {conta ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Numero valor={`1 a cada ${conta.directsPorPassada}`} rotulo="primeiras mensagens vira clínica passada" />
                <Numero valor={conta.directsNoMes} rotulo="primeiras mensagens no mês" />
                <Numero valor={`${conta.directsPorDia} / dia`} rotulo={`mensagens em ${conta.diasNoMes} dias de prospecção`} />
                <Numero valor={`${conta.seguidasPorDia} / dia`} rotulo="seguidas para alimentar as mensagens" />
              </div>
            ) : (
              <p className="m-0 text-[13px] text-texto-suave">
                Preencha a meta do mês para ver quantas seguidas e mensagens por dia ela pede.
              </p>
            )}
            {conta && meta.limitadoPeloInstagram ? (
              <Banner
                tom="atencao"
                titulo={`A meta pede ${conta.seguidasPorDia} seguidas por dia, e o Instagram deixa ${meta.tetoSeguidas} hoje`}
                texto="As saídas são subir a taxa de resposta (mensagem melhor, clínica A primeiro) ou prospectar por mais de um perfil."
              />
            ) : null}
            <p className="m-0 text-xs text-texto-suave">
              A conta usa a taxa real de cada etapa quando já passaram pelo menos 20 clínicas por ela nos últimos 90
              dias. Antes disso usa a hipótese da proposta.
            </p>
          </div>
        </Card>
      </Secao>

      {/* ------------------------------------------------------------ Funil */}
      <Secao titulo="Funil">
        <Card
          titulo="Conversão entre etapas"
          subtitulo={
            placar.gargalo
              ? `Gargalo do período: ${placar.gargalo.nome} (${formatarPct(placar.gargalo.real)} contra meta de ${formatarPct(placar.gargalo.meta)})`
              : "Conversão por fluxo: quem chegou à etapa dividido por quem chegou à anterior"
          }
          acao={
            <nav className="flex gap-1" aria-label="Período do funil">
              {PERIODOS_FUNIL.map((p) => (
                <Link
                  key={p}
                  href={`/negocios/prospeccao?periodo=${p}`}
                  scroll={false}
                  aria-current={p === placar.periodo ? "page" : undefined}
                  className={`rounded-controle border px-3 py-1.5 text-[13px] no-underline ${
                    p === placar.periodo ? "border-acento bg-acento-fundo text-texto" : "border-linha text-texto-suave"
                  }`}
                >
                  {p} dias
                </Link>
              ))}
            </nav>
          }
          semPadding
        >
          <TabelaFunil placar={placar} />
        </Card>
        {placar.descartes.length ? (
          <Card titulo="Por que descartamos" subtitulo={`Últimos ${placar.periodo} dias`}>
            <Barras itens={placar.descartes.map((d) => ({ rotulo: d.motivo, valor: d.qtd }))} />
          </Card>
        ) : null}
      </Secao>

      {/* ------------------------------------------------------ Combustível */}
      <Secao titulo="Combustível">
        {placar.combustivel.acabando ? (
          <Banner
            tom="atencao"
            titulo={`A fila de clínicas A e B acaba em ${placar.combustivel.diasDeFila} dias de prospecção`}
            texto="Hora de raspar ou importar o próximo lote."
            acao={
              <Link href="/empresas/raspagem" className="text-[13px] font-semibold text-acento">
                Abrir Raspagem
              </Link>
            }
          />
        ) : null}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <KpiCard rotulo="Grupo A não tocadas" valor={placar.combustivel.naoTocadasA} detalhe="Em Raspada, ainda sem seguir" />
          <KpiCard rotulo="Grupo B não tocadas" valor={placar.combustivel.naoTocadasB} detalhe="Em Raspada, ainda sem seguir" />
          <KpiCard
            rotulo="Dias de fila"
            valor={placar.combustivel.diasDeFila ?? "–"}
            detalhe={`No ritmo de ${meta.seguidas} seguidas por dia`}
            tom={placar.combustivel.acabando ? "atencao" : "acento"}
          />
        </div>
      </Secao>

      {/* -------------------------------------------------------- Instagram */}
      <Secao titulo="Instagram e ajustes">
        <Card
          titulo="Limite da conta"
          subtitulo={`Semana ${placar.semanaDaConta} · teto de ${meta.tetoSeguidas} seguidas e ${meta.tetoDirects} mensagens hoje`}
        >
          <div className="flex flex-col gap-5">
            <BotaoBloqueio podeEditar={edita} bloqueioDeHojeId={bloqueioDeHoje?.id ?? null} />
            {placar.bloqueios.length ? (
              <div className="text-[13px] text-texto-suave">
                <div className="mb-1 font-semibold text-texto">Bloqueios recentes</div>
                <ul className="m-0 list-disc pl-5">
                  {placar.bloqueios.slice(0, 5).map((b) => (
                    <li key={b.id}>
                      {formatarData(b.dia)}
                      {b.obs ? ` · ${b.obs}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <Ajustes
              config={placar.config}
              etapas={etapasDoCaminho(placar.etapas)
                .filter((e) => e.ordem >= ORDEM.respondeu)
                .map((e) => e.nome)}
              podeEditar={edita}
            />
          </div>
        </Card>
      </Secao>
    </div>
  );
}

function ItemFila({ href, numero, texto }: { href: string; numero: number; texto: string }) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-11 items-baseline gap-2 rounded-controle border border-linha px-3 py-2.5 text-texto no-underline hover:border-acento"
      >
        <span className="text-xl font-semibold tabular-nums">{numero}</span>
        <span className="text-[13px] text-texto-suave">{texto}</span>
      </Link>
    </li>
  );
}

function Numero({ valor, rotulo }: { valor: React.ReactNode; rotulo: string }) {
  return (
    <div className="rounded-controle border border-linha px-4 py-3">
      <div className="text-xl font-semibold tabular-nums">{valor}</div>
      <div className="text-[12.5px] text-texto-suave">{rotulo}</div>
    </div>
  );
}

function TabelaFunil({ placar }: { placar: Placar }) {
  const tempo = (ordem: number) => placar.tempos.find((t) => t.ordem === ordem);
  const aberto = (ordem: number) => placar.estoque.find((e) => e.ordem === ordem)?.total;
  const max = Math.max(1, ...placar.taxas.map((t) => t.chegaram));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-[13px]">
        <thead>
          <tr className="border-y border-linha text-left text-xs uppercase tracking-[0.04em] text-texto-suave">
            <th className="px-5 py-2.5 font-semibold">Etapa</th>
            <th className="px-3 py-2.5 font-semibold">Chegaram</th>
            <th className="px-3 py-2.5 text-right font-semibold">Conversão</th>
            <th className="px-3 py-2.5 text-right font-semibold">Meta</th>
            <th className="px-3 py-2.5 text-right font-semibold">Dias na etapa</th>
            <th className="px-5 py-2.5 text-right font-semibold">Em aberto</th>
          </tr>
        </thead>
        <tbody>
          {placar.taxas.map((t) => {
            const ehGargalo = placar.gargalo?.ordem === t.ordem;
            const abaixo = t.real !== null && t.meta !== null && t.real < t.meta;
            const tm = tempo(t.ordem);
            return (
              <tr key={t.ordem} className={`border-b border-linha ${ehGargalo ? "bg-atencao-fundo" : ""}`}>
                <td className="px-5 py-2.5 font-medium">
                  <Link href={linkEtapa(placar, t.ordem)} className="text-texto no-underline hover:underline">
                    {t.nome}
                  </Link>
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-10 tabular-nums">{t.chegaram}</span>
                    <span className="h-2 flex-1 rounded-[3px] bg-linha">
                      <span
                        className="block h-full rounded-[3px] bg-acento"
                        style={{ width: `${(t.chegaram / max) * 100}%` }}
                      />
                    </span>
                  </div>
                </td>
                <td className={`px-3 py-2.5 text-right tabular-nums ${abaixo ? "text-erro" : ""}`}>
                  {t.real !== null ? formatarPct(t.real) : t.meta !== null && t.base > 0 ? (
                    <span className="text-texto-suave" title={`Só ${t.base} clínicas na etapa anterior: ainda sem amostra`}>
                      {formatarPct(t.chegaram / t.base)}*
                    </span>
                  ) : (
                    "–"
                  )}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-texto-suave">{formatarPct(t.meta)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">
                  {tm ? `${String(tm.dias).replace(".", ",")}` : "–"}
                </td>
                <td className="px-5 py-2.5 text-right tabular-nums">{aberto(t.ordem) ?? "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="m-0 px-5 py-3 text-xs text-texto-suave">
        * Menos de 20 clínicas na etapa anterior: o número ainda oscila muito e não entra no gargalo.
      </p>
    </div>
  );
}

function Barras({ itens }: { itens: { rotulo: string; valor: number }[] }) {
  const max = Math.max(1, ...itens.map((i) => i.valor));
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {itens.map((i) => (
        <li key={i.rotulo} className="grid grid-cols-[minmax(120px,240px)_1fr_40px] items-center gap-3 text-[13px]">
          <span className="truncate">{i.rotulo}</span>
          <span className="h-2 rounded-[3px] bg-linha">
            <span className="block h-full rounded-[3px] bg-acento" style={{ width: `${(i.valor / max) * 100}%` }} />
          </span>
          <span className="text-right tabular-nums">{i.valor}</span>
        </li>
      ))}
    </ul>
  );
}

const SERIES = [
  { chave: "seguidas", rotulo: "Seguidas", cor: "var(--color-acento)" },
  { chave: "directs", rotulo: "Primeiras mensagens", cor: "#7B5BC7" },
  { chave: "respostas", rotulo: "Respostas", cor: "#F4A259" },
  { chave: "qualificadas", rotulo: "Qualificadas", cor: "#2E9E5B" },
] as const;

function GraficoSemanas({ placar }: { placar: Placar }) {
  const max = Math.max(1, ...placar.semanas.flatMap((s) => SERIES.map((x) => s[x.chave])));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-4 text-xs text-texto-suave">
        {SERIES.map((s) => (
          <span key={s.chave} className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-[2px]" style={{ background: s.cor }} />
            {s.rotulo}
          </span>
        ))}
      </div>
      <div className="grid h-40 grid-cols-8 items-end gap-2" role="img" aria-label="Atividade e resultado por semana">
        {placar.semanas.map((s) => (
          <div key={s.inicio} className="flex h-full flex-col justify-end gap-1">
            <div className="flex h-full items-end justify-center gap-[2px]">
              {SERIES.map((x) => (
                <span
                  key={x.chave}
                  title={`${x.rotulo}: ${s[x.chave]}`}
                  className="w-full max-w-3 rounded-t-[2px]"
                  style={{ height: `${(s[x.chave] / max) * 100}%`, minHeight: s[x.chave] ? 2 : 0, background: x.cor }}
                />
              ))}
            </div>
            <div className="text-center text-[11px] text-texto-suave tabular-nums">
              {s.inicio.slice(8, 10)}/{s.inicio.slice(5, 7)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
