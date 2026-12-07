import { contatosParaExportar } from "@/lib/consultas/contatos";
import { formatarData } from "@/lib/datas";
import { lerFiltrosContatos } from "@/lib/filtros";
import { respostaXlsx } from "@/lib/planilha";
import {
  ORIGEM_CONSENTIMENTO,
  PAPEL_CONTATO,
  QUALIDADE_EMAIL,
  STATUS_INSCRICAO,
  rotuloDe,
} from "@/lib/rotulos";

/** Rótulo do status da inscrição, que é um mapa com tom, não texto puro. */
const STATUS = Object.fromEntries(
  Object.entries(STATUS_INSCRICAO).map(([k, v]) => [k, v.rotulo]),
);

const QUALIDADES = Object.fromEntries(
  Object.entries(QUALIDADE_EMAIL).map(([k, v]) => [k, v.rotulo]),
);

/** Exportar Excel da consulta de Contatos: leva o que está filtrado (ADM-30). */
export async function GET(requisicao: Request) {
  const filtros = lerFiltrosContatos(new URL(requisicao.url).searchParams);
  const resultado = await contatosParaExportar(filtros);

  if (resultado.situacao === "erro") {
    return new Response("A planilha não foi gerada. Tente de novo.", { status: 500 });
  }

  return respostaXlsx("contatos", {
    aba: "Contatos",
    cabecalho: [
      "Contato",
      "Empresa",
      "Cargo",
      "E-mail",
      "Qualidade do e-mail",
      "Telefone",
      "Papel",
      "Consentimento",
      "Cidade",
      "UF",
      "Sequência",
      "Situação na sequência",
      "Descadastrado em",
    ],
    linhas: resultado.dados.map((c) => [
      c.nome_completo?.trim() || c.email || "Sem nome",
      c.empresa,
      c.cargo,
      c.email,
      rotuloDe(QUALIDADES, c.qualidade_email ?? "nao_avaliado", ""),
      c.telefone,
      rotuloDe(PAPEL_CONTATO, c.papel, ""),
      rotuloDe(ORIGEM_CONSENTIMENTO, c.origem_consentimento, ""),
      c.cidade,
      c.uf,
      c.ultima_inscricao_sequencia,
      c.descadastrado
        ? "Descadastrou"
        : rotuloDe(STATUS, c.ultima_inscricao_status, "Sem sequência"),
      c.descadastrado_em ? formatarData(c.descadastrado_em) : "",
    ]),
  });
}
