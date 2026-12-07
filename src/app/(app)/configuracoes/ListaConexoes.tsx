import { headers } from "next/headers";
import { Banner, Card, EmptyState, StatusBadge } from "@/components/ui";
import {
  enderecoDoMcp,
  listarConexoes,
  nomeDaConexao,
  quando,
  situacaoDe,
  type Conexao,
  type SituacaoConexao,
} from "@/lib/conexoes";
import { BotaoCopiar, BotaoRevogar } from "./AcoesConexao";

const SELO: Record<SituacaoConexao, { rotulo: string; tom: "sucesso" | "neutro" }> = {
  ativa: { rotulo: "Ativa", tom: "sucesso" },
  revogada: { rotulo: "Revogada", tom: "neutro" },
};

function Linha({ conexao }: { conexao: Conexao }) {
  const situacao = situacaoDe(conexao);
  const selo = SELO[situacao];

  return (
    <li className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{nomeDaConexao(conexao)}</span>
          <StatusBadge tom={selo.tom}>{selo.rotulo}</StatusBadge>
        </div>
        <span className="text-[12.5px] tabular-nums text-texto-suave">
          Autorizado em {quando(conexao.autorizado_em)} · último uso{" "}
          {conexao.ultimo_uso_em ? quando(conexao.ultimo_uso_em) : "ainda não usou"}
          {conexao.revogado_em ? ` · revogado em ${quando(conexao.revogado_em)}` : ""}
        </span>
      </div>

      <div className="flex-none">
        {situacao === "ativa" ? (
          <BotaoRevogar id={conexao.id} clientId={conexao.client_id} />
        ) : null}
      </div>
    </li>
  );
}

export async function ListaConexoes({ meuUserId }: { meuUserId: string }) {
  const [lista, cabecalhos] = await Promise.all([
    listarConexoes(meuUserId),
    headers(),
  ]);

  // O endereço sai do host da requisição: HML, produção e a prévia do PR
  // mostram cada um o seu, sem variável de ambiente para esquecer.
  const endereco = enderecoDoMcp(
    cabecalhos.get("x-forwarded-host") ?? cabecalhos.get("host") ?? "",
  );

  return (
    <div className="flex flex-col gap-4">
      <Card
        titulo="Conectar o Claude ao CRM Mantiqueira"
        subtitulo="No Claude, abra Configurações, Conectores, Adicionar conector personalizado, cole o endereço abaixo e faça login com a sua conta da Mantiqueira."
      >
        <div className="flex flex-wrap items-center gap-3">
          <code className="min-w-0 flex-1 overflow-x-auto rounded-sm border border-linha bg-fundo px-3 py-2 text-[13px] tabular-nums">
            {endereco}
          </code>
          <BotaoCopiar endereco={endereco} />
        </div>
      </Card>

      {lista.situacao === "erro" ? (
        <Banner
          tom="erro"
          titulo="Não foi possível carregar os dados. Tente de novo em instantes."
        />
      ) : lista.conexoes.length === 0 ? (
        <Card titulo="Conexões">
          <EmptyState
            icone="bloqueio"
            titulo="Nenhuma conexão ainda"
            texto="Ao autorizar o Claude a consultar o CRM Mantiqueira, a conexão aparece aqui."
          />
        </Card>
      ) : (
        <Card titulo="Conexões" subtitulo="Aplicativos autorizados por você" semPadding>
          <ul className="divide-y divide-linha border-t border-linha">
            {lista.conexoes.map((conexao) => (
              <Linha key={conexao.id} conexao={conexao} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

/** Esqueleto com o formato real das linhas, para o Suspense. */
export function EsqueletoConexoes() {
  return (
    <Card titulo="Conexões" semPadding>
      <ul className="divide-y divide-linha border-t border-linha">
        {[0, 1].map((i) => (
          <li key={i} className="flex flex-col gap-2 px-5 py-4">
            <span className="h-4 w-48 rounded-sm bg-linha" />
            <span className="h-3 w-64 rounded-sm bg-linha" />
          </li>
        ))}
      </ul>
    </Card>
  );
}
