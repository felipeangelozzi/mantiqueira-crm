"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Segmented } from "@/components/ui";
import {
  IconeDaVisibilidade,
  QuemVeOFunil,
} from "@/components/funil/QuemVeOFunil";
import { cn } from "@/lib/cn";
import { queryDeNegocios, type FiltrosNegocios } from "@/lib/filtros";
import { ehVisibilidadeFunil, VISIBILIDADE_FUNIL } from "@/lib/rotulos";
import { COOKIE_VISAO, type VisaoNegocios } from "@/lib/visaoNegocios";
import type { Funil } from "@/lib/consultas/negocios";

/**
 * Seletor de funil e alternância Kanban | Lista. A escolha da visão vai para
 * um cookie, como o tema, e volta igual na próxima visita.
 */
export function Visoes({
  funis,
  funilAtual,
  filtros,
  visao,
  superAdmin,
}: {
  funis: Funil[];
  funilAtual: string;
  filtros: FiltrosNegocios;
  /** null quando ainda não há cookie: o CSS escolhe o padrão. */
  visao: VisaoNegocios | null;
  /** Só o Super Admin muda quem vê o funil (ADM-65). */
  superAdmin: boolean;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();

  const funilEscolhido = funis.find((f) => f.id === funilAtual) ?? funis[0] ?? null;
  const visibilidade = ehVisibilidadeFunil(funilEscolhido?.visibilidade)
    ? funilEscolhido.visibilidade
    : "todos";

  function trocarFunil(id: string) {
    iniciar(() =>
      router.push(
        `/negocios${queryDeNegocios({ ...filtros, funil: id, etapa: [], pagina: 1 })}`,
      ),
    );
  }

  function trocarVisao(nova: string) {
    document.cookie = `${COOKIE_VISAO}=${nova}; path=/; max-age=31536000; samesite=lax`;
    iniciar(() => router.refresh());
  }

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3",
        pendente && "opacity-70",
      )}
    >
      <label className="flex items-center gap-2 text-[12.5px] text-texto-suave">
        Funil
        <select
          value={funilAtual}
          onChange={(e) => trocarFunil(e.target.value)}
          className="h-controle rounded-controle border border-linha bg-superficie px-3 text-[13px] font-semibold text-texto"
        >
          {funis.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nome}
            </option>
          ))}
        </select>
      </label>

      {/*
        O sinal de que este funil não é de todo mundo. Fica fora do `select`,
        porque `option` não aceita ícone, e some quando a visibilidade é
        `todos`: ausência de ícone já quer dizer "todo mundo".
      */}
      {visibilidade !== "todos" ? (
        <span
          title={VISIBILIDADE_FUNIL[visibilidade].explica}
          className="inline-flex items-center gap-1.5 text-[12px] text-texto-suave"
        >
          <IconeDaVisibilidade visibilidade={visibilidade} />
          {VISIBILIDADE_FUNIL[visibilidade].rotulo}
        </span>
      ) : null}

      {superAdmin && funilEscolhido ? (
        <QuemVeOFunil
          funilId={funilEscolhido.id}
          funilNome={funilEscolhido.nome}
          como="icone"
          visibilidadeAtual={visibilidade}
        />
      ) : null}

      <Segmented
        rotulo="Visão dos negócios"
        valor={visao ?? undefined}
        valorInicial="kanban"
        opcoes={[
          { valor: "kanban", rotulo: "Kanban" },
          { valor: "lista", rotulo: "Lista" },
        ]}
        onChange={trocarVisao}
        // Sem cookie, o destaque do botão seguiria o padrão do computador
        // mesmo no celular, onde a lista é que aparece. Esconder evita dizer
        // uma coisa e mostrar outra; na primeira escolha ele volta.
        className={visao ? undefined : "hidden md:inline-flex"}
      />

      {visao ? null : (
        <SegmentedSoCelular aoTrocar={trocarVisao} />
      )}
    </div>
  );
}

/** Mesma alternância, com a Lista marcada, para o celular sem cookie. */
function SegmentedSoCelular({ aoTrocar }: { aoTrocar: (v: string) => void }) {
  return (
    <Segmented
      rotulo="Visão dos negócios"
      valor="lista"
      opcoes={[
        { valor: "kanban", rotulo: "Kanban" },
        { valor: "lista", rotulo: "Lista" },
      ]}
      onChange={aoTrocar}
      className="md:hidden"
    />
  );
}
