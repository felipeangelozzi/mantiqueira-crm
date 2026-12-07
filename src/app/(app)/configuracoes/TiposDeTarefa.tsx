"use client";

import { useState, useTransition } from "react";
import { Banner, Button, Card, IconeTarefa, Switch, Tag, TextField } from "@/components/ui";
import {
  COR_PADRAO,
  CORES_DE_TAREFA,
  ICONE_PADRAO,
  ICONES_DE_TAREFA,
  ordenarTiposDeTarefa,
  validarTipoDeTarefa,
  type TipoDeTarefa,
} from "@/lib/tiposTarefa";
import { cn } from "@/lib/cn";
import { alternarTipo, excluirTipo, moverTipo, salvarTipo, type EstadoTipo } from "./acoesTiposTarefa";

interface Rascunho {
  id: string | null;
  nome: string;
  icone: string;
  cor: string;
}

const NOVO: Rascunho = { id: null, nome: "", icone: ICONE_PADRAO, cor: COR_PADRAO };

/**
 * Configurações > Tipos de tarefa.
 *
 * A lista é a mesma que o seletor de tarefa nova, os filtros, o Excel e o MCP
 * leem de `tarefa_tipos`. Nada some do histórico: inativar tira do seletor e
 * mantém nome e ícone nas tarefas antigas. Excluir só vale para tipo criado
 * aqui e ainda sem tarefa; o banco recusa o resto com a mensagem pronta, que
 * a tela repete.
 *
 * O ícone e a cor vêm de grades curtas (lei de Hick) e a cor nunca é o único
 * sinal: o tipo aparece sempre com ícone e nome.
 */
export function TiposDeTarefa({
  tipos,
  podeEditar,
}: {
  tipos: TipoDeTarefa[];
  podeEditar: boolean;
}) {
  const ordenados = ordenarTiposDeTarefa(tipos);
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [estado, setEstado] = useState<EstadoTipo>({});
  const [erroDoNome, setErroDoNome] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();

  function rodar(acao: () => Promise<EstadoTipo>, depois?: () => void) {
    iniciar(async () => {
      const resultado = await acao();
      setEstado(resultado);
      if (!resultado.erro) depois?.();
    });
  }

  function salvar() {
    if (!rascunho) return;
    const validacao = validarTipoDeTarefa(rascunho);
    if (!validacao.ok) {
      setErroDoNome(validacao.erro);
      return;
    }
    setErroDoNome(null);
    rodar(() => salvarTipo(rascunho.id, validacao.tipo), () => setRascunho(null));
  }

  function mover(indice: number, direcao: -1 | 1) {
    const a = ordenados[indice];
    const b = ordenados[indice + direcao];
    if (!a || !b) return;
    // Empate de ordem (dois tipos com o mesmo número) vira troca de verdade.
    const ordemA = a.ordem === b.ordem ? a.ordem + direcao : a.ordem;
    rodar(() => moverTipo({ id: a.id, ordem: ordemA }, { id: b.id, ordem: b.ordem }));
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="t-rotulo text-texto-suave">Tipos de tarefa</h2>
          <p className="max-w-[560px] text-[13px] text-texto-suave">
            Os tipos que aparecem ao criar uma tarefa, nos filtros, no Excel e para o
            Claude. Inativar tira do seletor e mantém o nome nas tarefas antigas.
          </p>
        </div>
        {podeEditar && !rascunho ? (
          <Button icone="mais" onClick={() => { setEstado({}); setRascunho(NOVO); }}>
            Novo tipo
          </Button>
        ) : null}
      </div>

      {estado.erro ? <Banner tom="erro" titulo={estado.erro} /> : null}
      {estado.aviso ? <Banner tom="acento" titulo={estado.aviso} /> : null}

      {rascunho ? (
        <Card titulo={rascunho.id ? "Editar tipo de tarefa" : "Novo tipo de tarefa"}>
          <div className="flex flex-col gap-4">
            <TextField
              rotulo="Nome"
              value={rascunho.nome}
              maxLength={60}
              placeholder="Visita"
              erro={erroDoNome ?? undefined}
              onChange={(e) => { setErroDoNome(null); setRascunho({ ...rascunho, nome: e.target.value }); }}
              autoFocus
            />

            <fieldset className="flex flex-col gap-2">
              <legend className="t-rotulo mb-1 text-texto-suave">Ícone</legend>
              <div className="flex flex-wrap gap-1.5">
                {ICONES_DE_TAREFA.map((i) => (
                  <button
                    key={i.valor}
                    type="button"
                    aria-label={i.rotulo}
                    aria-pressed={rascunho.icone === i.valor}
                    title={i.rotulo}
                    onClick={() => setRascunho({ ...rascunho, icone: i.valor })}
                    className={cn(
                      "grid h-9 w-9 place-items-center rounded-[10px] border",
                      rascunho.icone === i.valor
                        ? "border-acento bg-acento-fundo text-texto"
                        : "border-linha bg-superficie text-texto-2 hover:text-texto",
                    )}
                  >
                    <IconeTarefa nome={i.valor} tamanho={16} />
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="flex flex-col gap-2">
              <legend className="t-rotulo mb-1 text-texto-suave">Cor</legend>
              <div className="flex flex-wrap gap-2">
                {CORES_DE_TAREFA.map((c) => (
                  <button
                    key={c.valor}
                    type="button"
                    aria-label={c.rotulo}
                    aria-pressed={rascunho.cor.toUpperCase() === c.valor.toUpperCase()}
                    title={c.rotulo}
                    onClick={() => setRascunho({ ...rascunho, cor: c.valor })}
                    className={cn(
                      "h-8 w-8 rounded-full border-2",
                      rascunho.cor.toUpperCase() === c.valor.toUpperCase()
                        ? "border-texto"
                        : "border-transparent",
                    )}
                    style={{ backgroundColor: c.valor }}
                  />
                ))}
              </div>
            </fieldset>

            <div className="flex items-center gap-2 text-[13px] text-texto-2">
              Prévia:
              <span className="inline-flex items-center gap-1.5 text-texto">
                <IconeTarefa nome={rascunho.icone} cor={rascunho.cor} />
                {rascunho.nome.trim() || "Nome do tipo"}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variante="primario" onClick={salvar} disabled={ocupado}>
                {ocupado ? "Salvando" : "Salvar"}
              </Button>
              <Button variante="fantasma" onClick={() => { setRascunho(null); setErroDoNome(null); }}>
                Cancelar
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      <Card semPadding>
        <ul className="divide-y divide-linha">
          {ordenados.map((t, indice) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-superficie-2">
                <IconeTarefa nome={t.icone} cor={t.cor} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className={cn("font-semibold", t.ativo ? "text-texto" : "text-texto-suave")}>
                  {t.nome}
                </span>
                <span className="text-[12px] text-texto-suave">{t.chave}</span>
              </div>
              {t.sistema ? <Tag>Do sistema</Tag> : null}
              {!t.ativo ? <Tag>Inativo</Tag> : null}

              {podeEditar ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    variante="fantasma"
                    aria-label={`Subir ${t.nome}`}
                    disabled={ocupado || indice === 0}
                    onClick={() => mover(indice, -1)}
                  >
                    ↑
                  </Button>
                  <Button
                    variante="fantasma"
                    aria-label={`Descer ${t.nome}`}
                    disabled={ocupado || indice === ordenados.length - 1}
                    onClick={() => mover(indice, 1)}
                  >
                    ↓
                  </Button>
                  <Switch
                    ligado={t.ativo}
                    rotulo={t.ativo ? `Inativar ${t.nome}` : `Ativar ${t.nome}`}
                    onChange={(ligado) => rodar(() => alternarTipo(t.id, ligado))}
                  />
                  <Button
                    onClick={() => {
                      setEstado({});
                      setRascunho({ id: t.id, nome: t.nome, icone: t.icone, cor: t.cor });
                    }}
                  >
                    Editar
                  </Button>
                  {!t.sistema ? (
                    <Button
                      variante="perigo"
                      disabled={ocupado}
                      onClick={() => {
                        if (!window.confirm(`Excluir o tipo "${t.nome}"? Se já houver tarefa com ele, o sistema pede para inativar em vez de excluir.`)) return;
                        rodar(() => excluirTipo(t.id));
                      }}
                    >
                      Excluir
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
          {ordenados.length === 0 ? (
            <li className="px-4 py-6 text-[13px] text-texto-suave">
              Nenhum tipo de tarefa cadastrado. Crie o primeiro para poder lançar tarefas.
            </li>
          ) : null}
        </ul>
      </Card>
    </section>
  );
}
