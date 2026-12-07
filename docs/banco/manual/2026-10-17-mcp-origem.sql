-- Sistema Órbita · ADM-52 · Origem da linha: app ou Claude
--
-- JÁ APLICADO EM HML E PROD PELO CLAUDE EM 17/10/2026 (migration mcp_02_origem_via_claude).
-- Este arquivo fica só como registro do que foi feito. NÃO rode de novo.
--
-- Por quê: a etapa 3 do MCP escreve no banco. Quem escreveu continua sendo a
-- pessoa (criado_por, responsavel_id, por), mas a tela precisa dizer por onde
-- veio, para a marca "via Claude" aparecer no histórico, nas tarefas, nas
-- anotações e nos anexos.
--
-- É default de coluna, e não um campo que o app manda, por dois motivos: o
-- histórico de etapa é gravado por gatilho, que o app não controla, e assim
-- nenhum insert pode mentir sobre a própria origem.

create or replace function public.origem_requisicao()
returns text
language sql stable
set search_path to ''
as $function$
  -- Token com client_id é conexão do MCP (ver conexoes_mcp). Sem ele, é o app.
  select case
    when coalesce(auth.jwt()->>'client_id','') <> '' then 'claude'
    else 'app'
  end;
$function$;

revoke all on function public.origem_requisicao() from public, anon;
grant execute on function public.origem_requisicao() to authenticated;

alter table public.negocios
  add column origem text not null default public.origem_requisicao();
alter table public.negocios
  add constraint negocios_origem_check check (origem in ('app','claude'));

alter table public.negocio_historico
  add column origem text not null default public.origem_requisicao();
alter table public.negocio_historico
  add constraint negocio_historico_origem_check check (origem in ('app','claude'));

alter table public.atividades
  add column origem text not null default public.origem_requisicao();
alter table public.atividades
  add constraint atividades_origem_check check (origem in ('app','claude'));

alter table public.negocio_anexos
  add column origem text not null default public.origem_requisicao();
alter table public.negocio_anexos
  add constraint negocio_anexos_origem_check check (origem in ('app','claude'));

-- Acrescentado no mesmo dia, para a marca "via Claude" aparecer também no
-- perfil da empresa e do contato, onde a tela mostra a data de cadastro.
alter table public.empresas
  add column origem text not null default public.origem_requisicao();
alter table public.empresas
  add constraint empresas_origem_check check (origem in ('app','claude'));

alter table public.contatos
  add column origem text not null default public.origem_requisicao();
alter table public.contatos
  add constraint contatos_origem_check check (origem in ('app','claude'));
