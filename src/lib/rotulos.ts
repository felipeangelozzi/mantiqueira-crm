/**
 * Rótulos dos valores do banco. Fonte única de verdade para tudo que a tela
 * mostra a partir de um campo com lista fixa. Ver docs/design/HANDOFF.md,
 * seção "Rótulos dos valores do banco".
 */

export type Tom = "acento" | "sucesso" | "atencao" | "erro" | "neutro";

/* inscricoes.status, mais agendado e enviado, que só existem na fila do dia. */
export type StatusInscricao =
  | "ativa"
  | "pausada"
  | "respondeu"
  | "concluida"
  | "cancelada"
  | "descadastrou"
  | "erro";

export type StatusSelo = StatusInscricao | "agendado" | "enviado";

export const STATUS_INSCRICAO: Record<StatusSelo, { rotulo: string; tom: Tom }> = {
  ativa: { rotulo: "Ativa", tom: "acento" },
  pausada: { rotulo: "Pausada", tom: "atencao" },
  respondeu: { rotulo: "Respondeu", tom: "sucesso" },
  concluida: { rotulo: "Concluída", tom: "neutro" },
  cancelada: { rotulo: "Cancelada", tom: "neutro" },
  descadastrou: { rotulo: "Descadastrou", tom: "erro" },
  erro: { rotulo: "Erro", tom: "erro" },
  agendado: { rotulo: "Agendado", tom: "acento" },
  enviado: { rotulo: "Enviado", tom: "neutro" },
};

/* sequencias.status */
export type StatusSequencia = "rascunho" | "ativa" | "pausada";

export const STATUS_SEQUENCIA: Record<StatusSequencia, { rotulo: string; tom: Tom }> = {
  rascunho: { rotulo: "Rascunho", tom: "neutro" },
  ativa: { rotulo: "Ativa", tom: "acento" },
  pausada: { rotulo: "Pausada", tom: "atencao" },
};

/* sequencia_passos.tipo_envio */
export type TipoEnvioPasso = "novo" | "resposta";

export const TIPO_ENVIO: Record<TipoEnvioPasso, string> = {
  novo: "Novo e-mail",
  resposta: "Resposta ao anterior",
};

/* origem de um contato dentro de uma lista, como lista_membros devolve */
export type OrigemNaLista = "filtro" | "manual";

export const ORIGEM_NA_LISTA: Record<OrigemNaLista, string> = {
  filtro: "Filtro",
  manual: "Manual",
};

/* contatos.qualidade_email */
export type QualidadeEmail =
  | "nominal_validado"
  | "nominal"
  | "generico"
  | "sem_email"
  | "nao_avaliado";

export const QUALIDADE_EMAIL: Record<
  QualidadeEmail,
  { rotulo: string; tom: Tom | "vazio"; comCheck: boolean; significa: string }
> = {
  nominal_validado: {
    rotulo: "Nominal validado",
    tom: "sucesso",
    comCheck: true,
    significa: "caixa de uma pessoa, verificada",
  },
  nominal: {
    rotulo: "Nominal",
    tom: "acento",
    comCheck: false,
    significa: "caixa de uma pessoa, sem verificação",
  },
  generico: {
    rotulo: "Genérico",
    tom: "atencao",
    comCheck: false,
    significa: "contato@, financeiro@, sac@",
  },
  sem_email: {
    rotulo: "Sem e-mail",
    tom: "erro",
    comCheck: false,
    significa: "só telefone ou WhatsApp",
  },
  nao_avaliado: {
    rotulo: "Não avaliado",
    tom: "vazio",
    comCheck: false,
    significa: "ainda sem classificação",
  },
};

/* contatos.papel */
export type PapelContato = "fornecedor" | "revenda";

export const PAPEL_CONTATO: Record<PapelContato, string> = {
  fornecedor: "Fornecedor",
  revenda: "Revenda",
};

/* contatos.origem_consentimento */
export type OrigemConsentimento =
  | "formulario"
  | "cliente_molpay"
  | "evento"
  | "resposta_1a1"
  | "prospeccao_b2b";

export const ORIGEM_CONSENTIMENTO: Record<OrigemConsentimento, string> = {
  formulario: "Formulário do site",
  cliente_molpay: "Cliente",
  evento: "Evento",
  resposta_1a1: "Resposta 1:1",
  prospeccao_b2b: "Prospecção B2B",
};

/* empresas.segmento */
export type SegmentoEmpresa =
  | "clinica_estetica"
  | "harmonizacao"
  | "depilacao_laser"
  | "estetica_corporal"
  | "micropigmentacao"
  | "dermatologia"
  | "spa"
  | "outro";

/** Tipos de clínica. A trava do banco é `empresas_segmento_check`. */
export const SEGMENTO_EMPRESA: Record<SegmentoEmpresa, string> = {
  clinica_estetica: "Clínica de estética",
  harmonizacao: "Harmonização facial",
  depilacao_laser: "Depilação a laser",
  estetica_corporal: "Estética corporal",
  micropigmentacao: "Micropigmentação",
  dermatologia: "Dermatologia",
  spa: "Spa",
  outro: "Outro",
};

/* empresas.estagio */
export type EstagioEmpresa =
  | "lead"
  | "qualificado"
  | "oportunidade"
  | "cliente"
  | "perdido";

export const ESTAGIO_EMPRESA: Record<EstagioEmpresa, { rotulo: string; tom: Tom }> = {
  lead: { rotulo: "Lead", tom: "neutro" },
  qualificado: { rotulo: "Qualificado", tom: "acento" },
  oportunidade: { rotulo: "Oportunidade", tom: "acento" },
  cliente: { rotulo: "Cliente", tom: "sucesso" },
  perdido: { rotulo: "Perdido", tom: "erro" },
};

/**
 * `atividades.tipo`, a parte que o sistema registra sozinho.
 *
 * Desde 19/11/2026 os TIPOS DE TAREFA saíram daqui: eles são linhas de
 * `tarefa_tipos`, que a pessoa cadastra, e quem resolve o nome e o ícone de
 * um deles é `src/lib/tiposTarefa.ts` com os tipos carregados do banco. O que
 * sobrou neste mapa são os quatro registros do sistema, que não são tipo de
 * tarefa e nunca aparecem no seletor de tarefa nova:
 *
 * - `resposta` e `formulario` nascem do motor de envios e do site;
 * - `nota` é a anotação, que registra o que já aconteceu;
 * - `tarefa` é histórico, de antes de os tipos existirem.
 *
 * Quem lê um `atividades.tipo` qualquer usa `rotuloDe(TIPO_ATIVIDADE, ...)`
 * para estes quatro e cai nos tipos do banco para o resto.
 */
export type TipoAtividade = "resposta" | "formulario" | "nota" | "tarefa";

export const TIPO_ATIVIDADE: Record<TipoAtividade, string> = {
  resposta: "Resposta",
  formulario: "Formulário",
  nota: "Nota",
  tarefa: "Tarefa",
};

export function ehRegistroDoSistema(
  valor: string | null | undefined,
): valor is TipoAtividade {
  return !!valor && valor in TIPO_ATIVIDADE;
}

/**
 * Situação de uma tarefa aberta, como a lista e a tela Hoje mostram. Vem das
 * colunas `vencida` e `hoje` de `vw_tarefas_abertas`, que o banco calcula no
 * fuso de São Paulo.
 */
export type SituacaoTarefa = "vencida" | "hoje" | "futura";

export const SITUACAO_TAREFA: Record<SituacaoTarefa, { rotulo: string; tom: Tom }> = {
  vencida: { rotulo: "Vencida", tom: "erro" },
  hoje: { rotulo: "Hoje", tom: "atencao" },
  futura: { rotulo: "Futura", tom: "neutro" },
};

export function situacaoDaTarefa(tarefa: {
  vencida?: boolean | null;
  hoje?: boolean | null;
}): SituacaoTarefa {
  if (tarefa.vencida) return "vencida";
  if (tarefa.hoje) return "hoje";
  return "futura";
}

/* --------------------------------------------------------- etapa_campos */

/**
 * Os 13 tipos de campo de etapa. A lista é fechada e fixa no código: quem
 * cria campo escolhe um destes (discovery ADM-33, seção 3).
 */
export const TIPOS_DE_CAMPO = [
  "texto_curto",
  "texto_longo",
  "email",
  "telefone",
  "cpf_cnpj",
  "numero",
  "moeda",
  "data",
  "data_hora",
  "lista",
  "multipla",
  "sim_nao",
  "anexo",
] as const;
export type TipoDeCampo = (typeof TIPOS_DE_CAMPO)[number];

export const TIPO_DE_CAMPO: Record<TipoDeCampo, string> = {
  texto_curto: "Texto curto",
  texto_longo: "Texto longo",
  email: "E-mail",
  telefone: "Telefone",
  cpf_cnpj: "CPF/CNPJ",
  numero: "Número",
  moeda: "Moeda",
  data: "Data",
  data_hora: "Data e hora",
  lista: "Lista de opções",
  multipla: "Seleção múltipla",
  sim_nao: "Sim/Não",
  anexo: "Anexo",
};

/**
 * Os 4 grupos do construtor de campos. Poucas opções por decisão, como manda
 * a lei de Hick (discovery, seção 8).
 */
export const GRUPOS_DE_CAMPO: { titulo: string; tipos: readonly TipoDeCampo[] }[] = [
  { titulo: "Texto", tipos: ["texto_curto", "texto_longo", "email", "telefone", "cpf_cnpj"] },
  { titulo: "Números e datas", tipos: ["numero", "moeda", "data", "data_hora"] },
  { titulo: "Escolhas", tipos: ["lista", "multipla", "sim_nao"] },
  { titulo: "Arquivo", tipos: ["anexo"] },
];

export function ehTipoDeCampo(valor: string | null | undefined): valor is TipoDeCampo {
  return !!valor && (TIPOS_DE_CAMPO as readonly string[]).includes(valor);
}

/** Só estes dois guardam opções, e exigem pelo menos uma. */
export function exigeOpcoes(tipo: string | null | undefined): boolean {
  return tipo === "lista" || tipo === "multipla";
}

/* funil_etapas.natureza */
export type NaturezaEtapa =
  | "novo"
  | "andamento"
  | "finalizado"
  | "cancelado"
  | "congelado"
  | "ganho"
  | "perdido";

export const NATUREZA_ETAPA: Record<NaturezaEtapa, { rotulo: string; tom: Tom }> = {
  novo: { rotulo: "Novo", tom: "neutro" },
  andamento: { rotulo: "Em andamento", tom: "acento" },
  finalizado: { rotulo: "Finalizado", tom: "neutro" },
  cancelado: { rotulo: "Cancelado", tom: "neutro" },
  congelado: { rotulo: "Congelado", tom: "atencao" },
  ganho: { rotulo: "Ganho", tom: "sucesso" },
  perdido: { rotulo: "Perdido", tom: "erro" },
};

/**
 * Naturezas que fecham o negócio. Negócio aberto é o que não está em nenhuma
 * delas, mesma regra da coluna `aberto` de `vw_negocios_lista`.
 */
export const NATUREZAS_FECHADAS: readonly NaturezaEtapa[] = [
  "finalizado",
  "cancelado",
  "ganho",
  "perdido",
];

/** Negócio aberto: o alerta "sem tarefa" e os totais do funil usam isto. */
export function negocioAberto(natureza: string | null | undefined): boolean {
  if (!natureza) return true;
  return !NATUREZAS_FECHADAS.includes(natureza as NaturezaEtapa);
}

export function tomDaNatureza(natureza: string | null | undefined): Tom {
  if (natureza && natureza in NATUREZA_ETAPA) {
    return NATUREZA_ETAPA[natureza as NaturezaEtapa].tom;
  }
  return "neutro";
}

/* ------------------------------------------- Valores do negócio */

/**
 * Como os valores do negócio se chamam na tela. No banco as colunas de soma
 * continuam `valor_setup`, `valor_mensal` e `valor_anual`: o nome mudou só na
 * interface (ADM-39).
 *
 * "Setup" virou "Único" para combinar com o "Pagamento único" da proposta.
 *
 * O indicador se chamou Faturamento Anual Potencial (FAP) até 30/10/2026,
 * quando virou Receita Anual Potencial (RAP), na tela E no banco: "fap" tem
 * duplo sentido em inglês. A conta não mudou. As colunas são `negocios.rap`,
 * `rap_cliente`, `rap_adquirente` e `propostas.rap`.
 *
 * A RAP é feminina: "a RAP", "RAP prevista".
 */
export const ROTULO_VALOR = {
  unico: "Único",
  mensal: "Mensal",
  anual: "Anual",
  rap: "Valor potencial",
  rapCliente: "Valor potencial",
  rapAdquirente: "Comissão",
} as const;

/** Em espaço curto (coluna de tabela, cartão) o indicador vira sigla. */
export const SIGLA_RAP = "Potencial";

/** Dica que acompanha a sigla, para ninguém precisar decorar a conta. */
export const DICA_RAP =
  "Valor potencial: a soma dos equipamentos do negócio, pelo preço do catálogo";

/**
 * O texto longo da RAP, que era um parágrafo solto no detalhe do negócio e
 * passou a abrir pelo botão "i" (ADM-74). Mora aqui porque é o mesmo texto em
 * toda tela que mostra a RAP, e texto repetido na tela vira duas versões na
 * primeira correção.
 */
export const EXPLICACAO_RAP = {
  padrao:
    "O valor potencial soma os equipamentos do negócio pelo preço do catálogo, com o desconto que você der em cada um. É um número interno: não vai para a clínica.",
} as const;

/* --------------------------------------------- Cobranças dos produtos */

/**
 * produto_cobrancas.forma e negocio_cobrancas.forma: como o produto cobra.
 * Lista fechada, igual à trava do banco (ADM-39).
 */
export const FORMAS_COBRANCA = ["fixo", "percentual", "por_unidade"] as const;
export type FormaCobranca = (typeof FORMAS_COBRANCA)[number];

export const FORMA_COBRANCA: Record<FormaCobranca, string> = {
  fixo: "Valor fixo",
  percentual: "Percentual",
  por_unidade: "Por unidade",
};

/** produto_cobrancas.frequencia e negocio_cobrancas.frequencia. */
export const FREQUENCIAS_COBRANCA = ["unica", "mensal", "anual"] as const;
export type FrequenciaCobranca = (typeof FREQUENCIAS_COBRANCA)[number];

export const FREQUENCIA_COBRANCA: Record<FrequenciaCobranca, string> = {
  unica: "Única",
  mensal: "Mensal",
  anual: "Anual",
};

/**
 * produto_cobrancas.faixa, negocio_cobrancas.faixa e proposta_cobrancas.faixa:
 * em que faixa da política molPay a cobrança vale (30/10/2026).
 *
 * `todas` é a cobrança de sempre, que passa a valer quando o piloto acaba.
 * `escala` só entra quando o cliente chega à faixa Escala, e por isso NÃO
 * soma no total mensal da proposta: o banco a exclui em
 * `recalcular_totais_proposta`.
 */
export const FAIXAS_COBRANCA = ["todas", "escala"] as const;
export type FaixaCobranca = (typeof FAIXAS_COBRANCA)[number];

export const FAIXA_COBRANCA: Record<FaixaCobranca, string> = {
  todas: "Fora do piloto",
  escala: "Só na Escala",
};

export function ehFaixaCobranca(
  valor: string | null | undefined,
): valor is FaixaCobranca {
  return !!valor && (FAIXAS_COBRANCA as readonly string[]).includes(valor);
}

export function ehFormaCobranca(valor: string | null | undefined): valor is FormaCobranca {
  return !!valor && (FORMAS_COBRANCA as readonly string[]).includes(valor);
}

export function ehFrequenciaCobranca(
  valor: string | null | undefined,
): valor is FrequenciaCobranca {
  return !!valor && (FREQUENCIAS_COBRANCA as readonly string[]).includes(valor);
}

/* --------------------------------------------- Política comercial molPay */

/**
 * linhas_negocio.calculo: como a linha calcula a Receita Anual Potencial
 * (30/10/2026). `padrao` é a conta de sempre (únicas + 12 × mensais +
 * anuais); `molpay` usa a política comercial da linha, com piloto, faixas,
 * devolução do setup e comissão do adquirente.
 */
export const CALCULOS_LINHA = ["padrao", "molpay"] as const;
export type CalculoLinha = (typeof CALCULOS_LINHA)[number];

export const CALCULO_LINHA: Record<CalculoLinha, string> = {
  padrao: "Padrão",
  molpay: "Política antiga",
};

export function ehCalculoLinha(
  valor: string | null | undefined,
): valor is CalculoLinha {
  return !!valor && (CALCULOS_LINHA as readonly string[]).includes(valor);
}

/**
 * produtos.papel: o lugar do produto na composição da linha molPay. O
 * Programa de Mercado é `base` e é obrigatório; Marketplace e Contratos são
 * `adicional` dele; o Completo é `pacote` e já traz os três.
 */
export const PAPEIS_PRODUTO = ["base", "adicional", "pacote"] as const;
export type PapelProduto = (typeof PAPEIS_PRODUTO)[number];

export const PAPEL_PRODUTO: Record<PapelProduto, string> = {
  base: "Base",
  adicional: "Adicional",
  pacote: "Pacote",
};

export function ehPapelProduto(
  valor: string | null | undefined,
): valor is PapelProduto {
  return !!valor && (PAPEIS_PRODUTO as readonly string[]).includes(valor);
}

/**
 * A faixa de cada mês na simulação da RAP, como `simular_rap` devolve. Não é
 * coluna de tabela: é o estado do contrato naquele mês.
 */
export const FAIXAS_SIMULACAO = ["piloto", "ativo", "escala"] as const;
export type FaixaSimulacao = (typeof FAIXAS_SIMULACAO)[number];

export const FAIXA_SIMULACAO: Record<FaixaSimulacao, string> = {
  piloto: "Piloto",
  ativo: "Ativo",
  escala: "Escala",
};

/** negocio_premissas.origem: de onde veio o número que alimenta a RAP. */
export const ORIGENS_PREMISSA = ["informado", "dossie", "estimado"] as const;
export type OrigemPremissa = (typeof ORIGENS_PREMISSA)[number];

export const ORIGEM_PREMISSA: Record<OrigemPremissa, string> = {
  informado: "Informado pelo cliente",
  dossie: "Dossiê da empresa",
  estimado: "Estimado pelo comercial",
};

export function ehOrigemPremissa(
  valor: string | null | undefined,
): valor is OrigemPremissa {
  return !!valor && (ORIGENS_PREMISSA as readonly string[]).includes(valor);
}

/* ------------------------------------------------------- Propostas */

/** propostas.status, na ordem do fluxo (ADM-36). */
export const STATUS_PROPOSTAS = [
  "rascunho",
  "aguardando_aprovacao",
  "aprovada",
  "enviada",
  "aceita",
  "recusada",
  "cancelada",
] as const;
export type StatusProposta = (typeof STATUS_PROPOSTAS)[number];

export const STATUS_PROPOSTA: Record<StatusProposta, { rotulo: string; tom: Tom }> = {
  rascunho: { rotulo: "Rascunho", tom: "neutro" },
  aguardando_aprovacao: { rotulo: "Aguardando aprovação", tom: "atencao" },
  aprovada: { rotulo: "Aprovada", tom: "acento" },
  enviada: { rotulo: "Enviada", tom: "acento" },
  aceita: { rotulo: "Aceita", tom: "sucesso" },
  recusada: { rotulo: "Recusada", tom: "erro" },
  cancelada: { rotulo: "Cancelada", tom: "neutro" },
};

/** propostas.formato: o que o PDF leva (ADM-36, seção 3). */
export const FORMATOS_PROPOSTA = ["completa", "simples"] as const;
export type FormatoProposta = (typeof FORMATOS_PROPOSTA)[number];

export const FORMATO_PROPOSTA: Record<FormatoProposta, string> = {
  completa: "Completa",
  simples: "Simples",
};

export function ehStatusProposta(
  valor: string | null | undefined,
): valor is StatusProposta {
  return !!valor && (STATUS_PROPOSTAS as readonly string[]).includes(valor);
}

export function ehFormatoProposta(
  valor: string | null | undefined,
): valor is FormatoProposta {
  return !!valor && (FORMATOS_PROPOSTA as readonly string[]).includes(valor);
}

/* membros.papel */
/**
 * OBSOLETO desde 21/10/2026 (ADM-64). Quem decide o que a pessoa alcança é o
 * perfil (`perfil_permissoes`) e a marca de Super Admin, não mais esta coluna.
 * Ela continua no banco e aqui só para não quebrar dado antigo; nenhum código
 * novo deve ler `papel`. Sai de vez quando a Etapa 2 (ADM-65) terminar.
 */
export type PapelMembro = "admin" | "comercial";

export const PAPEL_MEMBRO: Record<PapelMembro, string> = {
  admin: "Admin",
  comercial: "Comercial",
};

/* ----------------------------------------- A tela Hoje (ADM-66) */

/* recados.tom */
export const TONS_RECADO = ["informativo", "atencao", "comemoracao"] as const;

export type TomRecado = (typeof TONS_RECADO)[number];

export const TOM_RECADO: Record<TomRecado, { rotulo: string; tom: Tom }> = {
  informativo: { rotulo: "Informativo", tom: "acento" },
  atencao: { rotulo: "Atenção", tom: "atencao" },
  comemoracao: { rotulo: "Comemoração", tom: "sucesso" },
};

export function ehTomRecado(valor: string | null | undefined): valor is TomRecado {
  return !!valor && (TONS_RECADO as readonly string[]).includes(valor);
}

/**
 * `vw_negocios_atencao.motivo`: por que o negócio pede atenção.
 *
 * O rótulo é o título do grupo na tela Hoje, e a explicação é a linha de
 * apoio. Um negócio pode estar em mais de um grupo, e é de propósito.
 */
export const MOTIVOS_ATENCAO = ["sem_tarefa", "parado", "fecha_semana"] as const;

export type MotivoAtencao = (typeof MOTIVOS_ATENCAO)[number];

export const MOTIVO_ATENCAO: Record<
  MotivoAtencao,
  { rotulo: string; explica: string; tom: Tom }
> = {
  sem_tarefa: {
    rotulo: "Sem próximo passo",
    explica: "Negócio aberto sem nenhuma tarefa marcada.",
    tom: "atencao",
  },
  parado: {
    rotulo: "Parados na etapa",
    explica: "Passaram do prazo que a etapa aceita.",
    tom: "erro",
  },
  fecha_semana: {
    rotulo: "Fecham esta semana",
    explica: "Previsão de fechamento até o fim da semana.",
    tom: "acento",
  },
};

export function ehMotivoAtencao(
  valor: string | null | undefined,
): valor is MotivoAtencao {
  return !!valor && (MOTIVOS_ATENCAO as readonly string[]).includes(valor);
}

/* ------------------------------------ Visibilidade de funil (ADM-65) */

/**
 * `funis.visibilidade`. Quem alcança o funil, antes de cruzar com o nível da
 * área `negocios`: o acesso final é sempre o menor dos dois.
 */
export const VISIBILIDADES_FUNIL = ["todos", "privado", "pessoas"] as const;

export type VisibilidadeFunil = (typeof VISIBILIDADES_FUNIL)[number];

export const VISIBILIDADE_FUNIL: Record<
  VisibilidadeFunil,
  { rotulo: string; explica: string }
> = {
  todos: {
    rotulo: "Todo mundo",
    explica: "Quem tem acesso a Negócios vê este funil.",
  },
  privado: {
    rotulo: "Só eu",
    explica: "Só o dono do funil e os Super Admins.",
  },
  pessoas: {
    rotulo: "Pessoas específicas",
    explica: "Só quem estiver na lista, no nível que você escolher.",
  },
};

export function ehVisibilidadeFunil(
  valor: string | null | undefined,
): valor is VisibilidadeFunil {
  return !!valor && (VISIBILIDADES_FUNIL as readonly string[]).includes(valor);
}

/* ------------------------------------------- Perfis e acessos (ADM-64) */

/**
 * As áreas do sistema. A chave é fixa e vale no banco, na tela e no MCP; o
 * rótulo é o que a pessoa lê. Mudar uma chave aqui exige migration, porque
 * ela é o valor gravado em `perfil_permissoes.area`.
 *
 * `hoje` e `tarefas` não têm tabela própria: a primeira agrega o trabalho do
 * dia e a segunda é a visão de `atividades` em aberto. Mesmo assim são áreas,
 * porque são telas que a pessoa pode não precisar ver.
 */
export const AREAS = [
  "hoje",
  "negocios",
  "tarefas",
  "empresas",
  "contatos",
  "listas",
  "sequencias",
  "formularios",
  "descadastros",
  "midias",
  "configuracoes",
] as const;

export type Area = (typeof AREAS)[number];

export const AREA: Record<Area, string> = {
  hoje: "Hoje",
  negocios: "Negócios",
  tarefas: "Tarefas",
  empresas: "Empresas",
  contatos: "Contatos",
  listas: "Listas",
  sequencias: "Sequências",
  formularios: "Formulários",
  descadastros: "Descadastros",
  midias: "Mídias",
  configuracoes: "Configurações",
};

export function ehArea(valor: string | null | undefined): valor is Area {
  return !!valor && (AREAS as readonly string[]).includes(valor);
}

/**
 * Os três níveis, do menor para o maior. Não existe "exclui": nada no sistema
 * é apagado, só inativado (BIBLIA.md, seção 3), e inativar é editar.
 */
export const NIVEIS = ["sem_acesso", "visualiza", "edita"] as const;

export type NivelAcesso = (typeof NIVEIS)[number];

export const NIVEL_ACESSO: Record<NivelAcesso, string> = {
  sem_acesso: "Sem acesso",
  visualiza: "Visualiza",
  edita: "Edita",
};

export function ehNivel(valor: string | null | undefined): valor is NivelAcesso {
  return !!valor && (NIVEIS as readonly string[]).includes(valor);
}

/** Lê um rótulo de qualquer mapa sem quebrar com valor novo no banco. */
export function rotuloDe<T extends string>(
  mapa: Record<T, string | { rotulo: string }>,
  valor: string | null | undefined,
  padrao = "",
): string {
  if (!valor) return padrao;
  const item = (mapa as Record<string, string | { rotulo: string }>)[valor];
  if (item == null) return padrao || valor;
  return typeof item === "string" ? item : item.rotulo;
}

/**
 * Agrupa empresas.lote, que é texto livre ("Lote 2 - 138-170km de SJBV"),
 * pelo prefixo "Lote N" usado nos filtros.
 */
export function grupoDoLote(lote: string | null | undefined): string | null {
  if (!lote) return null;
  const achado = /^lote\s*(\d+)/i.exec(lote.trim());
  return achado ? `Lote ${achado[1]}` : null;
}

/** Nome completo de um contato, que no banco vem em dois campos. */
export function nomeCompleto(
  contato: { nome?: string | null; sobrenome?: string | null } | null | undefined,
): string {
  if (!contato) return "";
  return [contato.nome, contato.sobrenome].filter(Boolean).join(" ").trim();
}

/**
 * Os segmentos da clínica (pode ser mais de um, 08/12/2026). Linha antiga, de
 * antes da coluna segmentos, cai no segmento único.
 */
export function segmentosDaEmpresa(e: { segmentos?: string[] | null; segmento?: string | null }): string[] {
  if (e.segmentos && e.segmentos.length) return e.segmentos;
  return e.segmento ? [e.segmento] : [];
}

/** "Clínica de estética, Spa", ou o vazio pedido quando não há nenhum. */
export function textoDosSegmentos(
  e: { segmentos?: string[] | null; segmento?: string | null },
  vazio = "—",
): string {
  const lista = segmentosDaEmpresa(e);
  return lista.length ? lista.map((s) => rotuloDe(SEGMENTO_EMPRESA, s)).join(", ") : vazio;
}

/* ------------------------------------------------ Calendário de mídias */

/** midia_pautas.formato (08/12/2026, discovery calendario-midias). */
export const FORMATOS_MIDIA = ["carrossel", "story", "post", "reels", "video"] as const;
export type FormatoMidia = (typeof FORMATOS_MIDIA)[number];
export const FORMATO_MIDIA: Record<FormatoMidia, string> = {
  carrossel: "Carrossel",
  story: "Story",
  post: "Post",
  reels: "Reels",
  video: "Vídeo",
};

/** midia_pautas.etapa: as colunas do kanban de produção, nesta ordem. */
export const ETAPAS_MIDIA = ["ideia", "roteiro", "design", "revisao", "agendado", "publicado"] as const;
export type EtapaMidia = (typeof ETAPAS_MIDIA)[number];
export const ETAPA_MIDIA: Record<EtapaMidia, string> = {
  ideia: "Ideia",
  roteiro: "Roteiro",
  design: "Design",
  revisao: "Revisão",
  agendado: "Agendado",
  publicado: "Publicado",
};

export function ehFormatoMidia(v: string | null | undefined): v is FormatoMidia {
  return !!v && (FORMATOS_MIDIA as readonly string[]).includes(v);
}
export function ehEtapaMidia(v: string | null | undefined): v is EtapaMidia {
  return !!v && (ETAPAS_MIDIA as readonly string[]).includes(v);
}
