import type { ReactNode } from "react";
import { AlternarTema } from "@/components/ui";
import { BotaoBuscar } from "./BotaoBuscar";
import { temContaDeEnvio, type EstadoEnvio } from "@/lib/envio";
import type { Tema } from "@/lib/tema";
import { Logo } from "./Logo";
import { cn } from "@/lib/cn";

export interface CabecalhoPaginaProps {
  titulo: string;
  /** Linha acima do título no desktop, abaixo dele no celular. */
  subtitulo?: ReactNode;
  /** Botões da direita. No celular eles descem para baixo do título. */
  acoes?: ReactNode;
  /**
   * Selo ao lado do título. Hoje é só o "Somente leitura" do perfil que
   * visualiza a área sem editar (ADM-64): ele fica junto do nome da tela,
   * onde a pessoa olha primeiro, e não no meio dos botões, que é onde ela
   * procura o que fazer.
   */
  selo?: ReactNode;
  envio: EstadoEnvio;
  iniciais: string;
  tema: Tema;
}

/**
 * O chip fala da conta de QUEM ESTÁ OLHANDO (ADM-44). "Gmail conectado" quer
 * dizer "o seu Gmail", e o e-mail ao lado é o da pessoa, não o do sistema.
 */
function ChipGmail({ envio, className }: { envio: EstadoEnvio; className?: string }) {
  if (!temContaDeEnvio(envio)) return null;

  const tudoBem = envio.situacao === "conectado";

  return (
    <div
      className={cn(
        "inline-flex h-controle items-center gap-2 rounded-full border border-linha px-3.5 text-[13px] text-texto-2",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-2 rounded-full", tudoBem ? "bg-sucesso" : "bg-erro")}
      />
      {envio.situacao === "conectado"
        ? "Gmail conectado"
        : envio.situacao === "desativado"
          ? "Gmail desativado"
          : "Gmail desconectado"}
      {envio.emailRemetente ? (
        <span className="hidden lg:inline">· {envio.emailRemetente}</span>
      ) : null}
    </div>
  );
}

export function CabecalhoPagina({
  titulo,
  subtitulo,
  acoes,
  selo,
  envio,
  iniciais,
  tema,
}: CabecalhoPaginaProps) {
  return (
    <>
      {/* Celular: logo, título e conta. */}
      <header className="-mx-4 flex items-center justify-between gap-3 border-b border-linha px-4 pb-3 pt-4 md:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <Logo simbolo largura={30} className="rounded-md" />
          <div className="min-w-0">
            <h1 className="m-0 truncate text-xl font-bold leading-tight tracking-[-0.02em]">
              {titulo}
            </h1>
            {selo ? <div className="pt-1">{selo}</div> : null}
            {subtitulo ? (
              <div className="truncate text-xs text-texto-suave">{subtitulo}</div>
            ) : null}
          </div>
        </div>
        <div className="flex flex-none items-center gap-2">
          {/* No celular a busca vive aqui: não há barra lateral para o campo. */}
          <BotaoBuscar className="h-toque w-toque" />
          {temContaDeEnvio(envio) ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-texto-2">
              <span
                aria-hidden="true"
                className={cn(
                  "size-2 rounded-full",
                  envio.situacao === "conectado" ? "bg-sucesso" : "bg-erro",
                )}
              />
              Meu Gmail
            </span>
          ) : null}
          <AlternarTema temaInicial={tema} className="h-toque w-toque" />
          <span className="inline-flex size-[34px] items-center justify-center rounded-full bg-tag-fundo text-xs font-semibold text-tag-texto">
            {iniciais}
          </span>
        </div>
      </header>

      {/* Desktop: data, título e ações. */}
      <header className="hidden flex-wrap items-end justify-between gap-4 md:flex">
        <div className="flex flex-col gap-1">
          {subtitulo ? <div className="text-[13px] text-texto-suave">{subtitulo}</div> : null}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="m-0 text-[28px] font-bold leading-[1.15] tracking-[-0.02em]">
              {titulo}
            </h1>
            {selo ?? null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <ChipGmail envio={envio} />
          <AlternarTema temaInicial={tema} />
          {acoes}
        </div>
      </header>

      {/* As ações no celular ficam abaixo do cabeçalho, em linha cheia. */}
      {acoes ? <div className="flex flex-wrap gap-2 md:hidden">{acoes}</div> : null}
    </>
  );
}
