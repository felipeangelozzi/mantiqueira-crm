"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button, Icone, TextField } from "@/components/ui";
import { cn } from "@/lib/cn";
import { lerMoeda } from "@/lib/dinheiro";
import { problemasDosCampos, type CampoDaEtapa } from "@/lib/campos";
import { tomDaNatureza } from "@/lib/rotulos";
import { produtosDaComposicao } from "@/lib/molpay";
import type {
  Etapa,
  Funil,
  MotivoPerda,
  Produto,
} from "@/lib/consultas/negocios";
import {
  buscarContatos,
  buscarEmpresas,
  criarNegocio,
  salvarNegocio,
  type AchadoContato,
  type AchadoEmpresa,
  type DadosDoNegocio,
} from "./acoes";
import {
  camposObrigatoriosDaEtapa,
  gravarValores,
} from "./acoesCampos";
import { GradeDeCampos, subirPendentes, useValores } from "./Campos";
import { FormularioContato } from "../contatos/FormularioContato";
import { FormularioEmpresa } from "../contatos/FormularioEmpresa";

/**
 * Um produto já escolhido. O preço não entra aqui: as cobranças são copiadas
 * pelo banco quando o item é gravado, e editadas no detalhe do negócio, onde
 * o item já existe (ADM-39).
 */
interface ItemNaTela {
  /** Chave só da tela: o mesmo produto pode entrar duas vezes. */
  chave: string;
  /** Id do item já gravado. Vazio em item novo. */
  id?: string;
  produtoId: string;
  quantidade: string;
}

export interface ValoresIniciais {
  id?: string;
  titulo?: string;
  funilId?: string;
  etapaId?: string;
  empresaId?: string | null;
  empresaNome?: string | null;
  contatoId?: string | null;
  contatoNome?: string | null;
  responsavelId?: string | null;
  previsao?: string | null;
  motivoPerdaId?: string | null;
  motivoPerdaObs?: string | null;
  itens?: { id: string; produtoId: string; quantidade: number }[];
}

export interface FormularioNegocioProps {
  funis: Funil[];
  etapas: Etapa[];
  produtos: Produto[];
  /** Produtos ativos ainda sem cobrança: entram com aviso, não escondidos. */
  produtosSemCobranca?: string[];
  /**
   * Ids das linhas que calculam pela política molPay. Dentro delas a
   * composição tem regra: o Completo vem primeiro e os adicionais só
   * aparecem depois do produto base (30/10/2026).
   */
  linhasMolpay?: string[];
  motivos: MotivoPerda[];
  responsaveis: { id: string; nome: string }[];
  meuId: string | null;
  iniciais?: ValoresIniciais;
  /** Texto do botão que abre o formulário. */
  rotuloBotao?: string;
  varianteBotao?: "primario" | "secundario" | "fantasma";
  className?: string;
}

let contador = 0;
function novaChave() {
  contador += 1;
  return `item-${contador}`;
}

export function FormularioNegocio({
  funis,
  etapas,
  produtos,
  produtosSemCobranca,
  linhasMolpay,
  motivos,
  responsaveis,
  meuId,
  iniciais,
  rotuloBotao = "+ Negócio",
  varianteBotao = "primario",
  className,
}: FormularioNegocioProps) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <Button
        variante={varianteBotao}
        className={className}
        onClick={() => setAberto(true)}
      >
        {rotuloBotao}
      </Button>

      {aberto ? (
        <Dialogo
          funis={funis}
          etapas={etapas}
          produtos={produtos}
          produtosSemCobranca={produtosSemCobranca}
          linhasMolpay={linhasMolpay}
          motivos={motivos}
          responsaveis={responsaveis}
          meuId={meuId}
          iniciais={iniciais}
          aoFechar={() => setAberto(false)}
        />
      ) : null}
    </>
  );
}

function Dialogo({
  funis,
  etapas,
  produtos,
  produtosSemCobranca = [],
  linhasMolpay = [],
  motivos,
  responsaveis,
  meuId,
  iniciais,
  aoFechar,
}: Omit<FormularioNegocioProps, "rotuloBotao" | "varianteBotao" | "className"> & {
  aoFechar: () => void;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  const editando = !!iniciais?.id;

  const [titulo, setTitulo] = useState(iniciais?.titulo ?? "");
  const [funilId, setFunilId] = useState(
    iniciais?.funilId ?? funis[0]?.id ?? "",
  );
  const etapasDoFunil = etapas.filter((e) => e.funil_id === funilId && e.ativa);
  const [etapaId, setEtapaId] = useState(
    iniciais?.etapaId ?? etapasDoFunil[0]?.id ?? "",
  );
  const [empresa, setEmpresa] = useState<{ id: string; nome: string } | null>(
    iniciais?.empresaId && iniciais.empresaNome
      ? { id: iniciais.empresaId, nome: iniciais.empresaNome }
      : null,
  );
  const [contato, setContato] = useState<{ id: string; nome: string } | null>(
    iniciais?.contatoId && iniciais.contatoNome
      ? { id: iniciais.contatoId, nome: iniciais.contatoNome }
      : null,
  );
  const [responsavelId, setResponsavelId] = useState(
    iniciais?.responsavelId ?? meuId ?? "",
  );
  const [previsao, setPrevisao] = useState(iniciais?.previsao ?? "");
  const [motivoId, setMotivoId] = useState(iniciais?.motivoPerdaId ?? "");
  const [motivoObs, setMotivoObs] = useState(iniciais?.motivoPerdaObs ?? "");
  const [itens, setItens] = useState<ItemNaTela[]>(
    (iniciais?.itens ?? []).map((i) => ({
      chave: novaChave(),
      id: i.id,
      produtoId: i.produtoId,
      quantidade: String(i.quantidade),
    })),
  );

  /*
   * Campos obrigatórios da etapa escolhida. Ao criar, eles entram no próprio
   * formulário (critério 22 na criação); ao editar, quem cuida deles é o
   * bloco Campos do detalhe, que mostra todos, não só os obrigatórios.
   */
  const [camposBuscados, setCamposBuscados] = useState<{
    etapaId: string;
    campos: CampoDaEtapa[];
  }>({ etapaId: "", campos: [] });
  const campos = useValores();

  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape" && !pendente) aoFechar();
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aoFechar, pendente]);

  useEffect(() => {
    if (editando || !etapaId) return;
    let valendo = true;
    void camposObrigatoriosDaEtapa(etapaId).then((resposta) => {
      // Resposta velha não entra: a pessoa pode ter trocado de etapa.
      if (valendo) setCamposBuscados({ etapaId, campos: resposta.campos });
    });
    return () => {
      valendo = false;
    };
  }, [etapaId, editando]);

  // Derivar em vez de guardar evita mostrar os campos da etapa anterior
  // enquanto a busca da nova não voltou.
  const camposDaEtapa =
    !editando && camposBuscados.etapaId === etapaId ? camposBuscados.campos : [];

  // Trocar de funil zera a etapa, que pertence a um funil só.
  function trocarFunil(novo: string) {
    setFunilId(novo);
    const primeira = etapas.find((e) => e.funil_id === novo && e.ativa);
    setEtapaId(primeira?.id ?? "");
  }

  const etapaEscolhida = etapas.find((e) => e.id === etapaId);
  const ehPerdido = etapaEscolhida?.natureza === "perdido";
  const motivoEscolhido = motivos.find((m) => m.id === motivoId);

  const semCobranca = new Set(produtosSemCobranca);
  const molpay = new Set(linhasMolpay);

  /*
    A composição que a política molPay recomenda (30/10/2026).

    O Completo vem primeiro, marcado como Recomendado, e Marketplace e
    Contratos só aparecem depois que o negócio já tem o Programa de Mercado
    ou o Completo: eles são adicionais dele. Esconder cedo é melhor do que
    deixar escolher e avisar depois (heurística 5).

    O aviso do banco (`alertas_negocio`) continua cobrindo o que escapar,
    inclusive o que entrou por outro caminho.
  */
  const escolhidos = itens.map((i) => i.produtoId);
  const oferecidos = produtosDaComposicao(
    produtos.map((p) => ({
      id: p.id,
      nome: p.nome,
      papel: p.papel,
      molpay: !!p.linha_negocio_id && molpay.has(p.linha_negocio_id),
    })),
    escolhidos,
  );

  function adicionarProduto() {
    const primeiro = oferecidos[0];
    if (!primeiro) return;
    setItens((atuais) => [
      ...atuais,
      { chave: novaChave(), produtoId: primeiro.id, quantidade: "1" },
    ]);
  }

  /**
   * Trocar o produto de um item já gravado tira o item e põe outro: as
   * cobranças do banco pertencem ao item, e trocar o produto por baixo
   * deixaria o preço do produto antigo com o nome do novo.
   *
   * Como isso descarta o que o comercial já ajustou naquele item, a troca
   * pede confirmação. Item novo ainda não tem cobrança, e troca direto.
   */
  function trocarProduto(chave: string, produtoId: string) {
    const item = itens.find((i) => i.chave === chave);
    if (!item || item.produtoId === produtoId) return;

    if (
      item.id &&
      !window.confirm(
        "Trocar o produto descarta o desconto, o volume e a quantidade informados neste item. Continuar?",
      )
    ) {
      // O seletor é controlado: sem uma nova renderização ele ficaria
      // mostrando o produto recusado. A lista nova devolve o valor do estado.
      setItens((atuais) => [...atuais]);
      return;
    }

    setItens((atuais) =>
      atuais.map((i) =>
        i.chave === chave ? { chave: i.chave, produtoId, quantidade: i.quantidade } : i,
      ),
    );
  }

  function mudarQuantidade(chave: string, valor: string) {
    setItens((atuais) =>
      atuais.map((i) => (i.chave === chave ? { ...i, quantidade: valor } : i)),
    );
  }

  function salvar() {
    setErro(null);

    const dados: DadosDoNegocio = {
      titulo,
      funilId,
      etapaId,
      empresaId: empresa?.id ?? null,
      contatoId: contato?.id ?? null,
      responsavelId: responsavelId || null,
      previsao: previsao || null,
      motivoPerdaId: ehPerdido ? motivoId || null : (iniciais?.motivoPerdaId ?? null),
      motivoPerdaObs: ehPerdido ? motivoObs : (iniciais?.motivoPerdaObs ?? null),
      itens: itens.map((i) => ({
        id: i.id,
        produtoId: i.produtoId,
        quantidade: lerMoeda(i.quantidade),
      })),
    };

    // Os obrigatórios da etapa inicial são conferidos antes de ir ao banco.
    if (!editando && camposDaEtapa.length) {
      const problemas = problemasDosCampos(camposDaEtapa, campos.valores);
      if (problemas.length) {
        setErro(problemas[0]);
        return;
      }
    }

    iniciar(async () => {
      const estado = iniciais?.id
        ? await salvarNegocio(iniciais.id, dados)
        : await criarNegocio(dados);

      if (estado.erro) {
        setErro(estado.erro);
        return;
      }

      /*
       * O negócio já existe: só agora dá para gravar os valores e subir os
       * anexos, porque os dois precisam do id. O negócio não é desfeito se
       * isto falhar; a tela avisa e o detalhe deixa completar.
       */
      if (!editando && estado.id && camposDaEtapa.length) {
        const gravado = await gravarValores(estado.id, camposDaEtapa, campos.valores);
        if (gravado.erro) {
          setErro(`Negócio criado, mas os campos não entraram. ${gravado.erro}`);
          return;
        }

        const erroAnexo = await subirPendentes(estado.id, campos.pendentes);
        if (erroAnexo) {
          setErro(`Negócio criado, mas um anexo não subiu. ${erroAnexo}`);
          return;
        }
      }

      aoFechar();
      if (!editando && estado.id) router.push(`/negocios/${estado.id}`);
      else router.refresh();
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editando ? "Editar negócio" : "Novo negócio"}
      className="fixed inset-0 z-modal flex items-end justify-center overflow-y-auto bg-espaco-profundo/70 p-0 md:items-start md:p-6"
    >
      <div className="flex max-h-full w-full max-w-[620px] flex-col overflow-y-auto rounded-t-painel border border-linha bg-superficie md:rounded-painel">
        <header className="flex items-center justify-between gap-3 border-b border-linha px-5 py-4">
          <h2 className="m-0 text-[17px] font-semibold">
            {editando ? "Editar negócio" : "Novo negócio"}
          </h2>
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

        <div className="flex flex-col gap-4 px-5 py-4">
          <TextField
            rotulo="Título"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="molPay para a Rede Alfa"
            autoFocus
          />

          <div className="grid gap-3 md:grid-cols-2">
            <Campo rotulo="Funil">
              <select
                value={funilId}
                onChange={(e) => trocarFunil(e.target.value)}
                className={ENTRADA}
              >
                {funis.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome}
                  </option>
                ))}
              </select>
            </Campo>

            <Campo rotulo="Etapa">
              <select
                value={etapaId}
                onChange={(e) => setEtapaId(e.target.value)}
                className={ENTRADA}
              >
                {etapasDoFunil.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nome}
                  </option>
                ))}
              </select>
            </Campo>
          </div>

          <BuscaEmpresa escolhida={empresa} aoEscolher={setEmpresa} />
          <BuscaContato
            escolhido={contato}
            aoEscolher={(achado) => {
              setContato(achado ? { id: achado.id, nome: achado.nome } : null);
              // Contato com empresa traz a empresa junto, se ainda não houver.
              if (achado?.empresaId && achado.empresaNome && !empresa) {
                setEmpresa({ id: achado.empresaId, nome: achado.empresaNome });
              }
            }}
          />
          <p className="-mt-2 text-xs text-texto-suave">
            Informe a empresa ou o contato. Contato sem empresa também vale.
          </p>

          <div className="grid gap-3 md:grid-cols-2">
            <Campo rotulo="Responsável">
              <select
                value={responsavelId}
                onChange={(e) => setResponsavelId(e.target.value)}
                className={ENTRADA}
              >
                <option value="">Sem responsável</option>
                {responsaveis.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nome}
                  </option>
                ))}
              </select>
            </Campo>

            <TextField
              rotulo="Previsão de fechamento"
              type="date"
              value={previsao ?? ""}
              onChange={(e) => setPrevisao(e.target.value)}
            />
          </div>

          {/* ------------------------------------------------- Produtos */}
          <section className="flex flex-col gap-2 rounded-card border border-linha p-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="m-0 text-[13px] font-semibold">Produtos</h3>
              <Button
                onClick={adicionarProduto}
                disabled={oferecidos.length === 0}
                icone="mais"
              >
                Adicionar
              </Button>
            </div>

            {produtos.length === 0 ? (
              <p className="text-[12.5px] text-texto-suave">
                Nenhum produto ativo no catálogo. O admin cadastra em Configurações.
              </p>
            ) : null}

            {itens.length === 0 ? (
              <p className="text-[12.5px] text-texto-suave">
                Nenhum produto neste negócio. O valor do negócio vem das cobranças
                dos produtos.
              </p>
            ) : null}

            {itens.map((item) => {
              const produto = produtos.find((p) => p.id === item.produtoId);
              return (
                <div key={item.chave} className="flex flex-col gap-1">
                  <div className="grid grid-cols-[1fr_64px_36px] items-end gap-2 md:grid-cols-[1fr_90px_36px]">
                    <Campo rotulo="Produto">
                      <select
                        value={item.produtoId}
                        onChange={(e) => trocarProduto(item.chave, e.target.value)}
                        className={ENTRADA}
                      >
                        {oferecidos.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nome}
                            {p.recomendado ? " · Recomendado" : ""}
                          </option>
                        ))}
                      </select>
                    </Campo>
                    <Campo rotulo="Qtd">
                      <input
                        inputMode="decimal"
                        value={item.quantidade}
                        onChange={(e) => mudarQuantidade(item.chave, e.target.value)}
                        className={ENTRADA}
                      />
                    </Campo>
                    <button
                      type="button"
                      aria-label="Tirar produto"
                      onClick={() =>
                        setItens((atuais) => atuais.filter((i) => i.chave !== item.chave))
                      }
                      className="inline-flex h-[38px] w-9 cursor-pointer items-center justify-center rounded-controle border border-linha text-texto-suave hover:bg-superficie-2"
                    >
                      <Icone nome="fechar" tamanho={14} />
                    </button>
                  </div>

                  {/* Produto sem preço no catálogo entra valendo zero: avisar
                      é melhor que esconder (ADM-39). */}
                  {semCobranca.has(item.produtoId) ? (
                    <span className="text-[12px] text-atencao">
                      {produto?.nome ?? "Este produto"} ainda não tem cobrança no
                      catálogo e entra valendo zero.
                    </span>
                  ) : null}
                </div>
              );
            })}

            {/* Por que a lista é curta: dizer antes evita procurar o que
                ainda não está lá (heurística 1). */}
            {oferecidos.length < produtos.length ? (
              <p className="text-[12px] text-texto-suave">
                Marketplace e Contratos são adicionais do Programa de Mercado:
                eles aparecem depois que o Programa, ou o Completo, entra no
                negócio.
              </p>
            ) : null}

            {itens.length ? (
              <p className="text-[12px] text-texto-suave">
                As cobranças de cada produto vêm do catálogo e aparecem no negócio
                depois de salvar, para ajustar desconto, volume e quantidade.
              </p>
            ) : null}
          </section>

          {!editando && camposDaEtapa.length ? (
            <section className="flex flex-col gap-3 rounded-card border border-linha p-3">
              <div>
                <h3 className="m-0 text-[13px] font-semibold">
                  Campos de {etapaEscolhida?.nome ?? "etapa"}
                </h3>
                <p className="mt-1 text-[12px] text-texto-suave">
                  Estes campos são obrigatórios para o negócio entrar nesta etapa.
                </p>
              </div>
              <GradeDeCampos
                campos={camposDaEtapa}
                valores={campos.valores}
                aoMudar={campos.mudar}
                pendentes={campos.pendentes}
                aoEscolherArquivo={campos.guardarArquivo}
                aoTirarPendente={campos.tirarArquivo}
              />
            </section>
          ) : null}

          {ehPerdido ? (
            <section className="flex flex-col gap-2 rounded-card border border-linha p-3">
              <h3 className="m-0 text-[13px] font-semibold">Motivo da perda</h3>
              <Campo rotulo="Motivo">
                <select
                  value={motivoId}
                  onChange={(e) => setMotivoId(e.target.value)}
                  className={ENTRADA}
                >
                  <option value="">Escolha o motivo</option>
                  {motivos.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nome}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo
                rotulo={`Observação${motivoEscolhido?.exige_observacao ? "" : " (opcional)"}`}
              >
                <textarea
                  rows={2}
                  value={motivoObs}
                  onChange={(e) => setMotivoObs(e.target.value)}
                  className="rounded-controle border border-linha bg-fundo px-3 py-2 text-sm text-texto"
                />
              </Campo>
            </section>
          ) : null}

          {erro ? (
            <p role="alert" className="text-[12.5px] text-erro">
              {erro}
            </p>
          ) : null}
        </div>

        <footer className="sticky bottom-0 flex justify-end gap-2 border-t border-linha bg-superficie px-5 pb-[calc(14px+env(safe-area-inset-bottom,0px))] pt-3.5 md:pb-3.5">
          <Button onClick={aoFechar} disabled={pendente}>
            Cancelar
          </Button>
          <Button variante="primario" onClick={salvar} disabled={pendente}>
            {pendente ? "Salvando…" : editando ? "Salvar" : "Criar negócio"}
          </Button>
        </footer>
      </div>
    </div>
  );
}

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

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

/** Busca com atraso: só vai ao servidor quando a digitação para. */
function useBusca<T>(buscar: (termo: string) => Promise<T[]>) {
  const [termo, setTermo] = useState("");
  const [achados, setAchados] = useState<T[]>([]);
  const [buscando, setBuscando] = useState(false);
  const ultimo = useRef(0);

  // Com menos de duas letras não vale ir ao servidor. O que já foi achado
  // fica guardado, mas some da tela: derivar evita limpar o estado dentro do
  // efeito, que dispara renderização em cascata.
  const curto = termo.trim().length < 2;

  useEffect(() => {
    if (curto) return;
    const meu = ++ultimo.current;
    const relogio = setTimeout(async () => {
      setBuscando(true);
      const resultado = await buscar(termo);
      // Resposta velha não sobrescreve a nova.
      if (meu === ultimo.current) {
        setAchados(resultado);
        setBuscando(false);
      }
    }, 250);
    return () => clearTimeout(relogio);
  }, [termo, curto, buscar]);

  return {
    termo,
    setTermo,
    achados: curto ? [] : achados,
    buscando: !curto && buscando,
    limpar: () => setAchados([]),
  };
}

function BuscaEmpresa({
  escolhida,
  aoEscolher,
}: {
  escolhida: { id: string; nome: string } | null;
  aoEscolher: (valor: { id: string; nome: string } | null) => void;
}) {
  const { termo, setTermo, achados, buscando, limpar } =
    useBusca<AchadoEmpresa>(buscarEmpresas);
  const [cadastrando, setCadastrando] = useState(false);

  if (escolhida) {
    return (
      <Escolhido
        rotulo="Empresa"
        nome={escolhida.nome}
        aoTirar={() => aoEscolher(null)}
      />
    );
  }

  return (
    <Campo rotulo="Empresa">
      <input
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        placeholder="Buscar empresa pelo nome"
        className={ENTRADA}
      />
      <Achados
        vazio={termo.trim().length >= 2 && !buscando && achados.length === 0}
        itens={achados.map((a) => ({
          id: a.id,
          titulo: a.nome,
          detalhe: [a.cidade, a.uf].filter(Boolean).join(", "),
        }))}
        aoEscolher={(id) => {
          const achado = achados.find((a) => a.id === id);
          if (achado) aoEscolher({ id: achado.id, nome: achado.nome });
          setTermo("");
          limpar();
        }}
      />

      {/* Fecha o beco sem saída de buscar e não achar (ADM-31). */}
      <Button
        variante="fantasma"
        className="self-start"
        onClick={() => setCadastrando(true)}
      >
        Não achou? Cadastrar empresa
      </Button>

      {cadastrando ? (
        <FormularioEmpresa
          semBotao
          iniciais={{ nome: termo.trim() }}
          aoFechar={() => setCadastrando(false)}
          aoSalvar={(nova) => {
            aoEscolher(nova);
            setTermo("");
            limpar();
          }}
        />
      ) : null}
    </Campo>
  );
}

function BuscaContato({
  escolhido,
  aoEscolher,
}: {
  escolhido: { id: string; nome: string } | null;
  aoEscolher: (valor: AchadoContato | null) => void;
}) {
  const { termo, setTermo, achados, buscando, limpar } =
    useBusca<AchadoContato>(buscarContatos);
  const [cadastrando, setCadastrando] = useState(false);

  if (escolhido) {
    return (
      <Escolhido
        rotulo="Contato"
        nome={escolhido.nome}
        aoTirar={() => aoEscolher(null)}
      />
    );
  }

  return (
    <Campo rotulo="Contato">
      <input
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        placeholder="Buscar contato pelo nome ou e-mail"
        className={ENTRADA}
      />
      <Achados
        vazio={termo.trim().length >= 2 && !buscando && achados.length === 0}
        itens={achados.map((a) => ({
          id: a.id,
          titulo: a.nome,
          detalhe: a.empresaNome ?? a.email ?? "Sem empresa",
        }))}
        aoEscolher={(id) => {
          const achado = achados.find((a) => a.id === id);
          if (achado) aoEscolher(achado);
          setTermo("");
          limpar();
        }}
      />

      {/* Fecha o beco sem saída de buscar e não achar (ADM-31). */}
      <Button
        variante="fantasma"
        className="self-start"
        onClick={() => setCadastrando(true)}
      >
        Não achou? Cadastrar contato
      </Button>

      {cadastrando ? (
        <FormularioContato
          semBotao
          iniciais={{ nome: termo.trim() }}
          aoFechar={() => setCadastrando(false)}
          aoSalvar={(novo) => {
            // Volta com o contato já escolhido, e a empresa dele junto.
            aoEscolher({
              id: novo.id,
              nome: novo.nome,
              email: null,
              empresaId: novo.empresaId,
              empresaNome: novo.empresaNome,
            });
            setTermo("");
            limpar();
          }}
        />
      ) : null}
    </Campo>
  );
}

function Escolhido({
  rotulo,
  nome,
  aoTirar,
}: {
  rotulo: string;
  nome: string;
  aoTirar: () => void;
}) {
  return (
    <div className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
      {rotulo}
      <div className="flex items-center justify-between gap-2 rounded-controle border border-linha bg-fundo px-3 py-2">
        <span className="truncate text-sm text-texto">{nome}</span>
        <button
          type="button"
          onClick={aoTirar}
          aria-label={`Tirar ${rotulo.toLowerCase()}`}
          className="inline-flex size-6 flex-none cursor-pointer items-center justify-center rounded-sm text-texto-suave hover:bg-superficie-2"
        >
          <Icone nome="fechar" tamanho={13} />
        </button>
      </div>
    </div>
  );
}

function Achados({
  itens,
  vazio,
  aoEscolher,
}: {
  itens: { id: string; titulo: string; detalhe: string }[];
  vazio: boolean;
  aoEscolher: (id: string) => void;
}) {
  if (vazio) {
    return (
      <span className="text-xs text-texto-suave">Nada encontrado com esse termo.</span>
    );
  }
  if (!itens.length) return null;

  return (
    <ul className="flex max-h-[180px] flex-col gap-0.5 overflow-y-auto rounded-card border border-linha bg-superficie p-1">
      {itens.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => aoEscolher(item.id)}
            className={cn(
              "flex w-full cursor-pointer flex-col items-start gap-0.5 rounded-sm px-3 py-2 text-left hover:bg-superficie-2",
            )}
          >
            <span className="text-[13px] text-texto">{item.titulo}</span>
            {item.detalhe ? (
              <span className="text-[11.5px] text-texto-suave">{item.detalhe}</span>
            ) : null}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Selo da etapa, reaproveitado pelo detalhe. */
export function SeloEtapa({
  nome,
  natureza,
}: {
  nome: string;
  natureza: string | null;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center gap-1.5 rounded-full px-[9px] text-xs font-semibold",
        tomDaNatureza(natureza) === "sucesso" && "bg-sucesso-fundo text-sucesso",
        tomDaNatureza(natureza) === "erro" && "bg-erro-fundo text-erro",
        tomDaNatureza(natureza) === "atencao" && "bg-atencao-fundo text-atencao",
        tomDaNatureza(natureza) === "acento" && "bg-acento-fundo text-acento",
        tomDaNatureza(natureza) === "neutro" && "bg-linha text-texto-2",
      )}
    >
      {nome}
    </span>
  );
}
