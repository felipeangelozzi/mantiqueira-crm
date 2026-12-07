import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { Button } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { listasParaSeletor } from "@/lib/consultas/listas";
import { contatosParaPrevia } from "@/lib/consultas/sequencias";
import { contasParaSeletor } from "@/lib/consultas/contasEnvio";
import { contaConectada, opcoesDeConta } from "@/lib/contasEnvio";
import { EditorSequencia } from "../[id]/editar/EditorSequencia";

export const metadata = { title: "Nova sequência · CRM Mantiqueira" };

export default async function PaginaNovaSequencia() {
  const [{ envio, iniciais, tema, comErro, membro, permissoes }, listas, contas, contatos] =
    await Promise.all([
      contextoApp(),
      listasParaSeletor(),
      contasParaSeletor(),
      contatosParaPrevia(null),
    ]);

  const meuUserId = membro?.userId ?? null;

  /*
    A sequência nova já nasce apontando para a MINHA conta (ADM-44). Antes era
    "a primeira conta conectada", o que com um Gmail por comercial colocaria o
    João para enviar pela caixa do Felipe sem ele notar. Quem ainda não
    conectou nasce sem conta, e o aviso do seletor explica o que falta.
  */
  const minha =
    contas.find((l) => l.conta.user_id === meuUserId && contaConectada(l.conta)) ??
    null;

  return (
    <>
      <CabecalhoPagina
        titulo="Nova sequência"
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
        id={null}
        nome=""
        status="rascunho"
        listaId={null}
        contaEnvioId={minha?.conta.id ?? null}
        etapasIniciais={[
          {
            ordem: 1,
            espera_dias: 0,
            assunto: "",
            corpo: "",
            tipo_envio: "novo",
          },
        ]}
        passosComEnvio={[]}
        listas={listas}
        contas={opcoesDeConta(
          contas.map((l) => l.conta),
          {
            permissoes,
            meuUserId,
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
        jaConectouOMeuGmail={contas.some((l) => l.conta.user_id === meuUserId)}
        contatos={contatos.map((c) => ({
          id: c.id,
          nome: c.nome,
          sobrenome: c.sobrenome,
          empresa: c.empresa,
          cargo: c.cargo,
          email: c.email,
        }))}
        janela="8h30 a 17h30"
        abreNoEditor
      />
    </>
  );
}
