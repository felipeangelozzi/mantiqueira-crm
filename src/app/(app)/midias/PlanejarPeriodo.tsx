"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { fimDoMes, inicioDoMes, somarMeses, type CanalMidia } from "@/lib/midias";
import { planejarAcao } from "./acoes";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

/**
 * Cria as pautas do ritmo num período, em Ideia, com o pilar da vez. Antes
 * de criar, a tela mostra quantas vão nascer (prevenção de erros: é criação
 * em massa). Planejar de novo não duplica o dia.
 */
export function PlanejarPeriodo({ canais, diaInicial }: { canais: CanalMidia[]; diaInicial: string }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const proximoMes = somarMeses(diaInicial, 1);
  const [canal, setCanal] = useState(canais[0]?.id ?? "");
  const [inicio, setInicio] = useState(inicioDoMes(proximoMes));
  const [fim, setFim] = useState(fimDoMes(proximoMes));
  const [previa, setPrevia] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();

  function conferir(c = canal, i = inicio, f = fim) {
    setPrevia(null);
    setErro(null);
    iniciar(async () => {
      const r = await planejarAcao(c, i, f, true);
      if (r.erro) setErro(r.erro);
      else setPrevia(r.quantas ?? 0);
    });
  }

  function criar() {
    iniciar(async () => {
      const r = await planejarAcao(canal, inicio, fim, false);
      if (r.erro) {
        setErro(r.erro);
        return;
      }
      setAberto(false);
      router.push(`/midias?dia=${inicio}`);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        onClick={() => {
          setAberto(true);
          conferir();
        }}
      >
        Planejar período
      </Button>
      {aberto ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Planejar período"
          className="fixed inset-0 z-modal flex items-end justify-center overflow-y-auto bg-espaco-profundo/70 p-0 md:items-center md:p-6"
          onKeyDown={(e) => e.key === "Escape" && setAberto(false)}
        >
          <div className="flex max-h-full w-full max-w-[480px] flex-col overflow-y-auto rounded-t-painel border border-linha bg-superficie md:rounded-painel">
            <header className="border-b border-linha px-5 py-4">
              <h2 className="m-0 text-[17px] font-semibold">Planejar período</h2>
              <p className="mt-1 text-[12.5px] text-texto-suave">
                Cria as pautas em Ideia nos dias do ritmo de cada formato, com o pilar da vez no rodízio. Dia que já tem pauta do formato fica como está.
              </p>
            </header>
            <div className="flex flex-col gap-4 px-5 py-4">
              <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
                Canal
                <select
                  value={canal}
                  onChange={(e) => {
                    setCanal(e.target.value);
                    conferir(e.target.value);
                  }}
                  className={ENTRADA}
                >
                  {canais.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
                  De
                  <input
                    type="date"
                    value={inicio}
                    onChange={(e) => {
                      setInicio(e.target.value);
                      conferir(canal, e.target.value, fim);
                    }}
                    className={ENTRADA}
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
                  Até
                  <input
                    type="date"
                    value={fim}
                    onChange={(e) => {
                      setFim(e.target.value);
                      conferir(canal, inicio, e.target.value);
                    }}
                    className={ENTRADA}
                  />
                </label>
              </div>
              <p className="m-0 text-[13px]" aria-live="polite">
                {ocupado && previa === null
                  ? "Conferindo…"
                  : previa === null
                    ? ""
                    : previa === 0
                      ? "Nada a criar: o período já tem as pautas do ritmo."
                      : `Vão nascer ${previa} pauta${previa === 1 ? "" : "s"} em Ideia.`}
              </p>
              {erro ? (
                <p role="alert" className="m-0 text-[12.5px] text-erro">
                  {erro}
                </p>
              ) : null}
            </div>
            <footer className="flex justify-end gap-2 border-t border-linha px-5 py-3 pb-seguro">
              <Button variante="fantasma" onClick={() => setAberto(false)}>
                Cancelar
              </Button>
              <Button variante="primario" onClick={criar} disabled={ocupado || !previa}>
                {previa ? `Criar ${previa} pautas` : "Criar pautas"}
              </Button>
            </footer>
          </div>
        </div>
      ) : null}
    </>
  );
}
