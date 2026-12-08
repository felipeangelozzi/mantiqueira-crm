import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { Button, SeloSomenteLeitura } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { podeEditar, somenteLeitura } from "@/lib/permissoes";
import { cadastrosMidia } from "@/lib/consultas/midias";
import { Canais, Pilares } from "./Configurar";

export const metadata = { title: "Configurar mídias · CRM Mantiqueira" };

/**
 * Canais, pilares e ritmo do calendário. Ficam dentro da área Mídias (quem
 * edita Mídias configura), por decisão de 08/12/2026. Nada se exclui: canal e
 * pilar se inativam, e as pautas antigas guardam o nome.
 */
export default async function ConfigurarMidias() {
  const [{ envio, iniciais, tema, comErro, permissoes }, cadastros] = await Promise.all([
    contextoApp(),
    cadastrosMidia(),
  ]);
  const edita = podeEditar(permissoes, "midias");
  return (
    <>
      <CabecalhoPagina
        titulo="Configurar mídias"
        subtitulo="Canais, pilares de conteúdo e ritmo de publicação"
        selo={somenteLeitura(permissoes, "midias") ? <SeloSomenteLeitura /> : null}
        acoes={<Button href="/midias" variante="fantasma">Voltar ao calendário</Button>}
        envio={envio}
        iniciais={iniciais}
        tema={tema}
      />
      <AvisosGlobais envio={envio} comErro={comErro} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Canais canais={cadastros.canais} pilares={cadastros.pilares} metas={cadastros.metas} podeEditar={edita} />
        <Pilares pilares={cadastros.pilares} podeEditar={edita} />
      </div>
    </>
  );
}
