-- Sistema Órbita · ADM-73 · Testes de banco da cobrança por etapa
--
-- Rodar no SQL Editor DEPOIS de aplicar 2026-11-09-cobranca-por-etapa.sql.
--
-- NÃO ALTERA NADA: o arquivo inteiro roda dentro de uma transação que termina
-- em `rollback`. Ele cria um funil, cinco etapas, uma empresa, seis negócios
-- e uma tarefa de mentira; o rollback desfaz tudo.
--
-- ATENÇÃO, DEPOIS DO QUE ACONTECEU EM 09/11/2026: a aplicação da migration
-- mostrou que o SQL Editor do Supabase NÃO TRATA O SCRIPT COMO UMA TRANSAÇÃO
-- SÓ — foi o que matou a tabela temporária de lá, com `relation
-- "t_nasceu_agora" does not exist`. Este arquivo depende das duas coisas: das
-- temporárias E do `rollback` do fim.
--
-- Então RODE ESTE ARQUIVO DE UMA VEZ, num cliente que honre o `begin`/
-- `rollback` (psql, ou o editor executando o arquivo inteiro de uma vez), e
-- NUNCA statement por statement. Se ele parar no meio, os dados de mentira
-- podem ficar: a seção LIMPEZA do fim existe para esse caso e é a primeira
-- coisa a rodar. Tudo que o arquivo cria tem o prefixo `ZZ73`, e é por ele
-- que a limpeza acha o que apagar.
--
-- O que ele prova, na ordem dos critérios da rodada:
--   1. etapa que NÃO pede tarefa não gera `sem_tarefa`
--   2. etapa SEM prazo nunca gera `parado`, por mais parado que esteja
--   3. etapa COM prazo continua gerando `parado`
--   4. etapa congelada migrada não gera NENHUM dos dois
--   5. negócio que sai de congelada para uma etapa normal volta a ser cobrado
--   6. `fecha_semana` continua valendo, inclusive em etapa que não cobra nada
--   7. tarefa marcada à mão em negócio de etapa sem cobrança continua
--      aparecendo como tarefa aberta do negócio
--
-- Também confere que a etapa que pede tarefa e tem prazo gera OS DOIS
-- alertas ao mesmo tempo, que é a decisão 4.b da ADM-66 e o que garante que
-- a regra nova não juntou os motivos sem querer.
--
-- NÃO SE PASSA POR USUÁRIO. Diferente dos testes da ADM-64 a ADM-66, aqui o
-- que está em jogo é a conta dos alertas, não quem enxerga o quê: a
-- visibilidade de funil já tem teste próprio, e o SQL Editor roda como dono,
-- o que torna a contagem direta e o arquivo curto.

begin;

/* ---------------------------------------------------------- Preparação */

create temporary table t_cobaia on commit drop as
select m.user_id
  from public.membros m
 where m.super_admin
 order by m.criado_em
 limit 1;

do $$
begin
  if not exists (select 1 from t_cobaia) then
    raise exception 'Nenhum Super Admin no banco. Aplique a ADM-64 antes dos testes.';
  end if;

  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'funil_etapas'
       and column_name = 'pede_tarefa'
  ) then
    raise exception 'A coluna funil_etapas.pede_tarefa não existe. Aplique 2026-11-09-cobranca-por-etapa.sql antes destes testes.';
  end if;
end $$;

/* ------------------------------------------------- O funil e as etapas */

/*
  Cinco etapas, uma por combinação que importa:

    a) pede tarefa, SEM prazo     só pode gerar sem_tarefa
    b) pede tarefa, prazo de 1    gera sem_tarefa E parado
    c) NÃO pede tarefa, prazo 1   só pode gerar parado
    d) NÃO pede tarefa, SEM prazo não gera nada  (a etapa congelada migrada)
    e) ganho, pede tarefa, prazo  negócio fechado nunca gera nada

  A natureza das quatro primeiras é de propósito variada e NÃO congelada:
  se a regra ainda olhasse natureza, (c) e (d) voltariam a alertar.
*/
create temporary table t_cenario on commit drop as
with f as (
  insert into public.funis (nome, descricao, ordem)
  values ('ZZ73 funil de teste', 'Funil de teste do ADM-73.', 997)
  returning id
), e_a as (
  insert into public.funil_etapas (funil_id, nome, ordem, natureza, pede_tarefa, dias_limite)
  select f.id, 'ZZ73 a · cobra, sem prazo', 1, 'novo', true, null from f
  returning id, funil_id
), e_b as (
  insert into public.funil_etapas (funil_id, nome, ordem, natureza, pede_tarefa, dias_limite)
  select f.id, 'ZZ73 b · cobra, prazo 1', 2, 'andamento', true, 1 from f
  returning id
), e_c as (
  insert into public.funil_etapas (funil_id, nome, ordem, natureza, pede_tarefa, dias_limite)
  select f.id, 'ZZ73 c · não cobra, prazo 1', 3, 'andamento', false, 1 from f
  returning id
), e_d as (
  insert into public.funil_etapas (funil_id, nome, ordem, natureza, pede_tarefa, dias_limite)
  select f.id, 'ZZ73 d · não cobra, sem prazo', 4, 'congelado', false, null from f
  returning id
), e_ganho as (
  insert into public.funil_etapas (funil_id, nome, ordem, natureza, pede_tarefa, dias_limite)
  select f.id, 'ZZ73 e · ganho', 5, 'ganho', true, 1 from f
  returning id
), emp as (
  insert into public.empresas (nome) values ('ZZ73 empresa de teste')
  returning id
)
select (select id from f)        as funil_id,
       (select id from e_a)      as etapa_a,
       (select id from e_b)      as etapa_b,
       (select id from e_c)      as etapa_c,
       (select id from e_d)      as etapa_d,
       (select id from e_ganho)  as etapa_ganho,
       (select id from emp)      as empresa_id;

/* ------------------------------------------------------- Os negócios */

/*
  Todos parados há 90 dias, sem tarefa agendada e sem previsão de
  fechamento, para cada alerta depender só da configuração da etapa.
  O `etapa_desde` é empurrado para trás na marra, que é o que faz "parado"
  ter o que medir sem esperar três meses.
*/
create temporary table t_negocios on commit drop as
with novos as (
  insert into public.negocios
    (funil_id, etapa_id, titulo, empresa_id, responsavel_id, etapa_desde)
  select c.funil_id, x.etapa_id, x.titulo, c.empresa_id,
         (select user_id from t_cobaia), now() - interval '90 days'
    from t_cenario c
    cross join lateral (values
      (c.etapa_a,     'ZZ73 n-a cobra sem prazo'),
      (c.etapa_b,     'ZZ73 n-b cobra com prazo'),
      (c.etapa_c,     'ZZ73 n-c não cobra com prazo'),
      (c.etapa_d,     'ZZ73 n-d não cobra sem prazo'),
      (c.etapa_ganho, 'ZZ73 n-e ganho')
    ) as x(etapa_id, titulo)
  returning id, titulo, etapa_id
)
select * from novos;

/* ====================================================================== */
/* 1 · Etapa que não pede tarefa não gera `sem_tarefa`                    */
/* ====================================================================== */

do $$
declare v integer;
begin
  select count(*) into v
    from public.vw_negocios_atencao a
    join t_negocios n on n.id = a.negocio_id
   where a.motivo = 'sem_tarefa'
     and n.titulo in ('ZZ73 n-c não cobra com prazo', 'ZZ73 n-d não cobra sem prazo');

  if v <> 0 then
    raise exception 'FALHOU 1 · negócio em etapa com pede_tarefa = false apareceu como sem_tarefa (% linha(s)).', v;
  end if;
  raise notice 'OK 1 · etapa que não pede tarefa não gera sem_tarefa.';
end $$;

/* ====================================================================== */
/* 2 · Etapa sem prazo nunca gera `parado`                                 */
/* ====================================================================== */

do $$
declare v integer;
begin
  select count(*) into v
    from public.vw_negocios_atencao a
    join t_negocios n on n.id = a.negocio_id
   where a.motivo = 'parado'
     and n.titulo in ('ZZ73 n-a cobra sem prazo', 'ZZ73 n-d não cobra sem prazo');

  if v <> 0 then
    raise exception 'FALHOU 2 · negócio em etapa sem prazo apareceu como parado, 90 dias ou não (% linha(s)).', v;
  end if;
  raise notice 'OK 2 · etapa sem prazo (dias_limite null) nunca gera parado.';
end $$;

/* ====================================================================== */
/* 3 · Etapa com prazo continua gerando `parado`                           */
/* ====================================================================== */

do $$
declare v_b integer; v_c integer;
begin
  select count(*) into v_b
    from public.vw_negocios_atencao a
    join t_negocios n on n.id = a.negocio_id
   where a.motivo = 'parado' and n.titulo = 'ZZ73 n-b cobra com prazo';

  if v_b <> 1 then
    raise exception 'FALHOU 3a · negócio parado há 90 dias em etapa com prazo de 1 não apareceu como parado (% linha(s)).', v_b;
  end if;

  /*
    E gera parado mesmo sem pedir tarefa: as duas configurações são
    independentes, e é isso que faz a regra ser reaproveitável.
  */
  select count(*) into v_c
    from public.vw_negocios_atencao a
    join t_negocios n on n.id = a.negocio_id
   where a.motivo = 'parado' and n.titulo = 'ZZ73 n-c não cobra com prazo';

  if v_c <> 1 then
    raise exception 'FALHOU 3b · etapa que não pede tarefa mas tem prazo deixou de gerar parado (% linha(s)).', v_c;
  end if;

  raise notice 'OK 3 · etapa com prazo continua gerando parado, pedindo tarefa ou não.';
end $$;

/* As duas ao mesmo tempo: decisão 4.b da ADM-66, um negócio em dois grupos. */
do $$
declare v integer;
begin
  select count(*) into v
    from public.vw_negocios_atencao a
    join t_negocios n on n.id = a.negocio_id
   where n.titulo = 'ZZ73 n-b cobra com prazo'
     and a.motivo in ('sem_tarefa', 'parado');

  if v <> 2 then
    raise exception 'FALHOU 3c · etapa que cobra e tem prazo devia gerar os DOIS motivos, veio % linha(s).', v;
  end if;
  raise notice 'OK 3c · um negócio continua podendo aparecer em dois grupos.';
end $$;

/* ====================================================================== */
/* 4 · Etapa congelada migrada não gera nenhum dos dois                    */
/* ====================================================================== */

do $$
declare v integer;
begin
  select count(*) into v
    from public.vw_negocios_atencao a
    join t_negocios n on n.id = a.negocio_id
   where n.titulo = 'ZZ73 n-d não cobra sem prazo';

  if v <> 0 then
    raise exception 'FALHOU 4 · negócio em etapa congelada migrada apareceu em % alerta(s).', v;
  end if;
  raise notice 'OK 4 · etapa congelada migrada (não cobra, sem prazo) não gera alerta nenhum.';
end $$;

/* Negócio fechado continua fora, e isso vem de `aberto`, não da natureza. */
do $$
declare v integer;
begin
  select count(*) into v
    from public.vw_negocios_atencao a
    join t_negocios n on n.id = a.negocio_id
   where n.titulo = 'ZZ73 n-e ganho';

  if v <> 0 then
    raise exception 'FALHOU 4b · negócio em etapa de Ganho apareceu em % alerta(s).', v;
  end if;
  raise notice 'OK 4b · negócio fechado segue fora dos alertas, por vw_negocios_lista.aberto.';
end $$;

/* ====================================================================== */
/* 5 · Sair de congelada para uma etapa normal volta a cobrar              */
/* ====================================================================== */

do $$
declare v_sem integer; v_parado integer;
begin
  /* O mesmo negócio da etapa (d) vai para a (b), que cobra e tem prazo. */
  update public.negocios
     set etapa_id = (select etapa_b from t_cenario)
   where id = (select id from t_negocios where titulo = 'ZZ73 n-d não cobra sem prazo');

  select count(*) into v_sem
    from public.vw_negocios_atencao a
    join t_negocios n on n.id = a.negocio_id
   where n.titulo = 'ZZ73 n-d não cobra sem prazo' and a.motivo = 'sem_tarefa';

  select count(*) into v_parado
    from public.vw_negocios_atencao a
    join t_negocios n on n.id = a.negocio_id
   where n.titulo = 'ZZ73 n-d não cobra sem prazo' and a.motivo = 'parado';

  if v_sem <> 1 then
    raise exception 'FALHOU 5a · negócio que saiu da etapa congelada não voltou a ser cobrado por tarefa (% linha(s)).', v_sem;
  end if;

  /*
    `etapa_desde` é da tela, não deste teste: mover negócio pela tela
    reinicia a contagem. Aqui o update foi direto na tabela, então os 90
    dias continuam valendo e o `parado` tem de aparecer junto.
  */
  if v_parado <> 1 then
    raise exception 'FALHOU 5b · negócio que saiu da etapa congelada não voltou a contar prazo (% linha(s)).', v_parado;
  end if;

  raise notice 'OK 5 · negócio que sai de etapa congelada volta a ser cobrado.';
end $$;

/* ====================================================================== */
/* 6 · `fecha_semana` não depende da etapa                                 */
/* ====================================================================== */

do $$
declare v integer;
begin
  /* O negócio da etapa que não cobra NADA ganha previsão para amanhã. */
  update public.negocios
     set previsao_fechamento = public.hoje_sp() + 1
   where id = (select id from t_negocios where titulo = 'ZZ73 n-c não cobra com prazo');

  select count(*) into v
    from public.vw_negocios_atencao a
    join t_negocios n on n.id = a.negocio_id
   where n.titulo = 'ZZ73 n-c não cobra com prazo' and a.motivo = 'fecha_semana';

  if v <> 1 then
    raise exception 'FALHOU 6 · fecha_semana sumiu num negócio de etapa que não pede tarefa (% linha(s)).', v;
  end if;
  raise notice 'OK 6 · fecha_semana continua valendo, independente da configuração da etapa.';
end $$;

/* ====================================================================== */
/* 7 · Tarefa marcada à mão continua aparecendo                            */
/* ====================================================================== */

do $$
declare v_proxima uuid; v_sem boolean;
begin
  /* Tarefa agendada para daqui a dois dias, num negócio de etapa que não cobra. */
  insert into public.atividades
    (negocio_id, tipo, titulo, vence_em, concluida, responsavel_id)
  select n.id, 'ligacao', 'ZZ73 tarefa à mão', now() + interval '2 days', false,
         (select user_id from t_cobaia)
    from t_negocios n
   where n.titulo = 'ZZ73 n-c não cobra com prazo';

  select l.proxima_tarefa_id, l.sem_tarefa into v_proxima, v_sem
    from public.vw_negocios_lista l
    join t_negocios n on n.id = l.id
   where n.titulo = 'ZZ73 n-c não cobra com prazo';

  if v_proxima is null then
    raise exception 'FALHOU 7a · tarefa marcada à mão não apareceu como próxima tarefa do negócio.';
  end if;

  /* E a etapa que não cobra segue não cobrando: uma coisa não liga a outra. */
  if v_sem then
    raise exception 'FALHOU 7b · negócio com tarefa marcada apareceu como sem_tarefa.';
  end if;

  raise notice 'OK 7 · tarefa marcada à mão aparece normalmente em etapa sem cobrança.';
end $$;

/* ====================================================================== */
/* Fim                                                                    */
/* ====================================================================== */

do $$
begin
  raise notice '--- Todos os testes do ADM-73 passaram. O rollback desfaz tudo. ---';
end $$;

rollback;

/* ====================================================================== */
/* LIMPEZA · só se o arquivo parou no meio                                */
/* ====================================================================== */

/*
  Rede de segurança, e não parte do teste.

  Com o `rollback` acima, nada do que o arquivo criou sobrevive. Mas se ele
  tiver parado no meio — ou se o cliente não honrar a transação, que é o que
  o SQL Editor fez com a migration em 09/11/2026 —, os dados `ZZ73` podem
  ter ficado. Rode o bloco abaixo, SOZINHO, para conferir e limpar.

  Está comentado de propósito: apagar é a única coisa aqui que não se
  desfaz, e não pode sair junto por acidente numa execução do arquivo
  inteiro. Descomente só quando a conferência acusar sobra.
*/

-- Conferência: o que sobrou? Esperado, depois de um rollback limpo: nada.
select 'funis' as onde, count(*) as sobraram from public.funis where nome like 'ZZ73%'
union all
select 'funil_etapas', count(*) from public.funil_etapas
 where nome like 'ZZ73%'
union all
select 'negocios', count(*) from public.negocios where titulo like 'ZZ73%'
union all
select 'empresas', count(*) from public.empresas where nome like 'ZZ73%'
union all
select 'atividades', count(*) from public.atividades where titulo like 'ZZ73%';

/*
  A limpeza, na ordem das dependências: atividade do negócio, negócio,
  etapa, funil, empresa.

begin;
delete from public.atividades where titulo like 'ZZ73%';
delete from public.negocios  where titulo like 'ZZ73%';
delete from public.funil_etapas where nome like 'ZZ73%';
delete from public.funis     where nome like 'ZZ73%';
delete from public.empresas  where nome like 'ZZ73%';
commit;
*/
