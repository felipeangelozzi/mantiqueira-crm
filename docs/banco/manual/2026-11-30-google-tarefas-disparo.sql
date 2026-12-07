-- ADM-38 · Ida imediata (gatilho + trava do motor). Aplicado no HML em 30/11/2026.
-- NO PROD: trocar a URL de uqtyqpkzcocsaaoamlhy para lqkbuaghfyfddsxlfgyc antes de rodar.


begin;

-- 1. Trava do motor: uma linha só, com prazo de validade.
create table if not exists public.google_tarefas_execucao (
  id int primary key default 1 check (id = 1),
  ocupado_ate timestamptz,
  ultimo_disparo timestamptz
);
insert into public.google_tarefas_execucao (id) values (1) on conflict (id) do nothing;
alter table public.google_tarefas_execucao enable row level security;
revoke all on public.google_tarefas_execucao from anon, authenticated;

create or replace function public.google_tarefas_tentar_iniciar(p_segundos int default 120)
 returns boolean language plpgsql security definer set search_path to 'public'
as $$
begin
  update google_tarefas_execucao
     set ocupado_ate = now() + make_interval(secs => p_segundos)
   where id = 1 and (ocupado_ate is null or ocupado_ate < now());
  return found;
end $$;

create or replace function public.google_tarefas_liberar()
 returns void language sql security definer set search_path to 'public'
as $$ update google_tarefas_execucao set ocupado_ate = null where id = 1; $$;

revoke all on function public.google_tarefas_tentar_iniciar(int), public.google_tarefas_liberar() from public, anon, authenticated;
grant execute on function public.google_tarefas_tentar_iniciar(int), public.google_tarefas_liberar() to service_role;

-- 2. Disparo: uma vez por comando (não por linha), e no máximo a cada 3 segundos.
--    O pg_net só envia depois do commit, então o motor já enxerga a fila.
create or replace function public.google_tarefas_disparar()
 returns trigger language plpgsql security definer set search_path to 'public'
as $$
declare v_token text;
begin
  if not exists (select 1 from google_tarefas_fila where tentativas < 5) then
    return null;
  end if;

  update google_tarefas_execucao
     set ultimo_disparo = now()
   where id = 1 and (ultimo_disparo is null or ultimo_disparo < now() - interval '3 seconds');
  if not found then
    return null;
  end if;

  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'motor_token';
  perform net.http_post(
    url := 'https://uqtyqpkzcocsaaoamlhy.supabase.co/functions/v1/google-tarefas-sync',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-motor-token', v_token),
    body := '{"apenasIda": true}'::jsonb,
    timeout_milliseconds := 60000
  );
  return null;
end $$;

revoke all on function public.google_tarefas_disparar() from public, anon, authenticated;

drop trigger if exists t_google_tarefas_disparar on public.atividades;
create trigger t_google_tarefas_disparar
  after insert or update or delete on public.atividades
  for each statement execute function public.google_tarefas_disparar();

commit;
