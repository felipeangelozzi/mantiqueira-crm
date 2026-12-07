import { Banner, Card, EmptyState, StatusBadge, Tag } from "@/components/ui";
import {
  listarDispositivos,
  quando,
  situacaoDe,
  type Dispositivo,
  type SituacaoDispositivo,
} from "@/lib/dispositivos";
import { idDoDispositivo } from "@/lib/dispositivoServidor";
import { BotaoAprovar, BotaoRemover } from "./AcoesAparelho";

const SELO: Record<SituacaoDispositivo, { rotulo: string; tom: "atencao" | "sucesso" | "neutro" }> =
  {
    pendente: { rotulo: "Pendente", tom: "atencao" },
    aprovado: { rotulo: "Aprovado", tom: "sucesso" },
    removido: { rotulo: "Removido", tom: "neutro" },
  };

function Linha({
  aparelho,
  ehEsteAparelho,
}: {
  aparelho: Dispositivo;
  ehEsteAparelho: boolean;
}) {
  const situacao = situacaoDe(aparelho);
  const selo = SELO[situacao];

  return (
    <li className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{aparelho.nome}</span>
          <StatusBadge tom={selo.tom}>{selo.rotulo}</StatusBadge>
          {ehEsteAparelho ? <Tag variante="contorno">Este aparelho</Tag> : null}
        </div>
        <span className="text-[12.5px] text-texto-suave tabular-nums">
          Último acesso {quando(aparelho.ultimo_acesso_em)} · criado em{" "}
          {quando(aparelho.criado_em)}
        </span>
        {situacao === "pendente" ? (
          <div className="mt-1 flex flex-col gap-1">
            <span className="inline-flex w-fit rounded-sm border border-linha bg-superficie-2 px-2.5 py-1 text-base font-semibold tracking-[0.15em] tabular-nums">
              {aparelho.codigo}
            </span>
            <span className="text-xs text-texto-suave">
              Confira se este código é o mesmo que aparece no outro aparelho antes de
              aprovar.
            </span>
          </div>
        ) : null}
      </div>

      <div className="flex-none">
        {situacao === "pendente" ? <BotaoAprovar id={aparelho.id} /> : null}
        {situacao === "aprovado" ? (
          <BotaoRemover id={aparelho.id} ehEsteAparelho={ehEsteAparelho} />
        ) : null}
      </div>
    </li>
  );
}

export async function ListaDispositivos({ meuUserId }: { meuUserId: string }) {
  const lista = await listarDispositivos(meuUserId);
  const meuId = await idDoDispositivo();

  if (lista.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar os dados. Tente de novo em instantes."
      />
    );
  }

  if (lista.grupos.length === 0) {
    return (
      <Card titulo="Dispositivos">
        <EmptyState
          icone="bloqueio"
          titulo="Nenhum aparelho registrado"
          texto="Ao entrar num aparelho novo, o pedido de aprovação aparece aqui."
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {lista.grupos.map((grupo) => (
        <Card
          key={grupo.userId}
          titulo={grupo.pessoa}
          subtitulo={
            grupo.ehVoce
              ? "Aparelhos em que você entrou"
              : "Visível porque você é admin"
          }
          semPadding
        >
          <ul className="divide-y divide-linha border-t border-linha">
            {grupo.dispositivos.map((aparelho) => (
              <Linha
                key={aparelho.id}
                aparelho={aparelho}
                ehEsteAparelho={aparelho.id === meuId}
              />
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

/** Esqueleto com o formato real das linhas, para o Suspense. */
export function EsqueletoDispositivos() {
  return (
    <Card titulo="Dispositivos" semPadding>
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
