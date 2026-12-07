"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeft, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Dica, Icone } from "@/components/ui";
import { CONFIGURACOES, GRUPOS, ehRotaAtiva } from "@/lib/navegacao";
import { COOKIE_MENU, mostraEtiquetaDeVersao } from "@/lib/menuRecolhido";
import { abrirBusca, comTeclaDeComando, ehCampoDeTexto } from "@/lib/busca";
import { cn } from "@/lib/cn";
import { itensPermitidos, type Permissoes } from "@/lib/permissoes";
import { temContaDeEnvio, type EstadoEnvio } from "@/lib/envio";
import { EtiquetaVersao } from "./EtiquetaVersao";
import { Logo } from "./Logo";
import { BotaoSair } from "./BotaoSair";

export interface BarraLateralProps {
  nome: string;
  papel: string;
  iniciais: string;
  envio: EstadoEnvio;
  /** Quantidade por rota, para o selo ao lado do item. Ex.: { "/hoje": 3 }. */
  contagens?: Record<string, number>;
  /** Vem do cookie, lido no servidor, para a barra não piscar ao abrir. */
  recolhidoInicial?: boolean;
  /**
   * O que o perfil alcança (ADM-64). Área em sem_acesso some do menu: é a
   * decisão do Felipe de 21/10/2026. Esconder o link não é a proteção, só a
   * cortesia; quem protege é a policy do banco.
   */
  permissoes: Permissoes;
}

/**
 * O cartão da barra lateral fala da conta de quem está olhando (ADM-44).
 * "Conta desativada" é escolha da pessoa; "desconectado" é o token que caiu.
 */
function rotuloDoGmail(envio: EstadoEnvio): string {
  if (envio.situacao === "conectado") return "Gmail conectado";
  if (envio.situacao === "desativado") return "Gmail desativado";
  return "Gmail desconectado";
}

function Item({
  href,
  rotulo,
  Icone: IconeDoItem,
  ativo,
  contagem,
  recolhido,
  novaAba,
}: {
  href: string;
  rotulo: string;
  Icone: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  ativo: boolean;
  contagem?: number;
  recolhido: boolean;
  /** Abre fora do Next: link comum, nunca next/link. Ver ItemMenu.novaAba. */
  novaAba?: true;
}) {
  /**
   * next/link faria navegação de cliente para um endereço que não é rota do
   * Next, e o roteador devolveria 404 sem nunca pedir o arquivo ao servidor.
   * Por isso a Demo molPay sai por uma âncora crua.
   */
  const Tag = novaAba ? "a" : Link;
  const deNovaAba = novaAba
    ? ({ target: "_blank", rel: "noopener noreferrer" } as const)
    : {};

  const link = (
    <Tag
      href={href}
      {...deNovaAba}
      aria-current={ativo ? "page" : undefined}
      aria-label={recolhido ? rotulo : undefined}
      className={cn(
        "flex h-10 items-center rounded-controle text-sm no-underline focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2",
        recolhido ? "w-10 justify-center px-0" : "w-full gap-3 px-3",
        ativo
          ? "bg-superficie-2 font-semibold text-texto"
          : "font-normal text-texto-2 hover:bg-superficie",
      )}
    >
      <span className="relative flex-none">
        <IconeDoItem
          size={18}
          strokeWidth={1.8}
          className={ativo ? "text-acento" : "text-texto-suave"}
        />
        {/* Recolhido não há espaço para o selo: ele vira um ponto. */}
        {recolhido && contagem ? (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-0.5 size-2 rounded-full bg-acento"
          />
        ) : null}
      </span>

      {recolhido ? null : (
        <>
          <span className="flex-1">{rotulo}</span>
          {/* Recolhido não cabe: lá o aviso vai no texto da dica. */}
          {novaAba ? (
            <Icone
              nome="externo"
              tamanho={13}
              className="flex-none text-texto-suave"
            />
          ) : null}
          {contagem ? (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-acento bg-tag-fundo px-1.5 text-[11.5px] font-semibold text-tag-texto tabular-nums">
              {contagem}
            </span>
          ) : null}
        </>
      )}
    </Tag>
  );

  if (!recolhido) return link;

  const dica = novaAba
    ? `${rotulo} (abre em nova aba)`
    : contagem
      ? `${rotulo} (${contagem})`
      : rotulo;

  return (
    <Dica texto={dica} className="justify-center">
      {link}
    </Dica>
  );
}

export function BarraLateral({
  nome,
  papel,
  iniciais,
  envio,
  contagens = {},
  recolhidoInicial = false,
  permissoes,
}: BarraLateralProps) {
  const caminho = usePathname();
  const [recolhido, setRecolhido] = useState(recolhidoInicial);

  const progresso =
    envio.limiteDiario > 0 ? Math.min(1, envio.enviadosHoje / envio.limiteDiario) : 0;

  // Grupo que ficou sem item nenhum também some: um título sozinho não leva
  // a lugar nenhum e só ocupa a barra.
  const grupos = GRUPOS.map((grupo) => ({
    titulo: grupo.titulo,
    itens: itensPermitidos(grupo.itens, permissoes),
  })).filter((grupo) => grupo.itens.length > 0);

  function alternar() {
    const proximo = !recolhido;
    setRecolhido(proximo);
    document.cookie = `${COOKIE_MENU}=${proximo ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  }

  // Ctrl+B recolhe e expande. Fora de campo de texto: quem está escrevendo
  // espera o Ctrl+B do próprio campo, não o do menu.
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (!comTeclaDeComando(e) || e.key.toLowerCase() !== "b") return;
      if (ehCampoDeTexto(e.target)) return;
      e.preventDefault();
      setRecolhido((atual) => {
        const proximo = !atual;
        document.cookie = `${COOKIE_MENU}=${proximo ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
        return proximo;
      });
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, []);

  return (
    <nav
      aria-label="Menu principal"
      style={{ width: recolhido ? 64 : 232 }}
      className={cn(
        // Fixo na altura da janela: a página rola, o menu não cresce junto e o
        // rodapé (Gmail, usuário, Sair) fica sempre à vista. Em janela baixa,
        // o próprio menu rola.
        "hidden shrink-0 flex-col gap-2 border-r border-linha bg-fundo pb-4 pt-[22px] transition-[width] duration-200 motion-reduce:transition-none md:sticky md:top-0 md:flex md:h-dvh md:self-start md:overflow-y-auto",
        recolhido ? "px-3" : "px-3.5",
      )}
    >
      <div
        className={cn(
          "flex pb-4 pt-1.5",
          recolhido
            ? "flex-col items-center gap-3"
            : "items-center justify-between gap-2 px-2.5",
        )}
      >
        <Link href="/hoje" aria-label="Sistema Órbita, ir para Hoje">
          {recolhido ? (
            <Logo simbolo largura={28} className="rounded-md" />
          ) : (
            <Logo animado largura={124} />
          )}
        </Link>

        <Dica texto={recolhido ? "Expandir menu (Ctrl B)" : "Recolher menu (Ctrl B)"}>
          <button
            type="button"
            onClick={alternar}
            aria-label={recolhido ? "Expandir menu" : "Recolher menu"}
            aria-expanded={!recolhido}
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-controle text-texto-suave hover:bg-superficie hover:text-texto focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
          >
            <PanelLeft
              size={17}
              strokeWidth={1.8}
              className={cn("transition-transform duration-200 motion-reduce:transition-none", recolhido && "rotate-180")}
            />
          </button>
        </Dica>
      </div>

      {/* Que versão está no ar e em qual ambiente. A regra de quando aparecer
          mora em mostraEtiquetaDeVersao, com teste. */}
      {mostraEtiquetaDeVersao(recolhido) ? (
        <EtiquetaVersao className="mb-2 px-2.5" />
      ) : null}

      {/* Buscar página: o campo abre o mesmo modal do Ctrl+K. */}
      {recolhido ? (
        <Dica texto="Buscar página (Ctrl K)" className="mb-1 justify-center">
          <button
            type="button"
            onClick={abrirBusca}
            aria-label="Buscar página"
            className="inline-flex size-10 cursor-pointer items-center justify-center rounded-controle border border-linha bg-superficie text-texto-suave hover:text-texto focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
          >
            <Search size={16} strokeWidth={1.8} />
          </button>
        </Dica>
      ) : (
        <button
          type="button"
          onClick={abrirBusca}
          className="mb-1 flex h-9 w-full cursor-pointer items-center gap-2 rounded-controle border border-linha bg-superficie px-3 text-[13px] text-texto-suave hover:text-texto focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
        >
          <Search size={15} strokeWidth={1.8} aria-hidden="true" className="flex-none" />
          <span className="flex-1 text-left">Buscar…</span>
          <span
            aria-hidden="true"
            className="flex-none rounded-sm border border-linha px-1.5 py-0.5 text-[10.5px] font-semibold"
          >
            Ctrl K
          </span>
        </button>
      )}

      {grupos.map((grupo, i) => (
        <div key={grupo.titulo ?? "inicio"} className={cn("flex flex-col gap-0.5", i > 0 && "mt-3")}>
          {grupo.titulo ? (
            recolhido ? (
              // Recolhido não cabe título: o grupo vira um traço fino.
              <div
                aria-hidden="true"
                className="mx-auto mb-1.5 h-px w-6 rounded-full bg-linha"
              />
            ) : (
              <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-texto-suave">
                {grupo.titulo}
              </div>
            )
          ) : null}

          {grupo.itens.map((item) => (
            <Item
              key={item.href}
              href={item.href}
              rotulo={item.rotulo}
              Icone={item.icone}
              ativo={ehRotaAtiva(item.href, caminho)}
              contagem={contagens[item.href]}
              recolhido={recolhido}
              novaAba={item.novaAba}
            />
          ))}
        </div>
      ))}

      <div className="flex-1" />

      {temContaDeEnvio(envio) ? (
        recolhido ? (
          <Dica
            texto={`${rotuloDoGmail(envio)} · ${envio.enviadosHoje} de ${envio.limiteDiario} hoje`}
            className="mb-1 justify-center"
          >
            <span className="inline-flex size-10 items-center justify-center rounded-controle border border-linha bg-superficie">
              <span
                aria-hidden="true"
                className={cn(
                  "size-2.5 rounded-full",
                  envio.situacao === "conectado" ? "bg-sucesso" : "bg-erro",
                )}
              />
            </span>
          </Dica>
        ) : (
          <div className="flex flex-col gap-2 rounded-xl border border-linha bg-superficie p-3">
            <div className="flex items-center gap-2 text-[12.5px] font-semibold">
              <span
                aria-hidden="true"
                className={cn(
                  "size-2 rounded-full",
                  envio.situacao === "conectado" ? "bg-sucesso" : "bg-erro",
                )}
              />
              {rotuloDoGmail(envio)}
            </div>
            <div className="text-xs text-texto-suave tabular-nums">
              {envio.enviadosHoje} de {envio.limiteDiario} enviados hoje
            </div>
            <div
              role="progressbar"
              aria-label="Enviados hoje"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progresso * 100)}
              className="h-1 overflow-hidden rounded-[2px] bg-linha"
            >
              <div
                className={cn(
                  "h-full rounded-[2px]",
                  envio.limiteAtingido ? "bg-atencao" : "bg-acento",
                )}
                style={{ width: `${progresso * 100}%` }}
              />
            </div>
          </div>
        )
      ) : null}

      <Item
        href={CONFIGURACOES.href}
        rotulo={CONFIGURACOES.rotulo}
        Icone={CONFIGURACOES.icone}
        ativo={ehRotaAtiva(CONFIGURACOES.href, caminho)}
        recolhido={recolhido}
      />

      <div
        className={cn(
          "mt-1.5 flex items-center border-t border-linha pt-3",
          recolhido ? "justify-center" : "gap-2.5 px-2",
        )}
      >
        {recolhido ? (
          <Dica texto={papel ? `${nome} · ${papel}` : nome}>
            <span
              tabIndex={0}
              className="inline-flex size-8 flex-none items-center justify-center rounded-full bg-tag-fundo text-xs font-semibold text-tag-texto focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
            >
              {iniciais}
            </span>
          </Dica>
        ) : (
          <>
            <span className="inline-flex size-8 flex-none items-center justify-center rounded-full bg-tag-fundo text-xs font-semibold text-tag-texto">
              {iniciais}
            </span>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold">{nome}</div>
              <div className="flex items-center gap-2 text-xs text-texto-suave">
                {papel ? (
                  <>
                    {papel}
                    <span aria-hidden="true">·</span>
                  </>
                ) : null}
                <BotaoSair />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Recolhido, o "Sair" perde o lugar na linha do nome: vira um item. */}
      {recolhido ? (
        <div className="flex justify-center text-xs text-texto-suave">
          <BotaoSair />
        </div>
      ) : null}
    </nav>
  );
}
