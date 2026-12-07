import { notFound } from "next/navigation";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { Banner, Button } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { podeEditar } from "@/lib/permissoes";
import {
  buscarProdutoDoCatalogo,
  imagensDosProdutos,
} from "@/lib/consultas/negocios";
import { EditorProduto } from "./EditorProduto";

export const metadata = { title: "Produto · CRM Mantiqueira" };

/** A página lê e escreve, inclusive no Storage: nunca pré-renderizar. */
export const dynamic = "force-dynamic";

const VOLTAR = "/configuracoes?aba=funil";

export default async function PaginaDoProduto({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [{ envio, iniciais, tema, comErro, permissoes }, resultado] = await Promise.all([
    contextoApp(),
    buscarProdutoDoCatalogo(id),
  ]);

  if (resultado.situacao === "erro") {
    return (
      <>
        <CabecalhoPagina titulo="Produto" envio={envio} iniciais={iniciais} tema={tema} />
        <AvisosGlobais envio={envio} comErro />
        <Banner
          tom="erro"
          titulo="Não foi possível carregar o produto."
          texto="Tente de novo em instantes."
          acao={
            <Button href={VOLTAR} variante="secundario">
              Voltar para o catálogo
            </Button>
          }
        />
      </>
    );
  }

  if (resultado.dados === null) notFound();

  const { produto, cobrancas, linhas } = resultado.dados;

  // O bucket é privado: a prévia da imagem só abre com URL assinada.
  const imagens = await imagensDosProdutos([produto.imagem_caminho]);

  return (
    <>
      <CabecalhoPagina
        titulo={produto.nome}
        subtitulo="Catálogo de produtos"
        envio={envio}
        iniciais={iniciais}
        tema={tema}
        acoes={
          <Button href={VOLTAR} variante="secundario">
            Voltar para o catálogo
          </Button>
        }
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      <EditorProduto
        produto={produto}
        cobrancas={cobrancas}
        linhas={linhas}
        imagemUrl={
          produto.imagem_caminho ? (imagens[produto.imagem_caminho] ?? null) : null
        }
        podeEditar={podeEditar(permissoes, "configuracoes")}
      />
    </>
  );
}
