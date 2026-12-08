import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { BotaoExportar } from "@/components/listas/Ordem";
import { Abas, Banner, Button, SeloSomenteLeitura } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { podeEditar, somenteLeitura } from "@/lib/permissoes";
import { opcoesDeNegocios } from "@/lib/consultas/negocios";
import { cadastrosMidia, listarPautas, ritmoMidia } from "@/lib/consultas/midias";
import { diaSP } from "@/lib/datas";
import {
  POR_PAGINA_MIDIA,
  aderenciaAoRitmo,
  lerFiltrosMidia,
  periodoDaVisao,
  queryDeMidia,
  somarDias,
} from "@/lib/midias";
import { FiltrosMidias } from "./FiltrosMidias";
import { Calendario } from "./Calendario";
import { Producao } from "./Producao";
import { ListaPautas } from "./ListaPautas";
import { PlanejarPeriodo } from "./PlanejarPeriodo";

export const metadata = { title: "Mídias · CRM Mantiqueira" };

/**
 * Calendário de mídias (08/12/2026, discovery `calendario-midias.md`): a
 * mesma pauta em três visões. Calendário para planejar, Produção para tocar
 * o kanban e Lista para consultar e exportar.
 */
export default async function PaginaMidias({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filtros = lerFiltrosMidia(await searchParams);
  const hoje = diaSP(new Date());
  const dia = filtros.dia || hoje;

  const [{ envio, iniciais, tema, comErro, permissoes }, cadastros, opcoes] = await Promise.all([
    contextoApp(),
    cadastrosMidia(),
    opcoesDeNegocios(),
  ]);
  const edita = podeEditar(permissoes, "midias");

  const comuns = {
    canal: filtros.canal,
    pilar: filtros.pilar,
    formato: filtros.formato,
    etapa: filtros.etapa,
    responsavel: filtros.responsavel,
    busca: filtros.busca,
  };

  const periodo = periodoDaVisao(filtros.escala, dia);
  const [pautas, ritmo, aderencia] = await Promise.all([
    filtros.visao === "calendario"
      ? listarPautas({ ...comuns, inicio: periodo.inicio, fim: periodo.fim, comData: true })
      : filtros.visao === "producao"
        ? listarPautas({ ...comuns, limite: 500 })
        : listarPautas({
            ...comuns,
            inativas: filtros.inativas,
            ordem: filtros.ordem,
            decrescente: filtros.decrescente,
            pagina: filtros.pagina,
            porPagina: POR_PAGINA_MIDIA,
          }),
    filtros.visao === "calendario" ? ritmoMidia(periodo.inicio, periodo.fim) : Promise.resolve([]),
    ritmoMidia(somarDias(hoje, -28), somarDias(hoje, -1)),
  ]);

  const cumprimento = aderenciaAoRitmo(aderencia, hoje);
  const canaisAtivos = cadastros.canais.filter((c) => c.ativo);
  const semCadastro = cadastros.canais.length === 0;

  const abas = [
    { valor: "calendario", rotulo: "Calendário" },
    { valor: "producao", rotulo: "Produção" },
    { valor: "lista", rotulo: "Lista" },
  ].map((a) => ({
    ...a,
    href: `/midias${queryDeMidia({ ...filtros, visao: a.valor as typeof filtros.visao, pagina: 1 })}`,
  }));

  return (
    <>
      <CabecalhoPagina
        titulo="Mídias"
        subtitulo={
          cumprimento.semanas
            ? `Ritmo das últimas semanas: ${cumprimento.cumpridas} de ${cumprimento.semanas} com a meta publicada`
            : "Calendário e produção das publicações"
        }
        selo={somenteLeitura(permissoes, "midias") ? <SeloSomenteLeitura /> : null}
        acoes={
          <div className="flex flex-wrap gap-2">
            {filtros.visao === "lista" ? (
              <BotaoExportar
                href={`/midias/exportar${queryDeMidia({ ...filtros, visao: undefined, pagina: 1 })}`}
                desabilitado={pautas.situacao === "ok" && pautas.total === 0}
              />
            ) : null}
            <Button href="/midias/configurar" variante="fantasma">
              Configurar
            </Button>
            {edita && canaisAtivos.length ? (
              <PlanejarPeriodo canais={canaisAtivos} diaInicial={dia} />
            ) : null}
            {edita && canaisAtivos.length ? (
              <Button href="/midias/nova" variante="primario" icone="mais">
                Nova pauta
              </Button>
            ) : null}
          </div>
        }
        envio={envio}
        iniciais={iniciais}
        tema={tema}
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      {semCadastro ? (
        <Banner
          tom="atencao"
          titulo="O calendário ainda não foi preparado"
          texto="Falta rodar o SQL do calendário de mídias no Supabase. Depois disso o canal Instagram e os pilares do manual aparecem aqui."
        />
      ) : null}

      <Abas rotulo="Visões das mídias" atual={filtros.visao} abas={abas} />

      <FiltrosMidias
        filtros={filtros}
        canais={cadastros.canais}
        pilares={cadastros.pilares}
        responsaveis={opcoes.responsaveis}
      />

      {pautas.situacao === "erro" ? (
        <Banner tom="erro" titulo="Não foi possível carregar as pautas" texto="Tente de novo em instantes." />
      ) : filtros.visao === "calendario" ? (
        <Calendario
          filtros={filtros}
          dia={dia}
          hoje={hoje}
          pautas={pautas.dados}
          ritmo={ritmo}
          podeEditar={edita}
        />
      ) : filtros.visao === "producao" ? (
        <Producao pautas={pautas.dados} podeEditar={edita} />
      ) : (
        <ListaPautas filtros={filtros} pautas={pautas.dados} total={pautas.total} />
      )}
    </>
  );
}
