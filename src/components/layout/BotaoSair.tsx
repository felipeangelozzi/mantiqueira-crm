import { sair } from "@/app/acoes-sessao";

export function BotaoSair({
  className,
  rotulo = "Sair da conta",
}: {
  className?: string;
  rotulo?: string;
}) {
  return (
    <form action={sair} className={className}>
      <button
        type="submit"
        className="cursor-pointer border-0 bg-transparent p-0 text-xs text-texto-suave underline-offset-4 hover:text-texto hover:underline focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
      >
        {rotulo}
      </button>
    </form>
  );
}
