import { Suspense } from "react";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { EsqueletoCartao } from "@/components/layout/EsqueletoPagina";
import { contextoApp } from "@/lib/contextoApp";
import { podeAprovarPropostas, podeVer } from "@/lib/permissoes";
import {
  lerVisaoDoDia,
  mostraDeQuem,
  responsavelDaVisao,
  temBloco,
} from "@/lib/blocosHoje";
import { opcoesDeNegocios } from "@/lib/consultas/negocios";
import { propostasAguardandoAprovacao } from "@/lib/consultas/propostas";
import { feriadosProximos } from "@/lib/consultas/tarefas";
import {
  contarRespostasPendentes,
  recadosVigentes,
} from "@/lib/consultas/painelHoje";
import type { Area } from "@/lib/rotulos";
import { dataDeHoje } from "../paginaEmBreve";
import { FaixaDeRecados } from "./FaixaDeRecados";
import { NegociosEmAtencao } from "./NegociosEmAtencao";
import { Pendencias, type PendenciaNaTela } from "./Pendencias";
import { SeletorDoDia } from "./SeletorDoDia";
import { EsqueletoTarefas, SecaoTarefas } from "./SecaoTarefas";
import { CartaoAtraso } from "./CartaoAtraso";

export const metadata = { title: "Hoje · CRM Mantiqueira" };

/**
 * A tela Hoje (refeita na ADM-66).
 *
 * Até aqui ela era o painel do bot de sequências, e com os perfis da ADM-64
 * quem não alcança a área `sequencias` abria uma tela quase vazia. O painel
 * de envios mudou para o topo de Sequências, e Hoje passou a ser a tela de
 * quem vende: o que a empresa está dizendo, o que eu prometi fazer, o que
 * está esfriando e o que espera em outro lugar.
 *
 * A TELA NÃO DECIDE QUEM VÊ O QUÊ. Ela pergunta a `BLOCOS_DA_HOJE`, onde
 * cada bloco declara a área que exige, e mostra o que `minhas_permissoes()`
 * permite. Quando entrarem agenda, metas ou WhatsApp, é uma linha lá e nada
 * aqui. Dentro de cada bloco, quem recorta é a regra de linha do banco.
 */
export default async function PaginaHoje({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const bruto = Array.isArray(params.tarefas) ? params.tarefas[0] : params.tarefas;
  // Padrão: minhas tarefas. "Todas" fica na URL, para o link ser compartilhável.
  const visaoTarefas = bruto === "todas" ? "todas" : "minhas";

  const diaBruto = Array.isArray(params.dia) ? params.dia[0] : params.dia;

  const { envio, iniciais, tema, comErro, membro, permissoes } = await contextoApp();

  const permite = (area: Area) => podeVer(permissoes, area);
  const visao = lerVisaoDoDia(diaBruto, permissoes.superAdmin);
  const responsavel = responsavelDaVisao(visao, membro?.userId ?? null);

  const veTarefas = temBloco("tarefas", permite);
  const veNegocios = temBloco("negocios", permite);
  const veSequencias = podeVer(permissoes, "sequencias");
  const aprovaPropostas = podeAprovarPropostas(permissoes);

  /*
    As contagens do bloco de pendências só são pedidas a quem pode vê-las.
    Perguntar e jogar fora funcionaria, mas gastaria uma ida ao banco por
    bloco escondido, em toda abertura da tela.

    `opcoesDeNegocios` sai sempre que o bloco de tarefas aparece: é dela que
    vem a lista de responsáveis do formulário da próxima tarefa. Amarrá-la ao
    Super Admin, como ficou na primeira versão da ADM-66, deixava esse
    seletor vazio para todo mundo que não fosse um.
  */
  const [recados, opcoes, respostas, propostas, feriados] = await Promise.all([
    recadosVigentes(),
    veTarefas ? opcoesDeNegocios() : Promise.resolve(null),
    veSequencias ? contarRespostasPendentes() : Promise.resolve(0),
    aprovaPropostas ? propostasAguardandoAprovacao() : Promise.resolve(0),
    // A data que o formulário da próxima tarefa sugere pula feriado e fim de
    // semana. Antes da ADM-66 a lista vinha junto da fila de envios; agora
    // ela é pedida à parte, porque a fila mudou de tela.
    veTarefas ? feriadosProximos() : Promise.resolve([] as string[]),
  ]);

  const pendencias: PendenciaNaTela[] = [
    {
      chave: "respostas",
      quantos: veSequencias ? respostas : 0,
      texto: respostas === 1 ? "contato respondeu" : "contatos responderam",
      href: "/sequencias",
      rotuloDoLink: "Ver em Sequências",
    },
    {
      chave: "propostas",
      quantos: aprovaPropostas ? propostas : 0,
      texto: propostas === 1 ? "proposta para aprovar" : "propostas para aprovar",
      href: "/propostas?status=aguardando_aprovacao",
      rotuloDoLink: "Ver propostas",
    },
  ];

  return (
    <>
      <CabecalhoPagina
        titulo="Hoje"
        subtitulo={dataDeHoje()}
        envio={envio}
        iniciais={iniciais}
        tema={tema}
        acoes={
          permissoes.superAdmin ? <SeletorDoDia visao={visao} /> : null
        }
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      {/* Sem recado vigente a faixa não existe: o próprio componente some. */}
      {recados.situacao === "ok" ? (
        <FaixaDeRecados recados={recados.recados} />
      ) : null}

      {/* A meta do ADM-38 é de cada pessoa: aparece no "Meu dia". */}
      {veTarefas && membro && visao.tipo === "meu" ? (
        <Suspense fallback={<EsqueletoCartao altura={120} />}>
          <CartaoAtraso usuarioId={membro.userId} />
        </Suspense>
      ) : null}

      {veTarefas ? (
        <Suspense key={`tarefas-${visaoTarefas}-${responsavel ?? "time"}`} fallback={<EsqueletoTarefas />}>
          {/*
            No "Meu dia" vale a alternância Minhas | Todas que já existia. Em
            "Time" ou numa pessoa, o recorte é o do seletor, e a alternância
            daria duas respostas para a mesma pergunta.
          */}
          <SecaoTarefas
            visao={visao.tipo === "meu" ? visaoTarefas : "todas"}
            meuId={responsavel}
            responsaveis={opcoes?.responsaveis ?? []}
            feriados={feriados}
          />
        </Suspense>
      ) : null}

      {veNegocios ? (
        <Suspense
          key={`negocios-${responsavel ?? "time"}`}
          fallback={<EsqueletoCartao altura={260} />}
        >
          {/*
            O bloco "Negócios parados" sai junto: é a mesma consulta, e ele
            fica logo abaixo deste, recolhido (ADM-72).
          */}
          <NegociosEmAtencao
            responsavel={responsavel}
            mostraDeQuem={mostraDeQuem(visao)}
            usuarioId={membro?.userId ?? null}
          />
        </Suspense>
      ) : null}

      <Pendencias itens={pendencias} />
    </>
  );
}
