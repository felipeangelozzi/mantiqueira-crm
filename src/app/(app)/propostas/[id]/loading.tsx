import {
  EsqueletoCabecalho,
  EsqueletoCartao,
} from "@/components/layout/EsqueletoPagina";

export default function Carregando() {
  return (
    <>
      <EsqueletoCabecalho />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-3">
          <EsqueletoCartao altura={120} />
          <EsqueletoCartao altura={64} />
          <EsqueletoCartao altura={64} />
          <EsqueletoCartao altura={64} />
        </div>
        <EsqueletoCartao altura={280} />
      </div>
    </>
  );
}
