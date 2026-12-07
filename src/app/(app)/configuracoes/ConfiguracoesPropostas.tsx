"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button, Card, Icone } from "@/components/ui";
import { cn } from "@/lib/cn";
import { problemaDoPdfInstitucional, type PaginaDoPdf } from "@/lib/proposta";
import type { LinhaDeNegocio } from "@/lib/consultas/negocios";
import type { ConfiguracoesDePropostas } from "@/lib/consultas/propostas";
import {
  enviarSobreOrbita,
  linkDoInstitucional,
  removerSobreOrbita,
  salvarProximosPassos,
  salvarValidadePadrao,
} from "./acoesConfiguracoes";
import type { EstadoAcao } from "./acoesFunil";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

export interface ConfiguracoesPropostasProps {
  configuracoes: ConfiguracoesDePropostas;
  linhas: LinhaDeNegocio[];
  podeEditar: boolean;
}

/**
 * Aba Propostas das Configurações (ADM-36, seção 3): o PDF institucional, os
 * próximos passos de cada linha de negócio e a validade padrão. Só admin
 * escreve; quem não é vê a mesma tela, sem as ações.
 */
export function ConfiguracoesPropostas({
  configuracoes,
  linhas,
  podeEditar,
}: ConfiguracoesPropostasProps) {
  const ativas = linhas.filter((l) => l.ativo);

  return (
    <div className="flex flex-col gap-4">
      {!podeEditar ? (
        <p className="rounded-card border border-linha bg-superficie px-4 py-3 text-[12.5px] text-texto-suave">
          Só quem é admin muda esta configuração. Você vê tudo, sem editar.
        </p>
      ) : null}

      <SobreOrbita sobre={configuracoes.sobreOrbita} podeEditar={podeEditar} />

      <ProximosPassos linhas={ativas} podeEditar={podeEditar} />

      <ValidadePadrao
        dias={configuracoes.validadeDias}
        podeEditar={podeEditar}
      />
    </div>
  );
}

/** Roda uma ação e mostra o erro que o banco devolveu. */
function useAcao() {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);

  function rodar(acao: () => Promise<EstadoAcao>, aoTerminar?: () => void) {
    setErro(null);
    setSalvo(false);
    iniciar(async () => {
      const estado = await acao();
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      setSalvo(true);
      aoTerminar?.();
      router.refresh();
    });
  }

  return { pendente, erro, setErro, salvo, rodar };
}

function Erro({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p role="alert" className="text-[12.5px] text-erro">
      {texto}
    </p>
  );
}

/* ----------------------------------------- PDF institucional */

function SobreOrbita({
  sobre,
  podeEditar,
}: {
  sobre: ConfiguracoesDePropostas["sobreOrbita"];
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);

  const temArquivo = !!sobre.caminho;

  /**
   * Confere o PDF no navegador antes de subir: todas as páginas precisam ser
   * A4 retrato, porque o arquivo é juntado à proposta logo depois da capa.
   * O pdf-lib entra sob demanda, para não pesar a tela de Configurações.
   */
  async function escolher(arquivo: File | null | undefined) {
    if (!arquivo) return;
    setErro(null);

    if (arquivo.type && arquivo.type !== "application/pdf") {
      setErro("O arquivo precisa ser um PDF.");
      return;
    }

    setLendo(true);
    let paginas: PaginaDoPdf[];

    try {
      const { PDFDocument } = await import("pdf-lib");
      const documento = await PDFDocument.load(await arquivo.arrayBuffer(), {
        // Só precisamos das medidas: não vale falhar por criptografia.
        ignoreEncryption: true,
      });
      paginas = documento.getPages().map((p) => {
        const { width, height } = p.getSize();
        return { largura: width, altura: height };
      });
    } catch {
      setLendo(false);
      setErro("Não foi possível ler este PDF. Tente exportar o arquivo de novo.");
      return;
    }

    setLendo(false);

    const problema = problemaDoPdfInstitucional(paginas);
    if (problema) {
      setErro(problema);
      return;
    }

    iniciar(async () => {
      const dados = new FormData();
      dados.set("arquivo", arquivo);
      const estado = await enviarSobreOrbita(dados, paginas.length);
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      router.refresh();
    });
  }

  function baixar() {
    if (!sobre.caminho) return;
    setErro(null);
    iniciar(async () => {
      const estado = await linkDoInstitucional(sobre.caminho as string);
      if (estado.erro || !estado.url) {
        setErro(estado.erro ?? "Não foi possível abrir o arquivo.");
        return;
      }
      window.open(estado.url, "_blank", "noopener,noreferrer");
    });
  }

  function tirar() {
    if (!window.confirm("Remover o PDF institucional das propostas?")) return;
    setErro(null);
    iniciar(async () => {
      const estado = await removerSobreOrbita();
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      router.refresh();
    });
  }

  const ocupado = pendente || lendo;

  return (
    <Card
      titulo="Sobre a Mantiqueira (PDF institucional)"
      subtitulo="Entra logo depois da capa, só na proposta Completa."
    >
      <div className="flex flex-col gap-3">
        <p className="m-0 max-w-[620px] text-[12.5px] text-texto-suave">
          Uma ou mais páginas, todas em A4 retrato. O arquivo vai inteiro para
          a proposta, sem cabeçalho nem rodapé do sistema, e conta na numeração
          de páginas. A tela confere o tamanho antes de enviar.
        </p>

        {temArquivo ? (
          <div className="flex flex-wrap items-center gap-2 rounded-controle border border-linha bg-fundo px-3 py-2">
            <Icone nome="anexo" tamanho={14} className="flex-none text-texto-suave" />
            <button
              type="button"
              onClick={baixar}
              disabled={ocupado}
              className="min-w-0 flex-1 cursor-pointer truncate border-0 bg-transparent p-0 text-left text-[12.5px] text-acento hover:underline"
            >
              {sobre.nome ?? "Sobre a Mantiqueira.pdf"}
            </button>
            <span className="flex-none text-[11.5px] tabular-nums text-texto-suave">
              {sobre.paginas ?? 0} página{sobre.paginas === 1 ? "" : "s"}
            </span>
          </div>
        ) : (
          <p className="m-0 rounded-card border border-dashed border-linha px-3 py-4 text-center text-[12.5px] text-texto-suave">
            Nenhum PDF institucional. Sem ele, a proposta Completa sai sem a
            página Sobre a Mantiqueira.
          </p>
        )}

        {podeEditar ? (
          <>
            <input
              ref={entrada}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                void escolher(e.target.files?.[0]);
                // Permite escolher o mesmo arquivo de novo depois de tirar.
                e.target.value = "";
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                icone="anexo"
                disabled={ocupado}
                onClick={() => entrada.current?.click()}
              >
                {lendo
                  ? "Conferindo o PDF…"
                  : pendente
                    ? "Enviando…"
                    : temArquivo
                      ? "Trocar PDF"
                      : "Enviar PDF"}
              </Button>
              {temArquivo ? (
                <Button disabled={ocupado} onClick={tirar}>
                  Remover
                </Button>
              ) : null}
            </div>
          </>
        ) : null}

        <Erro texto={erro} />
      </div>
    </Card>
  );
}

/* --------------------------------------- Próximos passos */

function ProximosPassos({
  linhas,
  podeEditar,
}: {
  linhas: LinhaDeNegocio[];
  podeEditar: boolean;
}) {
  return (
    <Card
      titulo="Próximos passos por linha de negócio"
      subtitulo="A proposta Completa mostra os passos de cada linha envolvida."
    >
      <div className="flex flex-col gap-2">
        {linhas.length === 0 ? (
          <p className="m-0 text-[12.5px] text-texto-suave">
            Nenhuma linha de negócio ativa. Cadastre em Funil de negócios.
          </p>
        ) : null}

        <ul className="flex flex-col gap-1.5">
          {linhas.map((linha) => (
            <PassosDaLinha key={linha.id} linha={linha} podeEditar={podeEditar} />
          ))}
        </ul>
      </div>
    </Card>
  );
}

function PassosDaLinha({
  linha,
  podeEditar,
}: {
  linha: LinhaDeNegocio;
  podeEditar: boolean;
}) {
  const { pendente, erro, salvo, rodar } = useAcao();
  const [aberta, setAberta] = useState(false);
  const [passos, setPassos] = useState<string[]>(linha.proximos_passos ?? []);
  const [novo, setNovo] = useState("");

  function adicionar() {
    const limpo = novo.trim();
    if (!limpo) return;
    setPassos((atuais) => [...atuais, limpo]);
    setNovo("");
  }

  function mover(de: number, para: number) {
    if (para < 0 || para >= passos.length) return;
    setPassos((atuais) => {
      const copia = [...atuais];
      const [item] = copia.splice(de, 1);
      copia.splice(para, 0, item);
      return copia;
    });
  }

  function editar(i: number, texto: string) {
    setPassos((atuais) => atuais.map((p, j) => (j === i ? texto : p)));
  }

  return (
    <li className="rounded-card border border-linha">
      <button
        type="button"
        onClick={() => setAberta((v) => !v)}
        aria-expanded={aberta}
        className="flex w-full cursor-pointer items-center gap-2 px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold">{linha.nome}</span>
          <span className="block text-[12px] text-texto-suave">
            {passos.length === 0
              ? "Sem passos cadastrados"
              : `${passos.length} passo${passos.length === 1 ? "" : "s"}`}
          </span>
        </span>
        <Icone nome="seta" tamanho={14} className={cn(aberta && "rotate-180")} />
      </button>

      {aberta ? (
        <div className="flex flex-col gap-2 border-t border-linha p-3">
          {passos.length === 0 ? (
            <p className="m-0 text-[12.5px] text-texto-suave">
              Nenhum passo. Eles aparecem em ordem na proposta, como
              &quot;Aceite&quot;, &quot;Implantação&quot;, &quot;Primeiro
              faturamento&quot;.
            </p>
          ) : (
            <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
              {passos.map((passo, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="flex size-6 flex-none items-center justify-center rounded-full border border-linha text-[11.5px] font-semibold tabular-nums">
                    {i + 1}
                  </span>
                  <input
                    value={passo}
                    disabled={!podeEditar}
                    onChange={(e) => editar(i, e.target.value)}
                    aria-label={`Passo ${i + 1}`}
                    className={ENTRADA}
                  />
                  {podeEditar ? (
                    <div className="flex flex-none items-center gap-1">
                      <Button
                        somenteIcone
                        icone="seta"
                        aria-label={`Subir passo ${i + 1}`}
                        disabled={i === 0 || pendente}
                        onClick={() => mover(i, i - 1)}
                        className="rotate-180"
                      />
                      <Button
                        somenteIcone
                        icone="seta"
                        aria-label={`Descer passo ${i + 1}`}
                        disabled={i === passos.length - 1 || pendente}
                        onClick={() => mover(i, i + 1)}
                      />
                      <button
                        type="button"
                        aria-label={`Tirar passo ${i + 1}`}
                        onClick={() =>
                          setPassos((atuais) => atuais.filter((_, j) => j !== i))
                        }
                        className="inline-flex size-7 cursor-pointer items-center justify-center rounded-sm text-texto-suave hover:bg-superficie-2"
                      >
                        <Icone nome="fechar" tamanho={13} />
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ol>
          )}

          {podeEditar ? (
            <>
              <div className="flex flex-col gap-2 md:flex-row">
                <input
                  value={novo}
                  onChange={(e) => setNovo(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      adicionar();
                    }
                  }}
                  placeholder="Novo passo, por exemplo Implantação"
                  aria-label="Novo passo"
                  className={ENTRADA}
                />
                <Button icone="mais" className="flex-none" onClick={adicionar}>
                  Adicionar
                </Button>
              </div>

              <Erro texto={erro} />

              <div className="flex items-center justify-end gap-3">
                {salvo && !pendente ? (
                  <span className="text-[12px] text-sucesso">Salvo</span>
                ) : null}
                <Button
                  variante="primario"
                  disabled={pendente}
                  onClick={() => rodar(() => salvarProximosPassos(linha.id, passos))}
                >
                  {pendente ? "Salvando…" : "Salvar passos"}
                </Button>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/* ------------------------------------------ Validade padrão */

function ValidadePadrao({
  dias,
  podeEditar,
}: {
  dias: number;
  podeEditar: boolean;
}) {
  const { pendente, erro, salvo, rodar } = useAcao();
  const [valor, setValor] = useState(String(dias));

  return (
    <Card
      titulo="Validade padrão das propostas"
      subtitulo="A proposta nova já nasce com esta validade, e dá para mudar nela."
    >
      <div className="flex flex-col gap-3">
        <label className="flex max-w-[260px] flex-col gap-1.5 text-[12.5px] text-texto-suave">
          Dias
          <input
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            inputMode="numeric"
            disabled={!podeEditar}
            className={cn(ENTRADA, "tabular-nums")}
          />
        </label>

        <Erro texto={erro} />

        {podeEditar ? (
          <div className="flex items-center justify-end gap-3">
            {salvo && !pendente ? (
              <span className="text-[12px] text-sucesso">Salvo</span>
            ) : null}
            <Button
              variante="primario"
              disabled={pendente}
              onClick={() => rodar(() => salvarValidadePadrao(valor))}
            >
              {pendente ? "Salvando…" : "Salvar validade"}
            </Button>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
