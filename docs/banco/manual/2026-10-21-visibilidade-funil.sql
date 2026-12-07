-- Sistema Órbita · ADM-65 · Visibilidade de funil (Etapa 2 do ADM-63)
--
-- Rodar no SQL Editor do HML (uqtyqpkzcocsaaoamlhy), SOBRE um banco que já
-- recebeu `2026-10-21-perfis-e-acessos.sql`. Depois de validado pelo Felipe,
-- repetir igual no PROD (lqkbuaghfyfddsxlfgyc).
--
-- NÃO APAGA DADOS. Nenhum negócio, proposta, empresa ou contato é tocado.
-- O que muda são policies, funções e três colunas em `funis`.
--
-- É IDEMPOTENTE: rodar duas vezes dá o mesmo resultado.
--
-- TOLERA TABELA E VIEW QUE NÃO EXISTEM. Os dois ambientes não são idênticos
-- (o PROD não tem `fila_liberacoes`, por exemplo), e onde este arquivo
-- percorre uma lista ele confere com `to_regclass` e PULA com um aviso o que
-- não existir, em vez de abortar. Mesma regra do arquivo da ADM-64.
--
-- ----------------------------------------------------------------------
-- POR QUÊ
--
-- A ADM-64 deu a cada pessoa um nível por ÁREA. "Negócios" é uma área só:
-- quem a alcança alcança todos os funis. Esta etapa acrescenta a segunda
-- dimensão, por FUNIL, e com ela o acesso final a um negócio passa a ser o
-- MENOR entre o nível da área e o nível no funil.
--
-- ----------------------------------------------------------------------
-- AS REGRAS, EM UMA TELA
--
--   visibilidade = 'todos'     o funil não restringe: vale o nível da área
--   visibilidade = 'privado'   só o dono e os Super Admins
--   visibilidade = 'pessoas'   a linha de `funil_acessos`, visualiza ou edita
--
--   acesso ao funil = menor(nível da área `negocios`, nível no funil)
--   Super Admin edita sempre. O dono do funil edita o funil dele.
--
--   so_proprios_negocios = true  cada pessoa só alcança os negócios em que
--   é responsável. Super Admin e o dono do funil continuam vendo todos.
--
-- O QUE SEGUE O NEGÓCIO: negocio_anexos, negocio_historico, negocio_produtos
-- e negocio_valores, que têm `negocio_id`; negocio_cobrancas, que pendura no
-- PRODUTO do negócio e chega lá por `negocio_produto_id`; as atividades com
-- `negocio_id` (inclusive tarefas); e as propostas com `negocio_id`, mais
-- proposta_itens (por `proposta_id`) e proposta_cobrancas (por
-- `proposta_item_id`).
--
-- O QUE NÃO SEGUE: empresa e contato. Uma empresa não pertence a um funil, e
-- ela continua pela regra da ADM-64 (`pode_ver_cadastros()`). Uma empresa com
-- negócio em funil privado continua visível; o negócio dela é que some.
--
-- ----------------------------------------------------------------------
-- COMO LER ESTE ARQUIVO
--
--   1. Coluna e tabela novas
--   2. Funções de visibilidade
--   3. Travas (a rede por baixo das funções security definer)
--   4. Dados: quem é dono de cada funil
--   5. Policies, tabela por tabela
--   6. As views que leem negócio
--   7. Conferências (rodar e ler o resultado)

begin;

/* ====================================================================== */
/* 1 · Coluna e tabela novas                                              */
/* ====================================================================== */

alter table public.funis
  add column if not exists visibilidade text not null default 'todos',
  add column if not exists dono_id uuid references auth.users(id),
  add column if not exists so_proprios_negocios boolean not null default false;

alter table public.funis
  drop constraint if exists funis_visibilidade_check;
alter table public.funis
  add constraint funis_visibilidade_check
  check (visibilidade in ('todos', 'privado', 'pessoas'));

comment on column public.funis.visibilidade is
  'todos: vale o nível da área negocios. privado: só o dono e os Super Admins. pessoas: a lista em funil_acessos (ADM-65).';
comment on column public.funis.dono_id is
  'Quem responde pelo funil. Enxerga e edita o funil mesmo quando privado, e vê todos os negócios mesmo com so_proprios_negocios.';
comment on column public.funis.so_proprios_negocios is
  'Cada pessoa só alcança os negócios em que é responsável. Super Admin e o dono do funil continuam vendo todos.';

create table if not exists public.funil_acessos (
  funil_id uuid not null references public.funis(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nivel text not null default 'visualiza',
  criado_em timestamptz not null default now(),
  primary key (funil_id, user_id),
  constraint funil_acessos_nivel_check check (nivel in ('visualiza', 'edita'))
);

comment on table public.funil_acessos is
  'Quem alcança um funil de visibilidade `pessoas`, e em que nível (ADM-65). Sem linha, não alcança.';

create index if not exists funil_acessos_user_id_idx on public.funil_acessos (user_id);

alter table public.funil_acessos enable row level security;

/* ====================================================================== */
/* 2 · Funções de visibilidade                                            */
/* ====================================================================== */

/*
  Todas no padrão da ADM-64: security definer, `search_path ''` e nomes
  completos. Security definer aqui é o que permite responder sobre um funil
  que a pessoa NÃO alcança sem precisar deixá-la ler a tabela.
*/

/*
  O nível desta pessoa NESTE funil, já cruzado com o nível da área.

  É a regra 2 do Felipe por extenso: o acesso final é o MENOR entre os dois.
  Quem tem `negocios = visualiza` e Edita no funil continua só visualizando;
  quem tem `negocios = edita` e Visualiza no funil também para em visualiza.

  Funil que não existe devolve `sem_acesso`, nunca nulo: policy com nulo no
  meio vira "nem sim nem não", e o que se quer é "não".
*/
create or replace function public.nivel_no_funil(p_funil uuid)
returns text
language sql stable security definer
set search_path to ''
as $function$
  with na_area as (
    select case
      when public.pode('negocios', 'edita') then 'edita'
      when public.pode('negocios', 'visualiza') then 'visualiza'
      else 'sem_acesso'
    end as nivel
  ),
  no_funil as (
    select case
      when public.e_super_admin() then 'edita'
      else coalesce((
        select case
          when f.dono_id = auth.uid() then 'edita'
          when f.visibilidade = 'todos' then 'edita'
          when f.visibilidade = 'privado' then 'sem_acesso'
          else coalesce((
            select fa.nivel
              from public.funil_acessos fa
             where fa.funil_id = f.id and fa.user_id = auth.uid()
          ), 'sem_acesso')
        end
        from public.funis f
       where f.id = p_funil
      ), 'sem_acesso')
    end as nivel
  )
  select case
    when public.nivel_ordem((select nivel from na_area))
       < public.nivel_ordem((select nivel from no_funil))
    then (select nivel from na_area)
    else (select nivel from no_funil)
  end;
$function$;

/*
  A pergunta que as policies do negócio fazem.

  Junta o nível no funil com a opção `so_proprios_negocios`, que é um filtro
  por linha e não um nível: ela não rebaixa o acesso, ela escolhe QUAIS
  negócios a pessoa alcança dentro do funil.

  Negócio que não existe devolve falso.
*/
create or replace function public.pode_negocio(p_negocio uuid, p_nivel text)
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select case
    when public.e_super_admin() then true
    else coalesce((
      select public.nivel_ordem(public.nivel_no_funil(n.funil_id))
             >= public.nivel_ordem(p_nivel)
         and (
           not f.so_proprios_negocios
           or n.responsavel_id = auth.uid()
           or f.dono_id = auth.uid()
         )
        from public.negocios n
        join public.funis f on f.id = n.funil_id
       where n.id = p_negocio
    ), false)
  end;
$function$;

/*
  A cobrança do negócio não pendura no negócio: pendura no PRODUTO dele.

  `negocio_cobrancas` tem `negocio_produto_id`, e é `negocio_produtos` que
  tem `negocio_id`. São dois saltos, e tratá-la como as outras foi o que fez
  a primeira versão deste arquivo falhar no HML, em 21/10/2026.

  Vale a pena ser função, e não um EXISTS dentro da policy, pelo mesmo
  motivo das outras: security definer responde sem exigir que a pessoa leia
  `negocio_produtos`, e a policy fica legível.
*/
create or replace function public.pode_negocio_produto(
  p_negocio_produto_id uuid,
  p_nivel text
)
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select coalesce((
    select public.pode_negocio(np.negocio_id, p_nivel)
      from public.negocio_produtos np
     where np.id = p_negocio_produto_id
  ), false);
$function$;

/*
  `minhas_permissoes()` passa a dizer também os funis.

  Mesmo corpo da ADM-64, com uma chave a mais: `funis`, uma lista com id,
  nome, o nível da pessoa e se o funil mostra só os próprios negócios. É o
  que a tela usa para o seletor e o que o MCP devolve, para o Claude não
  confundir "não há negócios" com "este funil não é seu".
*/
create or replace function public.minhas_permissoes()
returns json
language sql stable security definer
set search_path to ''
as $function$
  with areas(area) as (
    values ('hoje'), ('negocios'), ('tarefas'), ('propostas'), ('empresas'),
           ('contatos'), ('listas'), ('sequencias'), ('formularios'),
           ('descadastros'), ('configuracoes')
  ),
  eu as (
    select m.user_id, m.super_admin, pf.id as perfil_id, pf.nome as perfil_nome,
           coalesce(pf.aprovar_propostas, false) as aprovar_propostas
      from public.membros m
      left join public.perfis pf on pf.id = m.perfil_id and pf.ativo
     where m.user_id = auth.uid()
  )
  select case
    when not public.e_membro() then
      json_build_object(
        'super_admin', false,
        'perfil', null,
        'aprovar_propostas', false,
        'areas', (select json_object_agg(a.area, 'sem_acesso') from areas a),
        'funis', '[]'::json
      )
    else
      json_build_object(
        'super_admin', coalesce((select super_admin from eu), false),
        'perfil', (
          select case when perfil_id is null then null
            else json_build_object('id', perfil_id, 'nome', perfil_nome) end
          from eu
        ),
        'aprovar_propostas', public.pode_aprovar_propostas(),
        'areas', (
          select json_object_agg(
            a.area,
            case
              when coalesce((select super_admin from eu), false) then 'edita'
              else coalesce((
                select pp.nivel
                  from public.perfil_permissoes pp
                 where pp.perfil_id = (select perfil_id from eu)
                   and pp.area = a.area
              ), 'sem_acesso')
            end
          )
          from areas a
        ),
        'funis', coalesce((
          select json_agg(json_build_object(
                   'id', f.id,
                   'nome', f.nome,
                   'nivel', public.nivel_no_funil(f.id),
                   'so_proprios_negocios', f.so_proprios_negocios
                 ) order by f.ordem, f.nome)
            from public.funis f
           where f.ativo
             and public.nivel_no_funil(f.id) <> 'sem_acesso'
        ), '[]'::json)
      )
  end;
$function$;

revoke all on function public.nivel_no_funil(uuid) from public, anon;
revoke all on function public.pode_negocio(uuid, text) from public, anon;
revoke all on function public.pode_negocio_produto(uuid, text) from public, anon;
grant execute on function public.nivel_no_funil(uuid) to authenticated;
grant execute on function public.pode_negocio(uuid, text) to authenticated;
grant execute on function public.pode_negocio_produto(uuid, text) to authenticated;

revoke all on public.funil_acessos from anon, authenticated;
grant select, insert, update, delete on public.funil_acessos to authenticated;

/* ====================================================================== */
/* 3 · Travas                                                             */
/* ====================================================================== */

/*
  A rede por baixo das funções security definer.

  `criar_proposta`, `nova_versao_proposta`, `adicionar_produto_proposta`,
  `registrar_aceite_proposta` e as outras do fluxo de proposta são SECURITY
  DEFINER e conferem só `e_membro()`. Definer IGNORA policy: sem esta trava,
  qualquer membro criaria proposta para um negócio de funil privado, e a
  regra nova valeria só para quem entrasse pela tela.

  O corpo dessas funções não está todo no repositório, e reescrevê-las de
  cabeça é o erro que a ADM-64 já cometeu uma vez com a vw_contatos_lista.
  Um gatilho resolve sem tocar em nenhuma delas: ele dispara para QUALQUER
  caminho de escrita, inclusive o de dentro de uma função definer.

  `auth.uid() is null` passa direto, de propósito: é o motor de sequências,
  as Edge Functions e o pg_cron, que entram com a chave de serviço e não têm
  usuário. Eles não escrevem proposta, mas a saída fica explícita.
*/
create or replace function public.guarda_proposta_do_funil()
returns trigger
language plpgsql security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null then return new; end if;

  if not public.pode_negocio(new.negocio_id, 'edita') then
    raise exception 'Você não tem acesso de edição ao funil deste negócio.'
      using errcode = 'P0001';
  end if;

  return new;
end $function$;

drop trigger if exists t_guarda_proposta_do_funil on public.propostas;
create trigger t_guarda_proposta_do_funil
  before insert or update on public.propostas
  for each row execute function public.guarda_proposta_do_funil();

/*
  O mesmo para o negócio.

  `registrar_aceite_proposta` move o negócio para Ganho, e
  `registrar_recusa_proposta` para Perdido, as duas por definer. Mover é
  edição, e tem de respeitar o funil como qualquer outra.
*/
create or replace function public.guarda_negocio_do_funil()
returns trigger
language plpgsql security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null then return new; end if;

  -- No insert ainda não há linha em `negocios`, então a pergunta é sobre o
  -- funil de destino, não sobre o negócio.
  if tg_op = 'INSERT' then
    if public.nivel_no_funil(new.funil_id) <> 'edita' then
      raise exception 'Você não tem acesso de edição a este funil.'
        using errcode = 'P0001';
    end if;
    return new;
  end if;

  if not public.pode_negocio(new.id, 'edita') then
    raise exception 'Você não tem acesso de edição ao funil deste negócio.'
      using errcode = 'P0001';
  end if;

  -- Mover de funil exige edição nos dois lados.
  if new.funil_id is distinct from old.funil_id
     and public.nivel_no_funil(new.funil_id) <> 'edita' then
    raise exception 'Você não tem acesso de edição ao funil de destino.'
      using errcode = 'P0001';
  end if;

  return new;
end $function$;

drop trigger if exists t_guarda_negocio_do_funil on public.negocios;
create trigger t_guarda_negocio_do_funil
  before insert or update on public.negocios
  for each row execute function public.guarda_negocio_do_funil();

/*
  Funil privado sem dono não é alcançável por ninguém além dos Super Admins,
  e isso quase sempre é engano de quem configurou. O gatilho não deixa.
*/
create or replace function public.guarda_funil_privado()
returns trigger
language plpgsql security definer
set search_path to ''
as $function$
begin
  if new.visibilidade = 'privado' and new.dono_id is null then
    raise exception 'Funil privado precisa de um dono.' using errcode = 'P0001';
  end if;
  return new;
end $function$;

drop trigger if exists t_guarda_funil_privado on public.funis;
create trigger t_guarda_funil_privado
  before insert or update on public.funis
  for each row execute function public.guarda_funil_privado();

/* ====================================================================== */
/* 4 · Dados: quem é dono de cada funil                                   */
/* ====================================================================== */

/*
  Nada muda de acesso nesta aplicação: todo funil nasce `todos`, que é o
  comportamento de hoje. O que se preenche é o dono, para que a tela tenha a
  quem atribuir e para que um funil possa virar privado sem ficar órfão.

  O dono é o primeiro Super Admin, que é o Felipe. O bloco confere que existe
  exatamente um e para a migration inteira se não existir.
*/
do $$
declare
  v_dono uuid;
  v_quantos integer;
begin
  select count(*) into v_quantos from public.membros where super_admin;
  if v_quantos = 0 then
    raise exception 'Nenhum Super Admin no banco. Aplique a ADM-64 antes desta.';
  end if;

  select user_id into v_dono
    from public.membros
   where super_admin
   order by criado_em
   limit 1;

  update public.funis set dono_id = v_dono where dono_id is null;

  raise notice 'Funis sem dono passaram a ser do primeiro Super Admin (%).', v_dono;
end $$;

/* ====================================================================== */
/* 5 · Policies, tabela por tabela                                        */
/* ====================================================================== */

/*
  O QUE MUDA, E PARA QUÊ

  | Tabela               | Antes (ADM-64)              | Agora (ADM-65)                       |
  |----------------------|-----------------------------|--------------------------------------|
  | negocios             | pode('negocios', n)         | pode_negocio(id, n)                  |
  | negocio_anexos       | pode('negocios', n)         | pode_negocio(negocio_id, n)          |
  | negocio_historico    | idem                        | idem                                 |
  | negocio_produtos     | idem                        | idem                                 |
  | negocio_valores      | idem                        | idem                                 |
  | negocio_cobrancas    | idem                        | pode_negocio_produto(negocio_produto_id, n) |
  | atividades           | cadastros / atividades      | com negocio_id, segue o negócio      |
  | propostas            | pode('propostas', n)        | + pode_negocio(negocio_id, ...)      |
  | proposta_itens       | pode('propostas', n)        | + pelo negócio da proposta           |
  | proposta_cobrancas   | pode('propostas', n)        | + pelo item, e daí pela proposta     |
  | funis                | e_membro()                  | só os funis que a pessoa alcança     |
  | funil_etapas         | e_membro()                  | idem, pelo funil_id                  |
  | funil_acessos        | (não existia)               | lê membro, escreve Super Admin       |

  TABELA QUE NÃO EXISTIR NESTE BANCO É PULADA, com aviso: o PROD e o HML não
  são idênticos (ver o cabeçalho).

  NÃO MUDAM: empresas, contatos, propostas_numeracao, e tudo que é de outra
  área. `etapa_campos` também não: ela pendura em `funil_etapas` e guarda
  definição de campo, não dado de cliente. Está na seção 7 como conferência.

  SOBRE O CUSTO. `pode_negocio(id, ...)` é avaliada por linha, e não dá para
  envolver em `(select ...)` como as da ADM-64: o argumento muda a cada
  linha. As constantes continuam envolvidas, e elas é que cortam cedo quem
  não tem a área. Com a ordem abaixo, quem não alcança a área nem chega a
  pagar a função por linha.
*/

-- A própria tabela de negócios: a chave é a linha.
drop policy if exists area_ler on public.negocios;
drop policy if exists area_escrever on public.negocios;

create policy area_ler on public.negocios
  for select to authenticated
  using (
    (select public.pode('negocios', 'visualiza'))
    and public.pode_negocio(id, 'visualiza')
  );

/*
  No INSERT o Postgres só olha o `with check`, e ainda não existe linha para
  `pode_negocio()` consultar: a pergunta é sobre o funil de destino. No
  UPDATE o `using` olha a linha como ela está (e aí sim com
  `so_proprios_negocios`), e o `with check` olha como ela vai ficar.
*/
create policy area_escrever on public.negocios
  for all to authenticated
  using (
    (select public.pode('negocios', 'edita'))
    and public.pode_negocio(id, 'edita')
  )
  with check (
    (select public.pode('negocios', 'edita'))
    and public.nivel_no_funil(funil_id) = 'edita'
  );

/*
  As penduradas que têm `negocio_id` de verdade.

  `negocio_cobrancas` NÃO está aqui: ela pendura no produto do negócio, não
  no negócio, e sai logo abaixo com a função própria. Foi tratá-la como as
  outras que fez a primeira versão deste arquivo falhar no HML.

  O laço confere a COLUNA antes de montar a policy. Sem isso o erro que
  aparece é o do Postgres, "column negocio_id does not exist", no meio de um
  `execute format` — e descobrir de qual tabela ele falava custou uma
  rodada. Aqui o arquivo diz o nome da tabela e o que esperava encontrar.
*/
do $$
declare
  v_tabela text;
begin
  foreach v_tabela in array array[
    'negocio_anexos', 'negocio_historico', 'negocio_produtos', 'negocio_valores'
  ] loop
    if to_regclass('public.' || quote_ident(v_tabela)) is null then
      raise notice 'Tabela % não existe neste banco: pulada.', v_tabela;
      continue;
    end if;

    if not exists (
      select 1 from information_schema.columns
       where table_schema = 'public'
         and table_name = v_tabela
         and column_name = 'negocio_id'
    ) then
      raise exception
        'A tabela public.% não tem a coluna `negocio_id`, e este arquivo contava com ela para ligar a linha ao negócio. Nada foi alterado. Confira as colunas reais e trate essa tabela à parte, como foi feito com negocio_cobrancas.',
        v_tabela;
    end if;

    execute format('drop policy if exists area_ler on public.%I', v_tabela);
    execute format('drop policy if exists area_escrever on public.%I', v_tabela);
    execute format(
      'create policy area_ler on public.%I for select to authenticated '
      'using ((select public.pode(''negocios'', ''visualiza'')) '
      'and public.pode_negocio(negocio_id, ''visualiza''))',
      v_tabela);
    execute format(
      'create policy area_escrever on public.%I for all to authenticated '
      'using ((select public.pode(''negocios'', ''edita'')) '
      'and public.pode_negocio(negocio_id, ''edita'')) '
      'with check ((select public.pode(''negocios'', ''edita'')) '
      'and public.pode_negocio(negocio_id, ''edita''))',
      v_tabela);
  end loop;
end $$;

/*
  A cobrança do negócio, pelo caminho do produto.

  Dois saltos: `negocio_cobrancas.negocio_produto_id` leva a
  `negocio_produtos`, que tem o `negocio_id`. Quem faz a ponte é
  `pode_negocio_produto()`, e por isso esta tabela fica fora do laço acima.

  A guarda de coluna vale aqui também: se a ligação mudar de nome um dia, é
  melhor a migration parar dizendo o que procurava do que criar uma policy
  que não filtra nada.
*/
do $$
begin
  if to_regclass('public.negocio_cobrancas') is null then
    raise notice 'Tabela negocio_cobrancas não existe neste banco: pulada.';
    return;
  end if;

  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = 'negocio_cobrancas'
       and column_name = 'negocio_produto_id'
  ) then
    raise exception
      'A tabela public.negocio_cobrancas não tem a coluna `negocio_produto_id`, que é como ela chega ao negócio. Nada foi alterado. Confira as colunas reais antes de rodar de novo.';
  end if;

  drop policy if exists area_ler on public.negocio_cobrancas;
  drop policy if exists area_escrever on public.negocio_cobrancas;

  create policy area_ler on public.negocio_cobrancas
    for select to authenticated
    using (
      (select public.pode('negocios', 'visualiza'))
      and public.pode_negocio_produto(negocio_produto_id, 'visualiza')
    );

  create policy area_escrever on public.negocio_cobrancas
    for all to authenticated
    using (
      (select public.pode('negocios', 'edita'))
      and public.pode_negocio_produto(negocio_produto_id, 'edita')
    )
    with check (
      (select public.pode('negocios', 'edita'))
      and public.pode_negocio_produto(negocio_produto_id, 'edita')
    );
end $$;

/*
  Atividades.

  Só a linha COM `negocio_id` é afetada: ela é tarefa ou histórico de um
  negócio, e segue o negócio. A linha sem `negocio_id` é anotação de empresa
  ou de contato, ou resposta de sequência, e continua na regra da ADM-64.

  É por aqui que a tela /tarefas e a seção Tarefas da tela Hoje param de
  mostrar tarefa de funil que a pessoa não alcança: as duas leem `atividades`
  (pela `vw_tarefas_abertas`), e nenhuma das duas tem filtro próprio.
*/
drop policy if exists area_ler on public.atividades;
drop policy if exists area_escrever on public.atividades;

create policy area_ler on public.atividades
  for select to authenticated
  using (
    case when negocio_id is null
      then (select public.pode_ver_cadastros())
      else public.pode_negocio(negocio_id, 'visualiza')
    end
  );

create policy area_escrever on public.atividades
  for all to authenticated
  using (
    case when negocio_id is null
      then (select public.pode_escrever_atividades())
      else public.pode_negocio(negocio_id, 'edita')
    end
  )
  with check (
    case when negocio_id is null
      then (select public.pode_escrever_atividades())
      else public.pode_negocio(negocio_id, 'edita')
    end
  );

/*
  Propostas.

  Duas condições, e as duas valem: a ÁREA `propostas` diz o verbo, e o FUNIL
  do negócio diz se a proposta existe para esta pessoa.

  Escrever exige `edita` nos dois. Quem só visualiza o funil não cria nem
  altera proposta dos negócios dele — é a mesma regra do quadro sem arrastar
  e sem botão de criar. `propostas.negocio_id` é NOT NULL, então não há ramo
  de nulo aqui.
*/
drop policy if exists area_ler on public.propostas;
drop policy if exists area_escrever on public.propostas;

create policy area_ler on public.propostas
  for select to authenticated
  using (
    (select public.pode('propostas', 'visualiza'))
    and public.pode_negocio(negocio_id, 'visualiza')
  );

create policy area_escrever on public.propostas
  for all to authenticated
  using (
    (select public.pode('propostas', 'edita'))
    and public.pode_negocio(negocio_id, 'edita')
  )
  with check (
    (select public.pode('propostas', 'edita'))
    and public.pode_negocio(negocio_id, 'edita')
  );

/*
  Os itens da proposta chegam ao negócio por `proposta_id`, e as cobranças
  por `proposta_item_id`. São dois saltos, e o EXISTS de dentro já passa pela
  policy de `propostas`, que é onde a regra mora: aqui ele só amarra a linha
  ao negócio certo.
*/
drop policy if exists area_ler on public.proposta_itens;
drop policy if exists area_escrever on public.proposta_itens;

create policy area_ler on public.proposta_itens
  for select to authenticated
  using (
    (select public.pode('propostas', 'visualiza'))
    and exists (
      select 1 from public.propostas p
       where p.id = proposta_id
         and public.pode_negocio(p.negocio_id, 'visualiza')
    )
  );

create policy area_escrever on public.proposta_itens
  for all to authenticated
  using (
    (select public.pode('propostas', 'edita'))
    and exists (
      select 1 from public.propostas p
       where p.id = proposta_id
         and public.pode_negocio(p.negocio_id, 'edita')
    )
  )
  with check (
    (select public.pode('propostas', 'edita'))
    and exists (
      select 1 from public.propostas p
       where p.id = proposta_id
         and public.pode_negocio(p.negocio_id, 'edita')
    )
  );

drop policy if exists area_ler on public.proposta_cobrancas;
drop policy if exists area_escrever on public.proposta_cobrancas;

create policy area_ler on public.proposta_cobrancas
  for select to authenticated
  using (
    (select public.pode('propostas', 'visualiza'))
    and exists (
      select 1
        from public.proposta_itens pi
        join public.propostas p on p.id = pi.proposta_id
       where pi.id = proposta_item_id
         and public.pode_negocio(p.negocio_id, 'visualiza')
    )
  );

create policy area_escrever on public.proposta_cobrancas
  for all to authenticated
  using (
    (select public.pode('propostas', 'edita'))
    and exists (
      select 1
        from public.proposta_itens pi
        join public.propostas p on p.id = pi.proposta_id
       where pi.id = proposta_item_id
         and public.pode_negocio(p.negocio_id, 'edita')
    )
  )
  with check (
    (select public.pode('propostas', 'edita'))
    and exists (
      select 1
        from public.proposta_itens pi
        join public.propostas p on p.id = pi.proposta_id
       where pi.id = proposta_item_id
         and public.pode_negocio(p.negocio_id, 'edita')
    )
  );

/*
  O funil em si, e as etapas dele.

  O seletor de funis da tela e o `listar_funis` do MCP somem com o que a
  pessoa não alcança sem precisar de filtro próprio: os dois leem a tabela.

  As etapas seguem o funil pelo mesmo motivo. O nome de uma etapa não é dado
  de cliente, mas é desenho de processo, e não há razão para mostrá-lo de um
  funil que a pessoa não enxerga.

  Escrever em funil e em etapa continua sendo da área `configuracoes`: criar
  e inativar funil é configuração, e não visibilidade.
*/
drop policy if exists area_ler on public.funis;
create policy area_ler on public.funis
  for select to authenticated
  using (
    (select public.e_membro())
    and (
      (select public.e_super_admin())
      or public.nivel_no_funil(id) <> 'sem_acesso'
    )
  );

drop policy if exists area_ler on public.funil_etapas;
create policy area_ler on public.funil_etapas
  for select to authenticated
  using (
    (select public.e_membro())
    and (
      (select public.e_super_admin())
      or public.nivel_no_funil(funil_id) <> 'sem_acesso'
    )
  );

/* Quem vê o funil vê quem mais o alcança. Mexer é só do Super Admin. */
drop policy if exists area_ler on public.funil_acessos;
drop policy if exists area_escrever on public.funil_acessos;

create policy area_ler on public.funil_acessos
  for select to authenticated using ((select public.e_membro()));

create policy area_escrever on public.funil_acessos
  for all to authenticated
  using ((select public.e_super_admin()))
  with check ((select public.e_super_admin()));

/*
  Visibilidade, dono e `so_proprios_negocios` são só do Super Admin.

  A policy de escrita de `funis` continua sendo a da área `configuracoes`,
  senão quem configura funil não criaria mais nenhum. A separação das três
  colunas é feita por gatilho, que é o único jeito de permitir UPDATE de uma
  coluna e não de outra.
*/
create or replace function public.guarda_visibilidade_do_funil()
returns trigger
language plpgsql security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null then return new; end if;
  if public.e_super_admin() then return new; end if;

  if new.visibilidade is distinct from old.visibilidade
     or new.dono_id is distinct from old.dono_id
     or new.so_proprios_negocios is distinct from old.so_proprios_negocios then
    raise exception 'Só um Super Admin muda quem vê o funil.'
      using errcode = 'P0001';
  end if;

  return new;
end $function$;

drop trigger if exists t_guarda_visibilidade_do_funil on public.funis;
create trigger t_guarda_visibilidade_do_funil
  before update on public.funis
  for each row execute function public.guarda_visibilidade_do_funil();

/* ====================================================================== */
/* 6 · As views que leem negócio                                          */
/* ====================================================================== */

/*
  `security_invoker` é o que faz as policies acima valerem dentro das views.
  Elas já estavam assim desde a ADM-64; aqui o arquivo CONFERE em vez de
  mexer, porque ligar a opção numa view que não deveria tê-la é o tipo de
  coisa que se descobre tarde.
*/
do $$
declare
  v_faltando text;
begin
  /*
    Só as que EXISTEM aqui: `pg_class` já não devolve o que não existe, então
    uma view ausente não vira alarme falso. O que se quer pegar é a que está
    no banco e passaria por cima das policies.
  */
  select string_agg(c.relname, ', ' order by c.relname)
    into v_faltando
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relkind = 'v'
     and c.relname in ('vw_negocios_lista', 'vw_tarefas_abertas',
                       'vw_propostas_lista', 'vw_negocio_valores')
     and coalesce(array_to_string(c.reloptions, ','), '') not like '%security_invoker=on%';

  if v_faltando is not null then
    raise exception
      'Estas views leem negócio e estão SEM security_invoker: %. Elas passariam por cima de tudo que esta migration fez. Nada foi alterado: ligue a opção e rode de novo.',
      v_faltando;
  end if;

  raise notice 'As quatro views que leem negócio seguem com security_invoker.';
end $$;

/* ====================================================================== */
/* 6.5 · O fim do e_admin()                                               */
/* ====================================================================== */

/*
  A ADM-64 tirou `e_admin()` de todas as policies, menos de uma: a de
  `conexoes_mcp`, que deixava o admin ver as conexões de todo mundo. O
  discovery do MCP (seção 9, item 2) já registrava que a TELA mostra só as
  suas conexões, "mesmo que a política de linha permita mais" — ou seja, a
  parte de admin daquela policy nunca foi usada.

  Ela passa a ser do Super Admin, que é o papel que existe hoje. Com isso
  `e_admin()` fica sem nenhum uso.

  O DROP é condicional, e de propósito. Nem toda chamada a uma função é
  dependência registrada no catálogo: uma função que chame `e_admin()` por
  dentro quebraria em silêncio depois do drop. O bloco varre o corpo de
  todas as funções e todas as policies antes de decidir, e quando acha algo
  ele AVISA e não apaga.
*/
drop policy if exists conexoes_mcp_ver on public.conexoes_mcp;
create policy conexoes_mcp_ver on public.conexoes_mcp
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.e_super_admin()));

do $$
declare
  v_usos text;
begin
  select string_agg(origem, '; ' order by origem) into v_usos
  from (
    select 'função ' || p.proname as origem
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname <> 'e_admin'
       and p.prosrc like '%e_admin%'
    union all
    select 'policy ' || pol.polname || ' em ' || c.relname
      from pg_policy pol
      join pg_class c on c.oid = pol.polrelid
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and (coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') like '%e_admin%'
         or coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), '') like '%e_admin%')
  ) usos;

  if v_usos is not null then
    raise notice 'e_admin() NÃO foi removida: ainda é usada por %. Resolva esses usos e rode de novo.', v_usos;
    return;
  end if;

  drop function if exists public.e_admin();
  raise notice 'e_admin() removida: nada mais a usava.';
end $$;

commit;

/* ====================================================================== */
/* 7 · Conferências                                                       */
/* ====================================================================== */

-- 7.1 · Como ficou cada funil. Todos devem estar em `todos`, com dono.
select f.nome, f.visibilidade, f.so_proprios_negocios,
       m.nome as dono, m.email as dono_email
  from public.funis f
  left join public.membros m on m.user_id = f.dono_id
 order by f.ordem, f.nome;

-- 7.2 · Nenhuma view do schema sem security_invoker. Esperado: nada.
select c.relname as view_sem_security_invoker
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'v'
   and coalesce(array_to_string(c.reloptions, ','), '') not like '%security_invoker=on%'
 order by 1;

-- 7.3 · As policies que passaram a falar de funil. Esperado: as da tabela
--       da seção 5, e nenhuma a menos.
select c.relname as tabela, p.polname as policy
  from pg_policy p
  join pg_class c on c.oid = p.polrelid
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and (coalesce(pg_get_expr(p.polqual, p.polrelid), '') like '%pode_negocio%'
     or coalesce(pg_get_expr(p.polqual, p.polrelid), '') like '%nivel_no_funil%'
     or coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '') like '%pode_negocio%'
     or coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '') like '%nivel_no_funil%')
   -- Esperadas 13 tabelas: negocios, as cinco penduradas (negocio_cobrancas
   -- entre elas, por pode_negocio_produto), atividades, propostas,
   -- proposta_itens, proposta_cobrancas, funis e funil_etapas.
 order by 1, 2;

-- 7.4 · `etapa_campos` continua pela área configuracoes, de propósito: ela
--       guarda definição de campo, não dado de cliente. Confira que é isso
--       mesmo que está lá.
select pg_get_expr(p.polqual, p.polrelid) as etapa_campos_leitura
  from pg_policy p
  join pg_class c on c.oid = p.polrelid
 where c.relname = 'etapa_campos' and p.polname = 'area_ler';

-- 7.5 · `e_admin()` ainda existe? Depois desta migration o esperado é
--       nenhuma linha. Se aparecer, o aviso da seção 6.5 diz quem a usa.
select p.proname as ainda_existe
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'e_admin';

-- 7.6 · Depois disto, rodar 2026-10-21-visibilidade-funil-testes.sql.
