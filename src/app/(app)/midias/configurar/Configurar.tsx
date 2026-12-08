"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Card, Switch, TextField } from "@/components/ui";
import { cn } from "@/lib/cn";
import { FORMATOS_MIDIA, FORMATO_MIDIA } from "@/lib/rotulos";
import { DIAS_DA_SEMANA, type CanalMidia, type MetaMidia, type PilarMidia } from "@/lib/midias";
import { salvarCanalAcao, salvarMetaAcao, salvarPilarAcao, type EstadoMidia } from "../acoes";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

/** Cores curtas para escolher (lei de Hick). A cor nunca é o único sinal. */
const CORES = ["#F4A259", "#8B8AD6", "#5FB49C", "#C2559B", "#E8735A", "#7B5BC7", "#4B4A8F", "#4FA3D9", "#9AA0A6"];

function useAcao() {
  const router = useRouter();
  const [estado, setEstado] = useState<EstadoMidia>({});
  const [ocupado, iniciar] = useTransition();
  function rodar(acao: () => Promise<EstadoMidia>, depois?: () => void) {
    iniciar(async () => {
      const r = await acao();
      setEstado(r);
      if (!r.erro) {
        depois?.();
        router.refresh();
      }
    });
  }
  return { estado, ocupado, rodar };
}

function Retorno({ estado }: { estado: EstadoMidia }) {
  if (estado.erro) return <p role="alert" className="m-0 text-[12.5px] text-erro">{estado.erro}</p>;
  if (estado.aviso) return <p role="status" className="m-0 text-[12.5px] text-sucesso">{estado.aviso}</p>;
  return null;
}

function SeletorDeCor({ valor, aoMudar, rotulo }: { valor: string; aoMudar: (c: string) => void; rotulo: string }) {
  return (
    <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
      <legend className="mb-1.5 text-[12.5px] text-texto-suave">{rotulo}</legend>
      <div className="flex flex-wrap gap-1.5">
        {CORES.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Cor ${c}`}
            aria-pressed={valor.toUpperCase() === c}
            onClick={() => aoMudar(c)}
            className={cn("size-7 rounded-full border-2", valor.toUpperCase() === c ? "border-texto" : "border-transparent")}
            style={{ background: c }}
          />
        ))}
      </div>
    </fieldset>
  );
}

/* --------------------------------------------------------------- Pilares */

export function Pilares({ pilares, podeEditar }: { pilares: PilarMidia[]; podeEditar: boolean }) {
  const [editando, setEditando] = useState<string | "novo" | null>(null);
  const somaPeso = pilares.filter((p) => p.ativo).reduce((s, p) => s + (p.peso ?? 0), 0);
  return (
    <Card
      titulo="Pilares de conteúdo"
      subtitulo={`Cada pauta pertence a um pilar. Peso dos ativos: ${somaPeso}%${somaPeso !== 100 ? " (o manual soma 100%)" : ""}`}
      acao={podeEditar && editando !== "novo" ? <Button icone="mais" onClick={() => setEditando("novo")}>Novo pilar</Button> : null}
    >
      <ul className="m-0 flex list-none flex-col divide-y divide-linha p-0">
        {editando === "novo" ? (
          <li className="py-3"><EditorPilar pilar={null} aoFechar={() => setEditando(null)} /></li>
        ) : null}
        {pilares.map((p) => (
          <li key={p.id} className="py-3">
            {editando === p.id ? (
              <EditorPilar pilar={p} aoFechar={() => setEditando(null)} />
            ) : (
              <div className="flex items-center gap-3">
                <span aria-hidden className="size-3 flex-none rounded-full" style={{ background: p.cor }} />
                <div className="min-w-0 flex-1">
                  <div className={cn("font-semibold", !p.ativo && "text-texto-suave line-through")}>{p.nome}</div>
                  <div className="text-[12px] text-texto-suave">
                    {p.pergunta ?? "Sem pergunta"} · peso {p.peso ?? 0}%{p.ativo ? "" : " · inativo"}
                  </div>
                </div>
                {podeEditar ? <Button variante="fantasma" onClick={() => setEditando(p.id)}>Editar</Button> : null}
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function EditorPilar({ pilar, aoFechar }: { pilar: PilarMidia | null; aoFechar: () => void }) {
  const [nome, setNome] = useState(pilar?.nome ?? "");
  const [pergunta, setPergunta] = useState(pilar?.pergunta ?? "");
  const [cor, setCor] = useState(pilar?.cor ?? CORES[0]);
  const [peso, setPeso] = useState(pilar?.peso == null ? "" : String(pilar.peso));
  const [ordem, setOrdem] = useState(String(pilar?.ordem ?? 100));
  const [ativo, setAtivo] = useState(pilar?.ativo ?? true);
  const { estado, ocupado, rodar } = useAcao();
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-2">
        <TextField rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} autoFocus />
        <TextField rotulo="Pergunta da clínica" value={pergunta} onChange={(e) => setPergunta(e.target.value)} />
        <TextField rotulo="Peso no mês (%)" inputMode="numeric" value={peso} onChange={(e) => setPeso(e.target.value)} />
        <TextField rotulo="Ordem" inputMode="numeric" value={ordem} onChange={(e) => setOrdem(e.target.value)} />
      </div>
      <SeletorDeCor rotulo="Cor no calendário" valor={cor} aoMudar={setCor} />
      <Switch texto={"Ativo"} ligado={ativo} onChange={setAtivo} />
      <Retorno estado={estado} />
      <div className="flex gap-2">
        <Button
          variante="primario"
          disabled={ocupado}
          onClick={() =>
            rodar(
              () =>
                salvarPilarAcao(pilar?.id ?? null, {
                  nome,
                  pergunta,
                  cor,
                  peso: peso.trim() === "" ? null : Number(peso),
                  ordem: Number(ordem) || 100,
                  ativo,
                }),
              aoFechar,
            )
          }
        >
          Salvar
        </Button>
        <Button variante="fantasma" onClick={aoFechar}>Cancelar</Button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Canais */

export function Canais({
  canais,
  pilares,
  metas,
  podeEditar,
}: {
  canais: CanalMidia[];
  pilares: PilarMidia[];
  metas: MetaMidia[];
  podeEditar: boolean;
}) {
  const [novo, setNovo] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      {canais.map((c) => (
        <EditorCanal
          key={c.id}
          canal={c}
          pilares={pilares}
          metas={metas.filter((m) => m.canalId === c.id)}
          podeEditar={podeEditar}
        />
      ))}
      {novo ? (
        <EditorCanal canal={null} pilares={pilares} metas={[]} podeEditar={podeEditar} aoFechar={() => setNovo(false)} />
      ) : podeEditar ? (
        <Button icone="mais" onClick={() => setNovo(true)} className="self-start">
          Novo canal
        </Button>
      ) : null}
    </div>
  );
}

function EditorCanal({
  canal,
  pilares,
  metas,
  podeEditar,
  aoFechar,
}: {
  canal: CanalMidia | null;
  pilares: PilarMidia[];
  metas: MetaMidia[];
  podeEditar: boolean;
  aoFechar?: () => void;
}) {
  const [nome, setNome] = useState(canal?.nome ?? "");
  const [cor, setCor] = useState(canal?.cor ?? CORES[3]);
  const [ativo, setAtivo] = useState(canal?.ativo ?? true);
  const [checklist, setChecklist] = useState((canal?.checklist ?? []).join("\n"));
  const [rotacao, setRotacao] = useState<string[]>(canal?.rotacaoPilares ?? []);
  const [adicionar, setAdicionar] = useState(pilares.find((p) => p.ativo)?.id ?? "");
  const { estado, ocupado, rodar } = useAcao();
  const nomeDoPilar = (id: string) => pilares.find((p) => p.id === id)?.nome ?? "Pilar removido";

  function mover(i: number, direcao: -1 | 1) {
    const j = i + direcao;
    if (j < 0 || j >= rotacao.length) return;
    const nova = [...rotacao];
    [nova[i], nova[j]] = [nova[j], nova[i]];
    setRotacao(nova);
  }

  return (
    <Card titulo={canal ? canal.nome : "Novo canal"} subtitulo={canal ? (canal.ativo ? "Ativo" : "Inativo") : "Ex.: LinkedIn, WhatsApp, anúncios"}>
      <fieldset disabled={!podeEditar || ocupado} className="m-0 flex flex-col gap-4 border-0 p-0">
        <div className="grid gap-3 md:grid-cols-2">
          <TextField rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} />
          <div className="flex items-end">
            <Switch texto={"Ativo"} ligado={ativo} onChange={setAtivo} />
          </div>
        </div>
        <SeletorDeCor rotulo="Cor" valor={cor} aoMudar={setCor} />
        <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
          Checklist antes de publicar (um item por linha)
          <textarea
            rows={6}
            value={checklist}
            onChange={(e) => setChecklist(e.target.value)}
            className="w-full rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento"
          />
          <span className="text-xs">Renomear um item desmarca ele nas pautas que já tinham marcado.</span>
        </label>
        <div className="flex flex-col gap-2">
          <span className="text-[12.5px] text-texto-suave">
            Rodízio de pilares, nos formatos marcados com rodízio. Pode repetir pilar.
          </span>
          <ol className="m-0 flex list-decimal flex-col gap-1 pl-5">
            {rotacao.map((id, i) => (
              <li key={`${id}-${i}`} className="text-[13px]">
                <span className="inline-flex items-center gap-2">
                  {nomeDoPilar(id)}
                  <button type="button" aria-label="Subir" onClick={() => mover(i, -1)} className="px-1 text-texto-suave">↑</button>
                  <button type="button" aria-label="Descer" onClick={() => mover(i, 1)} className="px-1 text-texto-suave">↓</button>
                  <button type="button" aria-label="Tirar do rodízio" onClick={() => setRotacao(rotacao.filter((_, k) => k !== i))} className="px-1 text-erro">×</button>
                </span>
              </li>
            ))}
          </ol>
          <div className="flex gap-2">
            <select value={adicionar} onChange={(e) => setAdicionar(e.target.value)} className={cn(ENTRADA, "max-w-xs")} aria-label="Pilar para o rodízio">
              {pilares.filter((p) => p.ativo).map((p) => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </select>
            <Button onClick={() => adicionar && setRotacao([...rotacao, adicionar])}>Adicionar</Button>
          </div>
        </div>
        <Retorno estado={estado} />
        <div className="flex gap-2">
          <Button
            variante="primario"
            onClick={() =>
              rodar(
                () =>
                  salvarCanalAcao(canal?.id ?? null, {
                    nome,
                    cor,
                    ativo,
                    checklist: checklist.split("\n"),
                    rotacaoPilares: rotacao,
                    ordem: canal?.ordem ?? 100,
                  }),
                aoFechar,
              )
            }
          >
            Salvar canal
          </Button>
          {aoFechar ? <Button variante="fantasma" onClick={aoFechar}>Cancelar</Button> : null}
        </div>
      </fieldset>

      {canal ? (
        <div className="mt-5 flex flex-col gap-3 border-t border-linha pt-4">
          <h3 className="m-0 text-[14px] font-semibold">Ritmo por formato</h3>
          <p className="m-0 text-[12.5px] text-texto-suave">
            A meta de cada semana e os dias que o Planejar período preenche. Formato sem meta não entra no ritmo.
          </p>
          {FORMATOS_MIDIA.map((f) => (
            <EditorMeta key={f} canalId={canal.id} formato={f} meta={metas.find((m) => m.formato === f) ?? null} podeEditar={podeEditar} />
          ))}
        </div>
      ) : null}
    </Card>
  );
}

function EditorMeta({
  canalId,
  formato,
  meta,
  podeEditar,
}: {
  canalId: string;
  formato: (typeof FORMATOS_MIDIA)[number];
  meta: MetaMidia | null;
  podeEditar: boolean;
}) {
  const [porSemana, setPorSemana] = useState(String(meta?.porSemana ?? 1));
  const [dias, setDias] = useState<number[]>(meta?.diasSemana ?? []);
  const [hora, setHora] = useState(meta?.hora ?? "11:30");
  const [rodizio, setRodizio] = useState(meta?.segueRotacao ?? false);
  const [ativo, setAtivo] = useState(meta?.ativo ?? false);
  const { estado, ocupado, rodar } = useAcao();

  return (
    <fieldset disabled={!podeEditar || ocupado} className="m-0 flex flex-col gap-2 rounded-card border border-linha p-3">
      <div className="flex flex-wrap items-center gap-3">
        <Switch texto={FORMATO_MIDIA[formato]} ligado={ativo} onChange={setAtivo} />
        {ativo ? (
          <>
            <label className="flex items-center gap-2 text-[12.5px] text-texto-suave">
              Por semana
              <input inputMode="numeric" value={porSemana} onChange={(e) => setPorSemana(e.target.value)} className={cn(ENTRADA, "w-16")} />
            </label>
            <label className="flex items-center gap-2 text-[12.5px] text-texto-suave">
              Horário
              <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} className={cn(ENTRADA, "w-28")} />
            </label>
            <label className="flex items-center gap-2 text-[12.5px] text-texto-suave">
              <input type="checkbox" checked={rodizio} onChange={(e) => setRodizio(e.target.checked)} className="accent-[var(--acento)]" />
              Segue o rodízio de pilares
            </label>
          </>
        ) : null}
      </div>
      {ativo ? (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`Dias de ${FORMATO_MIDIA[formato]}`}>
          {DIAS_DA_SEMANA.map(([n, rotulo]) => (
            <button
              key={n}
              type="button"
              aria-pressed={dias.includes(n)}
              onClick={() => setDias(dias.includes(n) ? dias.filter((d) => d !== n) : [...dias, n])}
              className={cn(
                "h-8 min-w-11 rounded-full border px-2 text-[12.5px] font-semibold",
                dias.includes(n) ? "border-acento bg-tag-fundo text-tag-texto" : "border-linha text-texto-suave",
              )}
            >
              {rotulo}
            </button>
          ))}
        </div>
      ) : null}
      <div className="flex items-center gap-3">
        {ativo || meta ? (
          <Button
            onClick={() =>
              rodar(() =>
                salvarMetaAcao(meta?.id ?? null, {
                  canalId,
                  formato,
                  porSemana: Number(porSemana),
                  diasSemana: dias,
                  hora,
                  segueRotacao: rodizio,
                  ativo,
                }),
              )
            }
          >
            Salvar ritmo
          </Button>
        ) : null}
        <Retorno estado={estado} />
      </div>
    </fieldset>
  );
}
