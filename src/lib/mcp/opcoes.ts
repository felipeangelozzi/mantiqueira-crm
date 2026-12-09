/**
 * Como o servidor MCP se apresenta e o que ele aceita.
 *
 * Fica separado de `servidor.ts` porque lá dentro moram o `mcp-handler` e o
 * Supabase, e isto aqui é só texto e número: assim o teste de unidade alcança
 * as opções sem subir nada.
 */

// Com a extensão, o mesmo import serve ao Next e ao `node --test`.
import { resumoDaVersao, versaoAtual } from "../versao.ts";

export const NOME = "crm-mantiqueira";

/**
 * A versão do sistema, a mesma que a etiqueta da barra lateral mostra. Antes
 * era um número escrito à mão aqui, que envelhecia sozinho; agora sai do
 * package.json, no build.
 */
export const VERSAO = versaoAtual().versao;

/**
 * Quantos `subscriptions/listen` o servidor aceita ao mesmo tempo.
 *
 * Zero, de propósito. Cada inscrição abre um fluxo SSE que fica aberto
 * esperando mudança, e na Vercel um fluxo aberto segura a função até o limite
 * de 300 segundos: foram 7 execuções estouradas no primeiro dia de uso, todas
 * em `/mcp`. Este servidor não tem recurso que mude e precise avisar o
 * cliente, então não há o que escutar. Com zero, o `mcp-handler` recusa a
 * inscrição dentro da própria resposta, sem abrir fluxo nenhum, e a chamada
 * termina em milissegundos como as outras.
 */
export const MAXIMO_DE_INSCRICOES = 0;

export const INSTRUCOES = [
  "O CRM Mantiqueira é o CRM da Mantiqueira Estética Tech, que gera e qualifica oportunidades de venda de equipamentos estéticos Cromatic para clínicas. A Mantiqueira encontra e aquece a clínica; a Cromatic faz a proposta, fecha e entrega.",
  "O trabalho segue o funil Prospecção Instagram: Raspada, Seguindo, Aquecendo (curtir e comentar por 5 a 7 dias), Direct enviado, Respondeu, Ligação, Simulação (parcela pelo WhatsApp), Pré-análise de crédito, Demonstração, e daí Ganho (clínica passada à Cromatic) ou Descartada (perda, com motivo).",
  "Cada clínica tem score de 0 a 100 (capacidade de pagar 40, demanda 30, bairro 20, contato 10) e grupo A, B ou C. Comece sempre pelo grupo A. Clínica com dívida ativa nunca é grupo A. Grupo provisório quer dizer que a capacidade de pagar ainda não entrou na conta.",
  "Você consulta e também escreve: criar empresa (com logo) e contato, atualizar empresa, criar negócio e tarefa, mover de etapa, preencher campos da etapa, concluir tarefa, registrar anotação, anexar arquivo e cuidar das listas de prospecção (criar, editar, inativar e reativar).",
  "Lista sem critério nenhum resolve só os contatos postos à mão — nunca a base inteira. Antes de ligar uma lista a uma sequência, confira a contagem de contatos que as ferramentas de lista devolvem.",
  "Fica de fora, e não existe ferramenta para isso: excluir qualquer coisa, raspar e importar clínicas, ativar sequência, disparar e-mail e tudo que é configuração (funis, etapas, campos, produtos, usuários e aparelhos). Isso continua só nas telas.",
  "Antes de criar, procure se já existe: buscar_empresas, buscar_contatos e listar_negocios. Criar repetido é o erro mais caro aqui, porque ninguém apaga depois.",
  "Nunca invente id. Os ids vêm de listar_funis (funis e etapas), listar_produtos, listar_membros e listar_motivos_perda.",
  "Mover para etapa de Ganho ou de Perdido fecha o negócio. Confirme com a pessoa antes, e em Perdido informe o motivo.",
  "Você entra como a pessoa que autorizou a conexão e enxerga e escreve exatamente o que ela enxergaria e escreveria nas telas. Tudo que você gravar fica no histórico em nome dela, com a marca via Claude.",
  "Os tipos de tarefa são cadastrados em Configurações: consulte listar_tipos_tarefa e use a chave de um tipo ativo em criar_tarefa (por exemplo seguir_instagram, interagir, direct, whatsapp, ligacao, simulacao). Quem tem o Google Tarefas conectado vê as próprias tarefas numa lista Mantiqueira do Google: o que você cria ou conclui por aqui chega ao Google em segundos, e o que a pessoa conclui no Google volta em até 2 minutos como concluído 'via Google Tarefas' (status_google_tarefas, listar_tarefas_concluidas, pontualidade_tarefas). O logo da empresa entra de dois jeitos: por endereço de imagem, que o servidor baixa, ou pela imagem em si, em base64, quando ela veio no chat e não tem endereço público.",
  "O calendário de mídias planeja o Instagram da Mantiqueira (e outros canais que forem cadastrados): pautas com canal, formato, pilar de conteúdo, data e etapa do kanban de produção (Ideia, Roteiro, Design, Revisão, Agendado, Publicado). Use listar_canais_e_pilares, listar_pautas, ver_pauta, criar_pauta, atualizar_pauta, ritmo_midias e planejar_midias. Planejar cria em lote: chame primeiro sem confirmar, mostre quantas nasceriam e só confirme quando a pessoa disser sim. Inativar pauta e configurar canais, pilares e ritmo ficam só na tela.",
  "O placar_prospeccao mostra o placar do dia no estilo Receita Previsível (seguidas, primeiras mensagens, respostas e ligações contra a meta, limitada pelo teto do Instagram), o mês, a conta de trás para frente e a conversão de cada etapa. Meta do mês, ajustes e bloqueios do Instagram ficam só na tela do placar.",
  "Valores em reais já vêm formatados. O valor potencial do negócio e o score são números internos de gestão e nunca devem ir para mensagem à clínica. Contato marcado como descadastrado nunca pode ser sugerido para abordagem.",
].join(" ");

/**
 * As opções que vão para o `createMcpHandler`, a cada requisição.
 *
 * As instruções levam junto o ambiente e o commit: sem isso o Claude não tem
 * como saber se está falando com o HML ou com a produção, e os dois têm
 * dados parecidos e consequências bem diferentes.
 */
export function opcoesDoServidor() {
  const info = versaoAtual();

  return {
    serverInfo: { name: NOME, version: VERSAO },
    instructions: `${INSTRUCOES} Você está falando com o ambiente ${resumoDaVersao(info)}. HML é homologação, com dados de cópia; PROD é o sistema de verdade, com os dados do time.`,
    maxSubscriptions: MAXIMO_DE_INSCRICOES,
  };
}
