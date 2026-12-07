-- Ajuste do catálogo de produtos (15/10/2026)
-- Rodar no SQL Editor do Supabase HML (uqtyqpkzcocsaaoamlhy). Pode rodar inteiro de uma vez.
-- Linhas de negócio, cobranças por produto, texto, imagem, anexo contratual e Ganho Anual Potencial

create table public.linhas_negocio (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  ordem int not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create trigger t_linhas_atualizado before update on public.linhas_negocio for each row execute function public.atualizar_atualizado_em();
insert into public.linhas_negocio (nome, ordem) values ('Consultoria',1),('Desenvolvimento',2),('SaaS',3);

alter table public.produtos
  add column linha_negocio_id uuid references public.linhas_negocio(id),
  add column texto_proposta text,
  add column incluso text[] not null default '{}',
  add column imagem_caminho text,
  add column anexo_caminho text,
  add column anexo_nome text;
comment on column public.produtos.valor_setup is 'Obsoleto desde o ajuste do catálogo: usar produto_cobrancas';
comment on column public.produtos.valor_mensal is 'Obsoleto desde o ajuste do catálogo: usar produto_cobrancas';

create table public.produto_cobrancas (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.produtos(id),
  forma text not null check (forma in ('fixo','percentual','por_unidade')),
  frequencia text not null check (frequencia in ('unica','mensal','anual')),
  valor numeric(14,4) not null default 0 check (valor >= 0),
  unidade text,
  descricao text,
  ordem int not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint produto_cobrancas_percentual_mensal check (forma <> 'percentual' or frequencia = 'mensal'),
  constraint produto_cobrancas_percentual_max check (forma <> 'percentual' or valor <= 100),
  constraint produto_cobrancas_unidade check (forma <> 'por_unidade' or length(trim(coalesce(unidade,''))) > 0)
);
create index on public.produto_cobrancas (produto_id, ordem);
create trigger t_produto_cobrancas_atualizado before update on public.produto_cobrancas for each row execute function public.atualizar_atualizado_em();

create table public.negocio_cobrancas (
  id uuid primary key default gen_random_uuid(),
  negocio_produto_id uuid not null references public.negocio_produtos(id) on delete cascade,
  produto_cobranca_id uuid references public.produto_cobrancas(id),
  forma text not null check (forma in ('fixo','percentual','por_unidade')),
  frequencia text not null check (frequencia in ('unica','mensal','anual')),
  valor numeric(14,4) not null default 0 check (valor >= 0),
  unidade text,
  descricao text,
  volume_mensal_estimado numeric(14,2) check (volume_mensal_estimado >= 0),
  quantidade numeric(14,2) check (quantidade >= 0),
  ordem int not null default 0,
  criado_em timestamptz not null default now(),
  constraint negocio_cobrancas_percentual_mensal check (forma <> 'percentual' or frequencia = 'mensal'),
  constraint negocio_cobrancas_percentual_max check (forma <> 'percentual' or valor <= 100)
);
create index on public.negocio_cobrancas (negocio_produto_id);

alter table public.negocios
  add column valor_anual numeric(14,2) not null default 0,
  add column ganho_anual_potencial numeric(14,2) not null default 0;
comment on column public.negocios.valor_setup is 'Soma das cobranças de frequência única (calculado)';
comment on column public.negocios.valor_mensal is 'Soma das cobranças mensais (calculado)';

-- Valor em R$ de uma cobrança, por ocorrência
create or replace function public.valor_cobranca(p_forma text, p_valor numeric, p_qtd_item numeric, p_volume numeric, p_quantidade numeric)
returns numeric language sql immutable as $$
  select case p_forma
    when 'fixo' then p_valor * coalesce(p_qtd_item, 1)
    when 'percentual' then p_valor / 100 * coalesce(p_volume, 0)
    when 'por_unidade' then p_valor * coalesce(p_quantidade, 0)
    else 0 end
$$;

create or replace function public.recalcular_valores_negocio(p_negocio uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v record;
begin
  select
    coalesce(sum(case when nc.frequencia='unica' then valor_cobranca(nc.forma, nc.valor, np.quantidade, nc.volume_mensal_estimado, nc.quantidade) end),0) as unica,
    coalesce(sum(case when nc.frequencia='mensal' then valor_cobranca(nc.forma, nc.valor, np.quantidade, nc.volume_mensal_estimado, nc.quantidade) end),0) as mensal,
    coalesce(sum(case when nc.frequencia='anual' then valor_cobranca(nc.forma, nc.valor, np.quantidade, nc.volume_mensal_estimado, nc.quantidade) end),0) as anual
  into v
  from negocio_produtos np join negocio_cobrancas nc on nc.negocio_produto_id = np.id
  where np.negocio_id = p_negocio;

  update negocios set
    valor_setup = round(v.unica, 2),
    valor_mensal = round(v.mensal, 2),
    valor_anual = round(v.anual, 2),
    ganho_anual_potencial = round(v.unica + 12 * v.mensal + v.anual, 2)
  where id = p_negocio
    and (valor_setup, valor_mensal, valor_anual, ganho_anual_potencial)
        is distinct from (round(v.unica,2), round(v.mensal,2), round(v.anual,2), round(v.unica + 12*v.mensal + v.anual,2));
end $$;
revoke execute on function public.recalcular_valores_negocio(uuid) from public, anon, authenticated;

-- Ao adicionar produto ao negócio: copia as cobranças ativas (substitui a cópia de preço antiga)
drop trigger if exists t_negocio_produto_preco on public.negocio_produtos;
drop function if exists public.negocio_produto_copiar_preco();

create or replace function public.negocio_produto_copiar_cobrancas()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into negocio_cobrancas (negocio_produto_id, produto_cobranca_id, forma, frequencia, valor, unidade, descricao, ordem)
  select new.id, pc.id, pc.forma, pc.frequencia, pc.valor, pc.unidade, pc.descricao, pc.ordem
  from produto_cobrancas pc where pc.produto_id = new.produto_id and pc.ativo;
  perform recalcular_valores_negocio(new.negocio_id);
  return null;
end $$;
revoke execute on function public.negocio_produto_copiar_cobrancas() from public, anon, authenticated;
create trigger t_negocio_produto_cobrancas after insert on public.negocio_produtos
for each row execute function public.negocio_produto_copiar_cobrancas();

create or replace function public.negocio_produto_recalcular()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform recalcular_valores_negocio(coalesce(new.negocio_id, old.negocio_id));
  return null;
end $$;
revoke execute on function public.negocio_produto_recalcular() from public, anon, authenticated;
create trigger t_negocio_produto_recalcular after update of quantidade or delete on public.negocio_produtos
for each row execute function public.negocio_produto_recalcular();

create or replace function public.negocio_cobranca_recalcular()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_neg uuid;
begin
  select np.negocio_id into v_neg from negocio_produtos np where np.id = coalesce(new.negocio_produto_id, old.negocio_produto_id);
  if v_neg is not null then perform recalcular_valores_negocio(v_neg); end if;
  return null;
end $$;
revoke execute on function public.negocio_cobranca_recalcular() from public, anon, authenticated;
create trigger t_negocio_cobranca_recalcular after insert or update or delete on public.negocio_cobrancas
for each row execute function public.negocio_cobranca_recalcular();

-- RLS
alter table public.linhas_negocio enable row level security;
alter table public.produto_cobrancas enable row level security;
alter table public.negocio_cobrancas enable row level security;

create policy membros_ler on public.linhas_negocio for select using ((select e_membro()));
create policy admin_inserir on public.linhas_negocio for insert with check ((select e_admin()));
create policy admin_editar on public.linhas_negocio for update using ((select e_admin())) with check ((select e_admin()));

create policy membros_ler on public.produto_cobrancas for select using ((select e_membro()));
create policy admin_inserir on public.produto_cobrancas for insert with check ((select e_admin()));
create policy admin_editar on public.produto_cobrancas for update using ((select e_admin())) with check ((select e_admin()));

create policy membros_acesso on public.negocio_cobrancas for all using ((select e_membro())) with check ((select e_membro()));

grant select, insert, update on public.linhas_negocio, public.produto_cobrancas to authenticated;
grant select, insert, update, delete on public.negocio_cobrancas to authenticated;

-- Views: acrescentar valor anual e Ganho Anual Potencial (colunas novas no fim)
create or replace view public.vw_negocios_lista with (security_invoker = on) as
select
  n.id, n.titulo, n.funil_id, f.nome as funil_nome,
  n.etapa_id, e.nome as etapa_nome, e.ordem as etapa_ordem, e.natureza,
  (e.natureza not in ('ganho','perdido','cancelado','finalizado')) as aberto,
  n.empresa_id, em.nome as empresa_nome,
  n.contato_id, trim(concat_ws(' ', c.nome, c.sobrenome)) as contato_nome, c.email as contato_email,
  n.responsavel_id, m.nome as responsavel_nome,
  n.previsao_fechamento, n.valor_setup, n.valor_mensal,
  coalesce(p.soma_setup, 0) as soma_setup, coalesce(p.soma_mensal, 0) as soma_mensal,
  coalesce(p.produtos, '') as produtos,
  coalesce(p.produto_ids, '{}') as produto_ids,
  n.motivo_perda_id, mp.nome as motivo_perda_nome, n.motivo_perda_obs,
  n.etapa_desde, (current_date - (n.etapa_desde at time zone 'America/Sao_Paulo')::date) as dias_na_etapa,
  n.fechado_em, n.criado_em, n.atualizado_em,
  t.id as proxima_tarefa_id, t.tipo as proxima_tarefa_tipo, t.titulo as proxima_tarefa_titulo, t.vence_em as proxima_tarefa_em,
  (e.natureza not in ('ganho','perdido','cancelado','finalizado') and t.id is null) as sem_tarefa,
  coalesce(v.vencidas, 0) as tarefas_vencidas,
  n.valor_anual, n.ganho_anual_potencial
from public.negocios n
join public.funis f on f.id = n.funil_id
join public.funil_etapas e on e.id = n.etapa_id
left join public.empresas em on em.id = n.empresa_id
left join public.contatos c on c.id = n.contato_id
left join public.membros m on m.user_id = n.responsavel_id
left join public.motivos_perda mp on mp.id = n.motivo_perda_id
left join lateral (
  select sum(np.valor_setup * np.quantidade) as soma_setup,
         sum(np.valor_mensal * np.quantidade) as soma_mensal,
         string_agg(pr.nome, ', ' order by pr.nome) as produtos,
         array_agg(np.produto_id) as produto_ids
  from public.negocio_produtos np join public.produtos pr on pr.id = np.produto_id
  where np.negocio_id = n.id
) p on true
left join lateral (
  select a.id, a.tipo, a.titulo, a.vence_em
  from public.atividades a
  where a.negocio_id = n.id and a.concluida = false
    and a.tipo in ('ligacao','reuniao','email','whatsapp')
    and a.vence_em >= now()
  order by a.vence_em
  limit 1
) t on true
left join lateral (
  select count(*) as vencidas
  from public.atividades a
  where a.negocio_id = n.id and a.concluida = false
    and a.tipo in ('ligacao','reuniao','email','whatsapp')
    and a.vence_em < now()
) v on true;

create or replace view public.vw_tarefas_abertas with (security_invoker = on) as
select
  a.id, a.tipo, a.titulo, a.descricao, a.vence_em,
  (a.vence_em < now()) as vencida,
  ((a.vence_em at time zone 'America/Sao_Paulo')::date = (now() at time zone 'America/Sao_Paulo')::date) as hoje,
  a.responsavel_id, m.nome as responsavel_nome,
  a.negocio_id, n.titulo as negocio_titulo,
  n.valor_setup, n.valor_mensal,
  n.funil_id, f.nome as funil_nome,
  n.etapa_id, e.nome as etapa_nome, e.natureza,
  n.empresa_id, em.nome as empresa_nome,
  n.contato_id, trim(concat_ws(' ', c.nome, c.sobrenome)) as contato_nome,
  a.criado_por, a.ocorrido_em as criado_em,
  n.ganho_anual_potencial
from public.atividades a
join public.negocios n on n.id = a.negocio_id
join public.funis f on f.id = n.funil_id
join public.funil_etapas e on e.id = n.etapa_id
left join public.membros m on m.user_id = a.responsavel_id
left join public.empresas em on em.id = n.empresa_id
left join public.contatos c on c.id = n.contato_id
where a.concluida = false
  and a.tipo in ('ligacao','reuniao','email','whatsapp')
  and e.natureza not in ('ganho','perdido','cancelado','finalizado');

-- Storage: imagens e anexos contratuais dos produtos (privado; escrita só admin)
insert into storage.buckets (id, name, public, file_size_limit)
values ('produto-arquivos', 'produto-arquivos', false, 10485760)
on conflict (id) do nothing;

create policy produto_arquivos_ler on storage.objects for select to authenticated
  using (bucket_id = 'produto-arquivos' and exists (select 1 from public.membros m where m.user_id = auth.uid()));
create policy produto_arquivos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'produto-arquivos' and exists (select 1 from public.membros m where m.user_id = auth.uid() and m.papel = 'admin'));
create policy produto_arquivos_atualizar on storage.objects for update to authenticated
  using (bucket_id = 'produto-arquivos' and exists (select 1 from public.membros m where m.user_id = auth.uid() and m.papel = 'admin'));
create policy produto_arquivos_remover on storage.objects for delete to authenticated
  using (bucket_id = 'produto-arquivos' and exists (select 1 from public.membros m where m.user_id = auth.uid() and m.papel = 'admin'));
