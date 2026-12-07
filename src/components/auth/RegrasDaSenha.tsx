"use client";

import { Icone } from "@/components/ui";
import { cn } from "@/lib/cn";
import { AVISO_DE_VAZAMENTO, conferirRegras } from "@/lib/senha";

/**
 * As exigências de senha, marcadas enquanto a pessoa digita.
 *
 * A lista aparece INTEIRA desde antes do primeiro caractere, e cada item vai
 * sendo marcado. Mostrar o requisito só depois do erro é fazer a pessoa
 * adivinhar; marcá-lo ao vivo é a heurística 1 (visibilidade do estado) junto
 * com a 5 (prevenção de erros).
 *
 * Não é componente novo do Design System: é uma lista com o `Icone` e os
 * tokens de cor de sempre, usada pelas duas telas que pedem senha.
 *
 * A cor NÃO é o único sinal. O ícone muda junto (círculo vazio para o que
 * falta, check para o cumprido), e cada item diz em texto para leitor de tela
 * se está cumprido — quem não distingue verde de cinza continua sabendo.
 */
export function RegrasDaSenha({ senha }: { senha: string }) {
  const regras = conferirRegras(senha);

  return (
    <div className="flex flex-col gap-1.5">
      <ul aria-label="Requisitos da senha" className="m-0 flex list-none flex-col gap-1 p-0">
        {regras.map((regra) => (
          <li
            key={regra.chave}
            className={cn(
              "flex items-center gap-1.5 text-[12px]",
              regra.cumprida ? "text-sucesso" : "text-texto-suave",
            )}
          >
            {/* O catálogo de ícones não tem círculo vazio, e inventar um
                entraria no Design System pela porta dos fundos: o que falta
                vira um ponto vazado, feito com os tokens de borda. */}
            {regra.cumprida ? (
              <Icone nome="check" tamanho={13} className="flex-none" />
            ) : (
              <span
                aria-hidden="true"
                className="inline-flex size-[13px] flex-none items-center justify-center"
              >
                <span className="size-[7px] rounded-full border border-linha" />
              </span>
            )}
            <span>{regra.texto}</span>
            <span className="sr-only">
              {regra.cumprida ? " (cumprido)" : " (ainda falta)"}
            </span>
          </li>
        ))}
      </ul>

      {/* Fora da lista de propósito: é a única exigência que o navegador não
          consegue conferir, porque quem decide é o HaveIBeenPwned. */}
      <p className="m-0 text-[12px] text-texto-suave">{AVISO_DE_VAZAMENTO}</p>
    </div>
  );
}
