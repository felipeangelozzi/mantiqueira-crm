"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Banner, Button, Card, Icone, SearchField, Switch, Tag, TextField } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatarHora } from "@/lib/datas";
import { QUALIDADE_EMAIL, SEGMENTO_EMPRESA, rotuloDe } from "@/lib/rotulos";
import type { ContatoDaLista, ManualComContato, UsoDaLista } from "@/lib/consultas/listas";
import {
  criarLista,
  desfazerManual,
  incluirContato,
  procurarContatos,
  salvarLista,
  type DadosDaLista,
} from "./acoes";
import { problemaDaLista } from "@/lib/listas";

const SEGMENTOS = Object.keys(SEGMENTO_EMPRESA);
const QUALIDADES = Object.keys(QUALIDADE_EMAIL);

export interface EditorListaProps {
  id: string | null;
  inicial: DadosDaLista;
  manuais: ManualComContato[];
  usos: UsoDaLista[];
  lotes: string[];
}

function Caixa({
  rotulo,
  opcoes,
  valores,
  desabilitado,
  aoTrocar,
  formatar,
}: {
  rotulo: string;
  opcoes: string[];
  valores: string[];
  desabilitado: boolean;
  aoTrocar: (valores: string[]) => void;
  formatar?: (valor: string) => string;
}) {
  return (
    <fieldset disabled={desabilitado} className="min-w-0 disabled:opacity-50">
      <legend className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
        {rotulo}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {opcoes.length === 0 ? (
          <span className="text-[12.5px] text-texto-suave">Sem valores no banco</span>
        ) : null}
        {opcoes.map((opcao) => {
          const marcado = valores.includes(opcao);
          return (
            <button
              key={opcao}
              type="button"
              onClick={() =>
                aoTrocar(
                  marcado ? valores.filter((v) => v !== opcao) : [...valores, opcao],
                )
              }
              aria-pressed={marcado}
              disabled={desabilitado}
              className={cn(
                "inline-flex h-controle cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2",
                marcado
                  ? "border-acento bg-tag-fundo text-tag-texto"
                  : "border-linha bg-superficie text-texto-2",
              )}
            >
              {marcado ? <Icone nome="check" tamanho={11} espessura={3} /> : null}
              {formatar ? formatar(opcao) : opcao}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function EditorLista({ id, inicial, manuais, usos, lotes }: EditorListaProps) {
  const router = useRouter();
  const [dados, setDados] = useState<DadosDaLista>(inicial);
  const [listaId, setListaId] = useState(id);
  const [salvoEm, setSalvoEm] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  const [, iniciar] = useTransition();

  // Guarda o que está no banco, para saber se há mudança para salvar. Sem
  // isso o botão ficaria ligado o tempo todo, inclusive sem nada mexido.
  const [gravado, setGravado] = useState<DadosDaLista>(inicial);
  const mudou = JSON.stringify(dados) !== JSON.stringify(gravado);

  const incluidosAgora = manuais.filter((m) => m.tipo === "incluido").length;

  // A mesma função que o servidor e o MCP usam. O botão não inventa regra:
  // ele mostra o motivo que a gravação daria.
  const problema = problemaDaLista({
    nome: dados.nome,
    teste: dados.teste,
    criterios: {
      segmentos: dados.segmentos,
      lotes: dados.lotes,
      qualidades: dados.qualidades,
      scoreMinimo: dados.scoreMinimo,
    },
    // Lista nova ainda não tem contato à mão: a linha precisa existir antes,
    // por causa da chave estrangeira. Por isso criar exige critério.
    manuaisIncluidos: listaId ? incluidosAgora : 0,
  });

  const podeSalvar = !problema && mudou && !gravando;

  async function salvar() {
    if (!podeSalvar) return;

    setGravando(true);
    const estado = listaId
      ? await salvarLista(listaId, dados)
      : await criarLista(dados);
    setGravando(false);

    if (estado.erro) {
      setErro(estado.erro);
      return;
    }

    setErro(null);
    setGravado(dados);
    setSalvoEm(estado.salvoEm ?? new Date().toISOString());

    if (!listaId && estado.id) {
      setListaId(estado.id);
      router.replace(`/listas/${estado.id}`);
    } else {
      router.refresh();
    }
  }

  function mudar(novos: Partial<DadosDaLista>) {
    setDados((atuais) => {
      const proximos = { ...atuais, ...novos };
      // Marcar "lista de teste" limpa os critérios: ela não os aceita, e o
      // banco recusaria. Melhor a tela mostrar isso na hora do que deixar a
      // pessoa escolher filtro que vai sumir no salvar.
      if (novos.teste) {
        return { ...proximos, segmentos: [], lotes: [], qualidades: [], scoreMinimo: null };
      }
      return proximos;
    });
    setErro(null);
  }

  const ativaEmSequencia = usos.find((u) => u.status === "ativa");
  const incluidos = manuais.filter((m) => m.tipo === "incluido");
  const excluidos = manuais.filter((m) => m.tipo === "excluido");

  return (
    <div className="flex flex-col gap-4">
      {erro ? (
        <Banner
          tom="erro"
          titulo="Não foi possível salvar a lista."
          texto="Suas mudanças continuam na tela. Tente de novo em instantes."
          acao={
            <Button
              variante="secundario"
              onClick={() => iniciar(() => setDados((d) => ({ ...d })))}
            >
              Tentar de novo
            </Button>
          }
        />
      ) : null}

      {ativaEmSequencia ? (
        <Banner
          tom="atencao"
          titulo={`Esta lista está ativa em ${ativaEmSequencia.nome}.`}
          texto="Quem passar a bater nos filtros entra na etapa 1."
        />
      ) : null}

      <Card>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-[260px] flex-1">
              <TextField
                rotulo="Nome da lista"
                value={dados.nome}
                placeholder="Segmento B · Piloto"
                onChange={(e) => mudar({ nome: e.target.value })}
              />
            </div>
            <div className="flex items-center gap-3 pb-0.5">
              <span
                aria-live="polite"
                className="text-[12.5px] text-texto-suave tabular-nums"
              >
                {gravando
                  ? "Salvando…"
                  : salvoEm
                    ? `Salvo às ${formatarHora(salvoEm)}`
                    : listaId
                      ? mudou
                        ? "Não salvo"
                        : "Sem mudanças"
                      : "Ainda não criada"}
              </span>
              <Button
                onClick={salvar}
                disabled={!podeSalvar}
                aria-busy={gravando}
                variante="primario"
              >
                {gravando ? "Salvando…" : listaId ? "Salvar" : "Criar lista"}
              </Button>
            </div>
          </div>

          {problema && dados.nome.trim() ? (
            <p role="status" className="text-[12.5px] text-texto-suave">
              {problema}
            </p>
          ) : null}

          <Switch
            ligado={dados.teste}
            onChange={(teste) => mudar({ teste })}
            rotulo="Lista de teste"
            texto="Só seus endereços. Cada dia de espera vira 15 minutos, para testar a sequência inteira em cerca de 1 hora."
          />
        </div>
      </Card>

      <Card
        titulo="Filtros"
        subtitulo={
          dados.teste
            ? "Na lista de teste os filtros não valem: entram só os adicionados à mão."
            : "Quem bate em todos entra"
        }
      >
        <div className="flex flex-col gap-5">
          <Caixa
            rotulo="Segmento"
            opcoes={SEGMENTOS}
            valores={dados.segmentos}
            desabilitado={dados.teste}
            aoTrocar={(segmentos) => mudar({ segmentos })}
            formatar={(v) => rotuloDe(SEGMENTO_EMPRESA, v)}
          />
          <Caixa
            rotulo="Lote"
            opcoes={lotes}
            valores={dados.lotes}
            desabilitado={dados.teste}
            aoTrocar={(novos) => mudar({ lotes: novos })}
          />
          <Caixa
            rotulo="Qualidade do e-mail"
            opcoes={QUALIDADES}
            valores={dados.qualidades}
            desabilitado={dados.teste}
            aoTrocar={(qualidades) => mudar({ qualidades })}
            formatar={(v) => rotuloDe(QUALIDADE_EMAIL, v)}
          />
          <fieldset disabled={dados.teste} className="max-w-[220px] disabled:opacity-50">
            <TextField
              rotulo="Score molPay mínimo"
              type="number"
              min={0}
              max={100}
              inputMode="numeric"
              value={dados.scoreMinimo ?? ""}
              placeholder="Sem mínimo"
              onChange={(e) =>
                mudar({
                  scoreMinimo: e.target.value === "" ? null : Number(e.target.value),
                })
              }
            />
          </fieldset>
        </div>
      </Card>

      <AjustesAMao
        listaId={listaId}
        incluidos={incluidos}
        excluidos={excluidos}
        aoMudar={() => router.refresh()}
      />
    </div>
  );
}

/* ------------------------------------------------ Adicionados e tirados */

function AjustesAMao({
  listaId,
  incluidos,
  excluidos,
  aoMudar,
}: {
  listaId: string | null;
  incluidos: ManualComContato[];
  excluidos: ManualComContato[];
  aoMudar: () => void;
}) {
  const [termo, setTermo] = useState("");
  // Guarda junto o termo que gerou os achados: assim dá para saber se o que
  // está na tela ainda corresponde ao que a pessoa digitou.
  const [achados, setAchados] = useState<{ termo: string; itens: ContatoDaLista[] }>({
    termo: "",
    itens: [],
  });
  const jaNaLista = new Set(incluidos.map((m) => m.contato_id));

  const procurado = termo.trim();
  const buscando = procurado.length >= 2 && achados.termo !== procurado;

  useEffect(() => {
    if (procurado.length < 2) return;

    const relogio = setTimeout(async () => {
      const itens = await procurarContatos(procurado);
      setAchados({ termo: procurado, itens });
    }, 300);

    return () => clearTimeout(relogio);
  }, [procurado]);

  async function incluir(contatoId: string) {
    if (!listaId) return;
    await incluirContato(listaId, contatoId);
    setTermo("");
    setAchados({ termo: "", itens: [] });
    aoMudar();
  }

  async function devolver(contatoId: string) {
    if (!listaId) return;
    await desfazerManual(listaId, contatoId);
    aoMudar();
  }

  return (
    <Card
      titulo="Adicionados à mão"
      subtitulo="Entram mesmo sem bater nos filtros."
    >
      <div className="flex flex-col gap-4">
        {!listaId ? (
          <p className="text-[12.5px] text-texto-suave">
            Dê um nome à lista para poder adicionar contatos à mão.
          </p>
        ) : (
          <>
            <SearchField
              rotulo="Buscar contato"
              placeholder="Buscar por nome ou e-mail"
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
            />

            {termo.trim().length >= 2 ? (
              <ul className="flex flex-col gap-1 rounded-card border border-linha p-1.5">
                {buscando ? (
                  <li className="px-3 py-2 text-[12.5px] text-texto-suave">Buscando…</li>
                ) : null}
                {!buscando && achados.itens.length === 0 ? (
                  <li className="px-3 py-2 text-[12.5px] text-texto-suave">
                    Nenhum contato com esse termo.
                  </li>
                ) : null}
                {achados.itens.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-sm px-3 py-2"
                  >
                    <span className="min-w-0 truncate text-[13px]">
                      <span className="font-semibold">{c.nome}</span>
                      {c.empresa ? (
                        <span className="text-texto-suave"> · {c.empresa}</span>
                      ) : null}
                    </span>
                    {jaNaLista.has(c.id) ? (
                      <Tag>Na lista</Tag>
                    ) : (
                      <Button variante="secundario" onClick={() => incluir(c.id)}>
                        Adicionar
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}

            <ul className="flex flex-col divide-y divide-linha">
              {incluidos.length === 0 ? (
                <li className="py-2 text-[12.5px] text-texto-suave">
                  Ninguém adicionado à mão ainda.
                </li>
              ) : null}
              {incluidos.map((m) => (
                <li
                  key={m.contato_id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <span className="min-w-0 truncate text-[13px]">
                    <span className="font-semibold">{m.nome}</span>
                    {m.empresa ? (
                      <span className="text-texto-suave"> · {m.empresa}</span>
                    ) : null}
                  </span>
                  <Button variante="fantasma" onClick={() => devolver(m.contato_id)}>
                    Tirar
                  </Button>
                </li>
              ))}
            </ul>

            {excluidos.length ? (
              <div className="border-t border-linha pt-4">
                <h3 className="text-[13px] font-semibold">Tirados à mão</h3>
                <p className="mb-2 text-[12.5px] text-texto-suave">
                  Batem nos filtros, mas ficam fora desta lista.
                </p>
                <ul className="flex flex-col divide-y divide-linha">
                  {excluidos.map((m) => (
                    <li
                      key={m.contato_id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <span className="min-w-0 truncate text-[13px]">
                        <span className="font-semibold">{m.nome}</span>
                        {m.empresa ? (
                          <span className="text-texto-suave"> · {m.empresa}</span>
                        ) : null}
                        {m.motivo ? (
                          <span className="text-texto-suave"> · {m.motivo}</span>
                        ) : null}
                      </span>
                      <Button variante="fantasma" onClick={() => devolver(m.contato_id)}>
                        Devolver
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </div>
    </Card>
  );
}
