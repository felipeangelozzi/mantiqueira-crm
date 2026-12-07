"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Card, EmptyState, Icone } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  CAMPOS_ANTES_DE_RECOLHER,
  problemasDosCampos,
  type CampoDaEtapa,
} from "@/lib/campos";
import { TIPO_DE_CAMPO, rotuloDe } from "@/lib/rotulos";
import type { AnexoDeNegocio, CampoDeEtapa, ValorExibido } from "@/lib/consultas/campos";
import { GradeDeCampos, paraCampo, useValores, type Valores } from "../Campos";
import { gravarValores } from "../acoesCampos";

export interface GrupoDeCampos {
  etapaId: string;
  etapaNome: string;
  /** Etapa onde o negócio está agora: abre expandida. */
  atual: boolean;
  campos: CampoDeEtapa[];
}

export interface BlocoCamposProps {
  negocioId: string;
  grupos: GrupoDeCampos[];
  iniciais: Valores;
  anexos: AnexoDeNegocio[];
  /** Campos já inativados que ainda têm valor: só leitura (critério 23). */
  antigos: ValorExibido[];
}

/**
 * Bloco "Campos" do detalhe: um grupo por etapa, na ordem do funil, com os
 * campos ativos das etapas por onde o negócio passou e da atual. Acima de 7
 * campos a etapa vira seção recolhível (lei de Miller, discovery seção 8).
 */
export function BlocoCampos({
  negocioId,
  grupos,
  iniciais,
  anexos,
  antigos,
}: BlocoCamposProps) {
  const estado = useValores(iniciais);

  if (!grupos.length && !antigos.length) {
    return (
      <Card titulo="Campos" semPadding>
        <div className="border-t border-linha">
          <EmptyState
            icone={null}
            titulo="Nenhum campo nesta etapa"
            texto="O admin monta os campos de cada etapa em Configurações, na aba Funil de negócios."
          />
        </div>
      </Card>
    );
  }

  return (
    <Card
      titulo="Campos"
      subtitulo="Os campos de cada etapa por onde o negócio passou."
      semPadding
    >
      <div className="flex flex-col divide-y divide-linha border-t border-linha">
        {grupos.map((grupo) => (
          <GrupoDaEtapa
            key={grupo.etapaId}
            negocioId={negocioId}
            grupo={grupo}
            estado={estado}
            anexos={anexos}
          />
        ))}

        {antigos.length ? <CamposAntigos valores={antigos} /> : null}
      </div>
    </Card>
  );
}

function GrupoDaEtapa({
  negocioId,
  grupo,
  estado,
  anexos,
}: {
  negocioId: string;
  grupo: GrupoDeCampos;
  estado: ReturnType<typeof useValores>;
  anexos: AnexoDeNegocio[];
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  // Muita coisa numa etapa vira seção recolhível; a etapa atual abre sempre.
  const [aberto, setAberto] = useState(
    grupo.atual || grupo.campos.length <= CAMPOS_ANTES_DE_RECOLHER,
  );

  const campos: CampoDaEtapa[] = grupo.campos.map(paraCampo);

  function salvar() {
    setErro(null);
    setSalvo(false);

    const problemas = problemasDosCampos(campos, estado.valores);
    if (problemas.length) {
      setErro(problemas[0]);
      return;
    }

    iniciar(async () => {
      const resposta = await gravarValores(negocioId, campos, estado.valores);
      if (resposta.erro) {
        setErro(resposta.erro);
        return;
      }
      setSalvo(true);
      router.refresh();
    });
  }

  return (
    <section className="flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setAberto((v) => !v)}
          aria-expanded={aberto}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left"
        >
          <span
            aria-hidden="true"
            className={cn(
              "text-texto-suave transition-transform",
              aberto && "rotate-180",
            )}
          >
            <Icone nome="seta" tamanho={14} />
          </span>
          <span className="truncate text-[13px] font-semibold">{grupo.etapaNome}</span>
          {grupo.atual ? (
            <span className="flex-none rounded-full bg-acento-fundo px-2 py-0.5 text-[11px] font-semibold text-acento">
              Etapa atual
            </span>
          ) : null}
          <span className="flex-none text-[12px] text-texto-suave">
            {grupo.campos.length} campo{grupo.campos.length === 1 ? "" : "s"}
          </span>
        </button>
      </div>

      {aberto ? (
        <>
          <GradeDeCampos
            campos={campos}
            valores={estado.valores}
            aoMudar={estado.mudar}
            anexos={anexos}
            negocioId={negocioId}
          />

          <div className="flex flex-wrap items-center justify-end gap-3">
            {erro ? (
              <p role="alert" className="m-0 mr-auto text-[12.5px] text-erro">
                {erro}
              </p>
            ) : null}
            {salvo && !erro ? (
              <p role="status" className="m-0 mr-auto text-[12.5px] text-sucesso">
                Campos salvos.
              </p>
            ) : null}
            <Button variante="secundario" disabled={pendente} onClick={salvar}>
              {pendente ? "Salvando…" : "Salvar campos"}
            </Button>
          </div>
        </>
      ) : null}
    </section>
  );
}

/**
 * Campo inativado some do formulário e deixa de ser obrigatório, mas o valor
 * continua no banco e no Excel (critério 23). Aqui ele aparece em leitura,
 * para o histórico do negócio não sumir da tela.
 */
function CamposAntigos({ valores }: { valores: ValorExibido[] }) {
  return (
    <details className="px-5 py-3">
      <summary className="cursor-pointer text-[12.5px] text-texto-suave">
        Campos antigos ({valores.length})
      </summary>
      <dl className="m-0 mt-2 flex flex-col gap-1.5">
        {valores.map((v) => (
          <div
            key={`${v.etapa_id}-${v.campo_id}`}
            className="grid gap-x-3 py-1 md:grid-cols-[150px_1fr]"
          >
            <dt className="text-[12px] text-texto-suave">
              {v.campo_nome}
              <span className="block text-[11px]">
                {v.etapa_nome} · {rotuloDe(TIPO_DE_CAMPO, v.tipo, "Campo")}
              </span>
            </dt>
            <dd className="m-0 text-[12.5px] text-texto-2">{v.valor_exibicao || "—"}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
