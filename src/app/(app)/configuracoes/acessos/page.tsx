import { Suspense } from "react";
import Link from "next/link";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { AreaSemAcesso } from "@/components/layout/AreaSemAcesso";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { EsqueletoCartao } from "@/components/layout/EsqueletoPagina";
import { BotaoExportar } from "@/components/listas/Ordem";
import { Abas, Banner, Button, Card } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { listarPerfis } from "@/lib/consultas/acessos";
import { lerFiltrosMembros, queryDeMembros } from "@/lib/filtros";
import { FiltrosMembros } from "./FiltrosMembros";
import { TabelaMembros } from "./TabelaMembros";
import { CartoesPerfis } from "./CartoesPerfis";
import { FormularioConvite } from "./AcoesMembro";

export const metadata = { title: "Acessos · CRM Mantiqueira" };

const ABAS = [
  { valor: "membros", rotulo: "Membros" },
  { valor: "perfis", rotulo: "Perfis" },
] as const;

/**
 * Configurações > Acessos (ADM-64).
 *
 * Página própria, e não uma aba dentro de Configurações, porque Acessos tem
 * duas abas suas. Empilhar duas barras de abas na mesma tela não tem
 * precedente no sistema e quebraria a consistência (heurística 4). Aqui a
 * barra de abas é uma só, e o caminho de volta é explícito.
 *
 * Exclusiva do Super Admin, pela decisão 5 do Felipe. Quem não é nem vê o
 * atalho em Configurações, e quem digitar o endereço cai no estado de sem
 * acesso. A trava de verdade é o banco: `membros_com_acesso()` e as policies
 * de `perfis` só respondem a Super Admin.
 */
export default async function PaginaAcessos({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const bruto = Array.isArray(params.aba) ? params.aba[0] : params.aba;
  const aba = ABAS.some((a) => a.valor === bruto) ? (bruto as string) : "membros";
  const salvo = (Array.isArray(params.salvo) ? params.salvo[0] : params.salvo) === "1";

  const filtros = lerFiltrosMembros(params);
  const { envio, iniciais, tema, comErro, membro, permissoes } = await contextoApp();

  const cabecalho = (
    <CabecalhoPagina
      titulo="Acessos"
      subtitulo={
        <Link href="/configuracoes" className="text-texto-suave no-underline hover:text-texto">
          ← Configurações
        </Link>
      }
      envio={envio}
      iniciais={iniciais}
      tema={tema}
      acoes={
        permissoes.superAdmin && aba === "membros" ? (
          <BotaoExportar href={`/configuracoes/acessos/exportar${queryDeMembros(filtros)}`} />
        ) : permissoes.superAdmin ? (
          <Button
            href="/configuracoes/acessos/perfis/novo"
            variante="primario"
            icone="mais"
          >
            Novo perfil
          </Button>
        ) : null
      }
    />
  );

  if (!permissoes.superAdmin) {
    return (
      <>
        {cabecalho}
        <AreaSemAcesso area="Acessos" />
      </>
    );
  }

  const perfis = await listarPerfis();
  const opcoes =
    perfis.situacao === "ok"
      ? perfis.perfis.map((p) => ({ id: p.id, nome: p.nome }))
      : [];

  return (
    <>
      {cabecalho}
      <AvisosGlobais envio={envio} comErro={comErro} dentroDeConfiguracoes />

      {salvo ? (
        <Banner
          tom="acento"
          titulo="Perfil salvo. O acesso muda no próximo clique de cada pessoa."
        />
      ) : null}

      <Abas
        rotulo="Seções de Acessos"
        atual={aba}
        abas={ABAS.map((a) => ({
          valor: a.valor,
          rotulo: a.rotulo,
          href:
            a.valor === "membros"
              ? "/configuracoes/acessos"
              : `/configuracoes/acessos?aba=${a.valor}`,
        }))}
      />

      {aba === "membros" ? (
        <>
          <p className="max-w-[560px] text-[13px] text-texto-suave">
            Quem tem acesso ao CRM Mantiqueira. O convite chega por e-mail, e o
            acesso começa quando a pessoa define a senha.
          </p>

          <FiltrosMembros filtros={filtros} perfis={opcoes} />

          <Suspense
            key={JSON.stringify(filtros)}
            fallback={<EsqueletoCartao altura={320} />}
          >
            <TabelaMembros
              filtros={filtros}
              perfis={opcoes}
              meuUserId={membro?.userId ?? null}
            />
          </Suspense>

          <Card titulo="Convidar alguém" semPadding>
            <FormularioConvite perfis={opcoes} />
          </Card>
        </>
      ) : (
        <>
          <p className="max-w-[560px] text-[13px] text-texto-suave">
            O perfil diz o que a pessoa alcança em cada área. Um perfil serve a
            quantas pessoas precisar, e mudar o perfil muda o acesso de todas.
          </p>

          <Suspense fallback={<EsqueletoCartao altura={260} />}>
            <CartoesPerfis />
          </Suspense>
        </>
      )}
    </>
  );
}
