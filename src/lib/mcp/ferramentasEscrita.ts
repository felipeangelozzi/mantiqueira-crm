import "server-only";
import type { McpServer } from "@modelcontextprotocol/server";
import { obrigatoriosVazios, type CampoDaEtapa, type ValorDigitado } from "@/lib/campos";
import { AREA, TIPO_DE_CAMPO, type Area } from "@/lib/rotulos";
import { buscarPermissoes } from "@/lib/acesso";
import { registrarFalha } from "@/lib/registro";
import { podeEditar } from "@/lib/permissoes";
import { empresaDuplicada } from "@/lib/cadastros";
import {
  buscarNegocio,
  motivosAtivos,
  negociosDaEmpresa,
  negociosDoContato,
  opcoesDeNegocios,
} from "@/lib/consultas/negocios";
import { empresasParecidas } from "@/lib/consultas/empresas";
import { contatoComEmail } from "@/lib/consultas/contatos";
import { camposDaEtapa, valoresDoNegocio } from "@/lib/consultas/campos";
import { produtosParaAdicionar } from "@/lib/consultas/propostas";
import * as negocios from "@/lib/operacoes/negocios";
import {
  etapaEhDePerda,
  etapaEhFechada,
  negocioAbertoRepetido,
  primeiraEtapaAberta,
  problemaDeConfirmacao,
} from "./regras";
import * as campos from "@/lib/operacoes/campos";
import * as tarefas from "@/lib/operacoes/tarefas";
import * as cadastros from "@/lib/operacoes/cadastros";
import * as listas from "@/lib/operacoes/listas";
import { problemaDaListaNoMcp } from "@/lib/listas";
import { buscarLista, previaDaLista } from "@/lib/consultas/listas";
import { FILTROS_PREVIA_PADRAO } from "@/lib/filtros";
import { baixarLogo, logoDoConteudo } from "./logoRemoto";
import type { ConexaoDoMcp } from "./cliente";
import {
  ERRO_CONSULTA,
  data,
  dataHora,
  dinheiro,
  limpar,
  logo,
  naoEncontrado,
  responder,
  responderErro,
  rotulo,
  simNao,
} from "./formato";
import * as p from "./parametros";

/**
 * As ferramentas de escrita do MCP (ADM-52, etapa 3).
 *
 * Nenhuma delas tem regra própria: todas chamam as funções de
 * `src/lib/operacoes`, que são as mesmas que as telas chamam. O que mora aqui
 * é a tradução entre o jeito do Claude (ids soltos, texto) e o jeito da
 * operação, mais o cuidado de buscar antes de criar.
 *
 * Fica de fora, por decisão de 16/10/2026: excluir qualquer coisa, enviar ou
 * aprovar proposta, ativar sequência, disparar e-mail e tudo que é
 * configuração (funis, etapas, campos, produtos, usuários, aparelhos).
 */

const ESCRITA = { readOnlyHint: false, destructiveHint: false } as const;

/** Monta o `ValorDigitado` que as operações esperam, a partir do que veio. */
function valorDigitado(entrada: {
  valor?: string;
  valores?: string[];
}): ValorDigitado {
  if (entrada.valores?.length) return { marcados: entrada.valores };
  return { texto: entrada.valor ?? "" };
}

export function registrarFerramentasDeEscrita(
  server: McpServer,
  conexao: ConexaoDoMcp,
) {
  const { supabase, userId } = conexao;

  /**
   * A permissão conferida ANTES de a operação tentar gravar (ADM-64).
   *
   * Sem isto, escrever numa área sem permissão chegaria ao Claude como um
   * erro cru do Postgres, ou pior: um update que não casa com nenhuma linha
   * pela regra de linha não levanta erro nenhum, e a ferramenta responderia
   * "não encontrado", que é mentira. Aqui a resposta diz o que é.
   *
   * Isto NÃO substitui a policy. A policy continua sendo a trava, e seria
   * ela a barrar se esta checagem falhasse; o que esta função acrescenta é a
   * frase certa, em português, antes de tentar.
   *
   * Uma lista de áreas quer dizer "basta uma": é o caso da anotação, que vai
   * para a linha do tempo do negócio, da empresa e do contato.
   */
  async function exigirEdicao(area: Area | Area[]) {
    const areas = Array.isArray(area) ? area : [area];
    const permissoes = await buscarPermissoes(supabase);
    if (areas.some((a) => podeEditar(permissoes, a))) return null;

    const nomes = areas.map((a) => AREA[a]);
    const onde =
      nomes.length === 1
        ? nomes[0]
        : `${nomes.slice(0, -1).join(", ")} nem ${nomes[nomes.length - 1]}`;

    return responderErro(
      `Seu perfil não edita ${onde}. Peça o acesso a quem administra o sistema.`,
    );
  }

  /**
   * A segunda pergunta, desde a ADM-65: e NESTE funil?
   *
   * A área `negocios` abre a porta; o funil diz em quais negócios. Sem esta
   * checagem, um `update` barrado pela regra de linha não levanta erro
   * nenhum, só não casa com nenhuma linha, e a ferramenta responderia
   * "não encontrado" para quem apenas não alcança o funil.
   *
   * Quem decide continua sendo a policy. O que isto acrescenta é a frase
   * certa, antes de tentar.
   */
  async function exigirEdicaoNoNegocio(negocioId: string) {
    const { data, error } = await supabase.rpc("pode_negocio", {
      p_negocio: negocioId,
      p_nivel: "edita",
    });

    if (error) {
      registrarFalha("pode_negocio", error);
      return responderErro(ERRO_CONSULTA);
    }
    if (data === true) return null;

    return responderErro(
      "Você não tem acesso de edição ao funil deste negócio. Peça o acesso a quem administra o sistema.",
    );
  }

  /** O mesmo, para quando ainda não há negócio: criar entra pelo funil. */
  async function exigirEdicaoNoFunil(funilId: string) {
    const { data, error } = await supabase.rpc("nivel_no_funil", {
      p_funil: funilId,
    });

    if (error) {
      registrarFalha("nivel_no_funil", error);
      return responderErro(ERRO_CONSULTA);
    }
    if (data === "edita") return null;

    return responderErro(
      "Você não tem acesso de edição a este funil. Peça o acesso a quem administra o sistema.",
    );
  }

  /* ------------------------------------------- Consultas de apoio */

  server.registerTool(
    "listar_produtos",
    {
      title: "Listar produtos",
      description:
        "Os produtos ativos do catálogo, com a linha de negócio e o resumo das cobranças. Use os ids daqui em criar_negocio e adicionar_produto_negocio.",
      inputSchema: p.listarProdutosParams,
      annotations: { readOnlyHint: true },
    },
    async ({ limite }) => {
      const produtos = await produtosParaAdicionar(supabase);
      return responder({
        total: produtos.length,
        produtos: produtos.slice(0, limite).map((produto) =>
          limpar({
            id: produto.id,
            nome: produto.nome,
            linha: produto.linhaNome,
            cobrancas: produto.cobrancas,
          }),
        ),
      });
    },
  );

  server.registerTool(
    "listar_membros",
    {
      title: "Listar membros",
      description:
        "As pessoas do time, para escolher o responsável de um negócio ou de uma tarefa.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const opcoes = await opcoesDeNegocios(supabase);
      return responder(
        opcoes.responsaveis.map((membro) => ({
          id: membro.id,
          nome: membro.nome,
          ehVoce: membro.id === userId ? "sim" : "não",
        })),
      );
    },
  );

  server.registerTool(
    "listar_motivos_perda",
    {
      title: "Listar motivos de perda",
      description:
        "Os motivos de perda ativos. Um deles é obrigatório ao mover um negócio para etapa de perda.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const motivos = await motivosAtivos(supabase);
      return responder(motivos.map((m) => ({ id: m.id, nome: m.nome })));
    },
  );

  /* --------------------------------------------------- Criar negócio */

  server.registerTool(
    "criar_negocio",
    {
      title: "Criar negócio",
      description:
        "Cria um negócio no funil. Informe a empresa, o contato, ou os dois. Sem etapa, entra na primeira etapa aberta do funil. Se já existir negócio aberto da mesma empresa no mesmo funil, não cria: devolve o que existe. Mostre esse negócio para a pessoa e só chame de novo com permitirDuplicado quando ela confirmar.",
      inputSchema: p.criarNegocioParams,
      annotations: ESCRITA,
    },
    async (entrada) => {
      const barrado = await exigirEdicao("negocios");
      if (barrado) return barrado;

      const noFunil = await exigirEdicaoNoFunil(entrada.funil);
      if (noFunil) return noFunil;

      if (!entrada.empresa && !entrada.contato) {
        return responderErro("Informe a empresa ou o contato do negócio.");
      }

      if (!entrada.permitirDuplicado) {
        const existente = await negocioAbertoNoFunil(
          supabase,
          entrada.funil,
          entrada.empresa,
          entrada.contato,
        );
        if (existente) {
          return responder({
            criado: "não",
            motivo: `Já existe um negócio aberto desta empresa neste funil: "${existente.titulo}". Quer criar outro mesmo assim?`,
            negocioExistente: resumoCurtoDeNegocio(existente),
          });
        }
      }

      const etapa = await etapaDeDestino(supabase, entrada.funil, entrada.etapa);
      if ("erro" in etapa) return responderErro(etapa.erro);

      const feito = await negocios.criarNegocio(
        {
          titulo: entrada.titulo,
          funilId: entrada.funil,
          etapaId: etapa.id,
          empresaId: entrada.empresa ?? null,
          contatoId: entrada.contato ?? null,
          responsavelId: entrada.responsavel ?? null,
          previsao: entrada.previsaoFechamento ?? null,
          motivoPerdaId: null,
          motivoPerdaObs: null,
          itens: (entrada.produtos ?? []).map((item) => ({
            produtoId: item.produtoId,
            quantidade: item.quantidade,
          })),
        },
        supabase,
      );

      if (feito.erro) return responderErro(feito.erro);

      return responder({
        criado: "sim",
        id: feito.id,
        titulo: entrada.titulo,
        etapa: etapa.nome,
        resumo: `Negócio "${entrada.titulo}" criado na etapa ${etapa.nome}.`,
      });
    },
  );

  /* ---------------------------------------------------- Mover negócio */

  server.registerTool(
    "mover_negocio",
    {
      title: "Mover negócio de etapa",
      description:
        "Move o negócio para outra etapa do funil. Quando a etapa de destino é de perda, o motivo é obrigatório. Se faltar campo obrigatório da etapa, a ferramenta não move e devolve o que falta. Mover para Ganho ou Perdido fecha o negócio, e aí é obrigatório o parâmetro confirmacao, que você só manda depois que a pessoa confirmar.",
      inputSchema: p.moverNegocioParams,
      annotations: { ...ESCRITA, idempotentHint: true },
    },
    async (entrada) => {
      const barrado = await exigirEdicao("negocios");
      if (barrado) return barrado;

      const destino = await etapaPorId(supabase, entrada.etapa);
      if (!destino) return naoEncontrado("Etapa");

      // Ganho e Perdido fecham o negócio: aqui a confirmação é trava, não
      // recado nas instruções (ADM-52, etapa 3).
      const faltaConfirmar = problemaDeConfirmacao(
        destino.natureza,
        destino.nome,
        entrada.confirmacao,
      );
      if (faltaConfirmar) {
        return responder({ movido: "não", motivo: faltaConfirmar });
      }

      if (etapaEhDePerda(destino.natureza) && !entrada.motivoPerda) {
        const motivos = await motivosAtivos(supabase);
        return responder({
          movido: "não",
          motivo: "Esta etapa é de perda e exige o motivo. Informe o motivo da perda.",
          motivosDePerda: motivos.map((m) => ({ id: m.id, nome: m.nome })),
        });
      }

      const daEtapa = await camposDaEtapa(entrada.etapa, supabase);
      const ativos = daEtapa.filter((c) => c.ativo);
      const informados = new Map(
        (entrada.campos ?? []).map((c) => [c.campoId, valorDigitado(c)]),
      );

      // O que já está gravado, somado ao que veio agora: é o que a trava do
      // banco vai enxergar depois do salvamento.
      const gravados = await valoresDoNegocio(entrada.negocio, ativos, supabase);
      const valores: Record<string, ValorDigitado> = { ...gravados.porCampo };
      for (const [campoId, valor] of informados) valores[campoId] = valor;

      const faltando = obrigatoriosVazios(ativos, valores);
      if (faltando.length) {
        return responder({
          movido: "não",
          motivo: `Para entrar em "${destino.nome}" faltam campos obrigatórios: ${faltando
            .map((c) => c.nome)
            .join(", ")}. Preencha e mova de novo.`,
          camposQueFaltam: faltando.map((c) => ({
            id: c.id,
            nome: c.nome,
            tipo: rotulo.tipoDeCampo(c.tipo),
            opcoes: c.opcoes,
          })),
        });
      }

      const paraGravar = ativos.filter((c) => informados.has(c.id));

      const feito = paraGravar.length
        ? await campos.salvarCamposEMover(
            entrada.negocio,
            entrada.etapa,
            paraGravar,
            valores,
            entrada.motivoPerda ?? undefined,
            entrada.observacaoDaPerda ?? undefined,
            supabase,
          )
        : await negocios.moverEtapa(
            entrada.negocio,
            entrada.etapa,
            entrada.motivoPerda ?? undefined,
            entrada.observacaoDaPerda ?? undefined,
            supabase,
          );

      if (feito.erro) return responderErro(feito.erro);

      return responder({
        movido: "sim",
        id: entrada.negocio,
        etapa: destino.nome,
        fechaONegocio: simNao(etapaEhFechada(destino.natureza)),
        resumo: `Negócio movido para ${destino.nome}.`,
      });
    },
  );

  /* ------------------------------------------------- Preencher campos */

  server.registerTool(
    "preencher_campos",
    {
      title: "Preencher campos da etapa",
      description:
        "Grava os valores dos campos de etapa de um negócio. Campo de anexo não entra aqui: use anexar_arquivo. Os ids dos campos vêm de ver_negocio ou de mover_negocio.",
      inputSchema: p.preencherCamposParams,
      annotations: { ...ESCRITA, idempotentHint: true },
    },
    async (entrada) => {
      const barrado = await exigirEdicao("negocios");
      if (barrado) return barrado;

      const noNegocio = await exigirEdicaoNoNegocio(entrada.negocio);
      if (noNegocio) return noNegocio;

      const etapaId = entrada.etapa ?? (await etapaAtualDoNegocio(supabase, entrada.negocio));
      if (!etapaId) return naoEncontrado("Negócio");

      const daEtapa = (await camposDaEtapa(etapaId, supabase)).filter((c) => c.ativo);
      const porId = new Map(daEtapa.map((c) => [c.id, c]));

      const desconhecidos = entrada.campos.filter((c) => !porId.has(c.campoId));
      if (desconhecidos.length) {
        return responder({
          gravado: "não",
          motivo: "Um dos campos não é desta etapa.",
          camposDaEtapa: daEtapa.map((c) => ({
            id: c.id,
            nome: c.nome,
            tipo: rotulo.tipoDeCampo(c.tipo),
            opcoes: c.opcoes,
          })),
        });
      }

      const deAnexo = entrada.campos.filter((c) => porId.get(c.campoId)?.tipo === "anexo");
      if (deAnexo.length) {
        return responderErro(
          `Campo de anexo não é preenchido por aqui. Use anexar_arquivo para ${TIPO_DE_CAMPO.anexo.toLowerCase()}.`,
        );
      }

      const escolhidos: CampoDaEtapa[] = entrada.campos.map((c) => porId.get(c.campoId)!);
      const valores: Record<string, ValorDigitado> = {};
      for (const c of entrada.campos) valores[c.campoId] = valorDigitado(c);

      const feito = await campos.gravarValores(
        entrada.negocio,
        escolhidos,
        valores,
        supabase,
      );
      if (feito.erro) return responderErro(feito.erro);

      return responder({
        gravado: "sim",
        id: entrada.negocio,
        campos: escolhidos.map((c) => c.nome),
        resumo: `Campos preenchidos: ${escolhidos.map((c) => c.nome).join(", ")}.`,
      });
    },
  );

  /* --------------------------------------------- Produto no negócio */

  server.registerTool(
    "adicionar_produto_negocio",
    {
      title: "Adicionar produto ao negócio",
      description:
        "Põe um produto do catálogo no negócio. As cobranças vêm do catálogo automaticamente. Informe o volume mensal estimado quando o produto cobra em percentual, senão a cobrança fica sem base e o negócio não soma.",
      inputSchema: p.adicionarProdutoParams,
      annotations: ESCRITA,
    },
    async (entrada) => {
      const barrado = await exigirEdicao("negocios");
      if (barrado) return barrado;

      const noNegocio = await exigirEdicaoNoNegocio(entrada.negocio);
      if (noNegocio) return noNegocio;

      const feito = await negocios.adicionarProduto(
        entrada.negocio,
        entrada.produto,
        entrada.quantidade,
        entrada.volumeMensalEstimado ?? null,
        supabase,
      );
      if (feito.erro) return responderErro(feito.erro);

      // O banco recalcula o negócio a cada mudança de cobrança: só depois de
      // gravar dá para dizer quanto ele passou a valer.
      const depois = await buscarNegocio(entrada.negocio, supabase);
      const valores =
        depois.situacao === "ok" && depois.dados
          ? {
              unico: dinheiro(depois.dados.negocio.valor_setup),
              mensal: dinheiro(depois.dados.negocio.valor_mensal),
              anual: dinheiro(depois.dados.negocio.valor_anual),
              rap: dinheiro(depois.dados.negocio.rap),
              fap: dinheiro(depois.dados.negocio.rap),
            }
          : null;

      return responder(
        limpar({
          adicionado: "sim",
          id: feito.id,
          negocioId: entrada.negocio,
          valores,
          resumo: "Produto adicionado ao negócio.",
        }),
      );
    },
  );

  /* ------------------------------------------------- Premissas de TPV */

  /*
    As premissas que alimentam a Receita Anual Potencial molPay.

    É por aqui que o dossiê da empresa grava o TPV, com `origem = dossie`.
    Grava e devolve a RAP já recalculada: quem recalcula é o gatilho
    `t_negocio_premissas_recalcular`, no banco, e por isso o número só pode
    ser lido DEPOIS de gravar.
  */
  server.registerTool(
    "atualizar_premissas_negocio",
    {
      title: "Atualizar premissas de TPV do negócio",
      description:
        "Grava as premissas de TPV de um negócio molPay e devolve a Receita Anual Potencial recalculada. O dossiê manda só revendasCarteira, ticketMedioMensal, origem = dossie e observacao com a conta e as fontes. % splitado, adesão e rampa ficam no padrão da política. Campo que você NÃO mandar mantém o valor gravado; para limpar um campo, mande null nele. A RAP e a comissão do adquirente são internas e nunca devem ir para proposta, e-mail ou qualquer material que vá para o cliente.",
      inputSchema: p.atualizarPremissasParams,
      annotations: ESCRITA,
    },
    async (entrada) => {
      const barrado = await exigirEdicao("negocios");
      if (barrado) return barrado;

      const noNegocio = await exigirEdicaoNoNegocio(entrada.negocio);
      if (noNegocio) return noNegocio;

      // Negócio sem produto molPay não tem política, e premissa ali não
      // alimenta conta nenhuma: avisar é melhor que gravar no vazio.
      const antes = await buscarNegocio(entrada.negocio, supabase);
      if (antes.situacao === "erro") return responderErro(ERRO_CONSULTA);
      if (!antes.dados) return naoEncontrado("Negócio");
      if (!antes.dados.politica) {
        return responderErro(
          "Este negócio não tem produto de linha molPay, então não há política comercial para aplicar às premissas. Ponha o produto no negócio antes.",
        );
      }

      /*
        Repassa como veio: `undefined` mantém o gravado e `null` limpa. O
        `?? null` que estava aqui apagava todo campo não mandado, e era
        justamente o que quebrava o dossiê, que manda só revendas e ticket.
      */
      const feito = await negocios.salvarPremissas(
        entrada.negocio,
        {
          revendasCarteira: entrada.revendasCarteira,
          ticketMedioMensal: entrada.ticketMedioMensal,
          pctSplitado: entrada.pctSplitado,
          pctAdesao: entrada.pctAdesao,
          mesesRampa: entrada.mesesRampa,
          origem: entrada.origem,
          observacao: entrada.observacao,
        },
        supabase,
      );
      if (feito.erro) return responderErro(feito.erro);

      // O banco recalculou junto com a gravação: só agora dá para dizer
      // quanto o negócio passou a valer.
      const depois = await buscarNegocio(entrada.negocio, supabase);
      const negocio = depois.situacao === "ok" ? depois.dados?.negocio : null;

      return responder(
        limpar({
          gravado: "sim",
          negocioId: entrada.negocio,
          valores: negocio
            ? {
                rap: dinheiro(negocio.rap),
                rapCliente: dinheiro(negocio.rap_cliente),
                rapAdquirente: dinheiro(negocio.rap_adquirente),
                fap: dinheiro(negocio.rap),
              }
            : null,
          avisosDaPolitica: negocio?.rap_alertas ?? [],
          resumo:
            "Premissas gravadas. A Receita Anual Potencial do negócio foi recalculada pelo banco.",
        }),
      );
    },
  );

  /* ------------------------------------------------ Tarefas e anotação */

  server.registerTool(
    "criar_tarefa",
    {
      title: "Criar tarefa",
      description:
        "Cria uma tarefa no negócio, com data e hora no horário de São Paulo. Os tipos são ligacao, reuniao, email, whatsapp, linkedin, plano e dossie. Todo negócio aberto precisa de pelo menos uma tarefa em aberto.",
      inputSchema: p.criarTarefaParams,
      annotations: ESCRITA,
    },
    async (entrada) => {
      const barrado = await exigirEdicao("negocios");
      if (barrado) return barrado;

      const noNegocio = await exigirEdicaoNoNegocio(entrada.negocio);
      if (noNegocio) return noNegocio;

      const feito = await tarefas.criarTarefa(
        {
          negocioId: entrada.negocio,
          tipo: entrada.tipo,
          titulo: entrada.titulo,
          venceEm: entrada.venceEm,
          responsavelId: entrada.responsavel ?? null,
          descricao: entrada.descricao ?? "",
        },
        supabase,
      );
      if (feito.erro) return responderErro(feito.erro);

      return responder({
        criada: "sim",
        id: feito.id,
        resumo: `Tarefa "${entrada.titulo}" criada para ${dataHora(
          `${entrada.venceEm}:00-03:00`,
        )}.`,
      });
    },
  );

  server.registerTool(
    "concluir_tarefa",
    {
      title: "Concluir tarefa",
      description:
        "Marca a tarefa como concluída, ou a reabre com concluida: false. Ao concluir, lembre a pessoa de combinar o próximo passo do negócio.",
      inputSchema: p.concluirTarefaParams,
      annotations: { ...ESCRITA, idempotentHint: true },
    },
    async ({ tarefa, concluida }) => {
      const barrado = await exigirEdicao("negocios");
      if (barrado) return barrado;

      const feito = await tarefas.concluirTarefa(tarefa, concluida, supabase);
      if (feito.erro) return responderErro(feito.erro);

      return responder({
        id: tarefa,
        negocioId: feito.negocioId,
        resumo: concluida ? "Tarefa concluída." : "Tarefa reaberta.",
      });
    },
  );

  server.registerTool(
    "registrar_anotacao",
    {
      title: "Registrar anotação",
      description:
        "Registra uma anotação no negócio. Ela entra na linha do tempo do negócio, da empresa e do contato.",
      inputSchema: p.registrarAnotacaoParams,
      annotations: ESCRITA,
    },
    async (entrada) => {
      const barrado = await exigirEdicao(["negocios", "empresas", "contatos"]);
      if (barrado) return barrado;

      const feito = await tarefas.registrarAnotacao(
        entrada.negocio,
        entrada.texto,
        supabase,
      );
      if (feito.erro) return responderErro(feito.erro);

      return responder({ id: feito.id, resumo: "Anotação registrada." });
    },
  );

  /* ------------------------------------------------------------ Anexos */

  server.registerTool(
    "anexar_arquivo",
    {
      title: "Anexar arquivo",
      description:
        "Anexa um arquivo a um campo de anexo da etapa do negócio, mandando o conteúdo em base64. Serve para arquivos de até 3 MB. Acima disso, use preparar_envio_anexo.",
      inputSchema: p.anexarArquivoParams,
      annotations: ESCRITA,
    },
    async (entrada) => {
      const barrado = await exigirEdicao("negocios");
      if (barrado) return barrado;

      const noNegocio = await exigirEdicaoNoNegocio(entrada.negocio);
      if (noNegocio) return noNegocio;

      const campoId = await campoDeAnexo(supabase, entrada.negocio, entrada.campo);
      if ("erro" in campoId) return responderErro(campoId.erro);

      let conteudo: Buffer;
      try {
        conteudo = Buffer.from(entrada.conteudo, "base64");
      } catch {
        return responderErro("Não foi possível ler o arquivo. Mande o conteúdo em base64.");
      }

      if (conteudo.byteLength > p.MAXIMO_ANEXO_DIRETO) {
        return responderErro(
          `O arquivo tem ${Math.round(conteudo.byteLength / (1024 * 1024))} MB. Pelo Claude o envio direto vai até 3 MB. Use preparar_envio_anexo para arquivos maiores.`,
        );
      }

      const feito = await campos.enviarAnexo(
        entrada.negocio,
        campoId.id,
        {
          nome: entrada.nome,
          tipo: entrada.tipo ?? null,
          tamanho: conteudo.byteLength,
          conteudo: new Blob([new Uint8Array(conteudo)]),
        },
        supabase,
      );
      if (feito.erro) return responderErro(feito.erro);

      return responder({
        anexado: "sim",
        id: feito.id,
        campo: campoId.nome,
        resumo: `Arquivo "${entrada.nome}" anexado em ${campoId.nome}.`,
      });
    },
  );

  server.registerTool(
    "preparar_envio_anexo",
    {
      title: "Preparar envio de anexo",
      description:
        "Devolve um endereço assinado para enviar um arquivo grande direto ao armazenamento, por PUT. Depois do envio, chame confirmar_envio_anexo com o caminho devolvido aqui. Nada entra no negócio até a confirmação.",
      inputSchema: p.prepararEnvioAnexoParams,
      annotations: { ...ESCRITA, readOnlyHint: false },
    },
    async (entrada) => {
      const barrado = await exigirEdicao("negocios");
      if (barrado) return barrado;

      const campoId = await campoDeAnexo(supabase, entrada.negocio, entrada.campo);
      if ("erro" in campoId) return responderErro(campoId.erro);

      const feito = await campos.prepararEnvioDeAnexo(
        entrada.negocio,
        campoId.id,
        entrada.nome,
        entrada.tamanho,
        supabase,
      );
      if (feito.erro) return responderErro(feito.erro);

      return responder({
        caminho: feito.caminho,
        url: feito.url,
        campoId: campoId.id,
        comoEnviar:
          "Mande o arquivo com PUT para a url, com o cabeçalho de tipo do arquivo. Depois chame confirmar_envio_anexo com este caminho.",
      });
    },
  );

  server.registerTool(
    "confirmar_envio_anexo",
    {
      title: "Confirmar envio de anexo",
      description:
        "Confere que o arquivo chegou ao armazenamento e o liga ao negócio. Sem o arquivo no lugar, nada é gravado.",
      inputSchema: p.confirmarEnvioAnexoParams,
      annotations: ESCRITA,
    },
    async (entrada) => {
      const barrado = await exigirEdicao("negocios");
      if (barrado) return barrado;

      const campoId = await campoDeAnexo(supabase, entrada.negocio, entrada.campo);
      if ("erro" in campoId) return responderErro(campoId.erro);

      const feito = await campos.confirmarAnexo(
        entrada.negocio,
        campoId.id,
        entrada.caminho,
        entrada.nome,
        entrada.tipo ?? null,
        supabase,
      );
      if (feito.erro) return responderErro(feito.erro);

      return responder({
        anexado: "sim",
        id: feito.id,
        campo: campoId.nome,
        resumo: `Arquivo "${entrada.nome}" anexado em ${campoId.nome}.`,
      });
    },
  );

  /* -------------------------------------------------------- Cadastros */

  server.registerTool(
    "criar_empresa",
    {
      title: "Criar empresa",
      description:
        "Cadastra uma empresa, com logo opcional. Para mandar o logo, use logoUrl (endereço de imagem) ou logoConteudo (a imagem em base64, até 2 MB). Antes de criar, procure com buscar_empresas. Se já existir empresa com o mesmo CNPJ, o mesmo site ou o mesmo nome, não cria: devolve a que existe.",
      inputSchema: p.criarEmpresaParams,
      annotations: ESCRITA,
    },
    async (entrada) => {
      const barrado = await exigirEdicao("empresas");
      if (barrado) return barrado;

      if (entrada.logoUrl && entrada.logoConteudo) {
        return responderErro(
          "Escolha um caminho só para o logo: logoUrl para baixar de um endereço, ou logoConteudo para mandar a imagem.",
        );
      }

      const repetida = await empresaRepetida(
        supabase,
        entrada.nome,
        entrada.cnpj ?? "",
        entrada.site ?? "",
      );
      if (repetida) {
        return responder({
          criada: "não",
          motivo: `Empresa já cadastrada: "${repetida.nome}", com ${repetida.motivo}.`,
          empresaExistente: { id: repetida.id, nome: repetida.nome },
        });
      }

      const feito = await cadastros.criarEmpresa(
        {
          nome: entrada.nome,
          cnpj: entrada.cnpj ?? "",
          site: entrada.site ?? "",
          cidade: entrada.cidade ?? "",
          uf: entrada.uf ?? "",
          segmento: entrada.segmento ?? "",
          lote: entrada.lote ?? "",
          faixaFaturamento: entrada.faixaFaturamento ?? "",
          estagio: entrada.estagio,
          razaoSocial: entrada.razaoSocial ?? "",
          scoreMolpay: entrada.scoreMolpay ?? null,
          descricao: entrada.descricao ?? "",
        },
        supabase,
      );
      if (feito.erro) return responderErro(feito.erro);

      // O logo vai depois, porque o caminho no bucket leva o id da empresa.
      // Falhar aqui não desfaz o cadastro: a empresa fica, e o retorno diz
      // que o logo não entrou.
      const comLogo = feito.id ? await gravarLogo(supabase, feito.id, entrada) : null;

      return responder(
        limpar({
          criada: "sim",
          id: feito.id,
          nome: feito.nome,
          logoUrl: comLogo?.logoPath ? logo(comLogo.logoPath) : null,
          avisoDoLogo: comLogo?.erro ?? null,
          resumo: comLogo?.erro
            ? `Empresa "${feito.nome}" cadastrada, mas o logo não entrou.`
            : `Empresa "${feito.nome}" cadastrada.`,
        }),
      );
    },
  );

  server.registerTool(
    "atualizar_empresa",
    {
      title: "Atualizar empresa",
      description:
        "Muda os dados de uma empresa que já existe, inclusive o logo. Só o que você mandar é alterado; o resto fica como está. Para trocar o logo, mande logoUrl (endereço de imagem) ou logoConteudo (a imagem em base64, até 2 MB); para tirar, mande removerLogo.",
      inputSchema: p.atualizarEmpresaParams,
      annotations: { ...ESCRITA, idempotentHint: true },
    },
    async (entrada) => {
      const barrado = await exigirEdicao("empresas");
      if (barrado) return barrado;

      const caminhosDoLogo = [entrada.logoUrl, entrada.logoConteudo, entrada.removerLogo];
      if (caminhosDoLogo.filter(Boolean).length > 1) {
        return responderErro(
          "Escolha um caminho só para o logo: logoUrl para baixar de um endereço, logoConteudo para mandar a imagem, ou removerLogo para tirar.",
        );
      }

      const { empresa, logoUrl, logoConteudo, logoTipo, removerLogo, ...campos } = entrada;
      const mudancas = Object.fromEntries(
        Object.entries(campos).filter(([, valor]) => valor !== undefined),
      );

      if (Object.keys(mudancas).length) {
        const feito = await cadastros.atualizarEmpresa(empresa, mudancas, supabase);
        if (feito.erro) return responderErro(feito.erro);
      }

      let aviso: string | null = null;
      let caminho: string | null | undefined;

      if (removerLogo) {
        const tirado = await cadastros.removerLogoDaEmpresa(empresa, supabase);
        if (tirado.erro) return responderErro(tirado.erro);
        caminho = null;
      } else {
        const comLogo = await gravarLogo(supabase, empresa, {
          logoUrl,
          logoConteudo,
          logoTipo,
        });
        aviso = comLogo?.erro ?? null;
        caminho = comLogo?.logoPath;
      }

      const alterados = Object.keys(mudancas);
      return responder(
        limpar({
          atualizada: "sim",
          id: empresa,
          campos: alterados,
          logoUrl: caminho ? logo(caminho) : null,
          avisoDoLogo: aviso,
          resumo: aviso
            ? "Empresa atualizada, mas o logo não entrou."
            : "Empresa atualizada.",
        }),
      );
    },
  );


  /* ------------------------------------------------------------ Listas */

  /**
   * Quantos contatos a lista resolve agora. Vai no retorno de todas as
   * ferramentas de lista, porque é o número que separa "a lista certa" de
   * "a base inteira" — e foi a falta dele que deixou o engano de 20/10/2026
   * passar despercebido.
   */
  async function membrosDaLista(listaId: string): Promise<number | null> {
    const previa = await previaDaLista(listaId, { ...FILTROS_PREVIA_PADRAO }, supabase);
    return previa.situacao === "ok" ? previa.dados.totalNaLista : null;
  }

  server.registerTool(
    "criar_lista",
    {
      title: "Criar lista",
      description:
        "Cria uma lista de prospecção. Mande critérios (segmentos, lotes, qualidades, scoreMinimo) e/ou os ids dos contatos que entram à mão. Lista sem critério nenhum e sem contato é recusada: critério vazio nunca quer dizer a base inteira. Nome repetido entre as listas ativas também é recusado. O retorno traz quantos contatos a lista resolveu, para você conferir antes de usá-la numa sequência.",
      inputSchema: p.criarListaParams,
      annotations: ESCRITA,
    },
    async (entrada) => {
      const barrado = await exigirEdicao("listas");
      if (barrado) return barrado;

      const contatos = entrada.contatos ?? [];

      // A linha precisa existir antes dos contatos à mão, por causa da chave
      // estrangeira. Por isso a recusa de "nem critério nem contato" é
      // conferida aqui, antes de criar, contando o que vai entrar depois.
      const problema = regraDaLista(entrada, contatos.length);
      if (problema) return responderErro(problema);

      const feito = await listas.criarLista(
        {
          nome: entrada.nome,
          teste: entrada.teste,
          segmentos: entrada.segmentos ?? [],
          lotes: entrada.lotes ?? [],
          qualidades: entrada.qualidades ?? [],
          scoreMinimo: entrada.scoreMinimo ?? null,
        },
        supabase,
        contatos.length,
      );
      if (feito.erro) return responderErro(feito.erro);
      if (!feito.id) return responderErro("Não foi possível criar a lista.");

      const recusados: string[] = [];
      for (const contatoId of contatos) {
        const posto = await listas.incluirContato(feito.id, contatoId, supabase);
        if (posto.erro) recusados.push(contatoId);
      }

      return responder(
        limpar({
          criada: "sim",
          id: feito.id,
          nome: entrada.nome.trim(),
          contatos: await membrosDaLista(feito.id),
          contatosNaoAdicionados: recusados.length ? recusados.join(", ") : null,
          resumo: `Lista "${entrada.nome.trim()}" criada.`,
        }),
      );
    },
  );

  server.registerTool(
    "editar_lista",
    {
      title: "Editar lista",
      description:
        "Muda o nome, os critérios e os contatos à mão de uma lista. Só o que você mandar é alterado; o resto fica como está. As recusas são as mesmas de criar_lista. Se a lista estiver em sequência ativa, o retorno diz quantos contatos entraram e saíram com a mudança.",
      inputSchema: p.editarListaParams,
      annotations: { ...ESCRITA, idempotentHint: true },
    },
    async (entrada) => {
      const barrado = await exigirEdicao("listas");
      if (barrado) return barrado;

      const atual = await buscarLista(entrada.lista, supabase);
      if (atual.situacao === "erro") {
        return responderErro("Não foi possível ler a lista.");
      }
      if (!atual.dados) return naoEncontrado("lista");

      const { lista, usos } = atual.dados;
      const antes = await membrosDaLista(entrada.lista);

      const dados = {
        nome: entrada.nome ?? lista.nome,
        teste: entrada.teste ?? lista.teste,
        segmentos: entrada.segmentos ?? lista.segmentos ?? [],
        lotes: entrada.lotes ?? lista.lotes ?? [],
        qualidades: entrada.qualidades ?? lista.qualidades ?? [],
        scoreMinimo:
          entrada.scoreMinimo === undefined
            ? lista.score_minimo
            : (entrada.scoreMinimo ?? null),
      };

      for (const contatoId of entrada.adicionarContatos ?? []) {
        const posto = await listas.incluirContato(entrada.lista, contatoId, supabase);
        if (posto.erro) return responderErro(posto.erro);
      }
      for (const contatoId of entrada.removerContatos ?? []) {
        const tirado = await listas.desfazerManual(entrada.lista, contatoId, supabase);
        if (tirado.erro) return responderErro(tirado.erro);
      }

      const feito = await listas.atualizarLista(entrada.lista, dados, supabase);
      if (feito.erro) return responderErro(feito.erro);

      const depois = await membrosDaLista(entrada.lista);
      const ativa = usos.find((u) => u.status === "ativa");

      return responder(
        limpar({
          atualizada: "sim",
          id: entrada.lista,
          nome: dados.nome,
          contatos: depois,
          avisoDeSequencia: avisoDeSequencia(ativa?.nome, antes, depois),
          resumo: `Lista "${dados.nome}" atualizada.`,
        }),
      );
    },
  );

  server.registerTool(
    "inativar_lista",
    {
      title: "Inativar lista",
      description:
        "Tira a lista de circulação: ela some da consulta padrão e deixa de aparecer para novas sequências. Nada é apagado, e reativar_lista desfaz. Lista em uso por sequência ativa não é inativada, e o retorno diz quais são.",
      inputSchema: p.listaPorIdParams,
      annotations: ESCRITA,
    },
    async ({ lista }) => {
      const barrado = await exigirEdicao("listas");
      if (barrado) return barrado;

      const feito = await listas.inativarLista(lista, supabase);
      if (feito.erro) {
        return responder(
          limpar({
            inativada: "não",
            motivo: feito.erro,
            sequenciasAtivas: feito.sequencias?.map((s) => s.nome).join(", ") ?? null,
          }),
        );
      }

      return responder({
        inativada: "sim",
        id: lista,
        resumo: "Lista fora de circulação. reativar_lista devolve.",
      });
    },
  );

  server.registerTool(
    "reativar_lista",
    {
      title: "Reativar lista",
      description:
        "Devolve à circulação uma lista que estava inativa. Recusa se, nesse meio tempo, outra lista ativa tiver ficado com o mesmo nome.",
      inputSchema: p.listaPorIdParams,
      annotations: ESCRITA,
    },
    async ({ lista }) => {
      const barrado = await exigirEdicao("listas");
      if (barrado) return barrado;

      const feito = await listas.reativarLista(lista, supabase);
      if (feito.erro) return responderErro(feito.erro);

      return responder({
        reativada: "sim",
        id: lista,
        contatos: await membrosDaLista(lista),
        resumo: "Lista de volta à circulação.",
      });
    },
  );

  server.registerTool(
    "criar_contato",
    {
      title: "Criar contato",
      description:
        "Cadastra um contato, de preferência ligado a uma empresa. Antes de criar, procure com buscar_contatos. Se já existir contato com o mesmo e-mail, não cria: devolve o que existe. E-mail que pediu descadastro é recusado.",
      inputSchema: p.criarContatoParams,
      annotations: ESCRITA,
    },
    async (entrada) => {
      const barrado = await exigirEdicao("contatos");
      if (barrado) return barrado;

      const email = entrada.email ?? "";

      if (email) {
        // A lista de descadastro é global e vale para qualquer sequência
        // (BIBLIA.md, seção 3). Quem pediu para sair não volta por aqui.
        if (await cadastros.emailDescadastrado(email, supabase)) {
          return responderErro("Este e-mail pediu para não receber contato.");
        }

        const existente = await contatoComEmail(email, undefined, supabase);
        if (existente) {
          return responder({
            criado: "não",
            motivo: `Já existe um contato com este e-mail: "${existente.nome}".`,
            contatoExistente: existente,
          });
        }
      }

      const feito = await cadastros.criarContato(
        {
          nome: entrada.nome,
          sobrenome: entrada.sobrenome ?? "",
          email,
          cargo: entrada.cargo ?? "",
          telefone: entrada.telefone ?? "",
          empresaId: entrada.empresa ?? null,
          papel: entrada.papel,
          origem: entrada.origemConsentimento,
          qualidade: entrada.qualidadeEmail,
        },
        supabase,
      );
      if (feito.erro) return responderErro(feito.erro);

      return responder({
        criado: "sim",
        id: feito.id,
        nome: feito.nome,
        resumo: `Contato "${feito.nome}" cadastrado.`,
      });
    },
  );
}

/* ---------------------------------------------------------- Apoio */

type Cliente = ConexaoDoMcp["supabase"];

/** O negócio aberto que já existe para esta empresa, ou contato, neste funil. */
async function negocioAbertoNoFunil(
  supabase: Cliente,
  funilId: string,
  empresaId?: string,
  contatoId?: string,
) {
  // Reaproveita a consulta do bloco "Negócios" da empresa e do contato, em
  // vez de inventar outra: são poucas linhas por empresa.
  const doLado = empresaId
    ? await negociosDaEmpresa(empresaId, supabase)
    : contatoId
      ? await negociosDoContato(contatoId, supabase)
      : [];

  return negocioAbertoRepetido(doLado, funilId);
}

function resumoCurtoDeNegocio(n: Awaited<ReturnType<typeof negociosDaEmpresa>>[number]) {
  return limpar({
    id: n.id,
    titulo: n.titulo,
    etapa: n.etapa_nome,
    responsavel: n.responsavel_nome,
    rap: dinheiro(n.rap),
    fap: dinheiro(n.rap),
    previsaoFechamento: data(n.previsao_fechamento),
  });
}

/** A etapa de destino de um negócio novo: a escolhida, ou a de entrada. */
async function etapaDeDestino(
  supabase: Cliente,
  funilId: string,
  escolhida?: string,
): Promise<{ id: string; nome: string } | { erro: string }> {
  const opcoes = await opcoesDeNegocios(supabase);
  const doFunil = opcoes.etapas.filter((e) => e.funil_id === funilId);

  if (!doFunil.length) return { erro: "Funil não encontrado, ou sem etapa ativa." };

  if (escolhida) {
    const achada = doFunil.find((e) => e.id === escolhida);
    return achada
      ? { id: achada.id, nome: achada.nome }
      : { erro: "Esta etapa não é deste funil." };
  }

  const entrada = primeiraEtapaAberta(doFunil);
  return entrada
    ? { id: entrada.id, nome: entrada.nome }
    : { erro: "Este funil não tem etapa de entrada aberta. Informe a etapa de destino." };
}

async function etapaPorId(supabase: Cliente, etapaId: string) {
  const opcoes = await opcoesDeNegocios(supabase);
  return opcoes.etapas.find((e) => e.id === etapaId) ?? null;
}

async function etapaAtualDoNegocio(supabase: Cliente, negocioId: string) {
  const achado = await buscarNegocio(negocioId, supabase);
  if (achado.situacao === "erro" || !achado.dados) return null;
  return achado.dados.negocio.etapa_id;
}

/**
 * O campo de anexo onde o arquivo entra: o escolhido, ou o primeiro da etapa
 * atual do negócio. Sem campo de anexo na etapa, não há onde guardar.
 */
async function campoDeAnexo(
  supabase: Cliente,
  negocioId: string,
  escolhido?: string,
): Promise<{ id: string; nome: string } | { erro: string }> {
  const etapaId = await etapaAtualDoNegocio(supabase, negocioId);
  if (!etapaId) return { erro: "O negócio não foi encontrado, ou você não pode acessá-lo." };

  const daEtapa = (await camposDaEtapa(etapaId, supabase)).filter(
    (c) => c.ativo && c.tipo === "anexo",
  );

  if (escolhido) {
    const achado = daEtapa.find((c) => c.id === escolhido);
    return achado
      ? { id: achado.id, nome: achado.nome }
      : { erro: "Este campo de anexo não é da etapa atual do negócio." };
  }

  if (!daEtapa.length) {
    return { erro: "A etapa atual do negócio não tem campo de anexo." };
  }
  return { id: daEtapa[0].id, nome: daEtapa[0].nome };
}

/**
 * Empresa repetida por CNPJ, por domínio do site ou pelo nome. Os dois
 * primeiros são a regra de `empresaDuplicada`, que a tela já usa; o nome é o
 * que o Claude tem quando vem do Apollo e ainda não sabe o CNPJ.
 */
async function empresaRepetida(
  supabase: Cliente,
  nome: string,
  cnpj: string,
  site: string,
) {
  const candidatas = await empresasParecidas(cnpj, site, undefined, supabase);
  const porChave = empresaDuplicada({ cnpj, site }, candidatas);
  if (porChave) return porChave;

  const procurado = nome.trim().toLocaleLowerCase("pt-BR");
  if (!procurado) return null;

  const { data: mesmas, error } = await supabase
    .from("empresas")
    .select("id, nome")
    .ilike("nome", procurado)
    .limit(1);

  if (error || !mesmas?.length) return null;
  return { id: mesmas[0].id, nome: mesmas[0].nome, motivo: "o mesmo nome" };
}

/**
 * Põe o logo na empresa, venha ele de onde vier: do endereço que o servidor
 * baixa, ou do conteúdo em base64 que chegou na própria chamada. null quando
 * não veio nenhum dos dois.
 *
 * As duas ferramentas de empresa chamam esta função, e é por isso que ela
 * recebe a entrada inteira: quem decide o caminho é um lugar só. Nunca
 * derruba quem chamou — o logo é um extra, e perder o cadastro inteiro
 * porque uma imagem não entrou seria pior que ficar sem a imagem.
 */
async function gravarLogo(
  supabase: Cliente,
  empresaId: string,
  origem: { logoUrl?: string; logoConteudo?: string; logoTipo?: string },
): Promise<{ logoPath?: string | null; erro?: string } | null> {
  const baixado = origem.logoUrl
    ? await baixarLogo(origem.logoUrl)
    : origem.logoConteudo
      ? logoDoConteudo(origem.logoConteudo, origem.logoTipo)
      : null;

  if (!baixado) return null;
  if (!baixado.ok) return { erro: baixado.erro };

  const gravado = await cadastros.definirLogoDaEmpresa(
    empresaId,
    baixado.arquivo,
    supabase,
  );
  if (gravado.erro) return { erro: gravado.erro };

  return { logoPath: gravado.logoPath };
}

/**
 * A recusa de lista sem jeito de alguém entrar, do lado do MCP.
 *
 * É a mesma regra de `problemaDaLista`, com uma diferença de momento: pela
 * tela os contatos à mão só entram depois que a lista existe, e pelo MCP eles
 * vêm na mesma chamada. Então aqui dá para contar os que vão entrar.
 */
function regraDaLista(
  entrada: {
    nome: string;
    teste: boolean;
    segmentos?: string[];
    lotes?: string[];
    qualidades?: string[];
    scoreMinimo?: number | null;
  },
  contatos: number,
): string | null {
  return problemaDaListaNoMcp({
    nome: entrada.nome,
    teste: entrada.teste,
    criterios: {
      segmentos: entrada.segmentos ?? [],
      lotes: entrada.lotes ?? [],
      qualidades: entrada.qualidades ?? [],
      scoreMinimo: entrada.scoreMinimo ?? null,
    },
    manuaisIncluidos: contatos,
  });
}

/**
 * O aviso de quem muda uma lista que está alimentando uma sequência ativa.
 *
 * Só aparece quando há sequência ativa, porque só aí a mudança mexe em quem
 * vai receber e-mail. Quem sai da lista não é desinscrito: a inscrição que
 * já existe continua, e o texto diz isso para ninguém contar com o contrário.
 */
function avisoDeSequencia(
  sequencia: string | undefined,
  antes: number | null,
  depois: number | null,
): string | null {
  if (!sequencia || antes == null || depois == null) return null;

  const base = `A sequência "${sequencia}" está ativa nesta lista. A lista passou de ${antes} para ${depois} contato${depois === 1 ? "" : "s"}`;

  if (depois > antes) {
    return `${base}: ${depois - antes} a mais entram na etapa 1.`;
  }
  if (depois < antes) {
    return `${base}: ${antes - depois} saíram da lista, e quem já está inscrito continua inscrito.`;
  }
  return `${base}.`;
}
