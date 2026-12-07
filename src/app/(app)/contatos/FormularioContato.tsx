"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button, Icone, TextField } from "@/components/ui";
import { cn } from "@/lib/cn";
import { normalizarEmail, type ContatoDigitado } from "@/lib/cadastros";
import { emailValido, telefoneValido } from "@/lib/validadores";
import {
  ORIGEM_CONSENTIMENTO,
  PAPEL_CONTATO,
  QUALIDADE_EMAIL,
  rotuloDe,
  type OrigemConsentimento,
  type PapelContato,
  type QualidadeEmail,
} from "@/lib/rotulos";
import { buscarEmpresas, type AchadoEmpresa } from "../negocios/acoes";
import { criarContato, procurarContatoRepetido, salvarContato } from "./acoes";
import { FormularioEmpresa } from "./FormularioEmpresa";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

const PAPEIS = Object.keys(PAPEL_CONTATO) as PapelContato[];
const ORIGENS = Object.keys(ORIGEM_CONSENTIMENTO) as OrigemConsentimento[];
const QUALIDADES = Object.keys(QUALIDADE_EMAIL) as QualidadeEmail[];

export interface ContatoSalvo {
  id: string;
  nome: string;
  empresaId: string | null;
  empresaNome: string | null;
}

export interface FormularioContatoProps {
  iniciais?: Partial<ContatoDigitado> & {
    id?: string;
    empresaNome?: string | null;
  };
  lotes?: string[];
  faixas?: string[];
  rotuloBotao?: string;
  varianteBotao?: "primario" | "secundario" | "fantasma";
  /** Quem chamou recebe o contato gravado, para já usá-lo no formulário. */
  aoSalvar?: (contato: ContatoSalvo) => void;
  /** Sem botão: o diálogo já abre. Quem fecha é quem chamou. */
  semBotao?: boolean;
  aoFechar?: () => void;
  className?: string;
}

/**
 * Cadastro de contato (ADM-31). O mesmo formulário serve ao "+ Contato" de
 * /contatos, ao bloco de contatos da empresa, ao atalho da busca do
 * formulário de negócio e à edição no detalhe do contato.
 */
export function FormularioContato({
  iniciais,
  lotes = [],
  faixas = [],
  rotuloBotao = "+ Contato",
  varianteBotao = "primario",
  aoSalvar,
  semBotao,
  aoFechar,
  className,
}: FormularioContatoProps) {
  const [aberto, setAberto] = useState(!!semBotao);

  function fechar() {
    setAberto(false);
    aoFechar?.();
  }

  return (
    <>
      {semBotao ? null : (
        <Button
          variante={varianteBotao}
          className={className}
          onClick={() => setAberto(true)}
        >
          {rotuloBotao}
        </Button>
      )}

      {aberto ? (
        <Dialogo
          iniciais={iniciais}
          lotes={lotes}
          faixas={faixas}
          aoSalvar={aoSalvar}
          aoFechar={fechar}
        />
      ) : null}
    </>
  );
}

function Dialogo({
  iniciais,
  lotes,
  faixas,
  aoSalvar,
  aoFechar,
}: {
  iniciais?: Partial<ContatoDigitado> & { id?: string; empresaNome?: string | null };
  lotes: string[];
  faixas: string[];
  aoSalvar?: (contato: ContatoSalvo) => void;
  aoFechar: () => void;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [repetido, setRepetido] = useState<{ id: string; nome: string } | null>(null);

  const editando = !!iniciais?.id;

  const [nome, setNome] = useState(iniciais?.nome ?? "");
  const [sobrenome, setSobrenome] = useState(iniciais?.sobrenome ?? "");
  const [email, setEmail] = useState(iniciais?.email ?? "");
  const [cargo, setCargo] = useState(iniciais?.cargo ?? "");
  const [telefone, setTelefone] = useState(iniciais?.telefone ?? "");
  const [papel, setPapel] = useState(iniciais?.papel ?? "fornecedor");
  const [origem, setOrigem] = useState(iniciais?.origem ?? "");
  const [qualidade, setQualidade] = useState(iniciais?.qualidade ?? "nao_avaliado");
  const [empresa, setEmpresa] = useState<{ id: string; nome: string } | null>(
    iniciais?.empresaId && iniciais.empresaNome
      ? { id: iniciais.empresaId, nome: iniciais.empresaNome }
      : null,
  );

  const ultimaBusca = useRef(0);

  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape" && !pendente) aoFechar();
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aoFechar, pendente]);

  // Aviso de repetido enquanto digita, com atraso. Nunca trava: contato
  // repetido acontece, e quem decide é quem está cadastrando.
  useEffect(() => {
    const limpo = normalizarEmail(email);
    if (!emailValido(limpo)) {
      ultimaBusca.current += 1;
      return;
    }
    const meu = ++ultimaBusca.current;
    const relogio = setTimeout(async () => {
      const achado = await procurarContatoRepetido(limpo, iniciais?.id);
      if (meu === ultimaBusca.current) setRepetido(achado);
    }, 400);
    return () => clearTimeout(relogio);
  }, [email, iniciais?.id]);

  const emailLimpo = normalizarEmail(email);
  const emailRuim = emailLimpo.length > 0 && !emailValido(emailLimpo);
  const telefoneRuim = telefone.trim().length > 0 && !telefoneValido(telefone);
  const repetidoAtual = emailValido(emailLimpo) ? repetido : null;

  function salvar() {
    setErro(null);
    const dados: ContatoDigitado = {
      nome,
      sobrenome,
      email,
      cargo,
      telefone,
      empresaId: empresa?.id ?? null,
      papel,
      origem,
      qualidade,
    };

    iniciar(async () => {
      const estado = iniciais?.id
        ? await salvarContato(iniciais.id, dados)
        : await criarContato(dados);

      if (estado.erro) {
        setErro(estado.erro);
        return;
      }

      if (estado.id) {
        aoSalvar?.({
          id: estado.id,
          nome:
            estado.nome ||
            [nome, sobrenome].filter(Boolean).join(" ").trim() ||
            emailLimpo ||
            "Sem nome",
          empresaId: empresa?.id ?? null,
          empresaNome: empresa?.nome ?? null,
        });
      }
      aoFechar();
      router.refresh();
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editando ? "Editar contato" : "Novo contato"}
      className="fixed inset-0 z-modal flex items-end justify-center overflow-y-auto bg-espaco-profundo/70 p-0 md:items-start md:p-6"
    >
      <div className="flex max-h-full w-full max-w-[560px] flex-col overflow-y-auto rounded-t-painel border border-linha bg-superficie md:rounded-painel">
        <header className="flex items-center justify-between gap-3 border-b border-linha px-5 py-4">
          <h2 className="m-0 text-[17px] font-semibold">
            {editando ? "Editar contato" : "Novo contato"}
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
          <div className="grid gap-3 md:grid-cols-2">
            <TextField
              rotulo="Nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              maxLength={80}
              autoFocus
            />
            <TextField
              rotulo="Sobrenome"
              value={sobrenome}
              onChange={(e) => setSobrenome(e.target.value)}
              maxLength={80}
            />
          </div>

          <TextField
            rotulo="E-mail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@empresa.com.br"
            maxLength={160}
            erro={emailRuim ? "E-mail inválido. Confira se falta o domínio." : undefined}
            ajuda={
              emailRuim
                ? undefined
                : "Sem e-mail, o contato nasce como Sem e-mail e não entra em sequência."
            }
          />

          {repetidoAtual ? (
            <p className="m-0 rounded-card border border-atencao bg-atencao-fundo px-3.5 py-2.5 text-[12.5px] text-atencao">
              Já existe um contato com esse e-mail:{" "}
              <Link
                href={`/contatos/${repetidoAtual.id}`}
                className="font-semibold underline underline-offset-4"
              >
                {repetidoAtual.nome}
              </Link>
              . Dá para salvar assim mesmo.
            </p>
          ) : null}

          <div className="grid gap-3 md:grid-cols-2">
            <TextField
              rotulo="Cargo"
              value={cargo}
              onChange={(e) => setCargo(e.target.value)}
              maxLength={80}
            />
            <TextField
              rotulo="Telefone"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              placeholder="(16) 99123-4567"
              inputMode="tel"
              maxLength={40}
              erro={
                telefoneRuim ? "Telefone inválido. Use DDD mais o número." : undefined
              }
            />
          </div>

          <BuscaEmpresa
            escolhida={empresa}
            aoEscolher={setEmpresa}
            lotes={lotes}
            faixas={faixas}
          />

          <div className="grid gap-3 md:grid-cols-2">
            <Campo rotulo="Papel">
              <select
                value={papel}
                onChange={(e) => setPapel(e.target.value)}
                className={ENTRADA}
              >
                {PAPEIS.map((p) => (
                  <option key={p} value={p}>
                    {rotuloDe(PAPEL_CONTATO, p)}
                  </option>
                ))}
              </select>
            </Campo>

            <Campo rotulo="Origem do consentimento">
              <select
                value={origem}
                onChange={(e) => setOrigem(e.target.value)}
                className={ENTRADA}
              >
                <option value="" disabled>
                  Escolha de onde veio o aceite
                </option>
                {ORIGENS.map((o) => (
                  <option key={o} value={o}>
                    {rotuloDe(ORIGEM_CONSENTIMENTO, o)}
                  </option>
                ))}
              </select>
            </Campo>
          </div>

          <Campo rotulo="Qualidade do e-mail">
            <select
              value={qualidade}
              onChange={(e) => setQualidade(e.target.value)}
              disabled={!emailLimpo}
              className={ENTRADA}
            >
              {QUALIDADES.map((q) => (
                <option key={q} value={q}>
                  {QUALIDADE_EMAIL[q].rotulo}
                </option>
              ))}
            </select>
            {!emailLimpo ? (
              <span className="text-xs text-texto-suave">
                Sem e-mail, o contato fica como Sem e-mail.
              </span>
            ) : null}
          </Campo>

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
          <Button variante="primario" onClick={salvar} disabled={pendente}>
            {pendente ? "Salvando…" : editando ? "Salvar" : "Criar contato"}
          </Button>
        </footer>
      </div>
    </div>
  );
}

/** Busca de empresa com o atalho de cadastrar, para não travar o fluxo. */
function BuscaEmpresa({
  escolhida,
  aoEscolher,
  lotes,
  faixas,
}: {
  escolhida: { id: string; nome: string } | null;
  aoEscolher: (valor: { id: string; nome: string } | null) => void;
  lotes: string[];
  faixas: string[];
}) {
  const [termo, setTermo] = useState("");
  const [achados, setAchados] = useState<AchadoEmpresa[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [cadastrando, setCadastrando] = useState(false);
  const ultimo = useRef(0);

  const curto = termo.trim().length < 2;

  useEffect(() => {
    if (curto) return;
    const meu = ++ultimo.current;
    const relogio = setTimeout(async () => {
      setBuscando(true);
      const resultado = await buscarEmpresas(termo);
      if (meu === ultimo.current) {
        setAchados(resultado);
        setBuscando(false);
      }
    }, 250);
    return () => clearTimeout(relogio);
  }, [termo, curto]);

  if (escolhida) {
    return (
      <div className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
        Empresa (opcional)
        <div className="flex items-center justify-between gap-2 rounded-controle border border-linha bg-fundo px-3 py-2">
          <span className="truncate text-sm text-texto">{escolhida.nome}</span>
          <button
            type="button"
            onClick={() => aoEscolher(null)}
            aria-label="Tirar empresa"
            className="inline-flex size-6 flex-none cursor-pointer items-center justify-center rounded-sm text-texto-suave hover:bg-superficie-2"
          >
            <Icone nome="fechar" tamanho={13} />
          </button>
        </div>
      </div>
    );
  }

  const visiveis = curto ? [] : achados;
  const semResultado = !curto && !buscando && visiveis.length === 0;

  return (
    <div className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
      Empresa (opcional)
      <input
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        placeholder="Buscar empresa pelo nome"
        className={ENTRADA}
      />

      {visiveis.length ? (
        <ul className="m-0 flex max-h-[180px] list-none flex-col gap-0.5 overflow-y-auto rounded-card border border-linha bg-superficie p-1">
          {visiveis.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => {
                  aoEscolher({ id: a.id, nome: a.nome });
                  setTermo("");
                  setAchados([]);
                }}
                className={cn(
                  "flex w-full cursor-pointer flex-col items-start gap-0.5 rounded-sm px-3 py-2 text-left hover:bg-superficie-2",
                )}
              >
                <span className="text-[13px] text-texto">{a.nome}</span>
                <span className="text-[11.5px] text-texto-suave">
                  {[a.cidade, a.uf].filter(Boolean).join(", ")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {/* O atalho fecha o beco sem saída de buscar e não achar. */}
      {semResultado ? (
        <span className="text-xs text-texto-suave">
          Nada encontrado com esse termo.
        </span>
      ) : null}

      <Button
        variante="fantasma"
        className="self-start"
        onClick={() => setCadastrando(true)}
      >
        Cadastrar empresa
      </Button>

      {cadastrando ? (
        <FormularioEmpresa
          semBotao
          lotes={lotes}
          faixas={faixas}
          iniciais={{ nome: termo.trim() }}
          aoFechar={() => setCadastrando(false)}
          aoSalvar={(nova) => {
            aoEscolher(nova);
            setTermo("");
            setAchados([]);
          }}
        />
      ) : null}
    </div>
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
