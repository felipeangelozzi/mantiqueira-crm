"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button, Card, TextField, ViaClaude } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatarDataHora } from "@/lib/datas";
import { ETAPAS_MIDIA, ETAPA_MIDIA, FORMATOS_MIDIA, FORMATO_MIDIA } from "@/lib/rotulos";
import {
  METRICAS_MIDIA,
  problemaDaPauta,
  type CanalMidia,
  type MetaMidia,
  type MetricaMidia,
  type PautaDigitada,
  type PautaMidia,
  type PilarMidia,
} from "@/lib/midias";
import { SelosDaPauta } from "./CartaoPauta";
import { ativarPautaAcao, salvarPautaAcao } from "./acoes";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";
const AREA =
  "w-full rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none placeholder:text-texto-suave focus-visible:outline-2 focus-visible:outline-acento";
const ROTULO = "flex flex-col gap-1.5 text-[12.5px] text-texto-suave";

/**
 * A pauta, para criar e para editar. O checklist vem do canal; os números do
 * post aparecem quando a pauta está em Publicado. O banco confere de novo
 * título, data para agendar e canal e pilar ativos.
 */
export function FormularioPauta({
  pauta,
  inicial,
  canais,
  pilares,
  metas,
  responsaveis,
  pilarSugerido,
  podeEditar,
}: {
  pauta: PautaMidia | null;
  inicial: PautaDigitada;
  canais: CanalMidia[];
  pilares: PilarMidia[];
  metas: MetaMidia[];
  responsaveis: { id: string; nome: string }[];
  /** O pilar da vez no rodízio, para a pauta nova. */
  pilarSugerido: string | null;
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [d, setD] = useState<PautaDigitada>(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirmarInativar, setConfirmarInativar] = useState(false);
  const [ocupado, iniciar] = useTransition();

  const canal = canais.find((c) => c.id === d.canalId);
  const segueRotacao = metas.some((m) => m.canalId === d.canalId && m.formato === d.formato && m.segueRotacao);
  const canaisNoSeletor = canais.filter((c) => c.ativo || c.id === d.canalId);
  const pilaresNoSeletor = pilares.filter((p) => p.ativo || p.id === d.pilarId);
  const checklist = useMemo(() => canal?.checklist ?? [], [canal]);
  const mostrarNumeros = d.etapa === "publicado" || METRICAS_MIDIA.some(([k]) => d.metricas[k]);

  function mudar<K extends keyof PautaDigitada>(chave: K, valor: PautaDigitada[K]) {
    setD((atual) => ({ ...atual, [chave]: valor }));
    setErro(null);
    setAviso(null);
  }

  function salvar() {
    const problema = problemaDaPauta(d);
    if (problema) {
      setErro(problema);
      return;
    }
    iniciar(async () => {
      const r = await salvarPautaAcao(pauta?.id ?? null, d);
      if (r.erro) {
        setErro(r.erro);
        return;
      }
      if (!pauta && r.id) {
        router.push(`/midias/${r.id}`);
        return;
      }
      setAviso(r.aviso ?? "Pauta salva.");
      router.refresh();
    });
  }

  function alternarAtivo(ativo: boolean) {
    if (!pauta) return;
    iniciar(async () => {
      const r = await ativarPautaAcao(pauta.id, ativo);
      setConfirmarInativar(false);
      if (r.erro) setErro(r.erro);
      else {
        setAviso(r.aviso ?? null);
        router.refresh();
      }
    });
  }

  const desativado = !podeEditar || ocupado;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
      <div className="flex flex-col gap-4">
        <Card titulo="Pauta" subtitulo={pauta ? <SubtituloPauta pauta={pauta} /> : "Uma peça do calendário"}>
          <fieldset disabled={desativado} className="m-0 flex flex-col gap-4 border-0 p-0">
            <TextField
              rotulo="Título"
              value={d.titulo}
              onChange={(e) => mudar("titulo", e.target.value)}
              placeholder="Ex.: Quanto custa uma sessão de laser"
              autoFocus={!pauta}
            />
            <div className="grid gap-3 md:grid-cols-3">
              <label className={ROTULO}>
                Canal
                <select value={d.canalId} onChange={(e) => mudar("canalId", e.target.value)} className={ENTRADA}>
                  {canaisNoSeletor.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </label>
              <label className={ROTULO}>
                Formato
                <select value={d.formato} onChange={(e) => mudar("formato", e.target.value)} className={ENTRADA}>
                  {FORMATOS_MIDIA.map((f) => (
                    <option key={f} value={f}>
                      {FORMATO_MIDIA[f]}
                    </option>
                  ))}
                </select>
              </label>
              <label className={ROTULO}>
                Pilar
                <select value={d.pilarId} onChange={(e) => mudar("pilarId", e.target.value)} className={ENTRADA}>
                  <option value="">Sem pilar</option>
                  {pilaresNoSeletor.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                      {p.id === pilarSugerido && segueRotacao ? " (da vez no rodízio)" : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <label className={ROTULO}>
                Etapa
                <select value={d.etapa} onChange={(e) => mudar("etapa", e.target.value)} className={ENTRADA}>
                  {ETAPAS_MIDIA.map((e) => (
                    <option key={e} value={e}>
                      {ETAPA_MIDIA[e]}
                    </option>
                  ))}
                </select>
              </label>
              <label className={ROTULO}>
                Publicar em
                <input
                  type="datetime-local"
                  value={d.publicarEm}
                  onChange={(e) => mudar("publicarEm", e.target.value)}
                  className={ENTRADA}
                />
              </label>
              <label className={ROTULO}>
                Responsável
                <select value={d.responsavelId} onChange={(e) => mudar("responsavelId", e.target.value)} className={ENTRADA}>
                  <option value="">Sem responsável</option>
                  {responsaveis.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nome}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className={ROTULO}>
              Roteiro
              <textarea
                rows={6}
                value={d.roteiro}
                onChange={(e) => mudar("roteiro", e.target.value)}
                placeholder="Capa, slides e convite. Uma ideia por slide."
                className={AREA}
              />
            </label>
            <label className={ROTULO}>
              Legenda
              <textarea
                rows={5}
                value={d.legenda}
                onChange={(e) => mudar("legenda", e.target.value)}
                placeholder="Gancho, contexto, convite e 3 a 5 hashtags."
                className={AREA}
              />
              <span className={cn("text-xs", d.legenda.length > 800 ? "text-atencao" : "text-texto-suave")}>
                {d.legenda.length} caracteres · o manual pede de 400 a 800
              </span>
            </label>
            <div className="grid gap-3 md:grid-cols-2">
              <TextField
                rotulo="Link dos arquivos"
                value={d.linkArquivos}
                onChange={(e) => mudar("linkArquivos", e.target.value)}
                placeholder="Drive ou Canva"
              />
              <TextField
                rotulo="Link do post publicado"
                value={d.linkPublicado}
                onChange={(e) => mudar("linkPublicado", e.target.value)}
                placeholder="https://instagram.com/p/…"
              />
            </div>
          </fieldset>
        </Card>

        {mostrarNumeros ? (
          <Card titulo="Números do post" subtitulo={pauta?.metricasEm ? `Atualizados em ${formatarDataHora(pauta.metricasEm)}` : "Preencha com os números do Insights"}>
            <fieldset disabled={desativado} className="m-0 grid grid-cols-2 gap-3 border-0 p-0 md:grid-cols-4">
              {METRICAS_MIDIA.map(([chave, rotulo]) => (
                <TextField
                  key={chave}
                  rotulo={rotulo}
                  inputMode="numeric"
                  value={d.metricas[chave] ?? ""}
                  onChange={(e) => mudar("metricas", { ...d.metricas, [chave as MetricaMidia]: e.target.value })}
                />
              ))}
            </fieldset>
          </Card>
        ) : null}
      </div>

      <div className="flex flex-col gap-4">
        <Card titulo="Antes de publicar" subtitulo={checklist.length ? `${checklist.filter((i) => d.checklistFeito.includes(i)).length} de ${checklist.length}` : "Este canal não tem checklist"}>
          <fieldset disabled={desativado} className="m-0 flex flex-col gap-2.5 border-0 p-0">
            {checklist.map((item) => (
              <label key={item} className="flex min-h-8 items-start gap-2.5 text-[13px] text-texto">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 flex-none accent-[var(--acento)]"
                  checked={d.checklistFeito.includes(item)}
                  onChange={(e) =>
                    mudar(
                      "checklistFeito",
                      e.target.checked ? [...d.checklistFeito, item] : d.checklistFeito.filter((i) => i !== item),
                    )
                  }
                />
                {item}
              </label>
            ))}
          </fieldset>
        </Card>

        {erro ? (
          <p role="alert" className="m-0 rounded-card border border-erro bg-erro-fundo px-3.5 py-2.5 text-[12.5px] text-erro">
            {erro}
          </p>
        ) : null}
        {aviso ? (
          <p role="status" className="m-0 rounded-card border border-linha bg-sucesso-fundo px-3.5 py-2.5 text-[12.5px] text-sucesso">
            {aviso}
          </p>
        ) : null}

        {podeEditar ? (
          <div className="flex flex-wrap gap-2">
            <Button variante="primario" onClick={salvar} disabled={ocupado}>
              {ocupado ? "Salvando…" : pauta ? "Salvar" : "Criar pauta"}
            </Button>
            <Button href={pauta ? `/midias?dia=${pauta.dia ?? ""}` : "/midias"} variante="fantasma">
              {pauta ? "Voltar ao calendário" : "Cancelar"}
            </Button>
          </div>
        ) : null}

        {pauta && podeEditar ? (
          pauta.ativo ? (
            confirmarInativar ? (
              <div className="flex flex-col gap-2 rounded-card border border-linha p-3 text-[12.5px] text-texto-2">
                A pauta sai do calendário e do kanban, e continua na Lista, no filtro Inativas. Dá para reativar depois.
                <div className="flex gap-2">
                  <Button variante="perigo" onClick={() => alternarAtivo(false)} disabled={ocupado}>
                    Inativar
                  </Button>
                  <Button variante="fantasma" onClick={() => setConfirmarInativar(false)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmarInativar(true)} className="self-start text-[12.5px] text-erro underline-offset-4 hover:underline">
                Inativar pauta
              </button>
            )
          ) : (
            <Button onClick={() => alternarAtivo(true)} disabled={ocupado}>
              Reativar pauta
            </Button>
          )
        ) : null}
      </div>
    </div>
  );
}

function SubtituloPauta({ pauta }: { pauta: PautaMidia }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2">
      {pauta.ativo ? null : <span className="font-semibold text-erro">Inativa</span>}
      {pauta.criadoVia === "claude" ? <span>Criada <ViaClaude origem="claude" comPonto={false} /></span> : null}
      {pauta.atualizadoVia === "claude" && pauta.criadoVia !== "claude" ? (
        <span>Alterada <ViaClaude origem="claude" comPonto={false} /></span>
      ) : null}
      {pauta.publicadoEm ? <span>Publicada em {formatarDataHora(pauta.publicadoEm)}</span> : null}
      <SelosDaPauta pauta={pauta} compacto />
    </span>
  );
}
