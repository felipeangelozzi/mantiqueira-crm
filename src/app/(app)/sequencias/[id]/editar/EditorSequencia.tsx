"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Banner, Button, Card, StatusBadge } from "@/components/ui";
import { formatarHora } from "@/lib/datas";
import { STATUS_SEQUENCIA, rotuloDe } from "@/lib/rotulos";
import { diasAcumulados, duracaoEmDias, motivosParaNaoAtivar } from "@/lib/sequencia";
import type { ListaNoSeletor } from "@/lib/consultas/listas";
import type { OpcaoDeConta } from "@/lib/contasEnvio";
import { mudarStatusDaSequencia, salvarSequencia } from "../../acoes";
import { CartaoEtapa, type EtapaEditavel } from "./CartaoEtapa";
import { ModalAtivar } from "./ModalAtivar";
import { PreviaDoEmail, type ContatoNaPrevia } from "./PreviaDoEmail";

/** O remetente que a prévia mostra, por conta. */
export interface RemetenteDaConta {
  nome: string;
  email: string;
  assinatura: string | null;
}

export interface EditorSequenciaProps {
  id: string | null;
  nome: string;
  status: string;
  listaId: string | null;
  contaEnvioId: string | null;
  etapasIniciais: EtapaEditavel[];
  passosComEnvio: string[];
  listas: ListaNoSeletor[];
  /** Só as contas que esta pessoa alcança (ADM-44, decisão 2). */
  contas: OpcaoDeConta[];
  remetenteDaConta: Record<string, RemetenteDaConta>;
  /** A pessoa já conectou o Gmail dela? Muda o aviso do seletor. */
  jaConectouOMeuGmail: boolean;
  contatos: ContatoNaPrevia[];
  janela: string;
  /** Rascunho sem inscrição: o editor é a tela principal, não há volta. */
  abreNoEditor?: boolean;
}

const ETAPA_NOVA: EtapaEditavel = {
  ordem: 0,
  espera_dias: 3,
  assunto: "",
  corpo: "",
  tipo_envio: "resposta",
};

export function EditorSequencia(props: EditorSequenciaProps) {
  const router = useRouter();

  const [sequenciaId, setSequenciaId] = useState(props.id);
  const [nome, setNome] = useState(props.nome);
  const [status, setStatus] = useState(props.status);
  const [listaId, setListaId] = useState(props.listaId);
  const [contaId, setContaId] = useState(props.contaEnvioId);
  const [etapas, setEtapas] = useState<EtapaEditavel[]>(props.etapasIniciais);
  const [aberta, setAberta] = useState<number>(props.etapasIniciais.length ? 0 : -1);
  const [contatoId, setContatoId] = useState<string | null>(
    props.contatos[0]?.id ?? null,
  );

  // Retrato do que está salvo. Comparar com ele é o jeito mais simples de
  // saber se há mudança pendente, sem marcar uma flag em cada campo.
  const [retratoSalvo, setRetratoSalvo] = useState(() =>
    JSON.stringify({
      nome: props.nome,
      listaId: props.listaId,
      contaEnvioId: props.contaEnvioId,
      etapas: props.etapasIniciais,
    }),
  );

  const [salvando, setSalvando] = useState(false);
  const [salvoEm, setSalvoEm] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [modalAberto, setModalAberto] = useState(false);

  const temMudanca =
    JSON.stringify({ nome, listaId, contaEnvioId: contaId, etapas }) !==
    retratoSalvo;

  function voltarParaInscricoes() {
    if (
      temMudanca &&
      !window.confirm("Você tem alterações não salvas. Sair mesmo assim?")
    ) {
      return;
    }
    router.push(`/sequencias/${sequenciaId}`);
  }

  const lista = props.listas.find((l) => l.id === listaId) ?? null;
  const conta = props.contas.find((c) => c.id === contaId) ?? null;
  const remetenteDaConta = contaId ? props.remetenteDaConta[contaId] : null;
  const contaOk = !!conta?.conectada;
  const dias = diasAcumulados(etapas);
  const comEnvio = new Set(props.passosComEnvio);

  const motivos = motivosParaNaoAtivar({
    temLista: !!listaId,
    temContaConectada: contaOk,
    etapas,
  });
  const podeAtivar = sequenciaId != null && motivos.length === 0;

  const assinatura =
    remetenteDaConta?.assinatura?.trim() ||
    (remetenteDaConta
      ? `${remetenteDaConta.nome} · Mantiqueira Estética Tech`
      : "Mantiqueira Estética Tech");
  const remetente = remetenteDaConta
    ? `${remetenteDaConta.nome} <${remetenteDaConta.email}>`
    : "Sem conta";

  function mudarEtapa(indice: number, novos: Partial<EtapaEditavel>) {
    setEtapas((atuais) =>
      atuais.map((e, i) => (i === indice ? { ...e, ...novos } : e)),
    );
  }

  function inserirEtapa(posicao: number) {
    setEtapas((atuais) => {
      const proximas = [...atuais];
      proximas.splice(posicao, 0, { ...ETAPA_NOVA });
      return proximas;
    });
    setAberta(posicao);
  }

  function removerEtapa(indice: number) {
    const etapa = etapas[indice];
    if (etapa.id && comEnvio.has(etapa.id)) return;
    if (
      !window.confirm(
        `Remover a etapa ${indice + 1}? Quem ainda não chegou nela passa direto.`,
      )
    ) {
      return;
    }
    setEtapas((atuais) => atuais.filter((_, i) => i !== indice));
    setAberta(-1);
  }

  async function salvar() {
    setSalvando(true);
    setErro(null);

    const estado = await salvarSequencia(sequenciaId, {
      nome,
      listaId,
      contaEnvioId: contaId,
      etapas: etapas.map((e) => ({
        id: e.id ?? null,
        espera_dias: e.espera_dias,
        assunto: e.assunto,
        corpo: e.corpo,
        tipo_envio: e.tipo_envio,
      })),
    });

    setSalvando(false);

    if (estado.erro) {
      setErro(estado.erro);
      return;
    }

    setSalvoEm(estado.salvoEm ?? new Date().toISOString());
    setRetratoSalvo(
      JSON.stringify({ nome, listaId, contaEnvioId: contaId, etapas }),
    );

    if (!sequenciaId && estado.id) {
      setSequenciaId(estado.id);
      // Sequência nova continua no editor: ainda não há o que acompanhar.
      router.replace(`/sequencias/${estado.id}/editar`);
    } else {
      router.refresh();
    }
  }

  async function pausarOuRetomar() {
    if (!sequenciaId) return;
    const proximo = status === "pausada" ? "ativa" : "pausada";
    const estado = await mudarStatusDaSequencia(sequenciaId, proximo);
    if (estado.erro) {
      setErro(estado.erro);
      return;
    }
    setStatus(proximo);
    router.refresh();
  }

  return (
    <>
      {/* O editor é de computador. No celular a tela Hoje é que resolve. */}
      <div className="md:hidden">
        <Banner
          tom="atencao"
          titulo="Edite sequências no computador."
          texto="A tela tem etapas lado a lado com a prévia, e não cabe no celular."
          acao={
            <Button href="/sequencias" variante="secundario">
              Voltar para sequências
            </Button>
          }
        />
      </div>

      <div className="hidden flex-col gap-4 md:flex">
        {erro ? (
          <Banner
            tom="erro"
            titulo="Não foi possível salvar a sequência."
            texto={erro}
            acao={
              <Button variante="secundario" onClick={salvar}>
                Tentar de novo
              </Button>
            }
          />
        ) : null}

        {aviso ? (
          <Banner tom="acento" titulo="Sequência ativada" texto={aviso} />
        ) : null}

        {/* Volta para a tela principal da sequência. Em rascunho que nunca teve
            inscrição não há para onde voltar: a tela principal é esta. */}
        {sequenciaId && !props.abreNoEditor ? (
          <button
            type="button"
            onClick={voltarParaInscricoes}
            className="self-start text-[13px] text-texto-2 hover:text-texto focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
          >
            ← Inscrições
          </button>
        ) : null}

        {/*
          Cabeçalho do editor. No celular ele gruda no topo: o Salvar mora
          aqui, e num editor com seis etapas abertas ele ficava a uma rolagem
          inteira de distância. No computador segue no fluxo (ADM-74).
        */}
        <Card className="sticky top-0 z-folha-mais md:static md:z-auto">
          <div className="flex flex-wrap items-center gap-3">
            <input
              value={nome}
              aria-label="Nome da sequência"
              placeholder="Clínicas grupo A · Sul de Minas"
              onChange={(e) => setNome(e.target.value)}
              className="h-controle min-w-[240px] flex-1 rounded-controle border border-linha bg-fundo px-3 text-[15px] font-semibold text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento"
            />
            <StatusBadge
              tom={
                status in STATUS_SEQUENCIA
                  ? STATUS_SEQUENCIA[status as keyof typeof STATUS_SEQUENCIA].tom
                  : "neutro"
              }
            >
              {rotuloDe(STATUS_SEQUENCIA, status, "Rascunho")}
            </StatusBadge>

            <span aria-live="polite" className="text-[12.5px] text-texto-suave">
              {salvando
                ? "Salvando…"
                : salvoEm
                  ? `Salvo às ${formatarHora(salvoEm)}`
                  : sequenciaId
                    ? "Sem mudanças"
                    : "Ainda não salva"}
            </span>

            <div className="flex flex-wrap gap-2">
              <Button variante="secundario" onClick={salvar} disabled={salvando}>
                Salvar
              </Button>
              {status === "ativa" || status === "pausada" ? (
                <Button variante="fantasma" onClick={pausarOuRetomar}>
                  {status === "pausada" ? "Retomar" : "Pausar"}
                </Button>
              ) : (
                <Button
                  variante="primario"
                  disabled={!podeAtivar}
                  title={motivos[0] ?? undefined}
                  onClick={() => setModalAberto(true)}
                >
                  Ativar
                </Button>
              )}
            </div>
          </div>

          {motivos.length && status === "rascunho" ? (
            <p className="mt-2 text-[12.5px] text-atencao">
              Para ativar: {motivos.join(" ")}
            </p>
          ) : null}
        </Card>

        {/* Faixa: lista, conta, janela e dias. */}
        <Card>
          <div className="flex flex-wrap gap-6">
            <label className="flex flex-col gap-1.5 text-[12px] text-texto-suave">
              Lista
              <select
                value={listaId ?? ""}
                onChange={(e) => setListaId(e.target.value || null)}
                className="h-controle min-w-[240px] rounded-controle border border-linha bg-superficie px-2.5 text-[13px] text-texto"
              >
                <option value="">Escolha uma lista</option>
                {props.listas.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome} · {l.contatos} contato{l.contatos === 1 ? "" : "s"}
                    {l.teste ? " · teste" : ""}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-[12px] text-texto-suave">
              Conta de envio
              <select
                value={contaId ?? ""}
                onChange={(e) => setContaId(e.target.value || null)}
                className="h-controle min-w-[240px] rounded-controle border border-linha bg-superficie px-2.5 text-[13px] text-texto"
              >
                <option value="">Escolha uma conta</option>
                {props.contas.map((c) => (
                  <option key={c.id} value={c.id} disabled={!c.selecionavel}>
                    {c.email}
                    {c.donoNome ? ` · de ${c.donoNome}` : ""}
                    {c.conectada ? "" : " · não conectada"}
                  </option>
                ))}
              </select>
              {/*
                O aviso diz o que FALTA, e dá o atalho (heurística 9 e lei de
                Fitts). Quem nunca conectou vê o convite; quem conectou e
                perdeu o token vê o pedido de reconexão.
              */}
              {!props.jaConectouOMeuGmail ? (
                <a
                  href="/configuracoes"
                  className="text-[12px] text-acento underline-offset-2"
                >
                  Você ainda não conectou seu Gmail. Conecte em Configurações para
                  ativar esta sequência.
                </a>
              ) : !contaOk ? (
                <a
                  href="/configuracoes"
                  className="text-[12px] text-acento underline-offset-2"
                >
                  A conta escolhida não está conectada. Reconecte em Configurações.
                </a>
              ) : null}
            </label>

            <div className="flex flex-col gap-1.5 text-[12px] text-texto-suave">
              Janela
              <span className="flex h-controle items-center text-[13px] text-texto-2">
                {props.janela}
              </span>
            </div>

            <div className="flex flex-col gap-1.5 text-[12px] text-texto-suave">
              Dias
              <span className="flex h-controle items-center text-[13px] text-texto-2">
                Dias úteis, sem feriados
              </span>
            </div>
          </div>
        </Card>

        <Banner
          tom="atencao"
          titulo="Editar um toque vale para todos que ainda não chegaram nesta etapa."
          texto="Para uma variação, clone a sequência."
        />

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
          <div className="flex flex-col gap-2">
            {etapas.length === 0 ? (
              <Card>
                <p className="text-[13px] text-texto-2">
                  Nenhuma etapa ainda. Comece pela etapa 1, que sai no dia em que o
                  contato entra na lista.
                </p>
              </Card>
            ) : null}

            {etapas.map((etapa, i) => (
              <div key={etapa.id ?? `nova-${i}`} className="flex flex-col gap-2">
                <CartaoEtapa
                  etapas={etapas}
                  indice={i}
                  dia={dias[i]}
                  aberta={aberta === i}
                  jaEnviou={!!etapa.id && comEnvio.has(etapa.id)}
                  assinatura={assinatura}
                  aoAbrir={() => setAberta(aberta === i ? -1 : i)}
                  aoMudar={(novos) => mudarEtapa(i, novos)}
                  aoRemover={() => removerEtapa(i)}
                />
                {i < etapas.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => inserirEtapa(i + 1)}
                    className="mx-auto cursor-pointer rounded-full border border-dashed border-linha px-3 py-1 text-[12px] text-texto-suave hover:border-acento hover:text-texto-2"
                  >
                    Adicionar etapa aqui
                  </button>
                ) : null}
              </div>
            ))}

            <Button
              variante="secundario"
              icone="mais"
              onClick={() => inserirEtapa(etapas.length)}
            >
              Adicionar etapa
            </Button>

            <p className="pt-1 text-center text-[12px] text-texto-suave">
              {etapas.length} etapa{etapas.length === 1 ? "" : "s"} em{" "}
              {duracaoEmDias(etapas)} dias úteis · sem limite de etapas · recolha as
              que já revisou
            </p>
          </div>

          <div className="xl:sticky xl:top-4 xl:self-start">
            <PreviaDoEmail
              etapas={etapas}
              indice={aberta >= 0 ? aberta : 0}
              contatos={props.contatos}
              contatoId={contatoId}
              aoTrocarContato={setContatoId}
              remetente={remetente}
              assinatura={assinatura}
              site="orbitasolutions.com.br"
            />
          </div>
        </div>
      </div>

      {modalAberto && sequenciaId ? (
        <ModalAtivar
          sequenciaId={sequenciaId}
          nomeDaSequencia={nome}
          nomeDaLista={lista?.nome ?? "sem lista"}
          etapas={etapas.length}
          dias={duracaoEmDias(etapas)}
          aoFechar={() => setModalAberto(false)}
          aoAtivar={(entraram) => {
            setModalAberto(false);
            setStatus("ativa");
            setAviso(
              `${entraram} contato${entraram === 1 ? "" : "s"} na etapa 1. Os e-mails saem na janela de envio; quem tem aviso espera sua confirmação na tela Hoje.`,
            );
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
