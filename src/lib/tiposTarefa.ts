/**
 * Os tipos de tarefa, que desde 19/11/2026 moram na tabela `tarefa_tipos` e
 * não mais numa lista fechada no código.
 *
 * O que ficou aqui é só o que não depende do banco nem da tela: a forma do
 * tipo, a ordem em que eles aparecem, como um tipo vira rótulo e ícone na
 * tela e as duas grades que o cadastro oferece (ícones e cores). Função pura,
 * como `tarefas.ts`, para ser testada sozinha.
 *
 * Quem lê a tabela é `src/lib/consultas/tiposTarefa.ts` (tela e MCP) e quem
 * escreve é `src/lib/operacoes/tiposTarefa.ts`. A trava final continua sendo
 * o banco: só quem tem `pode_editar_configuracao()` cria e edita, a chave não
 * muda, tipo de sistema não é excluído e tipo com tarefa também não.
 */

// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { TIPO_ATIVIDADE, ehRegistroDoSistema } from "./rotulos.ts";

/** Uma linha de `tarefa_tipos`, como a tela e o MCP a enxergam. */
export interface TipoDeTarefa {
  id: string;
  /** O valor gravado em `atividades.tipo`. O banco gera a partir do nome. */
  chave: string;
  nome: string;
  /** Nome de ícone lucide, em minúsculas e com hífen. */
  icone: string;
  /** Cor em hexadecimal, como `#3B5BFD`. */
  cor: string;
  ordem: number;
  ativo: boolean;
  /** Os sete que nasceram com o sistema. Não dá para excluir. */
  sistema: boolean;
}

/** O que o banco grava quando o cadastro não escolhe ícone. */
export const ICONE_PADRAO = "check-square";

/** O que o banco grava quando o cadastro não escolhe cor. */
export const COR_PADRAO = "#3B5BFD";

/**
 * A ordem dos tipos em toda tela: a ordem escolhida no cadastro e, em caso de
 * empate, o nome. Sem o desempate pelo nome a lista dançaria a cada
 * carregamento, porque o banco não promete ordem dentro do mesmo número.
 */
export function ordenarTiposDeTarefa<T extends { ordem?: number | null; nome?: string | null }>(
  tipos: readonly T[],
): T[] {
  return [...tipos].sort((a, b) => {
    const ordem = (a.ordem ?? 0) - (b.ordem ?? 0);
    if (ordem !== 0) return ordem;
    return (a.nome ?? "").localeCompare(b.nome ?? "", "pt-BR");
  });
}

/**
 * Como um tipo gravado aparece na tela.
 *
 * `conhecido` em `false` quer dizer que a chave não está mais na tabela —
 * alguém excluiu o tipo depois que a tarefa foi criada. Nesse caso a tela
 * mostra a própria chave e o ícone genérico, em vez de esconder a tarefa ou
 * mostrar um rótulo vazio.
 */
export interface TipoNaTela {
  chave: string;
  nome: string;
  icone: string;
  cor: string;
  conhecido: boolean;
}

/** O que a tela mostra para uma chave qualquer, inclusive uma que sumiu. */
export function tipoNaTela(
  tipos: readonly TipoDeTarefa[],
  chave: string | null | undefined,
): TipoNaTela {
  const texto = (chave ?? "").trim();
  const achado = texto ? tipos.find((t) => t.chave === texto) : undefined;

  if (achado) {
    return {
      chave: achado.chave,
      nome: achado.nome,
      icone: achado.icone || ICONE_PADRAO,
      cor: achado.cor || COR_PADRAO,
      conhecido: true,
    };
  }

  /*
    Chave que não está na tabela. São dois casos, e os dois precisam aparecer
    inteiros na tela, porque a linha do tempo não pode perder uma atividade
    por causa de uma mudança em configuração:

    - os quatro registros do sistema (`resposta`, `formulario`, `nota` e o
      histórico `tarefa`), que nunca foram tipo de tarefa e têm rótulo em
      `rotulos.ts`;
    - um tipo que foi excluído depois de a tarefa existir, que mostra a
      própria chave com o ícone genérico.
  */
  return {
    chave: texto,
    nome: ehRegistroDoSistema(texto) ? TIPO_ATIVIDADE[texto] : texto || "Tarefa",
    icone: ICONE_PADRAO,
    cor: COR_PADRAO,
    conhecido: false,
  };
}

/** Só o rótulo, que é o que a tabela, o Excel e o MCP mais pedem. */
export function nomeDoTipo(
  tipos: readonly TipoDeTarefa[],
  chave: string | null | undefined,
): string {
  return tipoNaTela(tipos, chave).nome;
}

/** Mapa de chave para rótulo, para quem já trabalha com `rotuloDe`. */
export function rotulosDosTipos(
  tipos: readonly TipoDeTarefa[],
): Record<string, string> {
  return Object.fromEntries(tipos.map((t) => [t.chave, t.nome]));
}

/** Só os que o seletor de criar e editar tarefa oferece. */
export function tiposAtivos(tipos: readonly TipoDeTarefa[]): TipoDeTarefa[] {
  return tipos.filter((t) => t.ativo);
}

/* ------------------------------------------------------ Grades do cadastro */

/**
 * Os ícones oferecidos no cadastro do tipo.
 *
 * Uma grade curta, e não a biblioteca inteira: são 1.600 ícones no lucide, e
 * escolher entre eles não é trabalho de quem está configurando um CRM (lei de
 * Hick, BIBLIA.md seção 7.2). Estes 24 cobrem o que uma tarefa comercial é.
 *
 * O `rotulo` é o que o leitor de tela anuncia, porque o botão é só o desenho.
 */
export const ICONES_DE_TAREFA: readonly { valor: string; rotulo: string }[] = [
  { valor: "phone", rotulo: "Telefone" },
  { valor: "users", rotulo: "Pessoas" },
  { valor: "mail", rotulo: "E-mail" },
  { valor: "message-circle", rotulo: "Mensagem" },
  { valor: "linkedin", rotulo: "Rede profissional" },
  { valor: "clipboard-list", rotulo: "Lista" },
  { valor: "file-search", rotulo: "Pesquisa" },
  { valor: "map-pin", rotulo: "Local" },
  { valor: "car", rotulo: "Carro" },
  { valor: "video", rotulo: "Vídeo" },
  { valor: "calendar", rotulo: "Calendário" },
  { valor: "calendar-days", rotulo: "Agenda" },
  { valor: "file-text", rotulo: "Documento" },
  { valor: "handshake", rotulo: "Acordo" },
  { valor: "presentation", rotulo: "Apresentação" },
  { valor: "send", rotulo: "Enviar" },
  { valor: "search", rotulo: "Busca" },
  { valor: "wrench", rotulo: "Ferramenta" },
  { valor: "truck", rotulo: "Entrega" },
  { valor: "dollar-sign", rotulo: "Valor" },
  { valor: "file-signature", rotulo: "Assinatura" },
  { valor: "coffee", rotulo: "Café" },
  { valor: "star", rotulo: "Destaque" },
  { valor: "flag", rotulo: "Marco" },
  { valor: "check-square", rotulo: "Tarefa" },
];

/**
 * As cores oferecidas no cadastro do tipo.
 *
 * Paleta curta, pelo mesmo motivo da grade de ícones. Três cuidados, que o
 * PO levantou e valem registro:
 *
 * 1. Nenhuma delas é o verde de `--sucesso`, o âmbar de `--atencao` nem o
 *    vermelho de `--erro`. Essas três são semânticas e só dizem estado
 *    (MARCA.md, Cores): um tipo "Reunião" em verde diria "respondeu" numa
 *    tabela onde verde já significa isso.
 * 2. A cor NUNCA é o único sinal do tipo. Quem identifica é o ícone mais o
 *    nome, sempre os dois na tela; a cor é reforço (MARCA.md, Acessibilidade,
 *    "status nunca só por cor").
 * 3. Todas têm contraste suficiente sobre o fundo escuro, que é o padrão do
 *    Órbita, e sobre o branco do tema claro.
 *
 * A primeira é o padrão do banco. Ela NÃO é o Azul Órbita (`#1F8FFF`), que
 * continua reservado ao acento do sistema: ver a pendência no relatório.
 */
export const CORES_DE_TAREFA: readonly { valor: string; rotulo: string }[] = [
  { valor: "#3B5BFD", rotulo: "Azul" },
  { valor: "#7C5CFF", rotulo: "Violeta" },
  { valor: "#BB33FF", rotulo: "Roxo" },
  { valor: "#D4568C", rotulo: "Magenta" },
  { valor: "#E2673C", rotulo: "Terracota" },
  { valor: "#B07D2B", rotulo: "Mostarda" },
  { valor: "#2FA37A", rotulo: "Verde-musgo" },
  { valor: "#0E9AA7", rotulo: "Turquesa" },
  { valor: "#7588A3", rotulo: "Cinza" },
];

/** Hexadecimal de 6 dígitos, com a tralha, como o banco guarda. */
export function ehCorValida(cor: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(cor.trim());
}

/* --------------------------------------------------------- Validação */

/** O que o formulário manda, antes de virar linha do banco. */
export interface TipoDigitado {
  nome: string;
  icone: string;
  cor: string;
}

export type ValidacaoDeTipo =
  | { ok: false; erro: string }
  | { ok: true; tipo: TipoDigitado };

/**
 * A validação que vale na tela e no servidor. A chave NÃO entra: ela é do
 * banco, que a gera a partir do nome e não deixa mudar depois.
 *
 * O nome repetido não é conferido aqui: quem sabe disso é o índice único do
 * banco, e conferir antes abriria a janela entre a conferência e a gravação.
 */
export function validarTipoDeTarefa(digitado: TipoDigitado): ValidacaoDeTipo {
  const nome = digitado.nome.trim();
  if (!nome) return { ok: false, erro: "Escreva o nome do tipo de tarefa." };
  if (nome.length > 60) {
    return { ok: false, erro: "O nome do tipo de tarefa tem no máximo 60 caracteres." };
  }

  const icone = digitado.icone.trim() || ICONE_PADRAO;
  const cor = digitado.cor.trim() || COR_PADRAO;
  if (!ehCorValida(cor)) return { ok: false, erro: "Escolha uma cor da paleta." };

  return { ok: true, tipo: { nome, icone, cor } };
}
