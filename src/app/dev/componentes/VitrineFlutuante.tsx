"use client";

import { useState } from "react";
import {
  Button,
  Card,
  Icone,
  ItemDeEscolha,
  Menu,
  Popover,
  StatusBadge,
} from "@/components/ui";

const ETAPAS = [
  "Qualificação",
  "Diagnóstico",
  "Proposta",
  "Negociação",
  "Fechado",
];

/** Quinze itens: é o que força a rolagem dentro do painel. */
const QUINZE = Array.from({ length: 15 }, (_, i) => `Opção ${i + 1}`);

export function VitrineFlutuante() {
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [marcadas, setMarcadas] = useState<string[]>([]);

  function alternar(valor: string) {
    setMarcadas((atual) =>
      atual.includes(valor) ? atual.filter((v) => v !== valor) : [...atual, valor],
    );
  }

  const menuDeEtapas = (
    <Menu
      titulo="Mover para…"
      largura={240}
      gatilho={(p) => (
        <Button {...p} icone="seta">
          Mover para…
        </Button>
      )}
      itens={ETAPAS.map((nome) => ({
        chave: nome,
        aoEscolher: () => setEscolhida(nome),
        conteudo: <StatusBadge tom={nome === "Fechado" ? "sucesso" : "neutro"}>{nome}</StatusBadge>,
      }))}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 max-w-[640px] text-[13px] text-texto-suave">
        Menu e popover do sistema. Desenhados num portal, em{" "}
        <code>position: fixed</code>, então nenhum <code>overflow-hidden</code>{" "}
        os corta. Abaixo de 768 px os quatro viram folha de baixo: estreite a
        janela para conferir. Último escolhido:{" "}
        <strong className="text-texto">{escolhida ?? "nada ainda"}</strong>.
      </p>

      {/* 1. Dentro de um Card com overflow-hidden, que era o caso que cortava. */}
      <Card titulo="1 · Dentro de um Card com overflow-hidden">
        <p className="m-0 mb-3 text-[12.5px] text-texto-suave">
          O Card recorta os cantos das tabelas e continua recortando. O menu
          sai por cima dele porque não é mais filho dele.
        </p>
        <div className="flex flex-wrap gap-2">{menuDeEtapas}</div>
      </Card>

      {/* 2. Perto da borda direita: o shift empurra o painel para dentro. */}
      <Card titulo="2 · Encostado na borda direita">
        <p className="m-0 mb-3 text-[12.5px] text-texto-suave">
          O painel tem que deslocar para dentro, sem cortar nem gerar barra de
          rolagem na horizontal.
        </p>
        <div className="flex justify-end">
          <Menu
            titulo="Ações"
            largura={260}
            itens={[
              { chave: "ver", conteudo: "Ver no funil" },
              { chave: "dup", conteudo: "Duplicar" },
              { chave: "arq", conteudo: "Arquivar", perigo: true },
            ]}
            gatilho={(p) => (
              <button
                {...p}
                type="button"
                aria-label="Ações"
                className="inline-flex h-toque w-toque cursor-pointer items-center justify-center rounded-controle border border-linha text-texto-2 focus-visible:outline-2 focus-visible:outline-acento"
              >
                <span aria-hidden="true">⋯</span>
              </button>
            )}
          />
        </div>
      </Card>

      {/* 3. Quinze itens: o size() limita a altura e a lista rola por dentro. */}
      <Card titulo="3 · Popover com 15 itens">
        <p className="m-0 mb-3 text-[12.5px] text-texto-suave">
          O painel para de crescer no limite da tela e a lista rola por dentro.
          Marcadas: <strong className="text-texto">{marcadas.length}</strong>.
        </p>
        <Popover
          titulo="Quinze opções"
          largura={240}
          gatilho={(p) => (
            <button
              {...p}
              type="button"
              className="inline-flex h-toque cursor-pointer items-center gap-2 rounded-controle border border-linha bg-superficie px-3 text-[13px] font-semibold text-texto-2 focus-visible:outline-2 focus-visible:outline-acento md:h-controle"
            >
              Quinze opções
              {marcadas.length ? (
                <span className="tabular-nums">{marcadas.length}</span>
              ) : null}
              <Icone nome="seta" tamanho={14} />
            </button>
          )}
        >
          {QUINZE.map((opcao) => (
            <ItemDeEscolha
              key={opcao}
              marcado={marcadas.includes(opcao)}
              aoAlternar={() => alternar(opcao)}
            >
              {opcao}
            </ItemDeEscolha>
          ))}
        </Popover>
      </Card>

      {/*
        4. Perto da borda de baixo. O bloco alto empurra o gatilho para o fim
        da página: com pouco espaço embaixo, o `flip` abre o painel para cima.
      */}
      <Card titulo="4 · Encostado na borda de baixo">
        <p className="m-0 mb-3 text-[12.5px] text-texto-suave">
          Role até o fim da página e abra o menu: ele tem que abrir para cima.
        </p>
        <div className="flex h-[70dvh] flex-col justify-end rounded-card border border-dashed border-linha p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] text-texto-suave">Fim do bloco</span>
            <Menu
              titulo="Mover para…"
              largura={240}
              itens={ETAPAS.map((nome) => ({
                chave: nome,
                aoEscolher: () => setEscolhida(nome),
                conteudo: (
                  <StatusBadge tom={nome === "Fechado" ? "sucesso" : "neutro"}>
                    {nome}
                  </StatusBadge>
                ),
              }))}
              gatilho={(p) => (
                <Button {...p} icone="seta">
                  Mover para…
                </Button>
              )}
            />
          </div>
        </div>
      </Card>
    </div>
  );
}
