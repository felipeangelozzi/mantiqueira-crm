import Link from "next/link";
import { Banner, Card, EmptyState, StatusBadge } from "@/components/ui";
import { separarParados } from "@/lib/blocosHoje";
import { formatarData } from "@/lib/datas";
import { MOTIVO_ATENCAO } from "@/lib/rotulos";
import { negociosQuePedemAtencao } from "@/lib/consultas/painelHoje";
import type { NegocioEmAtencao } from "@/lib/consultas/painelHoje";
import { NegociosParados } from "./NegociosParados";

export interface NegociosEmAtencaoProps {
  /** De quem são os negócios. null traz todos os que a pessoa alcança. */
  responsavel: string | null;
  /** Em "Time" ou numa pessoa, cada linha diz de quem é. */
  mostraDeQuem: boolean;
  /** Para a preferência do bloco recolhido ser de cada pessoa. */
  usuarioId: string | null;
}

/**
 * "Negócios que pedem atenção" (ADM-66), e o bloco "Negócios parados"
 * logo abaixo dele (ADM-72).
 *
 * Quem decide quais negócios entram é a `vw_negocios_atencao`, no banco, e
 * quais a pessoa enxerga é a regra de linha da ADM-64 e da ADM-65 — este
 * arquivo não filtra nada.
 *
 * SÃO DOIS BLOCOS COM UMA CONSULTA SÓ. Até a ADM-72 os três motivos eram
 * três cartões iguais, e "Parados na etapa" — o grupo mais numeroso, com
 * selo vermelho — ficava entre "Sem próximo passo" e "Fecham esta semana",
 * empurrando para baixo justamente o que a tela existe para priorizar. Os
 * parados saíram para um bloco recolhido, abaixo de tudo o que pede decisão
 * hoje: a informação continua inteira, sem ocupar a frente da tela
 * (heurística 8 e lei de Miller). A consulta não se divide porque é a mesma
 * view e a mesma linha: dividir custaria uma segunda ida ao banco por visita.
 *
 * Um negócio pode aparecer em dois grupos. É de propósito: sem tarefa E
 * parado há três semanas são dois problemas, e juntá-los num só esconderia
 * metade do trabalho.
 */
export async function NegociosEmAtencao({
  responsavel,
  mostraDeQuem,
  usuarioId,
}: NegociosEmAtencaoProps) {
  const resultado = await negociosQuePedemAtencao(responsavel);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar os negócios."
        texto="Tente de novo em instantes. Nada do que está no funil se perde."
      />
    );
  }

  const { atencao, parados } = separarParados(resultado.grupos);
  const negociosParados = parados.flatMap((g) => g.negocios);

  return (
    <div className="flex flex-col gap-3">
      {atencao.length === 0 ? (
        <Card titulo="Negócios que pedem atenção">
          {/*
            O texto não pode mais prometer "dentro do prazo da etapa": esse
            grupo mudou de bloco. Com parados logo abaixo, dizer "nenhum
            negócio pedindo atenção" acima de um contador em 4 seria a tela
            se contradizendo (heurísticas 1 e 2).
          */}
          <EmptyState
            icone="check"
            titulo={
              negociosParados.length > 0
                ? "Nada sem próximo passo nem fechando esta semana."
                : "Nenhum negócio pedindo atenção."
            }
            texto={
              negociosParados.length > 0
                ? "Os negócios parados além do prazo da etapa ficam no bloco abaixo."
                : "Todos com próximo passo marcado e sem fechamento esta semana."
            }
          />
        </Card>
      ) : (
        atencao.map((grupo) => {
          const { rotulo, explica, tom } = MOTIVO_ATENCAO[grupo.motivo];
          return (
            <Card
              key={grupo.motivo}
              titulo={
                <span className="flex flex-wrap items-center gap-2">
                  {rotulo}
                  <StatusBadge tom={tom}>{grupo.negocios.length}</StatusBadge>
                </span>
              }
              subtitulo={explica}
              semPadding
            >
              <ul className="m-0 flex list-none flex-col divide-y divide-linha border-t border-linha p-0">
                {grupo.negocios.map((negocio) => (
                  <Linha
                    key={`${grupo.motivo}-${negocio.negocioId}`}
                    negocio={negocio}
                    mostraDeQuem={mostraDeQuem}
                  />
                ))}
              </ul>
            </Card>
          );
        })
      )}

      <NegociosParados
        negocios={negociosParados}
        mostraDeQuem={mostraDeQuem}
        usuarioId={usuarioId}
      />
    </div>
  );
}

function Linha({
  negocio,
  mostraDeQuem,
}: {
  negocio: NegocioEmAtencao;
  mostraDeQuem: boolean;
}) {
  /*
    Cada motivo tem um dado que explica por que o negócio está ali. Mostrar o
    mesmo texto nos dois grupos obrigaria a pessoa a lembrar qual era o
    motivo (heurística 6, reconhecimento em vez de recordação).
  */
  const detalhe =
    negocio.motivo === "fecha_semana"
      ? negocio.previsaoFechamento
        ? `Previsão: ${formatarData(negocio.previsaoFechamento)}` +
          (atrasado(negocio.previsaoFechamento) ? " · atrasada" : "")
        : "Sem previsão"
      : `${negocio.diasNaEtapa ?? 0} dias em ${negocio.etapaNome ?? "etapa"}`;

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
      <div className="flex min-w-0 flex-col">
        <Link
          href={`/negocios/${negocio.negocioId}`}
          className="truncate text-[13.5px] font-semibold text-texto no-underline hover:text-acento"
        >
          {negocio.titulo}
        </Link>
        <span className="truncate text-[12px] text-texto-suave">
          {[negocio.empresaNome, negocio.funilNome].filter(Boolean).join(" · ")}
          {mostraDeQuem && negocio.responsavelNome
            ? ` · ${negocio.responsavelNome}`
            : ""}
        </span>
      </div>
      <span className="flex-none text-[12px] text-texto-2 tabular-nums">{detalhe}</span>
    </li>
  );
}

/** Previsão que já passou. A coluna `date` nunca vira `new Date()` direto. */
function atrasado(previsao: string): boolean {
  const hoje = new Date();
  const dia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
  return previsao < dia;
}
