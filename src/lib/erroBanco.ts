/**
 * Mensagem de erro do banco para a tela.
 *
 * As travas do funil de negócios são gatilhos que já levantam a mensagem
 * pronta em português ("A etapa precisa estar vazia para ser inativada."),
 * então o melhor que a tela faz é repetir o que o banco disse. Para os erros
 * que o Postgres descreve em inglês, traduzimos pelo nome da restrição.
 */

const GENERICO = "Não foi possível salvar. Tente de novo em instantes.";

/** Restrições com mensagem própria, por nome. */
const POR_RESTRICAO: Record<string, string> = {
  negocios_empresa_ou_contato: "Informe a empresa ou o contato do negócio.",
  negocios_titulo_check: "Escreva um título para o negócio.",
  negocios_valor_setup_check: "O valor de setup não pode ser negativo.",
  negocios_valor_mensal_check: "O valor mensal não pode ser negativo.",
  negocio_produtos_quantidade_check: "A quantidade precisa ser maior que zero.",
  negocio_produtos_valor_setup_check: "O valor de setup não pode ser negativo.",
  negocio_produtos_valor_mensal_check: "O valor mensal não pode ser negativo.",
  produtos_valor_setup_check: "O valor de setup não pode ser negativo.",
  produtos_valor_mensal_check: "O valor mensal não pode ser negativo.",
  produtos_nome_key: "Já existe um produto com esse nome.",
  linhas_negocio_nome_key: "Já existe uma linha de negócio com esse nome.",
  produto_cobrancas_valor_check: "O valor da cobrança não pode ser negativo.",
  produto_cobrancas_percentual_mensal:
    "Cobrança em percentual é sempre mensal.",
  produto_cobrancas_percentual_max: "O percentual não pode passar de 100%.",
  produto_cobrancas_unidade:
    'Escreva a unidade da cobrança, por exemplo "loja" ou "usuário".',
  produto_cobrancas_forma_check: "Escolha como o produto cobra.",
  produto_cobrancas_frequencia_check: "Escolha a frequência da cobrança.",
  negocio_cobrancas_valor_check: "O valor da cobrança não pode ser negativo.",
  negocio_cobrancas_percentual_mensal:
    "Cobrança em percentual é sempre mensal.",
  negocio_cobrancas_percentual_max: "O percentual não pode passar de 100%.",
  negocio_cobrancas_volume_mensal_estimado_check:
    "O volume mensal estimado não pode ser negativo.",
  negocio_cobrancas_quantidade_check: "A quantidade não pode ser negativa.",
  motivos_perda_nome_key: "Já existe um motivo com esse nome.",
  tarefa_tipos_nome_key: "Já existe um tipo de tarefa com esse nome.",
  tarefa_tipos_chave_key: "Já existe um tipo de tarefa com esse nome.",
  funis_nome_key: "Já existe um funil com esse nome.",
  funil_etapas_funil_id_nome_key: "Este funil já tem uma etapa com esse nome.",
  funil_etapas_natureza_check: "Escolha uma natureza válida para a etapa.",
  perfis_nome_key: "Já existe um perfil com esse nome.",
  perfil_permissoes_nivel_check: "Escolha um nível válido para cada área.",
  perfil_permissoes_area_check: "Essa área não existe no sistema.",
};

interface ErroDoBanco {
  code?: string;
  message?: string;
  details?: string;
}

export function mensagemDoBanco(erro: unknown, padrao = GENERICO): string {
  if (!erro || typeof erro !== "object") return padrao;
  const { code, message, details } = erro as ErroDoBanco;

  // P0001 é `raise exception` dos nossos gatilhos: a mensagem já está pronta
  // e em português, e é mais útil que qualquer texto que a tela inventasse.
  if (code === "P0001" && message) return message;

  // Violação de restrição: o nome aparece na mensagem ou nos detalhes.
  if (code === "23514" || code === "23505") {
    const texto = `${message ?? ""} ${details ?? ""}`;
    for (const [nome, recado] of Object.entries(POR_RESTRICAO)) {
      if (texto.includes(nome)) return recado;
    }
  }

  /*
    Sem permissão. Desde a ADM-64 isto é a regra de linha dizendo que o perfil
    da pessoa não edita esta área, e a frase precisa dizer isso: "só quem é
    admin" deixou de existir como conceito, e mandaria a pessoa pedir um papel
    que não há mais. O recado é curto de propósito; quem resolve é o Super
    Admin, e a tela já esconde o botão de quem não edita.
  */
  if (code === "42501" || code === "PGRST116") {
    return "Você não tem permissão para alterar isto. Fale com quem administra o sistema.";
  }

  return padrao;
}
