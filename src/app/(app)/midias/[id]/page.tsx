import { notFound } from "next/navigation";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { SeloSomenteLeitura } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { podeEditar, somenteLeitura } from "@/lib/permissoes";
import { opcoesDeNegocios } from "@/lib/consultas/negocios";
import { buscarPauta, cadastrosMidia } from "@/lib/consultas/midias";
import { digitadoDaPauta } from "@/lib/midias";
import { FormularioPauta } from "../FormularioPauta";

export const metadata = { title: "Pauta · CRM Mantiqueira" };

export default async function PaginaPauta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ envio, iniciais, tema, comErro, permissoes }, pauta, cadastros, opcoes] = await Promise.all([
    contextoApp(),
    buscarPauta(id),
    cadastrosMidia(),
    opcoesDeNegocios(),
  ]);
  if (!pauta) notFound();

  return (
    <>
      <CabecalhoPagina
        titulo={pauta.titulo}
        subtitulo={`${pauta.canalNome} · Calendário de mídias`}
        selo={somenteLeitura(permissoes, "midias") ? <SeloSomenteLeitura /> : null}
        envio={envio}
        iniciais={iniciais}
        tema={tema}
      />
      <AvisosGlobais envio={envio} comErro={comErro} />
      <FormularioPauta
        key={pauta.id}
        pauta={pauta}
        inicial={digitadoDaPauta(pauta)}
        canais={cadastros.canais}
        pilares={cadastros.pilares}
        metas={cadastros.metas}
        responsaveis={opcoes.responsaveis}
        pilarSugerido={null}
        podeEditar={podeEditar(permissoes, "midias")}
      />
    </>
  );
}
