"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banner, Button } from "@/components/ui";
import {
  confirmarAutenticador,
  iniciarCadastroAutenticador,
  type ResultadoCadastro,
} from "./acoes";

type Aviso =
  | { tom: "erro" | "atencao"; texto: string }
  | null;

const QR_RENOVADO =
  "O código QR foi renovado. Apague a entrada anterior no app autenticador, escaneie de novo e digite o novo código.";
const CODIGO_ERRADO = "Código incorreto. Confira o app autenticador e tente de novo.";
const GENERICO = "Não foi possível confirmar agora. Tente de novo em instantes.";

function Esqueleto() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-linha bg-fundo p-4">
      <div className="size-[200px] animate-pulse rounded-sm bg-linha" />
      <div className="flex w-full flex-col gap-1">
        <span className="t-rotulo text-texto-suave">Ou digite esta chave</span>
        <div className="h-9 animate-pulse rounded-sm bg-linha" />
      </div>
    </div>
  );
}

export function CadastroAutenticador() {
  const router = useRouter();
  const [cadastro, setCadastro] = useState<ResultadoCadastro | null>(null);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [codigo, setCodigo] = useState("");
  const [enviando, iniciarEnvio] = useTransition();

  // O modo estrito do React monta duas vezes em desenvolvimento, e cada
  // chamada cria um fator novo e apaga o anterior. Uma vez só, sempre.
  const jaIniciou = useRef(false);

  async function iniciar(renovando = false) {
    const resultado = await iniciarCadastroAutenticador();

    if (resultado.tipo === "ir") {
      router.replace(resultado.para);
      return;
    }

    setCadastro(resultado);
    if (resultado.tipo === "erro") {
      setAviso({ tom: "erro", texto: resultado.mensagem });
      return;
    }
    setCodigo("");
    setAviso(renovando ? { tom: "atencao", texto: QR_RENOVADO } : null);
  }

  useEffect(() => {
    if (jaIniciou.current) return;
    jaIniciou.current = true;
    void iniciar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function confirmar(evento: React.FormEvent) {
    evento.preventDefault();
    if (cadastro?.tipo !== "pronto") return;

    const factorId = cadastro.factorId;
    iniciarEnvio(async () => {
      const resultado = await confirmarAutenticador(factorId, codigo);

      if (resultado.tipo === "ok") {
        router.replace(resultado.para);
        return;
      }
      if (resultado.tipo === "codigo_errado") {
        setAviso({ tom: "erro", texto: CODIGO_ERRADO });
        return;
      }
      if (resultado.tipo === "fator_sumiu") {
        await iniciar(true);
        return;
      }
      setAviso({ tom: "erro", texto: GENERICO });
    });
  }

  const pronto = cadastro?.tipo === "pronto" ? cadastro : null;

  return (
    <div className="flex flex-col gap-5">
      <p className="text-[13px] text-texto-2">
        Use o Google Authenticator, Microsoft Authenticator ou 1Password.
      </p>

      {aviso ? <Banner tom={aviso.tom} titulo={aviso.texto} /> : null}

      {pronto ? (
        <div className="flex flex-col items-center gap-3 rounded-card border border-linha bg-fundo p-4">
          {/* O Supabase devolve o QR como SVG em data URI: o next/image não
              serve aqui, e o arquivo não passa pela rede. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pronto.qrCode}
            alt="QR code para o app autenticador"
            width={200}
            height={200}
            className="size-[200px] rounded-sm bg-branco-estelar p-2"
          />
          <div className="flex w-full flex-col gap-1">
            <span className="t-rotulo text-texto-suave">Ou digite esta chave</span>
            <code className="block break-all rounded-sm border border-linha bg-superficie-2 px-3 py-2 text-[13px] tracking-wide text-texto-2">
              {pronto.secret}
            </code>
          </div>
        </div>
      ) : (
        <Esqueleto />
      )}

      <form onSubmit={confirmar} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
          Primeiro código do app
          <input
            name="codigo"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
            autoFocus
            disabled={!pronto || enviando}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            className="h-12 rounded-controle border border-linha bg-fundo px-3 text-center text-2xl font-semibold tabular-nums tracking-[0.4em] text-texto outline-none placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-texto-suave focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2 disabled:opacity-60"
          />
        </label>
        <Button
          type="submit"
          variante="primario"
          tamanho="toque"
          disabled={!pronto || enviando}
          className="w-full"
        >
          {enviando ? "Conferindo" : "Confirmar"}
        </Button>
      </form>
    </div>
  );
}
