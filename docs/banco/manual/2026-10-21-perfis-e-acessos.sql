-- Sistema Órbita · ADM-64 · Perfis e acessos (Etapa 1 do ADM-63)
--
-- Rodar no SQL Editor do HML (branch uqtyqpkzcocsaaoamlhy). Depois de
-- validado pelo Felipe, repetir igual no PROD (lqkbuaghfyfddsxlfgyc).
--
-- NÃO APAGA DADOS. Nenhuma linha de negócio, empresa, contato, proposta,
-- lista ou sequência é tocada. O que muda são policies, funções e três
-- colunas novas.
--
-- É IDEMPOTENTE: rodar duas vezes dá o mesmo resultado. As tabelas usam
-- `if not exists`, as funções `create or replace`, e as policies são
-- derrubadas pelo nome antes de nascer de novo.
--
-- TOLERA TABELA QUE NÃO EXISTE. Os dois ambientes não são idênticos: o PROD
-- não tem `fila_liberacoes`, que ficou de fora de propósito na promoção de
-- 16/10/2026 (ver estado-atual.md). Onde o arquivo percorre uma lista de
-- tabelas ou de views, ele confere com `to_regclass` e PULA com um aviso o
-- que não existir, em vez de abortar a migration inteira. Em 21/10/2026 a
-- primeira aplicação no PROD foi feita com uma versão adaptada à mão por
-- causa disso; esta versão dispensa a adaptação.
--
-- ----------------------------------------------------------------------
-- POR QUÊ
--
-- Hoje `membros.papel` tem 'admin' ou 'comercial', e quase toda policy usa
-- `e_membro()`: todo membro vê e edita tudo. `e_admin()` protege só as
-- configurações e a aprovação de proposta. Em produção o João entrou como
-- admin, que não é o acesso dele, e o Tayclon ainda vai entrar.
--
-- A partir daqui quem decide é o PERFIL da pessoa, com um nível por área
-- (sem_acesso, visualiza, edita), mais a marca de SUPER ADMIN, que vê e
-- edita tudo sempre e é o único que mexe em membros e perfis.
--
-- `e_admin()` deixa de ser chamada, mas CONTINUA NO BANCO até a Etapa 2
-- (ADM-65) terminar. Ela ainda é usada pela policy de `conexoes_mcp`, que
-- não faz parte desta rodada.
--
-- ----------------------------------------------------------------------
-- COMO LER ESTE ARQUIVO
--
--   1. Colunas e tabelas novas
--   2. Funções de permissão
--   3. Travas (último Super Admin, Hoje sempre visível)
--   4. Dados: os três perfis e quem usa cada um
--   5. Policies, tabela por tabela
--   6. Funções de proposta que deixam de olhar o papel
--   7. Conferências (rodar e ler o resultado)
--
-- O mapa completo de tabela para área está na seção 5 e no relatório da
-- rodada.

begin;

/* ====================================================================== */
/* 1 · Colunas e tabelas novas                                            */
/* ====================================================================== */

create table if not exists public.perfis (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  descricao text,
  -- Permissão à parte da matriz: substitui o "admin aprova proposta".
  aprovar_propostas boolean not null default false,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.perfis is
  'Perfis de acesso reutilizáveis (ADM-64). O nível de cada área fica em perfil_permissoes.';
comment on column public.perfis.aprovar_propostas is
  'Pode aprovar e devolver proposta. É permissão à parte, não o topo da área propostas.';
comment on column public.perfis.ativo is
  'Perfil fora de circulação. Só se inativa perfil que ninguém usa. Nada é excluído.';

-- Nome único sem distinguir maiúscula de minúscula: "Comercial" e
-- "comercial" seriam dois perfis que a tela mostra igual.
create unique index if not exists perfis_nome_key
  on public.perfis (lower(nome));

create table if not exists public.perfil_permissoes (
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  area text not null,
  nivel text not null default 'sem_acesso',
  primary key (perfil_id, area),
  constraint perfil_permissoes_area_check check (area in (
    'hoje', 'negocios', 'tarefas', 'propostas', 'empresas', 'contatos',
    'listas', 'sequencias', 'formularios', 'descadastros', 'configuracoes'
  )),
  constraint perfil_permissoes_nivel_check
    check (nivel in ('sem_acesso', 'visualiza', 'edita'))
);

comment on table public.perfil_permissoes is
  'Um nível por área, por perfil. Área que não tem linha vale sem_acesso.';

alter table public.membros
  add column if not exists perfil_id uuid references public.perfis(id),
  add column if not exists super_admin boolean not null default false;

comment on column public.membros.perfil_id is
  'O perfil da pessoa. Null quer dizer sem acesso a nada, fora o que o Super Admin tem.';
comment on column public.membros.super_admin is
  'Vê e edita tudo, sempre. Único que gerencia membros, perfis e, na Etapa 2, visibilidade de funil.';
comment on column public.membros.papel is
  'OBSOLETA desde 21/10/2026 (ADM-64). Quem decide o acesso é perfil_id e super_admin. Mantida para histórico; nenhum código novo lê esta coluna.';

alter table public.convites
  add column if not exists perfil_id uuid references public.perfis(id);

comment on column public.convites.perfil_id is
  'Perfil que a pessoa recebe ao aceitar o convite. Lido pelo gatilho que cria a linha em membros.';

comment on column public.convites.papel is
  'OBSOLETA desde 21/10/2026 (ADM-64). O convite passa a pedir perfil_id.';

create index if not exists membros_perfil_id_idx on public.membros (perfil_id);
create index if not exists membros_super_admin_idx on public.membros (super_admin)
  where super_admin;

/* ====================================================================== */
/* 2 · Funções de permissão                                               */
/* ====================================================================== */

/*
  Todas no mesmo padrão de `e_membro()`: security definer, search_path ''
  e nomes completos (`public.x`, `auth.uid()`). Sem o search_path vazio,
  uma tabela plantada no caminho poderia responder no lugar da nossa.
*/

-- sem_acesso = 0, visualiza = 1, edita = 2. Qualquer coisa fora disso é 0.
create or replace function public.nivel_ordem(p_nivel text)
returns integer
language sql immutable
set search_path to ''
as $function$
  select case p_nivel
    when 'edita' then 2
    when 'visualiza' then 1
    else 0
  end;
$function$;

/*
  Super Admin.

  Repete a mesma checagem de `e_membro()`: MFA (aal2) e aparelho aprovado,
  OU conexão MCP autorizada e não revogada. Ser super admin não dispensa a
  porta de entrada; só muda o que se alcança depois dela.
*/
create or replace function public.e_super_admin()
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select exists (
      select 1 from public.membros m
      where m.user_id = auth.uid() and m.super_admin
    )
    and (
      (coalesce(auth.jwt()->>'aal','') = 'aal2'
       and public.dispositivo_valido(public.token_da_requisicao()))
      or public.conexao_mcp_valida()
    );
$function$;

/*
  A pergunta que toda policy faz: "esta pessoa alcança esta área neste
  nível?".

  Super Admin é sempre sim. Para os outros vale o nível do perfil, e só de
  perfil ativo: inativar um perfil tira o acesso de quem ainda estiver nele.
  Perfil nulo, perfil inativo ou área sem linha dão sem_acesso.
*/
create or replace function public.pode(p_area text, p_nivel text)
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select case
    when not public.e_membro() then false
    when public.e_super_admin() then true
    else coalesce((
      select public.nivel_ordem(pp.nivel) >= public.nivel_ordem(p_nivel)
        from public.membros m
        join public.perfis pf on pf.id = m.perfil_id and pf.ativo
        join public.perfil_permissoes pp
          on pp.perfil_id = pf.id and pp.area = p_area
       where m.user_id = auth.uid()
    ), false)
  end;
$function$;

/*
  Aprovar proposta.

  Exige a permissão à parte E enxergar a área: aprovar um documento que não
  se pode abrir seria assinar no escuro. Não exige `edita`, porque aprovar
  não altera o conteúdo: proposta aprovada não muda (BIBLIA.md, seção 10,
  15/10/2026).
*/
create or replace function public.pode_aprovar_propostas()
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select case
    when not public.e_membro() then false
    when public.e_super_admin() then true
    else public.pode('propostas', 'visualiza')
     and coalesce((
       select pf.aprovar_propostas
         from public.membros m
         join public.perfis pf on pf.id = m.perfil_id and pf.ativo
        where m.user_id = auth.uid()
     ), false)
  end;
$function$;

/*
  Empresas e contatos são lidos por mais de uma área.

  O negócio mostra a empresa e o contato; a lista e a sequência mostram o
  contato; a tela Hoje e a tarefa mostram os dois. Amarrar a leitura só às
  áreas `empresas` e `contatos` faria a tela de Negócios abrir com o nome da
  empresa vazio, que é pior do que negar a tela.

  A regra escolhida: QUEM TEM ALGUM ACESSO LÊ O CADASTRO. Quem está com
  tudo em sem_acesso não lê nada. A ESCRITA continua presa à área própria
  (`empresas` ou `contatos`), e é ela que o botão de salvar respeita.

  O que as áreas `empresas` e `contatos` governam, então, é a TELA delas:
  o item do menu, a página e os botões. O dado continua aparecendo onde a
  pessoa já tem acesso para trabalhar.

  A ÁREA `hoje` NÃO CONTA COMO "ALGUM ACESSO".

  Ela nunca fica em sem_acesso, por causa de `guarda_area_hoje()`: é a tela
  de entrada do sistema. Enquanto ela contava, TODO perfil tinha pelo menos
  uma linha diferente de sem_acesso, e a função respondia sim para qualquer
  um — inclusive para um perfil com tudo desligado, que passava a ler a base
  de empresas e contatos inteira. Foi o que o teste 2.2 pegou no HML, em
  21/10/2026, e esta é a correção.
*/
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

/*
  A lista de descadastro responde sim ou não, sem se mostrar.

  A regra da Bíblia (seção 3) é que contato descadastrado nunca pode ser
  abordado, e isso vale para todo mundo, não só para quem tem a área
  `descadastros`. Mas a lista em si é dado de LGPD, e não precisa estar à
  vista de quem não cuida dela.

  Esta função resolve os dois: é security definer, então responde certo para
  qualquer membro, e devolve só um booleano, nunca uma linha. É ela que a
  `vw_contatos_lista` usa no lugar de ler `descadastros` direto, e é ela que
  o app chama antes de criar contato.

  Sem isto, com as views em `security_invoker`, quem não tem a área veria
  `descadastrado = false` em quem está na lista global — e o MCP ofereceria
  a pessoa para abordagem.
*/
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

/*
  `atividades` é a linha do tempo de tudo: tarefa do negócio, anotação da
  empresa e do contato, resposta de sequência. Quem pode escrever em
  qualquer uma dessas três áreas pode escrever aqui.

  A área `tarefas` NÃO entra: ela governa a tela /tarefas e a seção Tarefas
  da tela Hoje, não a tarefa dentro do negócio. Se entrasse, quem tem
  negocios=edita e tarefas=sem_acesso não conseguiria criar a próxima
  tarefa, e a trava "todo negócio aberto tem tarefa em aberto"
  (BIBLIA.md, seção 3) deixaria o negócio num beco sem saída.
*/
create or replace function public.pode_escrever_atividades()
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select public.pode('negocios', 'edita')
      or public.pode('empresas', 'edita')
      or public.pode('contatos', 'edita');
$function$;

/*
  Tabelas de configuração: LEITURA DE QUALQUER MEMBRO, escrita por
  `configuracoes = edita`.

  Funis, etapas, campos, produtos, motivos e linhas de negócio são o
  vocabulário do sistema: sem ler funil e etapa não existe tela de
  Negócios, e sem ler produto não existe proposta. Exigir
  `configuracoes >= visualiza` para ler deixaria a área de Configurações
  capaz de apagar a tela de Negócios, que é o oposto do que ela governa.
*/
create or replace function public.pode_editar_configuracao()
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select public.pode('configuracoes', 'edita');
$function$;

/*
  O que a tela e o MCP perguntam uma vez por requisição.

  Devolve sempre as onze áreas, mesmo as que o perfil não tem linha: assim
  a tela nunca precisa saber que "faltando" quer dizer "sem acesso".
*/
create or replace function public.minhas_permissoes()
returns json
language sql stable security definer
set search_path to ''
as $function$
  with areas(area) as (
    values ('hoje'), ('negocios'), ('tarefas'), ('propostas'), ('empresas'),
           ('contatos'), ('listas'), ('sequencias'), ('formularios'),
           ('descadastros'), ('configuracoes')
  ),
  eu as (
    select m.user_id, m.super_admin, pf.id as perfil_id, pf.nome as perfil_nome,
           coalesce(pf.aprovar_propostas, false) as aprovar_propostas
      from public.membros m
      left join public.perfis pf on pf.id = m.perfil_id and pf.ativo
     where m.user_id = auth.uid()
  )
  select case
    when not public.e_membro() then
      json_build_object(
        'super_admin', false,
        'perfil', null,
        'aprovar_propostas', false,
        'areas', (select json_object_agg(a.area, 'sem_acesso') from areas a)
      )
    else
      json_build_object(
        'super_admin', coalesce((select super_admin from eu), false),
        'perfil', (
          select case when perfil_id is null then null
            else json_build_object('id', perfil_id, 'nome', perfil_nome) end
          from eu
        ),
        'aprovar_propostas', public.pode_aprovar_propostas(),
        'areas', (
          select json_object_agg(
            a.area,
            case
              when coalesce((select super_admin from eu), false) then 'edita'
              else coalesce((
                select pp.nivel
                  from public.perfil_permissoes pp
                 where pp.perfil_id = (select perfil_id from eu)
                   and pp.area = a.area
              ), 'sem_acesso')
            end
          )
          from areas a
        )
      )
  end;
$function$;

/*
  A aba Membros: nome, e-mail, perfil, Super Admin e último acesso.

  Último acesso é o último sinal de vida da pessoa NO SISTEMA, e não só o
  login do navegador: quem trabalha pelo Claude apareceria como inativo se
  olhássemos só `auth.users.last_sign_in_at`. Por isso entra também o
  último uso da conexão MCP.

  `auth.users` não é lida pelo app, nunca. Sai por aqui, security definer,
  e só para quem é Super Admin.
*/
create or replace function public.membros_com_acesso()
returns table (
  user_id uuid,
  email text,
  nome text,
  perfil_id uuid,
  perfil_nome text,
  super_admin boolean,
  criado_em timestamptz,
  ultimo_acesso_em timestamptz
)
language sql stable security definer
set search_path to ''
as $function$
  select m.user_id,
         m.email,
         m.nome,
         m.perfil_id,
         pf.nome as perfil_nome,
         m.super_admin,
         m.criado_em,
         greatest(
           u.last_sign_in_at,
           (select max(c.ultimo_uso_em) from public.conexoes_mcp c
             where c.user_id = m.user_id and c.revogado_em is null)
         ) as ultimo_acesso_em
    from public.membros m
    left join public.perfis pf on pf.id = m.perfil_id
    left join auth.users u on u.id = m.user_id
   where public.e_super_admin();
$function$;

/* Troca o perfil de alguém. Só Super Admin, e a trava mora aqui, não na tela. */
create or replace function public.trocar_perfil_do_membro(
  p_user_id uuid,
  p_perfil_id uuid
)
returns void
language plpgsql security definer
set search_path to ''
as $function$
begin
  if not public.e_super_admin() then
    raise exception 'Só um Super Admin pode trocar o perfil de alguém.'
      using errcode = 'P0001';
  end if;
  if p_perfil_id is not null and not exists (
    select 1 from public.perfis p where p.id = p_perfil_id and p.ativo
  ) then
    raise exception 'Esse perfil não existe ou está inativo.' using errcode = 'P0001';
  end if;

  update public.membros set perfil_id = p_perfil_id where user_id = p_user_id;
end $function$;

/*
  Promove ou tira a marca de Super Admin.

  A trava do último Super Admin é o gatilho da seção 3, que vale para
  qualquer caminho de escrita. Aqui a mensagem só chega mais cedo e mais
  clara para a tela.
*/
create or replace function public.definir_super_admin(
  p_user_id uuid,
  p_super_admin boolean
)
returns void
language plpgsql security definer
set search_path to ''
as $function$
begin
  if not public.e_super_admin() then
    raise exception 'Só um Super Admin pode promover ou remover Super Admin.'
      using errcode = 'P0001';
  end if;

  update public.membros set super_admin = coalesce(p_super_admin, false)
   where user_id = p_user_id;
end $function$;

/* ====================================================================== */
/* 3 · Travas                                                             */
/* ====================================================================== */

/*
  O sistema nunca fica sem Super Admin.

  Gatilho de restrição, adiado para o fim da transação: assim promover
  alguém e rebaixar o último, na mesma transação, continua funcionando.
  Só a ordem errada é barrada, não a troca.
*/
create or replace function public.guarda_super_admin()
returns trigger
language plpgsql security definer
set search_path to ''
as $function$
begin
  if not exists (select 1 from public.membros m where m.super_admin) then
    raise exception 'O sistema precisa de pelo menos um Super Admin.'
      using errcode = 'P0001';
  end if;
  return null;
end $function$;

drop trigger if exists t_guarda_super_admin on public.membros;
create constraint trigger t_guarda_super_admin
  after update or delete on public.membros
  deferrable initially deferred
  for each row execute function public.guarda_super_admin();

/*
  Hoje nunca fica em sem_acesso.

  É o fim da cadeia do login e o destino do botão da tela de bloqueio. Em
  sem_acesso a pessoa entraria num laço: login manda para /hoje, /hoje
  manda para a tela de bloqueio, e o botão dela aponta para /hoje.
*/
create or replace function public.guarda_area_hoje()
returns trigger
language plpgsql security definer
set search_path to ''
as $function$
begin
  if new.area = 'hoje' and new.nivel = 'sem_acesso' then
    raise exception 'A área Hoje não pode ficar sem acesso: é a tela de entrada do sistema.'
      using errcode = 'P0001';
  end if;
  return new;
end $function$;

drop trigger if exists t_guarda_area_hoje on public.perfil_permissoes;
create trigger t_guarda_area_hoje
  before insert or update on public.perfil_permissoes
  for each row execute function public.guarda_area_hoje();

/* `perfis.atualizado_em` sempre em dia, sem a tela precisar lembrar. */
create or replace function public.tocar_perfil()
returns trigger
language plpgsql security definer
set search_path to ''
as $function$
begin
  new.atualizado_em = now();
  return new;
end $function$;

drop trigger if exists t_tocar_perfil on public.perfis;
create trigger t_tocar_perfil
  before update on public.perfis
  for each row execute function public.tocar_perfil();

/*
  O perfil do convite chega junto com o membro.

  Quem cria a linha em `membros` é o gatilho `t_convite_para_membro`, em
  `auth.users`, que existe desde a ADM-59 e NÃO É TOCADO AQUI: mexer nele
  exigiria reescrever um corpo que não está neste repositório. Em vez
  disso, este gatilho roda antes do insert em `membros` e preenche o
  `perfil_id` a partir do convite, qualquer que seja quem inseriu.

  Sem convite e sem perfil, a pessoa nasce sem perfil nenhum e não alcança
  nada até o Super Admin escolher um. É o estado seguro.
*/
create or replace function public.membro_perfil_do_convite()
returns trigger
language plpgsql security definer
set search_path to ''
as $function$
begin
  if new.perfil_id is null then
    select c.perfil_id into new.perfil_id
      from public.convites c
     where lower(c.email) = lower(new.email)
     limit 1;
  end if;
  return new;
end $function$;

drop trigger if exists t_membro_perfil_do_convite on public.membros;
create trigger t_membro_perfil_do_convite
  before insert on public.membros
  for each row execute function public.membro_perfil_do_convite();

/* ====================================================================== */
/* 4 · Dados: os três perfis e quem usa cada um                           */
/* ====================================================================== */

/*
  Três perfis, como o Felipe definiu em 21/10/2026:

  - Admin                     tudo em edita, aprova proposta
  - Comercial                 tudo em edita, menos configuracoes em visualiza; não aprova
  - Comercial sem prospecção  listas, sequencias, formularios e descadastros em
                              sem_acesso; configuracoes em visualiza; resto edita

  O `on conflict` deixa o bloco repetível sem criar perfil duplicado e sem
  desfazer um ajuste que alguém já tenha feito na tela: as permissões são
  escritas só quando a linha ainda não existe.
*/

insert into public.perfis (nome, descricao, aprovar_propostas)
values
  ('Admin', 'Acesso total ao sistema, inclusive configurações. Aprova propostas.', true),
  ('Comercial', 'Opera o comercial e a prospecção inteiros. Vê as configurações sem mexer.', false),
  ('Comercial sem prospecção',
   'Opera o comercial. Não entra em Listas, Sequências, Formulários nem Descadastros.', false)
on conflict do nothing;

-- Admin: tudo em edita.
insert into public.perfil_permissoes (perfil_id, area, nivel)
select p.id, a.area, 'edita'
  from public.perfis p
  cross join (values
    ('hoje'), ('negocios'), ('tarefas'), ('propostas'), ('empresas'),
    ('contatos'), ('listas'), ('sequencias'), ('formularios'),
    ('descadastros'), ('configuracoes')
  ) as a(area)
 where p.nome = 'Admin'
on conflict (perfil_id, area) do nothing;

-- Comercial: tudo em edita, configurações só de leitura.
insert into public.perfil_permissoes (perfil_id, area, nivel)
select p.id, a.area, a.nivel
  from public.perfis p
  cross join (values
    ('hoje', 'edita'), ('negocios', 'edita'), ('tarefas', 'edita'),
    ('propostas', 'edita'), ('empresas', 'edita'), ('contatos', 'edita'),
    ('listas', 'edita'), ('sequencias', 'edita'), ('formularios', 'edita'),
    ('descadastros', 'edita'), ('configuracoes', 'visualiza')
  ) as a(area, nivel)
 where p.nome = 'Comercial'
on conflict (perfil_id, area) do nothing;

-- Comercial sem prospecção: a prospecção inteira fora.
insert into public.perfil_permissoes (perfil_id, area, nivel)
select p.id, a.area, a.nivel
  from public.perfis p
  cross join (values
    ('hoje', 'edita'), ('negocios', 'edita'), ('tarefas', 'edita'),
    ('propostas', 'edita'), ('empresas', 'edita'), ('contatos', 'edita'),
    ('listas', 'sem_acesso'), ('sequencias', 'sem_acesso'),
    ('formularios', 'sem_acesso'), ('descadastros', 'sem_acesso'),
    ('configuracoes', 'visualiza')
  ) as a(area, nivel)
 where p.nome = 'Comercial sem prospecção'
on conflict (perfil_id, area) do nothing;

/*
  Quem fica com qual perfil.

  Primeiro todo mundo pelo papel antigo, que é o retrato de hoje. Depois as
  duas correções nominais que o Felipe pediu. O bloco CONFERE que achou
  exatamente uma pessoa em cada caso e para a migration inteira se não
  achar: um `update` que não casa com ninguém passaria em silêncio e
  deixaria o sistema sem Super Admin.
*/

update public.membros m
   set perfil_id = (select id from public.perfis where nome = 'Admin')
 where m.perfil_id is null and m.papel = 'admin';

update public.membros m
   set perfil_id = (select id from public.perfis where nome = 'Comercial')
 where m.perfil_id is null;

do $$
declare
  v_felipe uuid;
  v_joao uuid;
  v_quantos integer;
begin
  -- Felipe: Super Admin, perfil Admin.
  select count(*) into v_quantos from public.membros
   where lower(email) like 'felipe%';
  if v_quantos <> 1 then
    raise exception 'Esperava um membro cujo e-mail começa com "felipe", achei %. Confira a lista de membros antes de rodar.', v_quantos;
  end if;
  select user_id into v_felipe from public.membros
   where lower(email) like 'felipe%';

  update public.membros
     set super_admin = true,
         perfil_id = (select id from public.perfis where nome = 'Admin')
   where user_id = v_felipe;

  -- João: Comercial sem prospecção. Entrou como admin, que não é o acesso dele.
  select count(*) into v_quantos from public.membros
   where lower(email) like 'joao%' or lower(email) like 'joão%'
      or lower(coalesce(nome, '')) like 'joão%' or lower(coalesce(nome, '')) like 'joao%';
  if v_quantos > 1 then
    raise exception 'Achei % membros que parecem o João. Ajuste o perfil dele à mão na tela.', v_quantos;
  end if;

  if v_quantos = 1 then
    select user_id into v_joao from public.membros
     where lower(email) like 'joao%' or lower(email) like 'joão%'
        or lower(coalesce(nome, '')) like 'joão%' or lower(coalesce(nome, '')) like 'joao%';

    update public.membros
       set perfil_id = (select id from public.perfis where nome = 'Comercial sem prospecção'),
           super_admin = false
     where user_id = v_joao;
  else
    raise notice 'Nenhum membro parecido com "João" encontrado. Nada a corrigir.';
  end if;

  -- Rede de segurança: sem Super Admin, nada disso vale.
  if not exists (select 1 from public.membros where super_admin) then
    raise exception 'A migration terminaria sem nenhum Super Admin. Nada foi aplicado.';
  end if;
end $$;

/* ====================================================================== */
/* 5 · Policies, tabela por tabela                                        */
/* ====================================================================== */

/*
  MAPA DE TABELA PARA ÁREA

  | Área           | Tabelas                                                        |
  |----------------|----------------------------------------------------------------|
  | negocios       | negocios, negocio_anexos, negocio_cobrancas, negocio_historico,|
  |                | negocio_produtos, negocio_valores                              |
  | (linha do tempo)| atividades: leitura de quem tem algum acesso; escrita de quem  |
  |                | edita negocios, empresas ou contatos                           |
  | propostas      | propostas, proposta_itens, proposta_cobrancas,                 |
  |                | propostas_numeracao                                            |
  | empresas       | empresas (leitura de quem tem algum acesso; escrita pela área) |
  | contatos       | contatos (idem)                                                |
  | listas         | listas, lista_contatos_manuais                                 |
  | sequencias     | sequencias, sequencia_passos, inscricoes, envios, fila_itens,  |
  |                | fila_liberacoes, motor_execucoes                               |
  | formularios    | formularios_site                                               |
  | descadastros   | descadastros                                                   |
  | configuracoes  | configuracoes, funis, funil_etapas, etapa_campos, produtos,    |
  |                | produto_cobrancas, linhas_negocio, motivos_perda, feriados,    |
  |                | contas_envio  (leitura de qualquer membro; escrita pela área)  |
  | Super Admin    | membros, convites, perfis, perfil_permissoes                   |
  | hoje, tarefas  | não têm tabela própria: são telas sobre as de cima             |

  FORA DESTE MAPA, de propósito: `dispositivos` e `conexoes_mcp`, que são do
  próprio usuário e não de área nenhuma.

  `fila_liberacoes` existe no HML e NÃO existe no PROD: ela ficou de fora da
  promoção de 16/10/2026, sem uso desde 14/10. Os laços deste arquivo pulam
  tabela que não existe, então a mesma versão serve aos dois bancos.
*/

/*
  Derruba só o que esta rodada substitui.

  Em vez de apagar todas as policies das tabelas, o que levaria junto as que
  atendem a `anon` (o descadastro por token, o formulário do site), o bloco
  procura pelo que caracteriza a regra antiga: a expressão citar `e_membro`
  ou `e_admin`. Qualquer policy com outra regra fica onde está, e a seção 7
  lista o que sobrou para conferência.
*/
do $$
declare
  r record;
  v_tabelas text[] := array[
    'negocios', 'negocio_anexos', 'negocio_cobrancas', 'negocio_historico',
    'negocio_produtos', 'negocio_valores', 'atividades',
    'propostas', 'proposta_itens', 'proposta_cobrancas', 'propostas_numeracao',
    'empresas', 'contatos',
    'listas', 'lista_contatos_manuais',
    'sequencias', 'sequencia_passos', 'inscricoes', 'envios', 'fila_itens',
    'fila_liberacoes', 'motor_execucoes',
    'formularios_site', 'descadastros',
    'configuracoes', 'funis', 'funil_etapas', 'etapa_campos', 'produtos',
    'produto_cobrancas', 'linhas_negocio', 'motivos_perda', 'feriados',
    'contas_envio',
    'membros', 'convites'
  ];
begin
  for r in
    select c.relname as tabela, p.polname as politica
      from pg_policy p
      join pg_class c on c.oid = p.polrelid
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relname = any (v_tabelas)
       and (
         coalesce(pg_get_expr(p.polqual, p.polrelid), '') like '%e_membro%'
         or coalesce(pg_get_expr(p.polqual, p.polrelid), '') like '%e_admin%'
         or coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '') like '%e_membro%'
         or coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '') like '%e_admin%'
       )
  loop
    raise notice 'Derrubando policy % de %', r.politica, r.tabela;
    execute format('drop policy if exists %I on public.%I', r.politica, r.tabela);
  end loop;
end $$;

/*
  As policies novas.

  Sempre o mesmo desenho: uma de leitura e uma de escrita por tabela, as
  duas `to authenticated`. Escrita é `for all` com `using` e `with check`
  iguais, para insert, update e delete caírem na mesma regra. Nada no
  sistema é excluído, mas fechar o delete junto é de graça.

  O `(select ...)` em volta da função é o que faz o Postgres avaliá-la uma
  vez por consulta em vez de uma vez por linha. É o mesmo cuidado das
  policies que já existiam.
*/

do $$
declare
  v_mapa jsonb := jsonb_build_object(
    'negocios',            jsonb_build_array('negocios', 'negocio_anexos', 'negocio_cobrancas', 'negocio_historico', 'negocio_produtos', 'negocio_valores'),
    'propostas',           jsonb_build_array('propostas', 'proposta_itens', 'proposta_cobrancas', 'propostas_numeracao'),
    'listas',              jsonb_build_array('listas', 'lista_contatos_manuais'),
    'sequencias',          jsonb_build_array('sequencias', 'sequencia_passos', 'inscricoes', 'envios', 'fila_itens', 'fila_liberacoes', 'motor_execucoes'),
    'formularios',         jsonb_build_array('formularios_site'),
    'descadastros',        jsonb_build_array('descadastros')
  );
  v_area text;
  v_tabela text;
begin
  for v_area in select key from jsonb_each(v_mapa) loop
    for v_tabela in select jsonb_array_elements_text(v_mapa -> v_area) loop
      if to_regclass('public.' || quote_ident(v_tabela)) is null then
        raise notice 'Tabela % não existe neste banco: pulada.', v_tabela;
        continue;
      end if;

      execute format('drop policy if exists area_ler on public.%I', v_tabela);
      execute format('drop policy if exists area_escrever on public.%I', v_tabela);
      execute format(
        'create policy area_ler on public.%I for select to authenticated using ((select public.pode(%L, ''visualiza'')))',
        v_tabela, v_area);
      execute format(
        'create policy area_escrever on public.%I for all to authenticated using ((select public.pode(%L, ''edita''))) with check ((select public.pode(%L, ''edita'')))',
        v_tabela, v_area, v_area);
    end loop;
  end loop;
end $$;

-- Empresas e contatos: leitura larga, escrita pela área própria.
drop policy if exists area_ler on public.empresas;
drop policy if exists area_escrever on public.empresas;
create policy area_ler on public.empresas
  for select to authenticated using ((select public.pode_ver_cadastros()));
create policy area_escrever on public.empresas
  for all to authenticated
  using ((select public.pode('empresas', 'edita')))
  with check ((select public.pode('empresas', 'edita')));

drop policy if exists area_ler on public.contatos;
drop policy if exists area_escrever on public.contatos;
create policy area_ler on public.contatos
  for select to authenticated using ((select public.pode_ver_cadastros()));
create policy area_escrever on public.contatos
  for all to authenticated
  using ((select public.pode('contatos', 'edita')))
  with check ((select public.pode('contatos', 'edita')));

-- Linha do tempo: lê quem tem algum acesso, escreve quem edita negócio,
-- empresa ou contato. A área `tarefas` não entra aqui, de propósito.
drop policy if exists area_ler on public.atividades;
drop policy if exists area_escrever on public.atividades;
create policy area_ler on public.atividades
  for select to authenticated using ((select public.pode_ver_cadastros()));
create policy area_escrever on public.atividades
  for all to authenticated
  using ((select public.pode_escrever_atividades()))
  with check ((select public.pode_escrever_atividades()));

-- Configuração: todo membro lê, só `configuracoes = edita` escreve.
do $$
declare
  v_tabela text;
begin
  foreach v_tabela in array array[
    'configuracoes', 'funis', 'funil_etapas', 'etapa_campos', 'produtos',
    'produto_cobrancas', 'linhas_negocio', 'motivos_perda', 'feriados',
    'contas_envio'
  ] loop
    if to_regclass('public.' || quote_ident(v_tabela)) is null then
      raise notice 'Tabela de configuração % não existe neste banco: pulada.', v_tabela;
      continue;
    end if;

    execute format('drop policy if exists area_ler on public.%I', v_tabela);
    execute format('drop policy if exists area_escrever on public.%I', v_tabela);
    execute format(
      'create policy area_ler on public.%I for select to authenticated using ((select public.e_membro()))',
      v_tabela);
    execute format(
      'create policy area_escrever on public.%I for all to authenticated using ((select public.pode_editar_configuracao())) with check ((select public.pode_editar_configuracao()))',
      v_tabela);
  end loop;
end $$;

/*
  Membros.

  A LEITURA DA PRÓPRIA LINHA FICA ABERTA, sem passar por `e_membro()`. O
  middleware confere "é membro?" ANTES de aprovar o aparelho, e `e_membro()`
  exige aparelho aprovado: trocar isso por `e_membro()` mandaria todo mundo
  para /sem-acesso no primeiro acesso de um aparelho novo.

  Escrita só do Super Admin. A linha nasce pelo gatilho em `auth.users`,
  que é security definer e não passa por policy.
*/
drop policy if exists area_ler on public.membros;
drop policy if exists area_escrever on public.membros;
create policy area_ler on public.membros
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.e_membro()));
create policy area_escrever on public.membros
  for all to authenticated
  using ((select public.e_super_admin()))
  with check ((select public.e_super_admin()));

drop policy if exists area_ler on public.convites;
drop policy if exists area_escrever on public.convites;
create policy area_ler on public.convites
  for select to authenticated using ((select public.e_membro()));
create policy area_escrever on public.convites
  for all to authenticated
  using ((select public.e_super_admin()))
  with check ((select public.e_super_admin()));

-- Perfis: todo membro lê (a lista de membros mostra o nome do perfil),
-- só o Super Admin escreve.
alter table public.perfis enable row level security;
alter table public.perfil_permissoes enable row level security;

drop policy if exists area_ler on public.perfis;
drop policy if exists area_escrever on public.perfis;
create policy area_ler on public.perfis
  for select to authenticated using ((select public.e_membro()));
create policy area_escrever on public.perfis
  for all to authenticated
  using ((select public.e_super_admin()))
  with check ((select public.e_super_admin()));

drop policy if exists area_ler on public.perfil_permissoes;
drop policy if exists area_escrever on public.perfil_permissoes;
create policy area_ler on public.perfil_permissoes
  for select to authenticated using ((select public.e_membro()));
create policy area_escrever on public.perfil_permissoes
  for all to authenticated
  using ((select public.e_super_admin()))
  with check ((select public.e_super_admin()));

/* ---------------------------------------------------- As views (ADM-64) */

/*
  View sem `security_invoker` roda com os direitos do DONO, e passa por cima
  de qualquer policy. Estas cinco estavam assim no HML em 21/10/2026, achadas
  pela conferência 7.3: a regra de linha nova não valia para nada que
  passasse por elas, e a tela entregava o dado inteiro.

  `alter view ... set` é idempotente: repetir não muda nada.
*/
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

/*
  E a consequência de ligar `security_invoker` na `vw_contatos_lista`.

  A coluna `descadastrado` lia `descadastros` direto. Com a view respeitando
  a policy de quem consulta, quem não tem a área `descadastros` passou a ver
  `descadastrado = false` em quem está na lista global — e aí a tela, o Excel
  e o MCP ofereceriam para abordagem alguém que pediu para sair. Isso fere
  uma regra inviolável (BIBLIA.md, seção 3).

  A troca é pela `esta_descadastrado()`, que é security definer e responde
  sim ou não sem expor a lista.

  O CORPO INTEIRO, E NÃO UM REMENDO.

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

/* Permissões de tabela, no mesmo padrão endurecido do resto do banco. */
revoke all on public.perfis from anon, authenticated;
revoke all on public.perfil_permissoes from anon, authenticated;
grant select, insert, update, delete on public.perfis to authenticated;
grant select, insert, update, delete on public.perfil_permissoes to authenticated;

/* Quem pode chamar cada função nova. `anon` nunca. */
revoke all on function public.nivel_ordem(text) from public, anon;
revoke all on function public.e_super_admin() from public, anon;
revoke all on function public.pode(text, text) from public, anon;
revoke all on function public.pode_aprovar_propostas() from public, anon;
revoke all on function public.pode_ver_cadastros() from public, anon;
revoke all on function public.esta_descadastrado(text) from public, anon;
revoke all on function public.pode_escrever_atividades() from public, anon;
revoke all on function public.pode_editar_configuracao() from public, anon;
revoke all on function public.minhas_permissoes() from public, anon;
revoke all on function public.membros_com_acesso() from public, anon;
revoke all on function public.trocar_perfil_do_membro(uuid, uuid) from public, anon;
revoke all on function public.definir_super_admin(uuid, boolean) from public, anon;

grant execute on function public.nivel_ordem(text) to authenticated;
grant execute on function public.e_super_admin() to authenticated;
grant execute on function public.pode(text, text) to authenticated;
grant execute on function public.pode_aprovar_propostas() to authenticated;
grant execute on function public.pode_ver_cadastros() to authenticated;
grant execute on function public.esta_descadastrado(text) to authenticated;
grant execute on function public.pode_escrever_atividades() to authenticated;
grant execute on function public.pode_editar_configuracao() to authenticated;
grant execute on function public.minhas_permissoes() to authenticated;
grant execute on function public.membros_com_acesso() to authenticated;
grant execute on function public.trocar_perfil_do_membro(uuid, uuid) to authenticated;
grant execute on function public.definir_super_admin(uuid, boolean) to authenticated;

/* ====================================================================== */
/* 6 · Proposta: aprovar e devolver param de olhar o papel                */
/* ====================================================================== */

/*
  Mesmo corpo de 15/10/2026 (docs/banco/manual/2026-10-15-propostas-etapa-a.sql),
  trocando `e_admin()` por `pode_aprovar_propostas()` e a mensagem junto.

  A regra da Bíblia não muda: 100% das propostas continuam passando por
  aprovação, inclusive a de quem aprova. O que muda é quem tem a chave.
*/
create or replace function public.aprovar_proposta(p_proposta uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not pode_aprovar_propostas() then
    raise exception 'Você não tem permissão para aprovar propostas.' using errcode = 'P0001';
  end if;
  perform mudar_status_proposta(p_proposta, array['aguardando_aprovacao'], 'aprovada');
  update propostas set aprovado_por = auth.uid(), aprovado_em = now() where id = p_proposta;
  perform set_config('orbita.proposta_fluxo', '', true);
end $$;

create or replace function public.devolver_proposta(p_proposta uuid, p_comentario text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not pode_aprovar_propostas() then
    raise exception 'Você não tem permissão para devolver propostas.' using errcode = 'P0001';
  end if;
  if coalesce(trim(p_comentario), '') = '' then
    raise exception 'Escreva o motivo da devolução.' using errcode = 'P0001';
  end if;
  perform mudar_status_proposta(p_proposta, array['aguardando_aprovacao'], 'rascunho');
  update propostas set comentario_aprovacao = p_comentario where id = p_proposta;
  perform set_config('orbita.proposta_fluxo', '', true);
end $$;

commit;

/* ====================================================================== */
/* 7 · Conferências                                                       */
/* ====================================================================== */

/*
  Rodar DEPOIS do commit e LER O RESULTADO. Cada consulta responde uma
  pergunta que a migration não consegue responder sozinha.
*/

-- 7.1 · Sobrou alguma policy da regra antiga? O esperado é só conexoes_mcp,
--       que não faz parte desta rodada e continua usando e_admin().
select c.relname as tabela, p.polname as policy,
       pg_get_expr(p.polqual, p.polrelid) as usando
  from pg_policy p
  join pg_class c on c.oid = p.polrelid
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and (coalesce(pg_get_expr(p.polqual, p.polrelid), '') like '%e_admin%'
     or coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '') like '%e_admin%')
 order by 1, 2;

-- 7.2 · Alguma tabela do mapa ficou SEM policy de leitura ou de escrita?
--       O esperado é nenhuma linha.
with esperadas(tabela) as (values
  ('negocios'), ('negocio_anexos'), ('negocio_cobrancas'), ('negocio_historico'),
  ('negocio_produtos'), ('negocio_valores'), ('atividades'),
  ('propostas'), ('proposta_itens'), ('proposta_cobrancas'), ('propostas_numeracao'),
  ('empresas'), ('contatos'), ('listas'), ('lista_contatos_manuais'),
  ('sequencias'), ('sequencia_passos'), ('inscricoes'), ('envios'), ('fila_itens'),
  ('fila_liberacoes'), ('motor_execucoes'), ('formularios_site'), ('descadastros'),
  ('configuracoes'), ('funis'), ('funil_etapas'), ('etapa_campos'), ('produtos'),
  ('produto_cobrancas'), ('linhas_negocio'), ('motivos_perda'), ('feriados'),
  ('contas_envio'), ('membros'), ('convites'), ('perfis'), ('perfil_permissoes')
)
select e.tabela
  from esperadas e
 where to_regclass('public.' || quote_ident(e.tabela)) is not null
   and (not exists (
   select 1 from pg_policy p join pg_class c on c.oid = p.polrelid
    where c.relname = e.tabela and p.polname = 'area_ler')
    or not exists (
   select 1 from pg_policy p join pg_class c on c.oid = p.polrelid
    where c.relname = e.tabela and p.polname = 'area_escrever'));

-- 7.3 · As views respeitam a policy de quem consulta?
--       Uma view SEM `security_invoker` roda com os direitos do dono e
--       passaria por cima de tudo que esta migration fez. O esperado é
--       nenhuma linha. Se aparecer alguma, rodar:
--         alter view public.<nome> set (security_invoker = on);
select c.relname as view_sem_security_invoker
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'v'
   and coalesce(array_to_string(c.reloptions, ','), '') not like '%security_invoker=on%'
 order by 1;

-- 7.4 · Quem ficou com qual acesso. Confira Felipe (Super Admin, Admin) e
--       João (Comercial sem prospecção, sem Super Admin).
select m.nome, m.email, m.papel as papel_antigo, m.super_admin,
       p.nome as perfil
  from public.membros m
  left join public.perfis p on p.id = m.perfil_id
 order by m.super_admin desc, m.nome;

-- 7.5 · A matriz dos três perfis, por extenso.
select p.nome as perfil, p.aprovar_propostas, pp.area, pp.nivel
  from public.perfis p
  join public.perfil_permissoes pp on pp.perfil_id = p.id
 order by p.nome, pp.area;
