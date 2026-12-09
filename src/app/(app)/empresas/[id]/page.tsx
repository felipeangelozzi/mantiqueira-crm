import Link from "next/link";
import { linkDoInstagram } from "@/lib/regiao";
import {
  Button,
  Card,
  EmailQualityBadge,
  EmptyState,
  Icone,
  LogoEmpresa,
  StatusBadge,
  Tag,
  ViaClaude,
} from "@/components/ui";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { formatarData } from "@/lib/datas";
import { BarraScore } from "@/components/listas/Paginacao";
import { contextoApp } from "@/lib/contextoApp";
import { buscarEmpresa, lotesExistentes, opcoesDeFiltro } from "@/lib/consultas/empresas";
import {
  motivosAtivos,
  negociosDaEmpresa,
  opcoesDeNegocios,
} from "@/lib/consultas/negocios";
import { getTiposTarefa } from "@/lib/consultas/tiposTarefa";
import { formatarMoeda } from "@/lib/dinheiro";
import { tomDaNatureza } from "@/lib/rotulos";
import { FormularioNegocio } from "../../negocios/FormularioNegocio";
import {
  PAPEL_CONTATO,
  SEGMENTO_EMPRESA,
  segmentosDaEmpresa,
  textoDosSegmentos,
  nomeCompleto,
  rotuloDe,
  type QualidadeEmail,
} from "@/lib/rotulos";
import { FormularioContato } from "../../contatos/FormularioContato";
import { FormularioEmpresa } from "../../contatos/FormularioEmpresa";
import { RegistrarAtividade } from "./Formularios";
import { LinhaDoTempo } from "./LinhaDoTempo";
import { SeletorEstagio } from "./SeletorEstagio";

export const metadata = { title: "Empresa · CRM Mantiqueira" };

/** O detalhe lê e escreve: nunca pré-renderizar. */
export const dynamic = "force-dynamic";

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-3 py-1.5 md:grid-cols-[120px_1fr]">
      <dt className="text-[12.5px] text-texto-suave">{rotulo}</dt>
      <dd className="m-0 text-[13px] text-texto">{children}</dd>
    </div>
  );
}

export default async function PaginaEmpresa({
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
    tiposDeTarefa,
  ] = await Promise.all([
    contextoApp(),
    buscarEmpresa(id),
    negociosDaEmpresa(id),
    opcoesDeNegocios(),
    motivosAtivos(),
    opcoesDeFiltro(),
    lotesExistentes(),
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
          titulo="Empresa não encontrada"
          texto="Ela pode ter sido removida, ou o endereço está errado."
          acao={<Button href="/empresas">Ver todas as empresas</Button>}
        />
      </Card>
    );
  }

  const { empresa, contatos, atividades, autores } = resultado.dados;
  const cidadeUf = [empresa.cidade, empresa.uf].filter(Boolean).join(", ");

  return (
    <>
      <nav aria-label="Caminho" className="pt-4 text-[13px] text-texto-suave md:pt-0">
        <Link href="/empresas" className="text-texto-suave underline-offset-4 hover:underline">
          Empresas
        </Link>
        <span aria-hidden="true"> / </span>
        <span className="text-texto-2">{empresa.nome}</span>
      </nav>

      <AvisosGlobais envio={envio} comErro={comErro} />

      <Card>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <LogoEmpresa empresa={empresa} tamanho={56} carregamento="eager" />
              <h1 className="t-titulo-pagina">{empresa.nome}</h1>
            </div>
            <div className="flex flex-wrap gap-2">
              {empresa.lote ? <Tag>{empresa.lote}</Tag> : null}
              {segmentosDaEmpresa(empresa).map((s) => (
                <Tag key={s}>{rotuloDe(SEGMENTO_EMPRESA, s)}</Tag>
              ))}
              {cidadeUf ? <Tag variante="contorno">{cidadeUf}</Tag> : null}
            </div>
            {empresa.descricao ? (
              <p className="max-w-[640px] text-[13px] text-texto-2">{empresa.descricao}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-end gap-6">
            <div className="flex min-w-[180px] flex-col gap-1.5">
              <span className="t-rotulo text-texto-suave">
                Score{empresa.grupo ? ` · grupo ${empresa.grupo}` : ""}
                {empresa.grupo && empresa.grupo_provisorio ? " (provisório)" : ""}
              </span>
              <BarraScore score={empresa.score_total} />
            </div>
            <SeletorEstagio empresaId={empresa.id} estagio={empresa.estagio} />
          </div>

          {/* No celular as ações viram linha cheia, uma embaixo da outra. */}
          <div className="flex w-full flex-col items-stretch gap-2 md:w-auto md:flex-row md:flex-wrap">
            <FormularioEmpresa
              className="w-full md:w-auto"
              rotuloBotao="Editar"
              varianteBotao="secundario"
              lotes={lotes}
              faixas={opcoesEmpresa.faixas}
              iniciais={{
                id: empresa.id,
                nome: empresa.nome,
                cnpj: empresa.cnpj ?? "",
                site: empresa.site ?? "",
                instagram: empresa.instagram ?? "",
                whatsapp: empresa.whatsapp ?? "",
                cidade: empresa.cidade ?? "",
                uf: empresa.uf ?? "",
                segmento: empresa.segmento ?? "",
                segmentos: segmentosDaEmpresa(empresa),
                lote: empresa.lote ?? "",
                faixaFaturamento: empresa.faixa_faturamento ?? "",
                estagio: empresa.estagio,
                logoPath: empresa.logo_path,
              }}
            />
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-4">
          <Card titulo="Dados da empresa">
            <dl className="m-0 flex flex-col">
              <Campo rotulo="CNPJ">
                <span className="tabular-nums">{empresa.cnpj ?? "—"}</span>
              </Campo>
              <Campo rotulo="Razão social">{empresa.razao_social ?? "—"}</Campo>
              <Campo rotulo="Segmentos">
                {textoDosSegmentos(empresa)}
              </Campo>
              <Campo rotulo="Faturamento">{empresa.faixa_faturamento ?? "—"}</Campo>
              <Campo rotulo="Cidade">{cidadeUf || "—"}</Campo>
              <Campo rotulo="Site">
                {empresa.site ? (
                  <a
                    href={empresa.site.startsWith("http") ? empresa.site : `https://${empresa.site}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-acento underline-offset-4 hover:underline"
                  >
                    {empresa.site.replace(/^https?:\/\//, "")}
                    <Icone nome="externo" tamanho={13} />
                  </a>
                ) : (
                  "—"
                )}
              </Campo>
              <Campo rotulo="Instagram">
                {linkDoInstagram(empresa.instagram) ? (
                  <a
                    href={linkDoInstagram(empresa.instagram)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-acento underline-offset-4 hover:underline"
                  >
                    {empresa.instagram}
                    <Icone nome="externo" tamanho={13} />
                  </a>
                ) : (
                  empresa.instagram ?? "—"
                )}
              </Campo>
              <Campo rotulo="WhatsApp">
                {empresa.whatsapp ? (
                  <a
                    href={`https://wa.me/${empresa.whatsapp.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-acento underline-offset-4 hover:underline"
                  >
                    {empresa.whatsapp}
                    <Icone nome="externo" tamanho={13} />
                  </a>
                ) : (
                  empresa.telefone ?? "—"
                )}
              </Campo>
              <Campo rotulo="Bairro">{empresa.bairro ?? "—"}</Campo>
              <Campo rotulo="Google">
                {empresa.nota_google !== null
                  ? `${empresa.nota_google} · ${empresa.avaliacoes_google ?? 0} avaliações`
                  : "—"}
              </Campo>
              <Campo rotulo="Score">
                {empresa.score_total !== null ? (
                  <span className="tabular-nums">
                    {empresa.score_total} = capacidade {empresa.score_capacidade ?? "?"} + demanda{" "}
                    {empresa.score_demanda ?? 0} + bairro {empresa.score_bairro ?? 0} + contato{" "}
                    {empresa.score_contato ?? 0}
                    {empresa.divida_ativa ? " · dívida ativa" : ""}
                  </span>
                ) : (
                  "—"
                )}
              </Campo>
              <Campo rotulo="Lote">{empresa.lote ?? "—"}</Campo>
              <Campo rotulo="Cadastrada em">
                {formatarData(empresa.criado_em)} <ViaClaude origem={empresa.origem} />
              </Campo>
            </dl>
          </Card>

          <Card
            titulo={`Contatos ${contatos.length}`}
            acao={
              <FormularioContato
                rotuloBotao="+ Contato"
                varianteBotao="secundario"
                lotes={lotes}
                faixas={opcoesEmpresa.faixas}
                iniciais={{ empresaId: empresa.id, empresaNome: empresa.nome }}
              />
            }
            semPadding
          >
            {contatos.length === 0 ? (
              <EmptyState
                icone={null}
                titulo="Nenhum contato nesta empresa"
                texto="Use “+ Contato” aqui em cima: as sequências precisam de alguém com quem falar."
              />
            ) : (
              <ul className="divide-y divide-linha border-t border-linha">
                {contatos.map((c) => (
                  <li key={c.id} className="flex flex-col gap-1.5 px-5 py-3.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <Link
                        href={`/contatos/${c.id}`}
                        className="font-semibold text-texto no-underline hover:underline"
                      >
                        {nomeCompleto(c) || c.email || "Sem nome"}
                      </Link>
                      <span className="text-[12.5px] text-texto-suave">
                        {c.cargo ?? rotuloDe(PAPEL_CONTATO, c.papel)}
                      </span>
                    </div>
                    <span className="break-all text-[12.5px] text-texto-2">
                      {c.email ?? "Sem e-mail cadastrado"}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <EmailQualityBadge
                        qualidade={(c.qualidade_email ?? "nao_avaliado") as QualidadeEmail}
                      />
                      {c.descadastrado_em ? (
                        <StatusBadge status="descadastrou" />
                      ) : null}
                      {c.telefone ? (
                        <span className="text-xs text-texto-suave tabular-nums">
                          {c.telefone}
                        </span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            titulo={`Negócios ${negocios.length}`}
            acao={
              <FormularioNegocio
                funis={opcoes.funis}
                etapas={opcoes.etapas}
                produtos={opcoes.produtos}
                produtosSemCobranca={opcoes.produtosSemCobranca}
                motivos={motivos}
                responsaveis={opcoes.responsaveis}
                meuId={membro?.userId ?? null}
                rotuloBotao="+ Negócio"
                varianteBotao="secundario"
                iniciais={{
                  titulo: empresa.nome,
                  empresaId: empresa.id,
                  empresaNome: empresa.nome,
                  funilId: opcoes.funis[0]?.id,
                }}
              />
            }
            semPadding
          >
            {negocios.length === 0 ? (
              <EmptyState
                icone={null}
                titulo="Nenhum negócio com esta empresa"
                texto="O funil é quem diz onde a empresa está na conversa."
              />
            ) : (
              <ul className="divide-y divide-linha border-t border-linha">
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
        </div>

        <Card titulo="Linha do tempo" semPadding>
          <div className="border-t border-linha">
            <RegistrarAtividade empresaId={empresa.id} tipos={tiposDeTarefa} />
            <LinhaDoTempo
              empresaId={empresa.id}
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
