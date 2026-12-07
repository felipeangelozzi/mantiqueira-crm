-- Sistema Órbita · ADM-66 · Testes de banco da nova tela Hoje
--
-- Rodar no SQL Editor DEPOIS de aplicar 2026-10-21-nova-tela-hoje.sql.
--
-- NÃO ALTERA NADA: o arquivo inteiro roda dentro de uma transação que termina
-- em `rollback`. Ele cria um funil, duas etapas, uma empresa, três negócios e
-- dois recados de mentira, e mexe no perfil de um membro de verdade; o
-- rollback desfaz tudo.
--
-- O que ele prova:
--   1. `dias_limite` nulo não alerta, por mais parado que o negócio esteja
--   2. etapa de Ganho e de Perdido nunca alertam
--   3. com prazo e passado dele, o negócio aparece como `parado`
--   4. negócio de funil privado não aparece em vw_negocios_atencao
--   5. recado fora do período não aparece para o membro
--   6. membro comum não publica recado
--   7. a dispensa de um recado vale só para quem dispensou
--
-- PRECISA DE DOIS USUÁRIOS para o item 4: `funis.dono_id` tem chave
-- estrangeira para `auth.users`, então não dá para inventar um dono de funil
-- privado. Sem um segundo usuário, esse item é PULADO com aviso.
--
-- COMO ELE SE PASSA POR UM USUÁRIO
--
-- Igual aos da ADM-64 e da ADM-65: cria uma conexão MCP de mentira e monta
-- um JWT com `sub`, `aal` e `client_id`.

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

create temporary table t_outro on commit drop as
select u.id as user_id
  from auth.users u
 where u.id <> (select user_id from t_cobaia)
 order by u.created_at
 limit 1;

insert into public.conexoes_mcp (user_id, client_id, nome_cliente)
select user_id, 'teste-adm-66', 'Teste ADM-66' from t_cobaia
on conflict (user_id, client_id) do update set revogado_em = null;

-- Um perfil que edita negócios e tarefas, e visualiza o resto.
insert into public.perfis (nome, descricao) values
  ('ZZ66 comercial', 'Perfil de teste do ADM-66.');

insert into public.perfil_permissoes (perfil_id, area, nivel)
select p.id, a.area,
       case when a.area in ('hoje', 'negocios', 'tarefas', 'propostas',
                            'empresas', 'contatos') then 'edita'
            else 'visualiza' end
  from public.perfis p
  cross join (values
    ('hoje'), ('negocios'), ('tarefas'), ('propostas'), ('empresas'),
    ('contatos'), ('listas'), ('sequencias'), ('formularios'),
    ('descadastros'), ('configuracoes')
  ) as a(area)
 where p.nome = 'ZZ66 comercial';

/* -------------------------------------------- O funil, as etapas, os negócios */

/*
  Três negócios, todos parados há 90 dias:

    a) etapa SEM prazo       não pode alertar
    b) etapa COM prazo de 1  tem de alertar como `parado`
    c) etapa de Ganho        nunca alerta

  O `etapa_desde` é empurrado para trás na marra, que é o que faz "parado"
  ter o que medir sem esperar três meses.
*/
create temporary table t_cenario on commit drop as
with f as (
  insert into public.funis (nome, descricao, ordem)
  values ('ZZ66 funil de teste', 'Funil de teste do ADM-66.', 998)
  returning id
), e_sem as (
  insert into public.funil_etapas (funil_id, nome, ordem, natureza, dias_limite)
  select f.id, 'ZZ66 etapa sem prazo', 1, 'novo', null from f
  returning id, funil_id
), e_com as (
  insert into public.funil_etapas (funil_id, nome, ordem, natureza, dias_limite)
  select f.id, 'ZZ66 etapa com prazo', 2, 'andamento', 1 from f
  returning id
), e_ganho as (
  insert into public.funil_etapas (funil_id, nome, ordem, natureza, dias_limite)
  select f.id, 'ZZ66 etapa de ganho', 3, 'ganho', 1 from f
  returning id
), emp as (
  insert into public.empresas (nome) values ('ZZ66 empresa de teste')
  returning id
), n_sem as (
  insert into public.negocios
    (funil_id, etapa_id, titulo, empresa_id, responsavel_id, etapa_desde)
  select e_sem.funil_id, e_sem.id, 'ZZ66 negócio sem prazo', emp.id,
         (select user_id from t_cobaia), now() - interval '90 days'
    from e_sem, emp
  returning id
), n_com as (
  insert into public.negocios
    (funil_id, etapa_id, titulo, empresa_id, responsavel_id, etapa_desde)
  select e_sem.funil_id, e_com.id, 'ZZ66 negócio com prazo', emp.id,
         (select user_id from t_cobaia), now() - interval '90 days'
    from e_sem, e_com, emp
  returning id
), n_ganho as (
  insert into public.negocios
    (funil_id, etapa_id, titulo, empresa_id, responsavel_id, etapa_desde)
  select e_sem.funil_id, e_ganho.id, 'ZZ66 negócio em ganho', emp.id,
         (select user_id from t_cobaia), now() - interval '90 days'
    from e_sem, e_ganho, emp
  returning id
)
select (select id from f)       as funil_id,
       (select id from e_sem)   as etapa_sem,
       (select id from e_com)   as etapa_com,
       (select id from e_ganho) as etapa_ganho,
       (select id from emp)     as empresa_id,
       (select id from n_sem)   as negocio_sem,
       (select id from n_com)   as negocio_com,
       (select id from n_ganho) as negocio_ganho;

/*
  Mover o negócio de etapa pode ter atualizado `etapa_desde` por gatilho, e
  o insert também. Fixamos de novo, depois de tudo criado, para o teste
  medir o que quer medir.
*/
update public.negocios set etapa_desde = now() - interval '90 days'
 where id in (select negocio_sem from t_cenario)
    or id in (select negocio_com from t_cenario)
    or id in (select negocio_ganho from t_cenario);

/* ---------------------------------------------------------- Os recados */

create temporary table t_recados on commit drop as
with vigente as (
  insert into public.recados (titulo, texto, tom, inicio_em, fim_em, fixado)
  values ('ZZ66 recado vigente', 'Este aparece.', 'informativo',
          now() - interval '1 hour', now() + interval '1 day', false)
  returning id
), vencido as (
  insert into public.recados (titulo, texto, tom, inicio_em, fim_em)
  values ('ZZ66 recado vencido', 'Este não aparece.', 'atencao',
          now() - interval '10 days', now() - interval '1 day')
  returning id
), futuro as (
  insert into public.recados (titulo, texto, tom, inicio_em)
  values ('ZZ66 recado futuro', 'Este ainda não aparece.', 'comemoracao',
          now() + interval '2 days')
  returning id
)
select (select id from vigente) as vigente,
       (select id from vencido) as vencido,
       (select id from futuro)  as futuro;

-- Uma dispensa de OUTRA pessoa, para o item 7. Entra aqui, antes do JWT,
-- porque a policy não deixaria a cobaia gravar dispensa alheia.
insert into public.recado_dispensas (recado_id, user_id)
select r.vigente, o.user_id from t_recados r, t_outro o;

/* --------------------------------------------- Como "virar" a cobaia */

create or replace function pg_temp.virar_cobaia() returns void
language plpgsql as $$
declare v_id uuid;
begin
  select user_id into v_id from t_cobaia;
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_id, 'role', 'authenticated', 'aal', 'aal1',
                      'client_id', 'teste-adm-66')::text,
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

create or replace function pg_temp.tem_outro() returns boolean
language sql as $$ select exists (select 1 from t_outro) $$;

/** Quantas linhas de atenção a cobaia enxerga para um negócio e motivo. */
create or replace function pg_temp.atencao(p_negocio uuid, p_motivo text)
returns bigint
language plpgsql as $$
declare v bigint;
begin
  set local role authenticated;
  select count(*) into v from public.vw_negocios_atencao a
   where a.negocio_id = p_negocio and a.motivo = p_motivo;
  reset role;
  return v;
exception when others then
  reset role;
  raise;
end $$;

select pg_temp.virar_cobaia();
select pg_temp.usar_perfil('ZZ66 comercial');

/* ====================================================================== */
/* 1 · Etapa sem prazo não alerta                                         */
/* ====================================================================== */

do $$
declare v bigint;
begin
  v := pg_temp.atencao((select negocio_sem from t_cenario), 'parado');
  if v <> 0 then
    raise exception 'FALHOU 1 · negócio em etapa sem `dias_limite` apareceu como parado, 90 dias ou não.';
  end if;
  raise notice 'OK 1 · etapa com dias_limite nulo não alerta.';
end $$;

/* ====================================================================== */
/* 2 · Etapa de Ganho nunca alerta                                        */
/* ====================================================================== */

do $$
declare v bigint; v_qualquer bigint;
begin
  v := pg_temp.atencao((select negocio_ganho from t_cenario), 'parado');
  if v <> 0 then
    raise exception 'FALHOU 2 · negócio em etapa de Ganho apareceu como parado, mesmo com prazo na etapa.';
  end if;

  -- E não aparece por motivo nenhum: negócio fechado sai da view inteira.
  set local role authenticated;
  select count(*) into v_qualquer from public.vw_negocios_atencao a
   where a.negocio_id = (select negocio_ganho from t_cenario);
  reset role;

  if v_qualquer <> 0 then
    raise exception 'FALHOU 2 · negócio em etapa de Ganho apareceu na view, por % linha(s).', v_qualquer;
  end if;
  raise notice 'OK 2 · etapa de Ganho não alerta, e negócio fechado nem entra na view.';
exception when others then
  reset role;
  raise;
end $$;

/* ====================================================================== */
/* 3 · Com prazo e passado dele, alerta                                   */
/* ====================================================================== */

do $$
declare v bigint; v_dias integer;
begin
  v := pg_temp.atencao((select negocio_com from t_cenario), 'parado');
  if v <> 1 then
    raise exception 'FALHOU 3 · negócio parado há 90 dias numa etapa com prazo de 1 dia não apareceu (% linha[s]).', v;
  end if;

  set local role authenticated;
  select a.dias_na_etapa into v_dias from public.vw_negocios_atencao a
   where a.negocio_id = (select negocio_com from t_cenario) and a.motivo = 'parado';
  reset role;

  if coalesce(v_dias, 0) < 80 then
    raise exception 'FALHOU 3 · a view contou % dias na etapa, e o negócio está parado há 90.', v_dias;
  end if;
  raise notice 'OK 3 · negócio além do prazo da etapa aparece como parado, com % dias.', v_dias;
exception when others then
  reset role;
  raise;
end $$;

/* ====================================================================== */
/* 4 · Funil privado não aparece na view                                  */
/* ====================================================================== */

do $$
declare v bigint;
begin
  if not pg_temp.tem_outro() then
    raise notice 'PULADO 4 · só há um usuário no banco, e funil privado precisa de um dono que não seja a cobaia.';
    return;
  end if;

  update public.funis
     set visibilidade = 'privado', dono_id = (select user_id from t_outro)
   where id = (select funil_id from t_cenario);

  v := pg_temp.atencao((select negocio_com from t_cenario), 'parado');
  if v <> 0 then
    raise exception 'FALHOU 4 · a view mostrou negócio de funil privado. Ela herda a visibilidade da ADM-65 e não deveria.';
  end if;
  raise notice 'OK 4 · negócio de funil privado não aparece em vw_negocios_atencao.';

  -- Devolve o funil para `todos`, para os itens seguintes não dependerem disto.
  update public.funis set visibilidade = 'todos', dono_id = (select user_id from t_cobaia)
   where id = (select funil_id from t_cenario);
end $$;

/* ====================================================================== */
/* 5 · Recado fora do período não aparece                                 */
/* ====================================================================== */

do $$
declare v_vigente bigint; v_vencido bigint; v_futuro bigint;
begin
  set local role authenticated;
  select count(*) into v_vigente from public.recados
   where id = (select vigente from t_recados);
  select count(*) into v_vencido from public.recados
   where id = (select vencido from t_recados);
  select count(*) into v_futuro from public.recados
   where id = (select futuro from t_recados);
  reset role;

  if v_vigente <> 1 then
    raise exception 'FALHOU 5 · o recado vigente não apareceu para o membro.';
  end if;
  if v_vencido <> 0 then
    raise exception 'FALHOU 5 · recado já vencido apareceu para o membro.';
  end if;
  if v_futuro <> 0 then
    raise exception 'FALHOU 5 · recado que ainda não começou apareceu para o membro.';
  end if;
  raise notice 'OK 5 · o membro vê só o recado vigente; o vencido e o futuro ficam fora.';
exception when others then
  reset role;
  raise;
end $$;

-- 5.1 · O Super Admin vê os três, porque é ele quem gerencia a lista.
do $$
declare v bigint;
begin
  perform pg_temp.virar_super_admin();
  set local role authenticated;
  select count(*) into v from public.recados where titulo like 'ZZ66 %';
  reset role;

  if v <> 3 then
    raise exception 'FALHOU 5.1 · Super Admin viu % dos 3 recados de teste.', v;
  end if;
  raise notice 'OK 5.1 · Super Admin vê os três, inclusive fora do período.';
exception when others then
  reset role;
  raise;
end $$;

/* ====================================================================== */
/* 6 · Membro comum não publica recado                                    */
/* ====================================================================== */

select pg_temp.usar_perfil('ZZ66 comercial');

do $$
begin
  set local role authenticated;
  begin
    insert into public.recados (titulo, texto) values ('ZZ66 intruso', 'não deveria entrar');
    reset role;
    raise exception 'FALHOU 6 · membro comum publicou recado.';
  exception
    when insufficient_privilege then
      reset role;
      raise notice 'OK 6 · publicar recado é só do Super Admin.';
    when others then
      reset role;
      if sqlerrm like 'FALHOU%' then raise; end if;
      raise notice 'OK 6 · publicar recado recusado (%).', sqlerrm;
  end;
end $$;

/* ====================================================================== */
/* 7 · A dispensa vale só para quem dispensou                             */
/* ====================================================================== */

do $$
declare v_minhas bigint; v_todas bigint;
begin
  if not pg_temp.tem_outro() then
    raise notice 'PULADO 7 · precisa de um segundo usuário, que é quem já dispensou o recado.';
    return;
  end if;

  -- Sem regra de linha: existe uma dispensa, a do outro usuário.
  select count(*) into v_todas from public.recado_dispensas
   where recado_id = (select vigente from t_recados);

  set local role authenticated;
  select count(*) into v_minhas from public.recado_dispensas
   where recado_id = (select vigente from t_recados);
  reset role;

  if v_todas < 1 then
    raise exception 'FALHOU 7 · a dispensa do outro usuário não foi gravada no cenário.';
  end if;
  if v_minhas <> 0 then
    raise exception 'FALHOU 7 · a cobaia enxergou a dispensa de outra pessoa (% linha[s]).', v_minhas;
  end if;

  -- Agora ela dispensa também, e passa a ver só a dela.
  set local role authenticated;
  insert into public.recado_dispensas (recado_id, user_id)
  values ((select vigente from t_recados), (select user_id from t_cobaia));
  select count(*) into v_minhas from public.recado_dispensas
   where recado_id = (select vigente from t_recados);
  reset role;

  if v_minhas <> 1 then
    raise exception 'FALHOU 7 · depois de dispensar, a cobaia deveria ver 1 linha, e viu %.', v_minhas;
  end if;
  raise notice 'OK 7 · a dispensa é por pessoa: cada uma grava e lê só a sua.';
exception when others then
  reset role;
  raise;
end $$;

-- 7.1 · E ninguém grava dispensa no nome de outra pessoa.
do $$
begin
  if not pg_temp.tem_outro() then return; end if;

  set local role authenticated;
  begin
    insert into public.recado_dispensas (recado_id, user_id)
    values ((select futuro from t_recados), (select user_id from t_outro));
    reset role;
    raise exception 'FALHOU 7.1 · gravou dispensa no nome de outra pessoa.';
  exception
    when insufficient_privilege then
      reset role;
      raise notice 'OK 7.1 · dispensa no nome de outra pessoa é recusada.';
    when others then
      reset role;
      if sqlerrm like 'FALHOU%' then raise; end if;
      raise notice 'OK 7.1 · dispensa alheia recusada (%).', sqlerrm;
  end;
end $$;

/* ---------------------------------------------------------------------- */

rollback;

-- Confirme que nada ficou: as cinco consultas devem voltar vazias.
select nome from public.perfis where nome like 'ZZ66 %';
select nome from public.funis where nome like 'ZZ66 %';
select titulo from public.negocios where titulo like 'ZZ66 %';
select titulo from public.recados where titulo like 'ZZ66 %';
select client_id from public.conexoes_mcp where client_id = 'teste-adm-66';
