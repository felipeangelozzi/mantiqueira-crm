import {
  EsqueletoCabecalho,
  EsqueletoCartao,
} from "@/components/layout/EsqueletoPagina";

export default function Carregando() {
  return (
    <>
      <EsqueletoCabecalho />
      <div className="flex flex-col gap-3">
        <EsqueletoCartao altura={64} />
        <EsqueletoCartao altura={64} />
        <EsqueletoCartao altura={64} />
        <EsqueletoCartao altura={64} />
        <EsqueletoCartao altura={64} />
      </div>
    </>
  );
}
