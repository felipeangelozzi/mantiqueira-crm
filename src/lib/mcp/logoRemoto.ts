import "server-only";
import { registrarFalha } from "@/lib/registro";
import {
  TAMANHO_MAXIMO_LOGO,
  ehTipoDeLogo,
  lerLogoEmBase64,
  problemaDoLogo,
  problemaNaEstrutura,
  tipoPelosBytes,
} from "@/lib/empresaLogo";
import type { LogoParaGravar } from "@/lib/operacoes/cadastros";

/**
 * O logo que chega pelo MCP, dos dois jeitos: por endereço, que o servidor
 * baixa, e como conteúdo em base64, quando a imagem veio no chat e não tem
 * URL pública. Os dois terminam no mesmo `logoDeBytes`, com as mesmas regras.
 *
 * Pelo endereço, quem baixa é o servidor, e aí vale um cuidado a mais: o
 * link vem de fora, então só http e https passam, e o tamanho é conferido
 * antes e depois de ler o corpo, porque `content-length` pode mentir. Pelo
 * conteúdo não há link nenhum, e o cuidado muda de lugar: o tipo anunciado
 * não vale nada, valem os bytes.
 *
 * Nunca lança. Erro vira texto, e quem chama decide o que fazer: criar a
 * empresa mesmo assim, ou parar.
 */
export type LogoBaixado =
  | { ok: true; arquivo: LogoParaGravar }
  | { ok: false; erro: string };

const TEMPO_LIMITE_MS = 10_000;

export async function baixarLogo(url: string): Promise<LogoBaixado> {
  let endereco: URL;
  try {
    endereco = new URL(url.trim());
  } catch {
    return { ok: false, erro: "O endereço do logo não é uma URL válida." };
  }

  if (endereco.protocol !== "http:" && endereco.protocol !== "https:") {
    return { ok: false, erro: "O endereço do logo precisa começar com http ou https." };
  }

  try {
    const resposta = await fetch(endereco, {
      redirect: "follow",
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });

    if (!resposta.ok) {
      return {
        ok: false,
        erro: `O endereço do logo respondeu ${resposta.status}. Confira o link.`,
      };
    }

    const tipo = (resposta.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();

    if (!ehTipoDeLogo(tipo)) {
      return { ok: false, erro: "O logo precisa ser PNG, JPG ou WEBP." };
    }

    // O cabeçalho pode mentir, mas quando ele já diz que passa do limite não
    // vale a pena gastar a leitura do corpo.
    const anunciado = Number(resposta.headers.get("content-length") ?? 0);
    if (anunciado > TAMANHO_MAXIMO_LOGO) {
      return {
        ok: false,
        erro: `O logo tem mais de 2 MB. Envie uma imagem menor.`,
      };
    }

    return logoDeBytes(new Uint8Array(await resposta.arrayBuffer()), tipo);
  } catch (erro) {
    registrarFalha("baixarLogo", erro);
    return {
      ok: false,
      erro: "Não foi possível baixar o logo desse endereço. Confira o link.",
    };
  }
}

/**
 * O logo que veio como conteúdo, em base64, no lugar de um endereço.
 *
 * Toda a leitura e a validação são de `lerLogoEmBase64`, em
 * `src/lib/empresaLogo.ts`, que é pura e vale para os três lados. Aqui só
 * sobra embrulhar os bytes no formato que a gravação espera.
 */
export function logoDoConteudo(
  conteudo: string,
  tipo?: string | null,
): LogoBaixado {
  const lido = lerLogoEmBase64(conteudo, tipo);
  if (!lido.ok) return { ok: false, erro: lido.erro };

  return logoDeBytes(lido.bytes, lido.tipo);
}

/**
 * O ponto em que os dois caminhos se encontram: bytes mais tipo viram o
 * arquivo que `definirLogoDaEmpresa` grava. A conferência final é a mesma de
 * sempre, porque é o último lugar por onde todo logo do MCP passa.
 */
function logoDeBytes(bytes: Uint8Array<ArrayBuffer>, tipo: string): LogoBaixado {
  const problema = problemaDoLogo(tipo, bytes.byteLength);
  if (problema) return { ok: false, erro: problema };

  // O que veio do endereço ainda não passou pela assinatura: o `content-type`
  // do servidor remoto é palpite igual ao `logoTipo` de quem chama.
  const real = tipoPelosBytes(bytes);
  if (!real) return { ok: false, erro: "O logo precisa ser PNG, JPG ou WEBP." };

  const quebrada = problemaNaEstrutura(bytes, real);
  if (quebrada) return { ok: false, erro: quebrada };

  const limpo = real;
  return {
    ok: true,
    arquivo: {
      tipo: limpo,
      tamanho: bytes.byteLength,
      conteudo: new Blob([bytes], { type: limpo }),
    },
  };
}
