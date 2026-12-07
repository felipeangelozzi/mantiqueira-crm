import "server-only";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import { resolverCliente, type FonteDoCliente } from "@/lib/consultas/cliente";
import {
  ehMotivoAtencao,
  ehTomRecado,
  type MotivoAtencao,
  type TomRecado,
} from "@/lib/rotulos";

/**
 * O que a nova tela Hoje mostra (ADM-66).
 *
 * Hoje deixou de ser o painel do bot de sequências e passou a ser a tela de
 * quem vende: recados, as minhas tarefas, os meus negócios que pedem atenção
 * e um atalho para o que está esperando em outras áreas.
 *
 * TUDO AQUI CONFIA NA REGRA DE LINHA. Nenhuma função deste arquivo filtra
 * por perfil ou por funil: quem faz isso são as policies da ADM-64 e da
 * ADM-65, e a `vw_negocios_atencao`, que é `security_invoker`. O que a tela
 * decide é quais BLOCOS pedir, não o que cada bloco pode trazer.
 */

/* ---------------------------------------------------------- Recados */

export interface Recado {
  id: string;
  titulo: string;
  texto: string | null;
  link: string | null;
  tom: TomRecado;
  fixado: boolean;
}

export type ResultadoRecados =
  | { situacao: "erro" }
  | { situacao: "ok"; recados: Recado[] };

/**
 * Os recados que esta pessoa deve ver agora.
 *
 * A VIGÊNCIA É DO BANCO: a policy de `recados` só entrega o que está dentro
 * do período e ativo, então nem a tela nem o MCP podem esquecer de filtrar.
 * O que sobra para este arquivo é tirar os que a pessoa já dispensou, e só
 * os que podem ser dispensados: recado fixado fica.
 */
export async function recadosVigentes(
  fonte?: FonteDoCliente,
): Promise<ResultadoRecados> {
  if (!supabaseConfigurado()) return { situacao: "ok", recados: [] };

  try {
    const supabase = await resolverCliente(fonte);

    const [rRecados, rDispensas] = await Promise.all([
      supabase
        .from("recados")
        .select("id, titulo, texto, link, tom, fixado, ativo, inicio_em, fim_em")
        .eq("ativo", true)
        .order("fixado", { ascending: false })
        .order("inicio_em", { ascending: false }),
      // A policy já entrega só as minhas.
      supabase.from("recado_dispensas").select("recado_id"),
    ]);

    if (rRecados.error) {
      registrarFalha("recados.select", rRecados.error);
      return { situacao: "erro" };
    }
    // Falhar só nas dispensas não derruba a faixa: no pior caso a pessoa vê
    // de novo um recado que já tinha dispensado, o que é melhor do que a
    // tela inteira sumir.
    if (rDispensas.error) registrarFalha("recado_dispensas.select", rDispensas.error);

    const dispensados = new Set(
      (rDispensas.data ?? []).map((d) => d.recado_id),
    );

    const agora = Date.now();

    const recados = (rRecados.data ?? [])
      /*
        A policy já filtra a vigência, e o Super Admin é a exceção: para ele
        ela entrega TUDO, inclusive o que ainda não começou e o que já saiu,
        porque é ele quem gerencia a lista. Na faixa da tela Hoje ele vê o
        mesmo que os outros, então o recorte se repete aqui.
      */
      .filter((r) => {
        const comecou = new Date(r.inicio_em).getTime() <= agora;
        const terminou = r.fim_em ? new Date(r.fim_em).getTime() <= agora : false;
        return comecou && !terminou;
      })
      .filter((r) => r.fixado || !dispensados.has(r.id))
      .map(
        (r): Recado => ({
          id: r.id,
          titulo: r.titulo,
          texto: r.texto,
          link: r.link,
          tom: ehTomRecado(r.tom) ? r.tom : "informativo",
          fixado: r.fixado,
        }),
      );

    return { situacao: "ok", recados };
  } catch (erro) {
    registrarFalha("recadosVigentes", erro);
    return { situacao: "erro" };
  }
}

/* ------------------------------------------ Negócios que pedem atenção */

export interface NegocioEmAtencao {
  negocioId: string;
  titulo: string;
  empresaNome: string | null;
  funilNome: string | null;
  etapaNome: string | null;
  responsavelId: string | null;
  responsavelNome: string | null;
  diasNaEtapa: number | null;
  diasLimite: number | null;
  previsaoFechamento: string | null;
  motivo: MotivoAtencao;
}

export interface GrupoDeAtencao {
  motivo: MotivoAtencao;
  negocios: NegocioEmAtencao[];
}

export type ResultadoAtencao =
  | { situacao: "erro" }
  | { situacao: "ok"; grupos: GrupoDeAtencao[]; total: number };

/**
 * Os negócios que pedem atenção, agrupados por motivo.
 *
 * `responsavel` escolhe de quem são: um id, ou null para todos os que a
 * pessoa alcança. É o seletor "Meu dia / Time / uma pessoa" do Super Admin
 * (decisão 4), e ele não abre nada que a regra de linha já não abrisse: um
 * Super Admin alcança tudo, e qualquer outro continua limitado pelo perfil e
 * pela visibilidade de funil, mesmo pedindo "time".
 */
export async function negociosQuePedemAtencao(
  responsavel: string | null,
  fonte?: FonteDoCliente,
): Promise<ResultadoAtencao> {
  if (!supabaseConfigurado()) {
    return { situacao: "ok", grupos: [], total: 0 };
  }

  try {
    const supabase = await resolverCliente(fonte);

    let consulta = supabase
      .from("vw_negocios_atencao")
      .select(
        "negocio_id, titulo, empresa_nome, funil_nome, etapa_nome, responsavel_id, responsavel_nome, dias_na_etapa, dias_limite, previsao_fechamento, motivo",
      );

    if (responsavel) consulta = consulta.eq("responsavel_id", responsavel);

    const { data, error } = await consulta
      .order("dias_na_etapa", { ascending: false })
      .limit(200);

    if (error) {
      registrarFalha("vw_negocios_atencao.select", error);
      return { situacao: "erro" };
    }

    const linhas = (data ?? [])
      .filter((l) => !!l.negocio_id && ehMotivoAtencao(l.motivo))
      .map(
        (l): NegocioEmAtencao => ({
          negocioId: l.negocio_id as string,
          titulo: l.titulo ?? "Sem título",
          empresaNome: l.empresa_nome,
          funilNome: l.funil_nome,
          etapaNome: l.etapa_nome,
          responsavelId: l.responsavel_id,
          responsavelNome: l.responsavel_nome,
          diasNaEtapa: l.dias_na_etapa,
          diasLimite: l.dias_limite,
          previsaoFechamento: l.previsao_fechamento,
          motivo: l.motivo as MotivoAtencao,
        }),
      );

    /*
      A ordem dos grupos é a da urgência, e não a do banco: sem próximo
      passo primeiro, porque é o que a Bíblia trata como regra ("todo negócio
      aberto tem pelo menos uma tarefa em aberto"); depois os parados, que
      são dívida acumulada; por fim os que fecham, que são oportunidade.
    */
    const ordem: MotivoAtencao[] = ["sem_tarefa", "parado", "fecha_semana"];

    const grupos = ordem
      .map((motivo) => ({
        motivo,
        negocios: linhas.filter((l) => l.motivo === motivo),
      }))
      .filter((g) => g.negocios.length > 0);

    return { situacao: "ok", grupos, total: linhas.length };
  } catch (erro) {
    registrarFalha("negociosQuePedemAtencao", erro);
    return { situacao: "erro" };
  }
}

/* --------------------------------------------- Pendências de outras áreas */

export interface Pendencia {
  /** Para a tela saber qual ícone e qual link usar. */
  chave: "respostas" | "propostas";
  quantos: number;
}

/**
 * Quantas coisas esperam esta pessoa fora da tela Hoje.
 *
 * É um atalho, não a fila: um número e um link. Quem chama decide quais
 * perguntar, pelo perfil, e por isso cada contagem é uma função à parte em
 * vez de um objeto que traz tudo e a tela joga fora o que não pode ver.
 */
export async function contarRespostasPendentes(
  fonte?: FonteDoCliente,
): Promise<number> {
  if (!supabaseConfigurado()) return 0;

  try {
    const supabase = await resolverCliente(fonte);
    const { count, error } = await supabase
      .from("vw_precisa_acao")
      .select("id", { count: "exact", head: true });

    if (error) {
      registrarFalha("vw_precisa_acao.count", error);
      return 0;
    }
    return count ?? 0;
  } catch (erro) {
    registrarFalha("contarRespostasPendentes", erro);
    return 0;
  }
}
