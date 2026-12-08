"use client";

import { useMemo, useState } from "react";
import { CIDADES_DA_CARTEIRA } from "@/lib/carteiraCidades";
import { agruparCidades, populacaoCurta, rotuloDaCidade } from "@/lib/seletorCidades";

/** Lista das cidades da carteira, por microrregião, para marcar quais raspar. */
export function SeletorDeCidades({
  selecionadas,
  aoMudar,
  jaRaspadas,
}: {
  selecionadas: string[];
  aoMudar: (cidades: string[]) => void;
  jaRaspadas: string[];
}) {
  const [busca, setBusca] = useState("");
  const grupos = useMemo(() => agruparCidades(CIDADES_DA_CARTEIRA, busca), [busca]);
  const marcadas = useMemo(() => new Set(selecionadas), [selecionadas]);
  const raspadas = useMemo(() => new Set(jaRaspadas), [jaRaspadas]);

  function alternar(rotulos: string[], marcar: boolean) {
    const nova = new Set(marcadas);
    for (const r of rotulos) {
      if (marcar) nova.add(r);
      else nova.delete(r);
    }
    aoMudar([...nova]);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-[12.5px] text-texto-suave">
        <span>Cidades da carteira</span>
        <span>
          {selecionadas.length} marcada{selecionadas.length === 1 ? "" : "s"}
          {selecionadas.length > 0 ? (
            <>
              {" · "}
              <button type="button" onClick={() => aoMudar([])} className="underline hover:text-texto">
                limpar
              </button>
            </>
          ) : null}
        </span>
      </div>
      <input
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Buscar cidade ou microrregião"
        aria-label="Buscar cidade ou microrregião"
        className="h-[38px] rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none placeholder:text-texto-suave focus-visible:outline-2 focus-visible:outline-acento"
      />
      <div className="max-h-72 overflow-y-auto rounded-controle border border-linha bg-fundo">
        {grupos.length === 0 ? (
          <p className="px-3 py-3 text-xs text-texto-suave">Nenhuma cidade da carteira com esse nome.</p>
        ) : (
          grupos.map((g) => {
            const rotulos = g.cidades.map(rotuloDaCidade);
            const quantas = rotulos.filter((r) => marcadas.has(r)).length;
            const todas = quantas === rotulos.length;
            return (
              <div key={`${g.uf}-${g.microrregiao}`} className="border-b border-linha last:border-b-0">
                <label className="sticky top-0 z-[1] flex items-center gap-2 bg-superficie px-3 py-1.5 text-[12.5px] font-medium text-texto">
                  <input
                    type="checkbox"
                    checked={todas}
                    ref={(el) => {
                      if (el) el.indeterminate = quantas > 0 && !todas;
                    }}
                    onChange={() => alternar(rotulos, !todas)}
                    className="accent-[var(--acento)]"
                  />
                  <span className="flex-1">
                    {g.microrregiao} · {g.uf}
                  </span>
                  <span className="text-[11.5px] font-normal text-texto-suave">
                    {g.cidades.length} cid. · {populacaoCurta(g.populacao)}
                  </span>
                </label>
                {g.cidades.map((c) => {
                  const r = rotuloDaCidade(c);
                  return (
                    <label key={c.codigo} className="flex items-center gap-2 py-1 pl-8 pr-3 text-[13px] text-texto hover:bg-superficie">
                      <input
                        type="checkbox"
                        checked={marcadas.has(r)}
                        onChange={() => alternar([r], !marcadas.has(r))}
                        className="accent-[var(--acento)]"
                      />
                      <span className="flex-1">{c.nome}</span>
                      {raspadas.has(r) ? (
                        <span className="rounded-full bg-tag-fundo px-1.5 text-[10.5px] text-texto-suave" title="Já entrou numa raspagem recente">
                          raspada
                        </span>
                      ) : null}
                      <span className="w-14 text-right text-[11.5px] tabular-nums text-texto-suave">{populacaoCurta(c.populacao)}</span>
                    </label>
                  );
                })}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
