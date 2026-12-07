-- Sistema Órbita · ADM-44 · Testes de banco das contas de envio por usuário
--
-- Rodar no SQL Editor DEPOIS de aplicar 2026-10-22-contas-envio-por-usuario.sql.
--
-- NÃO ALTERA NADA: o arquivo inteiro roda dentro de uma transação que termina
-- em `rollback`. Se parar no meio por uma falha, a própria exceção aborta a
-- transação, e nada fica gravado.
--
-- NÃO TOCA NO VAULT. `conectar_conta_gmail` é testada só nas RECUSAS, que
-- acontecem antes de qualquer escrita de segredo. O caminho feliz é validado
-- no HML pelo botão "Conectar Gmail", com Gmail de verdade: é a única forma
-- de provar o OAuth inteiro, e é o que o relatório da rodada manda fazer.
--
-- O que ele prova:
--   1. pode_usar_conta_envio: a sua sim, a dos outros não, Super Admin tudo
--   2. o gatilho recusa apontar a sequência para a conta de outra pessoa
--   3. o gatilho recusa ativar com conta desconectada
--   4. membro LÊ contas_envio e NÃO escreve direto na tabela
--   5. desativar/reativar/pausar recusam conta que não é sua
--   6. conectar_conta_gmail recusa e-mail diferente do login e não-membro
--   7. itens_para_envio_da_conta respeita conta inativa, pausada e o limite
--   8. pedidos_conexao_gmail é invisível para quem não é service role
--
-- PRECISA DE DOIS MEMBROS. Os testes 1, 2 e 5 dependem de uma conta de envio
-- que NÃO é da cobaia. Sem um segundo membro no banco, eles são PULADOS, com
-- aviso, em vez de passar sem provar nada.
--
-- COMO ELE SE PASSA POR UM USUÁRIO: igual aos testes da ADM-64 e da ADM-65,
-- com uma conexão MCP de mentira e um JWT montado à mão, que é o caminho que
-- `e_membro()` aceita sem cookie de aparelho.

begin;

/* ---------------------------------------------------------- Preparação */

create temporary table t_cobaia on commit drop as
select m.user_id, m.email
  from public.membros m
 where m.super_admin
 order by m.criado_em
 limit 1;

do $$
begin
  if not exists (select 1 from t_cobaia) then
    raise exception 'Nenhum Super Admin no banco. Aplique a ADM-64 antes dos testes.';
  end if;
end $$;

-- O "outro": qualquer membro que não seja a cobaia. Pode vir vazia.
create temporary table t_outro on commit drop as
select m.user_id, m.email
  from public.membros m
 where m.user_id <> (select user_id from t_cobaia)
 order by m.criado_em
 limit 1;

insert into public.conexoes_mcp (user_id, client_id, nome_cliente)
select user_id, 'teste-adm-44', 'Teste ADM-44' from t_cobaia
on conflict (user_id, client_id) do update set revogado_em = null;

-- Um perfil que alcança Sequências, para a cobaia deixar de ser Super Admin
-- nos testes em que ela precisa ser gente comum.
insert into public.perfis (nome, descricao)
values ('ZZ44 comercial', 'Perfil de teste do ADM-44.');

insert into public.perfil_permissoes (perfil_id, area, nivel)
select p.id, a.area, 'edita'
  from public.perfis p
  cross join (values
    ('hoje'), ('negocios'), ('tarefas'), ('propostas'), ('empresas'),
    ('contatos'), ('listas'), ('sequencias'), ('formularios'),
    ('descadastros'), ('configuracoes')
  ) as a(area)
 where p.nome = 'ZZ44 comercial';

/*
  As contas de envio do cenário.

  Criadas aqui, com `auth.uid()` nulo: não há policy de escrita para
  `authenticated` (é esse o teste 4), então a inserção precisa acontecer
  antes de virarmos a cobaia.

  A conta da cobaia pode já existir de verdade (a do Felipe). O cenário
  reaproveita a que houver, em vez de criar uma segunda, porque o índice
  único por `user_id` recusaria.
*/
create temporary table t_contas on commit drop as
with minha as (
  insert into public.contas_envio
    (email, nome_remetente, provedor, ativa, limite_diario, user_id, vault_secret_id)
  select 'zz44-minha@exemplo.test', 'ZZ44 Cobaia', 'gmail', true, 40,
         (select user_id from t_cobaia), gen_random_uuid()
   where not exists (
     select 1 from public.contas_envio c
      where c.user_id = (select user_id from t_cobaia)
   )
  returning id
),
alheia as (
  insert into public.contas_envio
    (email, nome_remetente, provedor, ativa, limite_diario, user_id, vault_secret_id)
  select 'zz44-alheia@exemplo.test', 'ZZ44 Outro', 'gmail', true, 40,
         (select user_id from t_outro), gen_random_uuid()
   where exists (select 1 from t_outro)
     and not exists (
       select 1 from public.contas_envio c
        where c.user_id = (select user_id from t_outro)
     )
  returning id
),
sem_token as (
  insert into public.contas_envio
    (email, nome_remetente, provedor, ativa, limite_diario, user_id, vault_secret_id)
  values ('zz44-sem-token@exemplo.test', 'ZZ44 Sem token', 'gmail', true, 40, null, null)
  returning id
)
select
  coalesce(
    (select id from minha),
    (select c.id from public.contas_envio c where c.user_id = (select user_id from t_cobaia) limit 1)
  ) as minha,
  coalesce(
    (select id from alheia),
    (select c.id from public.contas_envio c where c.user_id = (select user_id from t_outro) limit 1)
  ) as alheia,
  (select id from sem_token) as sem_token;

-- A sequência de teste, sem conta ainda.
create temporary table t_seq on commit drop as
insert into public.sequencias (nome, status)
values ('ZZ44 sequência de teste', 'rascunho')
returning id;

/* --------------------------------------------- Como "virar" a cobaia */

create or replace function pg_temp.virar_cobaia() returns void
language plpgsql as $$
declare v_id uuid;
begin
  select user_id into v_id from t_cobaia;
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_id, 'role', 'authenticated', 'aal', 'aal1',
                      'client_id', 'teste-adm-44')::text,
    true);
end $$;

create or replace function pg_temp.usar_perfil_comum() returns void
language plpgsql as $$
begin
  update public.membros
     set super_admin = false,
         perfil_id = (select id from public.perfis where nome = 'ZZ44 comercial')
   where user_id = (select user_id from t_cobaia);
end $$;

create or replace function pg_temp.virar_super_admin() returns void
language plpgsql as $$
begin
  update public.membros set super_admin = true
   where user_id = (select user_id from t_cobaia);
end $$;

create or replace function pg_temp.tem_outro() returns boolean
language sql as $$ select exists (select 1 from t_outro where user_id is not null) $$;

create or replace function pg_temp.tem_conta_alheia() returns boolean
language sql as $$ select (select alheia from t_contas) is not null $$;

select pg_temp.virar_cobaia();

/* ====================================================================== */
/* 1 · pode_usar_conta_envio                                              */
/* ====================================================================== */

do $$
declare
  v_minha uuid := (select minha from t_contas);
  v_alheia uuid := (select alheia from t_contas);
begin
  perform pg_temp.usar_perfil_comum();

  if not public.pode_usar_conta_envio(v_minha) then
    raise exception 'FALHOU 1 · a pessoa não pôde usar a própria conta de envio.';
  end if;

  if not public.pode_usar_conta_envio(null) then
    raise exception 'FALHOU 1 · sequência sem conta deveria passar (rascunho).';
  end if;

  if pg_temp.tem_conta_alheia() then
    if public.pode_usar_conta_envio(v_alheia) then
      raise exception 'FALHOU 1 · membro comum pôde usar a conta de outra pessoa.';
    end if;
    raise notice 'OK 1 · a sua sim, a dos outros não.';
  else
    raise notice 'PULADO 1b · não há um segundo membro com conta de envio neste banco.';
  end if;

  perform pg_temp.virar_super_admin();

  if pg_temp.tem_conta_alheia() and not public.pode_usar_conta_envio(v_alheia) then
    raise exception 'FALHOU 1 · Super Admin não alcançou a conta de outra pessoa.';
  end if;

  raise notice 'OK 1 · Super Admin alcança qualquer conta.';
end $$;

/* ====================================================================== */
/* 2 · O gatilho de `sequencias`                                          */
/* ====================================================================== */

do $$
declare
  v_seq uuid := (select id from t_seq);
  v_minha uuid := (select minha from t_contas);
  v_alheia uuid := (select alheia from t_contas);
begin
  perform pg_temp.usar_perfil_comum();

  -- A própria conta passa.
  update public.sequencias set conta_envio_id = v_minha where id = v_seq;
  raise notice 'OK 2 · apontar a sequência para a própria conta passou.';

  if pg_temp.tem_conta_alheia() then
    begin
      update public.sequencias set conta_envio_id = v_alheia where id = v_seq;
      raise exception 'FALHOU 2 · a sequência aceitou a conta de outra pessoa.';
    exception when sqlstate 'P0001' then
      if sqlerrm like 'FALHOU%' then raise; end if;
      raise notice 'OK 2 · conta de outra pessoa recusada (%).', sqlerrm;
    end;

    -- Super Admin passa por cima, de propósito.
    perform pg_temp.virar_super_admin();
    update public.sequencias set conta_envio_id = v_alheia where id = v_seq;
    raise notice 'OK 2 · Super Admin pôde apontar para a conta de outra pessoa.';
    update public.sequencias set conta_envio_id = v_minha where id = v_seq;
  else
    raise notice 'PULADO 2b · não há conta de outra pessoa neste banco.';
  end if;
end $$;

/* ====================================================================== */
/* 3 · Ativar exige conta conectada                                       */
/* ====================================================================== */

do $$
declare
  v_seq uuid := (select id from t_seq);
  v_minha uuid := (select minha from t_contas);
  v_sem_token uuid := (select sem_token from t_contas);
begin
  perform pg_temp.virar_super_admin();  -- para a conta sem dono passar no 1

  update public.sequencias set conta_envio_id = v_sem_token where id = v_seq;

  begin
    update public.sequencias set status = 'ativa' where id = v_seq;
    raise exception 'FALHOU 3 · ativou a sequência com a conta desconectada.';
  exception when sqlstate 'P0001' then
    if sqlerrm like 'FALHOU%' then raise; end if;
    raise notice 'OK 3 · ativar com conta desconectada é recusado (%).', sqlerrm;
  end;

  -- Sem conta nenhuma também não ativa.
  update public.sequencias set conta_envio_id = null where id = v_seq;

  begin
    update public.sequencias set status = 'ativa' where id = v_seq;
    raise exception 'FALHOU 3 · ativou a sequência sem conta de envio.';
  exception when sqlstate 'P0001' then
    if sqlerrm like 'FALHOU%' then raise; end if;
    raise notice 'OK 3 · ativar sem conta é recusado (%).', sqlerrm;
  end;

  update public.sequencias set conta_envio_id = v_minha where id = v_seq;
end $$;

/* ====================================================================== */
/* 4 · Leitura sim, escrita direta não                                    */
/* ====================================================================== */

create or replace function pg_temp.quantas_contas_vejo() returns bigint
language plpgsql as $$
declare v bigint;
begin
  set local role authenticated;
  select count(*) into v from public.contas_envio;
  reset role;
  return v;
exception when others then
  reset role;
  raise;
end $$;

create or replace function pg_temp.tentar_mexer_na_conta(p_conta uuid)
returns integer
language plpgsql as $$
declare v integer;
begin
  set local role authenticated;
  with mexidas as (
    update public.contas_envio set limite_diario = 999 where id = p_conta
    returning 1
  ) select count(*) into v from mexidas;
  reset role;
  return v;
exception when others then
  reset role;
  raise;
end $$;

do $$
declare
  v_minha uuid := (select minha from t_contas);
  v_vejo bigint;
  v_mexi integer;
begin
  perform pg_temp.usar_perfil_comum();

  v_vejo := pg_temp.quantas_contas_vejo();
  if v_vejo = 0 then
    raise exception 'FALHOU 4 · membro não conseguiu LER contas_envio.';
  end if;
  raise notice 'OK 4 · membro lê contas_envio (% linhas).', v_vejo;

  begin
    v_mexi := pg_temp.tentar_mexer_na_conta(v_minha);
    if v_mexi > 0 then
      raise exception 'FALHOU 4 · membro escreveu direto em contas_envio.';
    end if;
    raise notice 'OK 4 · update direto em contas_envio não mudou nada.';
  exception when sqlstate '42501' then
    raise notice 'OK 4 · update direto em contas_envio foi recusado pela policy.';
  end;
end $$;

/* ====================================================================== */
/* 5 · Desativar, reativar e pausar só a sua                              */
/* ====================================================================== */

do $$
declare
  v_minha uuid := (select minha from t_contas);
  v_alheia uuid := (select alheia from t_contas);
begin
  perform pg_temp.usar_perfil_comum();

  perform public.pausar_conta_envio(v_minha, true);
  if not exists (select 1 from public.contas_envio
                  where id = v_minha and envios_pausados_em is not null) then
    raise exception 'FALHOU 5 · pausar a própria conta não marcou envios_pausados_em.';
  end if;

  perform public.pausar_conta_envio(v_minha, false);
  perform public.desativar_conta_envio(v_minha);
  if exists (select 1 from public.contas_envio where id = v_minha and ativa) then
    raise exception 'FALHOU 5 · desativar a própria conta não funcionou.';
  end if;

  perform public.reativar_conta_envio(v_minha);
  raise notice 'OK 5 · pausar, desativar e reativar a própria conta funcionam.';

  if pg_temp.tem_conta_alheia() then
    begin
      perform public.desativar_conta_envio(v_alheia);
      raise exception 'FALHOU 5 · desativou a conta de outra pessoa.';
    exception when sqlstate 'P0001' then
      if sqlerrm like 'FALHOU%' then raise; end if;
      raise notice 'OK 5 · desativar conta alheia é recusado (%).', sqlerrm;
    end;

    begin
      perform public.pausar_conta_envio(v_alheia, true);
      raise exception 'FALHOU 5 · pausou a conta de outra pessoa.';
    exception when sqlstate 'P0001' then
      if sqlerrm like 'FALHOU%' then raise; end if;
      raise notice 'OK 5 · pausar conta alheia é recusado (%).', sqlerrm;
    end;
  else
    raise notice 'PULADO 5b · não há conta de outra pessoa neste banco.';
  end if;
end $$;

/* ====================================================================== */
/* 6 · conectar_conta_gmail recusa antes de tocar no Vault                */
/* ====================================================================== */

do $$
declare
  v_cobaia uuid := (select user_id from t_cobaia);
begin
  -- E-mail diferente do login: a decisão 1 do Felipe.
  begin
    perform public.conectar_conta_gmail(
      v_cobaia, 'nao-e-o-seu@gmail.com', 'ZZ44', 'refresh-de-mentira');
    raise exception 'FALHOU 6 · aceitou um Gmail com e-mail diferente do login.';
  exception when sqlstate 'P0001' then
    if sqlerrm like 'FALHOU%' then raise; end if;
    raise notice 'OK 6 · e-mail diferente do login é recusado (%).', sqlerrm;
  end;

  -- Quem não é membro não conecta nada.
  begin
    perform public.conectar_conta_gmail(
      gen_random_uuid(), 'alguem@orbitasolutions.com.br', 'ZZ44', 'refresh-de-mentira');
    raise exception 'FALHOU 6 · aceitou conectar para quem não é membro.';
  exception when sqlstate 'P0001' then
    if sqlerrm like 'FALHOU%' then raise; end if;
    raise notice 'OK 6 · quem não é membro é recusado (%).', sqlerrm;
  end;

  -- Token vazio não vira conexão.
  begin
    perform public.conectar_conta_gmail(
      v_cobaia, (select email from t_cobaia), 'ZZ44', '');
    raise exception 'FALHOU 6 · aceitou conectar sem refresh token.';
  exception when sqlstate 'P0001' then
    if sqlerrm like 'FALHOU%' then raise; end if;
    raise notice 'OK 6 · refresh token vazio é recusado (%).', sqlerrm;
  end;
end $$;

/* ====================================================================== */
/* 7 · itens_para_envio_da_conta                                          */
/* ====================================================================== */

do $$
declare
  v_minha uuid := (select minha from t_contas);
  v_antes int;
  v_depois int;
  v_limite int;
  v_modelo record;
begin
  perform pg_temp.virar_super_admin();

  select count(*) into v_antes from public.itens_para_envio_da_conta(v_minha);

  -- Conta inativa não entrega item nenhum, aconteça o que acontecer.
  update public.contas_envio set ativa = false where id = v_minha;
  select count(*) into v_depois from public.itens_para_envio_da_conta(v_minha);
  if v_depois <> 0 then
    raise exception 'FALHOU 7 · conta inativa entregou % itens.', v_depois;
  end if;
  update public.contas_envio set ativa = true where id = v_minha;
  raise notice 'OK 7 · conta inativa não entrega item.';

  -- Conta pausada idem.
  update public.contas_envio set envios_pausados_em = now() where id = v_minha;
  select count(*) into v_depois from public.itens_para_envio_da_conta(v_minha);
  if v_depois <> 0 then
    raise exception 'FALHOU 7 · conta pausada entregou % itens.', v_depois;
  end if;
  update public.contas_envio set envios_pausados_em = null where id = v_minha;
  raise notice 'OK 7 · conta pausada não entrega item.';

  /*
    O limite diário. Só dá para provar quando há item na fila agora, o que
    depende da janela de envio e de haver sequência ativa. Sem item, o teste
    AVISA em vez de passar sem provar nada.
  */
  if v_antes = 0 then
    raise notice 'PULADO 7c · nenhum item na fila desta conta agora (fora da janela, ou sem sequência ativa). O limite por conta não foi exercitado.';
  else
    select * into v_modelo from public.envios limit 1;

    if v_modelo is null then
      raise notice 'PULADO 7c · a tabela envios está vazia: não dá para simular o limite.';
    else
      select limite_diario into v_limite from public.contas_envio where id = v_minha;

      insert into public.envios (inscricao_id, contato_id, conta_envio_id, status, enviado_em)
      select v_modelo.inscricao_id, v_modelo.contato_id, v_minha, 'enviado', now()
        from generate_series(1, v_limite);

      select count(*) into v_depois from public.itens_para_envio_da_conta(v_minha);
      if v_depois <> 0 then
        raise exception 'FALHOU 7 · conta no limite diário ainda entregou % itens.', v_depois;
      end if;
      raise notice 'OK 7 · conta que bateu o limite de % não entrega mais nada.', v_limite;
    end if;
  end if;
end $$;

/* ====================================================================== */
/* 8 · pedidos_conexao_gmail é só da service role                         */
/* ====================================================================== */

create or replace function pg_temp.quantos_pedidos_vejo() returns bigint
language plpgsql as $$
declare v bigint;
begin
  set local role authenticated;
  select count(*) into v from public.pedidos_conexao_gmail;
  reset role;
  return v;
exception when others then
  reset role;
  raise;
end $$;

do $$
declare v bigint;
begin
  perform pg_temp.usar_perfil_comum();

  insert into public.pedidos_conexao_gmail (user_id)
  values ((select user_id from t_cobaia));

  begin
    v := pg_temp.quantos_pedidos_vejo();
    if v <> 0 then
      raise exception 'FALHOU 8 · membro enxergou % pedido(s) de conexão.', v;
    end if;
    raise notice 'OK 8 · pedidos_conexao_gmail não aparece para authenticated.';
  exception when sqlstate '42501' then
    raise notice 'OK 8 · leitura de pedidos_conexao_gmail recusada pela policy.';
  end;
end $$;

/* ---------------------------------------------------------------------- */

rollback;

-- Confirme que nada ficou: as quatro consultas devem voltar vazias.
select nome from public.perfis where nome like 'ZZ44 %';
select nome from public.sequencias where nome like 'ZZ44 %';
select email from public.contas_envio where email like 'zz44-%';
select client_id from public.conexoes_mcp where client_id = 'teste-adm-44';
