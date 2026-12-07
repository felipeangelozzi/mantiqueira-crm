"use client";

import { useEffect, useState, useTransition } from "react";
import { clienteNavegador } from "@/lib/supabase/navegador";

type Situacao = "processando" | "confirmado" | "voltou" | "invalido" | "erro";

/**
 * O descadastro acontece aqui, no navegador, depois que a página carrega.
 *
 * De propósito: filtros de segurança de e-mail abrem os links das mensagens
 * sozinhos para checar se são seguros. Se o GET do servidor já descadastrasse,
 * essas visitas automáticas tirariam gente da lista sem ninguém ter clicado.
 */
export function Descadastro({ token }: { token: string }) {
  const [situacao, setSituacao] = useState<Situacao>("processando");
  const [pendente, iniciar] = useTransition();

  useEffect(() => {
    let vivo = true;

    async function descadastrar() {
      try {
        const supabase = clienteNavegador();
        const { data, error } = await supabase.rpc("descadastrar", {
          p_token: token,
        });

        if (!vivo) return;
        if (error) {
          setSituacao("erro");
          return;
        }
        setSituacao(data ? "confirmado" : "invalido");
      } catch {
        if (vivo) setSituacao("erro");
      }
    }

    descadastrar();
    return () => {
      vivo = false;
    };
  }, [token]);

  function voltarAReceber() {
    iniciar(async () => {
      try {
        const supabase = clienteNavegador();
        const { data, error } = await supabase.rpc("recadastrar", {
          p_token: token,
        });
        setSituacao(error ? "erro" : data ? "voltou" : "invalido");
      } catch {
        setSituacao("erro");
      }
    });
  }

  if (situacao === "processando") {
    return (
      <p aria-live="polite" className="text-[14px] text-texto-2">
        Um instante, estamos tirando você da lista…
      </p>
    );
  }

  if (situacao === "invalido") {
    return (
      <>
        <h1 className="text-[22px] font-semibold">Link inválido ou expirado.</h1>
        <p className="text-[14px] text-texto-2">
          Use o link do e-mail mais recente que você recebeu. Se preferir, responda
          qualquer e-mail nosso com “sair” que tiramos você da lista.
        </p>
      </>
    );
  }

  if (situacao === "erro") {
    return (
      <>
        <h1 className="text-[22px] font-semibold">
          Não conseguimos concluir agora.
        </h1>
        <p className="text-[14px] text-texto-2">
          Atualize a página em alguns instantes. Se continuar assim, responda
          qualquer e-mail nosso com “sair” que tiramos você da lista.
        </p>
      </>
    );
  }

  if (situacao === "voltou") {
    return (
      <>
        <h1 className="text-[22px] font-semibold">
          Combinado. Você voltou a receber.
        </h1>
        <p className="text-[14px] text-texto-2">
          Pode fechar esta página. Se mudar de ideia, é só usar o link de
          descadastro de qualquer e-mail nosso.
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="text-[22px] font-semibold">
        Pronto. Você não vai mais receber estes e-mails.
      </h1>
      <p className="text-[14px] text-texto-2">
        Tiramos o seu e-mail das nossas sequências. Não precisa fazer mais nada.
      </p>
      <button
        type="button"
        onClick={voltarAReceber}
        disabled={pendente}
        className="mt-1 self-start rounded-controle border border-linha bg-superficie px-3.5 py-2 text-[13px] font-semibold text-texto-2 hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
      >
        {pendente ? "Um instante…" : "Foi engano? Voltar a receber"}
      </button>
    </>
  );
}
