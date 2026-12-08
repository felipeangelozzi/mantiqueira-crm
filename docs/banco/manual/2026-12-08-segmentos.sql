-- Mantiqueira · Mais de um segmento por clínica (fase 2, 08/12/2026)
-- A clínica passa a ter uma lista de segmentos (segmentos). O segmento antigo
-- continua existindo e vira o principal (o primeiro da lista), para o que já
-- lê só ele (importação da raspagem, exportações antigas).
-- Pode rodar de novo.

begin;

-- 1. A lista, com os mesmos valores aceitos no segmento
alter table public.empresas add column if not exists segmentos text[] not null default '{}'::text[];

alter table public.empresas drop constraint if exists empresas_segmentos_check;
alter table public.empresas add constraint empresas_segmentos_check check (segmentos <@ array[
  'clinica_estetica','harmonizacao','depilacao_laser','estetica_corporal','micropigmentacao',
  'dermatologia','spa','outro',
  'industria','distribuidora','marca_com_revenda','revenda_cliente'
]::text[]);

create index if not exists empresas_segmentos_idx on public.empresas using gin (segmentos);

-- 2. Quem já tinha segmento passa a tê-lo na lista
update public.empresas
   set segmentos = array[segmento]
 where segmento is not null and cardinality(segmentos) = 0;

-- 3. Os dois andam juntos: segmento = o primeiro da lista. Quem grava só o
--    segmento (raspagem, conector antigo) troca a lista inteira por ele.
create or replace function public.sincronizar_segmentos()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  if tg_op = 'UPDATE'
     and new.segmento is distinct from old.segmento
     and new.segmentos is not distinct from old.segmentos then
    new.segmentos := case when new.segmento is null then '{}'::text[] else array[new.segmento] end;
  elsif coalesce(cardinality(new.segmentos), 0) = 0 then
    new.segmentos := case when new.segmento is null then '{}'::text[] else array[new.segmento] end;
  else
    new.segmento := new.segmentos[1];
  end if;
  return new;
end;
$$;

drop trigger if exists t_sincronizar_segmentos on public.empresas;
create trigger t_sincronizar_segmentos
  before insert or update of segmento, segmentos on public.empresas
  for each row execute function public.sincronizar_segmentos();

-- 4. A lista de empresas mostra todos os segmentos (coluna nova no fim)
-- 2. Lista de empresas com score, grupo, Instagram e WhatsApp (sai o score molPay)

create or replace view public.vw_empresas_lista with (security_invoker=on) as
 SELECT id,
    nome,
    cnpj,
    cidade,
    uf,
    site,
    segmento,
    lote,
    "substring"(lote, '^Lote [0-9]+'::text) AS lote_grupo,
    score_total,
    grupo,
    instagram,
    whatsapp,
    faixa_faturamento,
    estagio,
    descricao,
    criado_em,
    atualizado_em,
    (( SELECT count(*) AS count
           FROM contatos c
          WHERE (c.empresa_id = e.id)))::integer AS qtd_contatos,
    ( SELECT max(a.ocorrido_em) AS max
           FROM atividades a
          WHERE (a.empresa_id = e.id)) AS ultima_atividade_em,
    logo_path,
    segmentos
   FROM empresas e;
grant select on public.vw_empresas_lista to authenticated, service_role;

-- 5. Lista de prospecção pega a clínica por qualquer um dos segmentos
CREATE OR REPLACE FUNCTION public.lista_membros(p_lista uuid)
 RETURNS TABLE(contato_id uuid, origem text)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with l as (select * from public.listas where id = p_lista),
  manual as (select m.contato_id, m.tipo from public.lista_contatos_manuais m where m.lista_id = p_lista),
  filtro as (
    select c.id
    from public.contatos c
    left join public.empresas e on e.id = c.empresa_id
    cross join l
    where not l.teste
      -- Sem critério nenhum, ninguém entra pelo filtro.
      and (cardinality(l.segmentos) > 0
        or cardinality(l.lotes) > 0
        or cardinality(l.qualidades) > 0
        or l.score_minimo is not null)
      and c.email is not null
      and c.descadastrado_em is null
      and (cardinality(l.segmentos) = 0 or e.segmentos && l.segmentos)
      and (cardinality(l.lotes) = 0 or e.lote = any(l.lotes))
      and (cardinality(l.qualidades) = 0 or c.qualidade_email = any(l.qualidades))
      and (l.score_minimo is null or e.score_total >= l.score_minimo)
  )
  select f.id, 'filtro'::text from filtro f
   where not exists (select 1 from manual m where m.contato_id = f.id)
  union all
  select m.contato_id, 'manual'::text from manual m where m.tipo = 'incluido';
$function$;

commit;
