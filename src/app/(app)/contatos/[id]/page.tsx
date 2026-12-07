import Link from "next/link";
import {
  Button,
  Card,
  EmailQualityBadge,
  EmptyState,
  StatusBadge,
  Tag,
  ViaClaude,
} from "@/components/ui";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { contextoApp } from "@/lib/contextoApp";
import { buscarContato } from "@/lib/consultas/contatos";
import { lotesExistentes, opcoesDeFiltro } from "@/lib/consultas/empresas";
import {
  motivosAtivos,
  negociosDoContato,
  opcoesDeNegocios,
} from "@/lib/consultas/negocios";
import { feriadosProximos } from "@/lib/consultas/tarefas";
import { getTiposTarefa } from "@/lib/consultas/tiposTarefa";
import { formatarData, formatarDataHora } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import {
  ORIGEM_CONSENTIMENTO,
  PAPEL_CONTATO,
  STATUS_INSCRICAO,
  nomeCompleto,
  rotuloDe,
  tomDaNatureza,
  type QualidadeEmail,
  type StatusSelo,
} from "@/lib/rotulos";
import { FormularioNegocio } from "../../negocios/FormularioNegocio";
import { BotaoNovaTarefa } from "../../negocios/Tarefas";
import { LinhaDoTempo } from "../../empresas/[id]/LinhaDoTempo";
import { FormularioContato } from "../FormularioContato";

export const metadata = { title: "Contato · CRM Mantiqueira" };

/** O detalhe lê e escreve: nunca pré-renderizar. */
export const dynamic = "force-dynamic";

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-3 py-1.5 md:grid-cols-[120px_1fr]">
      <dt className="text-[12.5px] text-texto-suave">{rotulo}</dt>
      <dd className="m-0 break-words text-[13px] text-texto">{children}</dd>
    </div>
  );
}

export default async function PaginaContato({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [
    { envio, comErro, membro },
    resultado,
    negocios,
    opcoes,
    motivos,
    opcoesEmpresa,
    lotes,
    feriados,
    tiposDeTarefa,
  ] = await Promise.all([
    contextoApp(),
    buscarContato(id),
    negociosDoContato(id),
    opcoesDeNegocios(),
    motivosAtivos(),
    opcoesDeFiltro(),
    lotesExistentes(),
    feriadosProximos(),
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
          titulo="Contato não encontrado"
          texto="Ele pode ter sido removido, ou o endereço está errado."
          acao={<Button href="/contatos">Ver todos os contatos</Button>}
        />
      </Card>
    );
  }

  const { contato, empresa, inscricoes, atividades, autores } = resultado.dados;
  const nome = nomeCompleto(contato) || contato.email || "Sem nome";

  // "+ Tarefa" só faz sentido com negócio: tarefa é sempre de um negócio.
  const negocioParaTarefa = negocios.find((n) => n.aberto) ?? negocios[0];

  return (
    <>
      <nav aria-label="Caminho" className="pt-4 text-[13px] text-texto-suave md:pt-0">
        <Link
          href="/contatos"
          className="text-texto-suave underline-offset-4 hover:underline"
        >
          Contatos
        </Link>
        <span aria-hidden="true"> / </span>
        <span className="text-texto-2">{nome}</span>
      </nav>

      <AvisosGlobais envio={envio} comErro={comErro} />

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="t-titulo-pagina">{nome}</h1>

            <div className="flex flex-wrap items-center gap-2 text-[13px] text-texto-2">
              {contato.cargo ? <span>{contato.cargo}</span> : null}
              {contato.cargo && empresa ? (
                <span aria-hidden="true" className="text-texto-suave">
                  ·
                </span>
              ) : null}
              {empresa ? (
                <Link
                  href={`/empresas/${empresa.id}`}
                  className="text-acento underline-offset-4 hover:underline"
                >
                  {empresa.nome}
                </Link>
              ) : (
                <span className="text-texto-suave">Sem empresa</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Tag variante="contorno">
                {rotuloDe(PAPEL_CONTATO, contato.papel, "Sem papel")}
              </Tag>
              <EmailQualityBadge
                qualidade={(contato.qualidade_email ?? "nao_avaliado") as QualidadeEmail}
              />
              {contato.descadastrado_em ? (
                <StatusBadge tom="erro">
                  Descadastrado em {formatarData(contato.descadastrado_em)}
                </StatusBadge>
              ) : null}
            </div>
          </div>

          {/* No celular as ações viram linha cheia, uma embaixo da outra. */}
          <div className="flex w-full flex-col items-stretch gap-2 md:w-auto md:flex-row md:flex-wrap md:items-center">
            <FormularioContato
              className="w-full md:w-auto"
              rotuloBotao="Editar"
              varianteBotao="secundario"
              lotes={lotes}
              faixas={opcoesEmpresa.faixas}
              iniciais={{
                id: contato.id,
                nome: contato.nome ?? "",
                sobrenome: contato.sobrenome ?? "",
                email: contato.email ?? "",
                cargo: contato.cargo ?? "",
                telefone: contato.telefone ?? "",
                empresaId: contato.empresa_id,
                empresaNome: empresa?.nome ?? null,
                papel: contato.papel,
                origem: contato.origem_consentimento ?? "",
                qualidade: contato.qualidade_email ?? "nao_avaliado",
              }}
            />

            <FormularioNegocio
              funis={opcoes.funis}
              etapas={opcoes.etapas}
              produtos={opcoes.produtos}
              produtosSemCobranca={opcoes.produtosSemCobranca}
                linhasMolpay={opcoes.linhasMolpay}
              motivos={motivos}
              responsaveis={opcoes.responsaveis}
              meuId={membro?.userId ?? null}
              rotuloBotao="+ Negócio"
              varianteBotao="secundario"
              iniciais={{
                titulo: empresa?.nome ?? nome,
                contatoId: contato.id,
                contatoNome: nome,
                empresaId: contato.empresa_id,
                empresaNome: empresa?.nome ?? null,
                funilId: opcoes.funis[0]?.id,
              }}
            />

            {negocioParaTarefa?.id ? (
              <BotaoNovaTarefa
                negocioId={negocioParaTarefa.id}
                tipos={tiposDeTarefa}
                responsaveis={opcoes.responsaveis}
                meuId={membro?.userId ?? null}
                feriados={feriados}
              />
            ) : null}
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-4">
          <Card titulo="Dados">
            <dl className="m-0 flex flex-col">
              <Campo rotulo="E-mail">
                {contato.email ? (
                  <a
                    href={`mailto:${contato.email}`}
                    className="text-acento underline-offset-4 hover:underline"
                  >
                    {contato.email}
                  </a>
                ) : (
                  "Sem e-mail"
                )}
              </Campo>
              <Campo rotulo="Telefone">
                <span className="tabular-nums">{contato.telefone ?? "—"}</span>
              </Campo>
              <Campo rotulo="Consentimento">
                {rotuloDe(ORIGEM_CONSENTIMENTO, contato.origem_consentimento, "—")}
              </Campo>
              <Campo rotulo="Cadastrado em">
                {formatarData(contato.criado_em)} <ViaClaude origem={contato.origem} />
              </Campo>
            </dl>
          </Card>

          <Card titulo={`Negócios ${negocios.length}`} semPadding>
            {negocios.length === 0 ? (
              <EmptyState
                icone={null}
                titulo="Nenhum negócio com este contato"
                texto="O funil é quem diz onde a conversa está."
              />
            ) : (
              <ul className="m-0 flex list-none flex-col divide-y divide-linha border-t border-linha p-0">
                {negocios.map((n) => (
                  <li key={n.id}>
                    <Link
                      href={`/negocios/${n.id}`}
                      className="flex flex-col gap-1.5 px-5 py-3.5 no-underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-semibold text-texto">{n.titulo}</span>
                        <span className="text-[12.5px] tabular-nums text-texto-2">
                          {formatarMoeda(n.valor_setup)} único ·{" "}
                          {formatarMoeda(n.valor_mensal)}/mês
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tom={tomDaNatureza(n.natureza)}>
                          {n.etapa_nome ?? "—"}
                        </StatusBadge>
                        {n.sem_tarefa && n.aberto ? (
                          <span className="text-xs font-semibold text-atencao">
                            Sem tarefa
                          </span>
                        ) : null}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card titulo={`Sequências ${inscricoes.length}`} semPadding>
            {inscricoes.length === 0 ? (
              <EmptyState
                icone={null}
                titulo="Nunca entrou em sequência"
                texto="A inscrição parte da tela de Contatos ou da lista da sequência."
              />
            ) : (
              <ul className="m-0 flex list-none flex-col divide-y divide-linha border-t border-linha p-0">
                {inscricoes.map((i) => (
                  <li key={i.id} className="flex flex-col gap-1.5 px-5 py-3.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <Link
                        href={`/sequencias/${i.sequencia_id}`}
                        className="font-semibold text-texto no-underline hover:underline"
                      >
                        {i.sequencia_nome}
                      </Link>
                      {i.status in STATUS_INSCRICAO ? (
                        <StatusBadge status={i.status as StatusSelo} />
                      ) : (
                        <StatusBadge tom="neutro">{i.status}</StatusBadge>
                      )}
                    </div>
                    <span className="text-[12px] text-texto-suave">
                      Etapa {i.passo_atual}
                      {i.proximo_envio_em
                        ? ` · próximo envio ${formatarDataHora(i.proximo_envio_em)}`
                        : " · sem próximo envio"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card titulo="Linha do tempo" semPadding>
          <div className="border-t border-linha">
            <LinhaDoTempo
              empresaId={contato.empresa_id ?? ""}
              atividades={atividades}
              autores={autores}
              tipos={tiposDeTarefa}
            />
          </div>
        </Card>
      </div>
    </>
  );
}
