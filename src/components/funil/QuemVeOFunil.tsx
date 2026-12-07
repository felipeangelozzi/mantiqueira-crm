"use client";

import { useEffect, useState, useTransition } from "react";
import { Banner, Button, Icone, SearchField, Switch } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  VISIBILIDADES_FUNIL,
  VISIBILIDADE_FUNIL,
  type NivelAcesso,
  type VisibilidadeFunil,
} from "@/lib/rotulos";
import {
  carregarVisibilidade,
  salvarVisibilidade,
  type PessoaDoFunil,
} from "@/app/(app)/configuracoes/acoesVisibilidade";
import type { VisibilidadeDoFunil } from "@/lib/consultas/funis";

/**
 * "Quem vê o funil" (ADM-65).
 *
 * O mesmo modal serve à aba Funil de negócios e ao quadro de Negócios: quem
 * configura a visibilidade costuma estar olhando o funil, e obrigar a ir até
 * Configurações para isso seria uma viagem a cada ajuste (lei de Fitts).
 *
 * Só o Super Admin vê o botão. Quem decide de verdade é o banco.
 */

export interface QuemVeOFunilProps {
  funilId: string;
  funilNome: string;
  /** Como o botão aparece: texto na lista de funis, ícone no quadro. */
  como?: "texto" | "icone";
  /** O que o funil é hoje, para o ícone já sair certo antes de abrir. */
  visibilidadeAtual?: VisibilidadeFunil;
  className?: string;
}

/** Cadeado para privado, pessoas para lista, nada para todo mundo. */
export function IconeDaVisibilidade({
  visibilidade,
  tamanho = 14,
  className,
}: {
  visibilidade: VisibilidadeFunil;
  tamanho?: number;
  className?: string;
}) {
  if (visibilidade === "todos") return null;
  return (
    <Icone
      nome={visibilidade === "privado" ? "cadeado" : "pessoas"}
      tamanho={tamanho}
      className={className}
    />
  );
}

/** "3 pessoas veem este funil. João só visualiza." */
export function resumoDaVisibilidade(dados: {
  visibilidade: VisibilidadeFunil;
  donoNome: string | null;
  soPropriosNegocios: boolean;
  acessos: { nome: string; nivel: NivelAcesso }[];
}): string {
  const partes: string[] = [];

  if (dados.visibilidade === "todos") {
    partes.push("Todo mundo que tem acesso a Negócios vê este funil.");
  } else if (dados.visibilidade === "privado") {
    partes.push(
      dados.donoNome
        ? `Só ${dados.donoNome} e os Super Admins veem este funil.`
        : "Só o dono e os Super Admins veem este funil.",
    );
  } else {
    const quantos = dados.acessos.length;
    partes.push(
      quantos === 0
        ? "Ninguém foi escolhido ainda, então só os Super Admins veem este funil."
        : quantos === 1
          ? "1 pessoa vê este funil."
          : `${quantos} pessoas veem este funil.`,
    );

    const soLeem = dados.acessos.filter((a) => a.nivel === "visualiza");
    if (soLeem.length === 1) {
      partes.push(`${soLeem[0].nome} só visualiza.`);
    } else if (soLeem.length > 1) {
      partes.push(`${soLeem.length} delas só visualizam.`);
    }
  }

  if (dados.soPropriosNegocios) {
    partes.push("Cada pessoa vê só os negócios em que é responsável.");
  }

  return partes.join(" ");
}

export function QuemVeOFunil({
  funilId,
  funilNome,
  como = "texto",
  visibilidadeAtual = "todos",
  className,
}: QuemVeOFunilProps) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      {como === "icone" ? (
        <button
          type="button"
          onClick={() => setAberto(true)}
          aria-label={`Quem vê o funil ${funilNome}`}
          title={`Quem vê o funil ${funilNome}`}
          className={cn(
            "inline-flex size-8 cursor-pointer items-center justify-center rounded-controle text-texto-suave hover:bg-superficie hover:text-texto focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2",
            className,
          )}
        >
          {visibilidadeAtual === "todos" ? (
            <Icone nome="pessoas" tamanho={15} />
          ) : (
            <IconeDaVisibilidade visibilidade={visibilidadeAtual} tamanho={15} />
          )}
        </button>
      ) : (
        <Button onClick={() => setAberto(true)} className={className}>
          Quem vê
        </Button>
      )}

      {aberto ? (
        <Dialogo
          funilId={funilId}
          funilNome={funilNome}
          aoFechar={() => setAberto(false)}
        />
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------- O modal */

const ENTRADA =
  "h-[34px] rounded-controle border border-linha bg-fundo px-2 text-[13px] text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

function Dialogo({
  funilId,
  funilNome,
  aoFechar,
}: {
  funilId: string;
  funilNome: string;
  aoFechar: () => void;
}) {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [dados, setDados] = useState<VisibilidadeDoFunil | null>(null);
  const [membros, setMembros] = useState<PessoaDoFunil[]>([]);

  const [visibilidade, setVisibilidade] = useState<VisibilidadeFunil>("todos");
  const [donoId, setDonoId] = useState("");
  const [soProprios, setSoProprios] = useState(false);
  const [acessos, setAcessos] = useState<{ userId: string; nivel: NivelAcesso }[]>([]);
  const [busca, setBusca] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const [salvando, iniciarSalvar] = useTransition();

  useEffect(() => {
    let vivo = true;
    carregarVisibilidade(funilId).then((r) => {
      if (!vivo) return;
      setCarregando(false);
      if (r.situacao === "erro") {
        setErro(r.erro);
        return;
      }
      setDados(r.dados);
      setMembros(r.membros);
      setVisibilidade(r.dados.visibilidade);
      setDonoId(r.dados.donoId ?? "");
      setSoProprios(r.dados.soPropriosNegocios);
      setAcessos(r.dados.acessos.map((a) => ({ userId: a.userId, nivel: a.nivel })));
    });
    return () => {
      vivo = false;
    };
  }, [funilId]);

  const nomeDe = (userId: string) =>
    membros.find((m) => m.userId === userId)?.nome ?? "Pessoa fora da lista";

  const escolhidos = acessos.map((a) => ({ ...a, nome: nomeDe(a.userId) }));

  const candidatos = membros
    .filter((m) => !acessos.some((a) => a.userId === m.userId))
    .filter((m) => {
      const termo = busca.trim().toLocaleLowerCase("pt-BR");
      if (!termo) return true;
      return `${m.nome} ${m.email}`.toLocaleLowerCase("pt-BR").includes(termo);
    });

  /*
    Quem perde o acesso com esta mudança.

    É o aviso que a heurística 5 pede: restringir um funil é ação em massa,
    e o estrago só aparece depois, na tela de outra pessoa. A conta olha os
    responsáveis pelos negócios do funil, que é quem some com a mudança.
  */
  const quemPerde = (() => {
    if (!dados) return [];
    const continuaVendo = (userId: string) => {
      if (userId === donoId) return true;
      if (visibilidade === "todos") return true;
      if (visibilidade === "privado") return false;
      return acessos.some((a) => a.userId === userId);
    };

    const antes = (userId: string) => {
      if (userId === dados.donoId) return true;
      if (dados.visibilidade === "todos") return true;
      if (dados.visibilidade === "privado") return false;
      return dados.acessos.some((a) => a.userId === userId);
    };

    return dados.negociosPorResponsavel.filter(
      (r) => antes(r.userId) && !continuaVendo(r.userId),
    );
  })();

  const precisaConfirmar = quemPerde.length > 0;

  function enviar() {
    if (!dados) return;
    const formulario = new FormData();
    formulario.set("funilId", funilId);
    formulario.set("visibilidade", visibilidade);
    formulario.set("donoId", donoId);
    formulario.set("soProprios", soProprios ? "1" : "0");
    formulario.set("acessos", JSON.stringify(acessos));

    iniciarSalvar(async () => {
      const r = await salvarVisibilidade({}, formulario);
      if (r.erro) {
        setErro(r.erro);
        setConfirmando(false);
        return;
      }
      aoFechar();
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Quem vê o funil ${funilNome}`}
      className="fixed inset-0 z-modal flex items-end justify-center overflow-y-auto bg-espaco-profundo/70 p-0 md:items-center md:p-6"
    >
      <div className="flex max-h-[90dvh] w-full max-w-[560px] flex-col gap-4 overflow-y-auto rounded-t-painel border border-linha bg-superficie p-5 md:max-h-[85dvh] md:rounded-painel">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="m-0 text-[17px] font-semibold">Quem vê o funil {funilNome}</h2>
            {dados ? (
              <p className="m-0 pt-1 text-[12.5px] text-texto-suave">
                {resumoDaVisibilidade({
                  visibilidade,
                  donoNome: donoId ? nomeDe(donoId) : null,
                  soPropriosNegocios: soProprios,
                  acessos: escolhidos,
                })}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar"
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-controle text-texto-suave hover:bg-fundo focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
          >
            <Icone nome="fechar" tamanho={16} />
          </button>
        </div>

        {erro ? <Banner tom="erro" titulo={erro} /> : null}

        {carregando ? (
          <p className="text-[13px] text-texto-suave">Carregando…</p>
        ) : !dados ? null : (
          <>
            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="t-rotulo pb-1 text-texto-suave">Quem alcança</legend>
              {VISIBILIDADES_FUNIL.map((v) => (
                <label
                  key={v}
                  className={cn(
                    "flex cursor-pointer gap-2.5 rounded-controle border p-3",
                    visibilidade === v ? "border-acento bg-acento-fundo" : "border-linha",
                  )}
                >
                  <input
                    type="radio"
                    name="visibilidade"
                    value={v}
                    checked={visibilidade === v}
                    onChange={() => setVisibilidade(v)}
                    className="mt-0.5"
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[13.5px] font-semibold">
                      {VISIBILIDADE_FUNIL[v].rotulo}
                    </span>
                    <span className="text-xs text-texto-suave">
                      {VISIBILIDADE_FUNIL[v].explica}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>

            <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
              Dono do funil
              <select
                value={donoId}
                onChange={(e) => setDonoId(e.target.value)}
                className={ENTRADA}
              >
                <option value="">Sem dono</option>
                {membros.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.nome}
                  </option>
                ))}
              </select>
              <span className="text-xs text-texto-suave">
                O dono enxerga o funil mesmo quando ele é privado, e vê todos os
                negócios dele.
              </span>
            </label>

            {visibilidade === "pessoas" ? (
              <div className="flex flex-col gap-2">
                <span className="t-rotulo text-texto-suave">Pessoas</span>

                {escolhidos.length === 0 ? (
                  <p className="m-0 text-[13px] text-texto-suave">
                    Ninguém escolhido ainda.
                  </p>
                ) : (
                  <ul className="m-0 flex list-none flex-col divide-y divide-linha p-0">
                    {escolhidos.map((a) => (
                      <li
                        key={a.userId}
                        className="flex flex-wrap items-center justify-between gap-2 py-2"
                      >
                        <span className="text-[13.5px]">{a.nome}</span>
                        <span className="flex items-center gap-2">
                          <select
                            value={a.nivel}
                            aria-label={`Nível de ${a.nome}`}
                            onChange={(e) =>
                              setAcessos((atual) =>
                                atual.map((x) =>
                                  x.userId === a.userId
                                    ? { ...x, nivel: e.target.value as NivelAcesso }
                                    : x,
                                ),
                              )
                            }
                            className={ENTRADA}
                          >
                            <option value="visualiza">Visualiza</option>
                            <option value="edita">Edita</option>
                          </select>
                          <Button
                            variante="fantasma"
                            onClick={() =>
                              setAcessos((atual) =>
                                atual.filter((x) => x.userId !== a.userId),
                              )
                            }
                          >
                            Tirar
                          </Button>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                <SearchField
                  rotulo="Buscar pessoa"
                  placeholder="Buscar por nome ou e-mail"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                />

                {candidatos.length === 0 ? null : (
                  <ul className="m-0 flex max-h-[160px] list-none flex-col gap-1 overflow-y-auto p-0">
                    {candidatos.map((m) => (
                      <li key={m.userId}>
                        <button
                          type="button"
                          onClick={() => {
                            setAcessos((atual) => [
                              ...atual,
                              { userId: m.userId, nivel: "visualiza" },
                            ]);
                            setBusca("");
                          }}
                          className="flex w-full cursor-pointer items-center gap-2 rounded-controle border-0 bg-transparent px-2 py-1.5 text-left text-[13px] text-texto-2 hover:bg-fundo focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
                        >
                          <Icone nome="mais" tamanho={13} />
                          {m.nome}
                          <span className="text-xs text-texto-suave">{m.email}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}

            <Switch
              ligado={soProprios}
              onChange={setSoProprios}
              texto="Cada pessoa vê só os negócios em que é responsável"
            />

            {confirmando && precisaConfirmar ? (
              <Banner
                tom="atencao"
                titulo="Confira antes de salvar"
                texto={quemPerde
                  .map(
                    (r) =>
                      `${r.quantos} ${r.quantos === 1 ? "negócio" : "negócios"} de ${r.nome} ${r.quantos === 1 ? "ficará invisível" : "ficarão invisíveis"} para ${r.nome.split(" ")[0]}.`,
                  )
                  .join(" ")}
              />
            ) : null}

            <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-wrap items-center justify-end gap-2 border-t border-linha bg-superficie px-5 pb-[calc(14px+env(safe-area-inset-bottom,0px))] pt-3.5">
              <Button variante="fantasma" onClick={aoFechar}>
                Cancelar
              </Button>
              {precisaConfirmar && !confirmando ? (
                <Button variante="primario" onClick={() => setConfirmando(true)}>
                  Salvar
                </Button>
              ) : (
                <Button variante="primario" disabled={salvando} onClick={enviar}>
                  {salvando ? "Salvando" : precisaConfirmar ? "Salvar mesmo assim" : "Salvar"}
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
