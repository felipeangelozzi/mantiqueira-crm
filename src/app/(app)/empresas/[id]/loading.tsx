import {
  EsqueletoCabecalho,
  EsqueletoCartao,
} from "@/components/layout/EsqueletoPagina";

export default function Carregando() {
  return (
    <>
      <EsqueletoCabecalho />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
        <EsqueletoCartao altura={420} />
        <EsqueletoCartao altura={280} />
      </div>
    </>
  );
}
