import "server-only";
import type { McpServer } from "@modelcontextprotocol/server";
import { buscarPermissoes } from "@/lib/acesso";
import { podeEditar, podeVer } from "@/lib/permissoes";
import { ETAPA_MIDIA, FORMATO_MIDIA, type FormatoMidia } from "@/lib/rotulos";
import { aderenciaAoRitmo, type PautaMidia } from "@/lib/midias";
import { dataHoraLocalParaIso, diaSP } from "@/lib/datas";
import { buscarPauta, cadastrosMidia, listarPautas, proximoPilar, ritmoMidia } from "@/lib/consultas/midias";
import * as midias from "@/lib/operacoes/midias";
import type { ConexaoDoMcp } from "./cliente";
import { ERRO_CONSULTA, dataHora, limpar, naoEncontrado, responder, responderErro } from "./formato";
import * as p from "./parametros";

/**
 * As ferramentas do calendário de mídias (08/12/2026, discovery
 * `calendario-midias.md`). Chamam as mesmas consultas e operações da tela.
 * Fica de fora: inativar pauta e configurar canais, pilares e ritmo.
 */

const ESCRITA = { readOnlyHint: false, destructiveHint: false } as const;

function resumo(pauta: PautaMidia) {
  return limpar({
    id: pauta.id,
    titulo: pauta.titulo,
    canal: pauta.canalNome,
    formato: FORMATO_MIDIA[pauta.formato],
    pilar: pauta.pilarNome,
    etapa: ETAPA_MIDIA[pauta.etapa],
    publicarEm: dataHora(pauta.publicarEm),
    responsavel: pauta.responsavelNome,
    checklist: pauta.checklistTotal ? `${pauta.checklistOk}/${pauta.checklistTotal}` : null,
    atrasada: pauta.atrasada ? "sim" : null,
    foraDoRodizio: pauta.foraDoRodizio ? "sim" : null,
    inativa: pauta.ativo ? null : "sim",
    via: pauta.criadoVia === "claude" ? "criada via Claude" : null,
  });
}

export function registrarFerramentasDeMidias(server: McpServer, conexao: ConexaoDoMcp) {
  const { supabase } = conexao;

  async function exigir(nivel: "ver" | "editar") {
    const permissoes = await buscarPermissoes(supabase);
    const ok = nivel === "ver" ? podeVer(permissoes, "midias") : podeEditar(permissoes, "midias");
    if (ok) return null;
    return responderErro(
      nivel === "ver"
        ? "Seu perfil não tem acesso a Mídias. Peça o acesso a quem administra o sistema."
        : "Seu perfil não edita Mídias. Peça o acesso a quem administra o sistema.",
    );
  }

  server.registerTool(
    "listar_canais_e_pilares",
    {
      title: "Listar canais e pilares de mídia",
      description:
        "Os canais do calendário de mídias (com checklist, rodízio de pilares e ritmo por formato) e os pilares de conteúdo (com pergunta e peso no mês). Use os ids daqui nas outras ferramentas de mídia.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const barrado = await exigir("ver");
      if (barrado) return barrado;
      const { canais, pilares, metas } = await cadastrosMidia(supabase);
      const nomeDoPilar = (id: string) => pilares.find((x) => x.id === id)?.nome ?? id;
      return responder({
        canais: canais.map((c) =>
          limpar({
            id: c.id,
            nome: c.nome,
            ativo: c.ativo ? "sim" : "não",
            checklist: c.checklist,
            rodizio: c.rotacaoPilares.map(nomeDoPilar),
            ritmo: metas
              .filter((m) => m.canalId === c.id && m.ativo)
              .map((m) => ({
                formato: FORMATO_MIDIA[m.formato],
                porSemana: m.porSemana,
                dias: m.diasSemana,
                hora: m.hora,
                segueRodizio: m.segueRotacao ? "sim" : "não",
              })),
          }),
        ),
        pilares: pilares.map((x) =>
          limpar({ id: x.id, nome: x.nome, pergunta: x.pergunta, peso: x.peso, ativo: x.ativo ? "sim" : "não" }),
        ),
      });
    },
  );

  server.registerTool(
    "listar_pautas",
    {
      title: "Listar pautas de mídia",
      description:
        "As pautas do calendário de mídias, em ordem de data de publicação. Filtre por período (dias em São Paulo), canal, pilar, formato e etapa. Responde 'o que publico esta semana?'.",
      inputSchema: p.listarPautasParams,
      annotations: { readOnlyHint: true },
    },
    async (e) => {
      const barrado = await exigir("ver");
      if (barrado) return barrado;
      const r = await listarPautas(
        {
          inicio: e.inicio,
          fim: e.fim,
          canal: e.canal,
          pilar: e.pilar,
          formato: e.formato,
          etapa: e.etapa,
          inativas: e.inativas,
          limite: e.limite,
        },
        supabase,
      );
      if (r.situacao === "erro") return responderErro(ERRO_CONSULTA);
      return responder({ total: r.total, pautas: r.dados.map(resumo) });
    },
  );

  server.registerTool(
    "ver_pauta",
    {
      title: "Ver pauta de mídia",
      description:
        "Tudo de uma pauta: roteiro, legenda, links, checklist do canal (o que já foi feito e o que falta) e os números do post.",
      inputSchema: p.verPautaParams,
      annotations: { readOnlyHint: true },
    },
    async ({ pauta: id }) => {
      const barrado = await exigir("ver");
      if (barrado) return barrado;
      const pauta = await buscarPauta(id, supabase);
      if (!pauta) return naoEncontrado("Pauta");
      const { canais } = await cadastrosMidia(supabase);
      const checklist = canais.find((c) => c.id === pauta.canalId)?.checklist ?? [];
      return responder(
        limpar({
          ...resumo(pauta),
          roteiro: pauta.roteiro,
          legenda: pauta.legenda,
          linkArquivos: pauta.linkArquivos,
          linkPublicado: pauta.linkPublicado,
          checklistFeito: checklist.filter((i) => pauta.checklistFeito.includes(i)),
          checklistFalta: checklist.filter((i) => !pauta.checklistFeito.includes(i)),
          publicadaEm: dataHora(pauta.publicadoEm),
          numeros: limpar({
            alcance: pauta.alcance,
            salvamentos: pauta.salvamentos,
            compartilhamentos: pauta.compartilhamentos,
            comentarios: pauta.comentarios,
            curtidas: pauta.curtidas,
            conversas: pauta.conversas,
            seguidores: pauta.seguidores,
            atualizadosEm: dataHora(pauta.metricasEm),
          }),
        }),
      );
    },
  );

  server.registerTool(
    "criar_pauta",
    {
      title: "Criar pauta de mídia",
      description:
        "Cria uma pauta no calendário de mídias. Antes, confira com listar_pautas se o dia já não tem pauta do mesmo formato. Sem pilar, num formato que segue rodízio, entra o pilar da vez. Agendado e Publicado exigem data.",
      inputSchema: p.criarPautaParams,
      annotations: ESCRITA,
    },
    async (e) => {
      const barrado = await exigir("editar");
      if (barrado) return barrado;
      let pilar = e.pilar ?? "";
      if (!pilar) {
        const { metas } = await cadastrosMidia(supabase);
        const segue = metas.some((m) => m.canalId === e.canal && m.formato === e.formato && m.segueRotacao && m.ativo);
        if (segue) {
          const antes = e.publicarEm ? dataHoraLocalParaIso(e.publicarEm) : null;
          pilar = (await proximoPilar(e.canal, antes, supabase)) ?? "";
        }
      }
      const feito = await midias.criarPauta(
        {
          titulo: e.titulo,
          canalId: e.canal,
          pilarId: pilar,
          formato: e.formato,
          etapa: e.etapa,
          publicarEm: e.publicarEm ?? "",
          responsavelId: e.responsavel ?? conexao.userId ?? "",
          roteiro: e.roteiro ?? "",
          legenda: e.legenda ?? "",
          linkArquivos: e.linkArquivos ?? "",
          linkPublicado: "",
          checklistFeito: [],
          metricas: {},
        },
        supabase,
      );
      if (feito.erro) return responderErro(feito.erro);
      const pauta = feito.id ? await buscarPauta(feito.id, supabase) : null;
      return responder({ criada: "sim", pauta: pauta ? resumo(pauta) : { id: feito.id } });
    },
  );

  server.registerTool(
    "atualizar_pauta",
    {
      title: "Atualizar pauta de mídia",
      description:
        "Altera uma pauta: mover de etapa no kanban (ideia, roteiro, design, revisao, agendado, publicado), trocar data, pilar ou formato, escrever roteiro e legenda, marcar o checklist e registrar os números do post. Mande só o que muda.",
      inputSchema: p.atualizarPautaParams,
      annotations: { ...ESCRITA, idempotentHint: true },
    },
    async (e) => {
      const barrado = await exigir("editar");
      if (barrado) return barrado;
      const metricas = Object.fromEntries(
        (["alcance", "salvamentos", "compartilhamentos", "comentarios", "curtidas", "conversas", "seguidores"] as const)
          .filter((k) => e[k] !== undefined)
          .map((k) => [k, e[k] ?? null]),
      );
      const feito = await midias.alterarPauta(
        e.pauta,
        {
          titulo: e.titulo,
          formato: e.formato as FormatoMidia | undefined,
          pilarId: e.pilar,
          etapa: e.etapa,
          publicarEm: e.publicarEm,
          responsavelId: e.responsavel,
          roteiro: e.roteiro,
          legenda: e.legenda,
          linkArquivos: e.linkArquivos,
          linkPublicado: e.linkPublicado,
          checklistFeito: e.checklistFeito,
          metricas: Object.keys(metricas).length ? metricas : undefined,
        },
        supabase,
      );
      if (feito.erro) return responderErro(feito.erro);
      const pauta = await buscarPauta(e.pauta, supabase);
      return responder({ alterada: "sim", pauta: pauta ? resumo(pauta) : { id: e.pauta } });
    },
  );

  server.registerTool(
    "planejar_midias",
    {
      title: "Planejar período de mídias",
      description:
        "Cria as pautas do ritmo do canal num período (até 3 meses), em Ideia, nos dias de cada formato e com o pilar da vez no rodízio. Não duplica dia que já tem pauta do formato. Primeiro chame sem confirmar para saber quantas nasceriam, mostre à pessoa e só então chame com confirmar=true.",
      inputSchema: p.planejarMidiasParams,
      annotations: ESCRITA,
    },
    async (e) => {
      const barrado = await exigir("editar");
      if (barrado) return barrado;
      const feito = await midias.planejarPeriodo(e.canal, e.inicio, e.fim, !e.confirmar, supabase);
      if (feito.erro) return responderErro(feito.erro);
      if (!e.confirmar) {
        return responder({
          criadas: 0,
          nasceriam: feito.quantas ?? 0,
          resumo: `Nasceriam ${feito.quantas ?? 0} pautas em Ideia. Confirme com a pessoa e chame de novo com confirmar=true.`,
        });
      }
      return responder({ criadas: feito.quantas ?? 0 });
    },
  );

  server.registerTool(
    "ritmo_midias",
    {
      title: "Ritmo de publicação",
      description:
        "Por semana (segunda a domingo) e formato: a meta do canal, quantas pautas estão previstas, quantas já foram publicadas e quantas faltam. Traz também quantas das semanas encerradas do período bateram a meta publicada.",
      inputSchema: p.ritmoMidiasParams,
      annotations: { readOnlyHint: true },
    },
    async ({ inicio, fim }) => {
      const barrado = await exigir("ver");
      if (barrado) return barrado;
      const linhas = await ritmoMidia(inicio, fim, supabase);
      const aderencia = aderenciaAoRitmo(linhas, diaSP(new Date()));
      return responder({
        semanasEncerradas: aderencia.semanas,
        semanasComMetaPublicada: aderencia.cumpridas,
        semanas: linhas.map((l) => ({
          semana: l.semana,
          canal: l.canalNome,
          formato: FORMATO_MIDIA[l.formato],
          meta: l.meta,
          previstas: l.previstas,
          publicadas: l.publicadas,
          falta: l.falta,
        })),
      });
    },
  );
}

