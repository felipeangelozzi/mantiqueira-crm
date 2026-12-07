import { EsqueletoCartao } from "@/components/layout/EsqueletoPagina";

/** Formato real do detalhe: cabeçalho, coluna de blocos e linha do tempo. */
export default function Carregando() {
  return (
    <>
      <EsqueletoCartao altura={150} />
      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-4">
          <EsqueletoCartao altura={190} />
          <EsqueletoCartao altura={150} />
          <EsqueletoCartao altura={150} />
        </div>
        <EsqueletoCartao altura={420} />
      </div>
    </>
  );
}
