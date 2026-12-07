import { contasDeEnvioParaExportar } from "@/lib/consultas/contasEnvio";
import { lerFiltrosContasEnvio } from "@/lib/filtros";
import { respostaXlsx } from "@/lib/planilha";
import { formatarData, formatarDataHora } from "@/lib/datas";

const ESTADO: Record<string, string> = {
  conectada: "Conectada",
  desconectada: "Desconectada",
  desativada: "Desativada",
  pausada: "Envios pausados",
};

/**
 * Exportar Excel das contas de envio: leva o que está filtrado.
 *
 * A rota não repete a checagem de Super Admin, e isso é de propósito: a
 * planilha sai da mesma consulta da tela, e o que ela enxerga é o que a
 * policy de `contas_envio` deixa enxergar. O e-mail e o limite de cada conta
 * já são legíveis por qualquer membro desde a ADM-29; o que nunca sai daqui,
 * nem para o Super Admin, é o token, que mora no Vault.
 */
export async function GET(requisicao: Request) {
  const filtros = lerFiltrosContasEnvio(new URL(requisicao.url).searchParams);
  const resultado = await contasDeEnvioParaExportar(filtros);

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  return respostaXlsx("contas-de-envio", {
    aba: "Contas de envio",
    cabecalho: [
      "Pessoa",
      "E-mail do login",
      "Conta de envio",
      "Estado",
      "Enviados hoje",
      "Limite diário",
      "Sequências ativas",
      "Pausado desde",
      "Conectada em",
    ],
    linhas: resultado.dados.map((l) => [
      l.donoNome ?? "",
      l.donoEmail ?? "",
      l.conta.email,
      ESTADO[l.situacao] ?? l.situacao,
      l.enviadosHoje,
      l.conta.limite_diario ?? 0,
      l.sequenciasAtivas,
      l.conta.envios_pausados_em
        ? formatarDataHora(l.conta.envios_pausados_em)
        : "",
      formatarData(l.criadoEm),
    ]),
  });
}
