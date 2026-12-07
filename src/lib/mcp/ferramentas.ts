import "server-only";
import type { McpServer } from "@modelcontextprotocol/server";
import {
  FILTROS_CONTATOS_PADRAO,
  FILTROS_EMPRESAS_PADRAO,
  FILTROS_INSCRICOES_PADRAO,
  FILTROS_NEGOCIOS_PADRAO,
  FILTROS_PROPOSTAS_PADRAO,
  FILTROS_LISTAS_PADRAO,
  FILTROS_PREVIA_PADRAO,
  FILTROS_SEQUENCIAS_PADRAO,
  FILTROS_TAREFAS_PADRAO,
  POR_PAGINA,
} from "@/lib/filtros";
import { buscarPermissoes } from "@/lib/acesso";
import { podeAprovarPropostas, podeVer, type Permissoes } from "@/lib/permissoes";
import {
  AREA,
  AREAS,
  MOTIVO_ATENCAO,
  NIVEL_ACESSO,
  TOM_RECADO,
  rotuloDe,
} from "@/lib/rotulos";
import {
  lerVisaoDoDia,
  responsavelDaVisao,
  separarParados,
} from "@/lib/blocosHoje";
import {
  contarRespostasPendentes,
  negociosQuePedemAtencao,
  recadosVigentes,
  type GrupoDeAtencao,
} from "@/lib/consultas/painelHoje";
import { resumoDaVersao, versaoAtual } from "@/lib/versao";
import { nomeCompleto } from "@/lib/rotulos";
import { resumoDaCobranca } from "@/lib/produto";
import { buscarEmpresa, listarEmpresas } from "@/lib/consultas/empresas";
import { buscarContato, listarContatos } from "@/lib/consultas/contatos";
import {
  buscarNegocio,
  listarNegocios,
  negociosDaEmpresa,
  negociosDoContato,
  opcoesDeNegocios,
  simularRap,
} from "@/lib/consultas/negocios";
import { contaDaComissao, totaisDaSimulacao } from "@/lib/molpay";
import { premissasDoPedido } from "./premissas";
import { valoresDoNegocio, valoresExibidos } from "@/lib/consultas/campos";
import { listarTarefas, tarefasDeHoje, tarefasDoNegocio } from "@/lib/consultas/tarefas";
import { getTiposTarefa } from "@/lib/consultas/tiposTarefa";
import {
  pontualidadeDoMes,
  statusGoogleTarefas,
  tarefasConcluidas,
} from "@/lib/consultas/googleTarefas";
import {
  META_DE_ATRASO,
  diaEmSaoPaulo,
  marcaDaConclusao,
  mesEmSaoPaulo,
  precisaReconectar,
  resumoDoAtraso,
  tempoDesde,
} from "@/lib/googleTarefas";
import { ordenarTiposDeTarefa } from "@/lib/tiposTarefa";
import { dadosDeHoje, resumirFila } from "@/lib/consultas/hoje";
import {
  buscarProposta,
  listarPropostas,
  propostasAguardandoAprovacao,
  propostasDoNegocio,
} from "@/lib/consultas/propostas";
import { buscarSequencia, listarInscricoes, listarSequencias } from "@/lib/consultas/sequencias";
import { contasParaSeletor } from "@/lib/consultas/contasEnvio";
import { situacaoDaConta, type SituacaoDaConta } from "@/lib/contasEnvio";

/**
 * O estado de uma conta de envio em linguagem de gente (ADM-44).
 *
 * Fica aqui e não em `formato.ts` porque é a única ferramenta que fala de
 * conta de envio, e porque `SituacaoDaConta` é calculada, não um valor de
 * coluna como os outros rótulos de lá.
 */
function rotuloDaConta(situacao: SituacaoDaConta): string {
  if (situacao === "conectada") return "Conectada";
  if (situacao === "desconectada") return "Desconectada, nada sai por ela";
  if (situacao === "desativada") return "Desativada";
  return "Envios pausados";
}
import {
  buscarLista,
  listarListas,
  lotesDisponiveis,
  previaDaLista,
} from "@/lib/consultas/listas";
import { temCriterio } from "@/lib/listas";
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
import { registrarFerramentasDeEscrita } from "./ferramentasEscrita";
import * as p from "./parametros";

/**
 * As ferramentas do MCP. Todas de leitura: esta primeira versão não cria nem
 * altera nada (ADM-52). Cada uma chama a mesma função de `src/lib/consultas`
 * que a tela chama, passando o cliente do token em vez do de cookies, para
 * regra e recorte serem exatamente os mesmos nos dois lugares.
 *
 * Fica de fora, de propósito: conta de envio e token do Gmail (o segredo mora
 * no Vault, BIBLIA.md seção 3), o token de descadastro, o conteúdo dos
 * arquivos anexados e qualquer URL assinada de Storage.
 */

/** Dica que vai junto da RAP, para ela não vazar para material de cliente. */
const AVISO_RAP =
  "Receita Anual Potencial. Número interno de gestão. Nunca escreva este valor em proposta, e-mail ou qualquer material que vá para o cliente.";

/*
 * O campo `fap` continua saindo ao lado de `rap`, com o mesmo número, só
 * nesta versão: skills que já leem `fap` não quebram no dia do rename
 * (30/10/2026). Quem escrever código novo lê `rap`.
 */

type Pagina<T> = { linhas: T[]; total: number };
type Resultado<T> = { situacao: "erro" } | { situacao: "ok"; dados: T };

/**
 * As consultas paginam de 50 em 50, que é o tamanho da tela. O limite do MCP
 * vai até 100, então às vezes são duas páginas. Pedir página por página é
 * mais barato que trazer tudo e jogar fora.
 */
async function paginar<T>(
  buscar: (pagina: number) => Promise<Resultado<Pagina<T>>>,
  limite: number,
): Promise<Pagina<T> | null> {
  const linhas: T[] = [];
  let total = 0;

  for (let pagina = 1; linhas.length < limite; pagina += 1) {
    const resposta = await buscar(pagina);
    if (resposta.situacao === "erro") return null;

    total = resposta.dados.total;
    linhas.push(...resposta.dados.linhas);
    if (resposta.dados.linhas.length < POR_PAGINA) break;
  }

  return { linhas: linhas.slice(0, limite), total };
}

/** O rodapé de toda lista: quantas vieram e quantas existem. */
function resumoDaLista<T>(pagina: Pagina<T>, mostradas: number) {
  return pagina.total > mostradas
    ? { total: pagina.total, mostrando: mostradas }
    : { total: pagina.total };
}

export function registrarFerramentas(server: McpServer, conexao: ConexaoDoMcp) {
  const { supabase, userId } = conexao;

  /* ------------------------------------------------------- Permissões */

  /*
    O que esta pessoa alcança (ADM-64).

    Serve para o Claude saber por que uma consulta voltou vazia: sem isto,
    "não há negócios" e "você não tem acesso a Negócios" chegam iguais, e o
    modelo inventa a explicação. As ferramentas continuam sendo barradas pela
    policy do banco, não por esta resposta: ela informa, não autoriza.
  */
  server.registerTool(
    "minhas_permissoes",
    {
      title: "Minhas permissões",
      description:
        "O que você alcança no CRM Mantiqueira: se é Super Admin, qual é o seu perfil, o nível de cada área (Sem acesso, Visualiza ou Edita), se pode aprovar propostas e quais funis de negócios você alcança, com o nível em cada um. Consulte antes de concluir que algo não existe: uma lista vazia pode ser falta de acesso, não falta de dado.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const permissoes: Permissoes = await buscarPermissoes(supabase);

      return responder(
        limpar({
          superAdmin: simNao(permissoes.superAdmin),
          perfil: permissoes.perfil?.nome ?? "Sem perfil",
          podeAprovarPropostas: simNao(podeAprovarPropostas(permissoes)),
          areas: Object.fromEntries(
            AREAS.map((area) => [
              AREA[area],
              permissoes.superAdmin
                ? NIVEL_ACESSO.edita
                : NIVEL_ACESSO[permissoes.areas[area]],
            ]),
          ),
          /*
            Os funis que a pessoa alcança (ADM-65). O nível já vem cruzado
            com a área: é o menor dos dois. Funil que não está aqui não
            aparece em listar_negocios nem em listar_funis, e é por isso que
            a lista pode voltar vazia sem que falte dado.
          */
          funis: permissoes.funis.map((f) =>
            limpar({
              id: f.id,
              nome: f.nome,
              nivel: NIVEL_ACESSO[f.nivel],
              soVeOsSeusNegocios: f.soPropriosNegocios ? "sim" : null,
            }),
          ),
        }),
      );
    },
  );

  /* ------------------------------------------------------------- Funis */

  server.registerTool(
    "listar_funis",
    {
      title: "Listar funis",
      description:
        'Os funis de negócios e as etapas de cada um, na ordem. Use os ids daqui para filtrar listar_negocios. Cada etapa diz como é cobrada (ADM-73): "pedeTarefa" sim/não, e "prazoDias" com o prazo na etapa, ou null para "sem prazo". São essas duas configurações, e não a natureza da etapa, que decidem se um negócio vira alerta de sem próximo passo ou de parado na ferramenta hoje. Configurar etapa é pela tela, em Configurações > Funil de negócios.',
      annotations: { readOnlyHint: true },
    },
    async () => {
      const opcoes = await opcoesDeNegocios(supabase);

      return responder(
        opcoes.funis.map((funil) =>
          limpar({
            id: funil.id,
            nome: funil.nome,
            descricao: funil.descricao,
            etapas: opcoes.etapas
              .filter((e) => e.funil_id === funil.id)
              .map((e) => ({
                id: e.id,
                nome: e.nome,
                ordem: e.ordem,
                natureza: rotulo.natureza(e.natureza),
                /*
                  Vão sempre, inclusive quando a resposta é "não" e "sem
                  prazo". `limpar` tiraria um false e um null, e aí o Claude
                  leria ausência como "não configurado" em vez de "não
                  cobra", que é o oposto do que o ajuste quis dizer.
                */
                pedeTarefa: e.pede_tarefa !== false ? "sim" : "não",
                prazoDias: e.dias_limite,
              })),
          }),
        ),
      );
    },
  );

  /* ---------------------------------------------------------- Empresas */

  server.registerTool(
    "buscar_empresas",
    {
      title: "Buscar empresas",
      description:
        "Procura empresas pelo nome ou pelo CNPJ. Traz logoUrl quando a empresa tem logo. Sem texto, traz as de maior score molPay primeiro, como a tela de Empresas.",
      inputSchema: p.buscarEmpresasParams,
      annotations: { readOnlyHint: true },
    },
    async ({ texto, limite }) => {
      const pagina = await paginar(
        (n) =>
          listarEmpresas(
            { ...FILTROS_EMPRESAS_PADRAO, busca: texto ?? "", pagina: n },
            supabase,
          ),
        limite,
      );
      if (!pagina) return responderErro(ERRO_CONSULTA);

      return responder({
        ...resumoDaLista(pagina, pagina.linhas.length),
        empresas: pagina.linhas.map((e) =>
          limpar({
            id: e.id,
            nome: e.nome,
            cnpj: e.cnpj,
            site: e.site,
            cidade: e.cidade,
            uf: e.uf,
            segmento: rotulo.segmento(e.segmento),
            estagio: rotulo.estagio(e.estagio),
            scoreMolpay: e.score_molpay,
            logoUrl: logo(e.logo_path),
            contatos: e.qtd_contatos,
            ultimaAtividade: dataHora(e.ultima_atividade_em),
          }),
        ),
      });
    },
  );

  server.registerTool(
    "ver_empresa",
    {
      title: "Ver empresa",
      description:
        "Os dados de uma empresa, com os contatos dela, os negócios e o histórico recente.",
      inputSchema: p.verEmpresaParams,
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const [detalhe, negocios] = await Promise.all([
        buscarEmpresa(id, supabase),
        negociosDaEmpresa(id, supabase),
      ]);

      if (detalhe.situacao === "erro") return responderErro(ERRO_CONSULTA);
      if (!detalhe.dados) return naoEncontrado("Empresa");

      const { empresa, contatos, atividades, autores } = detalhe.dados;

      return responder(
        limpar({
          id: empresa.id,
          nome: empresa.nome,
          razaoSocial: empresa.razao_social,
          cnpj: empresa.cnpj,
          site: empresa.site,
          cidade: empresa.cidade,
          uf: empresa.uf,
          segmento: rotulo.segmento(empresa.segmento),
          estagio: rotulo.estagio(empresa.estagio),
          faixaFaturamento: empresa.faixa_faturamento,
          scoreMolpay: empresa.score_molpay,
          logoUrl: logo(empresa.logo_path),
          lote: empresa.lote,
          descricao: empresa.descricao,
          contatos: contatos.map((c) => linhaDeContato(c)),
          negocios: negocios.map((n) => resumoDeNegocio(n)),
          historico: atividades.slice(0, 20).map((a) =>
            limpar({
              tipo: rotulo.tipoAtividade(a.tipo),
              titulo: a.titulo,
              descricao: a.descricao,
              quando: dataHora(a.ocorrido_em),
              quem: a.criado_por ? (autores.get(a.criado_por) ?? "Outro membro") : "Sistema",
            }),
          ),
        }),
      );
    },
  );

  /* ---------------------------------------------------------- Contatos */

  server.registerTool(
    "buscar_contatos",
    {
      title: "Buscar contatos",
      description:
        "Procura contatos pelo nome, pelo e-mail ou pelo nome da empresa. O campo descadastrado diz quem pediu para não receber mais: nunca sugira abordar quem está descadastrado.",
      inputSchema: p.buscarContatosParams,
      annotations: { readOnlyHint: true },
    },
    async ({ texto, limite }) => {
      const pagina = await paginar(
        (n) =>
          listarContatos(
            { ...FILTROS_CONTATOS_PADRAO, busca: texto ?? "", pagina: n },
            supabase,
          ),
        limite,
      );
      if (!pagina) return responderErro(ERRO_CONSULTA);

      return responder({
        ...resumoDaLista(pagina, pagina.linhas.length),
        contatos: pagina.linhas.map((c) =>
          limpar({
            id: c.id,
            nome: c.nome_completo,
            cargo: c.cargo,
            email: c.email,
            telefone: c.telefone,
            empresa: c.empresa,
            empresaId: c.empresa_id,
            qualidadeEmail: rotulo.qualidadeEmail(c.qualidade_email),
            papel: rotulo.papelContato(c.papel),
            descadastrado: simNao(c.descadastrado),
            ultimaSequencia: c.ultima_inscricao_sequencia,
            situacaoNaSequencia: rotulo.statusInscricao(c.ultima_inscricao_status),
          }),
        ),
      });
    },
  );

  server.registerTool(
    "ver_contato",
    {
      title: "Ver contato",
      description:
        "Os dados de um contato, a empresa dele, as sequências em que entrou, os negócios e o histórico recente.",
      inputSchema: p.verContatoParams,
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const [detalhe, negocios] = await Promise.all([
        buscarContato(id, supabase),
        negociosDoContato(id, supabase),
      ]);

      if (detalhe.situacao === "erro") return responderErro(ERRO_CONSULTA);
      if (!detalhe.dados) return naoEncontrado("Contato");

      const { contato, empresa, inscricoes, atividades, autores } = detalhe.dados;

      return responder(
        limpar({
          id: contato.id,
          nome: nomeCompleto(contato) || contato.email || "Sem nome",
          cargo: contato.cargo,
          email: contato.email,
          telefone: contato.telefone,
          qualidadeEmail: rotulo.qualidadeEmail(contato.qualidade_email),
          papel: rotulo.papelContato(contato.papel),
          origemConsentimento: rotulo.origem(contato.origem_consentimento),
          descadastrado: simNao(!!contato.descadastrado_em),
          descadastradoEm: dataHora(contato.descadastrado_em),
          empresa: empresa
            ? limpar({
                id: empresa.id,
                nome: empresa.nome,
                cidade: empresa.cidade,
                uf: empresa.uf,
                segmento: rotulo.segmento(empresa.segmento),
              })
            : null,
          sequencias: inscricoes.map((i) =>
            limpar({
              sequencia: i.sequencia_nome,
              situacao: rotulo.statusInscricao(i.status),
              etapaAtual: i.passo_atual,
              inscritoEm: dataHora(i.inscrito_em),
              proximoEnvioEm: dataHora(i.proximo_envio_em),
              motivoEncerramento: i.motivo_encerramento,
            }),
          ),
          negocios: negocios.map((n) => resumoDeNegocio(n)),
          historico: atividades.slice(0, 20).map((a) =>
            limpar({
              tipo: rotulo.tipoAtividade(a.tipo),
              titulo: a.titulo,
              descricao: a.descricao,
              quando: dataHora(a.ocorrido_em),
              quem: a.criado_por ? (autores.get(a.criado_por) ?? "Outro membro") : "Sistema",
            }),
          ),
        }),
      );
    },
  );

  /* ---------------------------------------------------------- Negócios */

  server.registerTool(
    "listar_negocios",
    {
      title: "Listar negócios",
      description: `Os negócios do funil, na ordem das etapas. Sem situação, traz só os abertos, como a tela de Negócios. O campo rap é a ${AVISO_RAP} O campo fap repete a rap e está obsoleto.`,
      inputSchema: p.listarNegociosParams,
      annotations: { readOnlyHint: true },
    },
    async ({ funil, etapa, texto, situacao, limite }) => {
      const pagina = await paginar(
        (n) =>
          listarNegocios(
            {
              ...FILTROS_NEGOCIOS_PADRAO,
              funil: funil ?? "",
              etapa: etapa ? [etapa] : [],
              busca: texto ?? "",
              situacao,
              pagina: n,
            },
            userId,
            null,
            supabase,
          ),
        limite,
      );
      if (!pagina) return responderErro(ERRO_CONSULTA);

      return responder({
        ...resumoDaLista(pagina, pagina.linhas.length),
        negocios: pagina.linhas.map((n) => resumoDeNegocio(n)),
      });
    },
  );

  server.registerTool(
    "ver_negocio",
    {
      title: "Ver negócio",
      description: `Um negócio inteiro: produtos e cobranças, valores, contato, tarefas em aberto, propostas, campos da etapa, anexos (só o nome e o tipo) e por onde ele passou no funil. O campo rap é a ${AVISO_RAP} O campo fap repete a rap e está obsoleto.`,
      inputSchema: p.verNegocioParams,
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const detalhe = await buscarNegocio(id, supabase);
      if (detalhe.situacao === "erro") return responderErro(ERRO_CONSULTA);
      if (!detalhe.dados) return naoEncontrado("Negócio");

      const { negocio, itens, historico, valoresDoCatalogo, premissas, politica } =
        detalhe.dados;

      const [tarefas, campos, arquivos, propostas] = await Promise.all([
        tarefasDoNegocio(id, supabase),
        valoresExibidos(id, supabase),
        // Sem campos para preencher: aqui só interessam os anexos, que a
        // consulta traz do negócio inteiro, não de um campo só.
        valoresDoNegocio(id, [], supabase),
        propostasDoNegocio(id, supabase),
      ]);

      return responder(
        limpar({
          id: negocio.id,
          titulo: negocio.titulo,
          funil: negocio.funil_nome,
          funilId: negocio.funil_id,
          etapa: negocio.etapa_nome,
          etapaId: negocio.etapa_id,
          natureza: rotulo.natureza(negocio.natureza),
          aberto: simNao(negocio.aberto),
          diasNaEtapa: negocio.dias_na_etapa,
          responsavel: negocio.responsavel_nome,
          previsaoFechamento: data(negocio.previsao_fechamento),
          motivoPerda: negocio.motivo_perda_nome,
          motivoPerdaObservacao: negocio.motivo_perda_obs,
          empresa: negocio.empresa_id
            ? { id: negocio.empresa_id, nome: negocio.empresa_nome }
            : null,
          contato: negocio.contato_id
            ? limpar({
                id: negocio.contato_id,
                nome: negocio.contato_nome,
                email: negocio.contato_email,
              })
            : null,
          valores: limpar({
            unico: dinheiro(negocio.valor_setup),
            mensal: dinheiro(negocio.valor_mensal),
            anual: dinheiro(negocio.valor_anual),
            rap: dinheiro(negocio.rap),
            // A quebra só existe na linha molPay; fora dela o cliente é tudo.
            rapCliente: politica ? dinheiro(negocio.rap_cliente) : null,
            rapAdquirente: politica ? dinheiro(negocio.rap_adquirente) : null,
            calculo: politica ? "Política comercial molPay" : "Padrão",
            fap: dinheiro(negocio.rap),
          }),
          /*
            As premissas de TPV, base do depreciador da RAP molPay. Só
            aparecem no negócio que calcula pela política: fora dela não há
            TPV nem adquirente (30/10/2026).
          */
          premissas: politica
            ? limpar({
                revendasCarteira: premissas?.revendas_carteira ?? null,
                ticketMedioMensal: dinheiro(premissas?.ticket_medio_mensal),
                // Sem número informado vale o padrão da linha: dizer qual é
                // evita o Claude ler o vazio como zero.
                pctSplitado: premissas?.pct_splitado ?? null,
                pctSplitadoPadrao:
                  premissas?.pct_splitado == null ? politica.pct_splitado_padrao : null,
                pctAdesao: premissas?.pct_adesao ?? null,
                pctAdesaoPadraoDaLinha:
                  premissas?.pct_adesao == null ? politica.adesao_padrao_pct : null,
                mesesRampa: premissas?.meses_rampa ?? null,
                mesesRampaPadraoDaLinha:
                  premissas?.meses_rampa == null ? politica.rampa_padrao_meses : null,
                origem: rotulo.origemDaPremissa(premissas?.origem),
                observacao: premissas?.observacao ?? null,
              })
            : null,
          /*
            Os avisos da política, como o banco os escreveu. Não bloqueiam
            nada: o que eles exigem é a aprovação da proposta, que já existe.
          */
          avisosDaPolitica: negocio.rap_alertas ?? [],
          produtos: itens.map((item) =>
            limpar({
              id: item.id,
              produtoId: item.produto_id,
              nome: item.produto_nome,
              quantidade: item.quantidade,
              cobrancas: item.cobrancas.map((c) =>
                limpar({
                  resumo: resumoDaCobranca(c),
                  valor: dinheiro(c.valor),
                  valorDeCatalogo: c.produto_cobranca_id
                    ? dinheiro(valoresDoCatalogo[c.produto_cobranca_id])
                    : null,
                  volumeMensalEstimado: c.volume_mensal_estimado,
                  quantidade: c.quantidade,
                }),
              ),
            }),
          ),
          tarefasAbertas: tarefas.abertas.map((t) => resumoDeTarefa(t)),
          propostas: propostas.map((pr) =>
            limpar({
              id: pr.id,
              numero: pr.numero_versao ?? pr.numero,
              titulo: pr.titulo,
              status: rotulo.statusProposta(pr.status),
              criadoEm: dataHora(pr.criado_em),
            }),
          ),
          camposDaEtapa: campos
            .filter((c) => c.campo_ativo !== false)
            .map((c) =>
              limpar({
                etapa: c.etapa_nome,
                campo: c.campo_nome,
                tipo: rotulo.tipoDeCampo(c.tipo),
                valor: c.valor_exibicao,
              }),
            ),
          anexos: arquivos.anexos.map((a) =>
            limpar({
              nome: a.nome,
              tipo: a.tipo_mime,
              enviadoEm: dataHora(a.enviado_em),
            }),
          ),
          historicoDeEtapas: historico.slice(0, 15).map((h) =>
            limpar({
              de: h.de,
              para: h.para,
              quando: dataHora(h.em),
              quem: h.quem,
            }),
          ),
        }),
      );
    },
  );

  /* ----------------------------------------------------------- Tarefas */

  server.registerTool(
    "listar_tipos_tarefa",
    {
      title: "Listar tipos de tarefa",
      description:
        "Os tipos de tarefa cadastrados em Configurações, na ordem do cadastro. A chave é o que criar_tarefa e listar_tarefas aceitam no campo tipo. Só os ativos servem para tarefa nova. Criar, editar e excluir tipo continua só na tela.",
      inputSchema: p.listarTiposTarefaParams,
      annotations: { readOnlyHint: true },
    },
    async ({ incluirInativos }) => {
      const tipos = ordenarTiposDeTarefa(await getTiposTarefa(supabase));
      const visiveis = incluirInativos ? tipos : tipos.filter((t) => t.ativo);
      return responder({
        total: visiveis.length,
        tipos: visiveis.map((t) => ({ chave: t.chave, nome: t.nome, ativo: t.ativo })),
      });
    },
  );

  server.registerTool(
    "listar_tarefas",
    {
      title: "Listar tarefas",
      description:
        "As tarefas em aberto, da que vence antes para a que vence depois. O filtro tipo usa as chaves de listar_tipos_tarefa. Tarefa concluída deixa de ser tarefa e não aparece aqui: para essas, use listar_tarefas_concluidas.",
      inputSchema: p.listarTarefasParams,
      annotations: { readOnlyHint: true },
    },
    async ({ situacao, tipo, limite }) => {
      const pagina = await paginar(
        (n) =>
          listarTarefas(
            {
              ...FILTROS_TAREFAS_PADRAO,
              situacao: situacao ?? [],
              tipo: tipo ?? [],
              pagina: n,
            },
            userId,
            supabase,
          ),
        limite,
      );
      if (!pagina) return responderErro(ERRO_CONSULTA);

      return responder({
        ...resumoDaLista(pagina, pagina.linhas.length),
        tarefas: pagina.linhas.map((t) => resumoDeTarefa(t)),
      });
    },
  );

  /* ---------------------------------------------- Google Tarefas (ADM-76) */

  server.registerTool(
    "status_google_tarefas",
    {
      title: "Status do Google Tarefas",
      description:
        "Se as suas tarefas estão indo para a lista Mantiqueira do seu Google Tarefas: conectado ou não, quando sincronizou, quantas foram, quantas esperam na fila e se o acesso expirou. As tarefas que você cria ou conclui por aqui sincronizam sozinhas. Conectar e desconectar é só na tela, em Configurações.",
      inputSchema: p.statusGoogleTarefasParams,
      annotations: { readOnlyHint: true },
    },
    async () => {
      const status = await statusGoogleTarefas(supabase);
      if (!status || !status.conectado) {
        return responder({
          conectado: false,
          tarefasAbertas: status?.abertas ?? 0,
          comoConectar: "Configurações > Google Tarefas > Conectar Google Tarefas.",
        });
      }
      return responder(
        limpar({
          conectado: true,
          conta: status.email,
          ultimaSincronizacao: tempoDesde(status.ultimaSincronizacao),
          sincronizadas: status.sincronizadas,
          naFila: status.pendentes,
          comErro: status.comErro,
          acessoExpirado: precisaReconectar(status) || undefined,
        }),
      );
    },
  );

  server.registerTool(
    "listar_tarefas_concluidas",
    {
      title: "Listar tarefas concluídas",
      description:
        "As tarefas concluídas num período (dias de São Paulo), da mais recente para a mais antiga, com por onde foram concluídas: na tela (app), pelo Claude ou no Google Tarefas. Responde, por exemplo, \"o que concluí hoje pelo Google?\".",
      inputSchema: p.listarTarefasConcluidasParams,
      annotations: { readOnlyHint: true },
    },
    async ({ desde, ate, via, limite }) => {
      const hoje = diaEmSaoPaulo();
      const resultado = await tarefasConcluidas(
        { desde: desde ?? hoje, ate: ate ?? desde ?? hoje, via, limite },
        supabase,
      );
      if (resultado.situacao === "erro") return responderErro(ERRO_CONSULTA);
      const tipos = await getTiposTarefa(supabase);
      return responder({
        total: resultado.dados.length,
        tarefas: resultado.dados.map((t) =>
          limpar({
            titulo: t.titulo,
            tipo: tipos.find((x) => x.chave === t.tipo)?.nome ?? t.tipo,
            concluidaEm: dataHora(t.concluidaEm),
            via: marcaDaConclusao(t.via) ?? "na tela",
            negocio: t.negocio,
            empresa: t.empresa,
          }),
        ),
      });
    },
  );

  server.registerTool(
    "pontualidade_tarefas",
    {
      title: "Pontualidade das tarefas",
      description:
        `Quantas das suas tarefas que venceram no mês foram feitas no prazo (até o dia do vencimento, em São Paulo) e quantas atrasaram ou seguem abertas. A meta é no máximo ${META_DE_ATRASO}% de atraso. É o mesmo número do cartão "Atraso no mês" da tela Hoje.`,
      inputSchema: p.pontualidadeTarefasParams,
      annotations: { readOnlyHint: true },
    },
    async ({ mes }) => {
      const alvo = mes ?? mesEmSaoPaulo();
      const dados = await pontualidadeDoMes(userId, alvo, supabase);
      if (!dados) {
        return responder({ mes: alvo, venceram: 0, meta: `${META_DE_ATRASO}%`, observacao: "Nenhuma tarefa venceu neste mês ainda." });
      }
      const resumo = resumoDoAtraso(dados);
      return responder({
        mes: alvo,
        venceram: dados.venceram,
        noPrazo: dados.noPrazo,
        atrasadas: dados.atrasadas,
        atraso: resumo.valor,
        meta: `${META_DE_ATRASO}%`,
        dentroDaMeta: resumo.dentroDaMeta,
      });
    },
  );

  /* -------------------------------------------------------------- Hoje */

  server.registerTool(
    "hoje",
    {
      title: "Hoje",
      description:
        'O mesmo que a tela Hoje mostra, e só o que o seu perfil alcança: os recados no ar, as suas tarefas vencidas e de hoje, os negócios que pedem atenção (sem próximo passo ou fechando esta semana), o que espera você em outras áreas e, por último, os negócios parados além do prazo da etapa. Os parados vêm no fim de propósito, como na tela: são informação de apoio, e não o que decide o próximo passo de hoje. Super Admin pode pedir pessoa: "time" para ver o dia do time inteiro. A fila de envios NÃO está mais aqui: ela virou a ferramenta painel_sequencias.',
      inputSchema: p.hojeParams,
      annotations: { readOnlyHint: true },
    },
    async ({ apenasMinhas, pessoa }) => {
      const permissoes = await buscarPermissoes(supabase);
      const aprova = podeAprovarPropostas(permissoes);
      const veTarefas = podeVer(permissoes, "tarefas");
      const veNegocios = podeVer(permissoes, "negocios");
      const veSequencias = podeVer(permissoes, "sequencias");

      /*
        O seletor "Meu dia / Dia do time" da tela, pelo MCP (ADM-66).
        Só o Super Admin escolhe; para os outros o parâmetro é ignorado, e
        não por gentileza: pedir "time" sem ser Super Admin devolveria o
        mesmo recorte de sempre, porque quem corta é a regra de linha.
      */
      const visao = lerVisaoDoDia(pessoa, permissoes.superAdmin);
      const responsavel = responsavelDaVisao(visao, userId);

      const [recados, tarefas, atencao, aguardando, respostas] = await Promise.all([
        recadosVigentes(supabase),
        veTarefas
          ? tarefasDeHoje(
              responsavel,
              visao.tipo === "meu" ? apenasMinhas : false,
              supabase,
            )
          : Promise.resolve(null),
        veNegocios
          ? negociosQuePedemAtencao(responsavel, supabase)
          : Promise.resolve(null),
        // O aviso de propostas é de quem pode aprovar (ADM-36, seção 8, e
        // ADM-64). O MCP repete a regra da tela, não a contorna.
        aprova ? propostasAguardandoAprovacao(supabase) : Promise.resolve(0),
        veSequencias ? contarRespostasPendentes(supabase) : Promise.resolve(0),
      ]);

      /*
        A tela separou os parados do bloco de atenção na ADM-72, e a resposta
        acompanha: `negociosParados` é a última chave, depois das tarefas, dos
        negócios que pedem decisão hoje e do que espera em outras áreas.

        OS DADOS SÃO OS MESMOS. A `vw_negocios_atencao` continua mandando os
        três motivos, com dias na etapa e prazo da etapa, e `resumoDoGrupo` é
        o mesmo resumo de antes nos dois lados. O que muda é a ordem de
        leitura, para a resposta não abrir por dívida acumulada quando a
        pergunta é "o que eu faço agora?".
      */
      const grupos =
        atencao && atencao.situacao === "ok" ? separarParados(atencao.grupos) : null;

      const resumoDoGrupo = (g: GrupoDeAtencao) => ({
        motivo: MOTIVO_ATENCAO[g.motivo].rotulo,
        porQue: MOTIVO_ATENCAO[g.motivo].explica,
        quantos: g.negocios.length,
        negocios: g.negocios.map((n) =>
          limpar({
            id: n.negocioId,
            titulo: n.titulo,
            empresa: n.empresaNome,
            funil: n.funilNome,
            etapa: n.etapaNome,
            responsavel: n.responsavelNome,
            diasNaEtapa: n.diasNaEtapa,
            prazoDaEtapa: n.diasLimite,
            previsaoFechamento: data(n.previsaoFechamento),
          }),
        ),
      });

      return responder(
        limpar({
          sistema: resumoDaVersao(versaoAtual()),
          oDiaDe: visao.tipo === "time" ? "todo o time" : "você",
          recados:
            recados.situacao === "ok"
              ? recados.recados.map((r) =>
                  limpar({
                    titulo: r.titulo,
                    texto: r.texto,
                    link: r.link,
                    tom: rotuloDe(TOM_RECADO, r.tom),
                    fixado: r.fixado ? "sim" : null,
                  }),
                )
              : null,
          minhasTarefas:
            tarefas && tarefas.situacao === "ok"
              ? {
                  vencidasEDeHoje: tarefas.dados.tarefas.map((t) => resumoDeTarefa(t)),
                  totalEmAberto: tarefas.dados.totalAbertas,
                  negociosSemTarefa: tarefas.dados.negociosSemTarefa,
                }
              : null,
          negociosQuePedemAtencao: grupos
            ? grupos.atencao.map(resumoDoGrupo)
            : null,
          esperandoEmOutrasAreas: limpar({
            contatosQueResponderam: veSequencias ? respostas || null : null,
            propostasParaAprovar: aprova ? aguardando || null : null,
          }),
          // Por último, como na tela: é informação de apoio, não o que
          // decide o próximo passo de hoje.
          negociosParados: grupos
            ? grupos.parados.map(resumoDoGrupo)
            : null,
        }),
      );
    },
  );

  /* ------------------------------------------- Painel de sequências */

  /*
    O que saiu da tela Hoje na ADM-66.

    A fila de envios, o motor e os indicadores viraram o topo da página
    Sequências, e a ferramenta acompanhou: quem pergunta "o que tenho para
    hoje?" quer o dia de vendas, e quem pergunta pelo bot pergunta pelo bot.

    Exige a área `sequencias`. A policy já devolveria tudo vazio, mas vazio
    e "não é seu" se parecem demais, e o Claude concluiria que não há fila.
  */
  server.registerTool(
    "painel_sequencias",
    {
      title: "Painel de sequências",
      description:
        "O painel do topo da página Sequências: a fila de envios de hoje, o estado do motor, quantos saíram por cada conta de envio e as respostas que precisam de ação. Era o que a ferramenta hoje devolvia antes da ADM-66.",
      inputSchema: p.painelSequenciasParams,
      annotations: { readOnlyHint: true },
    },
    async ({ limiteDaFila }) => {
      const permissoes = await buscarPermissoes(supabase);
      if (!podeVer(permissoes, "sequencias")) {
        return responderErro(
          "Seu perfil não alcança Sequências, então não há painel de envios para mostrar. Peça o acesso a quem administra o sistema.",
        );
      }

      // Sem montar a fila: a ferramenta é de leitura, e montar grava linhas.
      const dia = await dadosDeHoje(supabase, { montarFila: false });
      if (dia.situacao === "erro") return responderErro(ERRO_CONSULTA);

      const fila = resumirFila(dia.dados.fila);

      /*
        Por conta (ADM-44, decisão 6). O total sozinho escondia o que
        importa: com um Gmail por comercial, "12 enviados hoje" pode ser uma
        pessoa no limite e duas paradas, e quem pergunta precisa ver isso.
        O e-mail da conta entra; o token continua no Vault e fora daqui.
      */
      const porConta = dia.dados.contas.map((c) =>
        limpar({
          conta: c.email,
          situacao: rotuloDaConta(situacaoDaConta(c)),
          enviadosHoje: dia.dados.enviadosPorConta[c.id] ?? 0,
          limiteDiario: c.limite_diario,
        }),
      );

      return responder(
        limpar({
          sistema: resumoDaVersao(versaoAtual()),
          dia: data(dia.dados.dia),
          feriado: dia.dados.feriado?.nome ?? null,
          enviadosHoje: dia.dados.enviadosHoje,
          contasDeEnvio: porConta,
          filaDoDia: {
            ...fila,
            itens: dia.dados.fila.slice(0, limiteDaFila).map((i) =>
              limpar({
                contato: nomeCompleto(i) || i.email || "Sem nome",
                empresa: i.empresa,
                sequencia: i.sequencia,
                etapa: i.etapa,
                totalEtapas: i.total_etapas,
                situacao: rotulo.statusInscricao(i.status),
                vaiSairSozinho: simNao(i.marcado),
                avisos: i.avisos ?? [],
                erro: i.erro,
              }),
            ),
          },
          precisaAcao: dia.dados.precisaAcao.map((r) =>
            limpar({
              contatoId: r.contato_id,
              contato: nomeCompleto(r) || r.email || "Sem nome",
              empresa: r.empresa,
              sequencia: r.sequencia,
              etapa: r.etapa,
              trecho: r.trecho,
              respostaAutomatica: simNao(r.automatica),
              quando: dataHora(r.ocorrido_em),
            }),
          ),
        }),
      );
    },
  );

  /* --------------------------------------------------------- Propostas */

  server.registerTool(
    "listar_propostas",
    {
      title: "Listar propostas",
      description:
        "As propostas, da mais recente para a mais antiga, só a versão atual de cada número.",
      inputSchema: p.listarPropostasParams,
      annotations: { readOnlyHint: true },
    },
    async ({ status, limite }) => {
      const pagina = await paginar(
        (n) =>
          listarPropostas(
            { ...FILTROS_PROPOSTAS_PADRAO, status: status ?? [], pagina: n },
            userId,
            supabase,
          ),
        limite,
      );
      if (!pagina) return responderErro(ERRO_CONSULTA);

      return responder({
        ...resumoDaLista(pagina, pagina.linhas.length),
        propostas: pagina.linhas.map((pr) =>
          limpar({
            id: pr.id,
            numero: pr.numero_versao ?? pr.numero,
            titulo: pr.titulo,
            cliente: pr.cliente_nome,
            negocioId: pr.negocio_id,
            status: rotulo.statusProposta(pr.status),
            formato: rotulo.formatoProposta(pr.formato),
            totalUnico: dinheiro(pr.total_unico),
            totalMensal: dinheiro(pr.total_mensal),
            validade: data(pr.validade),
            vencida: simNao(pr.vencida),
            criadoEm: dataHora(pr.criado_em),
            criadoPor: pr.criado_por_nome,
          }),
        ),
      });
    },
  );

  /* ----------------------------------------------- Simulação da RAP */

  /*
    Os doze meses da Receita Anual Potencial molPay, SEM gravar nada.

    É a mesma função que o popup "Como chegamos na RAP" chama, e quem calcula
    é o banco. As premissas que vierem aqui valem só para esta resposta: o
    que não vier usa o que está gravado no negócio e, na falta, o padrão da
    linha.
  */
  server.registerTool(
    "simular_rap",
    {
      title: "Simular a RAP do negócio",
      description: `Os doze meses da Receita Anual Potencial de um negócio molPay, mês a mês: revendas aderidas, TPV, faixa (Piloto, Ativo ou Escala), único, mensalidade, abatimento do setup, receita do cliente e comissão do adquirente. NÃO grava nada: para gravar, use atualizar_premissas_negocio. Negócio que não é molPay devolve lista vazia. A RAP e a comissão do adquirente são a ${AVISO_RAP}`,
      inputSchema: p.simularRapParams,
      annotations: { readOnlyHint: true },
    },
    async (entrada) => {
      const detalhe = await buscarNegocio(entrada.negocio, supabase);
      if (detalhe.situacao === "erro") return responderErro(ERRO_CONSULTA);
      if (!detalhe.dados) return naoEncontrado("Negócio");

      const { politica } = detalhe.dados;
      if (!politica) {
        return responder({
          molpay: "nao",
          meses: [],
          resumo:
            "Este negócio não tem produto de linha molPay, então não há política comercial para simular.",
        });
      }

      const meses = await simularRap(
        entrada.negocio,
        premissasDoPedido(entrada),
        supabase,
      );
      const totais = totaisDaSimulacao(meses);

      return responder({
        molpay: "sim",
        meses: meses.map((m) =>
          limpar({
            mes: m.mes,
            revendasAderidas: m.revendas_aderidas,
            tpvTotal: dinheiro(m.tpv_total),
            tpvSplitado: dinheiro(m.tpv_splitado),
            faixa: rotulo.faixaDoMes(m.faixa),
            unico: dinheiro(m.unico),
            anual: dinheiro(m.anual),
            mensalidade: dinheiro(m.mensalidade),
            abatimentoDoSetup: dinheiro(m.abatimento),
            receitaDoCliente: dinheiro(m.receita_cliente),
            comissaoDoAdquirente: dinheiro(m.comissao_adquirente),
            totalDoMes: dinheiro(m.total_mes),
          }),
        ),
        totais: {
          cliente: dinheiro(totais.cliente),
          adquirente: dinheiro(totais.adquirente),
          rap: dinheiro(totais.rap),
        },
        /*
          Os padrões da política que entraram nesta simulação, para o Claude
          não ler premissa vazia como zero. Só aparecem quando o campo não
          veio no pedido nem está gravado no negócio.
        */
        padroesDaPolitica: limpar({
          pctSplitadoPadrao:
            entrada.pctSplitado == null && detalhe.dados.premissas?.pct_splitado == null
              ? politica.pct_splitado_padrao
              : null,
          pctAdesaoPadrao:
            entrada.pctAdesao == null && detalhe.dados.premissas?.pct_adesao == null
              ? politica.adesao_padrao_pct
              : null,
          mesesRampaPadrao:
            entrada.mesesRampa == null && detalhe.dados.premissas?.meses_rampa == null
              ? politica.rampa_padrao_meses
              : null,
        }),
        conta: contaDaComissao(politica),
      });
    },
  );

  server.registerTool(
    "ver_proposta",
    {
      title: "Ver proposta",
      description:
        "Uma proposta com os itens, as cobranças e as condições. Devolve os dados, nunca o arquivo PDF. Em avisosDaPolitica vêm os avisos da política comercial gravados no envio para aprovação. A RAP e a comissão do adquirente não saem aqui: são internas e não entram em material de cliente.",
      inputSchema: p.verPropostaParams,
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const detalhe = await buscarProposta(id, supabase);
      if (detalhe.situacao === "erro") return responderErro(ERRO_CONSULTA);
      if (!detalhe.dados) return naoEncontrado("Proposta");

      const { proposta, textos, itens, alertasDaProposta } = detalhe.dados;

      return responder(
        limpar({
          id: proposta.id,
          numero: proposta.numero_versao ?? proposta.numero,
          versao: proposta.versao,
          versaoAtual: simNao(proposta.versao_atual),
          titulo: proposta.titulo,
          status: rotulo.statusProposta(proposta.status),
          formato: rotulo.formatoProposta(proposta.formato),
          cliente: proposta.cliente_nome,
          contato: proposta.contato_nome,
          contatoEmail: textos.contato_email,
          negocio: proposta.negocio_id
            ? { id: proposta.negocio_id, titulo: proposta.negocio_titulo }
            : null,
          validade: data(proposta.validade),
          vencida: simNao(proposta.vencida),
          criadoEm: dataHora(proposta.criado_em),
          criadoPor: proposta.criado_por_nome,
          enviadoEm: dataHora(proposta.enviado_em),
          totais: {
            unico: dinheiro(proposta.total_unico),
            mensal: dinheiro(proposta.total_mensal),
            // A cobrança de faixa Escala fica FORA do mensal: ela só passa a
            // valer quando o cliente chega à Escala (30/10/2026).
            anual: dinheiro(proposta.total_anual),
          },
          /*
            O retrato dos avisos de política, gravado quando a proposta foi
            para aprovação. É o que quem aprova leu, e não muda se o negócio
            mudar depois.
          */
          avisosDaPolitica: alertasDaProposta,
          itens: itens.map((item) =>
            limpar({
              nome: item.nome,
              linha: item.linha_nome,
              quantidade: item.quantidade,
              texto: item.texto_proposta,
              incluso: item.incluso,
              condicoes: item.condicoes,
              cobrancas: item.cobrancas.map((c) =>
                limpar({ resumo: resumoDaCobranca(c), valor: dinheiro(c.valor) }),
              ),
            }),
          ),
          condicoesGerais: textos.condicoes_gerais,
          observacoesInternas: textos.observacoes,
        }),
      );
    },
  );

  /* -------------------------------------------------------- Sequências */

  server.registerTool(
    "listar_sequencias",
    {
      title: "Listar sequências",
      description:
        "As sequências de e-mail, com a lista de contatos, por qual conta de Gmail cada uma envia, quantas etapas têm e quantos contatos estão em cada situação.",
      inputSchema: p.listarSequenciasParams,
      annotations: { readOnlyHint: true },
    },
    async ({ status, limite }) => {
      /*
        Por qual conta cada sequência envia (ADM-44, decisão 6). Desde que
        cada comercial envia do próprio Gmail, "a sequência X está ativa" sem
        dizer de qual caixa ela sai é meia resposta: quem pergunta quer saber
        se é a dele.

        O e-mail da conta entra; token, remetente e limite continuam fora, e
        conectar não virou ferramenta. Ver docs/discovery/mcp.md.
      */
      const [pagina, contas] = await Promise.all([
        paginar(
          (n) =>
            listarSequencias(
              { ...FILTROS_SEQUENCIAS_PADRAO, status: status ?? [], pagina: n },
              supabase,
            ),
          limite,
        ),
        contasParaSeletor(supabase),
      ]);
      if (!pagina) return responderErro(ERRO_CONSULTA);

      const porConta = new Map(contas.map((l) => [l.conta.id, l]));

      return responder({
        ...resumoDaLista(pagina, pagina.linhas.length),
        sequencias: pagina.linhas.map((s) => {
          const conta = s.sequencia.conta_envio_id
            ? porConta.get(s.sequencia.conta_envio_id)
            : null;

          return limpar({
            id: s.sequencia.id,
            nome: s.sequencia.nome,
            status: rotulo.statusSequencia(s.sequencia.status),
            lista: s.lista?.nome,
            listaDeTeste: s.lista ? simNao(s.lista.teste) : null,
            enviaPor: conta?.conta.email ?? null,
            enviaPorDe: conta?.donoNome ?? null,
            contaDeEnvio: conta ? rotuloDaConta(conta.situacao) : "Sem conta escolhida",
            etapas: s.etapas,
            duracaoEmDias: s.dias,
            ativos: s.ativos,
            responderam: s.responderam,
            concluiram: s.concluiram,
          });
        }),
      });
    },
  );

  server.registerTool(
    "ver_sequencia",
    {
      title: "Ver sequência",
      description:
        "Uma sequência com os passos (assunto e corpo de cada toque), por qual conta de Gmail ela envia e quantas inscrições estão em cada situação.",
      inputSchema: p.verSequenciaParams,
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const detalhe = await buscarSequencia(id, supabase);
      if (detalhe.situacao === "erro") return responderErro(ERRO_CONSULTA);
      if (!detalhe.dados) return naoEncontrado("Sequência");

      const { sequencia, passos, lista, conta, inscritos } = detalhe.dados;

      // Quem é o dono da caixa de envio. Uma consulta curta: `contas_envio`
      // tem uma linha por comercial.
      const contas = conta ? await contasParaSeletor(supabase) : [];
      const daConta = conta ? contas.find((l) => l.conta.id === conta.id) : null;

      const inscricoes = await listarInscricoes(
        id,
        FILTROS_INSCRICOES_PADRAO,
        passos.length,
        supabase,
      );

      const porSituacao =
        inscricoes.situacao === "ok"
          ? Object.fromEntries(
              Object.entries(inscricoes.dados.contagens)
                .filter(([chave]) => chave !== "todas")
                .map(([chave, quantos]) => [rotulo.statusInscricao(chave), quantos]),
            )
          : {};

      return responder(
        limpar({
          id: sequencia.id,
          nome: sequencia.nome,
          descricao: sequencia.descricao,
          status: rotulo.statusSequencia(sequencia.status),
          lista: lista ? limpar({ id: lista.id, nome: lista.nome, teste: simNao(lista.teste) }) : null,
          enviaPor: conta
            ? limpar({
                email: conta.email,
                de: daConta?.donoNome ?? null,
                situacao: rotuloDaConta(situacaoDaConta(conta)),
              })
            : null,
          janela: `${sequencia.janela_inicio} às ${sequencia.janela_fim}`,
          somenteDiasUteis: simNao(sequencia.somente_dias_uteis),
          inscritos,
          inscricoesPorSituacao: porSituacao,
          passos: passos.map((passo) =>
            limpar({
              ordem: passo.ordem,
              esperaEmDias: passo.espera_dias,
              tipoDeEnvio: rotulo.tipoDeEnvio(passo.tipo_envio),
              assunto: passo.assunto,
              corpo: passo.corpo,
            }),
          ),
        }),
      );
    },
  );


  /* ------------------------------------------------------------ Listas */

  server.registerTool(
    "listar_listas",
    {
      title: "Listar listas",
      description:
        "As listas de prospecção: quem recebe cada sequência. Traz os critérios de cada uma, quantos contatos estão nela agora, quantos entraram à mão e quais sequências a usam. Sem status, traz só as listas ativas.",
      inputSchema: p.listarListasParams,
      annotations: { readOnlyHint: true },
    },
    async ({ busca, status, limite }) => {
      const [pagina, lotes] = await Promise.all([
        paginar(
          (n) =>
            listarListas(
              { ...FILTROS_LISTAS_PADRAO, busca: busca ?? "", status, pagina: n },
              supabase,
            ),
          limite,
        ),
        lotesDisponiveis(supabase),
      ]);
      if (!pagina) return responderErro(ERRO_CONSULTA);

      return responder({
        ...resumoDaLista(pagina, pagina.linhas.length),
        // Os lotes vêm junto porque não existe ferramenta só para eles, e
        // sem a relação o Claude teria de adivinhar o texto do lote.
        lotesDisponiveis: lotes,
        listas: pagina.linhas.map((l) => resumoDaListaDeProspeccao(l)),
      });
    },
  );

  server.registerTool(
    "ver_lista",
    {
      title: "Ver lista",
      description:
        "Uma lista por inteiro: critérios, contatos postos e tirados à mão, as sequências que a usam, quantos contatos ela tem agora e uma amostra de quem está nela.",
      inputSchema: p.verListaParams,
      annotations: { readOnlyHint: true },
    },
    async ({ id, amostra }) => {
      const resultado = await buscarLista(id, supabase);
      if (resultado.situacao === "erro") return responderErro(ERRO_CONSULTA);
      if (!resultado.dados) return naoEncontrado("lista");

      const { lista, manuais, usos } = resultado.dados;

      const previa = await previaDaLista(
        id,
        { ...FILTROS_PREVIA_PADRAO },
        supabase,
      );
      if (previa.situacao === "erro") return responderErro(ERRO_CONSULTA);

      return responder(
        limpar({
          id: lista.id,
          nome: lista.nome,
          ativa: simNao(lista.ativa),
          listaDeTeste: simNao(lista.teste),
          criterios: criteriosEmTexto(lista),
          contatos: previa.dados.totalNaLista,
          pelosCriterios: previa.dados.pelosFiltros,
          aMao: previa.dados.aMao,
          postosAMao: manuais
            .filter((m) => m.tipo === "incluido")
            .map((m) => ({ id: m.contato_id, nome: m.nome, empresa: m.empresa })),
          tiradosAMao: manuais
            .filter((m) => m.tipo === "excluido")
            .map((m) =>
              limpar({
                id: m.contato_id,
                nome: m.nome,
                empresa: m.empresa,
                motivo: m.motivo,
              }),
            ),
          sequencias: usos.map((u) => ({
            id: u.id,
            nome: u.nome,
            status: rotulo.statusSequencia(u.status),
          })),
          amostra: previa.dados.linhas.slice(0, amostra).map((c) =>
            limpar({
              id: c.id,
              nome: c.nome,
              email: c.email,
              empresa: c.empresa,
              origem: c.origem === "manual" ? "à mão" : "critério",
            }),
          ),
        }),
      );
    },
  );

  // As de escrita moram em outro arquivo: são doze, e num arquivo só
  // isto passaria de mil linhas (ADM-52, etapa 3).
  registrarFerramentasDeEscrita(server, conexao);
}

/* ----------------------------------------------------------- Pedaços */

type LinhaDeNegocio = Awaited<ReturnType<typeof negociosDaEmpresa>>[number];
type LinhaDeTarefa = Awaited<ReturnType<typeof tarefasDoNegocio>>["abertas"][number];
type LinhaDeContatoDaEmpresa = NonNullable<
  Extract<Awaited<ReturnType<typeof buscarEmpresa>>, { situacao: "ok" }>["dados"]
>["contatos"][number];

function resumoDeNegocio(n: LinhaDeNegocio) {
  return limpar({
    id: n.id,
    titulo: n.titulo,
    empresa: n.empresa_nome,
    empresaId: n.empresa_id,
    contato: n.contato_nome,
    funil: n.funil_nome,
    etapa: n.etapa_nome,
    natureza: rotulo.natureza(n.natureza),
    aberto: simNao(n.aberto),
    diasNaEtapa: n.dias_na_etapa,
    responsavel: n.responsavel_nome,
    produtos: n.produtos,
    unico: dinheiro(n.valor_setup),
    mensal: dinheiro(n.valor_mensal),
    rap: dinheiro(n.rap),
    fap: dinheiro(n.rap),
    previsaoFechamento: data(n.previsao_fechamento),
    proximaTarefa: n.proxima_tarefa_titulo,
    proximaTarefaEm: dataHora(n.proxima_tarefa_em),
    semTarefa: simNao(n.sem_tarefa),
  });
}

function resumoDeTarefa(t: LinhaDeTarefa) {
  return limpar({
    id: t.id,
    titulo: t.titulo,
    tipo: t.tipo,
    venceEm: dataHora(t.vence_em),
    situacao: t.vencida ? "Vencida" : t.hoje ? "Hoje" : "Futura",
    responsavel: t.responsavel_nome,
    negocio: t.negocio_titulo,
    negocioId: t.negocio_id,
    empresa: t.empresa_nome,
    descricao: t.descricao,
  });
}

function linhaDeContato(c: LinhaDeContatoDaEmpresa) {
  return limpar({
    id: c.id,
    nome: nomeCompleto(c) || c.email || "Sem nome",
    cargo: c.cargo,
    email: c.email,
    telefone: c.telefone,
    qualidadeEmail: rotulo.qualidadeEmail(c.qualidade_email),
    papel: rotulo.papelContato(c.papel),
    descadastrado: simNao(!!c.descadastrado_em),
  });
}

/**
 * Os critérios da lista em texto, do jeito que a consulta mostra em Tag.
 *
 * "Sem critério" não é o mesmo que "sem filtro": desde a ADM-62, lista sem
 * critério nenhum resolve só os contatos postos à mão, e o texto precisa
 * dizer isso, senão o Claude lê "sem filtro" e entende "a base inteira".
 */
function criteriosEmTexto(lista: {
  segmentos: string[];
  lotes: string[];
  qualidades: string[];
  score_minimo: number | null;
  teste: boolean;
}) {
  if (lista.teste) return "Lista de teste: só os contatos postos à mão.";

  if (
    !temCriterio({
      segmentos: lista.segmentos ?? [],
      lotes: lista.lotes ?? [],
      qualidades: lista.qualidades ?? [],
      scoreMinimo: lista.score_minimo,
    })
  ) {
    return "Sem critério: entram só os contatos postos à mão.";
  }

  const partes: string[] = [];
  const segmentos = (lista.segmentos ?? []).map((v) => rotulo.segmento(v));
  if (segmentos.length) partes.push(`segmento ${segmentos.join(" ou ")}`);
  if ((lista.lotes ?? []).length) partes.push(`lote ${lista.lotes.join(" ou ")}`);
  const qualidades = (lista.qualidades ?? []).map((v) => rotulo.qualidadeEmail(v));
  if (qualidades.length) partes.push(`e-mail ${qualidades.join(" ou ")}`);
  if (lista.score_minimo != null) partes.push(`score molPay ${lista.score_minimo} ou mais`);

  return `Entra quem bate em todos: ${partes.join("; ")}.`;
}

function resumoDaListaDeProspeccao(l: {
  lista: {
    id: string;
    nome: string;
    ativa: boolean;
    teste: boolean;
    segmentos: string[];
    lotes: string[];
    qualidades: string[];
    score_minimo: number | null;
  };
  contatos: number;
  usos: { id: string; nome: string; status: string }[];
}) {
  return limpar({
    id: l.lista.id,
    nome: l.lista.nome,
    ativa: simNao(l.lista.ativa),
    listaDeTeste: simNao(l.lista.teste),
    criterios: criteriosEmTexto(l.lista),
    contatos: l.contatos,
    sequencias: l.usos.length
      ? l.usos.map((u) => `${u.nome} (${rotulo.statusSequencia(u.status)})`).join(", ")
      : null,
  });
}
