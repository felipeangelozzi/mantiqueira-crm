import Link from "next/link";
import { notFound } from "next/navigation";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { Banner, Button, Card, EmptyState } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { podeAprovarPropostas } from "@/lib/permissoes";
import {
  buscarProposta,
  produtosParaAdicionar,
} from "@/lib/consultas/propostas";
import { EditorProposta } from "./EditorProposta";

export const metadata = { title: "Proposta · CRM Mantiqueira" };

/** A proposta lê e escreve: nunca pré-renderizar. */
export const dynamic = "force-dynamic";

export default async function PaginaDaProposta({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [{ envio, comErro, permissoes }, resultado] = await Promise.all([
    contextoApp(),
    buscarProposta(id),
  ]);

  if (resultado.situacao === "erro") {
    return (
      <>
        <AvisosGlobais envio={envio} comErro />
        <Banner
          tom="erro"
          titulo="Não foi possível carregar a proposta."
          texto="Tente de novo em instantes."
          acao={
            <Button href="/propostas" variante="secundario">
              Ver todas as propostas
            </Button>
          }
        />
      </>
    );
  }

  if (resultado.dados === null) notFound();

  const { proposta, textos, itens, motivos, alertasDaProposta, alertasDoNegocio, politica } =
    resultado.dados;

  // O catálogo só serve ao rascunho, que é quem pode receber produto novo.
  const catalogo =
    proposta.status === "rascunho" ? await produtosParaAdicionar() : [];

  if (!proposta.id) {
    return (
      <Card>
        <EmptyState
          icone="alerta"
          titulo="Proposta não encontrada"
          texto="Ela pode ter sido removida, ou o endereço está errado."
          acao={<Button href="/propostas">Ver todas as propostas</Button>}
        />
      </Card>
    );
  }

  return (
    <>
      <nav aria-label="Caminho" className="pt-4 text-[13px] text-texto-suave md:pt-0">
        <Link
          href="/propostas"
          className="text-texto-suave underline-offset-4 hover:underline"
        >
          Propostas
        </Link>
        <span aria-hidden="true"> / </span>
        <span className="text-texto-2">{proposta.numero_versao}</span>
      </nav>

      <AvisosGlobais envio={envio} comErro={comErro} />

      <EditorProposta
        proposta={proposta}
        textos={textos}
        itens={itens}
        motivos={motivos}
        catalogo={catalogo}
        alertasDaProposta={alertasDaProposta}
        alertasDoNegocio={alertasDoNegocio}
        politica={politica}
        podeAprovar={podeAprovarPropostas(permissoes)}
      />
    </>
  );
}
