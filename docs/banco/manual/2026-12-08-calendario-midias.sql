-- Mantiqueira · Calendário de mídias (08/12/2026)
-- Discovery: docs/discovery/calendario-midias.md
--
-- Cria a área "Mídias" na matriz de perfis, os cadastros do calendário
-- (canais, pilares e ritmo por formato), as pautas e as regras no banco:
-- gatilho da pauta, rodízio de pilares, ritmo da semana e o planejamento
-- automático de um período. Tela e MCP chamam as mesmas funções.
--
-- Pode rodar de novo sem duplicar nada. Não apaga dados.

begin;

-- 1. Nova área "midias" na matriz de perfis ---------------------------------
alter table public.perfil_permissoes drop constraint if exists perfil_permissoes_area_check;
alter table public.perfil_permissoes add constraint perfil_permissoes_area_check CHECK (area = ANY (ARRAY[
  'hoje','negocios','tarefas','propostas','empresas','contatos','listas','sequencias',
  'formularios','descadastros','configuracoes','midias']::text[]));

-- Quem edita Configurações começa editando Mídias; os outros perfis, sem acesso.
insert into public.perfil_permissoes (perfil_id, area, nivel)
select pp.perfil_id, 'midias', pp.nivel
  from public.perfil_permissoes pp
 where pp.area = 'configuracoes'
on conflict (perfil_id, area) do nothing;

CREATE OR REPLACE FUNCTION public.minhas_permissoes()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with areas(area) as (
    values ('hoje'), ('negocios'), ('tarefas'), ('propostas'), ('empresas'),
           ('contatos'), ('listas'), ('sequencias'), ('formularios'),
           ('descadastros'), ('configuracoes'), ('midias')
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
        'areas', (select json_object_agg(a.area, 'sem_acesso') from areas a),
        'funis', '[]'::json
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
        ),
        'funis', coalesce((
          select json_agg(json_build_object(
                   'id', f.id,
                   'nome', f.nome,
                   'nivel', public.nivel_no_funil(f.id),
                   'so_proprios_negocios', f.so_proprios_negocios
                 ) order by f.ordem, f.nome)
            from public.funis f
           where f.ativo
             and public.nivel_no_funil(f.id) <> 'sem_acesso'
        ), '[]'::json)
      )
  end;
$function$;

-- 2. Cadastros do calendário ------------------------------------------------
create table if not exists public.midia_canais (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cor text not null default '#4B4A8F',
  ordem integer not null default 100,
  ativo boolean not null default true,
  -- Itens do "antes de publicar" deste canal, na ordem.
  checklist text[] not null default '{}',
  -- Ordem dos pilares nos formatos que seguem rodízio (ex.: carrossel).
  rotacao_pilares uuid[] not null default '{}',
  criado_por uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  constraint midia_canais_nome_nao_vazio check (length(trim(nome)) > 0),
  constraint midia_canais_cor check (cor ~ '^#[0-9A-Fa-f]{6}$')
);
create unique index if not exists midia_canais_nome_unico on public.midia_canais (lower(trim(nome)));

create table if not exists public.midia_pilares (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  -- A pergunta da clínica que o pilar responde.
  pergunta text,
  cor text not null default '#F4A259',
  -- Peso no mês, em %. Serve de referência para o mix; não trava nada.
  peso integer check (peso is null or (peso between 0 and 100)),
  ordem integer not null default 100,
  ativo boolean not null default true,
  criado_por uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  constraint midia_pilares_nome_nao_vazio check (length(trim(nome)) > 0),
  constraint midia_pilares_cor check (cor ~ '^#[0-9A-Fa-f]{6}$')
);
create unique index if not exists midia_pilares_nome_unico on public.midia_pilares (lower(trim(nome)));

-- Ritmo de cada formato num canal: quantas por semana, em que dias e horário.
create table if not exists public.midia_metas (
  id uuid primary key default gen_random_uuid(),
  canal_id uuid not null references public.midia_canais (id) on delete cascade,
  formato text not null check (formato in ('carrossel','story','post','reels','video')),
  por_semana integer not null check (por_semana between 1 and 21),
  -- Dias da semana para o planejamento automático (1 = segunda ... 7 = domingo).
  dias_semana integer[] not null default '{}'
    check (dias_semana <@ array[1,2,3,4,5,6,7]),
  hora time not null default '11:30',
  segue_rotacao boolean not null default false,
  ativo boolean not null default true,
  unique (canal_id, formato)
);

-- 3. Pautas -----------------------------------------------------------------
create table if not exists public.midia_pautas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  canal_id uuid not null references public.midia_canais (id),
  pilar_id uuid references public.midia_pilares (id),
  formato text not null check (formato in ('carrossel','story','post','reels','video')),
  etapa text not null default 'ideia'
    check (etapa in ('ideia','roteiro','design','revisao','agendado','publicado')),
  publicar_em timestamptz,
  responsavel_id uuid default auth.uid() references public.membros (user_id),
  roteiro text,
  legenda text,
  link_arquivos text,
  link_publicado text,
  checklist_feito text[] not null default '{}',
  -- Números do post, preenchidos à mão depois de publicado.
  alcance integer check (alcance is null or alcance >= 0),
  salvamentos integer check (salvamentos is null or salvamentos >= 0),
  compartilhamentos integer check (compartilhamentos is null or compartilhamentos >= 0),
  comentarios integer check (comentarios is null or comentarios >= 0),
  curtidas integer check (curtidas is null or curtidas >= 0),
  conversas integer check (conversas is null or conversas >= 0),
  seguidores integer check (seguidores is null or seguidores >= 0),
  metricas_em timestamptz,
  publicado_em timestamptz,
  ativo boolean not null default true,
  criado_via text not null default 'app' check (criado_via in ('app','claude')),
  atualizado_via text not null default 'app' check (atualizado_via in ('app','claude')),
  criado_por uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.midia_pautas add column if not exists atualizado_via text not null default 'app' check (atualizado_via in ('app','claude'));
create index if not exists midia_pautas_publicar_idx on public.midia_pautas (canal_id, publicar_em) where ativo;
create index if not exists midia_pautas_etapa_idx on public.midia_pautas (etapa) where ativo;

-- 4. Regras da pauta (valem para a tela e para o MCP) -----------------------
create or replace function public.midia_pauta_preparar()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  new.titulo := trim(coalesce(new.titulo, ''));
  if new.titulo = '' then
    raise exception 'Dê um título à pauta.' using errcode = 'P0001';
  end if;

  if tg_op = 'INSERT' or new.canal_id is distinct from old.canal_id then
    if not exists (select 1 from midia_canais where id = new.canal_id and ativo) then
      raise exception 'Canal inválido ou inativo.' using errcode = 'P0001';
    end if;
  end if;

  if new.pilar_id is not null and (tg_op = 'INSERT' or new.pilar_id is distinct from old.pilar_id) then
    if not exists (select 1 from midia_pilares where id = new.pilar_id and ativo) then
      raise exception 'Pilar inválido ou inativo.' using errcode = 'P0001';
    end if;
  end if;

  if new.etapa in ('agendado','publicado') and new.publicar_em is null then
    raise exception 'Informe a data de publicação antes de mover para %.',
      case new.etapa when 'agendado' then 'Agendado' else 'Publicado' end
      using errcode = 'P0001';
  end if;

  if new.etapa = 'publicado' then
    if tg_op = 'INSERT' or old.etapa is distinct from 'publicado' then
      new.publicado_em := coalesce(new.publicado_em, now());
    end if;
  else
    new.publicado_em := null;
  end if;

  if tg_op = 'UPDATE' and (
       new.alcance is distinct from old.alcance or new.salvamentos is distinct from old.salvamentos
    or new.compartilhamentos is distinct from old.compartilhamentos or new.comentarios is distinct from old.comentarios
    or new.curtidas is distinct from old.curtidas or new.conversas is distinct from old.conversas
    or new.seguidores is distinct from old.seguidores) then
    new.metricas_em := now();
  end if;

  new.link_arquivos := nullif(trim(coalesce(new.link_arquivos, '')), '');
  new.link_publicado := nullif(trim(coalesce(new.link_publicado, '')), '');

  if tg_op = 'INSERT' then
    new.criado_via := case when public.conexao_mcp_valida() then 'claude' else 'app' end;
    new.atualizado_via := new.criado_via;
    new.criado_por := coalesce(new.criado_por, auth.uid());
    new.responsavel_id := coalesce(new.responsavel_id, auth.uid());
  else
    new.criado_via := old.criado_via;
    new.atualizado_via := case when public.conexao_mcp_valida() then 'claude' else 'app' end;
    new.criado_por := old.criado_por;
    new.criado_em := old.criado_em;
  end if;
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists t_midia_pauta_preparar on public.midia_pautas;
create trigger t_midia_pauta_preparar before insert or update on public.midia_pautas
  for each row execute function public.midia_pauta_preparar();

create or replace function public.midia_cadastro_preparar()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  new.nome := trim(new.nome);
  return new;
end $$;

drop trigger if exists t_midia_canais_preparar on public.midia_canais;
create trigger t_midia_canais_preparar before insert or update on public.midia_canais
  for each row execute function public.midia_cadastro_preparar();
drop trigger if exists t_midia_pilares_preparar on public.midia_pilares;
create trigger t_midia_pilares_preparar before insert or update on public.midia_pilares
  for each row execute function public.midia_cadastro_preparar();

-- 5. RLS: a área Mídias decide. Nada é excluído, só inativado. -----------------
alter table public.midia_canais enable row level security;
alter table public.midia_pilares enable row level security;
alter table public.midia_metas enable row level security;
alter table public.midia_pautas enable row level security;

do $$
declare t text;
begin
  foreach t in array array['midia_canais','midia_pilares','midia_metas','midia_pautas'] loop
    execute format('drop policy if exists area_ler on public.%I', t);
    execute format('drop policy if exists area_inserir on public.%I', t);
    execute format('drop policy if exists area_alterar on public.%I', t);
    execute format('create policy area_ler on public.%I for select to authenticated using ((select pode(''midias'', ''visualiza'')))', t);
    execute format('create policy area_inserir on public.%I for insert to authenticated with check ((select pode(''midias'', ''edita'')))', t);
    execute format('create policy area_alterar on public.%I for update to authenticated using ((select pode(''midias'', ''edita''))) with check ((select pode(''midias'', ''edita'')))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
  end loop;
end $$;

-- 6. Rodízio de pilares -----------------------------------------------------
-- O par (anterior, atual) é válido quando aparece em sequência no rodízio, de forma circular.
create or replace function public.midia_par_valido(p_rotacao uuid[], p_anterior uuid, p_atual uuid)
returns boolean language sql immutable set search_path to '' as $$
  select case
    when p_anterior is null or p_atual is null or coalesce(cardinality(p_rotacao), 0) < 2 then true
    else exists (
      select 1 from generate_subscripts(p_rotacao, 1) i
       where p_rotacao[i] = p_anterior
         and p_rotacao[(i % cardinality(p_rotacao)) + 1] = p_atual)
  end
$$;

-- O pilar que vem depois do último já planejado (antes de p_antes) no canal.
create or replace function public.midia_proximo_pilar(p_canal uuid, p_antes timestamptz default null)
returns uuid language plpgsql volatile security invoker set search_path to 'public' as $$
declare
  v_rot uuid[];
  v_n int;
  v_ultimo uuid;
  v_penultimo uuid;
  v_pos int;
begin
  select array(select r.x from unnest(c.rotacao_pilares) with ordinality as r(x, pos)
                join midia_pilares p on p.id = r.x and p.ativo
               order by r.pos)
    into v_rot
    from midia_canais c where c.id = p_canal;
  v_n := coalesce(cardinality(v_rot), 0);
  if v_n = 0 then return null; end if;

  select (array_agg(pa.pilar_id order by pa.publicar_em desc))[1],
         (array_agg(pa.pilar_id order by pa.publicar_em desc))[2]
    into v_ultimo, v_penultimo
    from (select pa.pilar_id, pa.publicar_em
            from midia_pautas pa
            join midia_metas m on m.canal_id = pa.canal_id and m.formato = pa.formato and m.segue_rotacao
           where pa.canal_id = p_canal and pa.ativo and pa.pilar_id is not null
             and pa.publicar_em is not null
             and (p_antes is null or pa.publicar_em < p_antes)
           order by pa.publicar_em desc
           limit 2) pa;

  if v_ultimo is null then return v_rot[1]; end if;

  -- Com pilar repetido no rodízio, o penúltimo desempata a posição.
  select i into v_pos from generate_subscripts(v_rot, 1) i
   where v_rot[i] = v_ultimo
     and (v_penultimo is null or v_rot[case when i = 1 then v_n else i - 1 end] = v_penultimo)
   order by i limit 1;
  if v_pos is null then
    select i into v_pos from generate_subscripts(v_rot, 1) i where v_rot[i] = v_ultimo order by i limit 1;
  end if;
  if v_pos is null then return v_rot[1]; end if;
  return v_rot[(v_pos % v_n) + 1];
end $$;

-- 7. Visão das pautas -------------------------------------------------------
drop view if exists public.vw_midia_pautas;
create view public.vw_midia_pautas with (security_invoker = on) as
with base as (
  select pa.*,
         c.nome as canal_nome, c.cor as canal_cor, c.checklist as canal_checklist, c.rotacao_pilares,
         pi.nome as pilar_nome, pi.cor as pilar_cor,
         coalesce(mb.nome, mb.email) as responsavel_nome,
         (pa.publicar_em at time zone 'America/Sao_Paulo')::date as dia,
         coalesce(m.segue_rotacao, false) as segue_rotacao
    from public.midia_pautas pa
    join public.midia_canais c on c.id = pa.canal_id
    left join public.midia_pilares pi on pi.id = pa.pilar_id
    left join public.membros mb on mb.user_id = pa.responsavel_id
    left join public.midia_metas m on m.canal_id = pa.canal_id and m.formato = pa.formato
), rodizio as (
  select b.id,
         lag(b.pilar_id) over (partition by b.canal_id order by b.publicar_em, b.criado_em) as pilar_anterior
    from base b
   where b.ativo and b.segue_rotacao and b.publicar_em is not null and b.pilar_id is not null
)
select b.id, b.titulo, b.canal_id, b.canal_nome, b.canal_cor,
       b.pilar_id, b.pilar_nome, b.pilar_cor, b.formato, b.etapa,
       b.publicar_em, b.dia,
       (b.dia - ((extract(isodow from b.dia)::int) - 1))::date as semana,
       b.responsavel_id, b.responsavel_nome,
       b.roteiro, b.legenda, b.link_arquivos, b.link_publicado,
       b.checklist_feito,
       coalesce(cardinality(b.canal_checklist), 0) as checklist_total,
       (select count(*)::int from unnest(b.canal_checklist) i where i = any (b.checklist_feito)) as checklist_ok,
       b.alcance, b.salvamentos, b.compartilhamentos, b.comentarios, b.curtidas, b.conversas,
       b.seguidores, b.metricas_em, b.publicado_em, b.ativo, b.criado_via, b.atualizado_via, b.criado_por,
       b.criado_em, b.atualizado_em,
       (b.ativo and b.publicar_em is not null and b.publicar_em < now()
         and b.etapa <> 'publicado') as atrasada,
       (r.id is not null and not public.midia_par_valido(b.rotacao_pilares, r.pilar_anterior, b.pilar_id)) as fora_do_rodizio,
       r.pilar_anterior
  from base b
  left join rodizio r on r.id = b.id;

grant select on public.vw_midia_pautas to authenticated;

-- 8. Ritmo por semana -------------------------------------------------------
-- Para cada canal ativo, formato com meta e semana do período: meta, previstas e publicadas.
create or replace function public.midia_ritmo(p_inicio date, p_fim date)
returns table (canal_id uuid, canal_nome text, formato text, semana date,
               meta integer, previstas integer, publicadas integer, falta integer)
language sql stable security invoker set search_path to 'public' as $$
  with semanas as (
    select generate_series(
             (p_inicio - (extract(isodow from p_inicio)::int - 1))::date,
             p_fim, interval '7 days')::date as semana
  )
  select c.id, c.nome, m.formato, s.semana, m.por_semana,
         count(pa.id)::int as previstas,
         count(pa.id) filter (where pa.etapa = 'publicado')::int as publicadas,
         greatest(m.por_semana - count(pa.id)::int, 0) as falta
    from midia_metas m
    join midia_canais c on c.id = m.canal_id and c.ativo
    cross join semanas s
    left join midia_pautas pa
      on pa.canal_id = m.canal_id and pa.formato = m.formato and pa.ativo
     and (pa.publicar_em at time zone 'America/Sao_Paulo')::date between s.semana and s.semana + 6
   where m.ativo
   group by c.id, c.nome, c.ordem, m.formato, m.por_semana, s.semana
   order by s.semana, c.ordem, c.nome, m.formato
$$;
grant execute on function public.midia_ritmo(date, date) to authenticated;

-- 9. Planejar um período ----------------------------------------------------
-- Cria pautas em Ideia nos dias do ritmo de cada formato, sem duplicar o dia.
-- Formato que segue rodízio já nasce com o pilar da vez. Feriado não é pulado:
-- o perfil publica em qualquer dia. Com p_simular, só conta o que criaria.
drop function if exists public.midia_planejar(uuid, date, date);
create or replace function public.midia_planejar(p_canal uuid, p_inicio date, p_fim date, p_simular boolean default false)
returns integer language plpgsql security invoker set search_path to 'public' as $$
declare
  v_dia date;
  v_meta record;
  v_quando timestamptz;
  v_pilar uuid;
  v_nome_pilar text;
  v_qtd integer := 0;
  v_rotulo text;
begin
  if not pode('midias', 'edita') then
    raise exception 'Seu perfil não edita Mídias.' using errcode = '42501';
  end if;
  if p_inicio is null or p_fim is null or p_fim < p_inicio then
    raise exception 'Informe um período válido.' using errcode = 'P0001';
  end if;
  if p_fim - p_inicio > 92 then
    raise exception 'Planeje no máximo 3 meses de cada vez.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from midia_canais where id = p_canal and ativo) then
    raise exception 'Canal inválido ou inativo.' using errcode = 'P0001';
  end if;

  for v_dia in select d::date from generate_series(p_inicio, p_fim, interval '1 day') d loop
    for v_meta in
      select * from midia_metas m
       where m.canal_id = p_canal and m.ativo
         and extract(isodow from v_dia)::int = any (m.dias_semana)
       order by m.segue_rotacao desc, m.formato
    loop
      continue when exists (
        select 1 from midia_pautas pa
         where pa.canal_id = p_canal and pa.formato = v_meta.formato and pa.ativo
           and (pa.publicar_em at time zone 'America/Sao_Paulo')::date = v_dia);

      if p_simular then
        v_qtd := v_qtd + 1;
        continue;
      end if;
      v_quando := (v_dia + v_meta.hora) at time zone 'America/Sao_Paulo';
      v_pilar := case when v_meta.segue_rotacao then midia_proximo_pilar(p_canal, v_quando) end;
      select nome into v_nome_pilar from midia_pilares where id = v_pilar;
      v_rotulo := case v_meta.formato when 'carrossel' then 'Carrossel' when 'story' then 'Story'
                    when 'post' then 'Post' when 'reels' then 'Reels' else 'Vídeo' end;

      insert into midia_pautas (titulo, canal_id, pilar_id, formato, etapa, publicar_em)
      values (v_rotulo || ' · ' || coalesce(v_nome_pilar, to_char(v_dia, 'DD/MM')),
              p_canal, v_pilar, v_meta.formato, 'ideia', v_quando);
      v_qtd := v_qtd + 1;
    end loop;
  end loop;
  return v_qtd;
end $$;
grant execute on function public.midia_planejar(uuid, date, date, boolean) to authenticated;
grant execute on function public.midia_proximo_pilar(uuid, timestamptz) to authenticated;
grant execute on function public.midia_par_valido(uuid[], uuid, uuid) to authenticated;

-- 10. Valores iniciais, do Manual de Publicação do Instagram -----------------
insert into public.midia_pilares (nome, pergunta, cor, peso, ordem)
select v.nome, v.pergunta, v.cor, v.peso, v.ordem
  from (values
    ('Quanto cobrar',   'Meu preço cobre os custos?',              '#F4A259', 35, 10),
    ('Qual tecnologia', 'Que equipamento faz sentido para mim?',   '#8B8AD6', 25, 20),
    ('Quanto rende',    'Isso se paga?',                           '#5FB49C', 25, 30),
    ('Como financiar',  'Como eu pago?',                           '#C2559B', 15, 40)
  ) v(nome, pergunta, cor, peso, ordem)
 where not exists (select 1 from public.midia_pilares p where lower(p.nome) = lower(v.nome));

insert into public.midia_canais (nome, cor, ordem, checklist, rotacao_pilares)
select 'Instagram', '#C2559B', 10,
       array[
         'Responde uma pergunta de um dos pilares',
         'Capa em Noite, conteúdo em Névoa, rodapé com @ e numeração',
         'Números marcados como exemplo, sem promessa',
         'Sem Cromatic, sem nomes de produto, sem cidade',
         'Último slide com convite para o direct',
         'Legenda com gancho, convite e 3 a 5 hashtags',
         'Localização marcada no post',
         'Texto revisado (acentos, cifrões, números)'
       ],
       array(
         select p.id from unnest(array['Quanto cobrar','Qual tecnologia','Quanto rende',
                                       'Quanto cobrar','Como financiar','Qual tecnologia'])
                      with ordinality as r(nome, pos)
           join public.midia_pilares p on lower(p.nome) = lower(r.nome)
          order by r.pos)
 where not exists (select 1 from public.midia_canais where lower(nome) = 'instagram');

insert into public.midia_metas (canal_id, formato, por_semana, dias_semana, hora, segue_rotacao)
select c.id, v.formato, v.por_semana, v.dias, '11:30'::time, v.rodizio
  from public.midia_canais c
 cross join (values
   ('carrossel', 2, array[1,4], true),
   ('story',     4, array[1,2,3,5], false)
 ) v(formato, por_semana, dias, rodizio)
 where lower(c.nome) = 'instagram'
on conflict (canal_id, formato) do nothing;

commit;

-- Conferência: deve listar o Instagram, 4 pilares e 2 metas.
select c.nome as canal, cardinality(c.rotacao_pilares) as rodizio,
       (select count(*) from public.midia_pilares) as pilares,
       (select count(*) from public.midia_metas where canal_id = c.id) as metas
  from public.midia_canais c;
