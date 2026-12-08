"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Card } from "@/components/ui";
import { cn } from "@/lib/cn";
import { COR_DO_GRUPO, linkDoInstagram } from "@/lib/regiao";
import type { ItemDeRaspagem } from "@/lib/consultas/raspagem";
import { importarSelecionadas } from "./acoes";

const SITUACAO: Record<string, string> = { novo: "Nova", ja_no_crm: "Já no CRM", importado: "Importada" };

export function TabelaDeItens({
  raspagemId,
  itens,
  podeImportar,
}: {
  raspagemId: string;
  itens: ItemDeRaspagem[];
  podeImportar: boolean;
}) {
  const router = useRouter();
  const novos = useMemo(() => itens.filter((i) => i.situacao === "novo"), [itens]);
  const [marcados, setMarcados] = useState<Set<string>>(
    () => new Set(novos.filter((i) => i.grupo === "A" || i.grupo === "B").map((i) => i.id)),
  );
  const [aviso, setAviso] = useState<{ tom: "ok" | "erro"; texto: string } | null>(null);
  const [pendente, iniciar] = useTransition();

  const contagem = { A: 0, B: 0, C: 0 } as Record<string, number>;
  for (const i of novos) if (i.grupo) contagem[i.grupo] += 1;

  function alternar(id: string) {
    setMarcados((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function marcarGrupos(grupos: string[]) {
    setMarcados(new Set(novos.filter((i) => i.grupo && grupos.includes(i.grupo)).map((i) => i.id)));
  }

  function importar() {
    setAviso(null);
    iniciar(async () => {
      const r = await importarSelecionadas(raspagemId, [...marcados]);
      if (r.erro) setAviso({ tom: "erro", texto: r.erro });
      else {
        setAviso({ tom: "ok", texto: `${r.importados} clínica${r.importados === 1 ? "" : "s"} na etapa Raspada.` });
        setMarcados(new Set());
        router.refresh();
      }
    });
  }

  return (
    <Card
      titulo={`${itens.length} clínicas encontradas`}
      subtitulo={`${novos.length} novas: ${contagem.A} A, ${contagem.B} B, ${contagem.C} C. Grupo provisório, sem a capacidade de pagar.`}
      semPadding
      acao={
        podeImportar && novos.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button variante="fantasma" onClick={() => marcarGrupos(["A"])}>Só A</Button>
            <Button variante="fantasma" onClick={() => marcarGrupos(["A", "B"])}>A e B</Button>
            <Button variante="fantasma" onClick={() => marcarGrupos(["A", "B", "C"])}>Todas</Button>
            <Button variante="primario" onClick={importar} disabled={pendente || marcados.size === 0}>
              {pendente ? "Importando…" : `Importar ${marcados.size}`}
            </Button>
          </div>
        ) : null
      }
    >
      {aviso ? (
        <p className={cn("px-5 py-2 text-sm", aviso.tom === "erro" ? "text-erro" : "text-acento")}>{aviso.texto}</p>
      ) : null}
      <div className="max-h-[70vh] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-superficie text-left text-xs uppercase tracking-[0.06em] text-texto-suave">
            <tr>
              <th className="w-10 px-4 py-2" />
              <th className="px-2 py-2 font-semibold">Clínica</th>
              <th className="px-2 py-2 font-semibold">Cidade</th>
              <th className="px-2 py-2 text-right font-semibold">Score</th>
              <th className="px-2 py-2 font-semibold">Contato</th>
              <th className="px-4 py-2 font-semibold">Situação</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((i) => {
              const insta = linkDoInstagram(i.instagram);
              const selecionavel = podeImportar && i.situacao === "novo";
              return (
                <tr key={i.id} className="border-t border-linha">
                  <td className="px-4 py-2">
                    {selecionavel ? (
                      <input
                        type="checkbox"
                        aria-label={`Importar ${i.nome}`}
                        checked={marcados.has(i.id)}
                        onChange={() => alternar(i.id)}
                        className="accent-[var(--acento)]"
                      />
                    ) : null}
                  </td>
                  <td className="px-2 py-2">
                    <div className="font-medium">{i.nome}</div>
                    <div className="text-xs text-texto-suave">
                      {i.categoria_google ?? ""}
                      {i.nota_google !== null ? ` · ${i.nota_google} (${i.avaliacoes_google ?? 0} avaliações)` : ""}
                    </div>
                  </td>
                  <td className="px-2 py-2">
                    {i.cidade ?? "—"}
                    {i.bairro ? <div className="text-xs text-texto-suave">{i.bairro}</div> : null}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-full" style={{ background: COR_DO_GRUPO[(i.grupo as "A" | "B" | "C") ?? "sem"] ?? COR_DO_GRUPO.sem }} />
                      {i.grupo ?? "—"} · {i.score_parcial}
                    </span>
                  </td>
                  <td className="px-2 py-2 text-xs">
                    {insta ? (
                      <a href={insta} target="_blank" rel="noopener noreferrer" className="underline">
                        {i.instagram}
                      </a>
                    ) : (
                      <span className="text-texto-suave">sem Instagram</span>
                    )}
                    {i.whatsapp ? <div className="text-texto-suave">WhatsApp</div> : null}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {i.empresa_id ? (
                      <Link href={`/empresas/${i.empresa_id}`} className="underline">
                        {SITUACAO[i.situacao] ?? i.situacao}
                      </Link>
                    ) : (
                      SITUACAO[i.situacao] ?? i.situacao
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
