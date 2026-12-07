-- ADM-36 · Propostas · Etapa A (rascunho, aprovação, versões, configurações)
-- Rodar no SQL Editor do Supabase HML (uqtyqpkzcocsaaoamlhy). Pode rodar inteiro de uma vez.

-- 1. Catálogo e configurações ------------------------------------------------
alter table public.produtos add column condicoes_padrao text;
alter table public.linhas_negocio add column proximos_passos text[] not null default '{}';

create table public.configuracoes (
  chave text primary key,
  valor jsonb not null default '{}'::jsonb,
  atualizado_por uuid default auth.uid() references auth.users(id),
  atualizado_em timestamptz not null default now()
);
create trigger t_configuracoes_atualizado before update on public.configuracoes for each row execute function public.atualizar_atualizado_em();
-- Sobre a Órbita: PDF institucional A4 (caminho, nome, paginas), enviado pelo admin
insert into public.configuracoes (chave, valor) values ('sobre_orbita_pdf', '{}'::jsonb);
-- Validade padrão das propostas, em dias
insert into public.configuracoes (chave, valor) values ('proposta_validade_dias', '30'::jsonb);

-- 2. Propostas -----------------------------------------------------------------
create table public.propostas_numeracao (
  ano int primary key,
  ultimo int not null default 0
);

create table public.propostas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios(id),
  ano int not null,
  sequencial int not null,
  numero text not null,
  versao int not null default 1,
  proposta_anterior_id uuid references public.propostas(id),
  formato text not null default 'completa' check (formato in ('completa','simples')),
  status text not null default 'rascunho' check (status in ('rascunho','aguardando_aprovacao','aprovada','enviada','aceita','recusada','cancelada')),
  titulo text not null,
  cliente_nome text,
  contato_nome text,
  contato_email text,
  validade date,
  condicoes_gerais text,
  observacoes text,
  comentario_aprovacao text,
  total_unico numeric(14,2) not null default 0,
  total_mensal numeric(14,2) not null default 0,
  total_anual numeric(14,2) not null default 0,
  fap numeric(14,2) not null default 0,
  pdf_caminho text,
  criado_por uuid default auth.uid() references auth.users(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  enviado_aprovacao_em timestamptz,
  aprovado_por uuid references auth.users(id),
  aprovado_em timestamptz,
  enviado_por uuid references auth.users(id),
  enviado_em timestamptz,
  desfecho_por uuid references auth.users(id),
  desfecho_em timestamptz,
  unique (numero, versao)
);
create index on public.propostas (negocio_id);
create index on public.propostas (status);
comment on column public.propostas.fap is 'Faturamento Anual Potencial: interno, nunca aparece no PDF';
create trigger t_propostas_atualizado before update on public.propostas for each row execute function public.atualizar_atualizado_em();

create table public.proposta_itens (
  id uuid primary key default gen_random_uuid(),
  proposta_id uuid not null references public.propostas(id) on delete cascade,
  produto_id uuid references public.produtos(id),
  nome text not null,
  linha_negocio_id uuid references public.linhas_negocio(id),
  linha_nome text,
  descricao text,
  texto_proposta text,
  incluso text[] not null default '{}',
  imagem_caminho text,
  condicoes text,
  quantidade numeric(12,2) not null default 1 check (quantidade > 0),
  ordem int not null default 0
);
create index on public.proposta_itens (proposta_id, ordem);

create table public.proposta_cobrancas (
  id uuid primary key default gen_random_uuid(),
  proposta_item_id uuid not null references public.proposta_itens(id) on delete cascade,
  forma text not null check (forma in ('fixo','percentual','por_unidade')),
  frequencia text not null check (frequencia in ('unica','mensal','anual')),
  valor numeric(14,4) not null default 0 check (valor >= 0),
  unidade text,
  descricao text,
  volume_mensal_estimado numeric(14,2) check (volume_mensal_estimado >= 0),
  quantidade numeric(14,2) check (quantidade >= 0),
  ordem int not null default 0,
  constraint proposta_cobrancas_percentual_mensal check (forma <> 'percentual' or frequencia = 'mensal'),
  constraint proposta_cobrancas_percentual_max check (forma <> 'percentual' or valor <= 100)
);
create index on public.proposta_cobrancas (proposta_item_id);

-- 3. Totais da proposta (mesma regra do negócio) ---------------------------------
create or replace function public.recalcular_totais_proposta(p_proposta uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v record;
begin
  select
    coalesce(sum(case when c.frequencia='unica' then valor_cobranca(c.forma, c.valor, i.quantidade, c.volume_mensal_estimado, c.quantidade) end),0) as unica,
    coalesce(sum(case when c.frequencia='mensal' then valor_cobranca(c.forma, c.valor, i.quantidade, c.volume_mensal_estimado, c.quantidade) end),0) as mensal,
    coalesce(sum(case when c.frequencia='anual' then valor_cobranca(c.forma, c.valor, i.quantidade, c.volume_mensal_estimado, c.quantidade) end),0) as anual
  into v
  from proposta_itens i join proposta_cobrancas c on c.proposta_item_id = i.id
  where i.proposta_id = p_proposta;

  perform set_config('orbita.proposta_fluxo', '1', true);
  update propostas set
    total_unico = round(v.unica,2), total_mensal = round(v.mensal,2), total_anual = round(v.anual,2),
    fap = round(v.unica + 12*v.mensal + v.anual, 2)
  where id = p_proposta;
  perform set_config('orbita.proposta_fluxo', '', true);
end $$;
revoke execute on function public.recalcular_totais_proposta(uuid) from public, anon, authenticated;

-- 4. Trava: só rascunho é editável --------------------------------------------------
create or replace function public.proposta_validar_edicao()
returns trigger language plpgsql set search_path = public as $$
begin
  if coalesce(current_setting('orbita.proposta_fluxo', true), '') = '1' then
    return new;  -- mudança feita pelas funções do fluxo
  end if;
  if old.status <> 'rascunho' then
    raise exception 'Esta proposta não pode mais ser alterada. Para alterar, crie uma nova versão.' using errcode = 'P0001';
  end if;
  if new.status is distinct from old.status
     or new.numero is distinct from old.numero or new.versao is distinct from old.versao
     or new.negocio_id is distinct from old.negocio_id
     or new.aprovado_por is distinct from old.aprovado_por or new.aprovado_em is distinct from old.aprovado_em
     or new.total_unico is distinct from old.total_unico or new.total_mensal is distinct from old.total_mensal
     or new.total_anual is distinct from old.total_anual or new.fap is distinct from old.fap then
    raise exception 'Status, número e totais da proposta só mudam pelo fluxo.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger t_proposta_validar_edicao before update on public.propostas
for each row execute function public.proposta_validar_edicao();

create or replace function public.proposta_filho_validar()
returns trigger language plpgsql set search_path = public as $$
declare v_status text; v_proposta uuid;
begin
  if coalesce(current_setting('orbita.proposta_fluxo', true), '') = '1' then
    return coalesce(new, old);
  end if;
  if tg_table_name = 'proposta_itens' then
    v_proposta := coalesce(new.proposta_id, old.proposta_id);
  else
    select i.proposta_id into v_proposta from proposta_itens i where i.id = coalesce(new.proposta_item_id, old.proposta_item_id);
  end if;
  select status into v_status from propostas where id = v_proposta;
  if v_status is distinct from 'rascunho' then
    raise exception 'Esta proposta não pode mais ser alterada. Para alterar, crie uma nova versão.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
create trigger t_proposta_itens_validar before insert or update or delete on public.proposta_itens
for each row execute function public.proposta_filho_validar();
create trigger t_proposta_cobrancas_validar before insert or update or delete on public.proposta_cobrancas
for each row execute function public.proposta_filho_validar();

create or replace function public.proposta_filho_recalcular()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_proposta uuid;
begin
  if tg_table_name = 'proposta_itens' then
    v_proposta := coalesce(new.proposta_id, old.proposta_id);
  else
    select i.proposta_id into v_proposta from proposta_itens i where i.id = coalesce(new.proposta_item_id, old.proposta_item_id);
  end if;
  if v_proposta is not null then perform recalcular_totais_proposta(v_proposta); end if;
  return null;
end $$;
revoke execute on function public.proposta_filho_recalcular() from public, anon, authenticated;
create trigger t_proposta_itens_recalcular after update of quantidade or delete on public.proposta_itens
for each row execute function public.proposta_filho_recalcular();
create trigger t_proposta_cobrancas_recalcular after insert or update or delete on public.proposta_cobrancas
for each row execute function public.proposta_filho_recalcular();

-- 5. Funções do fluxo ------------------------------------------------------------
create or replace function public.proxima_numeracao_proposta(out p_ano int, out p_seq int)
language plpgsql security definer set search_path = public as $$
begin
  p_ano := extract(year from (now() at time zone 'America/Sao_Paulo'))::int;
  insert into propostas_numeracao (ano, ultimo) values (p_ano, 1)
  on conflict (ano) do update set ultimo = propostas_numeracao.ultimo + 1
  returning ultimo into p_seq;
end $$;
revoke execute on function public.proxima_numeracao_proposta() from public, anon, authenticated;

create or replace function public.criar_proposta(p_negocio uuid, p_formato text default 'completa')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_neg record; v_id uuid; v_ano int; v_seq int; v_validade int; v_item uuid; r record;
begin
  if not e_membro() then raise exception 'Sem permissão.' using errcode = 'P0001'; end if;
  select n.*, e.nome as empresa_nome, trim(concat_ws(' ', c.nome, c.sobrenome)) as contato_nome_completo, c.email as contato_email_
  into v_neg
  from negocios n left join empresas e on e.id = n.empresa_id left join contatos c on c.id = n.contato_id
  where n.id = p_negocio;
  if v_neg.id is null then raise exception 'Negócio não encontrado.' using errcode = 'P0001'; end if;
  if not exists (select 1 from negocio_produtos where negocio_id = p_negocio) then
    raise exception 'Adicione produtos ao negócio antes de gerar a proposta.' using errcode = 'P0001';
  end if;

  select * into v_ano, v_seq from proxima_numeracao_proposta();
  select coalesce((valor #>> '{}')::int, 30) into v_validade from configuracoes where chave = 'proposta_validade_dias';

  perform set_config('orbita.proposta_fluxo', '1', true);
  insert into propostas (negocio_id, ano, sequencial, numero, versao, formato, titulo, cliente_nome, contato_nome, contato_email, validade)
  values (p_negocio, v_ano, v_seq, v_ano || '-' || lpad(v_seq::text, 3, '0'), 1, coalesce(p_formato,'completa'),
          v_neg.titulo, coalesce(v_neg.empresa_nome, v_neg.contato_nome_completo), v_neg.contato_nome_completo, v_neg.contato_email_,
          current_date + coalesce(v_validade, 30))
  returning id into v_id;

  for r in
    select np.id as np_id, np.quantidade, p.id as produto_id, p.nome, p.descricao, p.texto_proposta, p.incluso, p.imagem_caminho,
           p.condicoes_padrao, l.id as linha_id, l.nome as linha_nome, row_number() over (order by p.ordem, p.nome) as ordem
    from negocio_produtos np join produtos p on p.id = np.produto_id left join linhas_negocio l on l.id = p.linha_negocio_id
    where np.negocio_id = p_negocio
  loop
    insert into proposta_itens (proposta_id, produto_id, nome, linha_negocio_id, linha_nome, descricao, texto_proposta, incluso, imagem_caminho, condicoes, quantidade, ordem)
    values (v_id, r.produto_id, r.nome, r.linha_id, r.linha_nome, r.descricao, r.texto_proposta, r.incluso, r.imagem_caminho, r.condicoes_padrao, r.quantidade, r.ordem)
    returning id into v_item;
    insert into proposta_cobrancas (proposta_item_id, forma, frequencia, valor, unidade, descricao, volume_mensal_estimado, quantidade, ordem)
    select v_item, nc.forma, nc.frequencia, nc.valor, nc.unidade, nc.descricao, nc.volume_mensal_estimado, nc.quantidade, nc.ordem
    from negocio_cobrancas nc where nc.negocio_produto_id = r.np_id;
  end loop;

  perform recalcular_totais_proposta(v_id);
  perform set_config('orbita.proposta_fluxo', '', true);
  return v_id;
end $$;

create or replace function public.nova_versao_proposta(p_proposta uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_old propostas; v_id uuid; v_item uuid; r record;
begin
  if not e_membro() then raise exception 'Sem permissão.' using errcode = 'P0001'; end if;
  select * into v_old from propostas where id = p_proposta;
  if v_old.id is null then raise exception 'Proposta não encontrada.' using errcode = 'P0001'; end if;
  if v_old.status not in ('aprovada','enviada','recusada') then
    raise exception 'Só é possível criar nova versão de proposta aprovada, enviada ou recusada.' using errcode = 'P0001';
  end if;
  if exists (select 1 from propostas where numero = v_old.numero and versao > v_old.versao) then
    raise exception 'Já existe uma versão mais nova desta proposta.' using errcode = 'P0001';
  end if;

  perform set_config('orbita.proposta_fluxo', '1', true);
  insert into propostas (negocio_id, ano, sequencial, numero, versao, proposta_anterior_id, formato, titulo, cliente_nome, contato_nome, contato_email, validade, condicoes_gerais, observacoes)
  values (v_old.negocio_id, v_old.ano, v_old.sequencial, v_old.numero, v_old.versao + 1, v_old.id, v_old.formato, v_old.titulo,
          v_old.cliente_nome, v_old.contato_nome, v_old.contato_email, greatest(v_old.validade, current_date + 30), v_old.condicoes_gerais, v_old.observacoes)
  returning id into v_id;

  for r in select * from proposta_itens where proposta_id = v_old.id order by ordem loop
    insert into proposta_itens (proposta_id, produto_id, nome, linha_negocio_id, linha_nome, descricao, texto_proposta, incluso, imagem_caminho, condicoes, quantidade, ordem)
    values (v_id, r.produto_id, r.nome, r.linha_negocio_id, r.linha_nome, r.descricao, r.texto_proposta, r.incluso, r.imagem_caminho, r.condicoes, r.quantidade, r.ordem)
    returning id into v_item;
    insert into proposta_cobrancas (proposta_item_id, forma, frequencia, valor, unidade, descricao, volume_mensal_estimado, quantidade, ordem)
    select v_item, c.forma, c.frequencia, c.valor, c.unidade, c.descricao, c.volume_mensal_estimado, c.quantidade, c.ordem
    from proposta_cobrancas c where c.proposta_item_id = r.id;
  end loop;

  perform recalcular_totais_proposta(v_id);
  perform set_config('orbita.proposta_fluxo', '', true);
  return v_id;
end $$;

create or replace function public.mudar_status_proposta(p_proposta uuid, p_de text[], p_para text)
returns void language plpgsql security definer set search_path = public as $$
declare v_status text;
begin
  select status into v_status from propostas where id = p_proposta for update;
  if v_status is null then raise exception 'Proposta não encontrada.' using errcode = 'P0001'; end if;
  if not (v_status = any(p_de)) then
    raise exception 'Ação não permitida para uma proposta com status "%".', v_status using errcode = 'P0001';
  end if;
  perform set_config('orbita.proposta_fluxo', '1', true);
  update propostas set status = p_para where id = p_proposta;
end $$;
revoke execute on function public.mudar_status_proposta(uuid, text[], text) from public, anon, authenticated;

create or replace function public.enviar_proposta_para_aprovacao(p_proposta uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not e_membro() then raise exception 'Sem permissão.' using errcode = 'P0001'; end if;
  if not exists (select 1 from proposta_itens where proposta_id = p_proposta) then
    raise exception 'A proposta precisa ter pelo menos um produto.' using errcode = 'P0001';
  end if;
  perform mudar_status_proposta(p_proposta, array['rascunho'], 'aguardando_aprovacao');
  update propostas set enviado_aprovacao_em = now(), comentario_aprovacao = null where id = p_proposta;
  perform set_config('orbita.proposta_fluxo', '', true);
end $$;

create or replace function public.aprovar_proposta(p_proposta uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not e_admin() then raise exception 'Só um admin pode aprovar propostas.' using errcode = 'P0001'; end if;
  perform mudar_status_proposta(p_proposta, array['aguardando_aprovacao'], 'aprovada');
  update propostas set aprovado_por = auth.uid(), aprovado_em = now() where id = p_proposta;
  perform set_config('orbita.proposta_fluxo', '', true);
end $$;

create or replace function public.devolver_proposta(p_proposta uuid, p_comentario text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not e_admin() then raise exception 'Só um admin pode devolver propostas.' using errcode = 'P0001'; end if;
  if coalesce(trim(p_comentario), '') = '' then raise exception 'Escreva o motivo da devolução.' using errcode = 'P0001'; end if;
  perform mudar_status_proposta(p_proposta, array['aguardando_aprovacao'], 'rascunho');
  update propostas set comentario_aprovacao = p_comentario where id = p_proposta;
  perform set_config('orbita.proposta_fluxo', '', true);
end $$;

create or replace function public.marcar_proposta_enviada(p_proposta uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not e_membro() then raise exception 'Sem permissão.' using errcode = 'P0001'; end if;
  perform mudar_status_proposta(p_proposta, array['aprovada'], 'enviada');
  update propostas set enviado_por = auth.uid(), enviado_em = now() where id = p_proposta;
  perform set_config('orbita.proposta_fluxo', '', true);
end $$;

create or replace function public.registrar_aceite_proposta(p_proposta uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_neg uuid; v_funil uuid; v_etapa uuid;
begin
  if not e_membro() then raise exception 'Sem permissão.' using errcode = 'P0001'; end if;
  select p.negocio_id, n.funil_id into v_neg, v_funil from propostas p join negocios n on n.id = p.negocio_id where p.id = p_proposta;
  select id into v_etapa from funil_etapas where funil_id = v_funil and natureza = 'ganho' and ativa order by ordem limit 1;
  if v_etapa is null then raise exception 'O funil deste negócio não tem etapa de Ganho ativa.' using errcode = 'P0001'; end if;
  perform mudar_status_proposta(p_proposta, array['enviada'], 'aceita');
  update propostas set desfecho_por = auth.uid(), desfecho_em = now() where id = p_proposta;
  perform set_config('orbita.proposta_fluxo', '', true);
  update negocios set etapa_id = v_etapa where id = v_neg;
end $$;

create or replace function public.registrar_recusa_proposta(p_proposta uuid, p_mover_para_perdido boolean default false, p_motivo uuid default null, p_obs text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_neg uuid; v_funil uuid; v_etapa uuid;
begin
  if not e_membro() then raise exception 'Sem permissão.' using errcode = 'P0001'; end if;
  select p.negocio_id, n.funil_id into v_neg, v_funil from propostas p join negocios n on n.id = p.negocio_id where p.id = p_proposta;
  perform mudar_status_proposta(p_proposta, array['enviada'], 'recusada');
  update propostas set desfecho_por = auth.uid(), desfecho_em = now() where id = p_proposta;
  perform set_config('orbita.proposta_fluxo', '', true);
  if p_mover_para_perdido then
    select id into v_etapa from funil_etapas where funil_id = v_funil and natureza = 'perdido' and ativa order by ordem limit 1;
    if v_etapa is null then raise exception 'O funil deste negócio não tem etapa de Perdido ativa.' using errcode = 'P0001'; end if;
    update negocios set etapa_id = v_etapa, motivo_perda_id = p_motivo, motivo_perda_obs = p_obs where id = v_neg;
  end if;
end $$;

create or replace function public.cancelar_proposta(p_proposta uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not e_membro() then raise exception 'Sem permissão.' using errcode = 'P0001'; end if;
  perform mudar_status_proposta(p_proposta, array['rascunho','aguardando_aprovacao','aprovada','enviada'], 'cancelada');
  perform set_config('orbita.proposta_fluxo', '', true);
end $$;

revoke execute on function public.criar_proposta(uuid, text), public.nova_versao_proposta(uuid),
  public.enviar_proposta_para_aprovacao(uuid), public.aprovar_proposta(uuid), public.devolver_proposta(uuid, text),
  public.marcar_proposta_enviada(uuid), public.registrar_aceite_proposta(uuid),
  public.registrar_recusa_proposta(uuid, boolean, uuid, text), public.cancelar_proposta(uuid) from public, anon;
grant execute on function public.criar_proposta(uuid, text), public.nova_versao_proposta(uuid),
  public.enviar_proposta_para_aprovacao(uuid), public.aprovar_proposta(uuid), public.devolver_proposta(uuid, text),
  public.marcar_proposta_enviada(uuid), public.registrar_aceite_proposta(uuid),
  public.registrar_recusa_proposta(uuid, boolean, uuid, text), public.cancelar_proposta(uuid) to authenticated;

-- 6. RLS -------------------------------------------------------------------------
alter table public.configuracoes enable row level security;
alter table public.propostas_numeracao enable row level security;
alter table public.propostas enable row level security;
alter table public.proposta_itens enable row level security;
alter table public.proposta_cobrancas enable row level security;

create policy membros_ler on public.configuracoes for select using ((select e_membro()));
create policy admin_editar on public.configuracoes for update using ((select e_admin())) with check ((select e_admin()));

create policy membros_ler on public.propostas for select using ((select e_membro()));
create policy membros_editar on public.propostas for update using ((select e_membro())) with check ((select e_membro()));
-- criação só pelas funções; sem exclusão

create policy membros_acesso on public.proposta_itens for all using ((select e_membro())) with check ((select e_membro()));
create policy membros_acesso on public.proposta_cobrancas for all using ((select e_membro())) with check ((select e_membro()));

grant select, update on public.configuracoes to authenticated;
grant select, update on public.propostas to authenticated;
grant select, insert, update, delete on public.proposta_itens, public.proposta_cobrancas to authenticated;

-- 7. View da lista ----------------------------------------------------------------
create view public.vw_propostas_lista with (security_invoker = on) as
select
  p.id, p.numero, p.versao, p.numero || ' · v' || p.versao as numero_versao,
  p.formato, p.status, p.titulo, p.cliente_nome, p.contato_nome, p.validade,
  (p.validade < current_date and p.status in ('aprovada','enviada')) as vencida,
  p.total_unico, p.total_mensal, p.total_anual, p.fap,
  p.negocio_id, n.titulo as negocio_titulo, n.empresa_id, n.contato_id,
  p.criado_por, mc.nome as criado_por_nome, p.criado_em,
  p.enviado_aprovacao_em, p.aprovado_por, ma.nome as aprovado_por_nome, p.aprovado_em,
  p.enviado_em, p.desfecho_em, p.comentario_aprovacao,
  (select count(*) from proposta_itens i where i.proposta_id = p.id) as qtd_itens,
  not exists (select 1 from propostas p2 where p2.numero = p.numero and p2.versao > p.versao) as versao_atual
from public.propostas p
join public.negocios n on n.id = p.negocio_id
left join public.membros mc on mc.user_id = p.criado_por
left join public.membros ma on ma.user_id = p.aprovado_por;
grant select on public.vw_propostas_lista to authenticated;

-- 8. Storage: PDF institucional e PDFs gerados -----------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proposta-arquivos', 'proposta-arquivos', false, 20971520, array['application/pdf'])
on conflict (id) do nothing;

create policy proposta_arquivos_ler on storage.objects for select to authenticated
  using (bucket_id = 'proposta-arquivos' and exists (select 1 from public.membros m where m.user_id = auth.uid()));
create policy proposta_arquivos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'proposta-arquivos' and exists (select 1 from public.membros m where m.user_id = auth.uid())
              and (name not like 'institucional/%' or exists (select 1 from public.membros m where m.user_id = auth.uid() and m.papel = 'admin')));
create policy proposta_arquivos_atualizar on storage.objects for update to authenticated
  using (bucket_id = 'proposta-arquivos' and exists (select 1 from public.membros m where m.user_id = auth.uid() and m.papel = 'admin'));
create policy proposta_arquivos_remover on storage.objects for delete to authenticated
  using (bucket_id = 'proposta-arquivos' and exists (select 1 from public.membros m where m.user_id = auth.uid() and m.papel = 'admin'));
