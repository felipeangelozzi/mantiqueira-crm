import "server-only";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { registrarFalha } from "@/lib/registro";
import {
  CONFIG_PADRAO,
  ORDEM,
  PAINEL_VAZIO,
  combustivel,
  contaReversa,
  contar,
  diasDeProspeccao,
  fimDoMes,
  gargalo,
  inicioDoMes,
  metaDoDia,
  ordemDaEtapa,
  resumoDoMes,
  semanaDaConta,
  semanas,
  sequenciaBatendoMeta,
  somarDias,
  taxasDoFunil,
  bloqueioVigente,
  type ConfigProspeccao,
  type DadosPainel,
  type PeriodoFunil,
} from "@/lib/prospeccao";
import { resolverCliente, type FonteDoCliente } from "./cliente";

/**
 * Leitura do placar de prospecção (09/12/2026). A tela e o MCP leem daqui.
 * Quem decide o que cada pessoa vê é o RLS da área Negócios.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
function config(r: any): ConfigProspeccao {
  if (!r) return CONFIG_PADRAO;
  return {
    etapaQualificada: r.etapa_qualificada ?? CONFIG_PADRAO.etapaQualificada,
    inicioConta: r.inicio_conta ?? "",
    rampaSeguidas: Array.isArray(r.rampa_seguidas) && r.rampa_seguidas.length ? r.rampa_seguidas : CONFIG_PADRAO.rampaSeguidas,
    tetoDirects: r.teto_directs ?? CONFIG_PADRAO.tetoDirects,
    corteBloqueioPct: r.corte_bloqueio_pct ?? CONFIG_PADRAO.corteBloqueioPct,
    diasBloqueio: r.dias_bloqueio ?? CONFIG_PADRAO.diasBloqueio,
    diasProspeccao: Array.isArray(r.dias_prospeccao) ? r.dias_prospeccao : CONFIG_PADRAO.diasProspeccao,
    taxasMeta: r.taxas_meta && typeof r.taxas_meta === "object" ? r.taxas_meta : CONFIG_PADRAO.taxasMeta,
  };
}

function painel(d: any): DadosPainel {
  if (!d || typeof d !== "object") return PAINEL_VAZIO;
  return {
    funilId: d.funilId ?? null,
    etapas: d.etapas ?? [],
    passagens: (d.passagens ?? []).map((p: any) => ({ dia: String(p.dia), ordem: p.ordem, qtd: p.qtd })),
    estoque: d.estoque ?? [],
    tempos: (d.tempos ?? []).map((t: any) => ({ ordem: t.ordem, dias: Number(t.dias), amostra: t.amostra })),
    descartes: d.descartes ?? [],
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export interface Bloqueio {
  id: string;
  dia: string;
  obs: string | null;
}

export type SituacaoPlacar = "ok" | "sem_sql" | "sem_funil" | "erro";

async function lerTudo(hoje: string, periodo: PeriodoFunil, fonte?: FonteDoCliente) {
  const supabase = await resolverCliente(fonte);
  // 91 dias cobrem a sequência, as 8 semanas e o mês inteiro.
  const inicioLongo = [somarDias(hoje, -90), inicioDoMes(hoje)].sort()[0];
  const [cfg, metas, bloqueios, longo, curto] = await Promise.all([
    supabase.from("prospeccao_config" as never).select("*").eq("id", 1).maybeSingle(),
    supabase.from("prospeccao_metas" as never).select("mes, passadas").eq("mes", inicioDoMes(hoje)).maybeSingle(),
    supabase.from("prospeccao_bloqueios" as never).select("id, dia, obs").gte("dia", somarDias(hoje, -120)).order("dia", { ascending: false }),
    supabase.rpc("prospeccao_painel" as never, { p_inicio: inicioLongo, p_fim: hoje } as never),
    supabase.rpc("prospeccao_painel" as never, { p_inicio: somarDias(hoje, -(periodo - 1)), p_fim: hoje } as never),
  ]);
  return { cfg, metas, bloqueios, longo, curto };
}

export async function carregarPlacar(hoje: string, periodo: PeriodoFunil, fonte?: FonteDoCliente) {
  const vazio = { situacao: "erro" as SituacaoPlacar, placar: null };
  if (!supabaseConfigurado()) return vazio;
  try {
    const { cfg, metas, bloqueios, longo, curto } = await lerTudo(hoje, periodo, fonte);
    if (cfg.error || longo.error || curto.error) {
      const erro = cfg.error ?? longo.error ?? curto.error;
      // Tabela ou função ainda não criadas: falta rodar o SQL.
      if (erro && /prospeccao_|does not exist|schema cache|PGRST20[2-5]/i.test(`${erro.message} ${erro.code}`)) {
        return { situacao: "sem_sql" as SituacaoPlacar, placar: null };
      }
      registrarFalha("carregarPlacar", erro);
      return vazio;
    }
    const placar = montarPlacar(
      hoje,
      periodo,
      config(cfg.data),
      (metas.data as { passadas?: number } | null)?.passadas ?? null,
      ((bloqueios.data ?? []) as Bloqueio[]).map((b) => ({ id: b.id, dia: String(b.dia), obs: b.obs })),
      painel(longo.data),
      painel(curto.data),
    );
    if (!placar.funilId) return { situacao: "sem_funil" as SituacaoPlacar, placar };
    return { situacao: "ok" as SituacaoPlacar, placar };
  } catch (erro) {
    registrarFalha("carregarPlacar", erro);
    return vazio;
  }
}

export type Placar = ReturnType<typeof montarPlacar>;

function montarPlacar(
  hoje: string,
  periodo: PeriodoFunil,
  cfg: ConfigProspeccao,
  metaPassadas: number | null,
  bloqueios: Bloqueio[],
  longo: DadosPainel,
  curto: DadosPainel,
) {
  const dias = bloqueios.map((b) => b.dia);
  const etapas = longo.etapas;
  const ordemQualificada = ordemDaEtapa(etapas, cfg.etapaQualificada);
  const diasNoMes = diasDeProspeccao(inicioDoMes(hoje), fimDoMes(hoje), cfg);

  // A conta reversa usa as taxas dos últimos 90 dias (mais amostra);
  // a tabela do funil mostra as do período escolhido.
  const taxasLongas = taxasDoFunil(longo.passagens, etapas, cfg);
  const taxasPeriodo = taxasDoFunil(curto.passagens, etapas, cfg);
  const conta = metaPassadas ? contaReversa(metaPassadas, taxasLongas, diasNoMes) : null;
  const meta = metaDoDia(hoje, cfg, dias, conta);
  const estoque = (ordem: number) => longo.estoque.find((e) => e.ordem === ordem);

  return {
    hoje,
    periodo,
    funilId: longo.funilId,
    config: cfg,
    metaPassadas,
    bloqueios,
    bloqueioHoje: bloqueioVigente(hoje, dias, cfg),
    semanaDaConta: semanaDaConta(hoje, cfg),
    ehDiaDeProspeccao: cfg.diasProspeccao.includes(new Date(`${hoje}T12:00:00Z`).getUTCDay()),
    etapas,
    ordemQualificada,
    hojeFeito: {
      seguidas: contar(longo.passagens, ORDEM.seguindo, hoje),
      directs: contar(longo.passagens, ORDEM.direct, hoje),
      respostas: contar(longo.passagens, ORDEM.respondeu, hoje),
      ligacoes: contar(longo.passagens, ORDEM.ligacao, hoje),
    },
    respostas7Dias: {
      respostas: contar(longo.passagens, ORDEM.respondeu, somarDias(hoje, -6), hoje),
      directs: contar(longo.passagens, ORDEM.direct, somarDias(hoje, -6), hoje),
    },
    meta,
    conta,
    sequencia: sequenciaBatendoMeta(hoje, longo.passagens, cfg, dias, conta),
    fila: {
      prontasParaDirect: estoque(ORDEM.aquecendo)?.ha5Dias ?? 0,
      aquecendo: estoque(ORDEM.aquecendo)?.total ?? 0,
      esperandoLigacao: estoque(ORDEM.respondeu)?.total ?? 0,
      paradasEmSeguindo: estoque(ORDEM.seguindo)?.atrasados ?? 0,
      atrasadas: longo.estoque.reduce((s, e) => s + e.atrasados, 0),
    },
    mes: resumoDoMes(hoje, longo.passagens, cfg, ordemQualificada),
    semanas: semanas(hoje, longo.passagens, ordemQualificada),
    taxas: taxasPeriodo,
    taxasConta: taxasLongas,
    gargalo: gargalo(taxasPeriodo),
    estoque: longo.estoque,
    tempos: curto.tempos,
    descartes: curto.descartes,
    combustivel: combustivel(longo.estoque, meta.seguidas),
  };
}
