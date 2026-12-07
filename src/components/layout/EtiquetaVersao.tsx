import { cn } from "@/lib/cn";
import {
  detalheDaVersao,
  urlDoCommit,
  versaoAtual,
  type Ambiente,
} from "@/lib/versao";

/**
 * O selo do ambiente. HML em âmbar porque é o único que precisa saltar:
 * confundir homologação com produção é o erro que custa caro, e o contrário
 * não custa nada. PROD fica neutro, DEV também.
 */
const SELO: Record<Ambiente, string> = {
  PROD: "border-linha bg-superficie-2 text-texto-2",
  HML: "border-atencao bg-atencao-fundo text-atencao",
  DEV: "border-linha bg-superficie-2 text-texto-suave",
};

export interface EtiquetaVersaoProps {
  className?: string;
}

/**
 * Qual versão está no ar e em qual ambiente, para se saber de relance.
 *
 * Fica logo abaixo do logo, acima da busca, só com o menu aberto: recolhido
 * ela não aparece (ADM-56, regra em `src/lib/menuRecolhido.ts`). No celular,
 * fecha o menu Mais. Os dados vêm do build, pelo `env` do next.config; ver
 * `src/lib/versao.ts`.
 */
export function EtiquetaVersao({ className }: EtiquetaVersaoProps) {
  const info = versaoAtual();
  const detalhe = detalheDaVersao(info);
  const link = urlDoCommit(info.commit);

  const selo = (
    <span
      className={cn(
        "inline-flex h-[18px] flex-none items-center rounded-sm border px-1.5 text-[10px] font-semibold uppercase tracking-[0.06em]",
        SELO[info.ambiente],
      )}
    >
      {info.ambiente}
    </span>
  );

  return (
    <div
      title={detalhe}
      className={cn(
        "flex items-center gap-1.5 text-[11px] text-texto-suave",
        className,
      )}
    >
      {selo}
      <span className="tabular-nums">v{info.versao}</span>
      {info.commitCurto ? (
        <>
          <span aria-hidden="true">·</span>
          {link ? (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="tabular-nums text-texto-suave underline-offset-2 hover:text-texto hover:underline focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
            >
              {info.commitCurto}
            </a>
          ) : (
            <span className="tabular-nums">{info.commitCurto}</span>
          )}
        </>
      ) : null}
    </div>
  );
}
