-- ADM-38 · Google Tarefas. Aplicado no HML em 30/11/2026 (SQL Editor + grants pelo Claude).
-- No PROD: rodar inteiro, depois as permissões do fim. Ver docs/discovery/google-tarefas.md.


begin;

-- 1. Conta: por enquanto, o mesmo login Google do Gmail (decisão do Felipe, 30/11/2026).
alter table public.contas_envio
  add column if not exists escopos text[] not null default '{}',
  add column if not exists tarefas_ativo boolean not null default false,
  add column if not exists tarefas_lista_id text,
  add column if not exists tarefas_lido_em timestamptz,
  add column if not exists tarefas_sincronizado_em timestamptz,
  add column if not exists tarefas_erro text;

alter table public.pedidos_conexao_gmail
  add column if not exists incluir_tarefas boolean not null default false;

-- 2. Por onde a tarefa foi concluída (histórico "via Claude" / "via Google Tarefas").
alter table public.atividades
  add column if not exists concluida_via text
  check (concluida_via in ('app','claude','google_tarefas'));

update public.atividades set concluida_via = coalesce(origem, 'app')
 where concluida and concluida_via is null;

create or replace function public.atividade_preparar()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
declare v_neg record;
begin
  -- tipo válido: registros do sistema ou um tipo de tarefa cadastrado (ativo, quando é novo ou mudou)
  if new.tipo not in ('resposta','formulario','nota','tarefa') then
    if tg_op = 'INSERT' or new.tipo is distinct from old.tipo then
      if not exists (select 1 from tarefa_tipos where chave = new.tipo and ativo) then
        raise exception 'Tipo de tarefa inválido ou inativo: %', new.tipo using errcode = 'P0001';
      end if;
    end if;
  end if;
  -- herda empresa e contato do negócio, para a linha do tempo da empresa
  if new.negocio_id is not null and (new.empresa_id is null or new.contato_id is null) then
    select n.empresa_id, n.contato_id into v_neg from negocios n where n.id = new.negocio_id;
    new.empresa_id := coalesce(new.empresa_id, v_neg.empresa_id);
    new.contato_id := coalesce(new.contato_id, v_neg.contato_id);
  end if;
  -- tarefa de negócio precisa de data e hora
  if new.negocio_id is not null and e_tipo_tarefa(new.tipo) and new.vence_em is null and not new.concluida then
    raise exception 'Informe a data e a hora da tarefa.' using errcode = 'P0001';
  end if;
  -- conclusão (ADM-38: guarda por onde foi concluída)
  if new.concluida and (tg_op = 'INSERT' or not old.concluida) then
    new.concluida_em := coalesce(new.concluida_em, now());
    new.concluida_via := coalesce(new.concluida_via, origem_requisicao());
  elsif not new.concluida then
    new.concluida_em := null;
    new.concluida_via := null;
  end if;
  if tg_op = 'INSERT' and new.responsavel_id is null and new.negocio_id is not null then
    new.responsavel_id := auth.uid();
  end if;
  if tg_op = 'INSERT' and new.criado_por is null then
    new.criado_por := auth.uid();
  end if;
  return new;
end $function$;

-- 3. Vínculo tarefa do Órbita ↔ tarefa do Google.
--    Sem FK para atividades: tarefa excluída ainda precisa ser apagada no Google.
create table if not exists public.atividade_google_tarefa (
  atividade_id uuid primary key,
  conta_id uuid not null references public.contas_envio(id) on delete cascade,
  google_tarefa_id text,
  sincronizado_em timestamptz,
  erro text,
  erro_em timestamptz
);
create unique index if not exists atividade_google_tarefa_google_uk
  on public.atividade_google_tarefa (conta_id, google_tarefa_id) where google_tarefa_id is not null;

-- 4. Fila: uma linha por tarefa; o motor lê o estado atual e decide.
create table if not exists public.google_tarefas_fila (
  atividade_id uuid primary key,
  criado_em timestamptz not null default now(),
  tentativas int not null default 0,
  ultimo_erro text
);

alter table public.atividade_google_tarefa enable row level security;
alter table public.google_tarefas_fila enable row level security;

drop policy if exists proprio_ler on public.atividade_google_tarefa;
create policy proprio_ler on public.atividade_google_tarefa for select to authenticated
  using (exists (select 1 from public.contas_envio c where c.id = conta_id and c.user_id = auth.uid()));
drop policy if exists proprio_ler on public.google_tarefas_fila;
create policy proprio_ler on public.google_tarefas_fila for select to authenticated
  using (exists (select 1 from public.atividades a where a.id = atividade_id and a.responsavel_id = auth.uid()));

revoke all on public.atividade_google_tarefa, public.google_tarefas_fila from anon;
revoke insert, update, delete, truncate on public.atividade_google_tarefa, public.google_tarefas_fila from authenticated;

-- 5. Conta conectada ao Google Tarefas de um usuário.
create or replace function public.google_tarefas_conta_do_usuario(p_user uuid)
 returns uuid language sql stable security definer set search_path to ''
as $$
  select c.id from public.contas_envio c
   where c.user_id = p_user and c.ativa and c.tarefas_ativo and c.vault_secret_id is not null
   order by c.criado_em limit 1;
$$;

-- 6. Gatilho: enfileira o que mudou numa tarefa.
create or replace function public.google_tarefas_enfileirar()
 returns trigger language plpgsql security definer set search_path to 'public'
as $$
declare v_relevante boolean;
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from atividade_google_tarefa where atividade_id = old.id) then
      insert into google_tarefas_fila (atividade_id) values (old.id)
      on conflict (atividade_id) do update set criado_em = now(), tentativas = 0, ultimo_erro = null;
    end if;
    return old;
  end if;

  if not e_tipo_tarefa(new.tipo) and (tg_op = 'INSERT' or not e_tipo_tarefa(old.tipo)) then
    return new;
  end if;

  if tg_op = 'INSERT' then
    v_relevante := google_tarefas_conta_do_usuario(new.responsavel_id) is not null;
  else
    v_relevante := (new.titulo, new.vence_em, new.concluida, new.responsavel_id, new.tipo, new.negocio_id, new.empresa_id)
                   is distinct from
                   (old.titulo, old.vence_em, old.concluida, old.responsavel_id, old.tipo, old.negocio_id, old.empresa_id);
    -- concluída pelo próprio Google: não precisa avisar o Google de volta
    if v_relevante and new.concluida and not old.concluida and new.concluida_via = 'google_tarefas'
       and (new.titulo, new.vence_em, new.responsavel_id, new.tipo) is not distinct from
           (old.titulo, old.vence_em, old.responsavel_id, old.tipo) then
      v_relevante := false;
    end if;
    v_relevante := v_relevante and (
      google_tarefas_conta_do_usuario(new.responsavel_id) is not null
      or exists (select 1 from atividade_google_tarefa where atividade_id = new.id));
  end if;

  if v_relevante then
    insert into google_tarefas_fila (atividade_id) values (new.id)
    on conflict (atividade_id) do update set criado_em = now(), tentativas = 0, ultimo_erro = null;
  end if;
  return new;
end $$;

drop trigger if exists t_google_tarefas_enfileirar on public.atividades;
create trigger t_google_tarefas_enfileirar
  after insert or update or delete on public.atividades
  for each row execute function public.google_tarefas_enfileirar();

-- 7. Ligar e desligar.
create or replace function public.google_tarefas_ativar(p_user uuid, p_escopos text[])
 returns int language plpgsql security definer set search_path to 'public'
as $$
declare v_conta uuid; v_n int;
begin
  if not ('https://www.googleapis.com/auth/tasks' = any (p_escopos)) then
    raise exception 'A permissão do Google Tarefas não foi concedida.' using errcode = 'P0001';
  end if;
  update contas_envio set escopos = p_escopos, tarefas_ativo = true, tarefas_erro = null
   where user_id = p_user and ativa
   returning id into v_conta;
  if v_conta is null then
    raise exception 'Conta Google não encontrada para este usuário.' using errcode = 'P0001';
  end if;
  -- carga inicial: todas as abertas, inclusive vencidas e sem data (decisão do Felipe)
  insert into google_tarefas_fila (atividade_id)
  select a.id from atividades a
   where a.responsavel_id = p_user and not a.concluida and e_tipo_tarefa(a.tipo)
  on conflict (atividade_id) do update set criado_em = now(), tentativas = 0, ultimo_erro = null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

create or replace function public.google_tarefas_desativar()
 returns void language plpgsql security definer set search_path to 'public'
as $$
begin
  if auth.uid() is null then raise exception 'Sem sessão.' using errcode = 'P0001'; end if;
  update contas_envio set tarefas_ativo = false, tarefas_erro = null where user_id = auth.uid();
  delete from google_tarefas_fila f using atividades a
   where a.id = f.atividade_id and a.responsavel_id = auth.uid();
end $$;

-- 8. O que o motor precisa fazer agora.
create or replace function public.google_tarefas_proximos(p_limite int default 50)
 returns setof jsonb language plpgsql security definer set search_path to 'public'
as $$
declare r record; v_alvo uuid; v_acao text;
begin
  for r in
    select f.atividade_id, a.id as existe, a.tipo, a.titulo, a.vence_em, a.concluida,
           a.concluida_em, a.responsavel_id, a.negocio_id, a.empresa_id,
           m.conta_id as conta_vinculo, m.google_tarefa_id,
           t.nome as tipo_nome, n.titulo as negocio_titulo, e.nome as empresa_nome
      from google_tarefas_fila f
      left join atividades a on a.id = f.atividade_id
      left join atividade_google_tarefa m on m.atividade_id = f.atividade_id
      left join tarefa_tipos t on t.chave = a.tipo
      left join negocios n on n.id = a.negocio_id
      left join empresas e on e.id = a.empresa_id
     where f.tentativas < 5
     order by f.criado_em
     limit p_limite
  loop
    v_alvo := case when r.existe is not null and e_tipo_tarefa(r.tipo)
                   then google_tarefas_conta_do_usuario(r.responsavel_id) end;

    if v_alvo is null then
      v_acao := case when r.google_tarefa_id is not null then 'apagar' else 'descartar' end;
    elsif r.conta_vinculo is not null and r.conta_vinculo <> v_alvo and r.google_tarefa_id is not null then
      v_acao := 'mover';
    elsif r.google_tarefa_id is null then
      v_acao := case when r.concluida then 'descartar' else 'criar' end;
    else
      v_acao := 'atualizar';
    end if;

    return next jsonb_build_object(
      'atividade_id', r.atividade_id,
      'acao', v_acao,
      'conta_id', coalesce(v_alvo, r.conta_vinculo),
      'conta_anterior', case when v_acao in ('apagar','mover') then r.conta_vinculo end,
      'google_tarefa_id', r.google_tarefa_id,
      'titulo', r.titulo,
      'tipo', r.tipo_nome,
      'horario', case when r.vence_em is not null
                      then to_char(r.vence_em at time zone 'America/Sao_Paulo', 'HH24"h"MI') end,
      'data', case when r.vence_em is not null
                   then to_char((r.vence_em at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD') end,
      'negocio_id', r.negocio_id,
      'negocio', r.negocio_titulo,
      'empresa_id', r.empresa_id,
      'empresa', r.empresa_nome,
      'concluida', coalesce(r.concluida, false),
      'concluida_em', r.concluida_em
    );
  end loop;
end $$;

-- 9. Resultado de cada item.
create or replace function public.google_tarefas_registrar(
  p_atividade uuid, p_conta uuid, p_acao text, p_google_id text default null, p_erro text default null)
 returns void language plpgsql security definer set search_path to 'public'
as $$
begin
  if p_erro is not null then
    update google_tarefas_fila set tentativas = tentativas + 1, ultimo_erro = left(p_erro, 500)
     where atividade_id = p_atividade;
    insert into atividade_google_tarefa (atividade_id, conta_id, erro, erro_em)
    values (p_atividade, p_conta, left(p_erro, 500), now())
    on conflict (atividade_id) do update set erro = excluded.erro, erro_em = now();
    return;
  end if;

  if p_acao = 'apagar' then
    delete from atividade_google_tarefa where atividade_id = p_atividade;
  elsif p_acao in ('criar','atualizar','mover') then
    insert into atividade_google_tarefa (atividade_id, conta_id, google_tarefa_id, sincronizado_em)
    values (p_atividade, p_conta, p_google_id, now())
    on conflict (atividade_id) do update
      set conta_id = excluded.conta_id, google_tarefa_id = excluded.google_tarefa_id,
          sincronizado_em = now(), erro = null, erro_em = null;
  end if;
  delete from google_tarefas_fila where atividade_id = p_atividade;
end $$;

-- 10. Volta: concluída no Google conclui no Órbita.
create or replace function public.concluir_tarefa_google(p_conta uuid, p_google_id text, p_concluida_em timestamptz)
 returns boolean language plpgsql security definer set search_path to 'public'
as $$
declare v_atividade uuid;
begin
  select atividade_id into v_atividade from atividade_google_tarefa
   where conta_id = p_conta and google_tarefa_id = p_google_id;
  if v_atividade is null then return false; end if;
  update atividades
     set concluida = true, concluida_em = coalesce(p_concluida_em, now()), concluida_via = 'google_tarefas'
   where id = v_atividade and not concluida;
  return found;
end $$;

-- 11. Estado da leitura e lista perdida.
create or replace function public.google_tarefas_marcar(
  p_conta uuid, p_lista_id text default null, p_lido_em timestamptz default null, p_erro text default null)
 returns void language sql security definer set search_path to 'public'
as $$
  update contas_envio
     set tarefas_lista_id = coalesce(p_lista_id, tarefas_lista_id),
         tarefas_lido_em = coalesce(p_lido_em, tarefas_lido_em),
         tarefas_sincronizado_em = case when p_erro is null then now() else tarefas_sincronizado_em end,
         tarefas_erro = p_erro
   where id = p_conta;
$$;

create or replace function public.google_tarefas_lista_perdida(p_conta uuid)
 returns void language plpgsql security definer set search_path to 'public'
as $$
declare v_user uuid;
begin
  update contas_envio set tarefas_lista_id = null, tarefas_lido_em = null where id = p_conta returning user_id into v_user;
  delete from atividade_google_tarefa where conta_id = p_conta;
  insert into google_tarefas_fila (atividade_id)
  select a.id from atividades a where a.responsavel_id = v_user and not a.concluida and e_tipo_tarefa(a.tipo)
  on conflict (atividade_id) do update set criado_em = now(), tentativas = 0, ultimo_erro = null;
end $$;

revoke all on function public.google_tarefas_conta_do_usuario(uuid), public.google_tarefas_ativar(uuid, text[]),
  public.google_tarefas_proximos(int), public.google_tarefas_registrar(uuid, uuid, text, text, text),
  public.concluir_tarefa_google(uuid, text, timestamptz), public.google_tarefas_marcar(uuid, text, timestamptz, text),
  public.google_tarefas_lista_perdida(uuid), public.google_tarefas_enfileirar()
  from public, anon, authenticated;
grant execute on function public.google_tarefas_conta_do_usuario(uuid), public.google_tarefas_ativar(uuid, text[]),
  public.google_tarefas_proximos(int), public.google_tarefas_registrar(uuid, uuid, text, text, text),
  public.concluir_tarefa_google(uuid, text, timestamptz), public.google_tarefas_marcar(uuid, text, timestamptz, text),
  public.google_tarefas_lista_perdida(uuid)
  to service_role;
revoke all on function public.google_tarefas_desativar() from public, anon;
grant execute on function public.google_tarefas_desativar() to authenticated;

-- 12. Visões para a tela e para o MCP (respeitam o RLS de quem pergunta).
create or replace view public.vw_google_tarefas_status with (security_invoker = true) as
select
  c.id as conta_id,
  c.email,
  (c.tarefas_ativo and c.ativa and c.vault_secret_id is not null) as conectado,
  ('https://www.googleapis.com/auth/tasks' = any (c.escopos)) as tem_permissao,
  c.tarefas_lista_id is not null as lista_criada,
  c.tarefas_sincronizado_em as ultima_sincronizacao,
  c.tarefas_erro as erro,
  (select count(*) from public.atividade_google_tarefa m where m.conta_id = c.id and m.google_tarefa_id is not null) as sincronizadas,
  (select count(*) from public.atividade_google_tarefa m where m.conta_id = c.id and m.erro is not null) as com_erro,
  (select count(*) from public.google_tarefas_fila f join public.atividades a on a.id = f.atividade_id
     where a.responsavel_id = c.user_id) as pendentes,
  (select count(*) from public.atividades a where a.responsavel_id = c.user_id and not a.concluida
     and public.e_tipo_tarefa(a.tipo)) as abertas,
  (select count(*) from public.atividades a where a.responsavel_id = c.user_id and not a.concluida
     and public.e_tipo_tarefa(a.tipo) and a.vence_em < now()) as abertas_vencidas
from public.contas_envio c
where c.user_id = auth.uid();

create or replace view public.vw_atividade_google with (security_invoker = true) as
select m.atividade_id, (m.google_tarefa_id is not null) as sincronizada, m.sincronizado_em, m.erro, m.erro_em
from public.atividade_google_tarefa m;

create or replace view public.vw_pontualidade_tarefas with (security_invoker = true) as
select
  date_trunc('month', a.vence_em at time zone 'America/Sao_Paulo')::date as mes,
  a.responsavel_id,
  count(*) as venceram,
  count(*) filter (where a.concluida
    and (a.concluida_em at time zone 'America/Sao_Paulo')::date <= (a.vence_em at time zone 'America/Sao_Paulo')::date) as no_prazo,
  count(*) filter (where not a.concluida
    or (a.concluida_em at time zone 'America/Sao_Paulo')::date > (a.vence_em at time zone 'America/Sao_Paulo')::date) as atrasadas,
  round(100.0 * count(*) filter (where not a.concluida
    or (a.concluida_em at time zone 'America/Sao_Paulo')::date > (a.vence_em at time zone 'America/Sao_Paulo')::date)
    / nullif(count(*), 0), 1) as pct_atraso
from public.atividades a
where public.e_tipo_tarefa(a.tipo) and a.vence_em is not null and a.vence_em < now()
group by 1, 2;

grant select on public.vw_google_tarefas_status, public.vw_atividade_google, public.vw_pontualidade_tarefas to authenticated;
revoke all on public.vw_google_tarefas_status, public.vw_atividade_google, public.vw_pontualidade_tarefas from anon;

commit;

-- Permissões aplicadas no HML depois (30/11/2026): sem elas as visões do cartão e o cadastro de tipos falham.
grant select on public.atividade_google_tarefa, public.google_tarefas_fila to authenticated;
grant select, insert, update, delete on public.tarefa_tipos to authenticated;
