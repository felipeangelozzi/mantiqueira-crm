-- Mantiqueira · 09/12/2026 · a etapa "Passada à Cromatic" vira "Ganho", e Ganho seguido de Descartada deixa de contar no placar.
-- Colar inteiro no SQL Editor do Supabase do CRM (PROD). Pode rodar de novo.
-- No fim, a conferência roda sem usuário logado e devolve null de propósito; o placar no CRM mostra os números.
begin;

update public.funil_etapas e set nome = 'Ganho'
  from public.funis f
 where f.id = e.funil_id and f.nome = 'Prospecção Instagram' and e.nome = 'Passada à Cromatic';

update public.funis
   set descricao = 'Raspar, seguir, aquecer 5 a 7 dias, direct, medir respostas, ligar. Ganho = clínica passada à Cromatic.'
 where nome = 'Prospecção Instagram';

update public.prospeccao_config
   set taxas_meta = (taxas_meta - 'Passada à Cromatic') || jsonb_build_object('Ganho', coalesce(taxas_meta -> 'Passada à Cromatic', taxas_meta -> 'Ganho', '60'::jsonb))
 where taxas_meta ? 'Passada à Cromatic';
alter table public.prospeccao_config alter column taxas_meta set default '{"Aquecendo":100,"Direct enviado":90,"Respondeu":15,"Ligação":60,"Simulação":40,"Pré-análise":60,"Demonstração":70,"Ganho":60}';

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
revoke all on function public.prospeccao_painel(date, date) from public, anon;
grant execute on function public.prospeccao_painel(date, date) to authenticated, service_role;

commit;

select e.ordem, e.nome from public.funil_etapas e join public.funis f on f.id = e.funil_id
 where f.nome = 'Prospecção Instagram' order by e.ordem;
