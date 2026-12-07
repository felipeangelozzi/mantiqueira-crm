"use client";

import { Banner, Card, Tag } from "@/components/ui";
import {
  RODAPE_RESPOSTA,
  aplicarVariaveis,
  assuntoExibido,
  variaveisVaziasDaEtapa,
  type ContatoDaPrevia,
} from "@/lib/sequencia";
import { nomeCompleto } from "@/lib/rotulos";
import type { EtapaEditavel } from "./CartaoEtapa";

export interface ContatoNaPrevia extends ContatoDaPrevia {
  id: string;
}

export interface PreviaDoEmailProps {
  etapas: EtapaEditavel[];
  indice: number;
  contatos: ContatoNaPrevia[];
  contatoId: string | null;
  aoTrocarContato: (id: string) => void;
  remetente: string;
  assinatura: string;
  site: string;
}

/** Como o e-mail vai chegar, com as variáveis já preenchidas. */
export function PreviaDoEmail({
  etapas,
  indice,
  contatos,
  contatoId,
  aoTrocarContato,
  remetente,
  assinatura,
  site,
}: PreviaDoEmailProps) {
  const etapa = etapas[indice];
  const contato = contatos.find((c) => c.id === contatoId) ?? contatos[0] ?? null;

  if (!etapa) {
    return (
      <Card titulo="Prévia">
        <p className="text-[13px] text-texto-suave">
          Adicione uma etapa para ver como o e-mail vai chegar.
        </p>
      </Card>
    );
  }

  const vazias = variaveisVaziasDaEtapa(etapa, contato);
  const assunto = aplicarVariaveis(assuntoExibido(etapas, indice), contato);
  const corpo = aplicarVariaveis(etapa.corpo ?? "", contato);
  const para = contato
    ? `${nomeCompleto(contato) || "Sem nome"} <${contato.email ?? "sem e-mail"}>`
    : "Escolha um contato";

  return (
    <Card
      titulo={`Prévia · etapa ${indice + 1}`}
      subtitulo="Como vai chegar"
      acao={
        contatos.length ? (
          <label className="flex items-center gap-2 text-[12px] text-texto-suave">
            Ver com o contato
            <select
              value={contato?.id ?? ""}
              onChange={(e) => aoTrocarContato(e.target.value)}
              className="h-controle max-w-[220px] rounded-controle border border-linha bg-superficie px-2.5 text-[12.5px] text-texto"
            >
              {contatos.map((c) => (
                <option key={c.id} value={c.id}>
                  {nomeCompleto(c) || c.email || "Sem nome"}
                  {c.empresa ? ` · ${c.empresa}` : ""}
                </option>
              ))}
            </select>
          </label>
        ) : null
      }
    >
      <div className="flex flex-col gap-3">
        {contatos.length === 0 ? (
          <Banner
            tom="atencao"
            titulo="Sem contato para a prévia."
            texto="Escolha uma lista com contatos para ver o e-mail com dados reais."
          />
        ) : null}

        {vazias.length ? (
          <Banner
            tom="atencao"
            titulo={`Variável vazia: ${vazias.join(", ")}`}
            texto="Quem tiver variável vazia entra desmarcado na fila do dia."
          />
        ) : null}

        <dl className="flex flex-col gap-1.5 border-b border-linha pb-3 text-[12.5px]">
          <div className="flex gap-2">
            <dt className="w-[62px] flex-none text-texto-suave">De</dt>
            <dd className="min-w-0 truncate text-texto-2">{remetente}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-[62px] flex-none text-texto-suave">Para</dt>
            <dd className="min-w-0 truncate text-texto-2">{para}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-[62px] flex-none text-texto-suave">Assunto</dt>
            <dd className="min-w-0 font-semibold text-texto">
              {assunto || <span className="text-texto-suave">Sem assunto</span>}
            </dd>
          </div>
        </dl>

        <pre className="whitespace-pre-wrap font-[inherit] text-[13px] leading-relaxed text-texto">
          {corpo || "Escreva o corpo do e-mail para ver a prévia."}
        </pre>

        <div className="border-t border-linha pt-3 text-[12.5px] text-texto-suave">
          <p>--</p>
          <p>{assinatura}</p>
          {site ? <p>{site}</p> : null}
          <p>{RODAPE_RESPOSTA}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Tag variante="contorno">Texto puro</Tag>
          <Tag variante="contorno">Sem rastreio de abertura</Tag>
        </div>
      </div>
    </Card>
  );
}
