"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Menu, StatusBadge } from "@/components/ui";
import { tomDaNatureza } from "@/lib/rotulos";
import type { CampoDaEtapa } from "@/lib/campos";
import type { Etapa, MotivoPerda, NegocioDaLista } from "@/lib/consultas/negocios";
import { moverEtapa } from "../acoes";
import { camposPendentesDaEtapa } from "../acoesCampos";
import { DialogoMover } from "../DialogoMover";

/**
 * "Mover para…" do detalhe. É o caminho do celular, onde arrastar não vale
 * (critério 14), e serve igual no computador. A etapa de destino pode pedir
 * campos obrigatórios, motivo de perda, ou os dois: o formulário curto é o
 * mesmo do kanban.
 */
export function MoverPara({
  negocio,
  etapas,
  motivos,
}: {
  negocio: NegocioDaLista;
  etapas: Etapa[];
  motivos: MotivoPerda[];
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [pedindo, setPedindo] = useState<{
    etapa: Etapa;
    campos: CampoDaEtapa[];
  } | null>(null);

  function escolher(etapa: Etapa) {
    setErro(null);

    const id = negocio.id;
    if (!id || etapa.id === negocio.etapa_id) return;

    iniciar(async () => {
      // Pergunta ao banco o que falta antes de tentar mover: assim a tela
      // mostra o formulário curto em vez de um erro do gatilho.
      const pendentes = await camposPendentesDaEtapa(id, etapa.id);

      if (pendentes.erro) {
        setErro(pendentes.erro);
        return;
      }

      if (pendentes.campos.length || etapa.natureza === "perdido") {
        setPedindo({ etapa, campos: pendentes.campos });
        return;
      }

      const estado = await moverEtapa(id, etapa.id);
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="w-full md:w-auto">
      <Menu
        titulo="Mover para…"
        largura={240}
        gatilho={(p) => (
          <Button
            {...p}
            icone="seta"
            disabled={pendente}
            /* Ação principal da tela: linha cheia no celular. */
            className="w-full md:w-auto"
          >
            {pendente ? "Movendo…" : "Mover para…"}
          </Button>
        )}
        itens={etapas.map((etapa) => ({
          chave: etapa.id,
          desativado: etapa.id === negocio.etapa_id,
          aoEscolher: () => escolher(etapa),
          conteudo: (
            <StatusBadge tom={tomDaNatureza(etapa.natureza)}>{etapa.nome}</StatusBadge>
          ),
        }))}
      />

      {erro ? (
        <p role="alert" className="mt-1.5 text-[12px] text-erro">
          {erro}
        </p>
      ) : null}

      {pedindo ? (
        <DialogoMover
          negocioId={negocio.id as string}
          negocioTitulo={negocio.titulo ?? "Negócio"}
          etapaId={pedindo.etapa.id}
          etapaNome={pedindo.etapa.nome}
          campos={pedindo.campos}
          pedeMotivo={pedindo.etapa.natureza === "perdido"}
          motivos={motivos}
          aoCancelar={() => setPedindo(null)}
          aoMover={() => {
            setPedindo(null);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
