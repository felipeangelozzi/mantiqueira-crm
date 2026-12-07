import { Banner, Button, KpiCard } from "@/components/ui";
import { dadosDeHoje, resumirFila } from "@/lib/consultas/hoje";
import {
  JANELA_TEXTO,
  dentroDaJanela,
  haQuantoTempo,
  proximaExecucao,
} from "@/lib/motor";
import { empresaDosContatos, opcoesDeNegocios, motivosAtivos } from "@/lib/consultas/negocios";
import type { EstadoEnvio } from "@/lib/envio";
import { sequenciasComConta } from "@/lib/consultas/hoje";
import { FilaDoDia, type RemetenteDaSequencia } from "./FilaDoDia";
import { ResumoDoDia } from "./ResumoDoDia";
import { PrecisaAcao } from "./PrecisaAcao";

/**
 * O painel de envios, no topo de Sequências (ADM-66).
 *
 * Isto morava na tela Hoje, e era ela inteira: resumo do dia, motor, os
 * quatro indicadores, as respostas que precisam de ação e a fila. Com os
 * perfis da ADM-64, quem não alcança a área `sequencias` abria uma Hoje
 * quase vazia, e quem alcança via a função dele espalhada entre duas telas.
 *
 * O comportamento é o mesmo; o que mudou foi o lugar. Aqui ele é o
 * dashboard da função, e segue a área `sequencias` como o resto da página.
 */
export async function PainelDeEnvios({
  meuId,
  envio,
  superAdmin,
}: {
  meuId: string | null;
  /** O estado da conta de quem está olhando (ADM-44). */
  envio: EstadoEnvio;
  superAdmin: boolean;
}) {
  const [resultado, opcoes, motivos, sequencias] = await Promise.all([
    dadosDeHoje(),
    opcoesDeNegocios(),
    motivosAtivos(),
    sequenciasComConta(),
  ]);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar a fila de hoje."
        texto="Tente de novo em instantes. Nenhum envio sai enquanto isso."
      />
    );
  }

  const {
    fila,
    precisaAcao,
    execucao,
    contas,
    enviadosPorConta,
    feriado,
    feriados,
    enviadosHoje,
  } = resultado.dados;

  // A minha conta é a que manda no painel. O Super Admin vê, além dela, o
  // resumo de todas, que é o que ele precisa para cuidar do time.
  const minhaConta = contas.find((c) => c.user_id === meuId) ?? null;

  const resumo = resumirFila(fila);
  const agora = new Date();
  const feriadosSet = new Set(feriados);
  const naJanela = dentroDaJanela(agora, feriadosSet);
  const proxima = proximaExecucao(agora, feriadosSet);

  /*
    A observação da execução virou um resumo por conta (ADM-44): em vez de
    "gmail_desconectado" seco, ela traz "fulano@…: gmail_desconectado · …".
    Por isso a conferência é por conteúdo, e não por igualdade.
  */
  const gmailComErro =
    envio.situacao === "desconectado" ||
    (execucao?.observacao ?? "").includes("gmail_desconectado");
  const enviosPausados = !!minhaConta?.envios_pausados_em;

  // Um motivo por vez, na ordem em que o Felipe precisa resolver.
  const impedimento = feriado
    ? "Hoje é feriado: nada sai. A fila volta no próximo dia útil."
    : gmailComErro
      ? "Reconecte o Gmail: nada sai até lá."
      : enviosPausados
        ? "Envios pausados: nada sai até você retomar."
        : null;

  /*
    Quem assina cada e-mail da fila, sequência por sequência. A fila mistura
    sequências de contas diferentes, e a prévia precisa mostrar o remetente
    que vai sair de verdade.
  */
  const porConta = new Map(contas.map((c) => [c.id, c]));
  const remetentePorSequencia: Record<string, RemetenteDaSequencia> = {};
  for (const s of sequencias) {
    const c = s.conta_envio_id ? porConta.get(s.conta_envio_id) : null;
    if (!c) continue;
    remetentePorSequencia[s.id] = {
      remetente: `${c.nome_remetente} <${c.email}>`,
      assinatura:
        c.assinatura?.trim() || `${c.nome_remetente} · Mantiqueira Estética Tech`,
    };
  }

  const meusEnviosHoje = minhaConta ? (enviadosPorConta[minhaConta.id] ?? 0) : 0;
  const meuLimite = minhaConta?.limite_diario ?? 0;

  // O resumo do time: a soma das contas que realmente enviam hoje.
  const limiteDoTime = contas
    .filter((c) => c.ativa && c.vault_secret_id && !c.envios_pausados_em)
    .reduce((soma, c) => soma + (c.limite_diario ?? 0), 0);

  return (
    <>
      {feriado ? (
        <Banner
          tom="atencao"
          titulo={`Hoje é feriado (${feriado.nome}). Nenhum envio sai.`}
          texto="A fila do próximo dia útil aparece às 8h. Nada do que estava previsto se perde."
        />
      ) : null}

      {gmailComErro ? (
        <Banner
          tom="erro"
          titulo="Não conseguimos acessar o Gmail."
          texto="Reconecte a conta em Configurações. Até lá nenhum envio sai e a fila fica guardada."
          acao={
            <Button href="/configuracoes" variante="secundario">
              Reconectar Gmail
            </Button>
          }
        />
      ) : null}

      {enviosPausados ? (
        <Banner
          tom="atencao"
          titulo="Envios pausados."
          texto="Nenhum e-mail sai até você retomar, mesmo com a fila liberada."
        />
      ) : null}

      {!feriado && !naJanela && !gmailComErro ? (
        <Banner
          tom="acento"
          titulo={`Fora da janela de envio (${JANELA_TEXTO}).`}
          texto={`A fila sai ${proxima.outroDia ? "no próximo dia útil" : "hoje"} a partir das ${proxima.hora}.`}
        />
      ) : null}

      <ResumoDoDia
        paraEnviar={resumo.paraEnviar}
        enviados={resumo.enviados}
        aguardandoConfirmacao={resumo.aguardandoConfirmacao}
        impedimento={impedimento}
        enviosPausados={enviosPausados}
        minhaContaId={minhaConta?.id ?? null}
      />

      <section
        aria-label="Motor de envios"
        className="flex flex-wrap items-baseline justify-between gap-2 rounded-card border border-linha bg-superficie px-4 py-3"
      >
        <span className="text-[13px] font-semibold">Motor de envios</span>
        <span className="text-[12.5px] text-texto-2">
          {feriado
            ? "Parado hoje por feriado"
            : `Última execução ${haQuantoTempo(execucao?.iniciada_em, agora)}`}
          {" · "}
          {proxima.outroDia
            ? `próxima no próximo dia útil às ${proxima.hora}`
            : `próxima às ${proxima.hora}`}
        </span>
        <span className="text-[12px] text-texto-suave">
          Janela {JANELA_TEXTO} · dias úteis sem feriados
        </span>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          rotulo="Na fila hoje"
          valor={resumo.total}
          detalhe={`${resumo.aguardandoConfirmacao} aguardando sua confirmação`}
        />
        <KpiCard
          rotulo="Responderam"
          valor={precisaAcao.length}
          detalhe="Aguardando você"
          tom={precisaAcao.length ? "acento" : undefined}
        />
        <KpiCard
          rotulo="Erros"
          valor={resumo.comErro}
          detalhe={resumo.comErro ? "E-mail voltou" : "Nenhum erro"}
          tom={resumo.comErro ? "atencao" : undefined}
        />
        {/*
          O contador é o SEU (ADM-44). Antes era o do sistema, e com um Gmail
          por comercial mostraria a conta de outra pessoa. O Super Admin vê os
          dele e o total do time logo abaixo, na mesma caixa, sem precisar de
          um seletor para uma informação que cabe numa linha.
        */}
        <KpiCard
          rotulo="Seus envios de hoje"
          valor={minhaConta ? meusEnviosHoje : 0}
          sufixo={meuLimite ? `/ ${meuLimite}` : undefined}
          detalhe={
            minhaConta
              ? superAdmin
                ? `Seu limite diário · time: ${enviadosHoje} de ${limiteDoTime}`
                : "Seu limite diário"
              : "Conecte seu Gmail para enviar."
          }
          progresso={meuLimite ? meusEnviosHoje / meuLimite : undefined}
          tom={minhaConta ? undefined : "atencao"}
        />
      </div>

      <PrecisaAcao
        respostas={precisaAcao}
        negocio={{
          funis: opcoes.funis,
          etapas: opcoes.etapas,
          produtos: opcoes.produtos,
          produtosSemCobranca: opcoes.produtosSemCobranca,
          linhasMolpay: opcoes.linhasMolpay,
          motivos,
          responsaveis: opcoes.responsaveis,
          meuId,
          empresaPorContato: await empresaDosContatos(
            precisaAcao.map((r) => r.contato_id).filter((v): v is string => !!v),
          ),
        }}
      />

      <FilaDoDia itens={fila} remetentePorSequencia={remetentePorSequencia} />
    </>
  );
}
