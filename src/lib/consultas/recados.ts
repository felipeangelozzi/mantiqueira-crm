import "server-only";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import { resolverCliente, type FonteDoCliente } from "@/lib/consultas/cliente";
import { ehTomRecado, type TomRecado } from "@/lib/rotulos";
import { POR_PAGINA, type FiltrosRecados, type OrdemRecados } from "@/lib/filtros";

/**
 * A lista de recados de Configurações > Recados (ADM-66).
 *
 * Só o Super Admin chega aqui, e isso é decidido no banco: a policy de
 * leitura de `recados` entrega tudo para ele e só os vigentes para os
 * outros. Quem abrir esta tela sem ser Super Admin vê a lista com os
 * vigentes e nenhum botão, que é inofensivo; a tela esconde a aba de
 * qualquer forma.
 *
 * O filtro, a ordem e a página são feitos aqui, em memória, pelo mesmo
 * motivo da aba Membros: são poucos recados, e paginar no banco uma lista
 * desse tamanho custaria mais código do que entrega.
 */

export interface RecadoDaLista {
  id: string;
  titulo: string;
  texto: string | null;
  link: string | null;
  tom: TomRecado;
  inicioEm: string;
  fimEm: string | null;
  fixado: boolean;
  ativo: boolean;
  /** Calculada aqui a partir das datas, para a tela e o Excel dizerem o mesmo. */
  situacao: "vigente" | "agendado" | "encerrado" | "inativo";
}

export interface PaginaDeRecados {
  linhas: RecadoDaLista[];
  total: number;
}

export type ResultadoRecadosDaLista =
  | { situacao: "erro" }
  | { situacao: "ok"; dados: PaginaDeRecados };

export const SITUACAO_RECADO: Record<RecadoDaLista["situacao"], string> = {
  vigente: "No ar",
  agendado: "Agendado",
  encerrado: "Encerrado",
  inativo: "Fora de circulação",
};

function situacaoDe(
  r: { ativo: boolean; inicio_em: string; fim_em: string | null },
  agora: number,
): RecadoDaLista["situacao"] {
  if (!r.ativo) return "inativo";
  if (new Date(r.inicio_em).getTime() > agora) return "agendado";
  if (r.fim_em && new Date(r.fim_em).getTime() <= agora) return "encerrado";
  return "vigente";
}

function comparar(a: RecadoDaLista, b: RecadoDaLista, ordem: OrdemRecados): number {
  switch (ordem) {
    case "titulo":
      return a.titulo.localeCompare(b.titulo, "pt-BR");
    case "fim":
      // Recado sem fim nunca encerra: vai para o fim da ordem, nos dois sentidos.
      return (a.fimEm ?? "9999").localeCompare(b.fimEm ?? "9999");
    default:
      return a.inicioEm.localeCompare(b.inicioEm);
  }
}

export async function listarRecados(
  filtros: FiltrosRecados,
  fonte?: FonteDoCliente,
  opcoes: { semPagina?: boolean } = {},
): Promise<ResultadoRecadosDaLista> {
  if (!supabaseConfigurado()) {
    return { situacao: "ok", dados: { linhas: [], total: 0 } };
  }

  try {
    const supabase = await resolverCliente(fonte);

    const { data, error } = await supabase
      .from("recados")
      .select("id, titulo, texto, link, tom, inicio_em, fim_em, fixado, ativo");

    if (error) {
      registrarFalha("recados.select (lista)", error);
      return { situacao: "erro" };
    }

    const agora = Date.now();
    const busca = filtros.busca.trim().toLocaleLowerCase("pt-BR");

    const todos = (data ?? []).map(
      (r): RecadoDaLista => ({
        id: r.id,
        titulo: r.titulo,
        texto: r.texto,
        link: r.link,
        tom: ehTomRecado(r.tom) ? r.tom : "informativo",
        inicioEm: r.inicio_em,
        fimEm: r.fim_em,
        fixado: r.fixado,
        ativo: r.ativo,
        situacao: situacaoDe(r, agora),
      }),
    );

    const filtrados = todos.filter((r) => {
      if (busca) {
        const alvo = `${r.titulo} ${r.texto ?? ""}`.toLocaleLowerCase("pt-BR");
        if (!alvo.includes(busca)) return false;
      }
      if (filtros.tom && r.tom !== filtros.tom) return false;
      if (filtros.situacao === "vigentes" && r.situacao !== "vigente") return false;
      if (filtros.situacao === "agendados" && r.situacao !== "agendado") return false;
      if (filtros.situacao === "encerrados") {
        if (r.situacao !== "encerrado" && r.situacao !== "inativo") return false;
      }
      return true;
    });

    filtrados.sort((a, b) => {
      const peso = comparar(a, b, filtros.ordem);
      return filtros.decrescente ? -peso : peso;
    });

    const inicio = (filtros.pagina - 1) * POR_PAGINA;

    return {
      situacao: "ok",
      dados: {
        linhas: opcoes.semPagina
          ? filtrados
          : filtrados.slice(inicio, inicio + POR_PAGINA),
        total: filtrados.length,
      },
    };
  } catch (erro) {
    registrarFalha("listarRecados", erro);
    return { situacao: "erro" };
  }
}

export async function buscarRecado(
  id: string,
  fonte?: FonteDoCliente,
): Promise<RecadoDaLista | null> {
  const resultado = await listarRecados(
    { ...{ busca: "", situacao: "todos", tom: "", pagina: 1, ordem: "inicio", decrescente: true } },
    fonte,
    { semPagina: true },
  );
  if (resultado.situacao === "erro") return null;
  return resultado.dados.linhas.find((r) => r.id === id) ?? null;
}
