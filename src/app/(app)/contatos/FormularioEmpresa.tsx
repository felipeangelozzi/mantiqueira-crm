"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button, Icone, TextField } from "@/components/ui";
import {
  instagramValido,
  whatsappValido,
  type Duplicado,
  type EmpresaDigitada,
} from "@/lib/cadastros";
import { cnpjValido } from "@/lib/validadores";
import {
  ESTAGIO_EMPRESA,
  SEGMENTO_EMPRESA,
  rotuloDe,
  type EstagioEmpresa,
  type SegmentoEmpresa,
} from "@/lib/rotulos";
import {
  criarEmpresa,
  enviarLogo,
  procurarEmpresaRepetida,
  removerLogo,
  salvarEmpresa,
} from "./acoes";
import { CampoLogo, type LogoEscolhido } from "./CampoLogo";
import { CampoCidade } from "./CampoCidade";

const ENTRADA =
  "h-[38px] w-full rounded-controle border border-linha bg-fundo px-3 text-sm text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2";

const SEGMENTOS = Object.keys(SEGMENTO_EMPRESA) as SegmentoEmpresa[];
const ESTAGIOS = Object.keys(ESTAGIO_EMPRESA) as EstagioEmpresa[];

export interface EmpresaSalva {
  id: string;
  nome: string;
}

export interface FormularioEmpresaProps {
  /** Lotes já usados, como sugestão. O campo continua texto livre. */
  lotes?: string[];
  faixas?: string[];
  iniciais?: Partial<EmpresaDigitada> & { id?: string; logoPath?: string | null };
  rotuloBotao?: string;
  varianteBotao?: "primario" | "secundario" | "fantasma";
  /** Quem chamou recebe a empresa gravada, para já usá-la no formulário. */
  aoSalvar?: (empresa: EmpresaSalva) => void;
  /** Sem botão: o diálogo já abre. Quem fecha é quem chamou. */
  semBotao?: boolean;
  aoFechar?: () => void;
  className?: string;
}

/**
 * Cadastro de empresa. Serve ao "+ Empresa" de /empresas, ao atalho da busca
 * de empresa dos outros formulários e à edição no detalhe.
 */
export function FormularioEmpresa({
  lotes = [],
  faixas = [],
  iniciais,
  rotuloBotao = "+ Empresa",
  varianteBotao = "primario",
  aoSalvar,
  semBotao,
  aoFechar,
  className,
}: FormularioEmpresaProps) {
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
          lotes={lotes}
          faixas={faixas}
          iniciais={iniciais}
          aoSalvar={aoSalvar}
          aoFechar={fechar}
        />
      ) : null}
    </>
  );
}

function Dialogo({
  lotes,
  faixas,
  iniciais,
  aoSalvar,
  aoFechar,
}: {
  lotes: string[];
  faixas: string[];
  iniciais?: Partial<EmpresaDigitada> & { id?: string; logoPath?: string | null };
  aoSalvar?: (empresa: EmpresaSalva) => void;
  aoFechar: () => void;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [repetida, setRepetida] = useState<Duplicado | null>(null);

  const editando = !!iniciais?.id;

  const [nome, setNome] = useState(iniciais?.nome ?? "");
  const [cnpj, setCnpj] = useState(iniciais?.cnpj ?? "");
  const [site, setSite] = useState(iniciais?.site ?? "");
  const [instagram, setInstagram] = useState(iniciais?.instagram ?? "");
  const [whatsapp, setWhatsapp] = useState(iniciais?.whatsapp ?? "");
  const [cidade, setCidade] = useState(iniciais?.cidade ?? "");
  const [uf, setUf] = useState(iniciais?.uf ?? "");
  const [segmentos, setSegmentos] = useState<string[]>(
    iniciais?.segmentos ?? (iniciais?.segmento ? [iniciais.segmento] : []),
  );
  const [lote, setLote] = useState(iniciais?.lote ?? "");
  const [faixa, setFaixa] = useState(iniciais?.faixaFaturamento ?? "");
  const [estagio, setEstagio] = useState(iniciais?.estagio ?? "lead");

  // O logo é gravado depois da empresa, porque o caminho no bucket leva o
  // id dela. `idSalvo` guarda quem já foi gravado: se o envio do logo
  // falhar, tentar de novo salva a mesma empresa em vez de criar outra.
  const [logo, setLogo] = useState<LogoEscolhido | null>(null);
  const [logoRemovido, setLogoRemovido] = useState(false);
  const [enviandoLogo, setEnviandoLogo] = useState(false);
  const [idSalvo, setIdSalvo] = useState<string | null>(iniciais?.id ?? null);

  const ultimaBusca = useRef(0);

  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape" && !pendente) aoFechar();
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aoFechar, pendente]);

  // Procura repetida enquanto a pessoa digita, com atraso: o aviso aparece
  // antes de salvar, e nunca trava (regra de cadastro, ADM-31).
  useEffect(() => {
    if (!cnpj.trim() && !site.trim()) {
      ultimaBusca.current += 1;
      return;
    }
    const meu = ++ultimaBusca.current;
    const relogio = setTimeout(async () => {
      const achada = await procurarEmpresaRepetida(cnpj, site, iniciais?.id);
      if (meu === ultimaBusca.current) setRepetida(achada);
    }, 400);
    return () => clearTimeout(relogio);
  }, [cnpj, site, iniciais?.id]);

  const repetidaAtual = cnpj.trim() || site.trim() ? repetida : null;
  const cnpjRuim = cnpj.trim().length > 0 && !cnpjValido(cnpj);
  const instagramRuim = !instagramValido(instagram);
  const whatsappRuim = !whatsappValido(whatsapp);

  function salvar() {
    setErro(null);
    const dados: EmpresaDigitada = {
      nome,
      cnpj,
      site,
      instagram,
      whatsapp,
      cidade,
      uf,
      segmento: segmentos[0] ?? "",
      segmentos,
      lote,
      faixaFaturamento: faixa,
      estagio,
    };

    iniciar(async () => {
      const estado = idSalvo
        ? await salvarEmpresa(idSalvo, dados)
        : await criarEmpresa(dados);

      if (estado.erro) {
        setErro(estado.erro);
        return;
      }

      const id = estado.id ?? idSalvo;
      if (id) setIdSalvo(id);

      // O logo vai depois, e só se houver o que fazer. Falhar aqui não desfaz
      // a empresa: o aviso diz o que aconteceu e o formulário continua aberto
      // para tentar de novo.
      if (id && (logo || logoRemovido)) {
        setEnviandoLogo(true);
        const doLogo = logo
          ? await enviarLogo(id, formDataComLogo(logo.arquivo))
          : await removerLogo(id);
        setEnviandoLogo(false);

        if (doLogo.erro) {
          setErro(`Empresa salva, mas o logo não entrou. ${doLogo.erro}`);
          return;
        }
        setLogo(null);
        setLogoRemovido(false);
      }

      if (id && estado.nome) aoSalvar?.({ id, nome: estado.nome });
      aoFechar();
      router.refresh();
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editando ? "Editar empresa" : "Nova empresa"}
      className="fixed inset-0 z-modal-acima flex items-end justify-center overflow-y-auto bg-espaco-profundo/70 p-0 md:items-start md:p-6"
    >
      <div className="flex max-h-full w-full max-w-[560px] flex-col overflow-y-auto rounded-t-painel border border-linha bg-superficie md:rounded-painel">
        <header className="flex items-center justify-between gap-3 border-b border-linha px-5 py-4">
          <h2 className="m-0 text-[17px] font-semibold">
            {editando ? "Editar empresa" : "Nova empresa"}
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
          {/* Nome sozinho na linha: ao lado do logo ele ficava espremido. */}
          <TextField
            rotulo="Nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Clínica Bella Estética"
            maxLength={160}
            autoFocus
          />

          <CampoLogo
            nome={nome}
            logoPath={iniciais?.logoPath}
            escolhido={logo}
            aoEscolher={setLogo}
            removido={logoRemovido}
            aoRemover={setLogoRemovido}
            desabilitado={pendente}
            enviando={enviandoLogo}
          />

          <div className="grid gap-3 md:grid-cols-2">
            <TextField
              rotulo="CNPJ"
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
              placeholder="12.345.678/0001-95"
              inputMode="numeric"
              erro={cnpjRuim ? "CNPJ inválido. Confira os números." : undefined}
            />
            <TextField
              rotulo="Site"
              value={site}
              onChange={(e) => setSite(e.target.value)}
              placeholder="clinicabella.com.br"
            />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <TextField
              rotulo="Instagram"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              placeholder="@clinicabella"
              autoCapitalize="none"
              autoCorrect="off"
              erro={instagramRuim ? "Use @perfil ou o link do perfil." : undefined}
            />
            <TextField
              rotulo="WhatsApp"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="(12) 99123-4567"
              inputMode="tel"
              erro={whatsappRuim ? "Use DDD e número." : undefined}
            />
          </div>

          {/* Aviso, nunca trava: empresa repetida acontece e quem decide é
              quem está cadastrando. */}
          {repetidaAtual ? (
            <p className="m-0 rounded-card border border-atencao bg-atencao-fundo px-3.5 py-2.5 text-[12.5px] text-atencao">
              Já existe uma empresa com {repetidaAtual.motivo}:{" "}
              <Link
                href={`/empresas/${repetidaAtual.id}`}
                className="font-semibold underline underline-offset-4"
              >
                {repetidaAtual.nome}
              </Link>
              . Dá para salvar assim mesmo.
            </p>
          ) : null}

          <CampoCidade
            cidade={cidade}
            uf={uf}
            classeEntrada={ENTRADA}
            aoMudar={(c, u) => {
              setCidade(c);
              setUf(u);
            }}
          />

          {/* Mais de um segmento: a clínica costuma fazer várias coisas. O
              primeiro marcado é o principal. */}
          <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
            <legend className="mb-1.5 text-[12.5px] text-texto-suave">
              Segmentos <span className="text-texto-suave">(pode marcar mais de um)</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {SEGMENTOS.map((s) => {
                const marcado = segmentos.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={marcado}
                    onClick={() =>
                      setSegmentos((atual) =>
                        atual.includes(s) ? atual.filter((x) => x !== s) : [...atual, s],
                      )
                    }
                    className={
                      "inline-flex h-[32px] cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 " +
                      (marcado
                        ? "border-acento bg-tag-fundo text-tag-texto"
                        : "border-linha bg-fundo text-texto-2")
                    }
                  >
                    {marcado ? <Icone nome="check" tamanho={12} /> : null}
                    {rotuloDe(SEGMENTO_EMPRESA, s)}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <Campo rotulo="Estágio">
            <select
              value={estagio}
              onChange={(e) => setEstagio(e.target.value)}
              className={ENTRADA}
            >
              {ESTAGIOS.map((e) => (
                <option key={e} value={e}>
                  {rotuloDe(ESTAGIO_EMPRESA, e)}
                </option>
              ))}
            </select>
          </Campo>

          <div className="grid gap-3 md:grid-cols-2">
            {/* Texto livre com sugestões: o lote do banco não é lista fixa. */}
            <Campo rotulo="Lote">
              <input
                list="lotes-existentes"
                value={lote}
                onChange={(e) => setLote(e.target.value)}
                placeholder="piloto-instagram-2026-12"
                className={ENTRADA}
              />
              <datalist id="lotes-existentes">
                {lotes.map((l) => (
                  <option key={l} value={l} />
                ))}
              </datalist>
            </Campo>

            <Campo rotulo="Faixa de faturamento">
              <input
                list="faixas-existentes"
                value={faixa}
                onChange={(e) => setFaixa(e.target.value)}
                placeholder="Até R$ 360 mil"
                className={ENTRADA}
              />
              <datalist id="faixas-existentes">
                {faixas.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
            </Campo>
          </div>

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
            {enviandoLogo
              ? "Enviando o logo…"
              : pendente
                ? "Salvando…"
                : editando
                  ? "Salvar"
                  : "Criar empresa"}
          </Button>
        </footer>
      </div>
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

/** O FormData que a ação de envio espera. */
function formDataComLogo(arquivo: File): FormData {
  const dados = new FormData();
  dados.set("logo", arquivo);
  return dados;
}
