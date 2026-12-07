import { EsqueletoCabecalho, EsqueletoCartao } from "@/components/layout/EsqueletoPagina";

export default function Carregando() {
  return (
    <>
      <EsqueletoCabecalho />
      <EsqueletoCartao altura={180} />
      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-4">
          <EsqueletoCartao altura={280} />
          <EsqueletoCartao altura={180} />
        </div>
        <div className="flex flex-col gap-4">
          <EsqueletoCartao altura={160} />
          <EsqueletoCartao altura={240} />
        </div>
      </div>
    </>
  );
}
