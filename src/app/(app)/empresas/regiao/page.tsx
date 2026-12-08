import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { Banner, EmptyState } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { listarPontosDaRegiao, LIMITE_DE_PONTOS } from "@/lib/consultas/regiao";
import { ExploradorDaRegiao } from "./ExploradorDaRegiao";

export const metadata = { title: "Região · CRM Mantiqueira" };

export default async function PaginaRegiao() {
  const [{ envio, iniciais, tema, comErro }, resultado] = await Promise.all([
    contextoApp(),
    listarPontosDaRegiao(),
  ]);

  return (
    <>
      <CabecalhoPagina
        titulo="Região"
        subtitulo="Onde estão as clínicas da base e em que ponto do funil cada uma está"
        envio={envio}
        iniciais={iniciais}
        tema={tema}
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      {resultado.situacao === "erro" ? (
        <Banner tom="erro" titulo="Não deu para carregar o mapa agora." texto="Tente de novo em instantes." />
      ) : resultado.dados.pontos.length === 0 ? (
        <EmptyState
          icone="info"
          titulo="Nenhuma clínica com localização ainda"
          texto="As clínicas entram no mapa quando têm latitude e longitude. A raspagem e a base Datlo já trazem as duas."
        />
      ) : (
        <>
          {resultado.dados.cortado ? (
            <Banner
              tom="atencao"
              titulo={`O mapa mostra as ${LIMITE_DE_PONTOS.toLocaleString("pt-BR")} clínicas de maior score.`}
              texto="O resto fica de fora para o mapa não travar."
            />
          ) : null}
          <ExploradorDaRegiao
            pontos={resultado.dados.pontos}
            semCoordenada={resultado.dados.semCoordenada}
            tema={tema}
          />
        </>
      )}
    </>
  );
}
