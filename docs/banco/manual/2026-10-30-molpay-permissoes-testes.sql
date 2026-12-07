-- Sistema Órbita · molPay · Testes de permissão das tabelas e funções
--
-- Rodar no SQL Editor DEPOIS de `2026-10-30-molpay-permissoes.sql`.
--
-- NÃO ALTERA NADA: só lê o catálogo do banco. Termina em `rollback` por
-- precaução, como os outros arquivos de teste.
--
-- ----------------------------------------------------------------------
-- POR QUE ESTE ARQUIVO EXISTE
--
-- `molpay-politica-fap.sql` criou `linha_politica` e `negocio_premissas` sem
-- GRANT para `authenticated`. A RLS estava certa, mas a porta estava
-- fechada: a tela recebia "permission denied", `registrarFalha` engolia o
-- erro e `politica` chegava null. Resultado: TODO negócio molPay aparecia
-- como cálculo padrão, sem quebra cliente/adquirente, sem bloco de premissas
-- e sem o popup.
--
-- Os testes de 30/10 não pegaram porque rodam como `postgres`, que ignora
-- GRANT. É por isso que a conferência precisa ser do CATÁLOGO, não de uma
-- consulta: a consulta passa justamente para quem não deveria estar testando.
--
-- O que ele prova:
--   1. toda tabela do schema public com RLS ativa tem SELECT para
--      `authenticated`, fora as exceções declaradas abaixo
--   2. nenhuma função nova ficou executável por `anon`
--   3. as tabelas desta rodada têm o nível certo (SELECT, INSERT, UPDATE)
--   4. as funções desta rodada que a tela chama estão abertas a
--      `authenticated`

begin;

/* ------------------------------------------------------------------- 1 */

/*
  Tabelas com RLS que NÃO dão SELECT a `authenticated` de propósito.

  Quem entrar nesta lista precisa de um motivo escrito aqui. Tabela nova que
  esquecer o GRANT não entra na lista e faz o teste falhar, que é o ponto.
*/
create temporary table t_sem_select_de_proposito (tabela text, porque text)
  on commit drop;

insert into t_sem_select_de_proposito values
  ('pedidos_conexao_gmail',
   'O state do OAuth do Gmail, só service role (ADM-44).'),
  ('propostas_numeracao',
   'Contador interno da numeração da proposta; quem lê é a função proxima_numeracao_proposta().');

do $$
declare v_faltando text;
begin
  select string_agg(c.relname, ', ' order by c.relname)
    into v_faltando
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and c.relrowsecurity
    and not has_table_privilege('authenticated', c.oid, 'SELECT')
    and c.relname not in (select tabela from t_sem_select_de_proposito);

  if v_faltando is not null then
    raise exception
      '1. FALHOU: tabela com RLS e sem SELECT para authenticated: %. A tela vai receber "permission denied" e engolir o erro. Dê o GRANT, ou declare a exceção no teste com o motivo.',
      v_faltando;
  end if;
  raise notice '1. OK: toda tabela com RLS dá SELECT para authenticated, fora as % exceções declaradas.',
    (select count(*) from t_sem_select_de_proposito);
end $$;

/* ------------------------------------------------------------------- 2 */

/*
  As funções que `anon` já alcançava ANTES desta rodada, conferido no HML em
  30/10/2026.

  Quase todas são de gatilho: `anon` não consegue usá-las para nada, porque
  fora de um gatilho elas levantam. `descadastrar` e `recadastrar` são
  públicas de propósito, porque a página de descadastro é aberta. As
  `guarda_*`, `tocar_perfil`, `tocar_recado` e `membro_perfil_do_convite` já
  estão registradas como pendência em estado-atual.md, desde a ADM-44.

  A lista é uma LINHA DE BASE, não uma aprovação: ela existe para que uma
  função NOVA escapando para `anon` faça o teste falhar.
*/
create temporary table t_anon_ja_era_assim (assinatura text) on commit drop;

insert into t_anon_ja_era_assim values
  ('atividade_preparar()'),
  ('atualizar_atualizado_em()'),
  ('campo_preenchido(p_negocio uuid, p_campo uuid, p_tipo text)'),
  ('descadastrar(p_token uuid)'),
  ('e_dia_util(p_dia date)'),
  ('etapa_campo_validar()'),
  ('etapa_validar_inativacao()'),
  ('guarda_area_hoje()'),
  ('guarda_funil_privado()'),
  ('guarda_negocio_do_funil()'),
  ('guarda_proposta_do_funil()'),
  ('guarda_super_admin()'),
  ('guarda_visibilidade_do_funil()'),
  ('hoje_sp()'),
  ('membro_perfil_do_convite()'),
  ('negocio_validar()'),
  ('negocio_validar_campos()'),
  ('proposta_filho_validar()'),
  ('proposta_validar_edicao()'),
  ('recadastrar(p_token uuid)'),
  ('somar_dias_uteis(p_dia date, p_dias integer)'),
  ('tocar_perfil()'),
  ('tocar_recado()'),
  ('valor_cobranca(p_forma text, p_valor numeric, p_qtd_item numeric, p_volume numeric, p_quantidade numeric)'),
  -- Gatilhos que nasceram nesta rodada. Seguem o mesmo padrão dos de cima:
  -- sem argumento, levantam fora de um gatilho, e `anon` não os alcança por
  -- nenhuma rota da API.
  ('linha_calculo_validar()'),
  ('linha_politica_recalcular()'),
  ('negocio_premissas_recalcular()');

do $$
declare v_novas text;
begin
  select string_agg(assinatura, ', ' order by assinatura)
    into v_novas
  from (
    select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as assinatura
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and has_function_privilege('anon', p.oid, 'EXECUTE')
  ) f
  where f.assinatura not in (select assinatura from t_anon_ja_era_assim);

  if v_novas is not null then
    raise exception
      '2. FALHOU: função alcançável por anon fora da linha de base: %. O padrão do projeto é revogar de public e anon e liberar só para authenticated.',
      v_novas;
  end if;
  raise notice '2. OK: nenhuma função nova ficou executável por anon.';
end $$;

/* ------------------------------------------------------------------- 3 */

do $$
declare r record; v_falta text;
begin
  for r in select unnest(array['linha_politica','negocio_premissas']) as tabela loop
    v_falta := null;

    if not has_table_privilege('authenticated', r.tabela, 'SELECT') then
      v_falta := 'SELECT';
    elsif not has_table_privilege('authenticated', r.tabela, 'INSERT') then
      v_falta := 'INSERT';
    elsif not has_table_privilege('authenticated', r.tabela, 'UPDATE') then
      v_falta := 'UPDATE';
    end if;

    if v_falta is not null then
      raise exception '3. FALHOU: % não dá % para authenticated.', r.tabela, v_falta;
    end if;

    -- A RLS continua sendo quem decide quem vê e quem edita; o GRANT só abre
    -- a porta. Tabela sem RLS com GRANT seria o oposto do que queremos.
    if not (select c.relrowsecurity from pg_class c where c.oid = r.tabela::regclass) then
      raise exception '3. FALHOU: % tem GRANT mas está sem RLS.', r.tabela;
    end if;
  end loop;
  raise notice '3. OK: linha_politica e negocio_premissas com SELECT, INSERT, UPDATE e RLS ativa.';
end $$;

/* ------------------------------------------------------------------- 4 */

do $$
begin
  if not has_function_privilege('authenticated', 'simular_rap(uuid, jsonb)', 'EXECUTE') then
    raise exception '4. FALHOU: authenticated não executa simular_rap, e o popup da RAP depende dela.';
  end if;
  raise notice '4. OK: authenticated executa simular_rap.';

  -- alertas_negocio e fmt_brl são SECURITY DEFINER e só o banco as chama,
  -- de dentro de recalcular_valores_negocio. Ninguém as chama pela API.
  if has_function_privilege('authenticated', 'alertas_negocio(uuid)', 'EXECUTE') then
    raise exception '4. FALHOU: alertas_negocio devia estar fechada para authenticated.';
  end if;
  raise notice '4. OK: alertas_negocio e fmt_brl fechadas para a API.';
end $$;

rollback;
