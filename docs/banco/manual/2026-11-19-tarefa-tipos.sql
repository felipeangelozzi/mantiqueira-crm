-- Sistema Órbita · Tipos de tarefa configuráveis (19/11/2026)
--
-- Aplicado no HML por migration (tarefa_tipos_configuraveis,
-- tarefa_tipos_chave_sem_unaccent, tarefa_tipos_views_security_invoker e
-- tarefa_tipos_grant_authenticated). Este arquivo junta as quatro na ordem,
-- já com a versão final da função de guarda (sem unaccent), para o PROD.
--
-- Pré-requisitos conferidos no PROD em 30/11/2026: pode_editar_configuracao()
-- existe, a constraint atividades_tipo_check existe e as duas visões
-- (vw_tarefas_abertas, vw_negocios_lista) têm a lista fixa de tipos.
--
-- Não apaga dados. Os sete tipos de hoje viram linhas "de sistema".

begin;

-- 1. Tabela de tipos de tarefa
create table public.tarefa_tipos (
  id uuid primary key default gen_random_uuid(),
  chave text not null unique,
  nome text not null,
  icone text not null default 'check-square',
  cor text not null default '#3B5BFD',
  ordem int not null default 100,
  ativo boolean not null default true,
  sistema boolean not null default false,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  constraint tarefa_tipos_nome_nao_vazio check (length(trim(nome)) > 0),
  constraint tarefa_tipos_chave_formato check (chave ~ '^[a-z0-9_]+$'),
  constraint tarefa_tipos_chave_reservada check (chave not in ('resposta','formulario','nota','tarefa'))
);
create unique index tarefa_tipos_nome_unico on public.tarefa_tipos (lower(trim(nome)));

insert into public.tarefa_tipos (chave, nome, icone, ordem, sistema) values
 ('ligacao','Ligação','phone',10,true),
 ('reuniao','Reunião','users',20,true),
 ('email','E-mail','mail',30,true),
 ('whatsapp','WhatsApp','message-circle',40,true),
 ('linkedin','LinkedIn','linkedin',50,true),
 ('plano','Plano','clipboard-list',60,true),
 ('dossie','Dossiê','file-search',70,true);

-- 2. Chave gerada do nome; tipo de sistema não muda de chave nem é apagado;
--    tipo em uso não é apagado
create or replace function public.tarefa_tipos_guarda()
returns trigger language plpgsql set search_path to 'public' as $$
declare v_base text; v_chave text; i int := 1;
begin
  if tg_op = 'DELETE' then
    if old.sistema then
      raise exception 'Tipo padrão do sistema não pode ser excluído. Inative se não quiser usar.' using errcode='P0001';
    end if;
    if exists (select 1 from atividades where tipo = old.chave) then
      raise exception 'Este tipo já tem tarefas. Inative em vez de excluir.' using errcode='P0001';
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' and new.chave is distinct from old.chave then
    raise exception 'A chave do tipo não pode ser alterada.' using errcode='P0001';
  end if;
  if tg_op = 'UPDATE' and new.sistema is distinct from old.sistema then
    new.sistema := old.sistema;
  end if;
  if tg_op = 'INSERT' then
    new.sistema := false;
    if new.chave is null or new.chave = '' then
      v_base := lower(translate(new.nome,
        'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
        'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN'));
      v_base := trim(both '_' from regexp_replace(v_base, '[^a-z0-9]+', '_', 'g'));
      if v_base = '' then v_base := 'tipo'; end if;
      if v_base in ('resposta','formulario','nota','tarefa') then v_base := v_base || '_tipo'; end if;
      v_chave := v_base;
      while exists (select 1 from tarefa_tipos where chave = v_chave) loop
        i := i + 1; v_chave := v_base || '_' || i;
      end loop;
      new.chave := v_chave;
    end if;
  end if;
  new.nome := trim(new.nome);
  return new;
end $$;

create trigger tarefa_tipos_guarda_iu before insert or update on public.tarefa_tipos
  for each row execute function public.tarefa_tipos_guarda();
create trigger tarefa_tipos_guarda_d before delete on public.tarefa_tipos
  for each row execute function public.tarefa_tipos_guarda();

-- 3. RLS: membros leem, quem edita configuração gerencia
alter table public.tarefa_tipos enable row level security;
create policy area_ler on public.tarefa_tipos for select using ((select e_membro()));
create policy area_escrever on public.tarefa_tipos for all
  using ((select pode_editar_configuracao())) with check ((select pode_editar_configuracao()));
grant select, insert, update, delete on public.tarefa_tipos to authenticated;

-- 4. Função única que diz se um tipo é tarefa
create or replace function public.e_tipo_tarefa(p_tipo text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from tarefa_tipos where chave = p_tipo)
$$;
grant execute on function public.e_tipo_tarefa(text) to authenticated;

-- 5. Troca a regra fixa por validação contra a tabela
alter table public.atividades drop constraint atividades_tipo_check;

create or replace function public.atividade_preparar()
 returns trigger language plpgsql set search_path to 'public' as $function$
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
  -- conclusão
  if new.concluida and (tg_op = 'INSERT' or not old.concluida) then
    new.concluida_em := coalesce(new.concluida_em, now());
  elsif not new.concluida then
    new.concluida_em := null;
  end if;
  if tg_op = 'INSERT' and new.responsavel_id is null and new.negocio_id is not null then
    new.responsavel_id := auth.uid();
  end if;
  if tg_op = 'INSERT' and new.criado_por is null then
    new.criado_por := auth.uid();
  end if;
  return new;
end $function$;

-- 6. Visões passam a usar a tabela em vez da lista fixa
do $$
declare v text; d text;
  lista constant text := 'ARRAY[''ligacao''::text, ''reuniao''::text, ''email''::text, ''whatsapp''::text, ''linkedin''::text, ''plano''::text, ''dossie''::text]';
begin
  foreach v in array array['vw_tarefas_abertas','vw_negocios_lista'] loop
    d := pg_get_viewdef(('public.'||v)::regclass);
    if position(lista in d) = 0 then
      raise exception 'Lista de tipos não encontrada em %', v;
    end if;
    d := regexp_replace(d, '\(a\.tipo = ANY \(' || regexp_replace(lista, '([\[\]\(\)\.\*\+\?\^\$\|\\])', '\\\1', 'g') || '\)\)', 'e_tipo_tarefa(a.tipo)', 'g');
    if position(lista in d) > 0 then
      raise exception 'Troca incompleta em %', v;
    end if;
    execute format('create or replace view public.%I as %s', v, d);
  end loop;
end $$;

alter view public.vw_tarefas_abertas set (security_invoker = on);
alter view public.vw_negocios_lista set (security_invoker = on);

commit;

-- Conferência: 7 tipos de sistema e as visões sem a lista fixa.
-- select count(*) from public.tarefa_tipos where sistema;   -- 7
-- select position('ARRAY[''ligacao''' in pg_get_viewdef('public.vw_tarefas_abertas'::regclass)); -- 0
