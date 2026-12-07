-- Sistema Órbita · ADM-66 · A nova tela Hoje
--
-- Rodar no SQL Editor do HML (uqtyqpkzcocsaaoamlhy), SOBRE um banco que já
-- recebeu a ADM-64 e a ADM-65. Depois de validado pelo Felipe, repetir igual
-- no PROD (lqkbuaghfyfddsxlfgyc).
--
-- NÃO APAGA DADOS. Acrescenta uma coluna, duas tabelas e uma view.
--
-- A view nova leva GRANT explícito: `create view` não dá permissão nenhuma
-- a `authenticated`, e sem o grant a tela e o MCP levam "permission denied
-- for view", mesmo com a policy certa. Foi o que derrubou a primeira
-- aplicação desta migration no HML, em 21/10/2026.
--
-- É IDEMPOTENTE: rodar duas vezes dá o mesmo resultado.
--
-- TOLERA TABELA E VIEW QUE NÃO EXISTEM, como os arquivos da ADM-64 e da
-- ADM-65: onde percorre uma lista, confere com `to_regclass` e pula com um
-- aviso. Onde depende de algo que precisa existir, PARA com a mensagem
-- dizendo o que faltou.
--
-- ----------------------------------------------------------------------
-- POR QUÊ
--
-- A tela Hoje foi desenhada para o bot de sequências: resumo do dia, motor
-- de envios, indicadores e fila. Com os perfis da ADM-64, quem não alcança
-- a área `sequencias` abre uma Hoje quase vazia. O painel de envios vai para
-- o topo de Sequências, que é onde ele é a função inteira, e Hoje passa a
-- ser a tela de quem vende.
--
-- O que o banco precisa dar para isso:
--
--   1. `funil_etapas.dias_limite`  quantos dias um negócio pode ficar numa
--      etapa antes de virar alerta. Null é o padrão: a etapa não alerta.
--   2. `recados` e `recado_dispensas`  a faixa de recados do topo, que só o
--      Super Admin publica, e a dispensa de cada pessoa.
--   3. `vw_negocios_atencao`  os negócios que pedem atenção, com o motivo.
--
-- NADA DE REGRA SÓ NA TELA: "parado" e "vigente" são calculados aqui.

begin;

/* ====================================================================== */
/* 1 · O prazo de cada etapa                                              */
/* ====================================================================== */

alter table public.funil_etapas
  add column if not exists dias_limite integer;

alter table public.funil_etapas
  drop constraint if exists funil_etapas_dias_limite_check;
alter table public.funil_etapas
  add constraint funil_etapas_dias_limite_check
  check (dias_limite is null or dias_limite > 0);

comment on column public.funil_etapas.dias_limite is
  'Alerta na tela Hoje quando o negócio passa deste tanto de dias na etapa. Null: a etapa não alerta. Ganho e Perdido nunca alertam (ADM-66).';

/* ====================================================================== */
/* 2 · Recados                                                            */
/* ====================================================================== */

/*
  A faixa do topo da tela Hoje.

  `inicio_em` e `fim_em` são o que decide se o recado está vigente, e isso é
  conta do banco, não da tela: a policy de leitura já filtra, então um recado
  fora do período não chega nem ao app nem ao MCP.

  `fixado` tira o botão de dispensar: é o recado que precisa ficar à vista de
  todo mundo até sair do ar sozinho.
*/
create table if not exists public.recados (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  texto text,
  link text,
  tom text not null default 'informativo',
  inicio_em timestamptz not null default now(),
  fim_em timestamptz,
  fixado boolean not null default false,
  ativo boolean not null default true,
  criado_por uuid references auth.users(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.recados drop constraint if exists recados_tom_check;
alter table public.recados
  add constraint recados_tom_check
  check (tom in ('informativo', 'atencao', 'comemoracao'));

alter table public.recados drop constraint if exists recados_titulo_check;
alter table public.recados
  add constraint recados_titulo_check check (btrim(titulo) <> '');

alter table public.recados drop constraint if exists recados_periodo_check;
alter table public.recados
  add constraint recados_periodo_check
  check (fim_em is null or fim_em > inicio_em);

comment on table public.recados is
  'Recados da faixa do topo da tela Hoje. Só o Super Admin publica (ADM-66).';
comment on column public.recados.fixado is
  'Recado fixado não pode ser dispensado: fica à vista até sair do período.';
comment on column public.recados.ativo is
  'Recado fora de circulação. Nada é excluído, só inativado.';

create index if not exists recados_vigencia_idx
  on public.recados (inicio_em, fim_em) where ativo;

/*
  Quem já dispensou o quê.

  A dispensa é POR PESSOA: cada uma lê e grava só as suas linhas, e nem o
  Super Admin vê as dos outros. Dispensar não é informação de gestão, é a
  pessoa dizendo "já li".
*/
create table if not exists public.recado_dispensas (
  recado_id uuid not null references public.recados(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  dispensado_em timestamptz not null default now(),
  primary key (recado_id, user_id)
);

comment on table public.recado_dispensas is
  'Quem já dispensou qual recado. Cada pessoa só enxerga as próprias linhas (ADM-66).';

create index if not exists recado_dispensas_user_idx
  on public.recado_dispensas (user_id);

/* `atualizado_em` sempre em dia, sem a tela precisar lembrar. */
create or replace function public.tocar_recado()
returns trigger
language plpgsql security definer
set search_path to ''
as $function$
begin
  new.atualizado_em = now();
  return new;
end $function$;

drop trigger if exists t_tocar_recado on public.recados;
create trigger t_tocar_recado
  before update on public.recados
  for each row execute function public.tocar_recado();

/* ---------------------------------------------------------------- RLS */

alter table public.recados enable row level security;
alter table public.recado_dispensas enable row level security;

/*
  Leitura: o Super Admin vê todos, inclusive os fora do período, porque é
  ele quem gerencia a lista em Configurações. Qualquer outro membro vê só os
  VIGENTES, e é a policy que decide isso: assim nem a tela nem o MCP podem
  esquecer de filtrar.
*/
drop policy if exists area_ler on public.recados;
create policy area_ler on public.recados
  for select to authenticated
  using (
    (select public.e_super_admin())
    or (
      (select public.e_membro())
      and ativo
      and inicio_em <= now()
      and (fim_em is null or fim_em > now())
    )
  );

drop policy if exists area_escrever on public.recados;
create policy area_escrever on public.recados
  for all to authenticated
  using ((select public.e_super_admin()))
  with check ((select public.e_super_admin()));

drop policy if exists area_ler on public.recado_dispensas;
drop policy if exists area_escrever on public.recado_dispensas;

create policy area_ler on public.recado_dispensas
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy area_escrever on public.recado_dispensas
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.recados from anon, authenticated;
revoke all on public.recado_dispensas from anon, authenticated;
grant select, insert, update, delete on public.recados to authenticated;
grant select, insert, update, delete on public.recado_dispensas to authenticated;

/* ====================================================================== */
/* 3 · Os negócios que pedem atenção                                      */
/* ====================================================================== */

/*
  A view é montada SOBRE a `vw_negocios_lista`, e não sobre as tabelas.

  Dois motivos. O primeiro é que ela já calcula `sem_tarefa`, `dias_na_etapa`
  e `aberto`, e o corpo dela não está no repositório: refazer essas contas
  aqui criaria uma segunda definição de "negócio sem tarefa", que
  envelheceria sozinha na primeira correção. O segundo é que ela já está com
  `security_invoker`, e a visibilidade de funil da ADM-65 vale dentro dela;
  empilhar uma view invoker sobre outra preserva isso.

  UM NEGÓCIO PODE APARECER EM MAIS DE UM GRUPO, e é de propósito: a view
  devolve uma linha por motivo. Um negócio sem tarefa e parado há semanas
  está nos dois lugares, e esconder isso num só faria a tela mentir sobre o
  tamanho do problema.
*/
do $$
begin
  if to_regclass('public.vw_negocios_lista') is null then
    raise exception
      'A view vw_negocios_lista não existe neste banco, e vw_negocios_atencao é montada sobre ela. Nada foi alterado.';
  end if;

  if coalesce(
       (select array_to_string(c.reloptions, ',') from pg_class c
         where c.oid = 'public.vw_negocios_lista'::regclass), ''
     ) not like '%security_invoker=on%' then
    raise exception
      'vw_negocios_lista está SEM security_invoker, e vw_negocios_atencao herdaria isso, passando por cima da visibilidade de funil. Nada foi alterado: ligue a opção e rode de novo.';
  end if;
end $$;

create or replace view public.vw_negocios_atencao
with (security_invoker = on) as
with base as (
  select n.id,
         n.titulo,
         n.empresa_id,
         n.empresa_nome,
         n.contato_id,
         n.contato_nome,
         n.funil_id,
         n.funil_nome,
         n.etapa_id,
         n.etapa_nome,
         n.natureza,
         n.responsavel_id,
         n.responsavel_nome,
         n.dias_na_etapa,
         n.previsao_fechamento,
         n.ganho_anual_potencial,
         n.sem_tarefa,
         fe.dias_limite
    from public.vw_negocios_lista n
    left join public.funil_etapas fe on fe.id = n.etapa_id
   where n.aberto
)
select b.id as negocio_id, b.titulo, b.empresa_id, b.empresa_nome,
       b.contato_id, b.contato_nome, b.funil_id, b.funil_nome,
       b.etapa_id, b.etapa_nome, b.responsavel_id, b.responsavel_nome,
       b.dias_na_etapa, b.dias_limite, b.previsao_fechamento,
       b.ganho_anual_potencial,
       'sem_tarefa'::text as motivo
  from base b
 where b.sem_tarefa

union all

select b.id, b.titulo, b.empresa_id, b.empresa_nome,
       b.contato_id, b.contato_nome, b.funil_id, b.funil_nome,
       b.etapa_id, b.etapa_nome, b.responsavel_id, b.responsavel_nome,
       b.dias_na_etapa, b.dias_limite, b.previsao_fechamento,
       b.ganho_anual_potencial,
       'parado'::text
  from base b
 -- Sem prazo na etapa, não há alerta. Ganho e Perdido nunca alertam, mesmo
 -- que alguém ponha prazo neles por engano.
 where b.dias_limite is not null
   and b.natureza not in ('ganho', 'perdido')
   and coalesce(b.dias_na_etapa, 0) > b.dias_limite

union all

select b.id, b.titulo, b.empresa_id, b.empresa_nome,
       b.contato_id, b.contato_nome, b.funil_id, b.funil_nome,
       b.etapa_id, b.etapa_nome, b.responsavel_id, b.responsavel_nome,
       b.dias_na_etapa, b.dias_limite, b.previsao_fechamento,
       b.ganho_anual_potencial,
       'fecha_semana'::text
  from base b
 /*
   Daqui até o fim da semana, SEM piso: previsão que já passou continua
   pedindo atenção, e sem o `<=` aberto ela nunca mais apareceria. A tela
   mostra a data de cada linha, então uma data vencida se explica sozinha.
 */
 where b.previsao_fechamento is not null
   and b.previsao_fechamento <= public.hoje_sp() + 6;

comment on view public.vw_negocios_atencao is
  'Negócios abertos que pedem atenção, uma linha por motivo: sem_tarefa, parado (passou de funil_etapas.dias_limite) ou fecha_semana. Respeita a visibilidade de funil da ADM-65 por herdar vw_negocios_lista (ADM-66).';

/*
  O GRANT, que não vem de graça.

  View nova nasce sem permissão nenhuma para `authenticated`, e a primeira
  aplicação desta migration no HML, em 21/10/2026, falhou com "permission
  denied for view vw_negocios_atencao" — nos testes e, se tivesse passado,
  também na tela. RLS e GRANT são duas coisas: a policy diz QUAIS linhas, o
  grant diz SE a tabela pode ser lida.

  O padrão é o das outras views do schema: nada para `anon`, select para
  `authenticated`, e o recorte por linha fica com a policy que a view herda
  da `vw_negocios_lista`.
*/
revoke all on public.vw_negocios_atencao from anon, authenticated;
grant select on public.vw_negocios_atencao to authenticated;

commit;

/* ====================================================================== */
/* 4 · Conferências · rodar depois do commit e LER o resultado            */
/* ====================================================================== */

-- 4.1 · A view nasceu com security_invoker? Esperado: on.
select c.relname, array_to_string(c.reloptions, ', ') as opcoes
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname = 'vw_negocios_atencao';

-- 4.2 · Nenhuma view do schema sem security_invoker. Esperado: nada.
select c.relname as view_sem_security_invoker
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'v'
   and coalesce(array_to_string(c.reloptions, ','), '') not like '%security_invoker=on%'
 order by 1;

-- 4.2.1 · Alguma view do schema sem `select` para authenticated? Esperado:
--         nenhuma linha. Foi o que faltou na primeira aplicação desta
--         migration, e o sintoma é "permission denied for view".
select c.relname as view_sem_grant
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'v'
   and not has_table_privilege('authenticated', c.oid, 'select')
 order by 1;

-- 4.2.2 · E nenhuma com select para `anon`. Esperado: nenhuma linha.
select c.relname as view_aberta_para_anon
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'v'
   and has_table_privilege('anon', c.oid, 'select')
 order by 1;

-- 4.3 · Quantos negócios pedem atenção hoje, por motivo. Como o SQL Editor
--       roda sem usuário, isto mostra o total do banco, sem regra de linha.
select motivo, count(*) as quantos
  from public.vw_negocios_atencao
 group by motivo order by motivo;

-- 4.4 · Nenhuma etapa com prazo ainda: `dias_limite` nasce nulo em todas.
--       O Felipe preenche as que fizerem sentido, em Configurações.
select f.nome as funil, e.nome as etapa, e.natureza, e.dias_limite
  from public.funil_etapas e
  join public.funis f on f.id = e.funil_id
 where e.dias_limite is not null
 order by f.ordem, e.ordem;

-- 4.5 · As policies das duas tabelas novas.
select c.relname as tabela, p.polname as policy,
       pg_get_expr(p.polqual, p.polrelid) as usando
  from pg_policy p
  join pg_class c on c.oid = p.polrelid
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname in ('recados', 'recado_dispensas')
 order by 1, 2;

-- 4.6 · Depois disto, rodar 2026-10-21-nova-tela-hoje-testes.sql.
