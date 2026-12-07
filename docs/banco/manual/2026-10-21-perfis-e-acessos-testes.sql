-- Sistema Órbita · ADM-64 · Testes de banco dos perfis e acessos
--
-- Rodar no SQL Editor DEPOIS de aplicar 2026-10-21-perfis-e-acessos.sql.
--
-- NÃO ALTERA NADA: o arquivo inteiro roda dentro de uma transação que termina
-- em `rollback`. Ele mexe no perfil de um membro de verdade e cria uma conexão
-- MCP de mentira só para poder perguntar ao banco como quem está logado; o
-- rollback desfaz os dois. Se o script parar no meio por causa de uma falha,
-- a própria exceção aborta a transação, e nada fica gravado.
--
-- O que ele prova, para um perfil de cada nível:
--   1. ler e escrever em cada uma das onze áreas
--   2. as policies de verdade, não só a função: ler negócio, gravar em área
--      sem permissão, as views com `security_invoker` e a lista de
--      descadastro valendo para quem não tem a área
--   3. o último Super Admin não pode ser removido
--   4. aprovar proposta sem permissão é recusado
--
-- COMO ELE SE PASSA POR UM USUÁRIO
--
-- `pode()` chama `e_membro()`, que exige MFA e aparelho aprovado OU uma
-- conexão MCP autorizada. O SQL Editor não tem cookie de aparelho nenhum,
-- então o teste usa o segundo caminho: cria a conexão, e monta um JWT de
-- mentira com `sub`, `aal` e `client_id`. É o mesmo caminho que o Claude usa
-- todo dia, não um atalho inventado para o teste.

begin;

/* ---------------------------------------------------------- Preparação */

-- O membro cobaia: o primeiro Super Admin, que é quem com certeza existe.
-- Ele é rebaixado dentro da transação e volta ao normal no rollback.
create temporary table t_cobaia on commit drop as
select m.user_id, m.email, m.super_admin as super_admin_antes, m.perfil_id as perfil_antes
  from public.membros m
 where m.super_admin
 order by m.criado_em
 limit 1;

do $$
begin
  if not exists (select 1 from t_cobaia) then
    raise exception 'Nenhum Super Admin no banco. Aplique a migration antes dos testes.';
  end if;
end $$;

-- A conexão MCP que faz `e_membro()` dizer sim no SQL Editor.
insert into public.conexoes_mcp (user_id, client_id, nome_cliente)
select user_id, 'teste-adm-64', 'Teste ADM-64' from t_cobaia
on conflict (user_id, client_id) do update set revogado_em = null;

-- Três perfis de teste, um por nível, com as onze áreas no mesmo nível.
insert into public.perfis (nome, descricao, aprovar_propostas) values
  ('ZZ teste sem acesso', 'Perfil de teste do ADM-64.', false),
  ('ZZ teste visualiza',  'Perfil de teste do ADM-64.', false),
  ('ZZ teste edita',      'Perfil de teste do ADM-64.', false);

-- Hoje nunca desce de visualiza: a trava do banco faria o insert falhar.
-- O teste respeita a trava e confere esse caso à parte, no item 1.4.
insert into public.perfil_permissoes (perfil_id, area, nivel)
select p.id,
       a.area,
       case
         when a.area = 'hoje' and p.nome = 'ZZ teste sem acesso' then 'visualiza'
         when p.nome = 'ZZ teste sem acesso' then 'sem_acesso'
         when p.nome = 'ZZ teste visualiza' then 'visualiza'
         else 'edita'
       end
  from public.perfis p
  cross join (values
    ('hoje'), ('negocios'), ('tarefas'), ('propostas'), ('empresas'),
    ('contatos'), ('listas'), ('sequencias'), ('formularios'),
    ('descadastros'), ('configuracoes')
  ) as a(area)
 where p.nome like 'ZZ teste %';

/* ------------------------------------------- Como "virar" o usuário cobaia */

create or replace function pg_temp.virar_cobaia() returns void
language plpgsql as $$
declare v_id uuid;
begin
  select user_id into v_id from t_cobaia;
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_id, 'role', 'authenticated', 'aal', 'aal1',
                      'client_id', 'teste-adm-64')::text,
    true);
end $$;

create or replace function pg_temp.usar_perfil(p_nome text) returns void
language plpgsql as $$
begin
  update public.membros
     set super_admin = false,
         perfil_id = (select id from public.perfis where nome = p_nome)
   where user_id = (select user_id from t_cobaia);
end $$;

create or replace function pg_temp.virar_super_admin() returns void
language plpgsql as $$
begin
  update public.membros set super_admin = true
   where user_id = (select user_id from t_cobaia);
end $$;

select pg_temp.virar_cobaia();

/* ====================================================================== */
/* 1 · Ler e escrever em cada área, por nível                             */
/* ====================================================================== */

-- 1.1 · Sem acesso: não lê nem escreve em nenhuma área (fora Hoje, que o
--       banco não deixa desligar).
select pg_temp.usar_perfil('ZZ teste sem acesso');

do $$
declare a text; falhas text := '';
begin
  foreach a in array array['negocios','tarefas','propostas','empresas','contatos',
                           'listas','sequencias','formularios','descadastros',
                           'configuracoes'] loop
    if public.pode(a, 'visualiza') then falhas := falhas || a || ' leu; '; end if;
    if public.pode(a, 'edita') then falhas := falhas || a || ' escreveu; '; end if;
  end loop;
  if falhas <> '' then
    raise exception 'FALHOU 1.1 · perfil sem acesso alcançou: %', falhas;
  end if;
  if not public.pode('hoje', 'visualiza') then
    raise exception 'FALHOU 1.1 · Hoje deveria estar sempre visível.';
  end if;
  raise notice 'OK 1.1 · perfil sem acesso não lê nem escreve em nenhuma área.';
end $$;

-- 1.2 · Visualiza: lê todas, não escreve em nenhuma.
select pg_temp.usar_perfil('ZZ teste visualiza');

do $$
declare a text; falhas text := '';
begin
  foreach a in array array['hoje','negocios','tarefas','propostas','empresas',
                           'contatos','listas','sequencias','formularios',
                           'descadastros','configuracoes'] loop
    if not public.pode(a, 'visualiza') then falhas := falhas || a || ' não leu; '; end if;
    if public.pode(a, 'edita') then falhas := falhas || a || ' escreveu; '; end if;
  end loop;
  if falhas <> '' then
    raise exception 'FALHOU 1.2 · perfil visualiza: %', falhas;
  end if;
  raise notice 'OK 1.2 · perfil visualiza lê as onze áreas e não escreve em nenhuma.';
end $$;

-- 1.3 · Edita: lê e escreve em todas.
select pg_temp.usar_perfil('ZZ teste edita');

do $$
declare a text; falhas text := '';
begin
  foreach a in array array['hoje','negocios','tarefas','propostas','empresas',
                           'contatos','listas','sequencias','formularios',
                           'descadastros','configuracoes'] loop
    if not public.pode(a, 'visualiza') then falhas := falhas || a || ' não leu; '; end if;
    if not public.pode(a, 'edita') then falhas := falhas || a || ' não escreveu; '; end if;
  end loop;
  if falhas <> '' then
    raise exception 'FALHOU 1.3 · perfil edita: %', falhas;
  end if;
  raise notice 'OK 1.3 · perfil edita lê e escreve nas onze áreas.';
end $$;

-- 1.4 · A trava da área Hoje: ninguém consegue desligá-la.
do $$
begin
  begin
    update public.perfil_permissoes set nivel = 'sem_acesso'
     where area = 'hoje'
       and perfil_id = (select id from public.perfis where nome = 'ZZ teste edita');
    raise exception 'FALHOU 1.4 · o banco deixou a área Hoje ficar sem acesso.';
  exception when sqlstate 'P0001' then
    if sqlerrm like 'FALHOU%' then raise; end if;
    raise notice 'OK 1.4 · a área Hoje não pode ficar sem acesso (%).', sqlerrm;
  end;
end $$;

-- 1.5 · Super Admin alcança tudo, mesmo com perfil de sem acesso.
select pg_temp.usar_perfil('ZZ teste sem acesso');
select pg_temp.virar_super_admin();

do $$
declare a text; falhas text := '';
begin
  foreach a in array array['hoje','negocios','tarefas','propostas','empresas',
                           'contatos','listas','sequencias','formularios',
                           'descadastros','configuracoes'] loop
    if not public.pode(a, 'edita') then falhas := falhas || a || '; '; end if;
  end loop;
  if falhas <> '' then
    raise exception 'FALHOU 1.5 · Super Admin não alcançou: %', falhas;
  end if;
  if not public.e_super_admin() then
    raise exception 'FALHOU 1.5 · e_super_admin() disse não para um Super Admin.';
  end if;
  raise notice 'OK 1.5 · Super Admin edita as onze áreas, qualquer que seja o perfil.';
end $$;

/* ====================================================================== */
/* 2 · As policies de verdade, não só a função                            */
/* ====================================================================== */

/*
  Até aqui o teste perguntou a `pode()`. Daqui para baixo ele passa pela
  regra de linha, como o app passa: troca para o papel `authenticated`, que
  é o único que a RLS vale. O `set local` morre no rollback.
*/

-- 2.1 · Visualiza lê negócios e não consegue gravar.
select pg_temp.usar_perfil('ZZ teste visualiza');

do $$
declare v_lidos integer; v_gravados integer;
begin
  set local role authenticated;

  select count(*) into v_lidos from public.negocios;

  with mexidos as (
    update public.negocios set titulo = titulo
     where id = (select id from public.negocios limit 1)
    returning 1
  )
  select count(*) into v_gravados from mexidos;

  reset role;

  if v_gravados <> 0 then
    raise exception 'FALHOU 2.1 · perfil visualiza gravou em negocios.';
  end if;
  raise notice 'OK 2.1 · perfil visualiza leu % negócios e gravou 0.', v_lidos;
exception when others then
  reset role;
  raise;
end $$;

-- 2.2 · Sem acesso não lê negócios, e ainda assim lê empresa e contato,
--       que é a regra de cadastro lido por várias áreas. Com TUDO em
--       sem_acesso a pessoa não lê nem o cadastro.
select pg_temp.usar_perfil('ZZ teste sem acesso');

do $$
declare v_negocios integer; v_empresas integer;
begin
  set local role authenticated;
  select count(*) into v_negocios from public.negocios;
  select count(*) into v_empresas from public.empresas;
  reset role;

  if v_negocios <> 0 then
    raise exception 'FALHOU 2.2 · perfil sem acesso leu % negócios.', v_negocios;
  end if;
  if v_empresas <> 0 then
    raise exception 'FALHOU 2.2 · perfil com tudo em sem acesso leu % empresas.', v_empresas;
  end if;
  raise notice 'OK 2.2 · perfil sem acesso não lê negócios nem empresas.';
exception when others then
  reset role;
  raise;
end $$;

-- 2.3 · Escrita em área sem permissão é recusada pelo banco, não só escondida.
select pg_temp.usar_perfil('ZZ teste visualiza');

do $$
begin
  set local role authenticated;
  begin
    insert into public.descadastros (email, motivo)
    values ('teste-adm-64@exemplo.com', 'teste');
    reset role;
    raise exception 'FALHOU 2.3 · perfil visualiza gravou em descadastros.';
  exception
    when insufficient_privilege then
      reset role;
      raise notice 'OK 2.3 · insert em descadastros recusado pela regra de linha.';
    when others then
      reset role;
      if sqlerrm like 'FALHOU%' then raise; end if;
      raise notice 'OK 2.3 · insert em descadastros recusado (%).', sqlerrm;
  end;
end $$;

-- 2.4 · Só Super Admin mexe em perfis.
do $$
begin
  set local role authenticated;
  begin
    insert into public.perfis (nome) values ('ZZ teste intruso');
    reset role;
    raise exception 'FALHOU 2.4 · quem não é Super Admin criou um perfil.';
  exception
    when insufficient_privilege then
      reset role;
      raise notice 'OK 2.4 · criar perfil é só do Super Admin.';
    when others then
      reset role;
      if sqlerrm like 'FALHOU%' then raise; end if;
      raise notice 'OK 2.4 · criar perfil recusado (%).', sqlerrm;
  end;
end $$;

-- 2.5 · As views respeitam a policy de quem consulta.
--       Antes de 21/10/2026 estas duas estavam sem `security_invoker` e
--       entregavam a fila inteira para qualquer um.
select pg_temp.usar_perfil('ZZ teste sem acesso');

do $$
declare v_hoje integer; v_envios integer; v_total_hoje integer; v_total_envios integer;
begin
  -- Quanto existe, sem regra de linha nenhuma, para saber se o teste vale.
  select count(*) into v_total_hoje from public.vw_fila_hoje;
  select count(*) into v_total_envios from public.vw_fila_envios;

  set local role authenticated;
  select count(*) into v_hoje from public.vw_fila_hoje;
  select count(*) into v_envios from public.vw_fila_envios;
  reset role;

  if v_hoje <> 0 or v_envios <> 0 then
    raise exception 'FALHOU 2.5 · perfil sem acesso a sequências leu % linha(s) de vw_fila_hoje e % de vw_fila_envios.', v_hoje, v_envios;
  end if;

  if v_total_hoje = 0 and v_total_envios = 0 then
    raise notice 'OK 2.5 · leu 0 das duas filas, mas as duas estão vazias no banco: o teste não prova muito hoje.';
  else
    raise notice 'OK 2.5 · perfil sem acesso a sequências leu 0 de % na fila de hoje e 0 de % nos envios.', v_total_hoje, v_total_envios;
  end if;
exception when others then
  reset role;
  raise;
end $$;

-- 2.6 · Contato descadastrado aparece como descadastrado para TODO mundo,
--       inclusive para quem não tem a área `descadastros`.
--
--       É uma regra inviolável (BIBLIA.md, seção 3): quem pediu para sair
--       nunca pode ser oferecido para abordagem, nem na tela, nem no Excel,
--       nem pelo MCP. Com `security_invoker` na view, a coluna passou a
--       depender da policy de `descadastros`, e foi por isso que nasceu a
--       função `esta_descadastrado()`.
do $$
declare
  v_contato uuid;
  v_email text;
  v_descadastrado boolean;
begin
  -- Um contato com e-mail que ainda não está na lista global.
  select c.id, c.email into v_contato, v_email
    from public.contatos c
   where c.email is not null
     and c.descadastrado_em is null
     and not exists (
       select 1 from public.descadastros d where lower(d.email) = lower(c.email))
   limit 1;

  if v_contato is null then
    raise notice 'PULADO 2.6 · não há contato com e-mail fora da lista de descadastro para usar no teste.';
    return;
  end if;

  insert into public.descadastros (email, motivo) values (lower(v_email), 'teste ADM-64');

  -- O perfil enxerga contatos, mas não a área descadastros.
  update public.perfil_permissoes set nivel = 'sem_acesso'
   where area = 'descadastros'
     and perfil_id = (select id from public.perfis where nome = 'ZZ teste visualiza');
  perform pg_temp.usar_perfil('ZZ teste visualiza');

  set local role authenticated;
  select vc.descadastrado into v_descadastrado
    from public.vw_contatos_lista vc where vc.id = v_contato;
  reset role;

  if v_descadastrado is distinct from true then
    raise exception
      'FALHOU 2.6 · quem não tem a área descadastros viu descadastrado = % no contato %. A lista global tem de valer para todo mundo.',
      coalesce(v_descadastrado::text, 'nulo'), v_email;
  end if;
  raise notice 'OK 2.6 · contato na lista global aparece como descadastrado mesmo sem a área descadastros.';
exception when others then
  reset role;
  raise;
end $$;

-- 2.7 · E a lista em si continua escondida de quem não tem a área.
do $$
declare v_linhas integer;
begin
  set local role authenticated;
  select count(*) into v_linhas from public.descadastros;
  reset role;

  if v_linhas <> 0 then
    raise exception 'FALHOU 2.7 · perfil sem a área descadastros leu % linha(s) da lista global.', v_linhas;
  end if;
  raise notice 'OK 2.7 · a lista de descadastro continua invisível para quem não tem a área.';
exception when others then
  reset role;
  raise;
end $$;

/* ====================================================================== */
/* 3 · O último Super Admin não sai                                       */
/* ====================================================================== */

select pg_temp.virar_super_admin();

do $$
declare v_outros integer;
begin
  select count(*) into v_outros from public.membros
   where super_admin and user_id <> (select user_id from t_cobaia);

  -- Deixa a cobaia como único Super Admin, para a trava ter o que guardar.
  update public.membros set super_admin = false
   where super_admin and user_id <> (select user_id from t_cobaia);

  begin
    update public.membros set super_admin = false
     where user_id = (select user_id from t_cobaia);
    -- O gatilho é de restrição e adiado: só dispara quando a transação
    -- fecha, ou quando se manda ele fechar agora.
    set constraints all immediate;
    raise exception 'FALHOU 3 · o banco deixou o sistema sem Super Admin.';
  exception when sqlstate 'P0001' then
    if sqlerrm like 'FALHOU%' then raise; end if;
    raise notice 'OK 3 · remover o último Super Admin é recusado (%). Outros Super Admins antes do teste: %.', sqlerrm, v_outros;
  end;
end $$;

-- A transação ficou abortada dentro do bloco acima? Não: a exceção foi
-- capturada, e o `set constraints` volta ao normal no rollback.
set constraints all deferred;
select pg_temp.virar_super_admin();

/* ====================================================================== */
/* 4 · Aprovar proposta sem permissão é recusado                          */
/* ====================================================================== */

-- 4.1 · Perfil que edita propostas mas NÃO tem a permissão à parte.
select pg_temp.usar_perfil('ZZ teste edita');

do $$
declare v_proposta uuid;
begin
  if public.pode_aprovar_propostas() then
    raise exception 'FALHOU 4.1 · perfil sem aprovar_propostas pôde aprovar.';
  end if;

  select id into v_proposta from public.propostas limit 1;
  if v_proposta is null then
    raise notice 'PULADO 4.1 · não há proposta no banco para tentar aprovar. A função já disse não acima.';
    return;
  end if;

  begin
    perform public.aprovar_proposta(v_proposta);
    raise exception 'FALHOU 4.1 · aprovar_proposta deixou passar.';
  exception when sqlstate 'P0001' then
    if sqlerrm like 'FALHOU%' then raise; end if;
    raise notice 'OK 4.1 · aprovar_proposta recusou (%).', sqlerrm;
  end;
end $$;

-- 4.2 · Com a permissão ligada, a função passa da checagem de permissão.
--       Ela ainda pode recusar por causa do status da proposta, e isso é
--       outro assunto: o que o teste prova é que a porta de permissão abriu.
do $$
begin
  update public.perfis set aprovar_propostas = true where nome = 'ZZ teste edita';
  if not public.pode_aprovar_propostas() then
    raise exception 'FALHOU 4.2 · com aprovar_propostas ligado, a permissão continuou negada.';
  end if;
  raise notice 'OK 4.2 · com aprovar_propostas ligado, a permissão é concedida.';
end $$;

-- 4.3 · Visualiza em propostas com aprovar_propostas ligado: aprova.
--       Sem acesso a propostas: não aprova, mesmo com a permissão ligada.
select pg_temp.usar_perfil('ZZ teste sem acesso');

do $$
begin
  update public.perfis set aprovar_propostas = true where nome = 'ZZ teste sem acesso';
  if public.pode_aprovar_propostas() then
    raise exception 'FALHOU 4.3 · aprovou proposta sem enxergar a área de propostas.';
  end if;
  raise notice 'OK 4.3 · aprovar exige pelo menos visualizar a área de propostas.';
end $$;

/* ====================================================================== */
/* 5 · minhas_permissoes() responde o que a tela espera                   */
/* ====================================================================== */

select pg_temp.usar_perfil('ZZ teste visualiza');

do $$
declare v json;
begin
  v := public.minhas_permissoes();

  if (v->>'super_admin')::boolean then
    raise exception 'FALHOU 5 · minhas_permissoes disse Super Admin para quem não é.';
  end if;
  if v->'perfil'->>'nome' <> 'ZZ teste visualiza' then
    raise exception 'FALHOU 5 · perfil veio como %.', v->'perfil'->>'nome';
  end if;
  if (select count(*) from json_object_keys(v->'areas')) <> 11 then
    raise exception 'FALHOU 5 · vieram % áreas, esperava 11.',
      (select count(*) from json_object_keys(v->'areas'));
  end if;
  if v->'areas'->>'negocios' <> 'visualiza' then
    raise exception 'FALHOU 5 · negocios veio como %.', v->'areas'->>'negocios';
  end if;
  raise notice 'OK 5 · minhas_permissoes devolve as onze áreas, o perfil e o Super Admin.';
end $$;

/* ---------------------------------------------------------------------- */

rollback;

-- Confirme que nada ficou: as três consultas abaixo devem voltar vazias.
select nome from public.perfis where nome like 'ZZ teste %';
select client_id from public.conexoes_mcp where client_id = 'teste-adm-64';
select email, motivo from public.descadastros where motivo like 'teste%ADM-64%' or email = 'teste-adm-64@exemplo.com';
