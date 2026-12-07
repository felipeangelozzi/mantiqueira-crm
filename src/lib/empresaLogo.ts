/**
 * O logo da empresa: o que vale como imagem, onde o arquivo mora e como ele
 * vira endereço na tela.
 *
 * Tudo aqui é função pura, sem Supabase e sem Next, porque os três lados
 * precisam das mesmas regras: o formulário avisa antes de enviar, a ação de
 * servidor confere de novo, e o MCP confere o que baixou da internet. A
 * trava final continua sendo o bucket, que recusa mime e tamanho fora da
 * lista.
 */

/** Bucket público. Logo de empresa aparece em lista e não é dado sensível. */
export const BUCKET_LOGOS = "empresa-logos";

/** 2 MB, igual ao limite do bucket. */
export const TAMANHO_MAXIMO_LOGO = 2 * 1024 * 1024;

/** Os três que o bucket aceita, e nada mais. */
export const TIPOS_DE_LOGO = ["image/png", "image/jpeg", "image/webp"] as const;
export type TipoDeLogo = (typeof TIPOS_DE_LOGO)[number];

/** O que o input de arquivo oferece na janela de escolha. */
export const ACCEPT_LOGO = TIPOS_DE_LOGO.join(",");

const EXTENSAO: Record<TipoDeLogo, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export function ehTipoDeLogo(tipo: string | null | undefined): tipo is TipoDeLogo {
  return !!tipo && (TIPOS_DE_LOGO as readonly string[]).includes(tipo.toLowerCase());
}

/** "2 MB", "840 KB": o tamanho como a mensagem de erro mostra. */
export function tamanhoEmTexto(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

/**
 * O que impede este arquivo de virar logo, ou null quando está tudo certo.
 * A mensagem é a mesma na tela e no MCP: uma regra, um texto.
 */
export function problemaDoLogo(
  tipo: string | null | undefined,
  tamanho: number,
): string | null {
  if (!ehTipoDeLogo(tipo)) {
    return "O logo precisa ser PNG, JPG ou WEBP.";
  }
  if (!Number.isFinite(tamanho) || tamanho <= 0) {
    return "O arquivo está vazio. Escolha outro.";
  }
  if (tamanho > TAMANHO_MAXIMO_LOGO) {
    return `O logo tem ${tamanhoEmTexto(tamanho)} e o limite é 2 MB. Envie uma imagem menor.`;
  }
  return null;
}

/**
 * Onde o arquivo mora: "<empresa_id>/logo-<timestamp>.<ext>".
 *
 * O timestamp é o que faz a troca aparecer na hora. Sem ele o caminho seria
 * sempre o mesmo, e o navegador continuaria mostrando a imagem velha do
 * cache, porque o bucket é público e a URL não muda.
 */
export function caminhoDoLogo(
  empresaId: string,
  tipo: TipoDeLogo,
  agora: number = Date.now(),
): string {
  return `${empresaId}/logo-${Math.floor(agora / 1000)}.${EXTENSAO[tipo]}`;
}

/**
 * A URL pública do logo, montada do caminho. null quando a empresa não tem
 * logo, ou quando o projeto Supabase não está configurado.
 *
 * Guardamos o caminho, e não a URL, para o endereço do projeto não entrar no
 * banco: o mesmo dado serve ao HML e ao PROD.
 */
export function urlDoLogo(
  logoPath: string | null | undefined,
  urlDoSupabase: string,
): string | null {
  const caminho = (logoPath ?? "").trim();
  if (!caminho || !urlDoSupabase) return null;

  const base = urlDoSupabase.replace(/\/+$/, "");
  return `${base}/storage/v1/object/public/${BUCKET_LOGOS}/${caminho}`;
}

/**
 * As iniciais que aparecem quando não há logo. Duas letras, como no Avatar:
 * "Rede Alfa Distribuidora" vira "RA".
 */
export function iniciaisDaEmpresa(nome: string | null | undefined): string {
  const limpo = (nome ?? "").trim();
  if (!limpo) return "?";

  return (
    limpo
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((parte) => parte[0])
      .join("")
      .toUpperCase() || "?"
  );
}

/**
 * O tipo da imagem lido dos primeiros bytes, ou null quando não é nenhum dos
 * três que o bucket aceita.
 *
 * Serve ao logo que chega como conteúdo, sem cabeçalho HTTP para consultar.
 * Quem manda a imagem pode errar o tipo, ou não mandar nenhum, e o arquivo em
 * si é a única fonte que não mente — o mesmo cuidado que o download já tem
 * com o `content-length`. Um SVG, que é texto, não casa com assinatura
 * nenhuma e cai fora aqui.
 */
export function tipoPelosBytes(bytes: Uint8Array): TipoDeLogo | null {
  const comeca = (...assinatura: number[]) =>
    assinatura.every((byte, i) => bytes[i] === byte);

  // PNG: \x89PNG\r\n\x1a\n
  if (comeca(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";

  // JPEG: o marcador SOI, seguido do começo de outro marcador.
  if (comeca(0xff, 0xd8, 0xff)) return "image/jpeg";

  // WEBP: contêiner RIFF, com "WEBP" logo depois do tamanho.
  if (
    comeca(0x52, 0x49, 0x46, 0x46) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

/** O que `lerLogoEmBase64` devolve: os bytes prontos, ou o motivo da recusa. */
export type LogoLido =
  | { ok: true; bytes: Uint8Array<ArrayBuffer>; tipo: TipoDeLogo }
  | { ok: false; erro: string };

/**
 * Lê o logo que veio como texto em base64, aceitando o prefixo
 * `data:image/png;base64,` que costuma vir colado junto.
 *
 * O tipo informado é só palpite, e serve para recusar cedo o que nem deveria
 * ter sido mandado (um SVG, um PDF). Quem decide o tipo de verdade são os
 * bytes: o caminho no bucket leva a extensão derivada do tipo, então aceitar
 * o que foi anunciado gravaria um JPEG chamado `.png` num bucket público.
 *
 * Função pura, sem Supabase e sem Node: `atob` existe nos dois lados. O
 * tamanho conferido é o do arquivo decodificado, não o do base64, que é cerca
 * de um terço maior. As mensagens de recusa são as de `problemaDoLogo`, as
 * mesmas da tela.
 */
export function lerLogoEmBase64(
  conteudo: string,
  tipoInformado?: string | null,
): LogoLido {
  const texto = (conteudo ?? "").trim();

  // O prefixo `data:` anuncia o tipo; vale como palpite quando não veio outro.
  const prefixo = /^data:([^;,]*)[^,]*,/.exec(texto);
  const anunciado = (tipoInformado ?? prefixo?.[1] ?? "").trim().toLowerCase();

  if (anunciado && !ehTipoDeLogo(anunciado)) {
    return { ok: false, erro: "O logo precisa ser PNG, JPG ou WEBP." };
  }

  // base64url (`-` e `_`) aparece de vez em quando; `atob` só entende o padrão.
  const base64 = texto
    .slice(prefixo?.[0].length ?? 0)
    .replace(/\s+/g, "")
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  // Sem o padding do fim ainda é válido, menos em 4n+1: uma letra não faz byte.
  if (!base64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 === 1) {
    return {
      ok: false,
      erro: "Não foi possível ler a imagem. Mande o conteúdo em base64.",
    };
  }

  let bruto: string;
  try {
    bruto = atob(base64);
  } catch {
    return {
      ok: false,
      erro: "Não foi possível ler a imagem. Mande o conteúdo em base64.",
    };
  }

  const bytes = Uint8Array.from(bruto, (letra) => letra.charCodeAt(0));

  const tipo = tipoPelosBytes(bytes);
  if (!tipo) {
    return {
      ok: false,
      erro: bytes.byteLength
        ? "O logo precisa ser PNG, JPG ou WEBP."
        : "Não foi possível ler a imagem. Mande o conteúdo em base64.",
    };
  }

  const problema = problemaDoLogo(tipo, bytes.byteLength);
  if (problema) return { ok: false, erro: problema };

  return { ok: true, bytes, tipo };
}

/** A recusa de quem chegou quebrado. Uma regra, um texto, como as outras. */
const IMAGEM_QUEBRADA =
  "A imagem do logo está corrompida ou incompleta. Envie o arquivo de novo.";

/** Tabela do CRC-32 do PNG (polinômio refletido 0xEDB88320), montada uma vez. */
const CRC_TABELA = (() => {
  const tabela = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let valor = i;
    for (let bit = 0; bit < 8; bit++) {
      valor = valor & 1 ? 0xedb88320 ^ (valor >>> 1) : valor >>> 1;
    }
    tabela[i] = valor >>> 0;
  }
  return tabela;
})();

function crc32(bytes: Uint8Array, inicio: number, fim: number): number {
  let crc = 0xffffffff;
  for (let i = inicio; i < fim; i++) {
    crc = CRC_TABELA[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Número de 4 bytes, da ordem alta para a baixa (big-endian), sem estourar sinal. */
function numeroGrande(bytes: Uint8Array, i: number): number {
  return bytes[i] * 0x1000000 + ((bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]);
}

/** Os 4 caracteres do nome de um bloco: "IHDR", "IEND", "WEBP". */
function marca(bytes: Uint8Array, i: number): string {
  return String.fromCharCode(bytes[i], bytes[i + 1], bytes[i + 2], bytes[i + 3]);
}

/**
 * O que impede estes bytes de serem a imagem que dizem ser, ou null quando a
 * estrutura fecha. O tipo já veio de `tipoPelosBytes`: aqui o que se confere
 * é o miolo e o fim, não o começo.
 *
 * A assinatura inicial sozinha não basta, e foi assim que um PNG com bytes
 * trocados no meio entrou no bucket em 20/10/2026: abria como PNG e não abria
 * como imagem. O que cada formato permite conferir é diferente, e vale dizer
 * até onde vai:
 *
 * - **PNG** é o único com conferência de verdade. Cada bloco carrega o seu
 *   CRC-32, então byte trocado em qualquer lugar do arquivo é pego. Percorrer
 *   os blocos também garante o que se pediu no mínimo: `IHDR` logo depois da
 *   assinatura, e `IEND` fechando exatamente no fim do arquivo.
 * - **JPEG e WEBP não têm soma de verificação nenhuma.** Dá para pegar
 *   arquivo truncado, cortado ou com lixo no lugar do cabeçalho; byte trocado
 *   no meio dos dados comprimidos só apareceria decodificando a imagem, o que
 *   custaria uma dependência nativa. Fica registrado como limite conhecido.
 */
export function problemaNaEstrutura(bytes: Uint8Array, tipo: TipoDeLogo): string | null {
  const inteira =
    tipo === "image/png"
      ? pngInteiro(bytes)
      : tipo === "image/jpeg"
        ? jpegInteiro(bytes)
        : webpInteiro(bytes);

  return inteira ? null : IMAGEM_QUEBRADA;
}

/**
 * Percorre os blocos do PNG do começo ao fim, conferindo o CRC de cada um.
 *
 * Fecha quando o primeiro bloco é `IHDR`, todos os CRC batem, e `IEND`
 * termina no último byte do arquivo — nem antes, o que deixaria lixo colado
 * no fim, nem depois, o que seria arquivo cortado.
 */
function pngInteiro(bytes: Uint8Array): boolean {
  let i = 8; // depois da assinatura
  let primeiro = true;

  while (i + 12 <= bytes.length) {
    const tamanho = numeroGrande(bytes, i);
    const fimDosDados = i + 8 + tamanho;

    // Tamanho mentiroso aponta para fora do arquivo: não há o que conferir.
    if (tamanho < 0 || fimDosDados + 4 > bytes.length) return false;

    const nome = marca(bytes, i + 4);
    if (primeiro && nome !== "IHDR") return false;
    primeiro = false;

    // O CRC cobre o nome e os dados, e é o que pega byte trocado no meio.
    if (crc32(bytes, i + 4, fimDosDados) !== numeroGrande(bytes, fimDosDados)) {
      return false;
    }

    i = fimDosDados + 4;
    if (nome === "IEND") return i === bytes.length;
  }

  return false;
}

/** JPEG precisa abrir em SOI e fechar em EOI (FF D9). */
function jpegInteiro(bytes: Uint8Array): boolean {
  return (
    bytes.length > 4 &&
    bytes[bytes.length - 2] === 0xff &&
    bytes[bytes.length - 1] === 0xd9
  );
}

/**
 * WEBP precisa que o tamanho anunciado no cabeçalho RIFF bata com o tamanho
 * real, e que o primeiro bloco seja um dos três formatos do WebP.
 */
function webpInteiro(bytes: Uint8Array): boolean {
  if (bytes.length < 16) return false;

  // O RIFF conta em little-endian, e conta tudo menos os 8 primeiros bytes.
  const anunciado =
    bytes[4] + (bytes[5] << 8) + (bytes[6] << 16) + bytes[7] * 0x1000000;
  if (anunciado !== bytes.length - 8) return false;

  const forma = marca(bytes, 12);
  return forma === "VP8 " || forma === "VP8L" || forma === "VP8X";
}
