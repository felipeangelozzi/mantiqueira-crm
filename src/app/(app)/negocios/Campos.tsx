"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState, useTransition } from "react";
import { Button, Icone, ViaClaude } from "@/components/ui";
import { cn } from "@/lib/cn";
import { isoParaDataHoraLocal } from "@/lib/datas";
import {
  formatarTamanho,
  problemaDoCampo,
  tamanhoAceito,
  TAMANHO_MAXIMO_ANEXO,
  type CampoDaEtapa,
  type ValorDigitado,
} from "@/lib/campos";
import type { AnexoDeNegocio, CampoDeEtapa } from "@/lib/consultas/campos";
import { enviarAnexo, linkDoAnexo, removerAnexo } from "./acoesCampos";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

const AREA =
  "w-full rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

export type Valores = Record<string, ValorDigitado>;

/** Só o que as entradas precisam de `etapa_campos`. */
export function paraCampo(campo: CampoDeEtapa): CampoDaEtapa {
  return {
    id: campo.id,
    nome: campo.nome,
    tipo: campo.tipo,
    opcoes: campo.opcoes ?? [],
    // Campo inativo perde a obrigatoriedade, como o banco também faz
    // (critério 23).
    obrigatorio: campo.obrigatorio && campo.ativo,
  };
}

/**
 * O estado dos campos enquanto a pessoa digita. Guarda também os arquivos que
 * ainda não subiram, que é o caso do negócio sendo criado: sem id de negócio
 * não há caminho no bucket, então eles esperam o insert.
 */
export function useValores(iniciais: Valores = {}) {
  const [digitados, setDigitados] = useState<Valores>(iniciais);
  const [pendentes, setPendentes] = useState<Record<string, File[]>>({});

  const mudar = useCallback((campoId: string, valor: ValorDigitado) => {
    setDigitados((atuais) => ({ ...atuais, [campoId]: valor }));
  }, []);

  const guardarArquivo = useCallback((campoId: string, arquivo: File) => {
    setPendentes((atuais) => ({
      ...atuais,
      [campoId]: [...(atuais[campoId] ?? []), arquivo],
    }));
  }, []);

  const tirarArquivo = useCallback((campoId: string, indice: number) => {
    setPendentes((atuais) => ({
      ...atuais,
      [campoId]: (atuais[campoId] ?? []).filter((_, i) => i !== indice),
    }));
  }, []);

  /*
   * O que a validação enxerga: o digitado mais os arquivos que ainda não
   * subiram. Derivar em vez de copiar a contagem para dentro do estado mantém
   * uma fonte de verdade só, e o campo de anexo obrigatório já conta certo
   * antes do negócio existir.
   */
  const valores = useMemo(() => {
    const chaves = Object.keys(pendentes).filter((k) => pendentes[k].length);
    if (!chaves.length) return digitados;

    const copia: Valores = { ...digitados };
    for (const campoId of chaves) {
      copia[campoId] = {
        ...copia[campoId],
        anexos: (iniciais[campoId]?.anexos ?? 0) + pendentes[campoId].length,
      };
    }
    return copia;
  }, [digitados, pendentes, iniciais]);

  return { valores, mudar, pendentes, guardarArquivo, tirarArquivo };
}

/** Sobe os arquivos que esperavam o negócio existir. Devolve o primeiro erro. */
export async function subirPendentes(
  negocioId: string,
  pendentes: Record<string, File[]>,
): Promise<string | null> {
  for (const [campoId, arquivos] of Object.entries(pendentes)) {
    for (const arquivo of arquivos) {
      const dados = new FormData();
      dados.set("arquivo", arquivo);
      const estado = await enviarAnexo(negocioId, campoId, dados);
      if (estado.erro) return estado.erro;
    }
  }
  return null;
}

/* ---------------------------------------------------------- Uma entrada */

export interface EntradaDeCampoProps {
  campo: CampoDaEtapa;
  valor: ValorDigitado;
  aoMudar: (valor: ValorDigitado) => void;
  /** Anexos já no banco. Sem negócio ainda, fica vazio. */
  anexos?: AnexoDeNegocio[];
  negocioId?: string;
  /** Arquivos escolhidos que ainda não subiram. */
  pendentes?: File[];
  aoEscolherArquivo?: (arquivo: File) => void;
  aoTirarPendente?: (indice: number) => void;
  /** Mostra o aviso de formato assim que a pessoa sai do campo. */
  mostrarProblema?: boolean;
  somenteLeitura?: boolean;
}

export function EntradaDeCampo({
  campo,
  valor,
  aoMudar,
  anexos = [],
  negocioId,
  pendentes = [],
  aoEscolherArquivo,
  aoTirarPendente,
  mostrarProblema = true,
  somenteLeitura = false,
}: EntradaDeCampoProps) {
  const [tocado, setTocado] = useState(false);
  const texto = valor.texto ?? "";
  const problema = mostrarProblema && tocado ? problemaDoCampo(campo, valor) : null;

  const rotulo = (
    <span className="flex items-baseline gap-1.5">
      {campo.nome}
      {campo.obrigatorio ? (
        <span className="text-erro" title="Obrigatório">
          *
        </span>
      ) : null}
    </span>
  );

  function comum(extra?: string) {
    return cn(ENTRADA, problema && "border-erro", extra);
  }

  let controle: React.ReactNode;

  switch (campo.tipo) {
    case "texto_longo":
      controle = (
        <textarea
          rows={3}
          value={texto}
          disabled={somenteLeitura}
          onChange={(e) => aoMudar({ ...valor, texto: e.target.value })}
          onBlur={() => setTocado(true)}
          className={cn(AREA, problema && "border-erro")}
        />
      );
      break;

    case "lista":
      controle = (
        <select
          value={texto}
          disabled={somenteLeitura}
          onChange={(e) => aoMudar({ ...valor, texto: e.target.value })}
          onBlur={() => setTocado(true)}
          className={comum()}
        >
          <option value="">Escolha uma opção</option>
          {campo.opcoes.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
      break;

    case "multipla":
      controle = (
        <div className="flex flex-wrap gap-1.5">
          {campo.opcoes.map((o) => {
            const marcado = (valor.marcados ?? []).includes(o);
            return (
              <button
                key={o}
                type="button"
                disabled={somenteLeitura}
                aria-pressed={marcado}
                onClick={() => {
                  const atuais = valor.marcados ?? [];
                  aoMudar({
                    ...valor,
                    marcados: marcado
                      ? atuais.filter((v) => v !== o)
                      : [...atuais, o],
                  });
                  setTocado(true);
                }}
                className={cn(
                  "inline-flex h-toque cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold md:h-8",
                  marcado
                    ? "border-acento bg-acento-fundo text-acento"
                    : "border-linha bg-superficie text-texto-2 hover:bg-superficie-2",
                )}
              >
                {marcado ? <Icone nome="check" tamanho={13} espessura={2.4} /> : null}
                {o}
              </button>
            );
          })}
        </div>
      );
      break;

    case "sim_nao":
      controle = (
        <div className="flex gap-1.5">
          {[
            { valor: "sim", rotulo: "Sim" },
            { valor: "nao", rotulo: "Não" },
          ].map((opcao) => (
            <button
              key={opcao.valor}
              type="button"
              disabled={somenteLeitura}
              aria-pressed={texto === opcao.valor}
              onClick={() => {
                // Clicar de novo no mesmo limpa: é como se desmarcasse.
                aoMudar({ ...valor, texto: texto === opcao.valor ? "" : opcao.valor });
                setTocado(true);
              }}
              className={cn(
                "inline-flex h-toque min-w-[72px] cursor-pointer items-center justify-center rounded-controle border px-3 text-[12.5px] font-semibold md:h-controle",
                texto === opcao.valor
                  ? "border-acento bg-acento-fundo text-acento"
                  : "border-linha bg-superficie text-texto-2 hover:bg-superficie-2",
              )}
            >
              {opcao.rotulo}
            </button>
          ))}
        </div>
      );
      break;

    case "data":
      controle = (
        <input
          type="date"
          value={texto}
          disabled={somenteLeitura}
          onChange={(e) => aoMudar({ ...valor, texto: e.target.value })}
          onBlur={() => setTocado(true)}
          className={comum()}
        />
      );
      break;

    case "data_hora":
      controle = (
        <input
          type="datetime-local"
          // O banco devolve o instante; o input quer o horário de São Paulo.
          value={texto.includes("T") && texto.length > 16 ? isoParaDataHoraLocal(texto) : texto}
          disabled={somenteLeitura}
          onChange={(e) => aoMudar({ ...valor, texto: e.target.value })}
          onBlur={() => setTocado(true)}
          className={comum()}
        />
      );
      break;

    case "anexo":
      controle = (
        <CampoDeAnexo
          campo={campo}
          anexos={anexos}
          negocioId={negocioId}
          pendentes={pendentes}
          aoEscolherArquivo={aoEscolherArquivo}
          aoTirarPendente={aoTirarPendente}
          somenteLeitura={somenteLeitura}
        />
      );
      break;

    default:
      controle = (
        <input
          type={campo.tipo === "email" ? "email" : "text"}
          inputMode={
            campo.tipo === "numero" || campo.tipo === "moeda"
              ? "decimal"
              : campo.tipo === "telefone"
                ? "tel"
                : undefined
          }
          value={texto}
          disabled={somenteLeitura}
          placeholder={PLACEHOLDER[campo.tipo] ?? undefined}
          onChange={(e) => aoMudar({ ...valor, texto: e.target.value })}
          onBlur={() => setTocado(true)}
          className={comum()}
        />
      );
  }

  return (
    <div className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
      <label className="flex flex-col gap-1.5">
        {rotulo}
        {controle}
      </label>
      {problema ? (
        <span role="alert" className="text-xs text-erro">
          {problema}
        </span>
      ) : null}
    </div>
  );
}

const PLACEHOLDER: Record<string, string> = {
  email: "nome@empresa.com.br",
  telefone: "(16) 99123-4567",
  cpf_cnpj: "12.345.678/0001-95",
  moeda: "0,00",
};

/* ------------------------------------------------------------- Anexos */

function CampoDeAnexo({
  campo,
  anexos,
  negocioId,
  pendentes,
  aoEscolherArquivo,
  aoTirarPendente,
  somenteLeitura,
}: {
  campo: CampoDaEtapa;
  anexos: AnexoDeNegocio[];
  negocioId?: string;
  pendentes: File[];
  aoEscolherArquivo?: (arquivo: File) => void;
  aoTirarPendente?: (indice: number) => void;
  somenteLeitura: boolean;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);

  const meus = anexos.filter((a) => a.campo_id === campo.id);

  function escolher(arquivo: File | null | undefined) {
    if (!arquivo) return;
    setErro(null);

    if (!tamanhoAceito(arquivo.size)) {
      setErro(
        `O arquivo tem ${formatarTamanho(arquivo.size)} e o limite é ${formatarTamanho(
          TAMANHO_MAXIMO_ANEXO,
        )}. Envie um arquivo menor.`,
      );
      return;
    }

    // Sem negócio ainda, o arquivo espera o insert do negócio.
    if (!negocioId) {
      aoEscolherArquivo?.(arquivo);
      return;
    }

    iniciar(async () => {
      const dados = new FormData();
      dados.set("arquivo", arquivo);
      const estado = await enviarAnexo(negocioId, campo.id, dados);
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      router.refresh();
    });
  }

  function abrir(caminho: string) {
    iniciar(async () => {
      const estado = await linkDoAnexo(caminho);
      if (estado.erro || !estado.url) {
        setErro(estado.erro ?? "Não foi possível abrir o arquivo.");
        return;
      }
      window.open(estado.url, "_blank", "noopener,noreferrer");
    });
  }

  function tirar(anexoId: string) {
    if (!negocioId) return;
    if (!window.confirm("Remover este arquivo? Ele sai do sistema de vez.")) return;

    iniciar(async () => {
      const estado = await removerAnexo(negocioId, anexoId);
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {meus.length || pendentes.length ? (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {meus.map((a) => (
            <li
              key={a.id}
              className="flex items-center gap-2 rounded-controle border border-linha bg-fundo px-3 py-2"
            >
              <Icone nome="anexo" tamanho={14} className="flex-none text-texto-suave" />
              <button
                type="button"
                onClick={() => abrir(a.caminho)}
                disabled={pendente}
                className="min-w-0 flex-1 cursor-pointer truncate border-0 bg-transparent p-0 text-left text-[12.5px] text-acento hover:underline"
              >
                {a.nome}
              </button>
              <span className="flex-none text-[11.5px] tabular-nums text-texto-suave">
                {formatarTamanho(a.tamanho)}
              </span>
              <ViaClaude
                origem={a.origem}
                comPonto={false}
                className="flex-none text-[11.5px]"
              />
              {somenteLeitura ? null : (
                <button
                  type="button"
                  aria-label={`Remover ${a.nome}`}
                  onClick={() => tirar(a.id)}
                  disabled={pendente}
                  className="inline-flex size-6 flex-none cursor-pointer items-center justify-center rounded-sm text-texto-suave hover:bg-superficie-2"
                >
                  <Icone nome="lixeira" tamanho={13} />
                </button>
              )}
            </li>
          ))}

          {pendentes.map((arquivo, i) => (
            <li
              key={`${arquivo.name}-${i}`}
              className="flex items-center gap-2 rounded-controle border border-dashed border-linha bg-fundo px-3 py-2"
            >
              <Icone nome="anexo" tamanho={14} className="flex-none text-texto-suave" />
              <span className="min-w-0 flex-1 truncate text-[12.5px] text-texto-2">
                {arquivo.name}
              </span>
              <span className="flex-none text-[11.5px] text-texto-suave">
                sobe ao criar
              </span>
              <button
                type="button"
                aria-label={`Tirar ${arquivo.name}`}
                onClick={() => aoTirarPendente?.(i)}
                className="inline-flex size-6 flex-none cursor-pointer items-center justify-center rounded-sm text-texto-suave hover:bg-superficie-2"
              >
                <Icone nome="fechar" tamanho={13} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {somenteLeitura ? null : (
        <>
          <input
            ref={entrada}
            type="file"
            className="hidden"
            onChange={(e) => {
              escolher(e.target.files?.[0]);
              // Permite escolher o mesmo arquivo de novo depois de tirar.
              e.target.value = "";
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              icone="anexo"
              disabled={pendente}
              onClick={() => entrada.current?.click()}
            >
              {pendente ? "Enviando…" : "Escolher arquivo"}
            </Button>
            <span className="text-[11.5px] text-texto-suave">
              Até {formatarTamanho(TAMANHO_MAXIMO_ANEXO)}
            </span>
          </div>
        </>
      )}

      {erro ? (
        <span role="alert" className="text-xs text-erro">
          {erro}
        </span>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------- A grade */

export interface GradeDeCamposProps {
  campos: CampoDaEtapa[];
  valores: Valores;
  aoMudar: (campoId: string, valor: ValorDigitado) => void;
  anexos?: AnexoDeNegocio[];
  negocioId?: string;
  pendentes?: Record<string, File[]>;
  aoEscolherArquivo?: (campoId: string, arquivo: File) => void;
  aoTirarPendente?: (campoId: string, indice: number) => void;
  somenteLeitura?: boolean;
  /** Campo longo ocupa a linha inteira; o resto vai em duas colunas. */
  className?: string;
}

export function GradeDeCampos({
  campos,
  valores,
  aoMudar,
  anexos,
  negocioId,
  pendentes,
  aoEscolherArquivo,
  aoTirarPendente,
  somenteLeitura,
  className,
}: GradeDeCamposProps) {
  if (!campos.length) return null;

  return (
    <div className={cn("grid gap-3 md:grid-cols-2", className)}>
      {campos.map((campo) => (
        <div
          key={campo.id}
          className={cn(
            (campo.tipo === "texto_longo" ||
              campo.tipo === "multipla" ||
              campo.tipo === "anexo") &&
              "md:col-span-2",
          )}
        >
          <EntradaDeCampo
            campo={campo}
            valor={valores[campo.id] ?? {}}
            aoMudar={(valor) => aoMudar(campo.id, valor)}
            anexos={anexos}
            negocioId={negocioId}
            pendentes={pendentes?.[campo.id]}
            aoEscolherArquivo={(arquivo) => aoEscolherArquivo?.(campo.id, arquivo)}
            aoTirarPendente={(indice) => aoTirarPendente?.(campo.id, indice)}
            somenteLeitura={somenteLeitura}
          />
        </div>
      ))}
    </div>
  );
}
