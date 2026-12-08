import { listarPautas } from "@/lib/consultas/midias";
import { formatarDataHora } from "@/lib/datas";
import { METRICAS_MIDIA, lerFiltrosMidia } from "@/lib/midias";
import { respostaXlsx } from "@/lib/planilha";
import { ETAPA_MIDIA, FORMATO_MIDIA } from "@/lib/rotulos";

/** Exportar Excel da Lista de mídias: leva o que está filtrado. */
export async function GET(requisicao: Request) {
  const f = lerFiltrosMidia(new URL(requisicao.url).searchParams);
  const resultado = await listarPautas({
    canal: f.canal,
    pilar: f.pilar,
    formato: f.formato,
    etapa: f.etapa,
    responsavel: f.responsavel,
    busca: f.busca,
    inativas: f.inativas,
    ordem: f.ordem,
    decrescente: f.decrescente,
    limite: 5000,
  });

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  return respostaXlsx("midias", {
    aba: "Pautas",
    cabecalho: [
      "Título",
      "Canal",
      "Formato",
      "Pilar",
      "Etapa",
      "Publicar em",
      "Responsável",
      "Checklist",
      "Atrasada",
      "Fora do rodízio",
      "Link dos arquivos",
      "Link do post",
      "Publicada em",
      ...METRICAS_MIDIA.map(([, rotulo]) => rotulo),
      "Ativa",
      "Legenda",
    ],
    linhas: resultado.dados.map((p) => [
      p.titulo,
      p.canalNome,
      FORMATO_MIDIA[p.formato],
      p.pilarNome ?? "",
      ETAPA_MIDIA[p.etapa],
      p.publicarEm ? formatarDataHora(p.publicarEm) : "",
      p.responsavelNome ?? "",
      p.checklistTotal ? `${p.checklistOk}/${p.checklistTotal}` : "",
      p.atrasada ? "Sim" : "Não",
      p.foraDoRodizio ? "Sim" : "Não",
      p.linkArquivos ?? "",
      p.linkPublicado ?? "",
      p.publicadoEm ? formatarDataHora(p.publicadoEm) : "",
      ...METRICAS_MIDIA.map(([chave]) => p[chave] ?? ""),
      p.ativo ? "Sim" : "Não",
      p.legenda ?? "",
    ]),
  });
}
