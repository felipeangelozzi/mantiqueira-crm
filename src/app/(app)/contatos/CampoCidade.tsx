"use client";

import { useState } from "react";
import { CIDADES_DA_CARTEIRA } from "@/lib/carteiraCidades";
import { agruparCidades, cidadeDaCarteira, rotuloDaCidade } from "@/lib/seletorCidades";

const GRUPOS = agruparCidades(CIDADES_DA_CARTEIRA).map((g) => ({
  ...g,
  cidades: [...g.cidades].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
}));

const OUTRA = "__outra__";

/**
 * Cidade escolhida da lista da carteira, para não haver erro de digitação. A
 * UF vem junto. "Outra cidade" abre os campos livres, para clínica fora da
 * carteira.
 */
export function CampoCidade({
  cidade,
  uf,
  aoMudar,
  classeEntrada,
}: {
  cidade: string;
  uf: string;
  aoMudar: (cidade: string, uf: string) => void;
  classeEntrada: string;
}) {
  const atual = cidadeDaCarteira(cidade, uf);
  const [livre, setLivre] = useState(!atual && !!cidade.trim());
  const valor = livre ? OUTRA : atual ? rotuloDaCidade(atual) : "";

  function escolher(v: string) {
    if (v === OUTRA) {
      setLivre(true);
      aoMudar("", "");
      return;
    }
    setLivre(false);
    const achada = CIDADES_DA_CARTEIRA.find((c) => rotuloDaCidade(c) === v);
    aoMudar(achada?.nome ?? "", achada?.uf ?? "");
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
        Cidade
        <select value={valor} onChange={(e) => escolher(e.target.value)} className={classeEntrada}>
          <option value="">Escolha a cidade</option>
          {GRUPOS.map((g) => (
            <optgroup key={`${g.uf}-${g.microrregiao}`} label={`${g.microrregiao} · ${g.uf}`}>
              {g.cidades.map((c) => (
                <option key={c.codigo} value={rotuloDaCidade(c)}>
                  {rotuloDaCidade(c)}
                </option>
              ))}
            </optgroup>
          ))}
          <option value={OUTRA}>Outra cidade, fora da carteira</option>
        </select>
      </label>

      {livre ? (
        <div className="grid gap-3 md:grid-cols-[1fr_90px]">
          <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
            Nome da cidade
            <input
              value={cidade}
              onChange={(e) => aoMudar(e.target.value, uf)}
              placeholder="Como está no IBGE, com acento"
              className={classeEntrada}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
            UF
            <input
              value={uf}
              onChange={(e) => aoMudar(cidade, e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2))}
              placeholder="MG"
              maxLength={2}
              className={classeEntrada}
            />
          </label>
        </div>
      ) : null}
    </div>
  );
}
