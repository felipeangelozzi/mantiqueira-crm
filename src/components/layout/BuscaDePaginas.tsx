"use client";

import { useRouter, usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Icone } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  EVENTO_BUSCA,
  comTeclaDeComando,
  guardarRecente,
  lerRecentes,
} from "@/lib/busca";
import {
  agruparPaginas,
  buscarPaginas,
  paginaDoHref,
  PAGINAS,
  type PaginaBuscavel,
} from "@/lib/navegacao";
import { paginasPermitidas, type Permissoes } from "@/lib/permissoes";

export interface BuscaDePaginasProps {
  /** A busca só oferece tela que abre (ADM-64, heurística 5). */
  permissoes: Permissoes;
}

/**
 * Busca de páginas, o Ctrl+K. Mora uma vez só no layout e escuta o evento
 * `orbita:buscar`, que o campo da barra lateral e a lupa do celular disparam.
 *
 * Só páginas, por enquanto: achar registro (empresa, contato, negócio) fica
 * para depois, e cada consulta já tem a própria busca
 * (BIBLIA.md, seção 10, decisão de 15/10/2026).
 */
export function BuscaDePaginas({ permissoes }: BuscaDePaginasProps) {
  const router = useRouter();
  const caminho = usePathname();
  const [aberta, setAberta] = useState(false);
  const [termo, setTermo] = useState("");
  const [escolhido, setEscolhido] = useState(0);
  const [recentes, setRecentes] = useState<string[]>([]);

  const campo = useRef<HTMLInputElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  // Para onde o foco volta ao fechar, como manda a heurística 3.
  const focoAnterior = useRef<HTMLElement | null>(null);

  // Cada tela aberta entra na lista de recentes do navegador.
  useEffect(() => {
    if (paginaDoHref(caminho)) guardarRecente(caminho);
  }, [caminho]);

  const abrir = useCallback(() => {
    focoAnterior.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setRecentes(lerRecentes());
    setTermo("");
    setEscolhido(0);
    setAberta(true);
  }, []);

  const fechar = useCallback(() => {
    setAberta(false);
    focoAnterior.current?.focus();
  }, []);

  // Ctrl+K de qualquer tela, inclusive com o foco num campo de texto: achar a
  // tela é mais urgente que o que o navegador faria com o atalho.
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (comTeclaDeComando(e) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (aberta) fechar();
        else abrir();
      }
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberta, abrir, fechar]);

  useEffect(() => {
    window.addEventListener(EVENTO_BUSCA, abrir);
    return () => window.removeEventListener(EVENTO_BUSCA, abrir);
  }, [abrir]);

  useEffect(() => {
    if (aberta) campo.current?.focus();
  }, [aberta]);

  /*
   * Campo vazio mostra "Recentes" e, abaixo, todas as páginas por grupo.
   * Com termo, só o que casa, já ordenado por quanto casa.
   */
  // O que o perfil alcança. Uma tela que a busca ofereceria e não abriria
  // seria erro oferecido de bandeja (heurística 5, prevenção de erros).
  const alcancaveis = useMemo(
    () => paginasPermitidas(PAGINAS, permissoes),
    [permissoes],
  );

  const secoes = useMemo(() => {
    if (termo.trim()) {
      return agruparPaginas(buscarPaginas(termo, alcancaveis));
    }

    const paginasRecentes = recentes
      .map((href) => paginaDoHref(href))
      .filter((p): p is PaginaBuscavel => !!p)
      // Um recente pode ter virado tela sem acesso desde a última visita.
      .filter((p) => alcancaveis.includes(p));

    const resto = agruparPaginas(alcancaveis);
    return paginasRecentes.length
      ? [{ grupo: "Recentes", paginas: paginasRecentes }, ...resto]
      : resto;
  }, [termo, recentes, alcancaveis]);

  // A lista achatada é o que as setas percorrem: o agrupamento é só visual.
  const resultados = useMemo(() => secoes.flatMap((s) => s.paginas), [secoes]);
  const atual = Math.min(escolhido, Math.max(0, resultados.length - 1));

  const ir = useCallback(
    (pagina: PaginaBuscavel | undefined) => {
      if (!pagina) return;
      guardarRecente(pagina.href);
      fechar();

      /**
       * A Demo molPay não é rota do Next: `router.push` daria 404 sem pedir
       * o arquivo ao servidor. Vai por nova aba, como na barra lateral, e o
       * Órbita fica onde estava. Nos recentes ela entra como qualquer outra.
       */
      if (pagina.novaAba) {
        window.open(pagina.href, "_blank", "noopener,noreferrer");
        return;
      }

      router.push(pagina.href);
    },
    [router, fechar],
  );

  function aoTeclarNaCaixa(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      fechar();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setEscolhido((i) => (resultados.length ? (i + 1) % resultados.length : 0));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setEscolhido((i) =>
        resultados.length ? (i - 1 + resultados.length) % resultados.length : 0,
      );
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      ir(resultados[atual]);
      return;
    }
    // Foco preso: Tab circula dentro do modal, em vez de sair para a página.
    if (e.key === "Tab") {
      const focaveis = caixa.current?.querySelectorAll<HTMLElement>(
        'input, button, [href], [tabindex]:not([tabindex="-1"])',
      );
      if (!focaveis?.length) return;
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];

      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro.focus();
      }
    }
  }

  if (!aberta) return null;

  // Numeração contínua entre os grupos, para a seta percorrer a lista toda.
  let indice = -1;

  return (
    <div
      className="fixed inset-0 z-modal-topo flex items-stretch justify-center bg-espaco-profundo/70 p-0 md:items-start md:p-6 md:pt-[12dvh]"
      onKeyDown={aoTeclarNaCaixa}
    >
      <button
        type="button"
        aria-label="Fechar busca"
        onClick={fechar}
        className="absolute inset-0 w-full cursor-default"
      />

      <div
        ref={caixa}
        role="dialog"
        aria-modal="true"
        aria-label="Buscar página"
        className="relative flex max-h-full w-full flex-col overflow-hidden border-linha bg-superficie shadow-flutuante md:max-h-[70dvh] md:w-[min(560px,100%)] md:rounded-painel md:border"
      >
        <div className="flex items-center gap-2.5 border-b border-linha px-4">
          <Search
            size={17}
            strokeWidth={1.8}
            aria-hidden="true"
            className="flex-none text-texto-suave"
          />
          <input
            ref={campo}
            value={termo}
            onChange={(e) => {
              setTermo(e.target.value);
              setEscolhido(0);
            }}
            placeholder="Buscar página"
            aria-label="Buscar página"
            autoComplete="off"
            className="h-[52px] min-w-0 flex-1 border-0 bg-transparent text-[15px] text-texto outline-none placeholder:text-texto-suave"
          />
          <button
            type="button"
            onClick={fechar}
            className="flex-none cursor-pointer rounded-sm border border-linha px-2 py-1 text-[11px] font-semibold text-texto-suave hover:text-texto"
          >
            Esc
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {resultados.length === 0 ? (
            <p className="m-0 px-3 py-8 text-center text-[13px] text-texto-suave">
              Nenhuma página encontrada para “{termo.trim()}”.
            </p>
          ) : (
            secoes.map((secao) => (
              <div key={secao.grupo} className="mb-1.5 last:mb-0">
                <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
                  {secao.grupo}
                </div>
                <ul className="m-0 flex list-none flex-col p-0">
                  {secao.paginas.map((pagina) => {
                    indice += 1;
                    const meu = indice;
                    const ativo = meu === atual;
                    const IconeDaPagina = pagina.icone;

                    return (
                      <li key={`${secao.grupo}-${pagina.href}`}>
                        <button
                          type="button"
                          onClick={() => ir(pagina)}
                          onMouseEnter={() => setEscolhido(meu)}
                          aria-current={ativo ? "true" : undefined}
                          className={cn(
                            "flex w-full cursor-pointer items-center gap-3 rounded-controle px-3 py-2.5 text-left text-sm",
                            ativo ? "bg-superficie-2 text-texto" : "text-texto-2",
                          )}
                        >
                          <IconeDaPagina
                            size={17}
                            strokeWidth={1.8}
                            aria-hidden="true"
                            className={cn(
                              "flex-none",
                              ativo ? "text-acento" : "text-texto-suave",
                            )}
                          />
                          <span className="min-w-0 flex-1 truncate font-semibold">
                            {pagina.rotulo}
                          </span>
                          {pagina.novaAba ? (
                            <Icone
                              nome="externo"
                              tamanho={13}
                              className="flex-none text-texto-suave"
                            />
                          ) : null}
                          <span className="flex-none text-[11.5px] text-texto-suave">
                            {pagina.grupo}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 border-t border-linha px-4 py-2.5 text-[11.5px] text-texto-suave">
          <span>↑↓ navegar</span>
          <span aria-hidden="true">·</span>
          <span>Enter abrir</span>
          <span aria-hidden="true">·</span>
          <span>Esc fechar</span>
        </div>
      </div>
    </div>
  );
}
