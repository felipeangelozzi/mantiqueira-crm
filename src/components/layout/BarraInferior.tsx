"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { useState } from "react";
import { FolhaInferior } from "@/components/ui";
import { GRUPOS_MAIS, MENU_CELULAR, ehRotaAtiva } from "@/lib/navegacao";
import { cn } from "@/lib/cn";
import { itensPermitidos, type Permissoes } from "@/lib/permissoes";
import { EtiquetaVersao } from "./EtiquetaVersao";

export interface BarraInferiorProps {
  /** O que o perfil alcança. Área em sem_acesso some daqui também (ADM-64). */
  permissoes: Permissoes;
}

/**
 * Navegação do celular. Abaixo de 768 px a barra lateral vira esta barra
 * inferior, com Hoje, Negócios, Empresas, Contatos e Mais. Alvos de 44 px.
 */
export function BarraInferior({ permissoes }: BarraInferiorProps) {
  const caminho = usePathname();
  // Trocar de tela fecha a folha. Guardamos o caminho junto do estado e
  // ajustamos durante o render, que é o jeito recomendado pelo React.
  const [folha, setFolha] = useState({ aberta: false, caminho });

  if (folha.caminho !== caminho) setFolha({ aberta: false, caminho });

  const maisAberto = folha.aberta;
  const setMaisAberto = (aberta: boolean) => setFolha({ aberta, caminho });

  /*
    O mesmo filtro da barra lateral. Sem ele o celular ofereceria telas que a
    pessoa não alcança, e o toque cairia na tela de bloqueio: a heurística 5
    manda prevenir o erro, não explicá-lo depois.
  */
  const celular = itensPermitidos(MENU_CELULAR, permissoes);
  const grupos = GRUPOS_MAIS.map((g) => ({
    titulo: g.titulo,
    itens: itensPermitidos(g.itens, permissoes),
  })).filter((g) => g.itens.length > 0);
  const noMais = grupos.flatMap((g) => g.itens);
  const colunas = celular.length + 1;

  const algumNoMais = noMais.some((i) => ehRotaAtiva(i.href, caminho));

  return (
    <>
      {maisAberto ? (
        <FolhaInferior
          titulo="Mais"
          aoFechar={() => setMaisAberto(false)}
          /* A folha "Mais" fica POR BAIXO da barra, que continua visível para
             fechá-la pelo mesmo botão que a abriu. Por isso o padding de baixo
             passa dos 76 px da barra, mais a área segura do aparelho. */
          camada="z-folha-mais"
          className="pb-[calc(90px+env(safe-area-inset-bottom,0px))]"
        >
          {/* Mesmos grupos e mesma ordem da barra lateral. */}
          {grupos.map((grupo, i) => (
            <div
              key={grupo.titulo ?? "inicio"}
              className={cn("flex flex-col gap-1", i > 0 && "mt-2")}
            >
              {grupo.titulo ? (
                <div className="px-3 pb-0.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-texto-suave">
                  {grupo.titulo}
                </div>
              ) : null}

              {grupo.itens.map((item) => {
                const ativo = ehRotaAtiva(item.href, caminho);
                const Icone = item.icone;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={ativo ? "page" : undefined}
                    className={cn(
                      "flex h-toque items-center gap-3 rounded-controle px-3 text-sm no-underline",
                      ativo
                        ? "bg-superficie-2 font-semibold text-texto"
                        : "font-normal text-texto-2",
                    )}
                  >
                    <Icone
                      size={18}
                      strokeWidth={1.8}
                      className={ativo ? "text-acento" : "text-texto-suave"}
                    />
                    {item.rotulo}
                  </Link>
                );
              })}
            </div>
          ))}

          {/* No celular a etiqueta fecha o menu: é o fim da lista, onde
              sobra espaço sem disputar com a navegação. */}
          <EtiquetaVersao className="mt-3 border-t border-linha px-3 pt-3" />
        </FolhaInferior>
      ) : null}

      {/*
        A faixa de gestos do iPhone cobria os últimos pixels da barra, e o alvo
        de 44 px virava menos que isso na prática. O `pb-seguro` fica no <nav>,
        fora da grade, para a altura dos itens não mudar.
      */}
      <nav
        aria-label="Navegação"
        className="fixed inset-x-0 bottom-0 z-barra border-t border-linha bg-superficie/95 pb-seguro backdrop-blur-lg md:hidden"
      >
        <div
          style={{
            gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))`,
          }}
          className="grid h-[76px] px-2 pb-3.5 pt-1.5"
        >
          {celular.map((item) => {
            const ativo = ehRotaAtiva(item.href, caminho);
            const Icone = item.icone;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={ativo ? "page" : undefined}
                className={cn(
                  "flex min-h-[52px] flex-col items-center justify-center gap-1 text-[11px] font-semibold no-underline",
                  ativo ? "text-acento" : "text-texto-suave",
                )}
              >
                <Icone size={22} strokeWidth={1.8} />
                <span className="max-w-full truncate">{item.rotulo}</span>
              </Link>
            );
          })}
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={maisAberto}
            onClick={() => setMaisAberto(!maisAberto)}
            className={cn(
              "flex min-h-[52px] cursor-pointer flex-col items-center justify-center gap-1 border-0 bg-transparent text-[11px] font-semibold",
              maisAberto || algumNoMais ? "text-acento" : "text-texto-suave",
            )}
          >
            <Menu size={22} strokeWidth={1.8} />
            <span>Mais</span>
          </button>
        </div>
      </nav>
    </>
  );
}
