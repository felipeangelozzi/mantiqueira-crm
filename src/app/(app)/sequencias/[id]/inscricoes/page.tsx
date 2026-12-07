import { permanentRedirect } from "next/navigation";

/**
 * As inscrições viraram a tela principal da sequência em 14/10/2026. Esta rota
 * fica de pé para os links antigos, que estão em e-mails e anotações.
 */
export default async function InscricoesAntigas({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  permanentRedirect(`/sequencias/${id}`);
}
