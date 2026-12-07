"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Segmented } from "@/components/ui";
import { cn } from "@/lib/cn";
import { valorDaVisao, type VisaoDoDia } from "@/lib/blocosHoje";

export interface SeletorDoDiaProps {
  visao: VisaoDoDia;
}

/**
 * "Meu dia" ou "Dia do time", no topo da tela Hoje (ADM-66).
 *
 * Duas posições, não três: o filtro por pessoa saiu em 21/10/2026. Quem
 * precisa olhar o trabalho de alguém em particular tem as consultas de
 * Negócios e Tarefas, com filtro de responsável, ordenação e Excel; aqui ele
 * era um terceiro estado para uma pergunta de dois lados, e uma lista
 * suspensa que crescia com o time.
 *
 * Controle segmentado porque são duas opções fixas e excludentes, e porque a
 * escolha tem de estar à vista sem abrir nada (heurística 6). Só o Super
 * Admin vê o seletor, e quem decide isso é a página: este componente nem
 * sabe o que é um Super Admin.
 *
 * Nada aqui abre acesso: pedir o dia do time traz o que a regra de linha
 * deixar.
 */
export function SeletorDoDia({ visao }: SeletorDoDiaProps) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();

  return (
    <Segmented
      rotulo="De quem é o dia"
      valor={valorDaVisao(visao)}
      onChange={(valor) =>
        iniciar(() => router.push(valor === "time" ? "/hoje?dia=time" : "/hoje"))
      }
      opcoes={[
        { valor: "meu", rotulo: "Meu dia" },
        { valor: "time", rotulo: "Dia do time" },
      ]}
      className={cn(pendente && "opacity-70")}
    />
  );
}
