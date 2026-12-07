import { z } from "zod";
// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { SITUACOES_TAREFA } from "../filtros.ts";
import {
  ESTAGIO_EMPRESA,
  ORIGEM_CONSENTIMENTO,
  ORIGENS_PREMISSA,
  PAPEL_CONTATO,
  QUALIDADE_EMAIL,
  SEGMENTO_EMPRESA,
  STATUS_PROPOSTAS,
} from "../rotulos.ts";

/**
 * Os parâmetros que as ferramentas do MCP aceitam.
 *
 * Ficam separados do registro das ferramentas por dois motivos: o teste de
 * unidade importa só isto, sem subir Supabase nenhum, e o limite de linhas
 * vale igual em toda ferramenta, em vez de ser repetido treze vezes.
 */

/** Quantas linhas uma lista devolve quando o Claude não pede um número. */
export const LIMITE_PADRAO = 20;

/** Teto por chamada. Acima disso a resposta vira ruído e estoura o contexto. */
export const LIMITE_MAXIMO = 100;

export const limite = z
  .number()
  .int()
  .min(1)
  .max(LIMITE_MAXIMO)
  .default(LIMITE_PADRAO)
  .describe(
    `Quantas linhas trazer. Padrão ${LIMITE_PADRAO}, máximo ${LIMITE_MAXIMO}.`,
  );

/**
 * Id solto, sem exigir versão de UUID: os ids vêm das próprias ferramentas e
 * recusar por causa de um dígito de versão só atrapalharia.
 */
const PADRAO_ID =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export const id = z
  .string()
  .trim()
  .regex(PADRAO_ID, "Informe o id que veio de outra ferramenta.");

export const busca = z
  .string()
  .trim()
  .min(1, "Escreva o que procurar.")
  .max(120)
  .describe("Parte do nome. Não diferencia maiúscula de minúscula.");

/* ------------------------------------------------------- Por ferramenta */

export const buscarEmpresasParams = z.object({
  texto: busca.optional().describe("Parte do nome ou do CNPJ da empresa."),
  limite,
});

export const verEmpresaParams = z.object({
  id: id.describe("Id da empresa, como veio de buscar_empresas."),
});

export const buscarContatosParams = z.object({
  texto: busca
    .optional()
    .describe("Parte do nome, do e-mail ou do nome da empresa."),
  limite,
});

export const verContatoParams = z.object({
  id: id.describe("Id do contato, como veio de buscar_contatos."),
});

export const listarNegociosParams = z.object({
  funil: id.optional().describe("Id do funil, como veio de listar_funis."),
  etapa: id.optional().describe("Id da etapa, como veio de listar_funis."),
  texto: busca
    .optional()
    .describe("Parte do título do negócio, da empresa ou do contato."),
  situacao: z
    .enum(["abertos", "fechados", "todos"])
    .default("abertos")
    .describe("Abertos é o padrão, como na tela de Negócios."),
  limite,
});

export const verNegocioParams = z.object({
  id: id.describe("Id do negócio, como veio de listar_negocios."),
});

export const listarTiposTarefaParams = z.object({
  incluirInativos: z
    .boolean()
    .default(false)
    .describe("Traz também os tipos inativados, que não servem para tarefa nova."),
});

/* Google Tarefas (ADM-76). */

const dia = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use AAAA-MM-DD.");

export const statusGoogleTarefasParams = z.object({});

export const listarTarefasConcluidasParams = z.object({
  desde: dia.optional().describe("Primeiro dia, AAAA-MM-DD, no horário de São Paulo. Padrão: hoje."),
  ate: dia.optional().describe("Último dia, AAAA-MM-DD, inclusive. Padrão: hoje."),
  via: z
    .enum(["app", "claude", "google_tarefas"])
    .optional()
    .describe("Por onde foi concluída: app (na tela), claude (pelo MCP) ou google_tarefas (no Google)."),
  limite,
});

export const pontualidadeTarefasParams = z.object({
  mes: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Use AAAA-MM.")
    .optional()
    .describe("Mês, AAAA-MM. Padrão: o mês corrente em São Paulo."),
});

export const listarTarefasParams = z.object({
  situacao: z
    .array(z.enum(SITUACOES_TAREFA))
    .optional()
    .describe(
      "vencida, hoje ou futura. Sem nada, traz todas as tarefas em aberto.",
    ),
  tipo: z
    .array(z.string().trim().min(1).max(60))
    .optional()
    .describe(
      "Chaves dos tipos de tarefa, como vêm de listar_tipos_tarefa (por exemplo ligacao, reuniao, email).",
    ),
  limite,
});

export const hojeParams = z.object({
  apenasMinhas: z
    .boolean()
    .default(true)
    .describe("Só as tarefas de quem está conectado, como a tela Hoje abre."),
  pessoa: z
    .literal("time")
    .optional()
    .describe(
      'Só aceita "time", e só vale para Super Admin: traz o dia do time inteiro. Omitido, é o dia de quem está conectado. Para olhar o trabalho de uma pessoa específica, use listar_tarefas e listar_negocios, que filtram por responsável.',
    ),
});

export const painelSequenciasParams = z.object({
  limiteDaFila: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20)
    .describe("Quantos itens da fila do dia detalhar. O resumo vem sempre inteiro."),
});

export const listarPropostasParams = z.object({
  status: z
    .array(z.enum(STATUS_PROPOSTAS))
    .optional()
    .describe("Sem nada, traz qualquer status."),
  limite,
});

export const verPropostaParams = z.object({
  id: id.describe("Id da proposta, como veio de listar_propostas."),
});

export const listarSequenciasParams = z.object({
  status: z
    .array(z.enum(["rascunho", "ativa", "pausada"]))
    .optional()
    .describe("Sem nada, traz qualquer status."),
  limite,
});

export const verSequenciaParams = z.object({
  id: id.describe("Id da sequência, como veio de listar_sequencias."),
});


/* ------------------------------------------------- Escrita (etapa 3) */

/**
 * Limite do que cabe numa chamada do MCP, já decodificado. O corpo da
 * requisição na Vercel tem teto de 4,5 MB, e o base64 engorda o arquivo em
 * cerca de um terço. Não é o limite do sistema, que é de 10 MB
 * (TAMANHO_MAXIMO_ANEXO): acima de 3 MB o caminho é em duas etapas.
 */
export const MAXIMO_ANEXO_DIRETO = 3 * 1024 * 1024;

/** Data e hora em São Paulo, como o input datetime-local manda. */
const dataHora = z
  .string()
  .trim()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/,
    "Use o formato 2026-10-18T10:00, no horário de São Paulo.",
  );

const texto = (max: number) => z.string().trim().max(max);

export const listarProdutosParams = z.object({ limite });

export const criarNegocioParams = z.object({
  funil: id.describe("Id do funil, como veio de listar_funis."),
  etapa: id
    .optional()
    .describe("Id da etapa. Sem ela, entra na primeira etapa aberta do funil."),
  titulo: z.string().trim().min(1, "Escreva um título para o negócio.").max(200),
  empresa: id.optional().describe("Id da empresa, como veio de buscar_empresas."),
  contato: id.optional().describe("Id do contato, como veio de buscar_contatos."),
  responsavel: id
    .optional()
    .describe("Id do responsável, como veio de listar_membros. Padrão: você."),
  previsaoFechamento: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato 2026-10-18.")
    .optional(),
  produtos: z
    .array(
      z.object({
        produtoId: id.describe("Id do produto, como veio de listar_produtos."),
        quantidade: z.number().int().min(1).default(1),
      }),
    )
    .max(20)
    .optional(),
  permitirDuplicado: z
    .boolean()
    .default(false)
    .describe(
      "Só use depois que a pessoa confirmar que quer um segundo negócio aberto da mesma empresa neste funil.",
    ),
});

/** O valor de um campo de etapa, como a tela guarda. */
const valorDeCampo = z.object({
  campoId: id.describe("Id do campo, como veio de ver_negocio ou mover_negocio."),
  valor: texto(2000)
    .optional()
    .describe("O valor. Em sim/não use \"sim\" ou \"nao\". Em data use 2026-10-18."),
  valores: z
    .array(texto(200))
    .max(50)
    .optional()
    .describe("Só em campo de seleção múltipla."),
});

export const moverNegocioParams = z.object({
  negocio: id.describe("Id do negócio, como veio de listar_negocios."),
  etapa: id.describe("Id da etapa de destino, como veio de listar_funis."),
  campos: z
    .array(valorDeCampo)
    .max(50)
    .optional()
    .describe("Valores dos campos obrigatórios da etapa de destino, se houver."),
  motivoPerda: id
    .optional()
    .describe("Obrigatório quando a etapa é de perda. Veja listar_motivos_perda."),
  observacaoDaPerda: texto(2000).optional(),
  confirmacao: texto(40)
    .optional()
    .describe(
      "Obrigatório quando a etapa é de Ganho ou de Perdido, porque as duas fecham o negócio. Use \"confirmo\", e só depois que a pessoa confirmar.",
    ),
});

export const preencherCamposParams = z.object({
  negocio: id.describe("Id do negócio."),
  etapa: id
    .optional()
    .describe("Id da etapa dos campos. Sem ela, vale a etapa atual do negócio."),
  campos: z.array(valorDeCampo).min(1).max(50),
});

export const adicionarProdutoParams = z.object({
  negocio: id.describe("Id do negócio."),
  produto: id.describe("Id do produto, como veio de listar_produtos."),
  quantidade: z.number().int().min(1).default(1),
  volumeMensalEstimado: z
    .number()
    .min(0)
    .optional()
    .describe("Só quando o produto tem cobrança em percentual, que incide sobre ele."),
});

export const criarTarefaParams = z.object({
  negocio: id.describe("Id do negócio."),
  tipo: z
    .string()
    .trim()
    .min(1, "Escolha o tipo da tarefa.")
    .max(60)
    .describe(
      "Chave de um tipo de tarefa ativo, como vem de listar_tipos_tarefa. A lista é cadastrada em Configurações.",
    ),
  titulo: z.string().trim().min(1, "Escreva o que precisa ser feito.").max(200),
  venceEm: dataHora.describe("Quando vence, no horário de São Paulo."),
  responsavel: id.optional().describe("Padrão: você."),
  descricao: texto(2000).optional(),
});

export const concluirTarefaParams = z.object({
  tarefa: id.describe("Id da tarefa, como veio de listar_tarefas ou ver_negocio."),
  concluida: z.boolean().default(true).describe("false reabre a tarefa."),
});

export const registrarAnotacaoParams = z.object({
  negocio: id.describe("Id do negócio."),
  texto: z.string().trim().min(1, "Escreva o que você quer registrar.").max(5000),
});

export const anexarArquivoParams = z.object({
  negocio: id.describe("Id do negócio."),
  campo: id
    .optional()
    .describe("Id do campo de anexo da etapa. Sem ele, vale o primeiro da etapa atual."),
  nome: z.string().trim().min(1).max(200).describe("Nome do arquivo, com extensão."),
  tipo: texto(120).optional().describe("Tipo do arquivo, por exemplo application/pdf."),
  conteudo: z.string().min(1).describe("O arquivo em base64."),
});

export const prepararEnvioAnexoParams = z.object({
  negocio: id.describe("Id do negócio."),
  campo: id.optional(),
  nome: z.string().trim().min(1).max(200),
  tipo: texto(120).optional(),
  tamanho: z.number().int().min(1).describe("Tamanho do arquivo em bytes."),
});

export const confirmarEnvioAnexoParams = z.object({
  negocio: id.describe("Id do negócio."),
  campo: id.optional(),
  caminho: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .describe("O caminho devolvido por preparar_envio_anexo."),
  nome: z.string().trim().min(1).max(200),
  tipo: texto(120).optional(),
});

/* ------------------------------------------------- Cadastros (etapa 3) */

const UF = z
  .string()
  .trim()
  .length(2, "A UF tem duas letras.")
  .transform((v) => v.toUpperCase());

export const criarEmpresaParams = z.object({
  nome: z.string().trim().min(1, "Escreva o nome da empresa.").max(200),
  razaoSocial: texto(200).optional(),
  cnpj: texto(20).optional(),
  cidade: texto(120).optional(),
  uf: UF.optional(),
  site: texto(300).optional(),
  segmento: z.enum(Object.keys(SEGMENTO_EMPRESA) as [string, ...string[]]).optional(),
  lote: texto(120).optional(),
  scoreMolpay: z.number().int().min(0).max(100).optional(),
  faixaFaturamento: texto(120).optional(),
  estagio: z
    .enum(Object.keys(ESTAGIO_EMPRESA) as [string, ...string[]])
    .default("lead"),
  descricao: texto(5000).optional(),
  logoUrl: texto(1000)
    .optional()
    .describe(
      "Endereço de uma imagem do logo (PNG, JPG ou WEBP, até 2 MB). O servidor baixa e guarda. Se falhar, a empresa é criada mesmo assim.",
    ),
  logoConteudo: z
    .string()
    .min(1)
    .optional()
    .describe(
      "A imagem do logo em base64 (PNG, JPG ou WEBP, até 2 MB), para quando a imagem veio no chat e não tem endereço público. Aceita o prefixo data:image/...;base64,. Não use junto com logoUrl.",
    ),
  logoTipo: texto(120)
    .optional()
    .describe(
      "Tipo da imagem de logoConteudo, por exemplo image/png. Pode faltar: o servidor descobre pelos bytes.",
    ),
});

export const atualizarEmpresaParams = z.object({
  empresa: id.describe("Id da empresa, como veio de buscar_empresas."),
  nome: texto(200).optional(),
  razaoSocial: texto(200).optional(),
  cnpj: texto(20).optional(),
  cidade: texto(120).optional(),
  uf: UF.optional(),
  site: texto(300).optional(),
  segmento: z.enum(Object.keys(SEGMENTO_EMPRESA) as [string, ...string[]]).optional(),
  lote: texto(120).optional(),
  scoreMolpay: z.number().int().min(0).max(100).optional(),
  faixaFaturamento: texto(120).optional(),
  estagio: z.enum(Object.keys(ESTAGIO_EMPRESA) as [string, ...string[]]).optional(),
  descricao: texto(5000).optional(),
  logoUrl: texto(1000)
    .optional()
    .describe(
      "Endereço de uma imagem do logo (PNG, JPG ou WEBP, até 2 MB). O servidor baixa e guarda, trocando o logo que estiver lá.",
    ),
  logoConteudo: z
    .string()
    .min(1)
    .optional()
    .describe(
      "A imagem do logo em base64 (PNG, JPG ou WEBP, até 2 MB), para quando a imagem veio no chat e não tem endereço público. Aceita o prefixo data:image/...;base64,. Não use junto com logoUrl.",
    ),
  logoTipo: texto(120)
    .optional()
    .describe(
      "Tipo da imagem de logoConteudo, por exemplo image/png. Pode faltar: o servidor descobre pelos bytes.",
    ),
  removerLogo: z
    .boolean()
    .optional()
    .describe("true tira o logo da empresa. Não use junto com logoUrl nem com logoConteudo."),
});

export const criarContatoParams = z.object({
  empresa: id.optional().describe("Id da empresa, como veio de buscar_empresas."),
  nome: z.string().trim().min(1, "Escreva o nome do contato.").max(120),
  sobrenome: texto(120).optional(),
  email: texto(200).optional(),
  cargo: texto(150).optional(),
  telefone: texto(40).optional(),
  papel: z.enum(Object.keys(PAPEL_CONTATO) as [string, ...string[]]),
  qualidadeEmail: z
    .enum(Object.keys(QUALIDADE_EMAIL) as [string, ...string[]])
    .default("nao_avaliado"),
  origemConsentimento: z.enum(
    Object.keys(ORIGEM_CONSENTIMENTO) as [string, ...string[]],
  ),
});

/* --------------------------------------------------------------- Listas */

/**
 * Os valores de segmento, lote e qualidade são os mesmos da tela, e mudam com
 * o banco. Por isso a descrição manda buscar em vez de listar: lista fixa
 * aqui envelhece calada, e o Claude passaria a mandar valor que não existe.
 */
const criteriosDaLista = {
  segmentos: z
    .array(z.enum(Object.keys(SEGMENTO_EMPRESA) as [string, ...string[]]))
    .optional()
    .describe(
      `Segmentos da empresa. Entra quem bate em algum. Valores: ${Object.keys(SEGMENTO_EMPRESA).join(", ")}.`,
    ),
  lotes: z
    .array(texto(120))
    .optional()
    .describe(
      "Lotes de importação da empresa. Entra quem bate em algum. Os lotes que existem vêm de listar_listas, no campo lotesDisponiveis.",
    ),
  qualidades: z
    .array(z.enum(Object.keys(QUALIDADE_EMAIL) as [string, ...string[]]))
    .optional()
    .describe(
      `Qualidade do e-mail do contato. Entra quem bate em alguma. Valores: ${Object.keys(QUALIDADE_EMAIL).join(", ")}.`,
    ),
  scoreMinimo: z
    .number()
    .int()
    .min(0)
    .max(100)
    .nullish()
    .describe("Score molPay mínimo da empresa, de 0 a 100. Sem ele, não filtra por score."),
};

export const listarListasParams = z.object({
  busca: texto(120).optional().describe("Texto no nome da lista."),
  status: z
    .enum(["ativas", "inativas", "todas"])
    .default("ativas")
    .describe("Sem nada, traz só as que estão em circulação."),
  limite,
});

export const verListaParams = z.object({
  id: id.describe("Id da lista, como veio de listar_listas."),
  amostra: z
    .number()
    .int()
    .min(0)
    .max(50)
    .default(10)
    .describe("Quantos membros mostrar como amostra. A contagem total vem sempre."),
});

export const criarListaParams = z.object({
  nome: z.string().trim().min(1, "Dê um nome para a lista.").max(200),
  teste: z
    .boolean()
    .default(false)
    .describe(
      "Lista de teste: só contatos à mão, sem critério, e na sequência cada dia de espera vira 15 minutos. Use só para testar, nunca com prospect de verdade.",
    ),
  ...criteriosDaLista,
  contatos: z
    .array(id)
    .optional()
    .describe(
      "Ids de contatos para entrar à mão, mesmo sem bater nos critérios. Vêm de buscar_contatos.",
    ),
});

export const editarListaParams = z.object({
  lista: id.describe("Id da lista, como veio de listar_listas."),
  nome: texto(200).optional(),
  teste: z.boolean().optional(),
  ...criteriosDaLista,
  adicionarContatos: z
    .array(id)
    .optional()
    .describe("Ids de contatos para incluir à mão."),
  removerContatos: z
    .array(id)
    .optional()
    .describe("Ids de contatos para tirar dos ajustes à mão, voltando a valer só o critério."),
});

export const listaPorIdParams = z.object({
  lista: id.describe("Id da lista, como veio de listar_listas."),
});

/* ------------------------------------------- Premissas e RAP molPay */

/**
 * As cinco premissas de TPV, do jeito da SIMULAÇÃO: o que não vier usa o
 * valor gravado no negócio e, na falta dele, o padrão da política da linha.
 * Mandar zero NÃO é o mesmo que não mandar.
 */
const premissasDeTpv = {
  revendasCarteira: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Quantas revendas o cliente tem na carteira."),
  ticketMedioMensal: z
    .number()
    .min(0)
    .optional()
    .describe("Quanto cada revenda compra por mês, em reais."),
  pctSplitado: z
    .number()
    .min(0)
    .max(100)
    .optional()
    .describe("Quanto do volume passa pelo split, em percentual. Sem isto, vale o padrão da linha."),
  pctAdesao: z
    .number()
    .min(0)
    .max(100)
    .optional()
    .describe("Quanto da carteira deve aderir. Sem isto, vale o padrão da linha."),
  mesesRampa: z
    .number()
    .int()
    .min(1)
    .max(12)
    .optional()
    .describe("Em quantos meses a adesão chega ao total. Sem isto, vale o padrão da linha."),
};

/**
 * As mesmas cinco, do jeito da GRAVAÇÃO: aqui `null` é diferente de ausente.
 *
 *   - ausente: mantém o que já está gravado;
 *   - null: limpa o campo, que volta a valer o padrão da política;
 *   - número: é este valor.
 *
 * Sem essa diferença, o dossiê apagaria o % splitado que alguém informou à
 * mão só por não mandá-lo (30/10/2026).
 */
const premissasParaGravar = {
  revendasCarteira: z
    .number()
    .int()
    .min(0)
    .nullish()
    .describe("Quantas revendas o cliente tem na carteira. null limpa o campo."),
  ticketMedioMensal: z
    .number()
    .min(0)
    .nullish()
    .describe("Quanto cada revenda compra por mês, em reais. null limpa o campo."),
  pctSplitado: z
    .number()
    .min(0)
    .max(100)
    .nullish()
    .describe(
      "Quanto do volume passa pelo split, em percentual. Não mande para manter o que está gravado; null limpa e volta ao padrão da linha.",
    ),
  pctAdesao: z
    .number()
    .min(0)
    .max(100)
    .nullish()
    .describe(
      "Quanto da carteira deve aderir. Não mande para manter o que está gravado; null limpa e volta ao padrão da linha.",
    ),
  mesesRampa: z
    .number()
    .int()
    .min(1)
    .max(12)
    .nullish()
    .describe(
      "Em quantos meses a adesão chega ao total. Não mande para manter o que está gravado; null limpa e volta ao padrão da linha.",
    ),
};

export const simularRapParams = z.object({
  negocio: id.describe("Id do negócio."),
  ...premissasDeTpv,
});

export const atualizarPremissasParams = z.object({
  negocio: id.describe("Id do negócio."),
  ...premissasParaGravar,
  origem: z
    .enum(ORIGENS_PREMISSA)
    .describe(
      "De onde veio o número: informado (o cliente disse), dossie (saiu do dossiê da empresa) ou estimado (o comercial estimou).",
    ),
  observacao: texto(2000)
    .nullish()
    .describe(
      "O que explica o número: a conta que você fez, as fontes e a data. É aqui que o dossiê escreve de onde tirou as revendas e o faturamento.",
    ),
});
