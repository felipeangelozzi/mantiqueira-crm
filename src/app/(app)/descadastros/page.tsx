import { PaginaEmBreve } from "../paginaEmBreve";

export const metadata = { title: "Descadastros · CRM Mantiqueira" };

export default function PaginaDescadastros() {
  return (
    <PaginaEmBreve
      titulo="Descadastros"
      etapa="06"
      texto="Lista global de descadastro, com busca, inclusão manual e exportação."
    />
  );
}
