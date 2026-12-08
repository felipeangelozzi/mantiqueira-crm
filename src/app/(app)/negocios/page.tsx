import { Suspense } from "react";
import { cookies } from "next/headers";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { EsqueletoDeLista } from "@/components/listas/Paginacao";
import { BotaoExportar } from "@/components/listas/Ordem";
import { Banner, Card, EmptyState } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import {
  funilSomenteLeitura,
  podeEditar,
  podeEditarFunil,
  somenteLeitura,
} from "@/lib/permissoes";
import { SeloSomenteLeitura } from "@/components/ui";
import { logosDasEmpresas } from "@/lib/consultas/empresas";
import {
  cidadesDosNegocios,
  kanbanDoFunil,
  motivosAtivos,
  opcoesDeNegocios,
} from "@/lib/consultas/negocios";
import {
  contarFiltrosNegocios,
  lerFiltrosNegocios,
  queryDeNegocios,
} from "@/lib/filtros";
import { camposDoFunil, negociosComValor } from "@/lib/consultas/campos";
import { getTiposTarefa } from "@/lib/consultas/tiposTarefa";
import { ehFiltravel } from "@/lib/campos";
import { COOKIE_VISAO, ehVisaoNegocios } from "@/lib/visaoNegocios";
import { FiltrosNegocios } from "./FiltrosNegocios";
import { FormularioNegocio } from "./FormularioNegocio";
import { Kanban } from "./Kanban";
import { TabelaNegocios } from "./TabelaNegocios";
import { Visoes } from "./Visoes";

export const metadata = { title: "Negócios · CRM Mantiqueira" };

export default async function PaginaNegocios({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filtros = lerFiltrosNegocios(params);

  const [
    { envio, iniciais, tema, comErro, membro, permissoes },
    opcoes,
    motivos,
    armazem,
  ] =
    await Promise.all([
      contextoApp(),
      opcoesDeNegocios(),
      motivosAtivos(),
      cookies(),
    ]);

  const meuId = membro?.userId ?? null;
  const cookieVisao = armazem.get(COOKIE_VISAO)?.value;
  const visao = ehVisaoNegocios(cookieVisao) ? cookieVisao : null;

  // Sem funil no endereço, vale o primeiro da ordem.
  const funilAtual = filtros.funil || opcoes.funis[0]?.id || "";
  const comFunil = { ...filtros, funil: funilAtual };
  const etapasDoFunil = opcoes.etapas.filter((e) => e.funil_id === funilAtual);
  const hrefDaLista = `/negocios${queryDeNegocios(comFunil)}`;

  // Só lista e sim/não viram filtro: os dois têm valores fechados.
  const [campos, cidades] = await Promise.all([camposDoFunil(funilAtual), cidadesDosNegocios(funilAtual)]);
  const camposFiltraveis = campos.filter((c) => ehFiltravel(c.tipo));

  const acoes = (
    <div className="flex flex-wrap items-center gap-2">
      <BotaoExportar href={`/negocios/exportar${queryDeNegocios(comFunil)}`} />
      {podeEditar(permissoes, "negocios") && podeEditarFunil(permissoes, funilAtual) ? (
        <FormularioNegocio
          funis={opcoes.funis}
          etapas={opcoes.etapas}
          produtos={opcoes.produtos}
          produtosSemCobranca={opcoes.produtosSemCobranca}
          motivos={motivos}
          responsaveis={opcoes.responsaveis}
          meuId={meuId}
          iniciais={{ funilId: funilAtual }}
        />
      ) : null}
    </div>
  );

  if (!opcoes.funis.length) {
    return (
      <>
        <CabecalhoPagina
          titulo="Negócios"
          envio={envio}
          iniciais={iniciais}
          tema={tema}
        />
        <AvisosGlobais envio={envio} comErro={comErro} />
        <Card>
          <EmptyState
            icone="alerta"
            titulo="Nenhum funil cadastrado"
            texto="O admin cria o primeiro funil em Configurações, na aba Funil de negócios."
          />
        </Card>
      </>
    );
  }

  const comFiltro = contarFiltrosNegocios(filtros) > 0;

  // Arrastar é mover de etapa, que é escrita: precisa de edição na área E
  // neste funil. Ver KanbanProps.podeMover.
  const podeMover =
    podeEditar(permissoes, "negocios") && podeEditarFunil(permissoes, funilAtual);

  return (
    <>
      <CabecalhoPagina
        titulo="Negócios"
        subtitulo={comFiltro ? "Resultado dos filtros atuais" : undefined}
        /*
          O selo aparece pelos dois motivos: a área `negocios` em visualiza,
          ou este funil em visualiza (ADM-65). Para quem está na tela dá no
          mesmo, e o texto é o mesmo.
        */
        selo={
          somenteLeitura(permissoes, "negocios") ||
          funilSomenteLeitura(permissoes, funilAtual) ? (
            <SeloSomenteLeitura />
          ) : null
        }
        acoes={acoes}
        envio={envio}
        iniciais={iniciais}
        tema={tema}
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      <Visoes
        funis={opcoes.funis}
        funilAtual={funilAtual}
        filtros={comFiltro ? filtros : comFunil}
        visao={visao}
        superAdmin={permissoes.superAdmin}
      />

      <FiltrosNegocios
        filtros={comFunil}
        etapas={etapasDoFunil}
        produtos={opcoes.produtos}
        responsaveis={opcoes.responsaveis}
        meuId={meuId}
        camposFiltraveis={camposFiltraveis}
        cidades={cidades}
      />

      {/* A chave refaz o Suspense a cada mudança de filtro, para o esqueleto
          aparecer em vez da lista anterior congelada. */}
      <Suspense
        key={JSON.stringify(comFiltro ? filtros : comFunil)}
        fallback={<EsqueletoDeLista linhas={8} colunas={5} />}
      >
        {visao === "kanban" ? (
          <VisaoKanban
            funilId={funilAtual}
            filtros={comFunil}
            meuId={meuId}
            hrefDaLista={hrefDaLista}
            podeMover={podeMover}
          />
        ) : visao === "lista" ? (
          <TabelaNegocios filtros={comFunil} meuId={meuId} />
        ) : (
          // Sem cookie ainda: kanban no computador, lista no celular.
          <>
            <div className="hidden md:block">
              <VisaoKanban
                funilId={funilAtual}
                filtros={comFunil}
                meuId={meuId}
                hrefDaLista={hrefDaLista}
                podeMover={podeMover}
              />
            </div>
            <div className="md:hidden">
              <TabelaNegocios filtros={comFunil} meuId={meuId} />
            </div>
          </>
        )}
      </Suspense>
    </>
  );
}

async function VisaoKanban({
  funilId,
  filtros,
  meuId,
  hrefDaLista,
  podeMover,
}: {
  funilId: string;
  filtros: ReturnType<typeof lerFiltrosNegocios>;
  meuId: string | null;
  hrefDaLista: string;
  podeMover: boolean;
}) {
  // O filtro por campo de etapa vale no kanban igual à lista.
  const idsDoCampo =
    filtros.campo && filtros.campoValor
      ? await negociosComValor(
          filtros.campo,
          filtros.campoValor === "sim" || filtros.campoValor === "nao"
            ? "sim_nao"
            : "lista",
          filtros.campoValor,
        )
      : null;

  const [resultado, motivos, tiposDeTarefa] = await Promise.all([
    kanbanDoFunil(funilId, filtros, meuId, idsDoCampo),
    motivosAtivos(),
    getTiposTarefa(),
  ]);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar o funil. Tente de novo em instantes."
        texto="Se continuar assim, avise quem administra o sistema."
      />
    );
  }

  // O logo vem à parte: `vw_negocios_lista` não traz `logo_path`, e são
  // poucas empresas por funil.
  const logos = await logosDasEmpresas(
    resultado.dados.colunas.flatMap((c) => c.cartoes.map((n) => n.empresa_id)),
  );

  return (
    <Kanban
      colunas={resultado.dados.colunas}
      motivos={motivos}
      tipos={tiposDeTarefa}
      hrefDaLista={hrefDaLista}
      logos={logos}
      podeMover={podeMover}
    />
  );
}
