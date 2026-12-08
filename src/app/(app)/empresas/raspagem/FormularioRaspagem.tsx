"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { CONSULTAS_MAXIMAS, LIMITE_MAXIMO_POR_CONSULTA, TERMOS_SUGERIDOS, montarConsultas } from "@/lib/raspagem";
import { novaRaspagem } from "./acoes";
import { SeletorDeCidades } from "./SeletorDeCidades";

export function FormularioRaspagem({ desativado, jaRaspadas }: { desativado: boolean; jaRaspadas: string[] }) {
  const router = useRouter();
  const [daCarteira, setDaCarteira] = useState<string[]>([]);
  const [cidades, setCidades] = useState("");
  const [termos, setTermos] = useState<string[]>(TERMOS_SUGERIDOS.slice(0, 3));
  const [extra, setExtra] = useState("");
  const [limite, setLimite] = useState(50);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  const listaCidades = [...daCarteira, ...cidades.split("\n").map((c) => c.trim()).filter(Boolean)];
  const todosTermos = [...termos, ...extra.split(",").map((t) => t.trim()).filter(Boolean)];
  const consultas = montarConsultas(todosTermos, listaCidades);
  const lugares = consultas.length * limite;

  function alternar(t: string) {
    setTermos((atual) => (atual.includes(t) ? atual.filter((x) => x !== t) : [...atual, t]));
  }

  function enviar() {
    setErro(null);
    iniciar(async () => {
      const r = await novaRaspagem({ termos: todosTermos, cidades: listaCidades, limite });
      if (r.erro) setErro(r.erro);
      else if (r.id) router.push(`/empresas/raspagem?id=${r.id}`);
    });
  }

  return (
    <div className="flex flex-col gap-4 text-sm">
      <SeletorDeCidades selecionadas={daCarteira} aoMudar={setDaCarteira} jaRaspadas={jaRaspadas} />

      <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
        Outras cidades, fora da carteira (uma por linha)
        <textarea
          value={cidades}
          onChange={(e) => setCidades(e.target.value)}
          rows={2}
          placeholder={"Cidade, UF"}
          className="rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none placeholder:text-texto-suave focus-visible:outline-2 focus-visible:outline-acento"
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[12.5px] text-texto-suave">Termos de busca</legend>
        {TERMOS_SUGERIDOS.map((t) => (
          <label key={t} className="flex items-center gap-2">
            <input type="checkbox" checked={termos.includes(t)} onChange={() => alternar(t)} className="accent-[var(--acento)]" />
            {t}
          </label>
        ))}
        <input
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
          placeholder="Outros termos, separados por vírgula"
          className="mt-1 h-[38px] rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none placeholder:text-texto-suave"
        />
      </fieldset>

      <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
        Resultados por consulta
        <input
          type="number"
          min={1}
          max={LIMITE_MAXIMO_POR_CONSULTA}
          value={limite}
          onChange={(e) => setLimite(Number(e.target.value) || 1)}
          className="h-[38px] w-28 rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none"
        />
      </label>

      <p className="text-xs text-texto-suave">
        {consultas.length} consulta{consultas.length === 1 ? "" : "s"} · até {lugares.toLocaleString("pt-BR")} lugares.
        O Outscraper dá 500 lugares grátis por mês; depois cobra cerca de US$ 3 por mil.
        {consultas.length > CONSULTAS_MAXIMAS
          ? ` O máximo é ${CONSULTAS_MAXIMAS} consultas por vez (cada cidade conta uma vez por termo): marque menos cidades ou menos termos.`
          : ""}
      </p>

      {erro ? <p className="text-xs text-erro">{erro}</p> : null}

      <Button
        variante="primario"
        icone="enviar"
        onClick={enviar}
        disabled={desativado || pendente || consultas.length === 0 || consultas.length > CONSULTAS_MAXIMAS}
      >
        {pendente ? "Enviando…" : "Raspar"}
      </Button>
    </div>
  );
}
