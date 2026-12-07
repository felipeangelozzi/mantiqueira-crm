import Link from "next/link";
import { notFound } from "next/navigation";
import { AreaSemAcesso } from "@/components/layout/AreaSemAcesso";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { contextoApp } from "@/lib/contextoApp";
import { buscarPerfil } from "@/lib/consultas/acessos";
import { matrizCheia } from "@/lib/permissoes";
import { EditorPerfil } from "./EditorPerfil";

export const metadata = { title: "Perfil · CRM Mantiqueira" };

/**
 * Editor de perfil (ADM-64). O id `novo` cria.
 *
 * O perfil novo nasce com tudo em Visualiza, não em Sem acesso nem em Edita:
 * sem acesso daria um perfil inútil que a pessoa teria de preencher inteiro,
 * e tudo edita daria acesso total por distração, que é justamente o que esta
 * rodada veio resolver.
 */
export default async function PaginaPerfil({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const novo = id === "novo";

  const { envio, iniciais, tema, permissoes } = await contextoApp();

  const cabecalho = (titulo: string) => (
    <CabecalhoPagina
      titulo={titulo}
      subtitulo={
        <Link
          href="/configuracoes/acessos?aba=perfis"
          className="text-texto-suave no-underline hover:text-texto"
        >
          ← Acessos
        </Link>
      }
      envio={envio}
      iniciais={iniciais}
      tema={tema}
    />
  );

  if (!permissoes.superAdmin) {
    return (
      <>
        {cabecalho("Perfil")}
        <AreaSemAcesso area="Acessos" />
      </>
    );
  }

  if (novo) {
    return (
      <>
        {cabecalho("Novo perfil")}
        <EditorPerfil
          id={null}
          nome=""
          descricao=""
          matriz={matrizCheia("visualiza")}
          aprovarPropostas={false}
          pessoas={0}
        />
      </>
    );
  }

  const perfil = await buscarPerfil(id);
  if (!perfil) notFound();

  return (
    <>
      {cabecalho(perfil.nome)}
      <EditorPerfil
        id={perfil.id}
        nome={perfil.nome}
        descricao={perfil.descricao ?? ""}
        matriz={perfil.matriz}
        aprovarPropostas={perfil.aprovarPropostas}
        pessoas={perfil.pessoas}
      />
    </>
  );
}
