-- Sistema Órbita · ADM-65 · Testes de banco da visibilidade de funil
--
-- Rodar no SQL Editor DEPOIS de aplicar 2026-10-21-visibilidade-funil.sql.
--
-- NÃO ALTERA NADA: o arquivo inteiro roda dentro de uma transação que termina
-- em `rollback`. Ele cria um funil, uma etapa, uma empresa e dois negócios de
-- mentira, e mexe no perfil de um membro de verdade; o rollback desfaz tudo.
-- Se o script parar no meio por causa de uma falha, a própria exceção aborta
-- a transação, e nada fica gravado.
--
-- O que ele prova, para um membro comum:
--   1. funil `todos`: vê o funil e os negócios dele
--   2. funil `privado`: não vê funil, negócio, tarefa nem o que pendura no
--      negócio, inclusive a COBRANÇA, que chega lá por `negocio_produto_id`
--      e não por `negocio_id`. A EMPRESA continua visível.
--   3. `pessoas` com visualiza: lê e não escreve
--   4. `pessoas` com edita: escreve
--   5. perfil negocios=visualiza + funil edita: não escreve (vale o menor)
--   6. so_proprios_negocios: só os negócios em que é responsável; o dono do
--      funil continua vendo todos
--   7. Super Admin vê e edita tudo
--   8. minhas_permissoes() lista só os funis alcançados, com o nível
--   9. a trava por baixo das funções security definer
--
-- PRECISA DE DOIS USUÁRIOS. Vários testes dependem de um funil cujo dono NÃO
-- é a cobaia, e `funis.dono_id` tem chave estrangeira para `auth.users`: não
-- dá para inventar um id. Sem um segundo usuário no banco, esses testes são
-- PULADOS, com aviso, em vez de passar sem provar nada.
--
-- COMO ELE SE PASSA POR UM USUÁRIO
--
-- Igual ao da ADM-64: cria uma conexão MCP de mentira e monta um JWT com
-- `sub`, `aal` e `client_id`, que é o caminho que `e_membro()` aceita sem
-- cookie de aparelho.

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

-- O "outro": qualquer usuário que não seja a cobaia, para ser dono dos
-- funis privados. Pode vir vazia, e o script lida com isso.
create temporary table t_outro on commit drop as
select u.id as user_id
  from auth.users u
 where u.id <> (select user_id from t_cobaia)
 order by u.created_at
 limit 1;

insert into public.conexoes_mcp (user_id, client_id, nome_cliente)
select user_id, 'teste-adm-65', 'Teste ADM-65' from t_cobaia
on conflict (user_id, client_id) do update set revogado_em = null;

-- Dois perfis: um que edita negócios, outro que só visualiza. As demais
-- áreas ficam em edita ou visualiza, para `pode_ver_cadastros()` dizer sim e
-- a empresa continuar visível, que é o que o item 2 confere.
insert into public.perfis (nome, descricao) values
  ('ZZ65 edita negocios',    'Perfil de teste do ADM-65.'),
  ('ZZ65 visualiza negocios','Perfil de teste do ADM-65.');

insert into public.perfil_permissoes (perfil_id, area, nivel)
select p.id, a.area,
       case
         when a.area = 'negocios' and p.nome = 'ZZ65 visualiza negocios' then 'visualiza'
         when a.area in ('negocios', 'hoje', 'tarefas', 'propostas',
                         'empresas', 'contatos') then 'edita'
         else 'visualiza'
       end
  from public.perfis p
  cross join (values
    ('hoje'), ('negocios'), ('tarefas'), ('propostas'), ('empresas'),
    ('contatos'), ('listas'), ('sequencias'), ('formularios'),
    ('descadastros'), ('configuracoes')
  ) as a(area)
 where p.nome like 'ZZ65 %';

/* ------------------------------------------------- O funil e os negócios */

-- Criados ANTES de montar o JWT: aqui `auth.uid()` ainda é nulo, e os
-- gatilhos da migration deixam passar, como deixam passar o motor.
create temporary table t_cenario on commit drop as
with f as (
  insert into public.funis (nome, descricao, ordem)
  values ('ZZ65 funil de teste', 'Funil de teste do ADM-65.', 999)
  returning id
), e as (
  insert into public.funil_etapas (funil_id, nome, ordem, natureza)
  select f.id, 'ZZ65 etapa', 1, 'novo' from f
  returning id, funil_id
), emp as (
  insert into public.empresas (nome) values ('ZZ65 empresa de teste')
  returning id
), n_meu as (
  insert into public.negocios (funil_id, etapa_id, titulo, empresa_id, responsavel_id)
  select e.funil_id, e.id, 'ZZ65 negócio da cobaia', emp.id,
         (select user_id from t_cobaia)
    from e, emp
  returning id
), n_outro as (
  insert into public.negocios (funil_id, etapa_id, titulo, empresa_id, responsavel_id)
  select e.funil_id, e.id, 'ZZ65 negócio de outra pessoa', emp.id, null
    from e, emp
  returning id
)
select (select id from f)       as funil_id,
       (select id from e)       as etapa_id,
       (select id from emp)     as empresa_id,
       (select id from n_meu)   as negocio_meu,
       (select id from n_outro) as negocio_outro;

-- Uma tarefa pendurada no negócio da cobaia.
insert into public.atividades (tipo, titulo, negocio_id, vence_em, responsavel_id)
select 'ligacao', 'ZZ65 tarefa do negócio', c.negocio_meu, now(), tc.user_id
  from t_cenario c, t_cobaia tc;

/*
  Um produto no negócio da cobaia, e uma cobrança nele.

  `negocio_cobrancas` não tem `negocio_id`: ela pendura em `negocio_produtos`,
  e é por `negocio_produto_id` que chega ao negócio. Foi essa diferença que
  derrubou a primeira versão da migration, então ela ganha fixture e
  asserção próprias.

  Sem produto no catálogo deste banco, a parte da cobrança é pulada com
  aviso em vez de derrubar o arquivo inteiro.
*/
create temporary table t_cobranca on commit drop as
select null::uuid as negocio_produto_id, null::uuid as cobranca_id where false;

do $$
declare
  v_produto uuid;
  v_np uuid;
  v_cob uuid;
begin
  select id into v_produto from public.produtos where ativo order by nome limit 1;
  if v_produto is null then
    insert into t_cobranca values (null, null);
    raise notice 'AVISO · não há produto ativo no catálogo: a cobrança do negócio fica fora do cenário, e as asserções dela são puladas.';
    return;
  end if;

  insert into public.negocio_produtos (negocio_id, produto_id, quantidade)
  select negocio_meu, v_produto, 1 from t_cenario
  returning id into v_np;

  insert into public.negocio_cobrancas
    (negocio_produto_id, forma, frequencia, valor, descricao)
  values (v_np, 'fixo', 'unica', 100, 'ZZ65 cobrança de teste')
  returning id into v_cob;

  insert into t_cobranca values (v_np, v_cob);
exception when others then
  /*
    Não derruba o arquivo: o resto dos testes vale do mesmo jeito, e uma
    trava do catálogo que eu não conheça não pode custar a rodada inteira.
    As asserções da cobrança ficam puladas, com o motivo à vista.
  */
  insert into t_cobranca values (null, null);
  raise notice 'AVISO · não consegui montar a cobrança do cenário (%). As asserções dela são puladas.', sqlerrm;
end $$;

-- Quantas linhas existem penduradas nos dois negócios, sem regra de linha.
-- Se os gatilhos do sistema não criaram nenhuma, o item 2 avisa que essa
-- parte não provou nada, em vez de dar um OK vazio.
create temporary table t_total on commit drop as
select (
    (select count(*) from public.negocio_historico h
      where h.negocio_id in (select negocio_meu from t_cenario)
         or h.negocio_id in (select negocio_outro from t_cenario)))
  + (select count(*) from public.negocio_valores v
      where v.negocio_id in (select negocio_meu from t_cenario)
         or v.negocio_id in (select negocio_outro from t_cenario))
  + (select count(*) from public.negocio_produtos p
      where p.negocio_id in (select negocio_meu from t_cenario)
         or p.negocio_id in (select negocio_outro from t_cenario))
  + (select count(*) from public.negocio_cobrancas nc
      where nc.negocio_produto_id in (
        select np.id from public.negocio_produtos np
         where np.negocio_id in (select negocio_meu from t_cenario)
            or np.negocio_id in (select negocio_outro from t_cenario)))
  as penduradas;

/* --------------------------------------------- Como "virar" a cobaia */

create or replace function pg_temp.virar_cobaia() returns void
language plpgsql as $$
declare v_id uuid;
begin
  select user_id into v_id from t_cobaia;
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_id, 'role', 'authenticated', 'aal', 'aal1',
                      'client_id', 'teste-adm-65')::text,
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

/** Há um segundo usuário para ser dono dos funis privados? */
create or replace function pg_temp.tem_outro() returns boolean
language sql as $$ select exists (select 1 from t_outro) $$;

/**
 * Configura o funil do cenário. `p_dono_e_a_cobaia` escolhe entre a cobaia e
 * o outro usuário, porque dono_id tem chave estrangeira e não aceita id
 * inventado.
 */
create or replace function pg_temp.configurar_funil(
  p_visibilidade text,
  p_so_proprios boolean default false,
  p_dono_e_a_cobaia boolean default false
) returns void
language plpgsql as $$
begin
  update public.funis
     set visibilidade = p_visibilidade,
         so_proprios_negocios = p_so_proprios,
         dono_id = case when p_dono_e_a_cobaia
                        then (select user_id from t_cobaia)
                        else (select user_id from t_outro) end
   where id = (select funil_id from t_cenario);
end $$;

/** Quantas linhas a cobaia enxerga, pela regra de linha, de cada coisa. */
create or replace function pg_temp.contar() returns table (
  funis bigint, negocios bigint, tarefas bigint, empresas bigint,
  penduradas bigint, cobrancas bigint
)
language plpgsql as $$
declare c record;
begin
  select * into c from t_cenario;

  set local role authenticated;

  select count(*) from public.funis f where f.id = c.funil_id into funis;
  select count(*) from public.negocios n
    where n.id in (c.negocio_meu, c.negocio_outro) into negocios;
  select count(*) from public.atividades a
    where a.negocio_id = c.negocio_meu into tarefas;
  select count(*) from public.empresas e where e.id = c.empresa_id into empresas;
  select (select count(*) from public.negocio_historico h
           where h.negocio_id in (c.negocio_meu, c.negocio_outro))
       + (select count(*) from public.negocio_valores v
           where v.negocio_id in (c.negocio_meu, c.negocio_outro))
       + (select count(*) from public.negocio_produtos p
           where p.negocio_id in (c.negocio_meu, c.negocio_outro))
       -- A cobrança entra pelo produto, que é o caminho que ela tem.
       + (select count(*) from public.negocio_cobrancas nc
          where nc.negocio_produto_id in (
            select np.id from public.negocio_produtos np
             where np.negocio_id in (c.negocio_meu, c.negocio_outro)))
    into penduradas;

  select count(*) from public.negocio_cobrancas nc
   where nc.id = (select cobranca_id from t_cobranca) into cobrancas;

  reset role;
  return next;
exception when others then
  reset role;
  raise;
end $$;

/** Tenta gravar no negócio da cobaia. Devolve quantas linhas mudaram. */
create or replace function pg_temp.tentar_gravar() returns integer
language plpgsql as $$
declare v integer;
begin
  set local role authenticated;
  with mexidos as (
    update public.negocios set titulo = titulo
     where id = (select negocio_meu from t_cenario)
    returning 1
  ) select count(*) into v from mexidos;
  reset role;
  return v;
exception when others then
  reset role;
  raise;
end $$;

select pg_temp.virar_cobaia();

/* ====================================================================== */
/* 1 · Funil `todos`: o funil não restringe                               */
/* ====================================================================== */

select pg_temp.usar_perfil('ZZ65 edita negocios');
select pg_temp.configurar_funil('todos', false, true);

do $$
declare r record; v_cob uuid;
begin
  select * into r from pg_temp.contar();
  select cobranca_id into v_cob from t_cobranca;

  if r.funis <> 1 or r.negocios <> 2 or r.tarefas <> 1 then
    raise exception 'FALHOU 1 · funil `todos` deveria mostrar tudo: funis=%, negocios=%, tarefas=%.',
      r.funis, r.negocios, r.tarefas;
  end if;

  if v_cob is not null and r.cobrancas <> 1 then
    raise exception 'FALHOU 1 · a cobrança do produto do negócio não apareceu no funil `todos`.';
  end if;

  if v_cob is null then
    raise notice 'OK 1 · funil `todos`: vê o funil, os 2 negócios e a tarefa. (Sem cobrança no cenário.)';
  else
    raise notice 'OK 1 · funil `todos`: vê o funil, os 2 negócios, a tarefa e a cobrança do produto.';
  end if;
end $$;

/* ====================================================================== */
/* 2 · Funil `privado`: some tudo, menos a empresa                        */
/* ====================================================================== */

do $$
declare r record; v_total bigint;
begin
  if not pg_temp.tem_outro() then
    raise notice 'PULADO 2 · só há um usuário no banco, e funil privado precisa de um dono que não seja a cobaia.';
    return;
  end if;

  perform pg_temp.configurar_funil('privado', false, false);

  select * into r from pg_temp.contar();
  select penduradas into v_total from t_total;

  if r.funis <> 0 then
    raise exception 'FALHOU 2 · funil privado continuou visível.';
  end if;
  if r.negocios <> 0 then
    raise exception 'FALHOU 2 · % negócio(s) de funil privado continuaram visíveis.', r.negocios;
  end if;
  if r.tarefas <> 0 then
    raise exception 'FALHOU 2 · a tarefa do negócio em funil privado continuou visível.';
  end if;
  if r.penduradas <> 0 then
    raise exception 'FALHOU 2 · % linha(s) penduradas no negócio continuaram visíveis.', r.penduradas;
  end if;
  /*
    A cobrança à parte, porque ela é a única que chega ao negócio por dois
    saltos, e foi a que a primeira versão da migration deixou de fora.
  */
  if (select cobranca_id from t_cobranca) is not null and r.cobrancas <> 0 then
    raise exception 'FALHOU 2 · a cobrança do produto continuou visível com o funil privado. Ela chega ao negócio por negocio_produto_id, não por negocio_id.';
  end if;
  if r.empresas <> 1 then
    raise exception 'FALHOU 2 · a empresa sumiu junto com o negócio. Empresa não segue funil.';
  end if;

  if v_total = 0 then
    raise notice 'OK 2 · funil privado esconde funil, negócios e tarefa, e a empresa continua visível. (Não havia linha pendurada para conferir.)';
  else
    raise notice 'OK 2 · funil privado esconde funil, negócios, tarefa e as % linhas penduradas. A empresa continua visível.', v_total;
  end if;
end $$;

/* ====================================================================== */
/* 3 · `pessoas` com visualiza: lê e não escreve                          */
/* ====================================================================== */

do $$
declare r record; v_gravados integer; v_nivel text;
begin
  if not pg_temp.tem_outro() then
    raise notice 'PULADO 3 · precisa de um segundo usuário para ser dono do funil.';
    return;
  end if;

  perform pg_temp.configurar_funil('pessoas', false, false);

  insert into public.funil_acessos (funil_id, user_id, nivel)
  select c.funil_id, tc.user_id, 'visualiza' from t_cenario c, t_cobaia tc
  on conflict (funil_id, user_id) do update set nivel = 'visualiza';

  select * into r from pg_temp.contar();
  if r.funis <> 1 or r.negocios <> 2 then
    raise exception 'FALHOU 3 · com visualiza no funil deveria ler: funis=%, negocios=%.',
      r.funis, r.negocios;
  end if;

  v_nivel := public.nivel_no_funil((select funil_id from t_cenario));
  if v_nivel <> 'visualiza' then
    raise exception 'FALHOU 3 · nivel_no_funil devolveu %.', v_nivel;
  end if;

  v_gravados := pg_temp.tentar_gravar();
  if v_gravados <> 0 then
    raise exception 'FALHOU 3 · com visualiza no funil a pessoa gravou no negócio.';
  end if;

  raise notice 'OK 3 · pessoas/visualiza: lê os dois negócios e não grava.';
end $$;

/* ====================================================================== */
/* 4 · `pessoas` com edita: escreve                                       */
/* ====================================================================== */

do $$
declare v_gravados integer;
begin
  if not pg_temp.tem_outro() then
    raise notice 'PULADO 4 · precisa de um segundo usuário para ser dono do funil.';
    return;
  end if;

  update public.funil_acessos set nivel = 'edita'
   where funil_id = (select funil_id from t_cenario)
     and user_id = (select user_id from t_cobaia);

  v_gravados := pg_temp.tentar_gravar();
  if v_gravados <> 1 then
    raise exception 'FALHOU 4 · com edita no funil a pessoa não gravou no negócio.';
  end if;
  raise notice 'OK 4 · pessoas/edita: grava no negócio.';
end $$;

/* ====================================================================== */
/* 5 · Vale o menor: perfil visualiza + funil edita não escreve           */
/* ====================================================================== */

select pg_temp.usar_perfil('ZZ65 visualiza negocios');

do $$
declare v_gravados integer; v_nivel text;
begin
  if not pg_temp.tem_outro() then
    raise notice 'PULADO 5 · precisa de um segundo usuário para ser dono do funil.';
    return;
  end if;

  v_nivel := public.nivel_no_funil((select funil_id from t_cenario));
  if v_nivel <> 'visualiza' then
    raise exception 'FALHOU 5 · nivel_no_funil devolveu % com perfil visualiza e funil edita. Tem de valer o menor dos dois.', v_nivel;
  end if;

  v_gravados := pg_temp.tentar_gravar();
  if v_gravados <> 0 then
    raise exception 'FALHOU 5 · perfil visualiza com funil edita gravou. O menor dos dois tem de mandar.';
  end if;
  raise notice 'OK 5 · perfil visualiza com funil edita continua só visualizando.';
end $$;

/* ====================================================================== */
/* 6 · so_proprios_negocios: só os negócios em que é responsável          */
/* ====================================================================== */

select pg_temp.usar_perfil('ZZ65 edita negocios');

do $$
declare r record; v_meu integer; v_outro integer;
begin
  if not pg_temp.tem_outro() then
    raise notice 'PULADO 6 · precisa de um segundo usuário para ser dono do funil.';
    return;
  end if;

  perform pg_temp.configurar_funil('todos', true, false);
  select * into r from pg_temp.contar();

  set local role authenticated;
  select count(*) into v_meu from public.negocios
   where id = (select negocio_meu from t_cenario);
  select count(*) into v_outro from public.negocios
   where id = (select negocio_outro from t_cenario);
  reset role;

  if v_meu <> 1 then
    raise exception 'FALHOU 6 · a pessoa deixou de ver o negócio em que é responsável.';
  end if;
  if v_outro <> 0 then
    raise exception 'FALHOU 6 · com so_proprios_negocios a pessoa viu negócio de outra pessoa.';
  end if;
  if r.funis <> 1 then
    raise exception 'FALHOU 6 · so_proprios_negocios escondeu o funil. Ele filtra negócio, não funil.';
  end if;
  raise notice 'OK 6 · so_proprios_negocios: vê o seu negócio, não vê o do outro, e o funil continua à vista.';
exception when others then
  reset role;
  raise;
end $$;

-- 6.1 · O dono do funil continua vendo todos, mesmo com so_proprios.
do $$
declare v_outro integer;
begin
  perform pg_temp.configurar_funil('todos', true, true);

  set local role authenticated;
  select count(*) into v_outro from public.negocios
   where id = (select negocio_outro from t_cenario);
  reset role;

  if v_outro <> 1 then
    raise exception 'FALHOU 6.1 · o dono do funil não viu o negócio de outra pessoa.';
  end if;
  raise notice 'OK 6.1 · o dono do funil vê todos os negócios, mesmo com so_proprios_negocios.';
exception when others then
  reset role;
  raise;
end $$;

/* ====================================================================== */
/* 7 · Super Admin vê e edita tudo                                        */
/* ====================================================================== */

do $$
declare r record;
begin
  if not pg_temp.tem_outro() then
    raise notice 'PULADO 7 · precisa de um segundo usuário para ser dono do funil privado.';
    return;
  end if;

  perform pg_temp.configurar_funil('privado', true, false);
  perform pg_temp.virar_super_admin();

  select * into r from pg_temp.contar();
  if r.funis <> 1 or r.negocios <> 2 or r.tarefas <> 1 or r.empresas <> 1 then
    raise exception 'FALHOU 7 · Super Admin não viu tudo: funis=%, negocios=%, tarefas=%, empresas=%.',
      r.funis, r.negocios, r.tarefas, r.empresas;
  end if;
  if (select cobranca_id from t_cobranca) is not null and r.cobrancas <> 1 then
    raise exception 'FALHOU 7 · Super Admin não viu a cobrança do produto num funil privado.';
  end if;
  if public.nivel_no_funil((select funil_id from t_cenario)) <> 'edita' then
    raise exception 'FALHOU 7 · Super Admin não edita um funil privado de outra pessoa.';
  end if;
  raise notice 'OK 7 · Super Admin vê e edita tudo, inclusive funil privado com so_proprios_negocios.';
end $$;

/* ====================================================================== */
/* 8 · minhas_permissoes() devolve os funis                               */
/* ====================================================================== */

select pg_temp.usar_perfil('ZZ65 edita negocios');

do $$
declare v json; v_tem boolean;
begin
  if pg_temp.tem_outro() then
    perform pg_temp.configurar_funil('privado', false, false);
    v := public.minhas_permissoes();

    if v->'funis' is null then
      raise exception 'FALHOU 8 · minhas_permissoes não trouxe a chave `funis`.';
    end if;

    select exists (
      select 1 from json_array_elements(v->'funis') f
       where (f->>'id')::uuid = (select funil_id from t_cenario)
    ) into v_tem;

    if v_tem then
      raise exception 'FALHOU 8 · minhas_permissoes listou um funil privado de outra pessoa.';
    end if;
  end if;

  perform pg_temp.configurar_funil('todos', false, true);
  v := public.minhas_permissoes();
  select exists (
    select 1 from json_array_elements(v->'funis') f
     where (f->>'id')::uuid = (select funil_id from t_cenario)
       and f->>'nivel' = 'edita'
  ) into v_tem;

  if not v_tem then
    raise exception 'FALHOU 8 · minhas_permissoes não listou o funil `todos` com nível edita.';
  end if;
  raise notice 'OK 8 · minhas_permissoes lista só os funis que a pessoa alcança, com o nível de cada um.';
end $$;

/* ====================================================================== */
/* 9 · A trava por baixo das funções security definer                     */
/* ====================================================================== */

/*
  `criar_proposta` é security definer e confere só `e_membro()`: ela IGNORA
  as policies. Quem segura é o gatilho `t_guarda_proposta_do_funil`.

  Se a recusa vier por outro motivo (falta de configuração de proposta no
  banco, por exemplo), o teste avisa em vez de dar um OK que não provou
  nada.
*/
do $$
begin
  if not pg_temp.tem_outro() then
    raise notice 'PULADO 9 · precisa de um segundo usuário para ser dono do funil privado.';
    return;
  end if;

  perform pg_temp.configurar_funil('privado', false, false);

  begin
    perform public.criar_proposta((select negocio_meu from t_cenario));
    raise exception 'FALHOU 9 · criou proposta para negócio de funil privado.';
  exception when sqlstate 'P0001' then
    if sqlerrm like 'FALHOU%' then raise; end if;
    if sqlerrm like '%funil%' then
      raise notice 'OK 9 · criar proposta em funil sem acesso é recusado (%).', sqlerrm;
    else
      raise notice 'ATENÇÃO 9 · a criação foi recusada, mas por outro motivo (%). Confira se o gatilho chegou a rodar.', sqlerrm;
    end if;
  end;
end $$;

/* ---------------------------------------------------------------------- */

rollback;

-- Confirme que nada ficou: as cinco consultas devem voltar vazias.
select nome from public.perfis where nome like 'ZZ65 %';
select nome from public.funis where nome like 'ZZ65 %';
select titulo from public.negocios where titulo like 'ZZ65 %';
select nome from public.empresas where nome like 'ZZ65 %';
select descricao from public.negocio_cobrancas where descricao like 'ZZ65 %';
select client_id from public.conexoes_mcp where client_id = 'teste-adm-65';
