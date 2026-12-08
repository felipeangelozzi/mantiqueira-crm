import Link from "next/link";
import { AvisosGlobais } from "@/components/layout/AvisosGlobais";
import { CabecalhoPagina } from "@/components/layout/CabecalhoPagina";
import { Banner, Card, EmptyState, SeloSomenteLeitura } from "@/components/ui";
import { contextoApp } from "@/lib/contextoApp";
import { podeEditar, somenteLeitura } from "@/lib/permissoes";
import { itensDaRaspagem, listarRaspagens } from "@/lib/consultas/raspagem";
import { outscraperConfigurado } from "@/lib/outscraper";
import { cn } from "@/lib/cn";
import { cidadesJaRaspadas } from "@/lib/seletorCidades";
import { FormularioRaspagem } from "./FormularioRaspagem";
import { AcompanharRaspagem } from "./AcompanharRaspagem";
import { TabelaDeItens } from "./TabelaDeItens";

export const metadata = { title: "Raspagem · CRM Mantiqueira" };

const SITUACAO: Record<string, string> = {
  pendente: "Rodando no Outscraper",
  pronta: "Pronta para importar",
  importada: "Importada",
  erro: "Deu erro",
};

function quando(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

export default async function PaginaRaspagem({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const [{ envio, iniciais, tema, comErro, permissoes }, raspagens] = await Promise.all([
    contextoApp(),
    listarRaspagens(),
  ]);
  const edita = podeEditar(permissoes, "empresas");
  const pedida = typeof params.id === "string" ? params.id : undefined;
  const atual = raspagens?.find((r) => r.id === pedida) ?? raspagens?.[0];
  const jaRaspadas = [...cidadesJaRaspadas((raspagens ?? []).filter((r) => r.situacao !== "erro").flatMap((r) => r.consultas))];
  const itens = atual && atual.situacao !== "pendente" ? await itensDaRaspagem(atual.id) : [];

  return (
    <>
      <CabecalhoPagina
        titulo="Raspagem"
        subtitulo="Clínicas do Google Maps pelo Outscraper, já pontuadas, direto para a etapa Raspada"
        envio={envio}
        iniciais={iniciais}
        tema={tema}
        selo={somenteLeitura(permissoes, "empresas") ? <SeloSomenteLeitura /> : null}
      />
      <AvisosGlobais envio={envio} comErro={comErro} />

      {!outscraperConfigurado() ? (
        <Banner
          tom="atencao"
          titulo="A chave do Outscraper ainda não está no servidor."
          texto="Sem ela dá para ver as raspagens antigas, mas não para começar uma nova."
        />
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          {edita ? (
            <Card titulo="Nova raspagem" destaque>
              <FormularioRaspagem desativado={!outscraperConfigurado()} jaRaspadas={jaRaspadas} />
            </Card>
          ) : null}

          <Card titulo="Raspagens" semPadding>
            {raspagens === null ? (
              <p className="px-5 py-4 text-sm text-erro">Não deu para carregar as raspagens.</p>
            ) : raspagens.length === 0 ? (
              <p className="px-5 py-4 text-sm text-texto-suave">Nenhuma raspagem ainda.</p>
            ) : (
              <ul>
                {raspagens.map((r) => (
                  <li key={r.id} className="border-t border-linha first:border-t-0">
                    <Link
                      href={`/empresas/raspagem?id=${r.id}`}
                      className={cn(
                        "flex flex-col gap-0.5 px-5 py-3 text-sm hover:bg-superficie-2",
                        atual?.id === r.id && "bg-superficie-2",
                      )}
                    >
                      <span className="font-medium">
                        {quando(r.criado_em)} · {r.consultas.length} consulta{r.consultas.length === 1 ? "" : "s"}
                      </span>
                      <span className="text-xs text-texto-suave">
                        {SITUACAO[r.situacao] ?? r.situacao}
                        {r.situacao !== "pendente" && r.situacao !== "erro"
                          ? ` · ${r.total} clínicas, ${r.novos} novas, ${r.importados} importadas`
                          : ""}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          {!atual ? (
            <EmptyState
              icone="info"
              titulo="Comece pela primeira raspagem"
              texto="Escolha as cidades e os termos. O Outscraper leva de 1 a 5 minutos e o resultado aparece aqui, já com score e grupo."
            />
          ) : atual.situacao === "pendente" ? (
            <AcompanharRaspagem id={atual.id} consultas={atual.consultas} />
          ) : atual.situacao === "erro" ? (
            <Banner tom="erro" titulo="O Outscraper não concluiu esta raspagem." texto={atual.erro ?? undefined} />
          ) : itens === null ? (
            <Banner tom="erro" titulo="Não deu para carregar o resultado." />
          ) : (
            <TabelaDeItens raspagemId={atual.id} itens={itens} podeImportar={edita} />
          )}
        </div>
      </div>
    </>
  );
}
