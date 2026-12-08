"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Menu } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ETAPAS_MIDIA, ETAPA_MIDIA, type EtapaMidia } from "@/lib/rotulos";
import type { PautaMidia } from "@/lib/midias";
import { CartaoPauta } from "./CartaoPauta";
import { moverEtapaAcao } from "./acoes";

/**
 * Kanban de produção: Ideia, Roteiro, Design, Revisão, Agendado, Publicado.
 * Arrastar muda a etapa na hora e volta se o banco recusar (por exemplo,
 * Agendado sem data). No celular, uma aba por etapa e "Mover para".
 */
export function Producao({ pautas, podeEditar }: { pautas: PautaMidia[]; podeEditar: boolean }) {
  const router = useRouter();
  const [, iniciar] = useTransition();
  const [movidas, setMovidas] = useState<Record<string, EtapaMidia>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<EtapaMidia | null>(null);
  const [aba, setAba] = useState<EtapaMidia>("ideia");

  const colunas = useMemo(() => {
    const mapa = Object.fromEntries(ETAPAS_MIDIA.map((e) => [e, [] as PautaMidia[]])) as Record<EtapaMidia, PautaMidia[]>;
    for (const p of pautas) mapa[movidas[p.id] ?? p.etapa].push(p);
    return mapa;
  }, [pautas, movidas]);

  function mover(id: string, etapa: EtapaMidia) {
    const pauta = pautas.find((p) => p.id === id);
    if (!pauta || (movidas[id] ?? pauta.etapa) === etapa) return;
    setErro(null);
    setMovidas((m) => ({ ...m, [id]: etapa }));
    iniciar(async () => {
      const r = await moverEtapaAcao(id, etapa);
      setMovidas((m) => {
        const resto = { ...m };
        delete resto[id];
        return resto;
      });
      if (r.erro) setErro(r.erro);
      else router.refresh();
    });
  }

  return (
    <section aria-label="Produção" className="flex flex-col gap-3">
      {erro ? (
        <p role="alert" className="rounded-card border border-erro bg-erro-fundo px-3.5 py-2.5 text-[12.5px] text-erro">
          {erro}
        </p>
      ) : null}

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:hidden">
        {ETAPAS_MIDIA.map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => setAba(e)}
            aria-pressed={aba === e}
            className={cn(
              "h-9 flex-none rounded-full border px-3 text-[12.5px] font-semibold",
              aba === e ? "border-acento bg-tag-fundo text-tag-texto" : "border-linha text-texto-suave",
            )}
          >
            {ETAPA_MIDIA[e]} <span className="font-normal tabular-nums">{colunas[e].length}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2 md:hidden">
        {colunas[aba].length ? (
          colunas[aba].map((p) => (
            <div key={p.id} className="flex flex-col gap-1">
              <CartaoPauta pauta={p} mostrarEtapa={false} />
              {podeEditar ? (
                <Menu
                  titulo="Mover para"
                  gatilho={(props) => (
                    <button {...props} type="button" className="h-11 self-start rounded-controle px-2 text-[12.5px] font-semibold text-acento">
                      Mover para
                    </button>
                  )}
                  itens={ETAPAS_MIDIA.filter((e) => e !== p.etapa).map((e) => ({
                    chave: e,
                    conteudo: ETAPA_MIDIA[e],
                    aoEscolher: () => mover(p.id, e),
                  }))}
                />
              ) : null}
            </div>
          ))
        ) : (
          <p className="py-6 text-center text-[12.5px] text-texto-suave">Nenhuma pauta em {ETAPA_MIDIA[aba]}</p>
        )}
      </div>

      <div className="hidden gap-3 overflow-x-auto pb-2 md:flex" aria-label="Kanban de produção">
        {ETAPAS_MIDIA.map((etapa) => (
          <section
            key={etapa}
            aria-label={ETAPA_MIDIA[etapa]}
            onDragOver={(e) => {
              if (!podeEditar) return;
              e.preventDefault();
              setAlvo(etapa);
            }}
            onDragLeave={() => setAlvo((a) => (a === etapa ? null : a))}
            onDrop={(e) => {
              if (!podeEditar) return;
              e.preventDefault();
              setAlvo(null);
              const id = e.dataTransfer.getData("text/plain") || arrastando;
              if (id) mover(id, etapa);
            }}
            className={cn(
              "flex w-[260px] flex-none flex-col rounded-card border bg-fundo",
              alvo === etapa ? "border-acento" : "border-linha",
            )}
          >
            <header className="flex items-center justify-between border-b border-linha px-3 py-2.5">
              <h3 className="m-0 text-[12.5px] font-semibold">{ETAPA_MIDIA[etapa]}</h3>
              <span className="rounded-full border border-linha px-2 text-[12px] tabular-nums text-texto-2">
                {colunas[etapa].length}
              </span>
            </header>
            <div className="flex max-h-[66dvh] flex-col gap-2 overflow-y-auto p-2">
              {colunas[etapa].length === 0 ? (
                <p className="px-2 py-6 text-center text-[12.5px] text-texto-suave">Nenhuma pauta</p>
              ) : null}
              {colunas[etapa].map((p) => (
                <CartaoPauta
                  key={p.id}
                  pauta={p}
                  mostrarEtapa={false}
                  arrastavel={podeEditar}
                  arrastando={arrastando === p.id}
                  aoComecar={() => setArrastando(p.id)}
                  aoTerminar={() => setArrastando(null)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
