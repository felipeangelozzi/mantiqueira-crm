import { Banner, Card, EmptyState, StatusBadge } from "@/components/ui";
import { ColunaOrdenavel } from "@/components/listas/Ordem";
import { Paginacao } from "@/components/listas/Paginacao";
import {
  listarContasDeEnvio,
  type LinhaDaContaDeEnvio,
} from "@/lib/consultas/contasEnvio";
import type { SituacaoDaConta } from "@/lib/contasEnvio";
import { formatarData } from "@/lib/datas";
import {
  queryDeContasEnvio,
  type FiltrosContasEnvio,
} from "@/lib/filtros";

/** Pessoa, Conta, Estado, Envios de hoje e Sequências. */
const COLUNAS =
  "grid grid-cols-[1.4fr_1fr] gap-4 md:grid-cols-[1.4fr_1.4fr_160px_150px_130px]";

const SELO: Record<
  SituacaoDaConta,
  { rotulo: string; tom: "sucesso" | "erro" | "neutro" | "atencao" }
> = {
  conectada: { rotulo: "Conectada", tom: "sucesso" },
  desconectada: { rotulo: "Desconectada", tom: "erro" },
  desativada: { rotulo: "Desativada", tom: "neutro" },
  pausada: { rotulo: "Envios pausados", tom: "atencao" },
};

function Iniciais({ nome }: { nome: string }) {
  const letras = nome
    .split(/[\s._@-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  return (
    <span className="inline-flex size-8 flex-none items-center justify-center rounded-full bg-tag-fundo text-xs font-semibold text-tag-texto">
      {letras}
    </span>
  );
}

function Linha({ linha }: { linha: LinhaDaContaDeEnvio }) {
  const selo = SELO[linha.situacao];
  const dono = linha.donoNome ?? linha.donoEmail;
  const limite = linha.conta.limite_diario ?? 0;

  return (
    <li className={`${COLUNAS} items-center px-5 py-3.5`}>
      <div className="flex min-w-0 items-center gap-2.5">
        <Iniciais nome={dono ?? linha.conta.email} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-semibold">{dono ?? "Sem dono"}</span>
          <span className="truncate text-[12px] text-texto-suave">
            {linha.donoEmail ?? "O e-mail desta conta não bate com nenhum membro"}
          </span>
        </div>
      </div>

      <div className="flex min-w-0 flex-col">
        <span className="truncate text-[13px]">{linha.conta.email}</span>
        <span className="truncate text-[12px] text-texto-suave">
          Conectada em {formatarData(linha.criadoEm)}
        </span>

        {/*
          No celular as três colunas da direita somem, e com elas sumia o
          estado da conta, que é o motivo de abrir esta tela. Aqui elas
          voltam como uma linha só, debaixo do e-mail (ADM-74).
        */}
        <span className="flex flex-wrap items-center gap-2 pt-1.5 md:hidden">
          <StatusBadge tom={selo.tom}>{selo.rotulo}</StatusBadge>
          <span className="text-[12px] tabular-nums text-texto-suave">
            {linha.enviadosHoje} de {limite} hoje · {linha.sequenciasAtivas}{" "}
            sequência{linha.sequenciasAtivas === 1 ? "" : "s"}
          </span>
        </span>
      </div>

      <div className="hidden md:block">
        <StatusBadge tom={selo.tom}>{selo.rotulo}</StatusBadge>
      </div>

      <div className="hidden text-[13px] tabular-nums md:block">
        {linha.enviadosHoje} de {limite}
        <span className="block text-[12px] text-texto-suave">hoje</span>
      </div>

      <div className="hidden text-[13px] tabular-nums md:block">
        {linha.sequenciasAtivas}
        <span className="block text-[12px] text-texto-suave">
          sequência{linha.sequenciasAtivas === 1 ? "" : "s"} ativa
          {linha.sequenciasAtivas === 1 ? "" : "s"}
        </span>
      </div>
    </li>
  );
}

export async function TabelaContas({ filtros }: { filtros: FiltrosContasEnvio }) {
  const resultado = await listarContasDeEnvio(filtros);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar os dados. Tente de novo em instantes."
      />
    );
  }

  const { linhas, total, pagina, porPagina } = resultado.dados;

  const href = (campo: string, decrescente: boolean) =>
    `/configuracoes/contas-envio${queryDeContasEnvio({
      ...filtros,
      ordem: campo as FiltrosContasEnvio["ordem"],
      decrescente,
      pagina: 1,
    })}`;

  return (
    <Card titulo="Contas de envio" semPadding>
      <div
        className={`${COLUNAS} border-y border-linha px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}
      >
        <ColunaOrdenavel
          chave="dono"
          ordemAtual={filtros.ordem}
          decrescente={filtros.decrescente}
          href={href}
        >
          Pessoa
        </ColunaOrdenavel>
        <ColunaOrdenavel
          chave="email"
          ordemAtual={filtros.ordem}
          decrescente={filtros.decrescente}
          href={href}
        >
          Conta
        </ColunaOrdenavel>
        <div className="hidden md:block">
          <ColunaOrdenavel
            chave="estado"
            ordemAtual={filtros.ordem}
            decrescente={filtros.decrescente}
            href={href}
          >
            Estado
          </ColunaOrdenavel>
        </div>
        <div className="hidden md:block">
          <ColunaOrdenavel
            chave="enviados"
            ordemAtual={filtros.ordem}
            decrescente={filtros.decrescente}
            href={href}
            comecaDecrescente
          >
            Envios
          </ColunaOrdenavel>
        </div>
        <div className="hidden md:block">Sequências</div>
      </div>

      {linhas.length === 0 ? (
        <EmptyState
          icone="email"
          titulo="Nenhuma conta com esse recorte"
          texto="Cada comercial conecta o próprio Gmail em Configurações. Quem ainda não conectou não aparece aqui."
        />
      ) : (
        <ul className="divide-y divide-linha">
          {linhas.map((linha) => (
            <Linha key={linha.conta.id} linha={linha} />
          ))}
        </ul>
      )}

      <div className="border-t border-linha">
        <Paginacao
          pagina={pagina}
          porPagina={porPagina}
          total={total}
          nome="contas"
          href={(n) =>
            `/configuracoes/contas-envio${queryDeContasEnvio({ ...filtros, pagina: n })}`
          }
        />
      </div>
    </Card>
  );
}
