-- Sistema Órbita · ADM-73 · A cobrança é configurada na etapa
--
-- Rodar no SQL Editor do HML (uqtyqpkzcocsaaoamlhy), SOBRE um banco que já
-- recebeu a ADM-66 e a rodada do molPay de 30/10. Depois de validado pelo
-- Felipe, repetir igual no PROD (lqkbuaghfyfddsxlfgyc).
--
-- NÃO APAGA DADOS. Acrescenta uma coluna e troca o corpo de UMA view.
--
-- É IDEMPOTENTE: rodar duas vezes dá o mesmo resultado. A carga inicial das
-- etapas congeladas roda UMA VEZ SÓ, na aplicação em que a coluna nasce —
-- ver a seção 1. Depois disso quem manda é o que está configurado na tela, e
-- uma segunda execução não desfaz isso.
--
-- PARA se a `vw_negocios_lista` não existir: sem ela não há o que ajustar, e
-- criar do zero aqui esconderia uma migration que faltou.
--
-- ----------------------------------------------------------------------
-- ONDE ELE JÁ RODOU
--
-- APLICADO NO HML EM 09/11/2026 (uqtyqpkzcocsaaoamlhy), pelo Claude do
-- Projeto, e conferido: `pede_tarefa` existe, a etapa Congelado ficou sem
-- cobrar nada, as duas views seguem com `security_invoker = on` e `select`
-- para `authenticated`, e os alertas `sem_tarefa` caíram de 3 para 2.
--
-- APLICADO NO PROD EM 09/11/2026 (lqkbuaghfyfddsxlfgyc), pelo Claude do
-- Projeto, e conferido: `pede_tarefa` existe em `funil_etapas`, a etapa
-- Congelado ficou `pede_tarefa = false` e `dias_limite = null`, a
-- `vw_negocios_lista` recebeu `pede_tarefa` e `dias_limite` no fim, as views
-- seguem com `security_invoker = on` e `select` para `authenticated`, e os
-- alertas `sem_tarefa` caíram de 14 para 12.
--
-- A PRIMEIRA VERSÃO DESTE ARQUIVO terminou com `relation "t_nasceu_agora"
-- does not exist` na aplicação do HML: o SQL EDITOR DO SUPABASE NÃO EXECUTA
-- O SCRIPT COMO UMA TRANSAÇÃO SÓ, e a tabela temporária que guardava a
-- guarda da carga inicial não atravessava os statements. Corrigido na seção
-- 1, que não usa mais temporária nenhuma. Rodar o arquivo corrigido de novo
-- em qualquer um dos dois bancos é inofensivo: a coluna já existe, então a
-- carga inicial é pulada.
--
-- ----------------------------------------------------------------------
-- POR QUÊ
--
-- Negócio em etapa de natureza CONGELADA continuava cobrado na tela Hoje:
-- entrava em "sem próximo passo" por não ter tarefa agendada, e entraria em
-- "Negócios parados" se a etapa tivesse prazo. Congelar é justamente dizer
-- "não quero ver isso agora", e a tela respondia cobrando.
--
-- O conserto NÃO é uma exceção para `congelado`. Natureza é o que a etapa
-- SIGNIFICA no funil; se ela também decidir quem é cobrado, cada natureza
-- nova vira um `case` novo na view, e um funil que queira uma etapa de
-- espera sem natureza congelada não tem como pedir isso. A cobrança passa a
-- ser CONFIGURAÇÃO DA ETAPA, em duas perguntas independentes:
--
--   1. `funil_etapas.pede_tarefa`  a etapa cobra próximo passo?
--   2. `funil_etapas.dias_limite`  em quantos dias ela alerta? Null: nunca.
--
-- SÓ A PRIMEIRA É NOVA. `dias_limite` já existe desde a ADM-66, já é
-- nullable e null JÁ SIGNIFICA "sem prazo": a `vw_negocios_atencao` já
-- filtra `dias_limite is not null` no motivo `parado`. O que muda nele é o
-- nome que a tela dá a isso — de "sem prazo" por omissão para uma opção que
-- se escolhe — e nada no banco. NÃO HÁ PRAZO PADRÃO EM LUGAR NENHUM:
-- `criarEtapa` nunca mandou `dias_limite`, então etapa nova já nascia sem
-- prazo, e segue assim.
--
-- A `vw_negocios_atencao` NÃO MUDA. O motivo `parado` já lê só o prazo, e o
-- `b.natureza not in ('ganho','perdido')` que sobra nele é redundante: o
-- `where n.aberto` do CTE já tira ganho, perdido, cancelado e finalizado.
-- Mexer nela seria recriar uma view para não mudar comportamento nenhum.
--
-- UMA REGRA, UM LUGAR. `sem_tarefa` é calculado na `vw_negocios_lista`, e é
-- de lá que a tela Hoje, o kanban, a lista, o Excel, o filtro "sem tarefa" e
-- o contador de "negócios sem tarefa" leem. Por isso `pede_tarefa` entra NA
-- BASE, e não na view de atenção: posto só na de cima, o kanban continuaria
-- marcando "Sem tarefa" num negócio congelado que a tela Hoje já tinha
-- parado de cobrar.

begin;

/* ====================================================================== */
/* 0 · A view que este arquivo troca precisa existir                      */
/* ====================================================================== */

do $$
begin
  if to_regclass('public.vw_negocios_lista') is null then
    raise exception
      'A view vw_negocios_lista não existe neste banco. Aplique as migrations anteriores antes desta. Nada foi alterado.';
  end if;
end $$;

/* ====================================================================== */
/* 1 · "Pede tarefa?" na etapa, e a carga inicial                         */
/* ====================================================================== */

/*
  A COLUNA E A CARGA INICIAL NO MESMO BLOCO, de propósito.

  A primeira versão deste arquivo guardava "a coluna nasceu agora?" numa
  tabela temporária `on commit drop`, lida por um segundo bloco mais
  adiante. No psql funciona; no SQL Editor do Supabase, NÃO: ele não executa
  o script como uma transação só, então a temporária morria antes do bloco
  que a lia, e a aplicação no HML em 09/11/2026 terminou com

      relation "t_nasceu_agora" does not exist

  no bloco de conferências. A coluna e a carga tinham entrado — o que
  quebrou foi a leitura da guarda —, mas um arquivo de migration não pode
  depender de como o editor agrupa statements.

  Aqui a pergunta e a resposta vivem no mesmo bloco: `v_primeira` é variável
  de PL/pgSQL, não atravessa statement nenhum, e some com o bloco.

  O DDL e o UPDATE saem por `execute` porque o PL/pgSQL prepara cada
  statement na primeira vez que ele roda: escrito direto, o
  `set pede_tarefa = ...` seria preparado contra um catálogo em que a coluna
  pode ainda não existir.
*/
do $$
declare
  v_primeira boolean;
  v_etapas integer := 0;
begin
  v_primeira := not exists (
    select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = 'funil_etapas'
       and column_name = 'pede_tarefa'
  );

  execute 'alter table public.funil_etapas
             add column if not exists pede_tarefa boolean not null default true';

  /*
    Toda etapa fica `pede_tarefa = true` e com o prazo que já tinha — é o
    `default` da coluna, então não há nada a fazer por elas.

    As de natureza CONGELADA passam a não cobrar nada: é a tradução do que
    era sintoma de bug para a configuração nova, e é o que faz o ajuste
    valer sem reconfigurar funil por funil.

    SÓ NA PRIMEIRA APLICAÇÃO. Se amanhã alguém religar a cobrança numa etapa
    congelada, rodar este arquivo de novo não pode desligá-la outra vez: a
    configuração é de quem cuida do funil, não deste arquivo.
  */
  if v_primeira then
    execute 'update public.funil_etapas
                set pede_tarefa = false,
                    dias_limite = null
              where natureza = ''congelado''';

    get diagnostics v_etapas = row_count;
    raise notice 'Carga inicial: % etapa(s) de natureza congelada passaram para "não pede tarefa" e "sem prazo".', v_etapas;
  else
    raise notice 'A coluna pede_tarefa já existia: a carga inicial das etapas congeladas foi PULADA, para não desfazer o que está configurado na tela.';
  end if;
end $$;

comment on column public.funil_etapas.pede_tarefa is
  'A etapa cobra próximo passo? Desligada, negócio nesta etapa nunca aparece como "sem tarefa", na tela Hoje nem no kanban. Independe da natureza (ADM-73).';

/* O prazo não muda de tipo nem de regra; muda o nome que a tela dá ao null. */
comment on column public.funil_etapas.dias_limite is
  'Prazo na etapa, em dias: passou disso, o negócio aparece como parado na tela Hoje. Null é "Sem prazo", e o negócio fica o tempo que precisar. Independe da natureza (ADM-66, ADM-73).';

/* ====================================================================== */
/* 2 · `sem_tarefa` passa a respeitar "pede tarefa?"                       */
/* ====================================================================== */

/*
  O corpo é o da rodada do molPay de 30/10, com três mudanças:

    1. `sem_tarefa` ganhou `AND e.pede_tarefa`.
    2. `e.pede_tarefa` e `e.dias_limite` entram como colunas novas NO FIM —
       `create or replace view` só aceita acrescentar no fim, e a tela e o
       MCP precisam delas para mostrar a configuração da etapa sem uma
       segunda consulta.
    3. `security_invoker = on` vai escrito, como nas outras trocas: a view
       confia na regra de linha de quem consulta, e perder a opção numa
       troca passaria por cima da visibilidade de funil da ADM-65.

  `aberto` fica como está. Ele é a regra de "negócio fechado não é cobrado",
  e congelado continua contando como ABERTO: um negócio congelado não saiu
  do funil, ele só não está sendo tocado agora (BIBLIA, seção 3).
*/
create or replace view public.vw_negocios_lista with (security_invoker = on) as
 SELECT n.id,
    n.titulo,
    n.funil_id,
    f.nome AS funil_nome,
    n.etapa_id,
    e.nome AS etapa_nome,
    e.ordem AS etapa_ordem,
    e.natureza,
    e.natureza <> ALL (ARRAY['ganho'::text, 'perdido'::text, 'cancelado'::text, 'finalizado'::text]) AS aberto,
    n.empresa_id,
    em.nome AS empresa_nome,
    n.contato_id,
    TRIM(BOTH FROM concat_ws(' '::text, c.nome, c.sobrenome)) AS contato_nome,
    c.email AS contato_email,
    n.responsavel_id,
    m.nome AS responsavel_nome,
    n.previsao_fechamento,
    n.valor_setup,
    n.valor_mensal,
    COALESCE(p.soma_setup, 0::numeric) AS soma_setup,
    COALESCE(p.soma_mensal, 0::numeric) AS soma_mensal,
    COALESCE(p.produtos, ''::text) AS produtos,
    COALESCE(p.produto_ids, '{}'::uuid[]) AS produto_ids,
    n.motivo_perda_id,
    mp.nome AS motivo_perda_nome,
    n.motivo_perda_obs,
    n.etapa_desde,
    CURRENT_DATE - (n.etapa_desde AT TIME ZONE 'America/Sao_Paulo'::text)::date AS dias_na_etapa,
    n.fechado_em,
    n.criado_em,
    n.atualizado_em,
    t.id AS proxima_tarefa_id,
    t.tipo AS proxima_tarefa_tipo,
    t.titulo AS proxima_tarefa_titulo,
    t.vence_em AS proxima_tarefa_em,
    -- ADM-73: etapa que não pede tarefa nunca fica "sem tarefa".
    (e.natureza <> ALL (ARRAY['ganho'::text, 'perdido'::text, 'cancelado'::text, 'finalizado'::text])) AND e.pede_tarefa AND t.id IS NULL AS sem_tarefa,
    COALESCE(v.vencidas, 0::bigint) AS tarefas_vencidas,
    n.valor_anual,
    n.rap,
    n.rap_cliente,
    n.rap_adquirente,
    n.rap_calculo,
    n.rap_alertas,
    -- ADM-73, colunas novas no fim: a configuração de cobrança da etapa.
    e.pede_tarefa,
    e.dias_limite
   FROM negocios n
     JOIN funis f ON f.id = n.funil_id
     JOIN funil_etapas e ON e.id = n.etapa_id
     LEFT JOIN empresas em ON em.id = n.empresa_id
     LEFT JOIN contatos c ON c.id = n.contato_id
     LEFT JOIN membros m ON m.user_id = n.responsavel_id
     LEFT JOIN motivos_perda mp ON mp.id = n.motivo_perda_id
     LEFT JOIN LATERAL ( SELECT sum(np.valor_setup * np.quantidade) AS soma_setup,
            sum(np.valor_mensal * np.quantidade) AS soma_mensal,
            string_agg(pr.nome, ', '::text ORDER BY pr.nome) AS produtos,
            array_agg(np.produto_id) AS produto_ids
           FROM negocio_produtos np
             JOIN produtos pr ON pr.id = np.produto_id
          WHERE np.negocio_id = n.id) p ON true
     LEFT JOIN LATERAL ( SELECT a.id,
            a.tipo,
            a.titulo,
            a.vence_em
           FROM atividades a
          WHERE a.negocio_id = n.id AND a.concluida = false AND (a.tipo = ANY (ARRAY['ligacao'::text, 'reuniao'::text, 'email'::text, 'whatsapp'::text, 'linkedin'::text, 'plano'::text, 'dossie'::text])) AND a.vence_em >= now()
          ORDER BY a.vence_em
         LIMIT 1) t ON true
     LEFT JOIN LATERAL ( SELECT count(*) AS vencidas
           FROM atividades a
          WHERE a.negocio_id = n.id AND a.concluida = false AND (a.tipo = ANY (ARRAY['ligacao'::text, 'reuniao'::text, 'email'::text, 'whatsapp'::text, 'linkedin'::text, 'plano'::text, 'dossie'::text])) AND a.vence_em < now()) v ON true;

/*
  AS TAREFAS EM SI NÃO MUDAM. `proxima_tarefa_*` e `tarefas_vencidas` são
  lidos das `atividades` sem olhar a etapa: tarefa marcada à mão num negócio
  de etapa que não cobra continua aparecendo no bloco Tarefas e continua
  contando como vencida. A regra nova é só sobre o ALERTA AUTOMÁTICO.
*/

/* ---------------------------------------------------------------- GRANT */

/*
  `create or replace view` preserva o grant, mas as duas linhas ficam aqui
  de propósito: foi a falta delas que derrubou a primeira aplicação da
  ADM-66 no HML, com "permission denied for view", e um arquivo que recria
  view sem reafirmar o grant é um convite a repetir isso.
*/
revoke all on public.vw_negocios_lista from anon, authenticated;
grant select on public.vw_negocios_lista to authenticated;

commit;

/* ====================================================================== */
/* 3 · Conferências · rodar depois do commit e LER o resultado            */
/* ====================================================================== */

-- 3.1 · A coluna nasceu como deve. Esperado: boolean, NO, true.
select column_name, data_type, is_nullable, column_default
  from information_schema.columns
 where table_schema = 'public' and table_name = 'funil_etapas'
   and column_name in ('pede_tarefa', 'dias_limite')
 order by column_name;

-- 3.2 · QUANTAS ETAPAS FICARAM SEM COBRANÇA. É o número do relatório.
select count(*) as etapas_sem_cobranca
  from public.funil_etapas
 where not pede_tarefa and dias_limite is null;

-- 3.3 · O retrato por etapa, para conferir funil a funil.
select f.nome as funil, e.nome as etapa, e.natureza,
       e.pede_tarefa, e.dias_limite, e.ativa
  from public.funil_etapas e
  join public.funis f on f.id = e.funil_id
 order by f.ordem, e.ordem;

-- 3.4 · Nenhuma etapa congelada sobrou cobrando. Esperado: nenhuma linha.
select f.nome as funil, e.nome as etapa, e.pede_tarefa, e.dias_limite
  from public.funil_etapas e
  join public.funis f on f.id = e.funil_id
 where e.natureza = 'congelado'
   and (e.pede_tarefa or e.dias_limite is not null)
 order by f.ordem, e.ordem;

-- 3.5 · Alertas por motivo, DEPOIS da regra.
select motivo, count(*) as quantos
  from public.vw_negocios_atencao
 group by motivo order by motivo;

-- 3.6 · QUANTOS ALERTAS DEIXARAM DE APARECER por causa da regra nova.
--       Reconstrói o `sem_tarefa` de antes (natureza manda, `pede_tarefa`
--       não existe) e tira o que a view entrega agora. É o segundo número
--       do relatório. `parado` não entra: ele não mudou de regra.
select count(*) as sem_tarefa_que_sumiram
  from public.vw_negocios_lista n
 where n.aberto
   and n.proxima_tarefa_id is null   -- o `sem_tarefa` de antes da ADM-73
   and not n.sem_tarefa;             -- e que agora não é mais alerta

-- 3.7 · A view segue com security_invoker. Esperado: on.
select c.relname, array_to_string(c.reloptions, ', ') as opcoes
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and c.relname in ('vw_negocios_lista', 'vw_negocios_atencao');

-- 3.8 · Nenhuma view do schema sem grant para authenticated. Esperado: nada.
select c.relname as view_sem_grant
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'v'
   and not has_table_privilege('authenticated', c.oid, 'select')
 order by 1;

-- 3.9 · Depois disto, rodar 2026-11-09-cobranca-por-etapa-testes.sql.
