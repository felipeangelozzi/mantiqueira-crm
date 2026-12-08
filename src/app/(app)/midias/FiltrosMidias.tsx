"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ETAPAS_MIDIA, ETAPA_MIDIA, FORMATOS_MIDIA, FORMATO_MIDIA } from "@/lib/rotulos";
import { contarFiltrosMidia, queryDeMidia, type CanalMidia, type FiltrosMidia, type PilarMidia } from "@/lib/midias";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

/**
 * Filtros das três visões. Ficam na URL: o link é compartilhável e o
 * Excel leva o que está filtrado. No celular, abrem num bloco recolhível.
 */
export function FiltrosMidias({
  filtros,
  canais,
  pilares,
  responsaveis,
}: {
  filtros: FiltrosMidia;
  canais: CanalMidia[];
  pilares: PilarMidia[];
  responsaveis: { id: string; nome: string }[];
}) {
  const router = useRouter();
  const caminho = usePathname();
  const [, iniciar] = useTransition();
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState(filtros.busca);
  const quantos = contarFiltrosMidia(filtros);

  function ir(mudanca: Partial<FiltrosMidia>) {
    iniciar(() => router.replace(`${caminho}${queryDeMidia({ ...filtros, ...mudanca, pagina: 1 })}`));
  }

  return (
    <section aria-label="Filtros das mídias" className="flex flex-col gap-2">
      <div className="flex gap-2 md:hidden">
        <Button onClick={() => setAberto((a) => !a)} tamanho="toque" aria-expanded={aberto}>
          Filtros{quantos ? ` (${quantos})` : ""}
        </Button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ir({ busca: busca.trim() });
        }}
        className={cn(
          "grid grid-cols-1 gap-2 md:grid md:grid-cols-6",
          aberto ? "grid" : "hidden",
        )}
      >
        <input
          aria-label="Buscar pelo título"
          placeholder="Buscar pelo título"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          onBlur={() => busca.trim() !== filtros.busca && ir({ busca: busca.trim() })}
          className={ENTRADA}
        />
        <select aria-label="Canal" value={filtros.canal} onChange={(e) => ir({ canal: e.target.value })} className={ENTRADA}>
          <option value="">Todos os canais</option>
          {canais.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
              {c.ativo ? "" : " (inativo)"}
            </option>
          ))}
        </select>
        <select aria-label="Pilar" value={filtros.pilar} onChange={(e) => ir({ pilar: e.target.value })} className={ENTRADA}>
          <option value="">Todos os pilares</option>
          {pilares.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
              {p.ativo ? "" : " (inativo)"}
            </option>
          ))}
        </select>
        <select
          aria-label="Formato"
          value={filtros.formato}
          onChange={(e) => ir({ formato: e.target.value as FiltrosMidia["formato"] })}
          className={ENTRADA}
        >
          <option value="">Todos os formatos</option>
          {FORMATOS_MIDIA.map((f) => (
            <option key={f} value={f}>
              {FORMATO_MIDIA[f]}
            </option>
          ))}
        </select>
        <select
          aria-label="Etapa"
          value={filtros.etapa}
          onChange={(e) => ir({ etapa: e.target.value as FiltrosMidia["etapa"] })}
          className={ENTRADA}
        >
          <option value="">Todas as etapas</option>
          {ETAPAS_MIDIA.map((e) => (
            <option key={e} value={e}>
              {ETAPA_MIDIA[e]}
            </option>
          ))}
        </select>
        <select
          aria-label="Responsável"
          value={filtros.responsavel}
          onChange={(e) => ir({ responsavel: e.target.value })}
          className={ENTRADA}
        >
          <option value="">Todos os responsáveis</option>
          {responsaveis.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nome}
            </option>
          ))}
        </select>
      </form>
      {filtros.visao === "lista" || quantos ? (
        <div className={cn("flex flex-wrap items-center gap-3 text-[12.5px] text-texto-suave", !aberto && "max-md:hidden")}>
          {filtros.visao === "lista" ? (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={filtros.inativas}
                onChange={(e) => ir({ inativas: e.target.checked })}
                className="accent-[var(--acento)]"
              />
              Mostrar inativas
            </label>
          ) : null}
          {quantos ? (
            <button
              type="button"
              onClick={() => {
                setBusca("");
                ir({ canal: "", pilar: "", formato: "", etapa: "", responsavel: "", busca: "", inativas: false });
              }}
              className="text-acento underline-offset-4 hover:underline"
            >
              Limpar filtros
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
