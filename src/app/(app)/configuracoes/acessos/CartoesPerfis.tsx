import { Banner, Button, Card, EmptyState, StatusBadge } from "@/components/ui";
import { listarPerfis } from "@/lib/consultas/acessos";
import { resumoDaMatriz } from "@/lib/permissoes";
import { BotaoDuplicar, BotaoInativar } from "./AcoesPerfil";

/**
 * Os perfis em cartões, não em tabela.
 *
 * Um perfil tem nome, descrição, quantas pessoas usam e o resumo da matriz:
 * cinco informações de tamanhos diferentes, que numa tabela virariam colunas
 * largas e vazias. Cartão também deixa as ações onde a decisão acontece
 * (lei de Fitts, seção 7.2).
 *
 * Esta não é página de consulta, e por isso não tem filtro, página nem Excel:
 * é configuração, como Funil de negócios. Quem consulta gente é a aba
 * Membros, ao lado, e lá a regra da seção 8 vale inteira.
 */
export async function CartoesPerfis() {
  const resultado = await listarPerfis({ incluirInativos: true });

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar os perfis. Tente de novo em instantes."
      />
    );
  }

  if (resultado.perfis.length === 0) {
    return (
      <Card>
        <EmptyState
          icone="enviar"
          titulo="Nenhum perfil ainda."
          texto="O perfil é o que diz o que cada pessoa alcança. Crie o primeiro."
          acao={
            <Button href="/configuracoes/acessos/perfis/novo" variante="primario" icone="mais">
              Novo perfil
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {resultado.perfis.map((perfil) => (
        <Card key={perfil.id}>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold">{perfil.nome}</span>
              {perfil.ativo ? null : (
                <StatusBadge tom="neutro">Fora de circulação</StatusBadge>
              )}
              {perfil.aprovarPropostas ? (
                <StatusBadge tom="acento">Aprova propostas</StatusBadge>
              ) : null}
            </div>

            {perfil.descricao ? (
              <p className="m-0 text-[13px] text-texto-suave">{perfil.descricao}</p>
            ) : null}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-texto-2">
              <span className="tabular-nums">
                {perfil.pessoas === 1
                  ? "1 pessoa usa"
                  : `${perfil.pessoas} pessoas usam`}
              </span>
              <span aria-hidden="true" className="text-texto-suave">
                ·
              </span>
              <span className="text-texto-suave">{resumoDaMatriz(perfil.matriz)}</span>
            </div>

            <div className="flex flex-wrap items-start gap-2">
              <Button href={`/configuracoes/acessos/perfis/${perfil.id}`}>Editar</Button>
              <BotaoDuplicar id={perfil.id} />
              <BotaoInativar
                id={perfil.id}
                ativo={perfil.ativo}
                pessoas={perfil.pessoas}
              />
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
