"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Icone } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  ACCEPT_LOGO,
  iniciaisDaEmpresa,
  problemaDoLogo,
  problemaNaEstrutura,
  tipoPelosBytes,
  urlDoLogo,
} from "@/lib/empresaLogo";
import { SUPABASE_URL } from "@/lib/supabase/config";

const LADO = 72;

export interface LogoEscolhido {
  arquivo: File;
  previa: string;
}

export interface CampoLogoProps {
  nome: string;
  /** Caminho já gravado, quando a empresa existe e tem logo. */
  logoPath?: string | null;
  /** O que a pessoa escolheu e ainda não foi enviado. */
  escolhido: LogoEscolhido | null;
  aoEscolher: (escolhido: LogoEscolhido | null) => void;
  /** Marcado para sair ao salvar, numa empresa que já tinha logo. */
  removido: boolean;
  aoRemover: (removido: boolean) => void;
  desabilitado?: boolean;
  /** "Enviando o logo…" enquanto o arquivo sobe. */
  enviando?: boolean;
}

/**
 * O campo de logo do formulário de empresa.
 *
 * Quadrado clicável que também aceita arrastar e soltar, com as iniciais no
 * lugar enquanto não há imagem. A validação acontece aqui, na hora da
 * escolha, para a pessoa saber antes de salvar; a mesma regra roda de novo no
 * servidor, e a trava final é do bucket.
 *
 * A prévia é um object URL, que precisa ser devolvido ao navegador: sem o
 * revoke, trocar de imagem várias vezes vaza memória na aba.
 */
export function CampoLogo({
  nome,
  logoPath,
  escolhido,
  aoEscolher,
  removido,
  aoRemover,
  desabilitado,
  enviando,
}: CampoLogoProps) {
  const entrada = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState(false);

  useEffect(() => {
    const previa = escolhido?.previa;
    return () => {
      if (previa) URL.revokeObjectURL(previa);
    };
  }, [escolhido?.previa]);

  const gravado = removido ? null : urlDoLogo(logoPath, SUPABASE_URL);
  const mostrando = escolhido?.previa ?? gravado;
  const temAlgo = !!mostrando;

  async function receber(arquivo: File | undefined) {
    if (!arquivo) return;

    const problema = problemaDoLogo(arquivo.type, arquivo.size);
    if (problema) {
      setErro(problema);
      return;
    }

    // A mesma conferência que o servidor faz, aqui só para a pessoa saber na
    // hora de escolher, e não depois de salvar. Quem decide continua sendo o
    // servidor: isto é aviso, não trava.
    const bytes = new Uint8Array(await arquivo.arrayBuffer());
    const tipo = tipoPelosBytes(bytes);
    const quebrada = tipo
      ? problemaNaEstrutura(bytes, tipo)
      : "O logo precisa ser PNG, JPG ou WEBP.";
    if (quebrada) {
      setErro(quebrada);
      return;
    }

    setErro(null);
    aoRemover(false);
    aoEscolher({ arquivo, previa: URL.createObjectURL(arquivo) });
  }

  function limpar() {
    setErro(null);
    aoEscolher(null);
    // Empresa que já tinha logo precisa marcar a remoção; a que não tinha só
    // volta ao estado de antes.
    aoRemover(!!logoPath);
    if (entrada.current) entrada.current.value = "";
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12.5px] text-texto-suave">Logo</span>

      <div className="flex items-start gap-3">
        <button
          type="button"
          disabled={desabilitado || enviando}
          onClick={() => entrada.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastando(false);
            receber(e.dataTransfer.files?.[0]);
          }}
          aria-label={temAlgo ? "Trocar o logo" : "Escolher o logo"}
          className={cn(
            "inline-flex flex-none cursor-pointer items-center justify-center overflow-hidden rounded-card border bg-superficie-2 p-0 text-[20px] font-semibold text-texto-suave transition-colors focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 disabled:cursor-not-allowed",
            arrastando ? "border-acento bg-acento-fundo" : "border-dashed border-linha",
          )}
          style={{ width: LADO, height: LADO }}
        >
          {mostrando ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={mostrando}
              alt=""
              width={LADO}
              height={LADO}
              className="size-full object-contain"
            />
          ) : (
            iniciaisDaEmpresa(nome)
          )}
        </button>

        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap gap-2">
            <Button
              variante="secundario"
              disabled={desabilitado || enviando}
              onClick={() => entrada.current?.click()}
            >
              {temAlgo ? "Trocar" : "Escolher"}
            </Button>
            {temAlgo ? (
              <Button
                variante="fantasma"
                disabled={desabilitado || enviando}
                onClick={limpar}
              >
                Remover
              </Button>
            ) : null}
          </div>

          <span className="text-[11.5px] text-texto-suave">
            {enviando ? (
              <span className="inline-flex items-center gap-1.5 text-acento">
                <Icone nome="relogio" tamanho={12} />
                Enviando o logo…
              </span>
            ) : (
              "PNG, JPG ou WEBP, até 2 MB. Dá para arrastar a imagem aqui."
            )}
          </span>
        </div>
      </div>

      <input
        ref={entrada}
        type="file"
        accept={ACCEPT_LOGO}
        className="hidden"
        onChange={(e) => receber(e.target.files?.[0])}
      />

      {erro ? (
        <p role="alert" className="m-0 text-[12.5px] text-erro">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
