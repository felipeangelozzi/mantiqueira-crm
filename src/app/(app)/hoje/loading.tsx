import {
  EsqueletoCabecalho,
  EsqueletoCartao,
} from "@/components/layout/EsqueletoPagina";
import { EsqueletoDeLista } from "@/components/listas/Paginacao";

/** Formato real da tela Hoje: liberação, motor, KPIs e a fila do dia. */
export default function Carregando() {
  return (
    <>
      <EsqueletoCabecalho comAcoes={false} />
      <EsqueletoCartao altura={118} />
      <EsqueletoCartao altura={56} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <EsqueletoCartao altura={96} />
        <EsqueletoCartao altura={96} />
        <EsqueletoCartao altura={96} />
        <EsqueletoCartao altura={96} />
      </div>
      <EsqueletoDeLista linhas={6} colunas={6} />
    </>
  );
}
