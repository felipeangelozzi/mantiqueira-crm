"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button, Icone, Switch, Tag } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  EditorDeTexto,
  ListaDeInclusos,
} from "@/components/texto/TextoFormatado";
import {
  TAMANHO_MAXIMO_ANEXO_PRODUTO,
  TAMANHO_MAXIMO_IMAGEM,
  formatarTamanho,
  problemaDaImagem,
  problemaDoAnexoProduto,
  resumoDaCobranca,
} from "@/lib/produto";
import {
  FAIXA_COBRANCA,
  FAIXAS_COBRANCA,
  FORMA_COBRANCA,
  FORMAS_COBRANCA,
  FREQUENCIA_COBRANCA,
  FREQUENCIAS_COBRANCA,
  PAPEIS_PRODUTO,
  PAPEL_PRODUTO,
} from "@/lib/rotulos";
import type {
  CobrancaDoCatalogo,
  LinhaDeNegocio,
  Produto,
} from "@/lib/consultas/negocios";
import {
  ativarCobranca,
  criarCobranca,
  enviarAnexo,
  enviarImagem,
  linkDoArquivo,
  removerAnexo,
  removerImagem,
  salvarCobranca,
  salvarProduto,
  salvarProposta,
  trocarOrdemCobrancas,
  type DadosDaCobranca,
} from "../../acoesProduto";
import type { EstadoAcao } from "../../acoesFunil";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

type NomeDaSecao = "dados" | "imagem" | "cobrancas" | "proposta" | "anexo";

export interface EditorProdutoProps {
  produto: Produto;
  cobrancas: CobrancaDoCatalogo[];
  linhas: LinhaDeNegocio[];
  imagemUrl: string | null;
  podeEditar: boolean;
}

/**
 * A linha calcula pela política molPay? É o que decide se "Papel na linha" e
 * "Faixa" aparecem: fora da molPay os dois não querem dizer nada, e campo que
 * não quer dizer nada só atrapalha (heurística 8).
 */
function ehMolpay(linhas: LinhaDeNegocio[], linhaId: string | null): boolean {
  if (!linhaId) return false;
  return linhas.find((l) => l.id === linhaId)?.calculo === "molpay";
}

/**
 * Cadastro do produto em seções recolhíveis, no mesmo molde do editor de
 * sequências: cada seção diz, fechada, o que já tem dentro (lei de Miller).
 * Uma aberta por vez, e cada uma salva sozinha.
 */
export function EditorProduto({
  produto,
  cobrancas,
  linhas,
  imagemUrl,
  podeEditar,
}: EditorProdutoProps) {
  const [aberta, setAberta] = useState<NomeDaSecao | null>("dados");

  const ativas = cobrancas.filter((c) => c.ativo);
  const nomeDaLinha = linhas.find((l) => l.id === produto.linha_negocio_id)?.nome;

  function alternar(secao: NomeDaSecao) {
    setAberta((atual) => (atual === secao ? null : secao));
  }

  return (
    <div className="flex flex-col gap-3">
      {!podeEditar ? (
        <p className="rounded-card border border-linha bg-superficie px-4 py-3 text-[12.5px] text-texto-suave">
          Só quem é admin muda o catálogo. Você vê tudo, sem editar.
        </p>
      ) : null}

      <Secao
        titulo="Dados"
        resumo={`${nomeDaLinha ?? "Sem linha de negócio"} · ${
          produto.ativo ? "Ativo" : "Inativo"
        }`}
        aberta={aberta === "dados"}
        aoAbrir={() => alternar("dados")}
      >
        <SecaoDados produto={produto} linhas={linhas} podeEditar={podeEditar} />
      </Secao>

      <Secao
        titulo="Imagem"
        resumo={imagemUrl ? "Imagem enviada" : "Sem imagem"}
        aberta={aberta === "imagem"}
        aoAbrir={() => alternar("imagem")}
      >
        <SecaoImagem
          produtoId={produto.id}
          nome={produto.nome}
          url={imagemUrl}
          podeEditar={podeEditar}
        />
      </Secao>

      <Secao
        titulo="Cobranças"
        resumo={
          ativas.length === 0
            ? "Sem cobrança cadastrada"
            : `${ativas.length} cobrança${ativas.length === 1 ? "" : "s"} ativa${
                ativas.length === 1 ? "" : "s"
              }`
        }
        alerta={ativas.length === 0}
        aberta={aberta === "cobrancas"}
        aoAbrir={() => alternar("cobrancas")}
      >
        <SecaoCobrancas
          produtoId={produto.id}
          cobrancas={cobrancas}
          podeEditar={podeEditar}
          molpay={ehMolpay(linhas, produto.linha_negocio_id)}
        />
      </Secao>

      <Secao
        titulo="Proposta"
        resumo={resumoDaProposta(produto)}
        aberta={aberta === "proposta"}
        aoAbrir={() => alternar("proposta")}
      >
        <SecaoProposta
          produtoId={produto.id}
          texto={produto.texto_proposta ?? ""}
          incluso={produto.incluso}
          condicoes={produto.condicoes_padrao ?? ""}
          podeEditar={podeEditar}
        />
      </Secao>

      <Secao
        titulo="Anexo contratual padrão"
        resumo={produto.anexo_nome ?? "Sem anexo"}
        aberta={aberta === "anexo"}
        aoAbrir={() => alternar("anexo")}
      >
        <SecaoAnexo
          produtoId={produto.id}
          caminho={produto.anexo_caminho}
          nome={produto.anexo_nome}
          podeEditar={podeEditar}
        />
      </Secao>
    </div>
  );
}

/** O que a seção Proposta diz quando está fechada. */
function resumoDaProposta(produto: Produto): string {
  const partes = [
    produto.texto_proposta?.trim() ? "Texto escrito" : "Sem texto",
    `${produto.incluso.length} incluso${produto.incluso.length === 1 ? "" : "s"}`,
  ];
  if (produto.condicoes_padrao?.trim()) partes.push("com condições padrão");
  return partes.join(" · ");
}

/* ----------------------------------------------------- Casca da seção */

function Secao({
  titulo,
  resumo,
  alerta,
  aberta,
  aoAbrir,
  children,
}: {
  titulo: string;
  resumo: string;
  alerta?: boolean;
  aberta: boolean;
  aoAbrir: () => void;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "rounded-card border bg-superficie",
        aberta ? "border-acento" : "border-linha",
      )}
    >
      <button
        type="button"
        onClick={aoAbrir}
        aria-expanded={aberta}
        className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acento"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold">{titulo}</span>
          <span
            className={cn(
              "block truncate text-[12px]",
              alerta ? "text-atencao" : "text-texto-suave",
            )}
          >
            {resumo}
          </span>
        </span>
        <Icone nome="seta" tamanho={15} className={cn(aberta && "rotate-180")} />
      </button>

      {aberta ? (
        <div className="border-t border-linha px-4 py-4">{children}</div>
      ) : null}
    </section>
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

function Campo({
  rotulo,
  children,
}: {
  rotulo: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
      {rotulo}
      {children}
    </label>
  );
}

/* ------------------------------------------------------------- Dados */

function SecaoDados({
  produto,
  linhas,
  podeEditar,
}: {
  produto: Produto;
  linhas: LinhaDeNegocio[];
  podeEditar: boolean;
}) {
  const { pendente, erro, salvo, rodar } = useAcao();
  const [nome, setNome] = useState(produto.nome);
  const [linhaId, setLinhaId] = useState(produto.linha_negocio_id ?? "");
  const [descricao, setDescricao] = useState(produto.descricao ?? "");
  const [ativo, setAtivo] = useState(produto.ativo);
  const [ordem, setOrdem] = useState(String(produto.ordem));
  const [papel, setPapel] = useState(produto.papel ?? "");

  // O papel acompanha a linha escolhida AGORA, não a gravada: trocar para uma
  // linha padrão faz o campo sumir, e ele grava vazio.
  const molpay = ehMolpay(linhas, linhaId || null);

  return (
    <div className="flex flex-col gap-3">
      <Campo rotulo="Nome">
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          disabled={!podeEditar}
          className={ENTRADA}
        />
      </Campo>

      <div className="grid gap-3 md:grid-cols-[1fr_110px]">
        <Campo rotulo="Linha de negócio">
          <select
            value={linhaId}
            onChange={(e) => setLinhaId(e.target.value)}
            disabled={!podeEditar}
            className={ENTRADA}
          >
            <option value="">Sem linha de negócio</option>
            {linhas.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nome}
                {l.ativo ? "" : " (inativa)"}
              </option>
            ))}
          </select>
        </Campo>

        <Campo rotulo="Ordem">
          <input
            value={ordem}
            onChange={(e) => setOrdem(e.target.value)}
            inputMode="numeric"
            disabled={!podeEditar}
            className={cn(ENTRADA, "tabular-nums")}
          />
        </Campo>
      </div>

      {/* Só a linha molPay tem composição, e só nela o papel quer dizer algo. */}
      {molpay ? (
        <div className="flex flex-col gap-1.5">
          <Campo rotulo="Papel na linha">
            <select
              value={papel}
              onChange={(e) => setPapel(e.target.value)}
              disabled={!podeEditar}
              className={ENTRADA}
            >
              <option value="">Sem papel definido</option>
              {PAPEIS_PRODUTO.map((p) => (
                <option key={p} value={p}>
                  {PAPEL_PRODUTO[p]}
                </option>
              ))}
            </select>
          </Campo>
          <p className="m-0 text-[12px] text-texto-suave">
            Base é o produto obrigatório da linha. Adicional só entra junto com
            ele. Pacote já inclui os outros, e por isso não se soma a eles.
          </p>
        </div>
      ) : null}

      <Campo rotulo="Descrição curta">
        <input
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder="Uma linha, do jeito que o comercial explica"
          disabled={!podeEditar}
          className={ENTRADA}
        />
      </Campo>

      {podeEditar ? (
        <Switch texto="Ativo no catálogo" ligado={ativo} onChange={setAtivo} />
      ) : (
        <p className="m-0 text-[13px] text-texto-2">
          {ativo ? "Ativo no catálogo" : "Inativo no catálogo"}
        </p>
      )}
      <p className="-mt-1 text-[12px] text-texto-suave">
        Produto inativo some do formulário do negócio e continua nos negócios
        antigos.
      </p>

      <Erro texto={erro} />

      {podeEditar ? (
        <div className="flex items-center justify-end gap-3">
          {salvo && !pendente ? (
            <span className="text-[12px] text-sucesso">Salvo</span>
          ) : null}
          <Button
            variante="primario"
            disabled={pendente}
            onClick={() =>
              rodar(() =>
                salvarProduto(produto.id, {
                  nome,
                  linhaNegocioId: linhaId || null,
                  descricao,
                  ativo,
                  ordem,
                  // Fora da molPay o papel não existe, e vazio grava null.
                  papel: molpay ? papel : "",
                }),
              )
            }
          >
            {pendente ? "Salvando…" : "Salvar dados"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------ Imagem */

function SecaoImagem({
  produtoId,
  nome,
  url,
  podeEditar,
}: {
  produtoId: string;
  nome: string;
  url: string | null;
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);

  function escolher(arquivo: File | null | undefined) {
    if (!arquivo) return;
    setErro(null);

    // A tela confere antes de subir, para não gastar a ida ao Storage.
    const problema = problemaDaImagem({
      nome: arquivo.name,
      tamanho: arquivo.size,
      tipo: arquivo.type,
    });
    if (problema) {
      setErro(problema);
      return;
    }

    iniciar(async () => {
      const dados = new FormData();
      dados.set("arquivo", arquivo);
      const estado = await enviarImagem(produtoId, dados);
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      router.refresh();
    });
  }

  function tirar() {
    if (!window.confirm("Remover a imagem do produto?")) return;
    setErro(null);
    iniciar(async () => {
      const estado = await removerImagem(produtoId);
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start gap-4">
        <Previa url={url} nome={nome} />

        <div className="flex flex-col gap-2">
          <p className="m-0 max-w-[320px] text-[12.5px] text-texto-suave">
            A imagem aparece na lista do catálogo e na proposta. Use uma imagem
            quadrada, PNG, JPG ou WebP, de até {formatarTamanho(TAMANHO_MAXIMO_IMAGEM)}.
          </p>

          {podeEditar ? (
            <>
              <input
                ref={entrada}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  escolher(e.target.files?.[0]);
                  // Permite escolher o mesmo arquivo de novo depois de tirar.
                  e.target.value = "";
                }}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  icone="anexo"
                  disabled={pendente}
                  onClick={() => entrada.current?.click()}
                >
                  {pendente ? "Enviando…" : url ? "Trocar imagem" : "Enviar imagem"}
                </Button>
                {url ? (
                  <Button disabled={pendente} onClick={tirar}>
                    Remover
                  </Button>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      </div>

      <Erro texto={erro} />
    </div>
  );
}

function Previa({ url, nome }: { url: string | null; nome: string }) {
  if (url) {
    return (
      /* URL assinada e temporária do Storage: o otimizador do Next não
         serve este caso. */
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={`Imagem de ${nome}`}
        width={120}
        height={120}
        className="size-[120px] flex-none rounded-card border border-linha object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex size-[120px] flex-none items-center justify-center rounded-card border border-dashed border-linha text-[28px] font-semibold text-texto-suave"
    >
      {nome.trim().charAt(0).toLocaleUpperCase("pt-BR") || "?"}
    </span>
  );
}

/* --------------------------------------------------------- Cobranças */

const COBRANCA_NOVA: DadosDaCobranca = {
  forma: "fixo",
  frequencia: "unica",
  valor: "",
  unidade: "",
  descricao: "",
  faixa: "todas",
};

function SecaoCobrancas({
  produtoId,
  cobrancas,
  podeEditar,
  molpay,
}: {
  produtoId: string;
  cobrancas: CobrancaDoCatalogo[];
  podeEditar: boolean;
  /** Fora da molPay não há faixa: toda cobrança vale sempre. */
  molpay: boolean;
}) {
  const { pendente, erro, rodar } = useAcao();
  const [criando, setCriando] = useState(false);

  const ativas = cobrancas.filter((c) => c.ativo);
  const inativas = cobrancas.filter((c) => !c.ativo);

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-[12.5px] text-texto-suave">
        O negócio copia as cobranças ativas quando o produto entra nele. Mudar
        aqui não altera negócio nenhum que já existe.
      </p>

      <Erro texto={erro} />

      {ativas.length === 0 && !criando ? (
        <p className="rounded-card border border-dashed border-linha px-3 py-4 text-center text-[12.5px] text-texto-suave">
          Nenhuma cobrança cadastrada. Sem cobrança, o produto entra no negócio
          valendo zero.
        </p>
      ) : null}

      <ul className="flex flex-col gap-1.5">
        {ativas.map((cobranca, i) => (
          <LinhaCobranca
            key={cobranca.id}
            cobranca={cobranca}
            produtoId={produtoId}
            podeEditar={podeEditar}
            molpay={molpay}
            podeSubir={i > 0}
            podeDescer={i < ativas.length - 1}
            aoSubir={() =>
              rodar(() => trocarOrdemCobrancas(cobranca, ativas[i - 1], produtoId))
            }
            aoDescer={() =>
              rodar(() => trocarOrdemCobrancas(cobranca, ativas[i + 1], produtoId))
            }
          />
        ))}
      </ul>

      {criando && podeEditar ? (
        <FormularioCobranca
          inicial={COBRANCA_NOVA}
          molpay={molpay}
          rotuloSalvar="Adicionar"
          aoCancelar={() => setCriando(false)}
          aoSalvar={(dados, aoTerminar) =>
            rodar(
              () => criarCobranca(produtoId, dados),
              () => {
                aoTerminar();
                setCriando(false);
              },
            )
          }
          pendente={pendente}
        />
      ) : null}

      {podeEditar && !criando ? (
        <Button icone="mais" className="self-start" onClick={() => setCriando(true)}>
          Cobrança
        </Button>
      ) : null}

      {inativas.length ? (
        <details className="rounded-card border border-linha">
          <summary className="cursor-pointer px-3 py-2 text-[12.5px] text-texto-suave">
            Inativas ({inativas.length})
          </summary>
          <ul className="flex flex-col gap-1.5 p-2">
            {inativas.map((cobranca) => (
              <li
                key={cobranca.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-linha px-3 py-2"
              >
                <span className="text-[12.5px] tabular-nums text-texto-suave">
                  {resumoDaCobranca(cobranca)}
                </span>
                {podeEditar ? (
                  <Button
                    disabled={pendente}
                    onClick={() =>
                      rodar(() => ativarCobranca(cobranca.id, produtoId, true))
                    }
                  >
                    Reativar
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function LinhaCobranca({
  cobranca,
  produtoId,
  podeEditar,
  molpay,
  podeSubir,
  podeDescer,
  aoSubir,
  aoDescer,
}: {
  cobranca: CobrancaDoCatalogo;
  produtoId: string;
  podeEditar: boolean;
  molpay: boolean;
  podeSubir: boolean;
  podeDescer: boolean;
  aoSubir: () => void;
  aoDescer: () => void;
}) {
  const { pendente, erro, rodar } = useAcao();
  const [editando, setEditando] = useState(false);

  return (
    <li className="rounded-card border border-linha px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 text-[13px] tabular-nums">
          {resumoDaCobranca(cobranca)}
        </span>

        {podeEditar ? (
          <div className="flex items-center gap-1">
            <Button
              somenteIcone
              icone="seta"
              aria-label="Subir cobrança"
              disabled={!podeSubir || pendente}
              onClick={aoSubir}
              className="rotate-180"
            />
            <Button
              somenteIcone
              icone="seta"
              aria-label="Descer cobrança"
              disabled={!podeDescer || pendente}
              onClick={aoDescer}
            />
            <Button disabled={pendente} onClick={() => setEditando((v) => !v)}>
              Editar
            </Button>
            <Button
              disabled={pendente}
              onClick={() => {
                if (
                  window.confirm(
                    `Inativar a cobrança "${resumoDaCobranca(cobranca)}"? Ela deixa de ser copiada para negócio novo e continua nos antigos.`,
                  )
                ) {
                  rodar(() => ativarCobranca(cobranca.id, produtoId, false));
                }
              }}
            >
              Inativar
            </Button>
          </div>
        ) : null}
      </div>

      <Erro texto={erro} />

      {editando && podeEditar ? (
        <div className="mt-2 border-t border-linha pt-2">
          <FormularioCobranca
            inicial={{
              forma: cobranca.forma,
              frequencia: cobranca.frequencia,
              valor: String(cobranca.valor),
              unidade: cobranca.unidade ?? "",
              descricao: cobranca.descricao ?? "",
              faixa: cobranca.faixa,
            }}
            molpay={molpay}
            rotuloSalvar="Salvar"
            aoCancelar={() => setEditando(false)}
            aoSalvar={(dados) =>
              rodar(
                () => salvarCobranca(cobranca.id, produtoId, dados),
                () => setEditando(false),
              )
            }
            pendente={pendente}
          />
        </div>
      ) : null}
    </li>
  );
}

/**
 * O formulário de uma cobrança. Em Percentual o seletor de frequência fica
 * travado em Mensal, que é a regra do banco: percentual sobre volume só faz
 * sentido mês a mês.
 */
function FormularioCobranca({
  inicial,
  molpay,
  rotuloSalvar,
  aoCancelar,
  aoSalvar,
  pendente,
}: {
  inicial: DadosDaCobranca;
  molpay: boolean;
  rotuloSalvar: string;
  aoCancelar: () => void;
  aoSalvar: (dados: DadosDaCobranca, aoTerminar: () => void) => void;
  pendente: boolean;
}) {
  const [forma, setForma] = useState(inicial.forma);
  const [frequencia, setFrequencia] = useState(inicial.frequencia);
  const [valor, setValor] = useState(inicial.valor);
  const [unidade, setUnidade] = useState(inicial.unidade);
  const [descricao, setDescricao] = useState(inicial.descricao);
  const [faixa, setFaixa] = useState(inicial.faixa);

  const ehPercentual = forma === "percentual";
  const ehPorUnidade = forma === "por_unidade";
  const ehEscala = molpay && faixa === "escala";

  function trocarForma(nova: string) {
    setForma(nova);
    // Percentual é sempre mensal, então o seletor já vai junto.
    if (nova === "percentual") setFrequencia("mensal");
  }

  function trocarFaixa(nova: string) {
    setFaixa(nova);
    // A cobrança da Escala incide sobre o TPV do mês: mensal, como o
    // percentual. O banco recusa o contrário.
    if (nova === "escala") setFrequencia("mensal");
  }

  function limpar() {
    setForma(inicial.forma);
    setFrequencia(inicial.frequencia);
    setValor(inicial.valor);
    setUnidade(inicial.unidade);
    setDescricao(inicial.descricao);
    setFaixa(inicial.faixa);
  }

  return (
    <div className="flex flex-col gap-2 rounded-card border border-linha p-3">
      <div className="grid gap-2 md:grid-cols-3">
        <Campo rotulo="Como cobra">
          <select
            value={forma}
            onChange={(e) => trocarForma(e.target.value)}
            className={ENTRADA}
          >
            {FORMAS_COBRANCA.map((f) => (
              <option key={f} value={f}>
                {FORMA_COBRANCA[f]}
              </option>
            ))}
          </select>
        </Campo>

        <Campo rotulo="Frequência">
          <select
            value={ehPercentual || ehEscala ? "mensal" : frequencia}
            onChange={(e) => setFrequencia(e.target.value)}
            disabled={ehPercentual || ehEscala}
            className={cn(ENTRADA, (ehPercentual || ehEscala) && "opacity-60")}
          >
            {FREQUENCIAS_COBRANCA.map((f) => (
              <option key={f} value={f}>
                {FREQUENCIA_COBRANCA[f]}
              </option>
            ))}
          </select>
        </Campo>

        <Campo rotulo={ehPercentual ? "Percentual (%)" : "Valor (R$)"}>
          <input
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            inputMode="decimal"
            placeholder={ehPercentual ? "1,5" : "0,00"}
            className={cn(ENTRADA, "tabular-nums")}
          />
          {/* A dica pedida pela política: na Escala a base é o TPV splitado,
              não o volume que o negócio informa à mão. */}
          {ehEscala && ehPercentual ? (
            <span className="text-[12px] text-texto-suave">
              Sobre o TPV splitado
            </span>
          ) : null}
        </Campo>
      </div>

      {/* A faixa só existe na linha que calcula pela política molPay. */}
      {molpay ? (
        <div className="grid gap-2 md:grid-cols-2">
          <Campo rotulo="Faixa">
            <select
              value={faixa}
              onChange={(e) => trocarFaixa(e.target.value)}
              className={ENTRADA}
            >
              {FAIXAS_COBRANCA.map((f) => (
                <option key={f} value={f}>
                  {FAIXA_COBRANCA[f]}
                </option>
              ))}
            </select>
          </Campo>
          <p className="m-0 self-end pb-2 text-[12px] text-texto-suave">
            {ehEscala
              ? "Só passa a valer quando o cliente chega à faixa Escala. Não entra no total mensal da proposta."
              : "Vale assim que o piloto acaba. É o que entra no total mensal da proposta."}
          </p>
        </div>
      ) : null}

      {ehPercentual && !ehEscala ? (
        <p className="m-0 text-[12px] text-texto-suave">
          Percentual é sempre mensal e incide sobre o volume informado no
          negócio.
        </p>
      ) : null}

      <div className="grid gap-2 md:grid-cols-2">
        {ehPorUnidade ? (
          <Campo rotulo="Unidade">
            <input
              value={unidade}
              onChange={(e) => setUnidade(e.target.value)}
              placeholder="loja, CNPJ, usuário"
              className={ENTRADA}
            />
          </Campo>
        ) : null}

        <Campo rotulo="Descrição (opcional)">
          <input
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Implantação, licença, suporte"
            className={ENTRADA}
          />
        </Campo>
      </div>

      <div className="flex justify-end gap-2">
        <Button onClick={aoCancelar} disabled={pendente}>
          Cancelar
        </Button>
        <Button
          variante="primario"
          disabled={pendente}
          onClick={() =>
            aoSalvar(
              {
                forma,
                frequencia: ehEscala ? "mensal" : frequencia,
                valor,
                unidade,
                descricao,
                faixa: molpay ? faixa : "todas",
              },
              limpar,
            )
          }
        >
          {pendente ? "Salvando…" : rotuloSalvar}
        </Button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- Proposta */

function SecaoProposta({
  produtoId,
  texto: textoInicial,
  incluso: inclusoInicial,
  condicoes: condicoesIniciais,
  podeEditar,
}: {
  produtoId: string;
  texto: string;
  incluso: string[];
  condicoes: string;
  podeEditar: boolean;
}) {
  const { pendente, erro, salvo, rodar } = useAcao();
  const [texto, setTexto] = useState(textoInicial);
  const [incluso, setIncluso] = useState(inclusoInicial);
  const [condicoes, setCondicoes] = useState(condicoesIniciais);

  return (
    <div className="flex flex-col gap-4">
      <EditorDeTexto
        rotulo="Texto da proposta"
        valor={texto}
        aoMudar={setTexto}
        somenteLeitura={!podeEditar}
        placeholder={"O que o produto entrega, em poucas linhas.\n\n- Um ponto da lista"}
      />

      <ListaDeInclusos
        itens={incluso}
        aoMudar={setIncluso}
        somenteLeitura={!podeEditar}
      />

      {/* A proposta copia estas condições para cada item (ADM-36). */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-texto-suave">
          Condições padrão
        </span>
        <p className="m-0 text-[12px] text-texto-suave">
          Prazo, forma de pagamento e o que o cliente precisa fornecer. A
          proposta nasce com este texto e deixa ajustar caso a caso.
        </p>
        {podeEditar ? (
          <textarea
            rows={3}
            value={condicoes}
            aria-label="Condições padrão"
            placeholder="Implantação em até 30 dias após o aceite. Pagamento no dia 10."
            onChange={(e) => setCondicoes(e.target.value)}
            className="w-full resize-y rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento"
          />
        ) : (
          <p className="m-0 whitespace-pre-line rounded-card border border-linha bg-fundo p-3 text-[13px] text-texto-2">
            {condicoes || "Sem condições padrão."}
          </p>
        )}
      </div>

      <Erro texto={erro} />

      {podeEditar ? (
        <div className="flex items-center justify-end gap-3">
          {salvo && !pendente ? (
            <span className="text-[12px] text-sucesso">Salvo</span>
          ) : null}
          <Button
            variante="primario"
            disabled={pendente}
            onClick={() =>
              rodar(() => salvarProposta(produtoId, texto, incluso, condicoes))
            }
          >
            {pendente ? "Salvando…" : "Salvar proposta"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------- Anexo */

function SecaoAnexo({
  produtoId,
  caminho,
  nome,
  podeEditar,
}: {
  produtoId: string;
  caminho: string | null;
  nome: string | null;
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);

  function escolher(arquivo: File | null | undefined) {
    if (!arquivo) return;
    setErro(null);

    const problema = problemaDoAnexoProduto({
      nome: arquivo.name,
      tamanho: arquivo.size,
      tipo: arquivo.type,
    });
    if (problema) {
      setErro(problema);
      return;
    }

    iniciar(async () => {
      const dados = new FormData();
      dados.set("arquivo", arquivo);
      const estado = await enviarAnexo(produtoId, dados);
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      router.refresh();
    });
  }

  function baixar() {
    if (!caminho) return;
    setErro(null);
    iniciar(async () => {
      const estado = await linkDoArquivo(caminho);
      if (estado.erro || !estado.url) {
        setErro(estado.erro ?? "Não foi possível abrir o arquivo.");
        return;
      }
      window.open(estado.url, "_blank", "noopener,noreferrer");
    });
  }

  function tirar() {
    if (!window.confirm("Remover o anexo contratual deste produto?")) return;
    setErro(null);
    iniciar(async () => {
      const estado = await removerAnexo(produtoId);
      if (estado.erro) {
        setErro(estado.erro);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-[12.5px] text-texto-suave">
        O contrato padrão que acompanha a proposta deste produto. PDF ou Word,
        até {formatarTamanho(TAMANHO_MAXIMO_ANEXO_PRODUTO)}.
      </p>

      {caminho ? (
        <div className="flex flex-wrap items-center gap-2 rounded-controle border border-linha bg-fundo px-3 py-2">
          <Icone nome="anexo" tamanho={14} className="flex-none text-texto-suave" />
          <button
            type="button"
            onClick={baixar}
            disabled={pendente}
            className="min-w-0 flex-1 cursor-pointer truncate border-0 bg-transparent p-0 text-left text-[12.5px] text-acento hover:underline"
          >
            {nome ?? "Anexo do produto"}
          </button>
          <Tag variante="contorno">Baixar</Tag>
        </div>
      ) : (
        <p className="m-0 rounded-card border border-dashed border-linha px-3 py-4 text-center text-[12.5px] text-texto-suave">
          Sem anexo contratual.
        </p>
      )}

      {podeEditar ? (
        <>
          <input
            ref={entrada}
            type="file"
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => {
              escolher(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              icone="anexo"
              disabled={pendente}
              onClick={() => entrada.current?.click()}
            >
              {pendente ? "Enviando…" : caminho ? "Trocar anexo" : "Enviar anexo"}
            </Button>
            {caminho ? (
              <Button disabled={pendente} onClick={tirar}>
                Remover
              </Button>
            ) : null}
          </div>
        </>
      ) : null}

      <Erro texto={erro} />
    </div>
  );
}
