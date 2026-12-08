import type { ReactNode } from "react";
import { PERMISSAO_TOTAL } from "@/lib/permissoes";
import { cookies } from "next/headers";
import {
  AlternarTema,
  Avatar,
  Banner,
  Button,
  Card,
  Dica,
  EmailQualityBadge,
  EmptyState,
  Icone,
  KpiCard,
  SearchField,
  Abas,
  Segmented,
  StatusBadge,
  Switch,
  Tag,
  TextField,
  ToqueMeter,
  type NomeIcone,
} from "@/components/ui";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { BotaoBuscar } from "@/components/layout/BotaoBuscar";
import { BuscaDePaginas } from "@/components/layout/BuscaDePaginas";
import { VitrineFlutuante } from "./VitrineFlutuante";
import { GRUPOS } from "@/lib/navegacao";
import { envioVazio } from "@/lib/envio";
import { COOKIE_TEMA, TEMA_PADRAO, ehTema } from "@/lib/tema";
import {
  ESTAGIO_EMPRESA,
  QUALIDADE_EMAIL,
  STATUS_INSCRICAO,
  type EstagioEmpresa,
  type QualidadeEmail,
  type StatusSelo,
} from "@/lib/rotulos";

export const metadata = { title: "Componentes · CRM Mantiqueira" };

const ICONES: NomeIcone[] = [
  "mais",
  "check",
  "pausa",
  "busca",
  "alerta",
  "relogio",
  "info",
  "enviar",
  "externo",
  "fechar",
  "seta",
  "email",
  "responder",
  "bloqueio",
  // Tipos de tarefa e anexo (ADM-33, etapas B e C).
  "ligacao",
  "reuniao",
  "whatsapp",
  "plano",
  "dossie",
  "anexo",
  "lixeira",
];

const STATUS: StatusSelo[] = [
  "ativa",
  "pausada",
  "respondeu",
  "concluida",
  "cancelada",
  "descadastrou",
  "erro",
  "agendado",
  "enviado",
];

const QUALIDADES: QualidadeEmail[] = [
  "nominal_validado",
  "nominal",
  "generico",
  "sem_email",
  "nao_avaliado",
];

const ESTAGIOS: EstagioEmpresa[] = [
  "lead",
  "qualificado",
  "oportunidade",
  "cliente",
  "perdido",
];

const TIPOGRAFIA: Array<[string, string, string]> = [
  ["Título · 28 · Bold", "t-titulo-pagina", "3 pessoas responderam"],
  ["Seção · 17 · SemiBold", "t-titulo-secao", "Fila de envios"],
  ["Corpo · 14 · Regular", "t-corpo", "Mariana respondeu ao toque 2."],
  ["Descrição · 15 · Light", "t-descricao", "Texto de apoio em telas de configuração."],
  ["Número · 30 · tabular", "t-numero", "7,8%"],
  ["Rótulo · 12 · caixa alta", "t-rotulo", "Enviados hoje"],
];

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="t-rotulo text-texto-suave">{titulo}</h2>
      {children}
    </section>
  );
}

function Linha({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

export default async function PaginaComponentes({
  searchParams,
}: {
  searchParams: Promise<{ tema?: string }>;
}) {
  const cookieTema = (await cookies()).get(COOKIE_TEMA)?.value;
  const forcado = (await searchParams).tema;
  // ?tema=claro força o tema só nesta página, para conferir os dois lados a lados
  // sem mexer no cookie. As variáveis valem em qualquer elemento, não só no <html>.
  const tema = ehTema(forcado) ? forcado : ehTema(cookieTema) ? cookieTema : TEMA_PADRAO;

  return (
    <main
      data-theme={forcado && ehTema(forcado) ? forcado : undefined}
      className="mx-auto flex w-full max-w-[1100px] flex-col gap-10 bg-fundo px-6 py-10 text-texto"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col items-start gap-2">
          <Tag>Componentes</Tag>
          <h1 className="t-titulo-pagina">Peças do sistema</h1>
          <p className="t-descricao max-w-[560px] text-texto-suave">
            Página de conferência do desenvolvimento. Troque o tema no botão ao lado e
            compare com a imagem Componentes.png do handoff.
          </p>
        </div>
        <AlternarTema temaInicial={tema} />
      </header>

      <Secao titulo="Botões">
        <Linha>
          <Button variante="primario" icone="mais">
            Inscrever contatos
          </Button>
          <Button>Secundário</Button>
          <Button variante="fantasma">Ver fila completa</Button>
          <Button variante="perigo">Cancelar inscrição</Button>
          <Button somenteIcone icone="check" aria-label="Marcar como tratada" />
          <Button disabled>Limite de hoje atingido</Button>
        </Linha>
        <Linha>
          <Button variante="primario" tamanho="toque" icone="enviar">
            Toque, 44 px
          </Button>
          <Button tamanho="toque">Secundário no celular</Button>
          <Button somenteIcone tamanho="toque" icone="pausa" aria-label="Pausar envios" />
          <Button variante="fantasma" href="/" icone="externo">
            Botão como link
          </Button>
        </Linha>
      </Secao>

      <Secao titulo="Ícones">
        <Linha>
          {ICONES.map((nome) => (
            <span
              key={nome}
              className="inline-flex items-center gap-1.5 rounded-controle border border-linha bg-superficie px-2.5 py-1.5 text-[12.5px] text-texto-2"
            >
              <Icone nome={nome} />
              {nome}
            </span>
          ))}
        </Linha>
      </Secao>

      <Secao titulo="Status da inscrição">
        <Linha>
          {STATUS.map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
        </Linha>
        <p className="text-[12.5px] text-texto-suave">
          {STATUS.map((s) => `${s} para ${STATUS_INSCRICAO[s].rotulo}`).join(" · ")}
        </p>
      </Secao>

      <Secao titulo="Qualidade do e-mail">
        <Linha>
          {QUALIDADES.map((q) => (
            <EmailQualityBadge key={q} qualidade={q} />
          ))}
        </Linha>
        <p className="text-[12.5px] text-texto-suave">
          {QUALIDADES.map((q) => `${QUALIDADE_EMAIL[q].rotulo}: ${QUALIDADE_EMAIL[q].significa}`).join(
            " · ",
          )}
        </p>
      </Secao>

      <Secao titulo="Estágio da empresa, como selo livre">
        <Linha>
          {ESTAGIOS.map((e) => (
            <StatusBadge key={e} tom={ESTAGIO_EMPRESA[e].tom}>
              {ESTAGIO_EMPRESA[e].rotulo}
            </StatusBadge>
          ))}
        </Linha>
      </Secao>

      <Secao titulo="Tag, papel e toque">
        <Linha>
          <Tag>Lote 2</Tag>
          <Tag>Indústria</Tag>
          <Tag variante="contorno">Fornecedor</Tag>
          <Tag variante="contorno">Revenda</Tag>
          <ToqueMeter atual={2} />
          <ToqueMeter atual={4} total={4} tom="neutro" />
          <ToqueMeter atual={1} semTexto />
        </Linha>
      </Secao>

      <Secao titulo="Contadores">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            rotulo="Enviados hoje"
            valor="18"
            sufixo="/ 40"
            progresso={18 / 40}
            detalhe="22 na fila até 17h30"
          />
          <KpiCard rotulo="Respostas da semana" valor="9" detalhe="3 hoje · 2 aguardando você" />
          <KpiCard rotulo="Taxa de resposta" valor="7,8%" detalhe="Semana · 115 e-mails enviados" />
          <KpiCard
            rotulo="Limite diário"
            valor="40"
            sufixo="/ 40"
            progresso={1}
            tom="atencao"
            detalhe="Os envios voltam amanhã às 8h30"
          />
        </div>
      </Secao>

      <Secao titulo="Cartões">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card titulo="Fila de envios" subtitulo="Janela 8h30 às 17h30 · dias úteis">
            <p className="text-texto-2">
              Cartão comum: superfície sobre o fundo, borda Linha de Órbita e nenhuma sombra.
            </p>
          </Card>
          <Card
            destaque
            titulo="3 pessoas responderam"
            acao={<StatusBadge tom="sucesso">Precisa de ação</StatusBadge>}
          >
            <p className="text-texto-2">
              Cartão com barra azul no topo. No máximo um por tela, sempre no que exige ação.
            </p>
          </Card>
        </div>
      </Secao>

      <Secao titulo="Faixas globais, por situação do envio">
        <div className="flex flex-col gap-3">
          <AvisosGlobais envio={envioVazio("sem_conta")} dentroDeConfiguracoes />
          <AvisosGlobais envio={envioVazio("desconectado")} />
          <AvisosGlobais envio={envioVazio("desativado")} />
          <AvisosGlobais
            envio={{
              ...envioVazio("conectado"),
              contaId: "demo",
              emailRemetente: "felipe@orbitasolutions.com.br",
              nomeRemetente: "Felipe Angelozzi",
              enviadosHoje: 40,
              limiteDiario: 40,
              limiteAtingido: true,
            }}
            mostrarLimite
          />
          <AvisosGlobais envio={envioVazio("erro")} />
        </div>
        <p className="text-[12.5px] text-texto-suave">
          Nesta ordem de prioridade: erro de consulta, Gmail desconectado, nenhuma conta
          conectada e limite diário atingido. Só uma aparece por vez.
        </p>
      </Secao>

      <Secao titulo="Faixas de aviso">
        <div className="flex flex-col gap-3">
          <Banner
            tom="erro"
            titulo="Gmail desconectado. Os envios estão pausados."
            texto="Reconecte a conta para a fila voltar a andar."
            acao={<Button>Reconectar Gmail</Button>}
          />
          <Banner
            tom="atencao"
            titulo="Limite diário atingido. Os envios voltam amanhã."
            texto="40 de 40 e-mails enviados hoje."
            acao={<Button variante="fantasma">Ajustar limite</Button>}
          />
          <Banner
            tom="acento"
            titulo="2 formulários novos do site."
            texto="Crie o contato para começar o acompanhamento."
            acao={<Button variante="fantasma">Ver formulários</Button>}
          />
        </div>
      </Secao>

      <Secao titulo="Estados vazios">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card semPadding>
            <EmptyState
              titulo="Nenhum envio para hoje"
              texto="Inscreva contatos numa sequência para a fila de amanhã começar a encher."
              acao={
                <Button variante="primario" icone="mais">
                  Inscrever contatos
                </Button>
              }
            />
          </Card>
          <Card titulo="Respostas de hoje">
            <EmptyState
              icone={null}
              titulo="Ninguém respondeu hoje"
              texto="As respostas aparecem aqui assim que chegam na caixa."
            />
          </Card>
        </div>
      </Secao>

      <Secao titulo="Campos e controles">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card titulo="Campos">
            <div className="flex flex-col gap-4">
              <TextField
                rotulo="Nome do remetente"
                defaultValue="Felipe Angelozzi"
                ajuda="Aparece como remetente em todos os e-mails."
              />
              <TextField
                rotulo="E-mail de envio"
                defaultValue="felipe@orbitasolutions"
                erro="Falta o domínio do e-mail."
              />
              <SearchField rotulo="Buscar empresa" placeholder="Buscar por nome ou CNPJ" />
            </div>
          </Card>
          <Card titulo="Controles">
            <div className="flex flex-col items-start gap-4">
              <Segmented
                rotulo="Filtrar a fila"
                valorInicial="todos"
                opcoes={[
                  { valor: "todos", rotulo: "Todos", contagem: 40 },
                  { valor: "agendados", rotulo: "Agendados", contagem: 21 },
                  { valor: "enviados", rotulo: "Enviados", contagem: 18 },
                  { valor: "erros", rotulo: "Erros", contagem: 1 },
                ]}
              />
              {/* Mesmas pílulas do Segmented, só que navegando por link: a
                  aba fica na URL. Usada nas Configurações. */}
              <Abas
                rotulo="Exemplo de abas"
                atual="dispositivos"
                abas={[
                  {
                    valor: "dispositivos",
                    rotulo: "Dispositivos",
                    href: "/dev/componentes",
                  },
                  {
                    valor: "funil",
                    rotulo: "Funil de negócios",
                    href: "/dev/componentes",
                  },
                ]}
              />
              <Switch ligadoInicial texto="Só dias úteis" />
              <Switch texto="Seguir na mesma conversa" />
              <Switch rotulo="Sequência ativa" ligadoInicial />
              <div className="flex items-center gap-3">
                <Avatar nome="Felipe Angelozzi" />
                <Avatar nome="Mariana Lopes" tamanho="sm" />
                <Avatar iniciais="RT" tamanho="sm" />
                <span className="text-[12.5px] text-texto-suave">36 px e 28 px</span>
              </div>
            </div>
          </Card>
        </div>
      </Secao>

      <Secao titulo="Flutuante (menu e popover)">
        <VitrineFlutuante />
      </Secao>

      <Secao titulo="Dica (tooltip do menu recolhido)">
        <p className="m-0 max-w-[560px] text-[13px] text-texto-suave">
          Aparece no hover e quando o foco do teclado chega no item. Nasceu
          para o menu recolhido, onde só o ícone fica na tela. Em tela de
          toque ela não aparece — não existe hover no dedo —, então o botão
          só com ícone precisa do seu próprio <code>aria-label</code>.
        </p>
        <Linha>
          <Dica texto="Negócios">
            <button
              type="button"
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-controle border border-linha bg-superficie text-texto-suave"
            >
              <Icone nome="busca" />
            </button>
          </Dica>
          <Dica texto="Recolher menu (Ctrl B)" lado="cima">
            <button
              type="button"
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-controle border border-linha bg-superficie text-texto-suave"
            >
              <Icone nome="seta" />
            </button>
          </Dica>
        </Linha>
      </Secao>

      <Secao titulo="Navegação: grupos e busca de páginas">
        <p className="m-0 max-w-[560px] text-[13px] text-texto-suave">
          A ordem abaixo é a de <code>src/lib/navegacao.ts</code>, fonte única
          da barra lateral, da barra inferior, do “Mais” e da busca Ctrl+K.
          Clique na lupa para abrir a busca.
        </p>
        <Linha>
          <BotaoBuscar />
          <span className="text-[12.5px] text-texto-suave">
            Ctrl K abre de qualquer tela · Ctrl B recolhe o menu
          </span>
        </Linha>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {GRUPOS.map((grupo) => (
            <div
              key={grupo.titulo ?? "inicio"}
              className="flex flex-col gap-1.5 rounded-card border border-linha bg-superficie p-3"
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-texto-suave">
                {grupo.titulo ?? "Sem título"}
              </div>
              {grupo.itens.map((item) => {
                const IconeDoItem = item.icone;
                return (
                  <div
                    key={item.href}
                    className="flex items-center gap-2.5 text-[13px] text-texto-2"
                  >
                    <IconeDoItem size={17} strokeWidth={1.8} className="text-texto-suave" />
                    {item.rotulo}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </Secao>

      {/* A vitrine roda sem sessão: aqui o Ctrl+K mostra tudo. */}
      <BuscaDePaginas permissoes={PERMISSAO_TOTAL} />

      <Secao titulo="Tipografia">
        <Card semPadding>
          <ul className="divide-y divide-linha">
            {TIPOGRAFIA.map(([nome, classe, exemplo]) => (
              <li key={classe} className="flex flex-wrap items-baseline gap-4 px-5 py-3.5">
                <span className="w-[200px] shrink-0 text-[12.5px] text-texto-suave">{nome}</span>
                <span className={classe}>{exemplo}</span>
              </li>
            ))}
          </ul>
        </Card>
      </Secao>
    </main>
  );
}
