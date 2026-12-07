/**
 * Campos da etapa: o que a tela guarda enquanto a pessoa digita, como isso
 * vira linha de `negocio_valores` e o que é inválido antes de salvar.
 *
 * `negocio_valores` tem uma coluna por tipo de dado, para os campos serem
 * filtráveis e exportáveis sem criar coluna por campo (discovery, seção 10).
 * Montar o upsert é, então, escolher a coluna certa e zerar as outras: sem
 * isso, mudar o valor de um campo deixaria lixo na coluna antiga.
 *
 * Tudo aqui é função pura. A tela avisa na hora (critério 25) e a ação de
 * servidor confere de novo, porque a tela pode ser contornada. A trava final
 * continua no banco (critério 22).
 */
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { lerMoeda } from "./dinheiro.ts";
import { dataHoraLocalParaIso } from "./datas.ts";
import { exigeOpcoes, type TipoDeCampo } from "./rotulos.ts";
import {
  cpfOuCnpjValido,
  emailValido,
  lerNumero,
  telefoneValido,
} from "./validadores.ts";

/** O recorte de `etapa_campos` de que estas funções precisam. */
export interface CampoDaEtapa {
  id: string;
  nome: string;
  tipo: string;
  opcoes: string[];
  obrigatorio: boolean;
}

/**
 * O que o formulário guarda de um campo. Quase todo tipo cabe num texto só,
 * como o input devolve; seleção múltipla guarda os marcados, e anexo guarda
 * quantos arquivos o negócio já tem naquele campo.
 */
export interface ValorDigitado {
  texto?: string;
  marcados?: string[];
  anexos?: number;
}

/** As colunas de valor de `negocio_valores`, todas explícitas. */
export interface ColunasDeValor {
  valor_texto: string | null;
  valor_numero: number | null;
  valor_data: string | null;
  valor_data_hora: string | null;
  valor_bool: boolean | null;
  valor_lista: string[] | null;
}

const VAZIO: ColunasDeValor = {
  valor_texto: null,
  valor_numero: null,
  valor_data: null,
  valor_data_hora: null,
  valor_bool: null,
  valor_lista: null,
};

/** Tipos que guardam o valor em `valor_texto`. */
const EM_TEXTO: readonly string[] = [
  "texto_curto",
  "texto_longo",
  "email",
  "telefone",
  "cpf_cnpj",
  "lista",
];

/**
 * As colunas que o upsert grava para um campo. Devolve null só para anexo,
 * que não mora em `negocio_valores`: o arquivo vai para `negocio_anexos`.
 *
 * Campo apagado grava a linha com tudo nulo, em vez de sumir: assim o
 * histórico de quem mexeu por último continua, e a trava do banco enxerga o
 * campo como vazio do mesmo jeito.
 */
export function montarValor(
  tipo: string,
  valor: ValorDigitado,
): ColunasDeValor | null {
  if (tipo === "anexo") return null;

  const texto = (valor.texto ?? "").trim();

  if (tipo === "multipla") {
    const marcados = (valor.marcados ?? []).filter(Boolean);
    return { ...VAZIO, valor_lista: marcados.length ? marcados : null };
  }

  if (tipo === "sim_nao") {
    if (texto === "sim") return { ...VAZIO, valor_bool: true };
    if (texto === "nao") return { ...VAZIO, valor_bool: false };
    return { ...VAZIO };
  }

  if (!texto) return { ...VAZIO };

  if (tipo === "numero") {
    return { ...VAZIO, valor_numero: lerNumero(texto) };
  }
  if (tipo === "moeda") {
    return { ...VAZIO, valor_numero: lerMoeda(texto) };
  }
  if (tipo === "data") {
    return { ...VAZIO, valor_data: texto };
  }
  if (tipo === "data_hora") {
    return { ...VAZIO, valor_data_hora: dataHoraLocalParaIso(texto) };
  }
  if (EM_TEXTO.includes(tipo)) {
    return { ...VAZIO, valor_texto: texto };
  }

  // Tipo novo no banco que o código ainda não conhece: guarda como texto, em
  // vez de perder o que a pessoa digitou.
  return { ...VAZIO, valor_texto: texto };
}

/** Linha pronta de `negocio_valores`, como o upsert espera. */
export interface LinhaDeValor extends ColunasDeValor {
  negocio_id: string;
  campo_id: string;
}

/**
 * O upsert de uma tela inteira: uma linha por campo, menos os de anexo. A
 * chave de `negocio_valores` é negocio_id mais campo_id, então o mesmo campo
 * nunca entra duas vezes.
 */
export function montarUpsert(
  negocioId: string,
  campos: readonly CampoDaEtapa[],
  valores: Record<string, ValorDigitado>,
): LinhaDeValor[] {
  const linhas: LinhaDeValor[] = [];
  const vistos = new Set<string>();

  for (const campo of campos) {
    if (vistos.has(campo.id)) continue;
    const colunas = montarValor(campo.tipo, valores[campo.id] ?? {});
    if (!colunas) continue;
    vistos.add(campo.id);
    linhas.push({ negocio_id: negocioId, campo_id: campo.id, ...colunas });
  }

  return linhas;
}

/** Campo preenchido, na mesma régua que a função `campo_preenchido` do banco. */
export function campoPreenchido(tipo: string, valor: ValorDigitado): boolean {
  if (tipo === "anexo") return (valor.anexos ?? 0) > 0;
  if (tipo === "multipla") return (valor.marcados ?? []).filter(Boolean).length > 0;
  if (tipo === "sim_nao") {
    const texto = (valor.texto ?? "").trim();
    return texto === "sim" || texto === "nao";
  }
  return (valor.texto ?? "").trim().length > 0;
}

/**
 * O que está errado neste campo, ou null quando está certo. Obrigatório vazio
 * vem antes do formato: dizer "e-mail inválido" num campo em branco confunde.
 */
export function problemaDoCampo(
  campo: CampoDaEtapa,
  valor: ValorDigitado,
): string | null {
  const preenchido = campoPreenchido(campo.tipo, valor);

  if (campo.obrigatorio && !preenchido) {
    return campo.tipo === "anexo"
      ? `Envie o arquivo de ${campo.nome}.`
      : `Preencha ${campo.nome}.`;
  }
  if (!preenchido) return null;

  const texto = (valor.texto ?? "").trim();

  switch (campo.tipo) {
    case "email":
      return emailValido(texto) ? null : `${campo.nome}: e-mail inválido.`;
    case "telefone":
      return telefoneValido(texto)
        ? null
        : `${campo.nome}: telefone inválido. Use DDD mais o número.`;
    case "cpf_cnpj":
      return cpfOuCnpjValido(texto) ? null : `${campo.nome}: CPF ou CNPJ inválido.`;
    case "numero":
      return lerNumero(texto) == null ? `${campo.nome}: número inválido.` : null;
    case "moeda":
      // lerMoeda nunca devolve NaN: o que não dá para ler vira zero, e aí o
      // aviso é sobre o que a pessoa escreveu, não sobre o valor.
      return /\d/.test(texto) ? null : `${campo.nome}: valor inválido.`;
    case "lista":
      return campo.opcoes.includes(texto)
        ? null
        : `${campo.nome}: escolha uma das opções.`;
    case "multipla": {
      const fora = (valor.marcados ?? []).filter((v) => !campo.opcoes.includes(v));
      return fora.length ? `${campo.nome}: escolha uma das opções.` : null;
    }
    default:
      return null;
  }
}

/** Todos os problemas da tela, na ordem dos campos. */
export function problemasDosCampos(
  campos: readonly CampoDaEtapa[],
  valores: Record<string, ValorDigitado>,
): string[] {
  return campos
    .map((campo) => problemaDoCampo(campo, valores[campo.id] ?? {}))
    .filter((v): v is string => v != null);
}

/**
 * Os obrigatórios ainda vazios de uma etapa. É o que o formulário curto da
 * mudança de etapa mostra, e nada mais (critério 22).
 */
export function obrigatoriosVazios(
  campos: readonly CampoDaEtapa[],
  valores: Record<string, ValorDigitado>,
): CampoDaEtapa[] {
  return campos.filter(
    (campo) => campo.obrigatorio && !campoPreenchido(campo.tipo, valores[campo.id] ?? {}),
  );
}

/** O que impede de salvar a definição de um campo, no construtor do admin. */
export function problemaDaDefinicao(
  nome: string,
  tipo: string,
  opcoes: readonly string[],
): string | null {
  if (!nome.trim()) return "Escreva o nome do campo.";
  if (exigeOpcoes(tipo) && !opcoes.filter((o) => o.trim()).length) {
    return "Escreva ao menos uma opção.";
  }
  return null;
}

/** Opções limpas: sem espaço sobrando, sem vazias e sem repetidas. */
export function limparOpcoes(opcoes: readonly string[]): string[] {
  const vistas = new Set<string>();
  const limpas: string[] = [];
  for (const bruta of opcoes) {
    const opcao = bruta.trim();
    if (!opcao || vistas.has(opcao)) continue;
    vistas.add(opcao);
    limpas.push(opcao);
  }
  return limpas;
}

/**
 * O valor de um campo já gravado, de volta ao formato do formulário. A tela
 * de edição parte daqui, e a trava de obrigatório usa o mesmo caminho.
 */
export function valorGravado(
  tipo: string,
  linha: Partial<ColunasDeValor> | null | undefined,
  anexos = 0,
): ValorDigitado {
  if (tipo === "anexo") return { anexos };
  if (!linha) return {};

  if (tipo === "multipla") return { marcados: linha.valor_lista ?? [] };
  if (tipo === "sim_nao") {
    if (linha.valor_bool === true) return { texto: "sim" };
    if (linha.valor_bool === false) return { texto: "nao" };
    return {};
  }
  if (tipo === "numero" || tipo === "moeda") {
    return { texto: linha.valor_numero != null ? String(linha.valor_numero) : "" };
  }
  if (tipo === "data") return { texto: linha.valor_data ?? "" };
  if (tipo === "data_hora") {
    // O input quer "2026-10-15T09:00"; a conversão de fuso fica com quem
    // chama, que é a tela, porque aqui não há como saber o fuso do navegador.
    return { texto: linha.valor_data_hora ?? "" };
  }
  return { texto: linha.valor_texto ?? "" };
}

/** Acima disto, a etapa vira seções recolhíveis (lei de Miller). */
export const CAMPOS_ANTES_DE_RECOLHER = 7;

/** Limite do anexo, igual ao do bucket: 10 MB (discovery, seção 13). */
export const TAMANHO_MAXIMO_ANEXO = 10 * 1024 * 1024;

export function tamanhoAceito(tamanho: number): boolean {
  return tamanho > 0 && tamanho <= TAMANHO_MAXIMO_ANEXO;
}

/** "10 MB", "840 KB": o tamanho do anexo como a tela mostra. */
export function formatarTamanho(bytes: number | null | undefined): string {
  const valor = bytes ?? 0;
  if (valor >= 1024 * 1024) return `${(valor / (1024 * 1024)).toFixed(1)} MB`;
  if (valor >= 1024) return `${Math.round(valor / 1024)} KB`;
  return `${valor} B`;
}

/** Os tipos que um filtro de lista alcança: uma escolha só ou sim/não. */
export function ehFiltravel(tipo: string): tipo is TipoDeCampo {
  return tipo === "lista" || tipo === "sim_nao";
}
