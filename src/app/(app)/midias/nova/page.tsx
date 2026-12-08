import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { Banner } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { podeEditar } from "@/lib/permissoes";
import { opcoesDeNegocios } from "@/lib/consultas/negocios";
import { cadastrosMidia, proximoPilar } from "@/lib/consultas/midias";
import { dataHoraLocalParaIso } from "@/lib/datas";
import { ehDia, trocarDia, type PautaDigitada } from "@/lib/midias";
import { FormularioPauta } from "../FormularioPauta";

export const metadata = { title: "Nova pauta · CRM Mantiqueira" };

/** Pauta nova. Vinda do + de um dia do calendário, já chega com a data. */
export default async function NovaPauta({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const diaBruto = Array.isArray(params.dia) ? params.dia[0] : params.dia;
  const dia = ehDia(diaBruto) ? diaBruto : "";

  const [{ envio, iniciais, tema, comErro, membro, permissoes }, cadastros, opcoes] = await Promise.all([
    contextoApp(),
    cadastrosMidia(),
    opcoesDeNegocios(),
  ]);
  const canal = cadastros.canais.find((c) => c.ativo);
  const publicarEm = dia ? trocarDia(null, dia) : "";
  const sugerido = canal ? await proximoPilar(canal.id, publicarEm ? dataHoraLocalParaIso(publicarEm) : null) : null;

  const inicial: PautaDigitada = {
    titulo: "",
    canalId: canal?.id ?? "",
    pilarId: sugerido ?? "",
    formato: "carrossel",
    etapa: "ideia",
    publicarEm,
    responsavelId: membro?.userId ?? "",
    roteiro: "",
    legenda: "",
    linkArquivos: "",
    linkPublicado: "",
    checklistFeito: [],
    metricas: {},
  };

  return (
    <>
      <CabecalhoPagina titulo="Nova pauta" subtitulo="Calendário de mídias" envio={envio} iniciais={iniciais} tema={tema} />
      <AvisosGlobais envio={envio} comErro={comErro} />
      {!canal ? (
        <Banner tom="atencao" titulo="Nenhum canal ativo" texto="Cadastre um canal em Mídias > Configurar antes de criar pautas." />
      ) : (
        <FormularioPauta
          pauta={null}
          inicial={inicial}
          canais={cadastros.canais}
          pilares={cadastros.pilares}
          metas={cadastros.metas}
          responsaveis={opcoes.responsaveis}
          pilarSugerido={sugerido}
          podeEditar={podeEditar(permissoes, "midias")}
        />
      )}
    </>
  );
}
