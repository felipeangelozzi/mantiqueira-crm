"use client";

import { SeletorDeOrdem } from "@/components/listas/SeletorDeOrdem";
import { ORDENS_MIDIA, ROTULO_ORDEM_MIDIA, queryDeMidia, type FiltrosMidia, type OrdemMidia } from "@/lib/midias";

/** A ordem da Lista no celular, onde o cabeçalho da tabela não aparece. */
export function SeletorDeOrdemMidia({ filtros }: { filtros: FiltrosMidia }) {
  return (
    <SeletorDeOrdem
      opcoes={ORDENS_MIDIA.map((chave) => ({ chave, rotulo: ROTULO_ORDEM_MIDIA[chave] }))}
      ordemAtual={filtros.ordem}
      decrescente={filtros.decrescente}
      href={(ordem, decrescente) =>
        `/midias${queryDeMidia({ ...filtros, ordem: ordem as OrdemMidia, decrescente, pagina: 1 })}`
      }
    />
  );
}
