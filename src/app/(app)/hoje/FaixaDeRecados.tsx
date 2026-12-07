"use client";

import { useState, useTransition } from "react";
import { Icone } from "@/components/ui";
import { cn } from "@/lib/cn";
import { TOM_RECADO } from "@/lib/rotulos";
import type { Recado } from "@/lib/consultas/painelHoje";
import { dispensar } from "./acoesRecados";

/**
 * A faixa de recados do topo da tela Hoje (ADM-66).
 *
 * Sem recado vigente ela não existe: faixa vazia é ruído, e a tela Hoje já
 * tem o que dizer. A vigência é decidida no banco, pela policy de `recados`;
 * aqui só se desenha o que chegou.
 *
 * Dispensar é por pessoa e some na hora, antes de o servidor responder (lei
 * de Doherty). Se falhar, o recado volta e o erro aparece: a faixa não some
 * mentindo que o servidor aceitou. Recado fixado não tem o botão.
 *
 * No celular a faixa é cortada (ADM-74): cada recado pode ter título, texto e
 * link, e com dois vigentes a seção de tarefas — que é o motivo da tela
 * existir — nascia abaixo da dobra a 375 px. Fica **um** recado à vista, com
 * o texto em duas linhas, e o resto atrás de "Mais N recados". No computador
 * nada muda: lá sobra altura.
 */
export function FaixaDeRecados({ recados }: { recados: Recado[] }) {
  const [escondidos, setEscondidos] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [tudoAberto, setTudoAberto] = useState(false);
  const [, iniciar] = useTransition();

  const visiveis = recados.filter((r) => !escondidos.includes(r.id));
  if (visiveis.length === 0) return null;

  function dispensarRecado(id: string) {
    setEscondidos((atual) => [...atual, id]);
    setErro(null);
    iniciar(async () => {
      const estado = await dispensar(id);
      if (estado.erro) {
        setEscondidos((atual) => atual.filter((x) => x !== id));
        setErro(estado.erro);
      }
    });
  }

  return (
    <section aria-label="Recados" className="flex flex-col gap-2">
      {visiveis.map((recado, i) => {
        const tom = TOM_RECADO[recado.tom].tom;
        return (
          <div
            key={recado.id}
            className={cn(
              "flex-wrap items-start gap-3 rounded-card border px-4 py-3",
              // Do segundo em diante, só no computador enquanto não abrir.
              i > 0 && !tudoAberto ? "hidden md:flex" : "flex",
              tom === "atencao" && "border-atencao bg-atencao-fundo",
              tom === "sucesso" && "border-sucesso bg-sucesso-fundo",
              tom === "acento" && "border-acento bg-acento-fundo",
            )}
          >
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold">
                {recado.titulo}
                {recado.fixado ? (
                  <span className="text-[11px] font-normal text-texto-suave">fixado</span>
                ) : null}
              </span>
              {recado.texto ? (
                <span className="line-clamp-2 text-[12.5px] text-texto-2 md:line-clamp-none">
                  {recado.texto}
                </span>
              ) : null}
              {recado.link ? (
                <a
                  href={recado.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-fit items-center gap-1 text-[12.5px] text-acento no-underline hover:underline"
                >
                  Abrir
                  <Icone nome="externo" tamanho={12} />
                </a>
              ) : null}
            </div>

            {recado.fixado ? null : (
              <button
                type="button"
                onClick={() => dispensarRecado(recado.id)}
                aria-label={`Dispensar o recado ${recado.titulo}`}
                title="Dispensar. Some só para você."
                className="-mr-2 inline-flex h-toque w-toque flex-none cursor-pointer items-center justify-center rounded-controle text-texto-suave hover:text-texto focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 md:-mr-0 md:size-7"
              >
                <Icone nome="fechar" tamanho={14} />
              </button>
            )}
          </div>
        );
      })}

      {visiveis.length > 1 && !tudoAberto ? (
        <button
          type="button"
          onClick={() => setTudoAberto(true)}
          className="inline-flex h-toque cursor-pointer items-center justify-center rounded-controle border border-linha bg-superficie px-3 text-[12.5px] font-semibold text-texto-2 focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 md:hidden"
        >
          Mais {visiveis.length - 1} recado{visiveis.length - 1 === 1 ? "" : "s"}
        </button>
      ) : null}

      {erro ? <span className="text-xs text-erro">{erro}</span> : null}
    </section>
  );
}
