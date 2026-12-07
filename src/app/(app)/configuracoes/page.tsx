import { Suspense } from "react";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { Abas, Banner, Button, SeloSomenteLeitura } from "@/components/ui";
import { EsqueletoCartao } from "@/components/layout/EsqueletoPagina";
import { contextoApp } from "@/lib/contextoApp";
import { lerConfiguracao } from "@/lib/consultas/negocios";
import { configuracoesDePropostas } from "@/lib/consultas/propostas";
import { podeEditar, podeVer, somenteLeitura } from "@/lib/permissoes";
import {
  mensagemDeSucessoDoGmail,
  mensagemDoRetornoDoGmail,
} from "@/lib/contasEnvio";
import { EsqueletoMeuGmail, MeuGmail } from "./MeuGmail";
import { EsqueletoGoogleTarefas, GoogleTarefas } from "./GoogleTarefas";
import { mensagemDoRetornoDoTarefas } from "@/lib/googleTarefas";
import { EsqueletoDispositivos, ListaDispositivos } from "./ListaDispositivos";
import { EsqueletoConexoes, ListaConexoes } from "./ListaConexoes";
import { AlterarSenha } from "./AlterarSenha";
import { FunilDeNegocios } from "./FunilDeNegocios";
import { ConfiguracoesPropostas } from "./ConfiguracoesPropostas";
import { TiposDeTarefa } from "./TiposDeTarefa";
import { getTiposTarefa } from "@/lib/consultas/tiposTarefa";

export const metadata = { title: "Configurações · CRM Mantiqueira" };

/**
 * As abas de Configurações, e quem alcança cada uma (ADM-64).
 *
 * Dispositivos e Conexões são DO PRÓPRIO USUÁRIO e aparecem para todo membro,
 * qualquer que seja o perfil: é lá que ficam a senha, os aparelhos aprovados e
 * a revogação do acesso do Claude, e deixar alguém sem isso tiraria dela o
 * controle da própria conta (heurística 3).
 *
 * Funil de negócios e Propostas seguem a área `configuracoes`: somem em
 * `sem_acesso` e abrem em modo de leitura em `visualiza`.
 *
 * Acessos não é aba: é página própria, exclusiva do Super Admin. Ver
 * `acessos/page.tsx` para o porquê.
 */
const ABAS_DE_ADMINISTRACAO = ["funil", "tarefas", "propostas"];

export default async function PaginaConfiguracoes({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const bruto = Array.isArray(params.aba) ? params.aba[0] : params.aba;
  // Filtro do catálogo de produtos por linha de negócio (ADM-39). Fica na
  // URL, para o link ser compartilhável e o Excel sair com o mesmo recorte.
  const linhaBruta = Array.isArray(params.linha) ? params.linha[0] : params.linha;
  const linhaFiltrada = (linhaBruta ?? "").trim();

  /*
    A volta do Google (ADM-44). A Edge Function devolve a pessoa com
    ?gmail=conectado, ?gmail=reconectado ou ?gmail=erro&motivo=..., e é aqui
    que o código vira frase. Mesmo caminho do ?salvo=1 de Acessos.
  */
  const resultadoDoGmail = (Array.isArray(params.gmail) ? params.gmail[0] : params.gmail) ?? "";
  const motivoDoGmail = (Array.isArray(params.motivo) ? params.motivo[0] : params.motivo) ?? "";
  const contaDoGoogle = Array.isArray(params.conta) ? params.conta[0] : params.conta;
  // A mesma volta, quando o pedido incluía o Google Tarefas (ADM-76).
  const resultadoDoTarefas = (Array.isArray(params.tarefas) ? params.tarefas[0] : params.tarefas) ?? "";
  const enviandoTarefas = (Array.isArray(params.enviando) ? params.enviando[0] : params.enviando) ?? "";
  const retornoDoTarefas = mensagemDoRetornoDoTarefas(resultadoDoTarefas, motivoDoGmail, enviandoTarefas);

  const { envio, iniciais, tema, comErro, membro, permissoes } = await contextoApp();

  // Com o Google Tarefas no pedido, a frase do Tarefas basta: o Gmail é o mesmo login.
  const sucessoDoGmail = retornoDoTarefas
    ? null
    : mensagemDeSucessoDoGmail(resultadoDoGmail, contaDoGoogle);
  const erroDoGmail =
    resultadoDoGmail === "erro"
      ? mensagemDoRetornoDoGmail(motivoDoGmail, {
          contaDoGoogle,
          meuEmail: membro?.email,
        })
      : null;

  const veConfiguracao = podeVer(permissoes, "configuracoes");
  const veSequencias = podeVer(permissoes, "sequencias");
  const veTarefas = podeVer(permissoes, "tarefas");
  const editaConfiguracao = podeEditar(permissoes, "configuracoes");
  const soLeitura = somenteLeitura(permissoes, "configuracoes");

  const abas = [
    { valor: "dispositivos", rotulo: "Dispositivos" },
    // Conexões vem logo depois de Dispositivos: as duas primeiras abas são do
    // próprio usuário (ADM-52).
    { valor: "conexoes", rotulo: "Conexões" },
    ...(veConfiguracao
      ? [
          { valor: "funil", rotulo: "Funil de negócios" },
          { valor: "tarefas", rotulo: "Tipos de tarefa" },
          { valor: "propostas", rotulo: "Propostas" },
        ]
      : []),
  ];

  // Endereço antigo (?aba=membros) ou aba que o perfil não alcança caem na
  // primeira, em vez de mostrar tela vazia.
  const pedida = abas.some((a) => a.valor === bruto) ? (bruto as string) : "dispositivos";
  const aba =
    ABAS_DE_ADMINISTRACAO.includes(pedida) && !veConfiguracao ? "dispositivos" : pedida;

  return (
    <>
      <CabecalhoPagina
        titulo="Configurações"
        envio={envio}
        iniciais={iniciais}
        tema={tema}
        acoes={
          permissoes.superAdmin ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button href="/configuracoes/contas-envio">Contas de envio</Button>
              <Button href="/configuracoes/recados">Recados</Button>
              <Button href="/configuracoes/acessos" icone="mais">
                Acessos
              </Button>
            </div>
          ) : null
        }
      />
      <AvisosGlobais envio={envio} comErro={comErro} dentroDeConfiguracoes />

      {retornoDoTarefas && !erroDoGmail ? (
        <Banner tom={retornoDoTarefas.tom} titulo={retornoDoTarefas.texto} />
      ) : null}

      {sucessoDoGmail ? (
        <Banner tom="acento" titulo={sucessoDoGmail} />
      ) : erroDoGmail ? (
        <Banner
          tom="erro"
          titulo="Não foi possível conectar o Gmail."
          texto={erroDoGmail}
          acao={
            motivoDoGmail === "recusado" ? undefined : (
              <Button href="/configuracoes">Tentar de novo</Button>
            )
          }
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Abas
          rotulo="Seções das configurações"
          atual={aba}
          abas={abas.map((a) => ({
            valor: a.valor,
            rotulo: a.rotulo,
            href:
              a.valor === "dispositivos"
                ? "/configuracoes"
                : `/configuracoes?aba=${a.valor}`,
          }))}
        />
        {soLeitura && ABAS_DE_ADMINISTRACAO.includes(aba) ? (
          <SeloSomenteLeitura />
        ) : null}
      </div>

      {aba === "dispositivos" ? (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="t-rotulo text-texto-suave">Dispositivos</h2>
            <p className="max-w-[560px] text-[13px] text-texto-suave">
              O CRM Mantiqueira só abre em aparelhos aprovados. Para liberar um aparelho
              novo, confira o código que aparece nele e aprove aqui.
            </p>
            {membro ? (
              <Suspense fallback={<EsqueletoDispositivos />}>
                <ListaDispositivos meuUserId={membro.userId} />
              </Suspense>
            ) : null}
          </section>

          {/* Senha fica na primeira aba junto de Dispositivos: as duas são do
              próprio usuário, e é aqui que ele vem cuidar do acesso dele. */}
          <section className="flex flex-col gap-3">
            <h2 className="t-rotulo text-texto-suave">Senha</h2>
            <AlterarSenha />
          </section>

          {/*
            Meu Gmail de envio (ADM-44). Aparece para quem alcança Sequências
            em qualquer nível: conectar o próprio Gmail não é editar
            sequência, é cuidar da própria conta, como a senha. Quem tem a
            área em `sem_acesso` não vê a seção.
          */}
          {veSequencias && membro ? (
            <section className="flex flex-col gap-3">
              <h2 className="t-rotulo text-texto-suave">Meu Gmail de envio</h2>
              <p className="max-w-[560px] text-[13px] text-texto-suave">
                Suas sequências enviam pela sua própria caixa. Conecte a conta
                do Google com o mesmo e-mail do seu login no CRM Mantiqueira.
              </p>
              <Suspense fallback={<EsqueletoMeuGmail />}>
                <MeuGmail meuUserId={membro.userId} voltarPara="/configuracoes" />
              </Suspense>
            </section>
          ) : null}

          {/*
            Google Tarefas (ADM-76). É da própria pessoa, como o Gmail e a
            senha, e aparece para quem alcança Tarefas.
          */}
          {veTarefas && membro ? (
            <section className="flex flex-col gap-3">
              <h2 className="t-rotulo text-texto-suave">Google Tarefas</h2>
              <Suspense fallback={<EsqueletoGoogleTarefas />}>
                <GoogleTarefas voltarPara="/configuracoes" />
              </Suspense>
            </section>
          ) : null}
        </>
      ) : aba === "conexoes" ? (
        <section className="flex flex-col gap-3">
          <h2 className="t-rotulo text-texto-suave">Conexões</h2>
          <p className="max-w-[560px] text-[13px] text-texto-suave">
            Aplicativos que você autorizou a consultar o CRM Mantiqueira em seu
            nome. Eles enxergam só o que você enxerga. Revogue o acesso quando
            não precisar mais.
          </p>
          {membro ? (
            <Suspense fallback={<EsqueletoConexoes />}>
              <ListaConexoes meuUserId={membro.userId} />
            </Suspense>
          ) : null}
        </section>
      ) : aba === "tarefas" ? (
        <Suspense fallback={<EsqueletoCartao altura={320} />}>
          <AbaDeTiposDeTarefa podeEditar={editaConfiguracao} />
        </Suspense>
      ) : aba === "propostas" ? (
        <Suspense fallback={<EsqueletoCartao altura={320} />}>
          <AbaDePropostas podeEditar={editaConfiguracao} />
        </Suspense>
      ) : (
        <Suspense fallback={<EsqueletoCartao altura={320} />}>
          <AbaDoFunil
            podeEditar={editaConfiguracao}
            linhaFiltrada={linhaFiltrada}
            superAdmin={permissoes.superAdmin}
          />
        </Suspense>
      )}
    </>
  );
}

async function AbaDoFunil({
  podeEditar: pode,
  linhaFiltrada,
  superAdmin,
}: {
  podeEditar: boolean;
  linhaFiltrada: string;
  superAdmin: boolean;
}) {
  const resultado = await lerConfiguracao();

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar a configuração do funil."
        texto="Tente de novo em instantes. Se continuar assim, avise quem administra o sistema."
      />
    );
  }

  return (
    <FunilDeNegocios
      dados={resultado.dados}
      podeEditar={pode}
      linhaFiltrada={linhaFiltrada}
      superAdmin={superAdmin}
    />
  );
}

async function AbaDeTiposDeTarefa({ podeEditar: pode }: { podeEditar: boolean }) {
  const tipos = await getTiposTarefa();
  return <TiposDeTarefa tipos={tipos} podeEditar={pode} />;
}

async function AbaDePropostas({ podeEditar: pode }: { podeEditar: boolean }) {
  const [configuracoes, funil] = await Promise.all([
    configuracoesDePropostas(),
    lerConfiguracao(),
  ]);

  if (funil.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar as linhas de negócio."
        texto="Tente de novo em instantes. Se continuar assim, avise quem administra o sistema."
      />
    );
  }

  return (
    <ConfiguracoesPropostas
      configuracoes={configuracoes}
      linhas={funil.dados.linhas}
      podeEditar={pode}
    />
  );
}
