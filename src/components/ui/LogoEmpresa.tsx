"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { SUPABASE_URL } from "@/lib/supabase/config";
import { iniciaisDaEmpresa, urlDoLogo } from "@/lib/empresaLogo";

export interface LogoEmpresaProps {
  empresa: { nome?: string | null; logo_path?: string | null };
  /** Lado do quadrado em pixels. 32 na lista, 48 no cartão, 72 no cabeçalho. */
  tamanho?: number;
  /** Fora da primeira dobra, como a lista, a imagem carrega sob demanda. */
  carregamento?: "lazy" | "eager";
  className?: string;
}

/**
 * O logo da empresa, com as iniciais no lugar quando não há logo.
 *
 * É cliente porque precisa do `onError`: logo apagado do bucket por fora, ou
 * caminho que não existe mais, deixaria um quadrado quebrado na tela. Com o
 * erro tratado, a empresa volta a aparecer pelas iniciais, como se nunca
 * tivesse tido logo.
 *
 * Usa `<img>`, e não o `next/image`: o endereço é público e externo, e
 * configurar remotePatterns para um bucket que muda de projeto entre HML e
 * PROD custaria mais do que ganha num quadrado de 32 pixels.
 */
export function LogoEmpresa({
  empresa,
  tamanho = 32,
  carregamento = "lazy",
  className,
}: LogoEmpresaProps) {
  const [falhou, setFalhou] = useState(false);

  const nome = empresa.nome ?? "";
  const url = urlDoLogo(empresa.logo_path, SUPABASE_URL);

  const base = cn(
    "inline-flex flex-none items-center justify-center overflow-hidden rounded-md border border-linha bg-superficie-2",
    className,
  );
  const lado = { width: tamanho, height: tamanho };

  if (!url || falhou) {
    return (
      <span
        title={nome || undefined}
        aria-hidden="true"
        className={cn(base, "font-semibold text-texto-suave")}
        style={{ ...lado, fontSize: Math.max(10, Math.round(tamanho * 0.36)) }}
      >
        {iniciaisDaEmpresa(nome)}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      loading={carregamento}
      decoding="async"
      width={tamanho}
      height={tamanho}
      onError={() => setFalhou(true)}
      className={cn(base, "object-contain")}
      style={lado}
    />
  );
}
