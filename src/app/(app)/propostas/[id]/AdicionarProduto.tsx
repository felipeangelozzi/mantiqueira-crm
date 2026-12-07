"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Icone, SearchField, Tag } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  produtosDisponiveis,
  semCobranca,
  type ProdutoParaProposta,
} from "@/lib/proposta";
import { adicionarProduto } from "../acoes";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

export interface AdicionarProdutoProps {
  propostaId: string;
  catalogo: ProdutoParaProposta[];
  /** Os que já estão na proposta somem da lista: o banco recusaria repetido. */
  idsNaProposta: string[];
  /** Abre a seção do produto novo e rola até ela. */
  aoAdicionar: (itemId: string) => void;
}

/**
 * "Adicionar produto" do rascunho (ADM-43). Abre um diálogo com busca, no
 * mesmo padrão das buscas do formulário de negócio, porque o produto aqui
 * precisa mostrar mais que o nome: a linha de negócio e o que ele cobra.
 */
export function AdicionarProduto({
  propostaId,
  catalogo,
  idsNaProposta,
  aoAdicionar,
}: AdicionarProdutoProps) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <Button
        icone="mais"
        variante="secundario"
        className="self-start"
        onClick={() => setAberto(true)}
      >
        Adicionar produto
      </Button>

      {aberto ? (
        <Dialogo
          propostaId={propostaId}
          catalogo={catalogo}
          idsNaProposta={idsNaProposta}
          aoFechar={() => setAberto(false)}
          aoAdicionar={(itemId) => {
            setAberto(false);
            aoAdicionar(itemId);
          }}
        />
      ) : null}
    </>
  );
}

function Dialogo({
  propostaId,
  catalogo,
  idsNaProposta,
  aoFechar,
  aoAdicionar,
}: Omit<AdicionarProdutoProps, "aoAdicionar"> & {
  aoFechar: () => void;
  aoAdicionar: (itemId: string) => void;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [termo, setTermo] = useState("");
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [quantidade, setQuantidade] = useState("1");

  const disponiveis = produtosDisponiveis(catalogo, idsNaProposta, termo);
  const nenhumSobrou = catalogo.length > 0 && catalogo.length === idsNaProposta.length;

  function confirmar() {
    if (!escolhido) return;
    setErro(null);

    iniciar(async () => {
      const estado = await adicionarProduto(propostaId, escolhido, quantidade);
      if (estado.erro || !estado.id) {
        // A mensagem do banco já vem em português e diz o que houve.
        setErro(estado.erro ?? "Não foi possível adicionar o produto.");
        return;
      }
      router.refresh();
      aoAdicionar(estado.id);
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Adicionar produto à proposta"
      className="fixed inset-0 z-modal flex items-end justify-center overflow-y-auto bg-espaco-profundo/70 p-0 md:items-start md:p-6"
    >
      <div className="flex max-h-full w-full max-w-[560px] flex-col overflow-y-auto rounded-t-painel border border-linha bg-superficie md:rounded-painel">
        <header className="flex items-center justify-between gap-3 border-b border-linha px-5 py-4">
          <h2 className="m-0 text-[17px] font-semibold">Adicionar produto</h2>
          <button
            type="button"
            aria-label="Fechar"
            onClick={aoFechar}
            disabled={pendente}
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-controle text-texto-suave hover:bg-superficie-2"
          >
            <Icone nome="fechar" tamanho={16} />
          </button>
        </header>

        <div className="flex flex-col gap-3 px-5 py-4">
          <p className="m-0 text-[12.5px] text-texto-suave">
            O produto entra com o texto, o que está incluso, as condições
            padrão e as cobranças do catálogo. Depois dá para ajustar tudo
            nesta proposta, sem mexer no catálogo.
          </p>

          {catalogo.length === 0 ? (
            <p className="m-0 rounded-card border border-dashed border-linha px-3 py-6 text-center text-[12.5px] text-texto-suave">
              Nenhum produto ativo no catálogo. O admin cadastra em
              Configurações.
            </p>
          ) : nenhumSobrou ? (
            <p className="m-0 rounded-card border border-dashed border-linha px-3 py-6 text-center text-[12.5px] text-texto-suave">
              Todos os produtos do catálogo já estão nesta proposta.
            </p>
          ) : (
            <>
              <SearchField
                rotulo="Buscar produto"
                placeholder="Buscar por nome ou linha de negócio"
                value={termo}
                onChange={(e) => setTermo(e.target.value)}
              />

              {disponiveis.length === 0 ? (
                <p className="m-0 text-[12.5px] text-texto-suave">
                  Nenhum produto com esse termo.
                </p>
              ) : (
                <ul className="m-0 flex max-h-[280px] list-none flex-col gap-1 overflow-y-auto p-0">
                  {disponiveis.map((produto) => {
                    const marcado = escolhido === produto.id;
                    return (
                      <li key={produto.id}>
                        <button
                          type="button"
                          aria-pressed={marcado}
                          onClick={() => setEscolhido(produto.id)}
                          className={cn(
                            "flex w-full cursor-pointer flex-col items-start gap-1 rounded-card border px-3 py-2.5 text-left",
                            marcado
                              ? "border-acento bg-acento-fundo"
                              : "border-linha hover:bg-superficie-2",
                          )}
                        >
                          <span className="flex w-full items-center gap-2">
                            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-texto">
                              {produto.nome}
                            </span>
                            {semCobranca(produto) ? (
                              <Tag variante="contorno">Sem cobrança</Tag>
                            ) : null}
                          </span>
                          <span className="text-[12px] text-texto-suave">
                            {produto.linhaNome ?? "Sem linha de negócio"}
                          </span>
                          <span className="text-[11.5px] tabular-nums text-texto-2">
                            {produto.cobrancas.length
                              ? produto.cobrancas.join(" · ")
                              : "Entra valendo zero até alguém informar o preço."}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <label className="flex max-w-[160px] flex-col gap-1.5 text-[12.5px] text-texto-suave">
                Quantidade
                <input
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                  inputMode="decimal"
                  className={cn(ENTRADA, "tabular-nums")}
                />
              </label>
            </>
          )}

          {erro ? (
            <p role="alert" className="m-0 text-[12.5px] text-erro">
              {erro}
            </p>
          ) : null}
        </div>

        <footer className="sticky bottom-0 flex justify-end gap-2 border-t border-linha bg-superficie px-5 pb-[calc(14px+env(safe-area-inset-bottom,0px))] pt-3.5 md:pb-3.5">
          <Button onClick={aoFechar} disabled={pendente}>
            Cancelar
          </Button>
          <Button
            variante="primario"
            disabled={pendente || !escolhido}
            onClick={confirmar}
          >
            {pendente ? "Adicionando…" : "Adicionar"}
          </Button>
        </footer>
      </div>
    </div>
  );
}
