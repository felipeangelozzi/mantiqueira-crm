import "server-only";
import type { McpServer } from "@modelcontextprotocol/server";
import { buscarPermissoes } from "@/lib/acesso";
import { podeVer } from "@/lib/permissoes";
import { diaSP } from "@/lib/datas";
import { carregarPlacar } from "@/lib/consultas/prospeccao";
import { formatarPct } from "@/lib/prospeccao";
import type { ConexaoDoMcp } from "./cliente";
import { ERRO_CONSULTA, limpar, responder, responderErro } from "./formato";

/**
 * Placar de prospecção (09/12/2026): a mesma leitura da tela
 * /negocios/prospeccao. Só leitura; meta do mês, ajustes e bloqueios do
 * Instagram continuam só na tela.
 */
export function registrarFerramentasDeProspeccao(server: McpServer, conexao: ConexaoDoMcp) {
  const { supabase } = conexao;

  server.registerTool(
    "placar_prospeccao",
    {
      title: "Placar de prospecção",
      description:
        "O placar do dia no funil Prospecção Instagram, no estilo Receita Previsível: seguidas, primeiras mensagens (directs), respostas e ligações de hoje contra a meta do dia (limitada pelo teto do Instagram), a fila de hoje, o mês (Ganhos, isto é, clínicas passadas à Cromatic, contra a meta e projeção), a conta de trás para frente, a conversão de cada etapa nos últimos 30 dias com o gargalo e quantas clínicas A/B ainda não foram tocadas. Tudo é contado pelo movimento do card.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const permissoes = await buscarPermissoes(supabase);
      if (!podeVer(permissoes, "negocios")) {
        return responderErro("Seu perfil não tem acesso a Negócios. Peça o acesso a quem administra o sistema.");
      }
      const { situacao, placar } = await carregarPlacar(diaSP(new Date()), 30, supabase);
      if (situacao === "sem_sql") return responderErro("O placar ainda não foi preparado: falta rodar o SQL no Supabase.");
      if (situacao === "sem_funil") return responderErro("Não achei o funil Prospecção Instagram.");
      if (!placar) return responderErro(ERRO_CONSULTA);
      return responder({
        dia: placar.hoje,
        semanaDaContaNoInstagram: placar.semanaDaConta,
        bloqueioDoInstagram: placar.bloqueioHoje,
        hoje: {
          seguidas: `${placar.hojeFeito.seguidas} de ${placar.meta.seguidas}`,
          primeirasMensagens: `${placar.hojeFeito.directs} de ${placar.meta.directs}`,
          respostas: placar.hojeFeito.respostas,
          ligacoes: placar.hojeFeito.ligacoes,
          tetoDoInstagram: { seguidas: placar.meta.tetoSeguidas, mensagens: placar.meta.tetoDirects },
          metaDoMesPedeMaisQueOInstagram: placar.meta.limitadoPeloInstagram ? "sim" : "não",
          diasSeguidosBatendoAMeta: placar.sequencia,
        },
        fila: placar.fila,
        mes: limpar({
          ganhos: placar.mes.passadas,
          meta: placar.metaPassadas,
          projecao: placar.mes.projecao,
          qualificadas: placar.mes.qualificadas,
          etapaQualificada: placar.config.etapaQualificada,
          primeirasMensagens: placar.mes.directs,
          seguidas: placar.mes.seguidas,
          diasDeProspeccao: `${placar.mes.diasPassados} de ${placar.mes.diasNoMes}`,
        }),
        contaDeTrasParaFrente: placar.conta
          ? {
              umGanhoACada: `${placar.conta.directsPorPassada} primeiras mensagens`,
              mensagensPorDia: placar.conta.directsPorDia,
              seguidasPorDia: placar.conta.seguidasPorDia,
            }
          : "Sem meta do mês. Ela é preenchida na tela do placar.",
        funil30Dias: placar.taxas.map((t) =>
          limpar({
            etapa: t.nome,
            chegaram: t.chegaram,
            conversao: t.real !== null ? formatarPct(t.real) : null,
            meta: t.meta !== null ? formatarPct(t.meta) : null,
          }),
        ),
        gargalo: placar.gargalo?.nome ?? null,
        combustivel: placar.combustivel,
      });
    },
  );
}
