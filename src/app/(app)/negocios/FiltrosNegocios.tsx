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
  ORDENS_NEGOCIOS,
  contarFiltrosNegocios,
  opcoesDeOrdem,
  queryDeNegocios,
  type FiltrosNegocios as Filtros,
} from "@/lib/filtros";
import { NATUREZA_ETAPA, rotuloDe } from "@/lib/rotulos";
import type { CampoDeEtapa, CidadeDosNegocios, Etapa, Produto } from "@/lib/consultas/negocios";
import { MICRORREGIOES_DA_CARTEIRA, microrregiaoDoLocal } from "@/lib/seletorCidades";

const ROTULO_DO_GRUPO: Record<string, string> = { A: "Grupo A", B: "Grupo B", C: "Grupo C", sem: "Sem grupo" };

const NATUREZAS = Object.keys(NATUREZA_ETAPA);

/** As mesmas chaves do cabeçalho da tabela, com os rótulos de filtros.ts. */
const ORDENS = opcoesDeOrdem(ORDENS_NEGOCIOS, ["rap", "anual", "setup", "mensal", "dias"]);

/** Sim/Não guarda "sim" e "nao"; os outros valores já vêm escritos. */
function rotuloDoValor(valor: string): string {
  if (valor === "sim") return "Sim";
  if (valor === "nao") return "Não";
  return valor;
}

export interface FiltrosNegociosProps {
  filtros: Filtros;
  /** Etapas do funil escolhido, que é o que faz sentido filtrar. */
  etapas: Etapa[];
  produtos: Produto[];
  responsaveis: { id: string; nome: string }[];
  meuId: string | null;
  /**
   * Campos do funil escolhido que dá para filtrar: lista e sim/não, os dois
   * com valores fechados (ADM-33, etapa C). Os outros tipos ficam de fora,
   * porque texto livre não vira seletor.
   */
  camposFiltraveis?: CampoDeEtapa[];
  /** Cidades das clínicas do funil, com quantos negócios cada uma tem. */
  cidades?: CidadeDosNegocios[];
}

function Seletor({
  rotulo,
  opcoes,
  valores,
  aoTrocar,
}: {
  rotulo: string;
  opcoes: { valor: string; rotulo: string }[];
  valores: string[];
  aoTrocar: (valores: string[]) => void;
}) {
  function alternar(valor: string) {
    aoTrocar(
      valores.includes(valor)
        ? valores.filter((v) => v !== valor)
        : [...valores, valor],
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
      {opcoes.map((opcao) => (
        <ItemDeEscolha
          key={opcao.valor}
          marcado={valores.includes(opcao.valor)}
          aoAlternar={() => alternar(opcao.valor)}
        >
          {opcao.rotulo}
        </ItemDeEscolha>
      ))}
    </Popover>
  );
}

export function FiltrosNegocios({
  filtros,
  etapas,
  produtos,
  responsaveis,
  meuId,
  camposFiltraveis = [],
  cidades = [],
}: FiltrosNegociosProps) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [busca, setBusca] = useState(filtros.busca);

  function ir(novos: Partial<Filtros>) {
    const proximos = { ...filtros, ...novos, pagina: 1 };
    iniciar(() => router.push(`/negocios${queryDeNegocios(proximos)}`));
  }

  const ativos = contarFiltrosNegocios(filtros);

  // Filtro regional: microrregiões da carteira com a contagem de negócios, e
  // cidades restritas às microrregiões marcadas (quando há alguma).
  const porRegiao = new Map<string, number>();
  for (const c of cidades) {
    const micro = microrregiaoDoLocal(c.local);
    if (micro) porRegiao.set(micro, (porRegiao.get(micro) ?? 0) + c.quantos);
  }
  const opcoesDeRegiao = MICRORREGIOES_DA_CARTEIRA.filter(
    (r) => porRegiao.has(r.nome) || filtros.regiao.includes(r.nome),
  ).map((r) => ({ valor: r.nome, rotulo: `${r.nome} · ${r.uf} (${porRegiao.get(r.nome) ?? 0})` }));
  const opcoesDeCidade = cidades
    .filter(
      (c) =>
        !filtros.regiao.length ||
        filtros.regiao.includes(microrregiaoDoLocal(c.local) ?? "") ||
        filtros.cidade.includes(c.local),
    )
    .map((c) => ({ valor: c.local, rotulo: `${c.local} (${c.quantos})` }));
  const souEu = filtros.responsavel.includes("eu");

  const etiquetas: Array<{ chave: string; texto: string; remover: () => void }> = [
    ...filtros.etapa.map((v) => ({
      chave: `et-${v}`,
      texto: etapas.find((e) => e.id === v)?.nome ?? "Etapa",
      remover: () => ir({ etapa: filtros.etapa.filter((x) => x !== v) }),
    })),
    ...filtros.natureza.map((v) => ({
      chave: `nat-${v}`,
      texto: rotuloDe(NATUREZA_ETAPA, v),
      remover: () => ir({ natureza: filtros.natureza.filter((x) => x !== v) }),
    })),
    ...filtros.responsavel.map((v) => ({
      chave: `resp-${v}`,
      texto:
        v === "eu"
          ? "Meus negócios"
          : v === "sem"
            ? "Sem responsável"
            : (responsaveis.find((r) => r.id === v)?.nome ?? "Responsável"),
      remover: () => ir({ responsavel: filtros.responsavel.filter((x) => x !== v) }),
    })),
    ...filtros.regiao.map((v) => ({
      chave: `reg-${v}`,
      texto: `Região ${v}`,
      remover: () => ir({ regiao: filtros.regiao.filter((x) => x !== v) }),
    })),
    ...filtros.cidade.map((v) => ({
      chave: `cid-${v}`,
      texto: v,
      remover: () => ir({ cidade: filtros.cidade.filter((x) => x !== v) }),
    })),
    ...filtros.grupo.map((v) => ({
      chave: `gr-${v}`,
      texto: ROTULO_DO_GRUPO[v] ?? v,
      remover: () => ir({ grupo: filtros.grupo.filter((x) => x !== v) }),
    })),
    ...filtros.produto.map((v) => ({
      chave: `prod-${v}`,
      texto: produtos.find((p) => p.id === v)?.nome ?? "Produto",
      remover: () => ir({ produto: filtros.produto.filter((x) => x !== v) }),
    })),
  ];

  if (filtros.previsaoDe || filtros.previsaoAte) {
    etiquetas.push({
      chave: "previsao",
      texto: `Previsão ${filtros.previsaoDe || "…"} a ${filtros.previsaoAte || "…"}`,
      remover: () => ir({ previsaoDe: "", previsaoAte: "" }),
    });
  }
  if (filtros.situacao !== "abertos") {
    etiquetas.push({
      chave: "situacao",
      texto: filtros.situacao === "todos" ? "Abertos e fechados" : "Só fechados",
      remover: () => ir({ situacao: "abertos" }),
    });
  }
  if (filtros.semTarefa) {
    etiquetas.push({
      chave: "sem-tarefa",
      texto: "Sem tarefa",
      remover: () => ir({ semTarefa: false }),
    });
  }

  const campoEscolhido = camposFiltraveis.find((c) => c.id === filtros.campo);
  if (campoEscolhido && filtros.campoValor) {
    etiquetas.push({
      chave: "campo",
      texto: `${campoEscolhido.nome}: ${rotuloDoValor(filtros.campoValor)}`,
      remover: () => ir({ campo: "", campoValor: "" }),
    });
  }

  const seletores = (
    <>
      <Seletor
        rotulo="Região"
        opcoes={opcoesDeRegiao}
        valores={filtros.regiao}
        aoTrocar={(regiao) => ir({ regiao })}
      />
      <Seletor
        rotulo="Cidade"
        opcoes={opcoesDeCidade}
        valores={filtros.cidade}
        aoTrocar={(cidade) => ir({ cidade })}
      />
      <Seletor
        rotulo="Grupo"
        opcoes={["A", "B", "C", "sem"].map((g) => ({ valor: g, rotulo: ROTULO_DO_GRUPO[g] }))}
        valores={filtros.grupo}
        aoTrocar={(grupo) => ir({ grupo })}
      />
      <Seletor
        rotulo="Etapa"
        opcoes={etapas.map((e) => ({ valor: e.id, rotulo: e.nome }))}
        valores={filtros.etapa}
        aoTrocar={(etapa) => ir({ etapa })}
      />
      <Seletor
        rotulo="Natureza"
        opcoes={NATUREZAS.map((n) => ({ valor: n, rotulo: rotuloDe(NATUREZA_ETAPA, n) }))}
        valores={filtros.natureza}
        aoTrocar={(natureza) => ir({ natureza })}
      />
      <Seletor
        rotulo="Responsável"
        opcoes={[
          ...(meuId ? [{ valor: "eu", rotulo: "Meus negócios" }] : []),
          { valor: "sem", rotulo: "Sem responsável" },
          ...responsaveis
            .filter((r) => r.id !== meuId)
            .map((r) => ({ valor: r.id, rotulo: r.nome })),
        ]}
        valores={filtros.responsavel}
        aoTrocar={(responsavel) => ir({ responsavel })}
      />
      <Seletor
        rotulo="Produto"
        opcoes={produtos.map((p) => ({ valor: p.id, rotulo: p.nome }))}
        valores={filtros.produto}
        aoTrocar={(produto) => ir({ produto })}
      />
      <Seletor
        rotulo="Situação"
        opcoes={[
          { valor: "abertos", rotulo: "Só abertos" },
          { valor: "fechados", rotulo: "Só fechados" },
          { valor: "todos", rotulo: "Abertos e fechados" },
        ]}
        valores={[filtros.situacao]}
        aoTrocar={(escolhidos) => {
          const nova = escolhidos.find((v) => v !== filtros.situacao);
          ir({ situacao: (nova as Filtros["situacao"]) ?? "todos" });
        }}
      />

      <label className="inline-flex h-toque cursor-pointer items-center gap-2 rounded-controle border border-linha bg-superficie px-3 text-[13px] font-semibold text-texto-2 md:h-controle">
        <input
          type="checkbox"
          checked={filtros.semTarefa}
          onChange={(e) => ir({ semTarefa: e.target.checked })}
          className="size-4 accent-acento"
        />
        Sem tarefa
      </label>

      {/* Filtro por um campo da etapa, quando o funil tem algum fechado. */}
      {camposFiltraveis.length ? (
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Campo da etapa"
            value={filtros.campo}
            onChange={(e) => ir({ campo: e.target.value, campoValor: "" })}
            className="h-toque rounded-controle border border-linha bg-superficie px-2 text-[12.5px] text-texto md:h-controle"
          >
            <option value="">Campo da etapa</option>
            {camposFiltraveis.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>

          {campoEscolhido ? (
            <select
              aria-label={`Valor de ${campoEscolhido.nome}`}
              value={filtros.campoValor}
              onChange={(e) => ir({ campoValor: e.target.value })}
              className="h-toque rounded-controle border border-linha bg-superficie px-2 text-[12.5px] text-texto md:h-controle"
            >
              <option value="">Qualquer valor</option>
              {(campoEscolhido.tipo === "sim_nao"
                ? ["sim", "nao"]
                : campoEscolhido.opcoes
              ).map((v) => (
                <option key={v} value={v}>
                  {rotuloDoValor(v)}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-center gap-1.5">
        <label className="flex items-center gap-1.5 text-[12px] text-texto-suave">
          Previsão
          <input
            type="date"
            value={filtros.previsaoDe}
            onChange={(e) => ir({ previsaoDe: e.target.value })}
            className="h-toque rounded-controle border border-linha bg-superficie px-2 text-[12.5px] text-texto md:h-controle"
          />
        </label>
        <span className="text-[12px] text-texto-suave">a</span>
        <input
          type="date"
          aria-label="Previsão até"
          value={filtros.previsaoAte}
          onChange={(e) => ir({ previsaoAte: e.target.value })}
          className="h-toque rounded-controle border border-linha bg-superficie px-2 text-[12.5px] text-texto md:h-controle"
        />
      </div>
    </>
  );

  function limpar() {
    iniciar(() =>
      router.push(
        `/negocios${queryDeNegocios({
          ...filtros,
          busca: "",
          etapa: [],
          natureza: [],
          responsavel: [],
          produto: [],
          previsaoDe: "",
          previsaoAte: "",
          situacao: "abertos",
          semTarefa: false,
          regiao: [],
          cidade: [],
          grupo: [],
          campo: "",
          campoValor: "",
          pagina: 1,
        })}`,
      ),
    );
  }

  return (
    <BarraDeFiltros
      quantos={ativos}
      nome="negócios"
      className={cn(pendente && "opacity-70")}
      aoLimpar={limpar}
      sempreVisivel={
        <>
          <form
            className="min-w-[200px] flex-1 md:max-w-[320px]"
            action={() => ir({ busca })}
          >
            <SearchField
              rotulo="Buscar negócio"
              name="busca"
              placeholder="Buscar por título, empresa ou contato"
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
              `/negocios${queryDeNegocios({
                ...filtros,
                ordem: ordem as Filtros["ordem"],
                decrescente,
                pagina: 1,
              })}`
            }
          />

          {/* Atalho visível, sem precisar abrir o seletor (heurística 6). */}
          {meuId ? (
            <button
              type="button"
              onClick={() =>
                ir({
                  responsavel: souEu
                    ? filtros.responsavel.filter((v) => v !== "eu")
                    : [...filtros.responsavel, "eu"],
                })
              }
              aria-pressed={souEu}
              className={cn(
                "inline-flex h-toque cursor-pointer items-center rounded-controle border px-3 text-[13px] font-semibold md:h-controle",
                souEu
                  ? "border-acento bg-tag-fundo text-tag-texto"
                  : "border-linha bg-superficie text-texto-2",
              )}
            >
              Meus negócios
            </button>
          ) : null}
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
            <Button variante="fantasma" onClick={limpar}>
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
