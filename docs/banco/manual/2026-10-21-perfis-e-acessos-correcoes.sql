-- Sistema Órbita · ADM-64 · Três correções sobre o SQL de perfis e acessos
--
-- Rodar no SQL Editor do HML (uqtyqpkzcocsaaoamlhy), SOBRE um banco que já
-- recebeu `2026-10-21-perfis-e-acessos.sql`.
--
-- NÃO APAGA DADOS. É idempotente: rodar duas vezes dá o mesmo resultado.
--
-- AS TRÊS JÁ FORAM APLICADAS NO HML, pelo Claude do Projeto, em 21/10/2026.
-- O arquivo fica como registro e para a aplicação no PROD. Repetir no HML
-- não faz mal: tudo aqui é idempotente.
--
-- As três também entraram no arquivo principal, nos lugares certos, para que
-- o PROD receba tudo numa passada só. Este arquivo existe para a aplicação
-- avulsa, sem reprocessar as policies inteiras.
--
-- ANTES DO PROD: o item 3 reescreve a `vw_contatos_lista` inteira, e o corpo
-- abaixo é o do HML. Confira que o PROD tem as mesmas colunas, na mesma
-- ordem, antes de rodar:
--
--   select pg_get_viewdef('public.vw_contatos_lista'::regclass, true);
--
-- A guarda que precede o `create or replace view` faz essa conferência
-- sozinha e para sem alterar nada se as colunas não baterem.
--
-- ----------------------------------------------------------------------
-- 1 · `pode_ver_cadastros()` passa a ignorar a área `hoje`
--
--     A área Hoje nunca fica em sem_acesso (é a tela de entrada, e
--     `guarda_area_hoje()` garante). Enquanto ela contava como "algum
--     acesso", TODO perfil tinha pelo menos uma linha diferente de
--     sem_acesso, e a função respondia sim para qualquer um — inclusive
--     para um perfil com tudo desligado, que lia a base de empresas e
--     contatos inteira. É a falha 2.2 dos testes.
--
-- 2 · Cinco views ganham `security_invoker = on`
--
--     View sem isso roda com os direitos do DONO e passa por cima de
--     qualquer policy: a regra de linha nova não valia para nada que
--     passasse por elas.
--
-- 3 · `esta_descadastrado()` e a `vw_contatos_lista`
--
--     Consequência direta do item 2. A coluna `descadastrado` lia
--     `descadastros` direto; com a view respeitando a policy de quem
--     consulta, quem não tem a área passou a ver `descadastrado = false`
--     em quem está na lista global. A tela, o Excel e o MCP ofereceriam
--     para abordagem alguém que pediu para sair, o que fere uma regra
--     inviolável (BIBLIA.md, seção 3).
--
--     A função responde sim ou não sem expor a lista, e a view passa a
--     chamá-la. Com isso o corpo da `vw_contatos_lista` passa a morar no
--     repositório, o que resolve uma pendência antiga.

begin;

/* ====================================================================== */
/* 1 · pode_ver_cadastros() ignora a área `hoje`                          */
/* ====================================================================== */

create or replace function public.pode_ver_cadastros()
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select case
    when not public.e_membro() then false
    when public.e_super_admin() then true
    else exists (
      select 1
        from public.membros m
        join public.perfis pf on pf.id = m.perfil_id and pf.ativo
        join public.perfil_permissoes pp on pp.perfil_id = pf.id
       where m.user_id = auth.uid()
         and pp.nivel <> 'sem_acesso'
         and pp.area <> 'hoje'
    )
  end;
$function$;

/* ====================================================================== */
/* 2 · As views respeitam a policy de quem consulta                       */
/* ====================================================================== */

-- Pula a view que não existir: o PROD e o HML não são idênticos (ver o
-- cabeçalho do arquivo principal, sobre `fila_liberacoes`).
do $$
declare
  v_view text;
begin
  foreach v_view in array array[
    'vw_empresas_lista', 'vw_contatos_lista', 'vw_fila_envios',
    'vw_fila_hoje', 'vw_precisa_acao'
  ] loop
    if to_regclass('public.' || quote_ident(v_view)) is null then
      raise notice 'View % não existe neste banco: pulada.', v_view;
      continue;
    end if;
    execute format('alter view public.%I set (security_invoker = on)', v_view);
  end loop;
end $$;

/* ====================================================================== */
/* 3 · A lista de descadastro responde sim ou não, sem se mostrar         */
/* ====================================================================== */

create or replace function public.esta_descadastrado(p_email text)
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select exists (
    select 1 from public.descadastros d
     where lower(d.email) = lower(btrim(coalesce(p_email, '')))
  );
$function$;

comment on function public.esta_descadastrado(text) is
  'Este e-mail pediu descadastro? Responde sim ou não sem expor a lista, para a regra valer também para quem não tem a área descadastros (ADM-64).';

revoke all on function public.esta_descadastrado(text) from public, anon;
grant execute on function public.esta_descadastrado(text) to authenticated;

/*
  O corpo inteiro, e não um remendo.

  A primeira versão deste arquivo tentava trocar só o trecho da coluna,
  lendo `pg_get_viewdef` e recortando do último `EXISTS` até ` AS
  descadastrado`. Estava errado: a coluna é

      ((c.descadastrado_em IS NOT NULL) OR (EXISTS (...))) AS descadastrado

  e o recorte levava junto os dois parênteses que fecham o `OR`, deixando a
  view desbalanceada. O `create or replace` falharia, então nada teria sido
  aplicado, mas o bloco não prestava. Com a definição escrita aqui, o corpo
  da `vw_contatos_lista` passa a morar no repositório, o que também resolve
  uma pendência antiga do estado-atual.md.

  A regra que muda é uma só: `EXISTS (select 1 from descadastros ...)` vira
  `public.esta_descadastrado(c.email)`. O resto é o que já estava no banco.

  `create or replace view` recusa mudança de nome, ordem ou tipo de coluna,
  então ele já é uma trava. A guarda abaixo chega antes, com uma mensagem
  que diz o que conferir — é ela que protege a aplicação no PROD, onde a
  view pode ter saído diferente.
*/
do $$
declare
  v_atual text;
  v_esperado constant text :=
    'id, empresa_id, empresa, cidade, uf, nome, sobrenome, nome_completo, '
    'email, cargo, telefone, papel, qualidade_email, origem_consentimento, '
    'descadastrado_em, descadastrado, ultima_inscricao_status, '
    'ultima_inscricao_sequencia, ultima_inscricao_em, criado_em, atualizado_em';
begin
  select string_agg(a.attname, ', ' order by a.attnum)
    into v_atual
    from pg_attribute a
   where a.attrelid = 'public.vw_contatos_lista'::regclass
     and a.attnum > 0
     and not a.attisdropped;

  if v_atual is distinct from v_esperado then
    raise exception
      'vw_contatos_lista tem outras colunas, ou noutra ordem, e o corpo abaixo não serve para este banco. Esperado: %. Encontrado: %. Nada foi alterado: rode "select pg_get_viewdef(''public.vw_contatos_lista''::regclass, true);", compare, e ajuste o create or replace antes de rodar de novo.',
      v_esperado, v_atual;
  end if;
end $$;

create or replace view public.vw_contatos_lista with (security_invoker = on) as
SELECT c.id, c.empresa_id, e.nome AS empresa, e.cidade, e.uf, c.nome, c.sobrenome,
  NULLIF(TRIM(BOTH FROM concat_ws(' '::text, c.nome, c.sobrenome)), ''::text) AS nome_completo,
  c.email, c.cargo, c.telefone, c.papel, c.qualidade_email, c.origem_consentimento, c.descadastrado_em,
  ((c.descadastrado_em IS NOT NULL) OR public.esta_descadastrado(c.email)) AS descadastrado,
  ui.status AS ultima_inscricao_status, ui.sequencia AS ultima_inscricao_sequencia, ui.inscrito_em AS ultima_inscricao_em,
  c.criado_em, c.atualizado_em
FROM public.contatos c
LEFT JOIN public.empresas e ON e.id = c.empresa_id
LEFT JOIN LATERAL (
  SELECT i.status, s.nome AS sequencia, i.inscrito_em
  FROM public.inscricoes i JOIN public.sequencias s ON s.id = i.sequencia_id
  WHERE i.contato_id = c.id ORDER BY i.inscrito_em DESC LIMIT 1
) ui ON true;

commit;

/* ====================================================================== */
/* Conferências · rodar depois do commit e LER o resultado                */
/* ====================================================================== */

-- A · A view já não cita `descadastros`, e usa a função.
select pg_get_viewdef('public.vw_contatos_lista'::regclass, true) as definicao;

-- B · As cinco views, e qualquer outra, com security_invoker. O esperado é
--     nenhuma linha.
select c.relname as view_sem_security_invoker
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'v'
   and coalesce(array_to_string(c.reloptions, ','), '') not like '%security_invoker=on%'
 order by 1;

-- C · A função responde, e não expõe a lista.
select public.esta_descadastrado((select email from public.descadastros limit 1)) as deveria_ser_true,
       public.esta_descadastrado('ninguem-aqui@exemplo.com') as deveria_ser_false;

-- D · Depois disto, rodar 2026-10-21-perfis-e-acessos-testes.sql inteiro.
--     Os itens 2.2, 2.5, 2.6 e 2.7 são os que guardam estas três correções.
