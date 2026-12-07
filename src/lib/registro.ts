import "server-only";

/**
 * Registra no console do servidor uma consulta ou ação que falhou. Leva o
 * nome junto, e o `code` e o `status` do Supabase, para o próximo diagnóstico
 * não depender de abrir os logs do Supabase.
 * Nada disso chega ao navegador: a tela mostra só a mensagem da vez.
 */
export function registrarFalha(acao: string, erro: unknown) {
  const detalhe =
    erro && typeof erro === "object"
      ? {
          name: (erro as { name?: string }).name,
          code: (erro as { code?: string }).code,
          status: (erro as { status?: number }).status,
          message: (erro as { message?: string }).message,
          details: (erro as { details?: string }).details,
          hint: (erro as { hint?: string }).hint,
        }
      : { message: String(erro) };

  console.error(`[orbita] falha em ${acao}:`, detalhe);
}

/**
 * O Next sinaliza redirecionamento, "não encontrado" e render dinâmico
 * lançando erros com `digest`. São controle de fluxo do framework, não falha
 * nossa: um `catch` que os engolisse viraria tela de erro à toa.
 */
export function ehSinalDoNext(erro: unknown): boolean {
  return (
    !!erro &&
    typeof erro === "object" &&
    typeof (erro as { digest?: unknown }).digest === "string"
  );
}
