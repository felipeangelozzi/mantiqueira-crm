"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Button,
  Icone,
  ItemDeEscolha,
  Popover,
  SearchField,
  Segmented,
  Tag,
} from "@/components/ui";
import { BarraDeFiltros } from "@/components/listas/BarraDeFiltros";
import { cn } from "@/lib/cn";
import {
  contarFiltrosContatos,
  queryDeContatos,
  type FiltrosContatos,
} from "@/lib/filtros";
import {
  ORIGEM_CONSENTIMENTO,
  PAPEL_CONTATO,
  QUALIDADE_EMAIL,
  STATUS_INSCRICAO,
  rotuloDe,
  type QualidadeEmail,
} from "@/lib/rotulos";

const QUALIDADES = Object.keys(QUALIDADE_EMAIL) as QualidadeEmail[];
const PAPEIS = Object.keys(PAPEL_CONTATO);
const ORIGENS = Object.keys(ORIGEM_CONSENTIMENTO);
const SITUACOES = [
  "sem",
  "ativa",
  "pausada",
  "respondeu",
  "concluida",
  "cancelada",
  "descadastrou",
  "erro",
];

function rotuloSituacao(valor: string) {
  if (valor === "sem") return "Sem sequência";
  return valor in STATUS_INSCRICAO
    ? STATUS_INSCRICAO[valor as keyof typeof STATUS_INSCRICAO].rotulo
    : valor;
}

function Seletor({
  rotulo,
  opcoes,
  valores,
  aoTrocar,
  formatar,
}: {
  rotulo: string;
  opcoes: string[];
  valores: string[];
  aoTrocar: (valores: string[]) => void;
  formatar?: (valor: string) => string;
}) {
  return (
    <Popover
      titulo={rotulo}
      largura={220}
      gatilho={(p) => (
        <button
          {...p}
          type="button"
          className={cn(
            "inline-flex h-toque cursor-pointer items-center gap-2 rounded-controle border px-3 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 md:h-controle",
            valores.length
              ? "border-acento bg-tag-fundo text-tag-texto"
              : "border-linha bg-superficie text-texto-2",
          )}
        >
          {rotulo}
          {valores.length ? <span className="tabular-nums">{valores.length}</span> : null}
          <Icone nome="seta" tamanho={14} />
        </button>
      )}
    >
      {opcoes.length === 0 ? (
        <span className="px-3 py-2 text-[12.5px] text-texto-suave">
          Sem valores no banco
        </span>
      ) : null}
      {opcoes.map((opcao) => {
        const marcado = valores.includes(opcao);
        return (
          <ItemDeEscolha
            key={opcao}
            marcado={marcado}
            aoAlternar={() =>
              aoTrocar(
                marcado ? valores.filter((v) => v !== opcao) : [...valores, opcao],
              )
            }
          >
            {formatar ? formatar(opcao) : opcao}
          </ItemDeEscolha>
        );
      })}
    </Popover>
  );
}

export function FiltrosContatos({
  filtros,
  ufs,
  contagem,
}: {
  filtros: FiltrosContatos;
  ufs: string[];
  contagem: Record<string, number>;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [busca, setBusca] = useState(filtros.busca);

  function ir(novos: Partial<FiltrosContatos>) {
    const proximos = { ...filtros, ...novos, pagina: 1 };
    iniciar(() => router.push(`/contatos${queryDeContatos(proximos)}`));
  }

  const ativos = contarFiltrosContatos(filtros);

  const etiquetas = [
    ...filtros.papel.map((v) => ({
      chave: `p-${v}`,
      texto: rotuloDe(PAPEL_CONTATO, v),
      remover: () => ir({ papel: filtros.papel.filter((x) => x !== v) }),
    })),
    ...filtros.origem.map((v) => ({
      chave: `o-${v}`,
      texto: rotuloDe(ORIGEM_CONSENTIMENTO, v),
      remover: () => ir({ origem: filtros.origem.filter((x) => x !== v) }),
    })),
    ...filtros.uf.map((v) => ({
      chave: `u-${v}`,
      texto: v,
      remover: () => ir({ uf: filtros.uf.filter((x) => x !== v) }),
    })),
    ...filtros.situacao.map((v) => ({
      chave: `s-${v}`,
      texto: rotuloSituacao(v),
      remover: () => ir({ situacao: filtros.situacao.filter((x) => x !== v) }),
    })),
  ];

  const seletores = (
    <>
      <Seletor
        rotulo="Papel"
        opcoes={PAPEIS}
        valores={filtros.papel}
        aoTrocar={(papel) => ir({ papel })}
        formatar={(v) => rotuloDe(PAPEL_CONTATO, v)}
      />
      <Seletor
        rotulo="Consentimento"
        opcoes={ORIGENS}
        valores={filtros.origem}
        aoTrocar={(origem) => ir({ origem })}
        formatar={(v) => rotuloDe(ORIGEM_CONSENTIMENTO, v)}
      />
      <Seletor rotulo="UF" opcoes={ufs} valores={filtros.uf} aoTrocar={(uf) => ir({ uf })} />
      <Seletor
        rotulo="Sequência"
        opcoes={SITUACOES}
        valores={filtros.situacao}
        aoTrocar={(situacao) => ir({ situacao })}
        formatar={rotuloSituacao}
      />
    </>
  );

  return (
    <BarraDeFiltros
      rotulo="Filtros dos contatos"
      quantos={ativos}
      nome="contatos"
      className={cn(pendente && "opacity-70")}
      aoLimpar={() => iniciar(() => router.push("/contatos"))}
      sempreVisivel={
        <form
          className="min-w-[200px] flex-1 md:max-w-[340px]"
          action={() => ir({ busca })}
        >
          <SearchField
            rotulo="Buscar contato"
            name="busca"
            placeholder="Buscar por nome, e-mail ou empresa"
            defaultValue={filtros.busca}
            onChange={(e) => setBusca(e.target.value)}
            className="h-toque md:h-controle"
          />
        </form>
      }
      etiquetas={
        <>
          {/* Qualidade do e-mail como Segmented, igual ao artboard. Fica
              fora da folha: é o recorte que o time usa a cada visita. */}
          <div className="overflow-x-auto">
            <Segmented
              rotulo="Filtrar pela qualidade do e-mail"
              valor={filtros.qualidade[0] ?? "todos"}
              onChange={(valor) => ir({ qualidade: valor === "todos" ? [] : [valor] })}
              opcoes={[
                { valor: "todos", rotulo: "Todos", contagem: contagem.todos ?? 0 },
                ...QUALIDADES.map((q) => ({
                  valor: q,
                  rotulo: QUALIDADE_EMAIL[q].rotulo,
                  contagem: contagem[q] ?? 0,
                })),
              ]}
            />
          </div>

          {etiquetas.length ? (
            <div className="flex flex-wrap items-center gap-2">
              {etiquetas.map((e) => (
                <button
                  key={e.chave}
                  type="button"
                  onClick={e.remover}
                  aria-label={`Remover filtro ${e.texto}`}
                  className="cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
                >
                  <Tag>
                    <span className="flex items-center gap-1.5">
                      {e.texto}
                      <Icone nome="fechar" tamanho={12} />
                    </span>
                  </Tag>
                </button>
              ))}
              <Button
                variante="fantasma"
                onClick={() => iniciar(() => router.push("/contatos"))}
              >
                Limpar filtros
              </Button>
            </div>
          ) : null}
        </>
      }
    >
      {seletores}
    </BarraDeFiltros>
  );
}
