-- Sistema Órbita · ADM-52 · Conexões do MCP
-- Rodar no SQL Editor do HML (branch uqtyqpkzcocsaaoamlhy). Depois de validado, repetir no PROD.
-- Não apaga dados.
--
-- Por quê: hoje e_membro() exige MFA (aal2) e o cabeçalho do aparelho aprovado.
-- O Claude entra por OAuth e não tem cookie de aparelho, então veria tudo vazio.
-- A conexão autorizada na tela /oauth/consent (feita por um membro logado, com MFA,
-- num aparelho aprovado) passa a valer como "aparelho" para tokens com client_id.
-- e_admin() NÃO muda: nada de admin passa pelo MCP.

create table public.conexoes_mcp (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  nome_cliente text,
  autorizado_em timestamptz not null default now(),
  revogado_em timestamptz,
  ultimo_uso_em timestamptz,
  unique (user_id, client_id)
);

alter table public.conexoes_mcp enable row level security;

create policy conexoes_mcp_ver on public.conexoes_mcp
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.e_admin()));

revoke all on public.conexoes_mcp from anon, authenticated;
grant select on public.conexoes_mcp to authenticated;

create or replace function public.conexao_mcp_valida()
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select coalesce(auth.jwt()->>'client_id','') <> ''
     and exists (
       select 1 from public.conexoes_mcp c
       where c.user_id = auth.uid()
         and c.client_id = auth.jwt()->>'client_id'
         and c.revogado_em is null);
$function$;

-- Membro: caminho normal (MFA + aparelho aprovado) OU conexão MCP autorizada e não revogada.
create or replace function public.e_membro()
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select exists (select 1 from public.membros m where m.user_id = auth.uid())
     and (
       (coalesce(auth.jwt()->>'aal','') = 'aal2'
        and public.dispositivo_valido(public.token_da_requisicao()))
       or public.conexao_mcp_valida()
     );
$function$;

-- Chamada pela tela /oauth/consent quando o membro clica em Permitir.
-- Só funciona pelo app (sessão normal); um token do próprio Claude não autoriza outro.
create or replace function public.registrar_conexao_mcp(p_client_id text, p_nome text default null)
returns uuid
language plpgsql security definer
set search_path to ''
as $function$
declare v_id uuid;
begin
  if coalesce(auth.jwt()->>'client_id','') <> '' or not public.e_membro() then
    raise exception 'Sem permissão.';
  end if;
  if coalesce(trim(p_client_id),'') = '' then
    raise exception 'Cliente inválido.';
  end if;
  insert into public.conexoes_mcp (user_id, client_id, nome_cliente)
  values (auth.uid(), trim(p_client_id), nullif(trim(p_nome),''))
  on conflict (user_id, client_id) do update
    set revogado_em = null, autorizado_em = now(),
        nome_cliente = coalesce(excluded.nome_cliente, public.conexoes_mcp.nome_cliente)
  returning id into v_id;
  return v_id;
end $function$;

-- Botão Revogar em Configurações > Conexões. Corta o acesso na hora.
create or replace function public.revogar_conexao_mcp(p_id uuid)
returns void
language plpgsql security definer
set search_path to ''
as $function$
begin
  if coalesce(auth.jwt()->>'client_id','') <> '' or not public.e_membro() then
    raise exception 'Sem permissão.';
  end if;
  update public.conexoes_mcp set revogado_em = now()
  where id = p_id and user_id = auth.uid() and revogado_em is null;
end $function$;

-- Chamada pela rota /mcp a cada requisição: diz se a conexão vale e marca o último uso.
create or replace function public.tocar_conexao_mcp()
returns boolean
language plpgsql security definer
set search_path to ''
as $function$
begin
  if not public.conexao_mcp_valida() then return false; end if;
  update public.conexoes_mcp c set ultimo_uso_em = now()
  where c.user_id = auth.uid() and c.client_id = auth.jwt()->>'client_id'
    and (c.ultimo_uso_em is null or c.ultimo_uso_em < now() - interval '5 minutes');
  return true;
end $function$;

revoke all on function public.conexao_mcp_valida() from public, anon;
grant execute on function public.conexao_mcp_valida() to authenticated;
revoke all on function public.registrar_conexao_mcp(text, text) from public, anon;
grant execute on function public.registrar_conexao_mcp(text, text) to authenticated;
revoke all on function public.revogar_conexao_mcp(uuid) from public, anon;
grant execute on function public.revogar_conexao_mcp(uuid) to authenticated;
revoke all on function public.tocar_conexao_mcp() from public, anon;
grant execute on function public.tocar_conexao_mcp() to authenticated;
