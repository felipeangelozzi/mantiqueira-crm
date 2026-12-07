import { Banner, Card, EmptyState, StatusBadge } from "@/components/ui";
import { minhaContaDeEnvio } from "@/lib/consultas/contasEnvio";
import { situacaoDaConta, type SituacaoDaConta } from "@/lib/contasEnvio";
import { formatarDataHora } from "@/lib/datas";
import {
  BotaoConectar,
  BotaoDesativar,
  BotaoPausar,
  BotaoReativar,
} from "./AcoesGmail";

/**
 * O card "Meu Gmail de envio" (ADM-44).
 *
 * Fica na primeira aba de Configurações, junto da senha e dos aparelhos
 * aprovados: as três são do PRÓPRIO USUÁRIO, e é aqui que a pessoa vem
 * cuidar da conta dela. Aparece para quem alcança Sequências em qualquer
 * nível, porque conectar o próprio Gmail não é editar sequência, é cuidar da
 * própria conta. Quem não alcança a área não vê a seção.
 */

const SELO: Record<SituacaoDaConta, { rotulo: string; tom: "sucesso" | "erro" | "neutro" | "atencao" }> = {
  conectada: { rotulo: "Conectado", tom: "sucesso" },
  desconectada: { rotulo: "Desconectado", tom: "erro" },
  desativada: { rotulo: "Desativada", tom: "neutro" },
  pausada: { rotulo: "Envios pausados", tom: "atencao" },
};

export async function MeuGmail({
  meuUserId,
  voltarPara,
}: {
  meuUserId: string | null;
  voltarPara: string;
}) {
  const resultado = await minhaContaDeEnvio(meuUserId);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar a sua conta de envio."
        texto="Tente de novo em instantes. Se continuar assim, avise quem administra o sistema."
      />
    );
  }

  const { conta, enviadosHoje, sequenciasAtivas } = resultado.dados;

  if (!conta) {
    return (
      <Card>
        <EmptyState
          icone="email"
          titulo="Você ainda não conectou seu Gmail."
          texto="Conecte para que suas sequências enviem pela sua caixa. Só a sua conta da Mantiqueira serve: o e-mail do Google precisa ser o mesmo do seu login."
          acao={<BotaoConectar voltarPara={voltarPara} />}
        />
      </Card>
    );
  }

  const situacao = situacaoDaConta(conta);
  const selo = SELO[situacao];

  return (
    <Card>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{conta.email}</span>
              <StatusBadge tom={selo.tom}>{selo.rotulo}</StatusBadge>
            </div>

            <span className="text-[12.5px] text-texto-suave">
              {situacao === "conectada"
                ? "Suas sequências enviam por esta conta."
                : situacao === "desconectada"
                  ? "Reconecte para a fila voltar a andar."
                  : situacao === "desativada"
                    ? "Nenhum e-mail sai por ela até você reativar."
                    : `Pausados desde ${formatarDataHora(conta.envios_pausados_em ?? "")}.`}
            </span>

            <span className="text-[12.5px] tabular-nums text-texto-suave">
              {enviadosHoje} de {conta.limite_diario} e-mails enviados hoje
              {" · "}
              {sequenciasAtivas} sequência{sequenciasAtivas === 1 ? "" : "s"} ativa
              {sequenciasAtivas === 1 ? "" : "s"} por esta conta
            </span>
          </div>

          <div className="flex flex-none flex-wrap items-start gap-2">
            <BotaoConectar reconectar voltarPara={voltarPara} />
            {conta.ativa ? (
              <>
                <BotaoPausar contaId={conta.id} pausado={situacao === "pausada"} />
                <BotaoDesativar
                  contaId={conta.id}
                  email={conta.email}
                  sequenciasAtivas={sequenciasAtivas}
                />
              </>
            ) : (
              <BotaoReativar contaId={conta.id} />
            )}
          </div>
        </div>

        {/*
          O limite é guarda do produto, não preferência: quem o sobe arrisca a
          reputação do domínio da Mantiqueira inteiro. Fica visível e fora de
          alcance, com o caminho de quem muda.
        */}
        <p className="border-t border-linha pt-3 text-[12.5px] text-texto-suave">
          Limite de {conta.limite_diario} e-mails por dia, só para esta conta. Quem
          administra o sistema ajusta.
        </p>
      </div>
    </Card>
  );
}

/** Esqueleto com o formato real do card, para o Suspense. */
export function EsqueletoMeuGmail() {
  return (
    <Card>
      <div className="flex flex-col gap-2">
        <span className="h-4 w-56 rounded-sm bg-linha" />
        <span className="h-3 w-72 rounded-sm bg-linha" />
        <span className="h-3 w-48 rounded-sm bg-linha" />
      </div>
    </Card>
  );
}
