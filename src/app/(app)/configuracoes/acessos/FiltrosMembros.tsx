"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SearchField, Segmented } from "@/components/ui";
import { BarraDeFiltros } from "@/components/listas/BarraDeFiltros";
import { SeletorDeOrdem } from "@/components/listas/SeletorDeOrdem";
import { cn } from "@/lib/cn";
import {
  ORDENS_MEMBROS,
  contarFiltrosMembros,
  opcoesDeOrdem,
  queryDeMembros,
  type FiltrosMembros as Filtros,
} from "@/lib/filtros";
import type { OpcaoDePerfil } from "./AcoesMembro";

const ORDENS = opcoesDeOrdem(ORDENS_MEMBROS, ["acesso"]);

/**
 * Filtros da aba Membros. A regra da seção 8 da Bíblia vale aqui como em
 * qualquer consulta: filtro, ordem, página e Excel.
 */
export function FiltrosMembros({
  filtros,
  perfis,
}: {
  filtros: Filtros;
  perfis: OpcaoDePerfil[];
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [busca, setBusca] = useState(filtros.busca);

  function ir(novos: Partial<Filtros>) {
    const proximos = { ...filtros, ...novos, pagina: 1 };
    iniciar(() =>
      router.push(`/configuracoes/acessos${queryDeMembros(proximos)}`),
    );
  }

  return (
    <BarraDeFiltros
      rotulo="Filtros dos membros"
      quantos={contarFiltrosMembros(filtros)}
      nome="membros"
      className={cn(pendente && "opacity-70")}
      aoLimpar={() => iniciar(() => router.push("/configuracoes/acessos"))}
      sempreVisivel={
        <>
          <form
            className="min-w-[200px] flex-1 md:max-w-[320px]"
            action={() => ir({ busca })}
          >
            <SearchField
              rotulo="Buscar pessoa"
              name="busca"
              placeholder="Buscar por nome ou e-mail"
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
              `/configuracoes/acessos${queryDeMembros({
                ...filtros,
                ordem: ordem as Filtros["ordem"],
                decrescente,
                pagina: 1,
              })}`
            }
          />
        </>
      }
    >
      <label className="flex items-center gap-2 text-[12.5px] text-texto-suave">
        Perfil
        <select
          value={filtros.perfil}
          onChange={(e) => ir({ perfil: e.target.value })}
          className="h-controle rounded-controle border border-linha bg-fundo px-2.5 text-[13px] text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
        >
          <option value="">Todos</option>
          {perfis.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
          <option value="sem">Sem perfil</option>
        </select>
      </label>

      <Segmented
        rotulo="Super Admin"
        valor={filtros.superAdmin}
        onChange={(v) => ir({ superAdmin: v as Filtros["superAdmin"] })}
        opcoes={[
          { valor: "todos", rotulo: "Todos" },
          { valor: "sim", rotulo: "Super Admin" },
          { valor: "nao", rotulo: "Demais" },
        ]}
      />
    </BarraDeFiltros>
  );
}
