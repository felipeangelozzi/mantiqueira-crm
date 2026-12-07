import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { Card } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { lotesDisponiveis } from "@/lib/consultas/listas";
import { EditorLista } from "../EditorLista";

export const metadata = { title: "Nova lista · CRM Mantiqueira" };

export default async function PaginaNovaLista() {
  const [{ envio, iniciais, tema, comErro }, lotes] = await Promise.all([
    contextoApp(),
    lotesDisponiveis(),
  ]);

  return (
    <>
      <CabecalhoPagina
        titulo="Nova lista"
        subtitulo="Listas"
        envio={envio}
        iniciais={iniciais}
        tema={tema}
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <EditorLista
          id={null}
          inicial={{
            nome: "",
            teste: false,
            segmentos: [],
            lotes: [],
            qualidades: [],
            scoreMinimo: null,
          }}
          manuais={[]}
          usos={[]}
          lotes={lotes}
        />

        <Card>
          <p className="text-[13px] text-texto-2">
            Dê um nome e escolha ao menos um critério. A lista é criada quando você
            clicar em <strong className="font-semibold text-texto">Criar lista</strong>,
            e a prévia com os contatos aparece logo depois.
          </p>
          <p className="mt-2 text-[12.5px] text-texto-suave">
            Para uma lista só com contatos escolhidos a dedo, crie com um critério e
            depois troque pelos contatos à mão — ou peça ao Claude, que cria as duas
            coisas de uma vez.
          </p>
        </Card>
      </div>
    </>
  );
}
