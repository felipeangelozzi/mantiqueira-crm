"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Icone, Tag } from "@/components/ui";
import { cn } from "@/lib/cn";
import { limparOpcoes } from "@/lib/campos";
import {
  GRUPOS_DE_CAMPO,
  TIPO_DE_CAMPO,
  exigeOpcoes,
  rotuloDe,
  type TipoDeCampo,
} from "@/lib/rotulos";
import type { CampoDeEtapa } from "@/lib/consultas/negocios";
import {
  ativarCampo,
  criarCampo,
  salvarCampo,
  trocarOrdemCampos,
  type EstadoAcao,
} from "./acoesCampos";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

/** Roda uma ação e mostra o erro que o banco devolveu. */
function useAcao() {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function rodar(acao: () => Promise<EstadoAcao>, aoTerminar?: () => void) {
    setErro(null);
    iniciar(async () => {
      const estado = await acao();
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      aoTerminar?.();
      router.refresh();
    });
  }

  return { pendente, erro, rodar };
}

function Erro({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p role="alert" className="m-0 text-[12.5px] text-erro">
      {texto}
    </p>
  );
}

/**
 * Construtor de campos de uma etapa (ADM-33, etapa C). Nada é excluído: o
 * campo é inativado, some do formulário, deixa de ser obrigatório e o valor
 * já gravado continua no banco e no Excel (critério 23).
 */
export function CamposDaEtapa({
  etapaId,
  campos,
  podeEditar,
}: {
  etapaId: string;
  campos: CampoDeEtapa[];
  podeEditar: boolean;
}) {
  const { pendente, erro, rodar } = useAcao();
  const [criando, setCriando] = useState(false);

  const ativos = campos.filter((c) => c.ativo);
  const inativos = campos.filter((c) => !c.ativo);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
          Campos da etapa
        </h3>
        {podeEditar ? (
          <Button icone="mais" onClick={() => setCriando((v) => !v)}>
            Novo campo
          </Button>
        ) : null}
      </div>

      <Erro texto={erro} />

      {criando && podeEditar ? (
        <NovoCampo
          etapaId={etapaId}
          aoFechar={() => setCriando(false)}
        />
      ) : null}

      {ativos.length === 0 ? (
        <p className="m-0 text-[12.5px] text-texto-suave">
          Nenhum campo nesta etapa. O negócio entra sem preencher nada.
        </p>
      ) : null}

      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {ativos.map((campo, i) => (
          <LinhaCampo
            key={campo.id}
            campo={campo}
            podeEditar={podeEditar}
            podeSubir={i > 0}
            podeDescer={i < ativos.length - 1}
            aoSubir={() => rodar(() => trocarOrdemCampos(campo, ativos[i - 1]))}
            aoDescer={() => rodar(() => trocarOrdemCampos(campo, ativos[i + 1]))}
          />
        ))}
      </ul>

      {inativos.length ? (
        <details className="rounded-card border border-linha">
          <summary className="cursor-pointer px-3 py-2 text-[12.5px] text-texto-suave">
            Campos inativos ({inativos.length})
          </summary>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-2">
            {inativos.map((campo) => (
              <li
                key={campo.id}
                className="flex items-center justify-between gap-2 rounded-card border border-linha px-3 py-2"
              >
                <span className="min-w-0 truncate text-[12.5px] text-texto-suave">
                  {campo.nome} · {rotuloDe(TIPO_DE_CAMPO, campo.tipo, "Campo")}
                </span>
                {podeEditar ? (
                  <Button
                    disabled={pendente}
                    onClick={() => rodar(() => ativarCampo(campo.id, true))}
                  >
                    Reativar
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

/**
 * Criar campo: o tipo vem em 4 grupos, para a decisão ser curta (lei de Hick,
 * discovery seção 8).
 */
function NovoCampo({ etapaId, aoFechar }: { etapaId: string; aoFechar: () => void }) {
  const { pendente, erro, rodar } = useAcao();
  const [tipo, setTipo] = useState<TipoDeCampo>("texto_curto");
  const [nome, setNome] = useState("");
  const [obrigatorio, setObrigatorio] = useState(false);
  const [opcoes, setOpcoes] = useState<string[]>([""]);

  const comOpcoes = exigeOpcoes(tipo);

  return (
    <div className="flex flex-col gap-3 rounded-card border border-linha p-3">
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="p-0 text-[12.5px] text-texto-suave">Tipo do campo</legend>
        {GRUPOS_DE_CAMPO.map((grupo) => (
          <div key={grupo.titulo} className="flex flex-wrap items-center gap-1.5">
            <span className="w-[120px] flex-none text-[11.5px] text-texto-suave">
              {grupo.titulo}
            </span>
            {grupo.tipos.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tipo === t}
                onClick={() => setTipo(t)}
                className="cursor-pointer border-0 bg-transparent p-0"
              >
                <Tag variante={tipo === t ? "padrao" : "contorno"}>
                  {TIPO_DE_CAMPO[t]}
                </Tag>
              </button>
            ))}
          </div>
        ))}
      </fieldset>

      <div className="grid gap-2 md:grid-cols-[1fr_auto] md:items-end">
        <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
          Nome do campo
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Número do contrato"
            className={ENTRADA}
          />
        </label>

        <EscolhaObrigatorio valor={obrigatorio} aoMudar={setObrigatorio} />
      </div>

      {comOpcoes ? (
        <EditorDeOpcoes opcoes={opcoes} aoMudar={setOpcoes} />
      ) : null}

      <Erro texto={erro} />

      <div className="flex justify-end gap-2">
        <Button onClick={aoFechar} disabled={pendente}>
          Cancelar
        </Button>
        <Button
          variante="primario"
          disabled={pendente}
          onClick={() =>
            rodar(
              () => criarCampo(etapaId, nome, tipo, obrigatorio, opcoes),
              () => {
                setNome("");
                setOpcoes([""]);
                aoFechar();
              },
            )
          }
        >
          {pendente ? "Criando…" : "Criar campo"}
        </Button>
      </div>
    </div>
  );
}

function LinhaCampo({
  campo,
  podeEditar,
  podeSubir,
  podeDescer,
  aoSubir,
  aoDescer,
}: {
  campo: CampoDeEtapa;
  podeEditar: boolean;
  podeSubir: boolean;
  podeDescer: boolean;
  aoSubir: () => void;
  aoDescer: () => void;
}) {
  const { pendente, erro, rodar } = useAcao();
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState(campo.nome);
  const [obrigatorio, setObrigatorio] = useState(campo.obrigatorio);
  const [opcoes, setOpcoes] = useState<string[]>(
    campo.opcoes?.length ? campo.opcoes : [""],
  );

  const comOpcoes = exigeOpcoes(campo.tipo);

  return (
    <li className="rounded-card border border-linha px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 truncate text-[13px] font-semibold">{campo.nome}</span>
        <Tag variante="contorno">{rotuloDe(TIPO_DE_CAMPO, campo.tipo, "Campo")}</Tag>
        {campo.obrigatorio ? (
          <span className="text-[11.5px] font-semibold text-atencao">Obrigatório</span>
        ) : (
          <span className="text-[11.5px] text-texto-suave">Opcional</span>
        )}
        {comOpcoes ? (
          <span className="truncate text-[11.5px] text-texto-suave">
            {campo.opcoes.length} opç{campo.opcoes.length === 1 ? "ão" : "ões"}
          </span>
        ) : null}

        {podeEditar ? (
          <div className="ml-auto flex items-center gap-1">
            <Button
              somenteIcone
              icone="seta"
              aria-label={`Subir ${campo.nome}`}
              disabled={!podeSubir || pendente}
              onClick={aoSubir}
              className="rotate-180"
            />
            <Button
              somenteIcone
              icone="seta"
              aria-label={`Descer ${campo.nome}`}
              disabled={!podeDescer || pendente}
              onClick={aoDescer}
            />
            <Button disabled={pendente} onClick={() => setEditando((v) => !v)}>
              Editar
            </Button>
            <Button
              disabled={pendente}
              onClick={() => {
                if (
                  window.confirm(
                    `Inativar o campo "${campo.nome}"? Ele sai do formulário e deixa de ser obrigatório. O que já foi preenchido continua guardado, e dá para reativar depois.`,
                  )
                ) {
                  rodar(() => ativarCampo(campo.id, false));
                }
              }}
            >
              Inativar
            </Button>
          </div>
        ) : null}
      </div>

      <Erro texto={erro} />

      {editando && podeEditar ? (
        <div className="mt-2 flex flex-col gap-2 border-t border-linha pt-2">
          <div className="grid gap-2 md:grid-cols-[1fr_auto] md:items-end">
            <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
              Nome do campo
              <input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className={ENTRADA}
              />
            </label>
            <EscolhaObrigatorio valor={obrigatorio} aoMudar={setObrigatorio} />
          </div>

          {comOpcoes ? <EditorDeOpcoes opcoes={opcoes} aoMudar={setOpcoes} /> : null}

          {/*
           * Tipo e etapa não mudam: o valor já gravado mora numa coluna que
           * combina com o tipo, e trocar deixaria o valor órfão.
           */}
          <p className="m-0 text-[11.5px] text-texto-suave">
            O tipo e a etapa não mudam depois de criado. Inative e crie outro.
          </p>

          <div className="flex justify-end gap-2">
            <Button onClick={() => setEditando(false)} disabled={pendente}>
              Cancelar
            </Button>
            <Button
              variante="primario"
              disabled={pendente}
              onClick={() =>
                rodar(
                  () => salvarCampo(campo.id, nome, obrigatorio, opcoes, campo.tipo),
                  () => setEditando(false),
                )
              }
            >
              {pendente ? "Salvando…" : "Salvar"}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

function EscolhaObrigatorio({
  valor,
  aoMudar,
}: {
  valor: boolean;
  aoMudar: (valor: boolean) => void;
}) {
  return (
    <fieldset className="m-0 flex flex-none flex-col gap-1.5 border-0 p-0">
      <legend className="p-0 text-[12.5px] text-texto-suave">Preenchimento</legend>
      <div className="flex gap-1.5">
        {[
          { valor: false, rotulo: "Opcional" },
          { valor: true, rotulo: "Obrigatório" },
        ].map((opcao) => (
          <button
            key={String(opcao.valor)}
            type="button"
            aria-pressed={valor === opcao.valor}
            onClick={() => aoMudar(opcao.valor)}
            className={cn(
              "inline-flex h-[38px] cursor-pointer items-center rounded-controle border px-3 text-[12.5px] font-semibold",
              valor === opcao.valor
                ? "border-acento bg-acento-fundo text-acento"
                : "border-linha bg-superficie text-texto-2 hover:bg-superficie-2",
            )}
          >
            {opcao.rotulo}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Lista e seleção múltipla exigem pelo menos uma opção. */
function EditorDeOpcoes({
  opcoes,
  aoMudar,
}: {
  opcoes: string[];
  aoMudar: (opcoes: string[]) => void;
}) {
  return (
    <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
      <legend className="p-0 text-[12.5px] text-texto-suave">
        Opções ({limparOpcoes(opcoes).length})
      </legend>

      {opcoes.map((opcao, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            value={opcao}
            onChange={(e) =>
              aoMudar(opcoes.map((o, j) => (j === i ? e.target.value : o)))
            }
            placeholder={`Opção ${i + 1}`}
            className={ENTRADA}
          />
          <button
            type="button"
            aria-label={`Tirar opção ${i + 1}`}
            disabled={opcoes.length === 1}
            onClick={() => aoMudar(opcoes.filter((_, j) => j !== i))}
            className="inline-flex size-9 flex-none cursor-pointer items-center justify-center rounded-controle border border-linha text-texto-suave hover:bg-superficie-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icone nome="fechar" tamanho={14} />
          </button>
        </div>
      ))}

      <Button icone="mais" onClick={() => aoMudar([...opcoes, ""])} className="self-start">
        Adicionar opção
      </Button>
    </fieldset>
  );
}
