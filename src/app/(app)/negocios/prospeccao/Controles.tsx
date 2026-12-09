"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, TextField } from "@/components/ui";
import { lerRampa, type ConfigProspeccao } from "@/lib/prospeccao";
import {
  desfazerBloqueioAcao,
  registrarBloqueioAcao,
  salvarAjustesAcao,
  salvarMetaAcao,
} from "./acoes";

function Retorno({ erro, aviso }: { erro?: string | null; aviso?: string | null }) {
  if (erro) return <p className="m-0 text-xs text-erro">{erro}</p>;
  if (aviso) return <p className="m-0 text-xs text-sucesso">{aviso}</p>;
  return null;
}

/** A meta do mês, editável: é ela que puxa a conta de trás para frente. */
export function FormularioMeta({ atual, podeEditar }: { atual: number | null; podeEditar: boolean }) {
  const router = useRouter();
  const [valor, setValor] = useState(atual === null ? "" : String(atual));
  const [estado, setEstado] = useState<{ erro?: string; aviso?: string }>({});
  const [ocupado, iniciar] = useTransition();

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(valor);
    iniciar(async () => {
      const r = await salvarMetaAcao(Number.isFinite(n) ? Math.round(n) : -1);
      setEstado(r);
      if (!r.erro) router.refresh();
    });
  }

  return (
    <form onSubmit={salvar} className="flex flex-wrap items-end gap-2">
      <TextField
        rotulo="Meta do mês: Ganhos (clínicas passadas à Cromatic)"
        type="number"
        min={0}
        max={1000}
        inputMode="numeric"
        value={valor}
        onChange={(e) => setValor(e.target.value)}
        disabled={!podeEditar || ocupado}
        className="w-[260px]"
      />
      {podeEditar ? (
        <Button type="submit" variante="primario" disabled={ocupado || valor === ""}>
          {ocupado ? "Salvando…" : "Salvar meta"}
        </Button>
      ) : null}
      <div className="basis-full">
        <Retorno {...estado} />
      </div>
    </form>
  );
}

/** "O Instagram bloqueou hoje": registra e corta a meta por alguns dias. */
export function BotaoBloqueio({
  podeEditar,
  bloqueioDeHojeId,
}: {
  podeEditar: boolean;
  bloqueioDeHojeId: string | null;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [obs, setObs] = useState("");
  const [estado, setEstado] = useState<{ erro?: string; aviso?: string }>({});
  const [ocupado, iniciar] = useTransition();
  if (!podeEditar) return null;

  if (bloqueioDeHojeId) {
    return (
      <div className="flex flex-col gap-1.5">
        <Button
          variante="fantasma"
          disabled={ocupado}
          onClick={() =>
            iniciar(async () => {
              const r = await desfazerBloqueioAcao(bloqueioDeHojeId);
              setEstado(r);
              if (!r.erro) router.refresh();
            })
          }
        >
          Desfazer o bloqueio de hoje
        </Button>
        <Retorno {...estado} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {aberto ? (
        <div className="flex flex-wrap items-end gap-2">
          <TextField
            rotulo="O que aconteceu (opcional)"
            placeholder="Ex.: bloqueou seguir depois de 32"
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            className="min-w-[240px] flex-1"
          />
          <Button
            variante="perigo"
            disabled={ocupado}
            onClick={() =>
              iniciar(async () => {
                const r = await registrarBloqueioAcao(obs);
                setEstado(r);
                if (!r.erro) {
                  setAberto(false);
                  setObs("");
                  router.refresh();
                }
              })
            }
          >
            Registrar bloqueio
          </Button>
          <Button variante="fantasma" onClick={() => setAberto(false)}>
            Cancelar
          </Button>
        </div>
      ) : (
        <Button variante="perigo" onClick={() => setAberto(true)}>
          O Instagram bloqueou hoje
        </Button>
      )}
      <Retorno {...estado} />
    </div>
  );
}

const DIAS = [
  { n: 1, r: "Seg" },
  { n: 2, r: "Ter" },
  { n: 3, r: "Qua" },
  { n: 4, r: "Qui" },
  { n: 5, r: "Sex" },
  { n: 6, r: "Sáb" },
  { n: 0, r: "Dom" },
];

const SELECT =
  "h-[38px] rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

/** Ajustes do placar: conta do Instagram, rampa, teto e o que conta como qualificada. */
export function Ajustes({
  config,
  etapas,
  podeEditar,
}: {
  config: ConfigProspeccao;
  etapas: string[];
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [inicio, setInicio] = useState(config.inicioConta);
  const [rampa, setRampa] = useState(config.rampaSeguidas.join(", "));
  const [teto, setTeto] = useState(String(config.tetoDirects));
  const [qualificada, setQualificada] = useState(config.etapaQualificada);
  const [dias, setDias] = useState<number[]>(config.diasProspeccao);
  const [estado, setEstado] = useState<{ erro?: string; aviso?: string }>({});
  const [ocupado, iniciar] = useTransition();
  const rampaLida = lerRampa(rampa);

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!rampaLida) {
      setEstado({ erro: "Escreva a rampa como números separados por vírgula, um por semana." });
      return;
    }
    iniciar(async () => {
      const r = await salvarAjustesAcao({
        inicioConta: inicio,
        rampaSeguidas: rampaLida,
        tetoDirects: Math.round(Number(teto)),
        etapaQualificada: qualificada,
        diasProspeccao: dias,
      });
      setEstado(r);
      if (!r.erro) router.refresh();
    });
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          rotulo="A conta começou a seguir em"
          type="date"
          value={inicio}
          onChange={(e) => setInicio(e.target.value)}
          disabled={!podeEditar}
          ajuda="É a semana 1 da rampa."
        />
        <TextField
          rotulo="Rampa de seguidas por dia, uma por semana"
          value={rampa}
          onChange={(e) => setRampa(e.target.value)}
          disabled={!podeEditar}
          erro={rampa && !rampaLida ? "Use só números separados por vírgula." : undefined}
          ajuda="A última vale dali em diante. Ex.: 25, 25, 40, 40, 60, 60, 80, 100"
        />
        <TextField
          rotulo="Teto de primeiras mensagens por dia"
          type="number"
          min={1}
          max={500}
          value={teto}
          onChange={(e) => setTeto(e.target.value)}
          disabled={!podeEditar}
          ajuda="Directs novos por perfil. A nota do processo fala em 20 a 40."
        />
        <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
          Oportunidade qualificada é quem entra em
          <select
            className={SELECT}
            value={qualificada}
            onChange={(e) => setQualificada(e.target.value)}
            disabled={!podeEditar}
          >
            {etapas.map((nome) => (
              <option key={nome} value={nome}>
                {nome}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="m-0 flex flex-wrap items-center gap-2 border-0 p-0" disabled={!podeEditar}>
        <legend className="mb-1.5 text-[12.5px] text-texto-suave">Dias de prospecção</legend>
        {DIAS.map((d) => {
          const marcado = dias.includes(d.n);
          return (
            <label
              key={d.n}
              className={`flex h-9 min-w-11 cursor-pointer items-center justify-center rounded-controle border px-2 text-[13px] ${
                marcado ? "border-acento bg-acento-fundo text-texto" : "border-linha text-texto-suave"
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={marcado}
                onChange={() => setDias(marcado ? dias.filter((x) => x !== d.n) : [...dias, d.n])}
              />
              {d.r}
            </label>
          );
        })}
      </fieldset>
      {podeEditar ? (
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={ocupado}>
            {ocupado ? "Salvando…" : "Salvar ajustes"}
          </Button>
          <Retorno {...estado} />
        </div>
      ) : null}
    </form>
  );
}
