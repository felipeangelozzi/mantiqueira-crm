import { notFound } from "next/navigation";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { Banner, Button } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { listasParaSeletor } from "@/lib/consultas/listas";
import { buscarSequencia, contatosParaPrevia } from "@/lib/consultas/sequencias";
import { contasParaSeletor } from "@/lib/consultas/contasEnvio";
import { opcoesDeConta } from "@/lib/contasEnvio";
import { EditorSequencia } from "./EditorSequencia";

import { abreNoEditor } from "@/lib/sequencia";

export const metadata = { title: "Editar sequência · CRM Mantiqueira" };

/** "8h30 a 17h30", a partir das colunas time da sequência. */
function faixaDaJanela(inicio: string, fim: string) {
  const formatar = (hora: string) => {
    const [h, m] = hora.split(":");
    return `${Number(h)}h${m === "00" ? "" : m}`;
  };
  return `${formatar(inicio)} a ${formatar(fim)}`;
}

export default async function PaginaDaSequencia({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [{ envio, iniciais, tema, comErro, membro, permissoes }, resultado, contas] =
    await Promise.all([contextoApp(), buscarSequencia(id), contasParaSeletor()]);

  // A lista já escolhida entra no seletor mesmo inativa: editar a sequência
  // não pode apagar a lista dela sem ninguém pedir.
  const listas = await listasParaSeletor(
    resultado.situacao === "ok" ? (resultado.dados?.sequencia.lista_id ?? null) : null,
  );

  if (resultado.situacao === "erro") {
    return (
      <>
        <CabecalhoPagina titulo="Sequência" envio={envio} iniciais={iniciais} tema={tema} />
        <AvisosGlobais envio={envio} comErro />
        <Banner
          tom="erro"
          titulo="Não foi possível carregar a sequência."
          texto="Tente de novo em instantes."
          acao={
            <Button href="/sequencias" variante="secundario">
              Voltar para sequências
            </Button>
          }
        />
      </>
    );
  }

  if (resultado.dados === null) notFound();

  const { sequencia, passos, passosComEnvio, inscritos } = resultado.dados;
  const contatos = await contatosParaPrevia(sequencia.lista_id);

  return (
    <>
      <CabecalhoPagina
        titulo={sequencia.nome}
        subtitulo="Sequências"
        envio={envio}
        iniciais={iniciais}
        tema={tema}
        acoes={
          <Button href="/sequencias" variante="secundario">
            Voltar para sequências
          </Button>
        }
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      <EditorSequencia
        id={sequencia.id}
        nome={sequencia.nome}
        status={sequencia.status}
        listaId={sequencia.lista_id}
        contaEnvioId={sequencia.conta_envio_id}
        etapasIniciais={passos.map((p) => ({
          id: p.id,
          ordem: p.ordem,
          espera_dias: p.espera_dias,
          assunto: p.assunto,
          corpo: p.corpo,
          tipo_envio: p.tipo_envio,
        }))}
        passosComEnvio={passosComEnvio}
        listas={listas}
        contas={opcoesDeConta(
          contas.map((l) => l.conta),
          {
            permissoes,
            meuUserId: membro?.userId ?? null,
            contaAtualId: sequencia.conta_envio_id,
            nomeDoDono: Object.fromEntries(
              contas
                .filter((l) => l.conta.user_id && l.donoNome)
                .map((l) => [l.conta.user_id as string, l.donoNome as string]),
            ),
          },
        )}
        remetenteDaConta={Object.fromEntries(
          contas.map((l) => [
            l.conta.id,
            {
              nome: l.conta.nome_remetente,
              email: l.conta.email,
              assinatura: l.conta.assinatura ?? null,
            },
          ]),
        )}
        jaConectouOMeuGmail={contas.some(
          (l) => l.conta.user_id === membro?.userId,
        )}
        contatos={contatos.map((c) => ({
          id: c.id,
          nome: c.nome,
          sobrenome: c.sobrenome,
          empresa: c.empresa,
          cargo: c.cargo,
          email: c.email,
        }))}
        janela={faixaDaJanela(sequencia.janela_inicio, sequencia.janela_fim)}
        abreNoEditor={abreNoEditor(sequencia.status, inscritos)}
      />
    </>
  );
}
