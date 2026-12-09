-- Mantiqueira · Placar de prospecção (09/12/2026), inspirado no Receita Previsível.
-- Colar inteiro no SQL Editor do Supabase do CRM (PROD). Pode rodar de novo sem duplicar nem apagar dados.
-- Tela: /negocios/prospeccao. Permissão: a mesma da área Negócios (ver = visualiza, mexer em meta e ajustes = edita).
-- A atividade é contada pelo movimento do card no funil "Prospecção Instagram" (negocio_historico):
-- um movimento conta para toda etapa que ele cruzou (Raspada -> Direct enviado conta como seguida e como direct).
-- 09/12 (correção): card movido por engano e trazido de volta deixa de contar.
-- 09/12 (correção 2): a função passou a security definer para não estourar o tempo do banco.
begin;

-- 1. Ajustes do placar (uma linha só)
create table if not exists public.prospeccao_config (
  id smallint primary key default 1 check (id = 1),
  etapa_qualificada text not null default 'Pré-análise',
  inicio_conta date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  rampa_seguidas integer[] not null default '{25,25,40,40,60,60,80,100}',
  teto_directs integer not null default 40 check (teto_directs between 1 and 500),
  corte_bloqueio_pct integer not null default 50 check (corte_bloqueio_pct between 0 and 100),
  dias_bloqueio integer not null default 3 check (dias_bloqueio between 0 and 30),
  dias_prospeccao integer[] not null default '{1,2,3,4,5}',
  taxas_meta jsonb not null default '{"Aquecendo":100,"Direct enviado":90,"Respondeu":15,"Ligação":60,"Simulação":40,"Pré-análise":60,"Demonstração":70,"Ganho":60}',
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid()
);
insert into public.prospeccao_config (id) values (1) on conflict (id) do nothing;

-- 2. Meta do mês (clínicas passadas à Cromatic)
create table if not exists public.prospeccao_metas (
  mes date primary key check (extract(day from mes) = 1),
  passadas integer not null check (passadas between 0 and 1000),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid()
);

-- 3. Dias em que o Instagram bloqueou (cortam a meta de seguidas por alguns dias)
create table if not exists public.prospeccao_bloqueios (
  id uuid primary key default gen_random_uuid(),
  dia date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  obs text,
  por uuid default auth.uid(),
  em timestamptz not null default now()
);
create index if not exists prospeccao_bloqueios_dia_idx on public.prospeccao_bloqueios (dia desc);

do $$
declare t text;
begin
  foreach t in array array['prospeccao_config','prospeccao_metas','prospeccao_bloqueios'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists area_ler on public.%I', t);
    execute format('drop policy if exists area_inserir on public.%I', t);
    execute format('drop policy if exists area_alterar on public.%I', t);
    execute format('drop policy if exists area_apagar on public.%I', t);
    execute format('create policy area_ler on public.%I for select to authenticated using ((select public.pode(''negocios'', ''visualiza'')))', t);
    execute format('create policy area_inserir on public.%I for insert to authenticated with check ((select public.pode(''negocios'', ''edita'')))', t);
    execute format('create policy area_alterar on public.%I for update to authenticated using ((select public.pode(''negocios'', ''edita''))) with check ((select public.pode(''negocios'', ''edita'')))', t);
    execute format('create policy area_apagar on public.%I for delete to authenticated using ((select public.pode(''negocios'', ''edita'')))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- 4. Números do painel num período (dias em São Paulo). Roda com a permissão de quem chama (RLS vale).
create or replace function public.prospeccao_painel(p_inicio date, p_fim date)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
-- Security definer: devolve só contagens, para quem vê a área Negócios. Antes era
-- security invoker, e o RLS linha a linha do histórico estourava o tempo do banco.
with f as (
  select id from public.funis where nome = 'Prospecção Instagram'
),
et as (
  select e.id, e.nome, e.ordem, e.natureza, e.dias_limite
  from public.funil_etapas e
  join f on f.id = e.funil_id
),
hist as materialized (
  select h.negocio_id, h.em, h.etapa_de, h.etapa_para
  from public.negocio_historico h
  where h.etapa_para in (select id from et)
),
h as materialized (
  -- Todo o histórico do funil: a passagem só vale se não foi desfeita depois.
  select h.negocio_id,
         h.em,
         coalesce(de.ordem, 0) as ordem_de,
         coalesce(de.natureza = 'perdido', false) as de_perdido,
         coalesce(de.natureza = 'ganho', false) as de_ganho,
         -- De onde veio o movimento que levou o card à etapa de origem deste.
         lag(coalesce(de.ordem, 0)) over (partition by h.negocio_id order by h.em) as entrou_de,
         para.ordem as ordem_para,
         para.natureza as natureza_para
  from hist h
  join et para on para.id = h.etapa_para
  left join et de on de.id = h.etapa_de
),
cruzamentos as (
  -- Saldo por negócio e etapa: +1 a cada vez que o card cruzou a etapa para a frente,
  -- -1 a cada vez que voltou para antes dela (mover por engano e desfazer zera).
  -- Ir para Descartada não desfaz nada, a não ser vindo direto do Ganho (engano);
  -- sair de Descartada não conta de novo.
  select h.negocio_id, et.ordem,
         sum(case when h.natureza_para <> 'perdido' and et.ordem > h.ordem_de and et.ordem <= h.ordem_para
                  then 1 else -1 end) as saldo,
         max(h.em) filter (where h.natureza_para <> 'perdido' and et.ordem > h.ordem_de and et.ordem <= h.ordem_para) as ultima
  from h
  join et on et.natureza <> 'perdido'
         and (
           -- ida
           (h.natureza_para <> 'perdido' and et.ordem > h.ordem_de and et.ordem <= h.ordem_para)
           -- volta para uma etapa anterior
           or (h.natureza_para <> 'perdido' and not h.de_perdido
               and et.ordem > h.ordem_para and et.ordem <= h.ordem_de)
           -- Ganho seguido de Descartada: foi engano, desfaz o pulo que levou ao Ganho
           or (h.natureza_para = 'perdido' and h.de_ganho
               and et.ordem > coalesce(h.entrou_de, 0) and et.ordem <= h.ordem_de)
         )
  group by h.negocio_id, et.ordem
),
passagens as (
  select (c.ultima at time zone 'America/Sao_Paulo')::date as dia, c.ordem, count(*)::int as qtd
  from cruzamentos c
  where c.saldo > 0
    and c.ultima >= (p_inicio::timestamp at time zone 'America/Sao_Paulo')
    and c.ultima <  ((p_fim + 1)::timestamp at time zone 'America/Sao_Paulo')
  group by 1, 2
),
estoque as (
  select et.ordem,
         count(n.id)::int as total,
         count(n.id) filter (where et.dias_limite is not null
                               and n.etapa_desde < now() - make_interval(days => et.dias_limite))::int as atrasados,
         count(n.id) filter (where n.etapa_desde <= now() - interval '5 days')::int as ha_5_dias,
         count(n.id) filter (where em.grupo = 'A')::int as grupo_a,
         count(n.id) filter (where em.grupo = 'B')::int as grupo_b
  from et
  left join public.negocios n on n.etapa_id = et.id
  left join public.empresas em on em.id = n.empresa_id
  where et.natureza not in ('ganho', 'perdido')
  group by et.ordem
),
mov as (
  select h.etapa_para, h.em,
         lead(h.em) over (partition by h.negocio_id order by h.em) as saiu
  from hist h
),
tempos as (
  select et.ordem,
         round((avg(extract(epoch from (m.saiu - m.em))) / 86400.0)::numeric, 1) as dias,
         count(*)::int as amostra
  from mov m
  join et on et.id = m.etapa_para
  where m.saiu >= (p_inicio::timestamp at time zone 'America/Sao_Paulo')
    and m.saiu <  ((p_fim + 1)::timestamp at time zone 'America/Sao_Paulo')
  group by et.ordem
),
descartes as (
  select coalesce(mp.nome, 'Sem motivo') as motivo, count(*)::int as qtd
  from public.negocios n
  join et on et.id = n.etapa_id and et.natureza = 'perdido'
  left join public.motivos_perda mp on mp.id = n.motivo_perda_id
  where coalesce(n.fechado_em, n.etapa_desde) >= (p_inicio::timestamp at time zone 'America/Sao_Paulo')
    and coalesce(n.fechado_em, n.etapa_desde) <  ((p_fim + 1)::timestamp at time zone 'America/Sao_Paulo')
  group by 1
)
select case when not public.pode('negocios', 'visualiza') then null else jsonb_build_object(
  'funilId', (select id from f limit 1),
  'etapas', (select coalesce(jsonb_agg(jsonb_build_object(
                 'id', id, 'nome', nome, 'ordem', ordem, 'natureza', natureza, 'diasLimite', dias_limite)
                 order by ordem), '[]'::jsonb) from et),
  'passagens', (select coalesce(jsonb_agg(jsonb_build_object('dia', dia, 'ordem', ordem, 'qtd', qtd)
                 order by dia, ordem), '[]'::jsonb) from passagens),
  'estoque', (select coalesce(jsonb_agg(jsonb_build_object(
                 'ordem', ordem, 'total', total, 'atrasados', atrasados, 'ha5Dias', ha_5_dias,
                 'grupoA', grupo_a, 'grupoB', grupo_b) order by ordem), '[]'::jsonb) from estoque),
  'tempos', (select coalesce(jsonb_agg(jsonb_build_object('ordem', ordem, 'dias', dias, 'amostra', amostra)
                 order by ordem), '[]'::jsonb) from tempos),
  'descartes', (select coalesce(jsonb_agg(jsonb_build_object('motivo', motivo, 'qtd', qtd)
                 order by qtd desc), '[]'::jsonb) from descartes)
) end;
$function$;

revoke all on function public.prospeccao_painel(date, date) from public, anon;
grant execute on function public.prospeccao_painel(date, date) to authenticated, service_role;

commit;

-- Conferência: deve trazer as 11 etapas e os números dos últimos 30 dias
select public.prospeccao_painel(((now() at time zone 'America/Sao_Paulo')::date - 29), (now() at time zone 'America/Sao_Paulo')::date) -> 'estoque' as estoque;
