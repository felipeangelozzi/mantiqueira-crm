import { Button, Card, Icone } from "@/components/ui";

export interface PendenciaNaTela {
  chave: "respostas" | "propostas";
  quantos: number;
  texto: string;
  href: string;
  rotuloDoLink: string;
}

/**
 * "Esperando você em outras áreas" (ADM-66).
 *
 * É um atalho, não a fila. Trazer a fila de respostas para dentro da Hoje
 * foi justamente o que fez a tela antiga ser do bot e não de quem vende: o
 * número diz que há trabalho, e o link leva a quem trata dele.
 *
 * Quem decide quais linhas existem é a página, pelo perfil: respostas só com
 * a área `sequencias`, propostas só para quem pode aprovar. Aqui não há
 * checagem de permissão nenhuma, de propósito — a lista chega pronta.
 */
export function Pendencias({ itens }: { itens: PendenciaNaTela[] }) {
  const comAlgo = itens.filter((i) => i.quantos > 0);
  if (comAlgo.length === 0) return null;

  return (
    <Card titulo="Esperando você em outras áreas">
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {comAlgo.map((item) => (
          <li
            key={item.chave}
            className="flex flex-wrap items-center justify-between gap-3 rounded-controle border border-linha px-3.5 py-2.5"
          >
            <span className="flex items-center gap-2.5 text-[13px]">
              <Icone
                nome={item.chave === "respostas" ? "responder" : "anexo"}
                tamanho={15}
                className="flex-none text-texto-suave"
              />
              <span>
                <strong className="font-semibold tabular-nums">{item.quantos}</strong>{" "}
                {item.texto}
              </span>
            </span>
            <Button href={item.href}>{item.rotuloDoLink}</Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
