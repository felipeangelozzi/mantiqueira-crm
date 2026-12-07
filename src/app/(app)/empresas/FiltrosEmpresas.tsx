"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Button,
  Icone,
  ItemDeEscolha,
  Popover,
  SearchField,
  Tag,
} from "@/components/ui";
import { BarraDeFiltros } from "@/components/listas/BarraDeFiltros";
import { SeletorDeOrdem } from "@/components/listas/SeletorDeOrdem";
import { cn } from "@/lib/cn";
import {
  ORDENS_EMPRESAS,
  contarFiltrosEmpresas,
  opcoesDeOrdem,
  queryDeEmpresas,
  type FiltrosEmpresas,
} from "@/lib/filtros";
import type { OpcoesDeFiltro } from "@/lib/consultas/empresas";
import { ESTAGIO_EMPRESA, SEGMENTO_EMPRESA, rotuloDe } from "@/lib/rotulos";

const ESTAGIOS = Object.keys(ESTAGIO_EMPRESA);

const ORDENS = opcoesDeOrdem(ORDENS_EMPRESAS, ["score", "atividade", "contatos"]);

/** Faixas de score que fazem sentido para o time, em vez de um campo livre. */
const FAIXAS_SCORE = [
  { rotulo: "80 a 100", min: 80, max: 100 },
  { rotulo: "60 a 79", min: 60, max: 79 },
  { rotulo: "40 a 59", min: 40, max: 59 },
  { rotulo: "Abaixo de 40", min: 0, max: 39 },
];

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
  function alternar(opcao: string) {
    aoTrocar(
      valores.includes(opcao)
        ? valores.filter((v) => v !== opcao)
        : [...valores, opcao],
    );
  }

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
          {valores.length ? (
            <span className="tabular-nums">{valores.length}</span>
          ) : null}
          <Icone nome="seta" tamanho={14} />
        </button>
      )}
    >
      {opcoes.length === 0 ? (
        <span className="px-3 py-2 text-[12.5px] text-texto-suave">
          Sem valores no banco
        </span>
      ) : null}
      {opcoes.map((opcao) => (
        <ItemDeEscolha
          key={opcao}
          marcado={valores.includes(opcao)}
          aoAlternar={() => alternar(opcao)}
        >
          {formatar ? formatar(opcao) : opcao}
        </ItemDeEscolha>
      ))}
    </Popover>
  );
}

export function FiltrosEmpresas({
  filtros,
  opcoes,
}: {
  filtros: FiltrosEmpresas;
  opcoes: OpcoesDeFiltro;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [busca, setBusca] = useState(filtros.busca);

  function ir(novos: Partial<FiltrosEmpresas>) {
    const proximos = { ...filtros, ...novos, pagina: 1 };
    iniciar(() => router.push(`/empresas${queryDeEmpresas(proximos)}`));
  }

  const ativos = contarFiltrosEmpresas(filtros);

  const etiquetas: Array<{ chave: string; texto: string; remover: () => void }> = [
    ...filtros.lote.map((v) => ({
      chave: `lote-${v}`,
      texto: v,
      remover: () => ir({ lote: filtros.lote.filter((x) => x !== v) }),
    })),
    ...filtros.segmento.map((v) => ({
      chave: `seg-${v}`,
      texto: rotuloDe(SEGMENTO_EMPRESA, v),
      remover: () => ir({ segmento: filtros.segmento.filter((x) => x !== v) }),
    })),
    ...filtros.estagio.map((v) => ({
      chave: `est-${v}`,
      texto: rotuloDe(ESTAGIO_EMPRESA, v),
      remover: () => ir({ estagio: filtros.estagio.filter((x) => x !== v) }),
    })),
    ...filtros.uf.map((v) => ({
      chave: `uf-${v}`,
      texto: v,
      remover: () => ir({ uf: filtros.uf.filter((x) => x !== v) }),
    })),
    ...filtros.faixa.map((v) => ({
      chave: `fx-${v}`,
      texto: v,
      remover: () => ir({ faixa: filtros.faixa.filter((x) => x !== v) }),
    })),
  ];

  if (filtros.scoreMin != null || filtros.scoreMax != null) {
    etiquetas.push({
      chave: "score",
      texto: `Score molPay ${filtros.scoreMin ?? 0} a ${filtros.scoreMax ?? 100}`,
      remover: () => ir({ scoreMin: null, scoreMax: null }),
    });
  }

  const seletores = (
    <>
      <Seletor
        rotulo="Lote"
        opcoes={opcoes.lotes}
        valores={filtros.lote}
        aoTrocar={(lote) => ir({ lote })}
      />
      <Seletor
        rotulo="Segmento"
        opcoes={opcoes.segmentos}
        valores={filtros.segmento}
        aoTrocar={(segmento) => ir({ segmento })}
        formatar={(v) => rotuloDe(SEGMENTO_EMPRESA, v)}
      />
      <Seletor
        rotulo="Estágio"
        opcoes={ESTAGIOS}
        valores={filtros.estagio}
        aoTrocar={(estagio) => ir({ estagio })}
        formatar={(v) => rotuloDe(ESTAGIO_EMPRESA, v)}
      />
      <Seletor
        rotulo="UF"
        opcoes={opcoes.ufs}
        valores={filtros.uf}
        aoTrocar={(uf) => ir({ uf })}
      />
      <Seletor
        rotulo="Faturamento"
        opcoes={opcoes.faixas}
        valores={filtros.faixa}
        aoTrocar={(faixa) => ir({ faixa })}
      />
      <Seletor
        rotulo="Score molPay"
        opcoes={FAIXAS_SCORE.map((f) => f.rotulo)}
        valores={
          filtros.scoreMin != null
            ? FAIXAS_SCORE.filter(
                (f) => f.min === filtros.scoreMin && f.max === filtros.scoreMax,
              ).map((f) => f.rotulo)
            : []
        }
        aoTrocar={(escolhidos) => {
          const faixa = FAIXAS_SCORE.find((f) => escolhidos.includes(f.rotulo));
          ir(faixa ? { scoreMin: faixa.min, scoreMax: faixa.max } : { scoreMin: null, scoreMax: null });
        }}
      />
    </>
  );

  return (
    <BarraDeFiltros
      rotulo="Filtros das empresas"
      quantos={ativos}
      nome="empresas"
      className={cn(pendente && "opacity-70")}
      aoLimpar={() => iniciar(() => router.push("/empresas"))}
      sempreVisivel={
        <>
          <form
            className="min-w-[200px] flex-1 md:max-w-[320px]"
            action={() => ir({ busca })}
          >
            <SearchField
              rotulo="Buscar empresa"
              name="busca"
              placeholder="Buscar por nome ou CNPJ"
              defaultValue={filtros.busca}
              onChange={(e) => setBusca(e.target.value)}
              className="h-toque md:h-controle"
            />
          </form>

          <SeletorDeOrdem
            opcoes={ORDENS}
            ordemAtual={filtros.ordem}
            decrescente={filtros.decrescente}
            href={(ordem, decrescente) =>
              `/empresas${queryDeEmpresas({
                ...filtros,
                ordem: ordem as FiltrosEmpresas["ordem"],
                decrescente,
                pagina: 1,
              })}`
            }
          />
        </>
      }
      etiquetas={
        etiquetas.length ? (
          <div className="flex flex-wrap items-center gap-2">
            {etiquetas.map((e) => (
              <button
                key={e.chave}
                type="button"
                onClick={e.remover}
                className="cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
                aria-label={`Remover filtro ${e.texto}`}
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
              onClick={() => iniciar(() => router.push("/empresas"))}
            >
              Limpar filtros
            </Button>
          </div>
        ) : null
      }
    >
      {seletores}
    </BarraDeFiltros>
  );
}
