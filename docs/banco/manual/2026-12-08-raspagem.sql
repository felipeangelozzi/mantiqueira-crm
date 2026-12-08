-- Mantiqueira · Raspagem dentro do CRM (fase 2, 08/12/2026)
-- Pré-requisito: 6-prospeccao-instagram.sql (colunas de score na empresa e funil Prospecção Instagram).
-- Pode rodar de novo sem duplicar nada.

-- 1. Cada pedido feito ao Outscraper
create table if not exists public.raspagens (
  id uuid primary key default gen_random_uuid(),
  outscraper_id text,
  consultas text[] not null,
  limite_por_consulta integer not null default 50,
  situacao text not null default 'pendente'
    check (situacao in ('pendente', 'pronta', 'erro', 'importada')),
  erro text,
  total integer not null default 0,
  novos integer not null default 0,
  importados integer not null default 0,
  criado_por uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- 2. Cada clínica que voltou, já limpa e pontuada, à espera da importação
create table if not exists public.raspagem_itens (
  id uuid primary key default gen_random_uuid(),
  raspagem_id uuid not null references public.raspagens (id) on delete cascade,
  google_place_id text not null,
  nome text not null,
  cidade text, uf text, bairro text, endereco text, cep text,
  latitude numeric, longitude numeric,
  telefone text, whatsapp text, instagram text, site text,
  google_maps_url text, categoria_google text, segmento text,
  nota_google numeric(2,1), avaliacoes_google integer,
  score_demanda integer not null default 0,
  score_bairro integer not null default 0,
  score_contato integer not null default 0,
  score_parcial integer not null default 0,
  grupo text check (grupo is null or grupo in ('A','B','C')),
  -- novo | ja_no_crm | importado
  situacao text not null default 'novo' check (situacao in ('novo', 'ja_no_crm', 'importado')),
  empresa_id uuid references public.empresas (id) on delete set null,
  unique (raspagem_id, google_place_id)
);
create index if not exists raspagem_itens_raspagem_idx on public.raspagem_itens (raspagem_id, score_parcial desc);

alter table public.raspagens enable row level security;
alter table public.raspagem_itens enable row level security;

drop policy if exists area_ler on public.raspagens;
drop policy if exists area_escrever on public.raspagens;
create policy area_ler on public.raspagens for select to authenticated
  using ((select pode('empresas', 'visualiza')));
create policy area_escrever on public.raspagens for all to authenticated
  using ((select pode('empresas', 'edita'))) with check ((select pode('empresas', 'edita')));

drop policy if exists area_ler on public.raspagem_itens;
drop policy if exists area_escrever on public.raspagem_itens;
create policy area_ler on public.raspagem_itens for select to authenticated
  using ((select pode('empresas', 'visualiza')));
create policy area_escrever on public.raspagem_itens for all to authenticated
  using ((select pode('empresas', 'edita'))) with check ((select pode('empresas', 'edita')));

-- 3. Importar: cria a empresa e põe um negócio na etapa Raspada.
-- Roda com as permissões de quem chama (security invoker): o RLS de empresas e negócios vale igual.
-- Não duplica: empresa casa por place_id do Google e, sem ele, por Instagram.
create or replace function public.importar_raspagem(p_raspagem uuid, p_itens uuid[])
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_etapa uuid;
  v_funil uuid;
  v_item record;
  v_empresa uuid;
  v_lote text;
  v_qtd integer := 0;
begin
  if not pode('empresas', 'edita') then
    raise exception 'Sem permissão para importar empresas';
  end if;

  select et.id, et.funil_id into v_etapa, v_funil
  from funil_etapas et join funis f on f.id = et.funil_id
  where f.nome = 'Prospecção Instagram' and et.nome = 'Raspada';
  if v_etapa is null then
    raise exception 'Funil Prospecção Instagram sem a etapa Raspada';
  end if;

  v_lote := 'raspagem-' || to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD');

  for v_item in
    select * from raspagem_itens
    where raspagem_id = p_raspagem and id = any (p_itens) and situacao <> 'importado'
  loop
    select id into v_empresa from empresas where google_place_id = v_item.google_place_id;
    if v_empresa is null and v_item.instagram is not null then
      select id into v_empresa from empresas where lower(instagram) = lower(v_item.instagram) limit 1;
    end if;

    if v_empresa is null then
      insert into empresas (nome, cidade, uf, site, segmento, lote, estagio, instagram, telefone, whatsapp,
        endereco, bairro, cep, latitude, longitude, google_place_id, google_maps_url, categoria_google,
        nota_google, avaliacoes_google, fonte, raspado_em, score_demanda, score_bairro, score_contato,
        score_total, grupo, grupo_provisorio)
      values (v_item.nome, v_item.cidade, v_item.uf, v_item.site, coalesce(v_item.segmento, 'clinica_estetica'),
        v_lote, 'lead', v_item.instagram, v_item.telefone, v_item.whatsapp, v_item.endereco, v_item.bairro,
        v_item.cep, v_item.latitude, v_item.longitude, v_item.google_place_id, v_item.google_maps_url,
        v_item.categoria_google, v_item.nota_google, v_item.avaliacoes_google, 'outscraper_google_maps', now(),
        v_item.score_demanda, v_item.score_bairro, v_item.score_contato, v_item.score_parcial, v_item.grupo, true)
      returning id into v_empresa;
    else
      update empresas set
        instagram = coalesce(instagram, v_item.instagram),
        whatsapp = coalesce(whatsapp, v_item.whatsapp),
        latitude = coalesce(latitude, v_item.latitude),
        longitude = coalesce(longitude, v_item.longitude),
        google_place_id = coalesce(google_place_id, v_item.google_place_id),
        google_maps_url = coalesce(google_maps_url, v_item.google_maps_url),
        nota_google = v_item.nota_google,
        avaliacoes_google = v_item.avaliacoes_google,
        raspado_em = now()
      where id = v_empresa;
    end if;

    if not exists (select 1 from negocios where empresa_id = v_empresa and funil_id = v_funil) then
      insert into negocios (titulo, funil_id, etapa_id, empresa_id, origem)
      values (v_item.nome, v_funil, v_etapa, v_empresa, 'app');
    end if;

    update raspagem_itens set situacao = 'importado', empresa_id = v_empresa where id = v_item.id;
    v_qtd := v_qtd + 1;
  end loop;

  update raspagens set
    importados = (select count(*) from raspagem_itens where raspagem_id = p_raspagem and situacao = 'importado'),
    situacao = 'importada',
    atualizado_em = now()
  where id = p_raspagem;

  return v_qtd;
end $$;

grant execute on function public.importar_raspagem(uuid, uuid[]) to authenticated;
