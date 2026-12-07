import { Suspense } from "react";
import Link from "next/link";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { AreaSemAcesso } from "@/components/layout/AreaSemAcesso";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { EsqueletoCartao } from "@/components/layout/EsqueletoPagina";
import { BotaoExportar } from "@/components/listas/Ordem";
import { KpiCard } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import {
  contarPorEstado,
  contasParaSeletor,
} from "@/lib/consultas/contasEnvio";
import { lerFiltrosContasEnvio, queryDeContasEnvio } from "@/lib/filtros";
import { FiltrosContas } from "./FiltrosContas";
import { TabelaContas } from "./TabelaContas";

export const metadata = { title: "Contas de envio · CRM Mantiqueira" };

/**
 * Configurações > Contas de envio (ADM-44).
 *
 * Página própria, e não uma aba dentro de Configurações nem de Acessos:
 * Acessos já tem duas abas suas (Membros e Perfis), e empilhar um terceiro
 * assunto lá esticaria o significado da página. Aqui o Super Admin vê de
 * quem é cada caixa de envio, se ela está no ar e quanto já saiu hoje.
 *
 * Exclusiva do Super Admin. Quem não é nem vê o atalho em Configurações, e
 * quem digitar o endereço cai no estado de sem acesso. Esconder não é
 * proteger: o que impede qualquer pessoa de mexer numa conta alheia são as
 * policies de `contas_envio` e as funções `security definer` da ADM-44, e
 * elas valem venha a chamada de onde vier.
 *
 * Só de leitura, de propósito. Conectar, desativar e pausar são do DONO da
 * conta, no card "Meu Gmail de envio" dele: conectar exige o Google da
 * pessoa, e não há como um terceiro fazer isso por ela.
 */
export default async function PaginaContasDeEnvio({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filtros = lerFiltrosContasEnvio(params);

  const { envio, iniciais, tema, comErro, permissoes } = await contextoApp();

  const cabecalho = (
    <CabecalhoPagina
      titulo="Contas de envio"
      subtitulo={
        <Link
          href="/configuracoes"
          className="text-texto-suave no-underline hover:text-texto"
        >
          ← Configurações
        </Link>
      }
      envio={envio}
      iniciais={iniciais}
      tema={tema}
      acoes={
        permissoes.superAdmin ? (
          <BotaoExportar
            href={`/configuracoes/contas-envio/exportar${queryDeContasEnvio(filtros)}`}
          />
        ) : null
      }
    />
  );

  if (!permissoes.superAdmin) {
    return (
      <>
        {cabecalho}
        <AreaSemAcesso area="Contas de envio" />
      </>
    );
  }

  const todas = await contasParaSeletor();
  const contagens = contarPorEstado(todas);
  const enviadosHoje = todas.reduce((soma, l) => soma + l.enviadosHoje, 0);
  const limiteTotal = todas
    .filter((l) => l.situacao === "conectada")
    .reduce((soma, l) => soma + (l.conta.limite_diario ?? 0), 0);

  return (
    <>
      {cabecalho}
      <AvisosGlobais envio={envio} comErro={comErro} dentroDeConfiguracoes />

      <p className="max-w-[640px] text-[13px] text-texto-suave">
        Cada comercial envia pela própria caixa. Quem conecta é a pessoa, em
        Configurações, com a conta do Google que tem o mesmo e-mail do login.
        Aqui você vê como está cada uma.
      </p>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard rotulo="Contas conectadas" valor={contagens.conectada} />
        <KpiCard
          rotulo="Precisam reconectar"
          valor={contagens.desconectada}
          detalhe={contagens.desconectada ? "Nada sai por elas" : "Nenhuma"}
          tom={contagens.desconectada ? "atencao" : undefined}
        />
        <KpiCard
          rotulo="Envios de hoje"
          valor={enviadosHoje}
          sufixo={limiteTotal ? `/ ${limiteTotal}` : undefined}
          detalhe="Somando as contas que enviam"
          progresso={limiteTotal ? enviadosHoje / limiteTotal : undefined}
        />
        <KpiCard
          rotulo="Envios pausados"
          valor={contagens.pausada}
          detalhe={contagens.pausada ? "Por escolha de cada um" : "Nenhuma"}
        />
      </div>

      <FiltrosContas filtros={filtros} contagens={contagens} />

      <Suspense key={JSON.stringify(filtros)} fallback={<EsqueletoCartao altura={320} />}>
        <TabelaContas filtros={filtros} />
      </Suspense>
    </>
  );
}
