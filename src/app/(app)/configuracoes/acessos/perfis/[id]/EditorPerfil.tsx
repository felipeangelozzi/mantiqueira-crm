"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  Banner,
  Button,
  Card,
  RodapeAcoes,
  Switch,
  TextField,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { CONFIGURACOES, GRUPOS } from "@/lib/navegacao";
import {
  GRUPOS_DE_AREAS,
  areaDaRota,
  avisoDeUso,
  comMinimos,
  nivelAlcanca,
  nivelMinimoDaArea,
  resumoDaMatriz,
  type MatrizDePerfil,
} from "@/lib/permissoes";
import { AREA, NIVEIS, NIVEL_ACESSO, type Area, type NivelAcesso } from "@/lib/rotulos";
import { salvarPerfil, type EstadoPerfil } from "../../acoes";

export interface EditorPerfilProps {
  id: string | null;
  nome: string;
  descricao: string;
  matriz: MatrizDePerfil;
  aprovarPropostas: boolean;
  /** Quantas pessoas usam este perfil hoje. Zero em perfil novo. */
  pessoas: number;
}

/* ------------------------------------------------- Controle de três posições */

/**
 * Sem acesso · Visualiza · Edita, numa linha por área.
 *
 * É um controle segmentado próprio, e não o `Segmented` do Design System,
 * porque aqui uma das posições pode estar travada: a área Hoje nunca desce de
 * Visualiza, e um botão que some seria pior que um botão desabilitado com o
 * motivo na dica (heurística 1 e 5).
 */
function Niveis({
  area,
  valor,
  onChange,
}: {
  area: Area;
  valor: NivelAcesso;
  onChange: (nivel: NivelAcesso) => void;
}) {
  const minimo = nivelMinimoDaArea(area);

  return (
    <div
      role="group"
      aria-label={`Nível de ${AREA[area]}`}
      className="inline-flex gap-0.5 self-start rounded-full border border-linha p-[3px]"
    >
      {NIVEIS.map((nivel) => {
        const ativo = nivel === valor;
        const travado = !nivelAlcanca(nivel, minimo);

        return (
          <button
            key={nivel}
            type="button"
            aria-pressed={ativo}
            disabled={travado}
            title={
              travado
                ? "Hoje é a tela de entrada do sistema e não pode ficar sem acesso."
                : undefined
            }
            onClick={() => onChange(nivel)}
            className={cn(
              "h-7 cursor-pointer whitespace-nowrap rounded-full border-0 px-3 text-[12.5px] font-semibold focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2",
              ativo
                ? "bg-tag-fundo text-tag-texto"
                : "bg-transparent text-texto-suave",
              travado && "cursor-not-allowed opacity-40",
            )}
          >
            {NIVEL_ACESSO[nivel]}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------- Prévia do menu */

/**
 * O menu como a pessoa vai ver.
 *
 * Existe porque a matriz é abstrata: "Listas em sem acesso" só vira
 * consequência quando se enxerga o menu sem Listas. É a heurística 1,
 * visibilidade do estado do sistema, aplicada antes de salvar.
 *
 * Configurações aparece sempre: dentro dela moram a senha, os aparelhos e a
 * revogação do acesso do Claude, que são do próprio usuário.
 */
function PreviaDoMenu({ matriz }: { matriz: MatrizDePerfil }) {
  const ve = (href: string) => {
    const area = areaDaRota(href);
    return area === null || nivelAlcanca(matriz[area], "visualiza");
  };

  const grupos = GRUPOS.map((g) => ({
    titulo: g.titulo,
    itens: g.itens.filter((i) => ve(i.href)),
  })).filter((g) => g.itens.length > 0);

  return (
    <Card titulo="Como o menu fica" subtitulo={resumoDaMatriz(matriz)}>
      <div className="flex flex-col gap-3">
        {grupos.map((grupo) => (
          <div key={grupo.titulo ?? "inicio"} className="flex flex-col gap-1">
            {grupo.titulo ? (
              <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-texto-suave">
                {grupo.titulo}
              </div>
            ) : null}
            {grupo.itens.map((item) => (
              <div
                key={item.href}
                className="flex items-center gap-2.5 rounded-controle px-2 py-1.5 text-[13px] text-texto-2"
              >
                <item.icone size={16} strokeWidth={1.8} className="text-texto-suave" />
                {item.rotulo}
              </div>
            ))}
          </div>
        ))}

        <div className="flex flex-col gap-1 border-t border-linha pt-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-texto-suave">
            Sistema
          </div>
          <div className="flex items-center gap-2.5 rounded-controle px-2 py-1.5 text-[13px] text-texto-2">
            <CONFIGURACOES.icone size={16} strokeWidth={1.8} className="text-texto-suave" />
            {CONFIGURACOES.rotulo}
          </div>
          <p className="m-0 px-2 text-xs text-texto-suave">
            Configurações aparece para todo mundo: é lá que ficam a senha, os
            aparelhos aprovados e a revogação do acesso do Claude. O nível desta
            área decide o que a pessoa faz nas abas de administração.
          </p>
        </div>
      </div>
    </Card>
  );
}

/* --------------------------------------------------------------- Editor */

function Salvar({ pessoas }: { pessoas: number }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variante="primario" disabled={pending}>
      {pending ? "Salvando" : pessoas > 0 ? "Salvar e aplicar" : "Salvar perfil"}
    </Button>
  );
}

export function EditorPerfil({
  id,
  nome: nomeInicial,
  descricao: descricaoInicial,
  matriz: matrizInicial,
  aprovarPropostas: aprovarInicial,
  pessoas,
}: EditorPerfilProps) {
  const [estado, acao] = useActionState<EstadoPerfil, FormData>(salvarPerfil, {});
  const [matriz, setMatriz] = useState<MatrizDePerfil>(comMinimos(matrizInicial));
  const [aprovar, setAprovar] = useState(aprovarInicial);
  const [confirmando, setConfirmando] = useState(false);

  function mudar(area: Area, nivel: NivelAcesso) {
    setMatriz((atual) => comMinimos({ ...atual, [area]: nivel }));
  }

  function mudarGrupo(areas: Area[], nivel: NivelAcesso) {
    setMatriz((atual) => {
      const proxima = { ...atual };
      for (const area of areas) proxima[area] = nivel;
      return comMinimos(proxima);
    });
  }

  const aviso = avisoDeUso(pessoas);

  return (
    <form action={acao} className="flex flex-col gap-4">
      {id ? <input type="hidden" name="id" value={id} /> : null}
      <input type="hidden" name="aprovarPropostas" value={aprovar ? "1" : "0"} />
      {/* A matriz viaja em campos escondidos: os botões são controlados e não
          escrevem sozinhos no formulário. */}
      {Object.entries(matriz).map(([area, nivel]) => (
        <input key={area} type="hidden" name={`area_${area}`} value={nivel} />
      ))}

      {estado.erro ? <Banner tom="erro" titulo={estado.erro} /> : null}

      <Card titulo="O perfil">
        <div className="flex flex-wrap gap-3">
          <TextField
            rotulo="Nome"
            name="nome"
            defaultValue={nomeInicial}
            placeholder="Comercial sem prospecção"
            required
            autoComplete="off"
            className="min-w-[240px] flex-1"
          />
          <TextField
            rotulo="Descrição"
            name="descricao"
            defaultValue={descricaoInicial}
            placeholder="Para quem este perfil serve"
            autoComplete="off"
            className="min-w-[280px] flex-[1.6]"
          />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <div className="flex flex-col gap-4">
          {GRUPOS_DE_AREAS.map((grupo) => (
            <Card
              key={grupo.titulo}
              titulo={grupo.titulo}
              acao={
                grupo.areas.length > 1 ? (
                  <div className="flex gap-1.5">
                    {NIVEIS.map((nivel) => (
                      <button
                        key={nivel}
                        type="button"
                        onClick={() => mudarGrupo(grupo.areas, nivel)}
                        className="cursor-pointer rounded-controle border border-linha bg-transparent px-2.5 py-1 text-[11.5px] text-texto-suave hover:text-texto focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
                      >
                        Tudo {NIVEL_ACESSO[nivel].toLocaleLowerCase("pt-BR")}
                      </button>
                    ))}
                  </div>
                ) : null
              }
            >
              <ul className="m-0 flex list-none flex-col divide-y divide-linha p-0">
                {grupo.areas.map((area) => (
                  <li
                    key={area}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <span className="text-[13.5px] font-semibold">{AREA[area]}</span>
                    <Niveis
                      area={area}
                      valor={matriz[area]}
                      onChange={(nivel) => mudar(area, nivel)}
                    />
                  </li>
                ))}
              </ul>
            </Card>
          ))}

          <Card
            titulo="Propostas"
            subtitulo="Permissão à parte da matriz."
          >
            <Switch
              ligado={aprovar}
              onChange={setAprovar}
              texto="Pode aprovar propostas"
            />
            <p className="m-0 mt-2 text-xs text-texto-suave">
              Quem aprova destrava a proposta que está parada. Exige pelo menos
              visualizar a área Propostas: aprovar o que não se pode abrir seria
              assinar no escuro.
            </p>
          </Card>
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <PreviaDoMenu matriz={matriz} />
        </div>
      </div>

      {/*
        Perfil em uso muda o acesso de gente que está trabalhando agora. A
        heurística 5 pede confirmação em ação em massa, e trocar o acesso de
        várias pessoas de uma vez é exatamente isso.
      */}
      <RodapeAcoes>
        {aviso && !confirmando ? (
          <>
            <Button variante="primario" onClick={() => setConfirmando(true)}>
              Salvar perfil
            </Button>
            <span className="text-[13px] text-texto-suave">{aviso}</span>
          </>
        ) : (
          <>
            <Salvar pessoas={pessoas} />
            {aviso ? (
              <span className="text-[13px] text-atencao">{aviso} Confirme para aplicar.</span>
            ) : null}
          </>
        )}
        <Button href="/configuracoes/acessos?aba=perfis" variante="fantasma">
          Cancelar
        </Button>
      </RodapeAcoes>
    </form>
  );
}
