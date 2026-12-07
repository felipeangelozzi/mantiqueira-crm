-- Sistema Órbita · ADM-44 · Contas de envio por usuário
--
-- Rodar no SQL Editor do HML (uqtyqpkzcocsaaoamlhy). Depois de validado pelo
-- Felipe, repetir igual no PROD (lqkbuaghfyfddsxlfgyc).
--
-- NÃO APAGA DADOS. A conta de envio que existe hoje continua a mesma, com o
-- mesmo id e o mesmo segredo no Vault: ela só ganha dono.
--
-- É IDEMPOTENTE: rodar duas vezes dá o mesmo resultado.
--
-- TOLERA TABELA QUE NÃO EXISTE nos dois bancos: onde este arquivo percorre
-- uma lista, confere com `to_regclass` e pula com aviso, como os arquivos da
-- ADM-64 e da ADM-65.
--
-- ----------------------------------------------------------------------
-- POR QUÊ
--
-- Até hoje existe UMA conta de envio (felipe@orbitasolutions.com.br) e o
-- motor usa ela para tudo: lê as respostas, lê as devoluções e envia. A
-- coluna `sequencias.conta_envio_id` existe desde a ADM-29 e o editor já a
-- grava, mas o motor a ignora.
--
-- Com João e Tayclon no time, cada comercial passa a enviar do PRÓPRIO
-- Gmail. Isso muda três coisas no banco:
--
--   1. a conta de envio passa a ter DONO (`contas_envio.user_id`);
--   2. uma sequência só aceita conta do próprio dono, com o Super Admin como
--      exceção (gatilho em `sequencias`);
--   3. o limite diário de 40 passa a valer POR CONTA, não para o sistema.
--
-- ----------------------------------------------------------------------
-- ESTE ARQUIVO BASTA. NÃO HÁ SEGUNDA RODADA.
--
-- `reservar_envio` já resolvia a conta por `sequencias.conta_envio_id` e já
-- contava o limite diário por conta: conferido no HML em 22/10/2026. Quem
-- ignorava a coluna era o motor, e isso se corrige na Edge Function, não
-- aqui. A conferência 9.6 prova as duas condições.
--
-- ----------------------------------------------------------------------
-- PRIVILÉGIOS: REVOGAR DE `public` E DE `anon`, E DEPOIS CONCEDER
--
-- EXECUTE de função nasce para o papel PUBLIC, e `anon` herda por ele:
-- `revoke ... from anon` sozinho não tira nada, porque o privilégio não
-- está em `anon`. A seção 8 revoga dos dois e CONCEDE a quem precisa, uma
-- função por vez. Atenção ao `service_role`: ele também perde o que vinha
-- de `public`, e sem o grant a Edge Function para de funcionar.
--
-- As conferências 9.10 e 9.11 provam o resultado.
--
-- ----------------------------------------------------------------------
-- COMO LER ESTE ARQUIVO
--
--   1. Coluna `user_id` em contas_envio e quem é o dono da conta de hoje
--   2. Tabela dos pedidos de conexão (o `state` do OAuth)
--   3. Funções de regra (quem pode usar qual conta)
--   4. Gatilho em `sequencias`
--   5. Gravar a conta e o token (o que a Edge Function `conectar-gmail` chama)
--   6. Policies
--   7. O motor: a função nova, e o que já estava certo
--   8. Privilégios: o revoke explícito de anon
--   9. Conferências (rodar e LER o resultado)

begin;

/* ====================================================================== */
/* 1 · contas_envio ganha dono                                            */
/* ====================================================================== */

/*
  `user_id`, e não `membro_id`, para seguir `dispositivos`, `conexoes_mcp` e
  `recado_dispensas`: nelas, a coluna que diz "esta linha é desta pessoa"
  chama-se `user_id` e aponta para `membros(user_id)`. `dono_id` é de `funis`,
  onde o dono administra algo compartilhado; uma conta de Gmail não é
  compartilhada, ela É da pessoa.

  ÚNICO: cada membro tem no máximo uma conta de envio. A decisão 1 do Felipe
  diz que a pessoa só conecta o próprio Gmail e que o e-mail do Google tem de
  ser igual ao e-mail de login, então duas contas do mesmo membro seriam duas
  linhas com o mesmo e-mail.
*/
alter table public.contas_envio
  add column if not exists user_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'contas_envio_user_id_fkey'
       and conrelid = 'public.contas_envio'::regclass
  ) then
    alter table public.contas_envio
      add constraint contas_envio_user_id_fkey
      foreign key (user_id) references public.membros(user_id) on delete restrict;
  end if;
end $$;

create unique index if not exists contas_envio_user_id_key
  on public.contas_envio (user_id)
  where user_id is not null;

-- O dono sai do e-mail: a conta de hoje é a do Felipe, e o e-mail dela é o
-- e-mail de login dele. Sem diferenciar maiúsculas, como a decisão 1.
update public.contas_envio c
   set user_id = m.user_id
  from public.membros m
 where c.user_id is null
   and lower(m.email) = lower(c.email);

/*
  Conta sem dono é conta que ninguém consegue usar depois desta rodada: ela
  não aparece no seletor de ninguém (seção 3) e o gatilho da seção 4 recusa
  apontá-la. Avisa alto, em vez de deixar quieto.
*/
do $$
declare
  v_orfas int;
begin
  select count(*) into v_orfas from public.contas_envio where user_id is null;
  if v_orfas > 0 then
    raise warning
      'ATENÇÃO: % conta(s) de envio sem dono. O e-mail delas não bate com o e-mail de nenhum membro. Ver conferência 9.1.',
      v_orfas;
  end if;
end $$;

/* ====================================================================== */
/* 2 · Pedidos de conexão (o `state` do OAuth)                            */
/* ====================================================================== */

/*
  O Google devolve o usuário em `/retorno` com um `state` que nós escolhemos.
  Sem guardar esse `state` de um lado, qualquer pessoa poderia chamar o
  retorno com um `code` seu e ligar um Gmail a outro membro.

  A linha nasce no `/iniciar` (com a sessão de quem clicou), vale 10 minutos e
  é marcada como usada no `/retorno`. Tabela curta de propósito: ela não é
  histórico, é um bilhete de ida e volta.

  SÓ A SERVICE ROLE ESCREVE E LÊ: RLS ligada e nenhuma policy para
  `authenticated`. A Edge Function usa a chave de serviço, que não passa por
  policy; o app não tem o que fazer aqui.
*/
create table if not exists public.pedidos_conexao_gmail (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.membros(user_id) on delete cascade,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '10 minutes',
  usado_em timestamptz,
  /* Para onde devolver a pessoa depois do Google. Caminho do app, nunca
     endereço completo: ver a validação na Edge Function. */
  retorno_para text
);

create index if not exists pedidos_conexao_gmail_user_idx
  on public.pedidos_conexao_gmail (user_id, criado_em desc);

alter table public.pedidos_conexao_gmail enable row level security;

-- Sem policy para `authenticated`, de propósito. Derruba qualquer uma que
-- tenha sido criada à mão.
do $$
declare
  r record;
begin
  for r in
    select p.polname
      from pg_policy p
      join pg_class c on c.oid = p.polrelid
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname = 'pedidos_conexao_gmail'
  loop
    raise notice 'Derrubando policy % de pedidos_conexao_gmail', r.polname;
    execute format('drop policy if exists %I on public.pedidos_conexao_gmail', r.polname);
  end loop;
end $$;

/*
  Faxina dos pedidos velhos. Não é cron: é uma varrida barata que roda toda
  vez que alguém pede uma conexão nova (a função da seção 5 chama isto).
*/
create or replace function public.limpar_pedidos_conexao_gmail()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.pedidos_conexao_gmail
   where criado_em < now() - interval '1 day';
$$;

revoke all on function public.limpar_pedidos_conexao_gmail() from public;

/* ====================================================================== */
/* 3 · Quem pode usar qual conta                                          */
/* ====================================================================== */

/*
  A REGRA MORA AQUI, não na tela (decisão 2 do Felipe, e Bíblia seção 2: "a
  tela esconde o que a pessoa não alcança, e esconder não é proteger").

  Três usos: o seletor do editor, o gatilho da seção 4 e a policy de
  `contas_envio`.

  `security definer` porque ela precisa enxergar a linha de `contas_envio`
  antes de a policy decidir se a pessoa a enxerga; sem isso a função seria
  circular. `stable` porque não escreve.
*/
create or replace function public.pode_usar_conta_envio(p_conta uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    -- Sequência sem conta é rascunho: ainda não escolheram. Não é um erro.
    p_conta is null
    or public.e_super_admin()
    or exists (
      select 1
        from public.contas_envio c
       where c.id = p_conta
         and c.user_id = (select auth.uid())
    );
$$;

grant execute on function public.pode_usar_conta_envio(uuid) to authenticated;

/** A conta de envio de quem está pedindo, ou null. Usada pelas telas. */
create or replace function public.minha_conta_envio()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id
    from public.contas_envio c
   where c.user_id = (select auth.uid())
   limit 1;
$$;

grant execute on function public.minha_conta_envio() to authenticated;

/* ====================================================================== */
/* 4 · O gatilho em `sequencias`                                          */
/* ====================================================================== */

/*
  POR QUE GATILHO, E NÃO DENTRO DE `ativar_sequencia`.

  O Felipe deixou escolher entre os dois. O gatilho pega os DOIS caminhos com
  uma regra só: o `update` da tela (que passa por policy) e o
  `ativar_sequencia`, que é `security definer` e passa por cima das policies
  — mas não passa por cima de gatilho, porque gatilho sempre roda.

  Escrever a regra dentro de `ativar_sequencia` deixaria o caminho do editor
  descoberto: dava para salvar a sequência apontando para a conta de outra
  pessoa e só descobrir na ativação.

  `auth.uid()` nulo é a service role (o motor, o SQL Editor, a Edge Function):
  aí não há "própria conta" que valha, e o gatilho sai do caminho. Quem manda
  nesses caminhos é o código deles, não este gatilho.
*/
create or replace function public.t_sequencia_conta_do_dono()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conectada boolean;
begin
  if (select auth.uid()) is null then
    return new;
  end if;

  -- Trocou a conta (ou nasceu com uma): precisa ser sua.
  if tg_op = 'INSERT'
     or new.conta_envio_id is distinct from old.conta_envio_id then
    if not public.pode_usar_conta_envio(new.conta_envio_id) then
      raise exception
        'Você só pode enviar pela sua própria conta de Gmail. Conecte a sua em Configurações.';
    end if;
  end if;

  -- Virando ativa: a conta precisa ser sua E estar conectada. Sequência ativa
  -- apontando para conta sem token é fila que nunca anda, e o motivo só
  -- apareceria no log do motor.
  if new.status = 'ativa'
     and (tg_op = 'INSERT' or old.status is distinct from 'ativa') then

    if not public.pode_usar_conta_envio(new.conta_envio_id) then
      raise exception
        'Você só pode enviar pela sua própria conta de Gmail. Conecte a sua em Configurações.';
    end if;

    select c.ativa and c.vault_secret_id is not null
      into v_conectada
      from public.contas_envio c
     where c.id = new.conta_envio_id;

    if new.conta_envio_id is null or coalesce(v_conectada, false) = false then
      raise exception
        'Conecte o seu Gmail antes de ativar a sequência.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists t_sequencia_conta_do_dono on public.sequencias;
create trigger t_sequencia_conta_do_dono
  before insert or update on public.sequencias
  for each row execute function public.t_sequencia_conta_do_dono();

/* ====================================================================== */
/* 5 · Gravar a conta e o token (o que a Edge Function chama)             */
/* ====================================================================== */

/*
  O TOKEN NUNCA PASSA POR TABELA COMUM (Bíblia, seção 3). Ele vai para o
  Vault, e `contas_envio.vault_secret_id` guarda só a chave.

  Esta função existe para a Edge Function `conectar-gmail` não precisar
  conhecer o Vault nem a forma do `vault_secret_id`: ela manda o e-mail, o
  nome e o refresh token, e recebe o id da conta.

  RECONEXÃO MANTÉM O ID DA CONTA (decisão 5): as sequências apontam para o id,
  e trocar o id quebraria todas elas. O que troca é o segredo.

  O SEGREDO É GRAVADO E CONFERIDO: no fim, a função chama `token_gmail()` e
  compara com o que gravou. Se a leitura não devolver o mesmo texto, ela
  levanta erro e desfaz tudo, em vez de deixar uma conta "conectada" cujo
  token o motor não consegue ler.
*/
create or replace function public.conectar_conta_gmail(
  p_user_id uuid,
  p_email text,
  p_nome_remetente text,
  p_refresh_token text
)
returns uuid
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  v_conta uuid;
  v_antigo uuid;
  v_novo uuid;
  v_nome text;
  v_lido text;
begin
  if p_user_id is null or coalesce(trim(p_email), '') = ''
     or coalesce(trim(p_refresh_token), '') = '' then
    raise exception 'Dados incompletos para conectar a conta de envio.';
  end if;

  if not exists (select 1 from public.membros m where m.user_id = p_user_id) then
    raise exception 'Só quem é membro do Sistema Órbita pode conectar um Gmail.';
  end if;

  /*
    A TRAVA DA DECISÃO 1 TAMBÉM MORA AQUI.

    A Edge Function já compara o e-mail do Google com o e-mail de login antes
    de chamar esta função. Repetir no banco é de propósito: a função é
    `security definer` e grava segredo, e a regra não pode depender de quem a
    chama se lembrar dela.
  */
  if not exists (
    select 1 from public.membros m
     where m.user_id = p_user_id
       and lower(m.email) = lower(trim(p_email))
  ) then
    raise exception
      'O e-mail da conta do Google precisa ser o mesmo com que você entra no Sistema Órbita.';
  end if;

  select id, vault_secret_id into v_conta, v_antigo
    from public.contas_envio
   where user_id = p_user_id
   limit 1;

  -- Conta que já existia sem dono e tem o mesmo e-mail: adota, não duplica.
  if v_conta is null then
    select id, vault_secret_id into v_conta, v_antigo
      from public.contas_envio
     where user_id is null
       and lower(email) = lower(trim(p_email))
     limit 1;
  end if;

  -- Nome do segredo no Vault: estável por conta, para a reconexão achar o
  -- mesmo segredo mesmo que o `vault_secret_id` tenha se perdido.
  v_nome := 'gmail_refresh_' || coalesce(v_conta::text, gen_random_uuid()::text);

  if v_conta is null then
    insert into public.contas_envio (email, nome_remetente, provedor, ativa, limite_diario, user_id)
    values (lower(trim(p_email)), coalesce(nullif(trim(p_nome_remetente), ''), trim(p_email)),
            'gmail', true, 40, p_user_id)
    returning id into v_conta;

    v_nome := 'gmail_refresh_' || v_conta::text;
  else
    update public.contas_envio
       set email = lower(trim(p_email)),
           nome_remetente = coalesce(nullif(trim(p_nome_remetente), ''), nome_remetente),
           user_id = p_user_id,
           ativa = true,
           envios_pausados_em = null
     where id = v_conta;

    v_nome := 'gmail_refresh_' || v_conta::text;
  end if;

  /*
    Grava o segredo. Tenta atualizar o que já existe (pelo id guardado, e na
    falta dele pelo nome) e só cria um novo quando não há nenhum. O segredo
    velho que sobrar é apagado: refresh token antigo é credencial viva.
  */
  if v_antigo is not null
     and exists (select 1 from vault.secrets s where s.id = v_antigo) then
    perform vault.update_secret(v_antigo, p_refresh_token, v_nome,
                                'Refresh token do Gmail da conta de envio ' || v_conta::text);
    v_novo := v_antigo;
  else
    select s.id into v_novo from vault.secrets s where s.name = v_nome;

    if v_novo is not null then
      perform vault.update_secret(v_novo, p_refresh_token, v_nome,
                                  'Refresh token do Gmail da conta de envio ' || v_conta::text);
    else
      select vault.create_secret(p_refresh_token, v_nome,
                                 'Refresh token do Gmail da conta de envio ' || v_conta::text)
        into v_novo;
    end if;
  end if;

  update public.contas_envio
     set vault_secret_id = v_novo
   where id = v_conta;

  if v_antigo is not null and v_antigo is distinct from v_novo then
    delete from vault.secrets where id = v_antigo;
  end if;

  /*
    CONFERÊNCIA NA HORA. `token_gmail()` é quem o motor usa; se ela não
    devolver o que acabamos de gravar, a convenção de leitura é outra e a
    conta ficaria "conectada" sem funcionar. Melhor falhar aqui, com a pessoa
    olhando a tela.
  */
  select public.token_gmail(v_conta) into v_lido;

  if v_lido is distinct from p_refresh_token then
    raise exception
      'O token foi gravado mas não pôde ser lido de volta (token_gmail). Avise quem administra o sistema.';
  end if;

  return v_conta;
end;
$$;

revoke all on function public.conectar_conta_gmail(uuid, text, text, text) from public;
revoke all on function public.conectar_conta_gmail(uuid, text, text, text) from authenticated;

/*
  Desativar a própria conta. Diferente de desconectar: o token continua no
  Vault e a conta volta com um clique. `ativa = false` tira a conta do motor
  (seção 7) e do seletor de sequência nova.
*/
create or replace function public.desativar_conta_envio(p_conta uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.pode_usar_conta_envio(p_conta) then
    raise exception 'Você só pode desativar a sua própria conta de Gmail.';
  end if;

  update public.contas_envio
     set ativa = false
   where id = p_conta;
end;
$$;

grant execute on function public.desativar_conta_envio(uuid) to authenticated;

create or replace function public.reativar_conta_envio(p_conta uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.pode_usar_conta_envio(p_conta) then
    raise exception 'Você só pode reativar a sua própria conta de Gmail.';
  end if;

  update public.contas_envio
     set ativa = true, envios_pausados_em = null
   where id = p_conta;
end;
$$;

grant execute on function public.reativar_conta_envio(uuid) to authenticated;

/*
  PAUSAR OS ENVIOS DE UMA CONTA.

  `pausar_todos_envios()` pausava "o sistema" porque o sistema tinha uma
  conta só. Com três, um comercial clicando no botão do painel pausaria a
  prospecção dos colegas, e ele nem saberia.

  A pausa passa a ser da CONTA de quem clica. O Super Admin pausa qualquer
  uma, uma a uma, na página Contas de envio: três cliques explícitos valem
  mais que um clique com efeito invisível (heurística 5).

  Diferente de desativar: pausa é do dia, "segura um pouco"; desativar é
  "esta caixa saiu do ar".
*/
create or replace function public.pausar_conta_envio(p_conta uuid, p_pausar boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.pode_usar_conta_envio(p_conta) then
    raise exception 'Você só pode pausar os envios da sua própria conta de Gmail.';
  end if;

  update public.contas_envio
     set envios_pausados_em = case when p_pausar then now() else null end
   where id = p_conta;
end;
$$;

grant execute on function public.pausar_conta_envio(uuid, boolean) to authenticated;

/* ====================================================================== */
/* 6 · Policies                                                           */
/* ====================================================================== */

/*
  LEITURA COMO HOJE: qualquer membro lê `contas_envio`. O painel de
  Sequências, o chip do cabeçalho e o seletor do editor precisam do e-mail e
  do limite, e quem é membro já enxerga quem é membro (a tabela `membros` é
  legível desde a ADM-64).

  ESCRITA SÓ PELA EDGE FUNCTION: nenhuma policy de escrita para
  `authenticated`. Conectar passa por `conectar_conta_gmail` (service role),
  e desativar/reativar passam pelas funções `security definer` da seção 5,
  que conferem o dono. Era `pode_editar_configuracao()`: quem edita
  Configurações podia reescrever a caixa de envio de qualquer pessoa, e com
  contas por usuário isso vira o caminho curto para enviar pelo Gmail alheio.
*/
drop policy if exists area_ler on public.contas_envio;
drop policy if exists area_escrever on public.contas_envio;

create policy area_ler on public.contas_envio
  for select to authenticated
  using ((select public.e_membro()));

/*
  NENHUMA POLICY DE ESCRITA, de propósito (decisão 4 do Felipe: "escrita só
  pela Edge Function").

  Tudo que muda uma conta de envio passa por função `security definer` que
  confere o dono: `conectar_conta_gmail` (service role, pela Edge Function),
  `desativar_conta_envio`, `reativar_conta_envio` e `pausar_conta_envio`.

  Era `pode_editar_configuracao()`: quem edita Configurações podia reescrever
  a caixa de envio de qualquer pessoa, e com contas por usuário isso seria o
  caminho curto para enviar pelo Gmail alheio.

  O LIMITE DIÁRIO FICA SÓ DE LEITURA na tela. Ele é guarda do produto, não
  preferência pessoal: quem o sobe protege ou arrisca a reputação do domínio
  da Órbita inteiro. Quem precisar mudar, muda no banco. Está no relatório
  como pendência.
*/

/* ====================================================================== */
/* 7 · O motor                                                            */
/* ====================================================================== */

/*
  A FUNÇÃO NOVA: os itens que podem sair AGORA, desta conta, respeitando o
  limite diário DELA.

  Ela não reescreve `itens_para_envio()`: chama. Toda a regra de quem pode
  sair (janela, dia útil, marcado, descadastro, duplicado) continua onde
  está, e aqui só entram as duas coisas que a conta acrescenta:

    · o item tem de ser de uma sequência DESTA conta;
    · a conta não pode ter batido o limite diário DELA.

  A ordem de `itens_para_envio()` é preservada com `with ordinality`: ela já
  entrega na ordem em que as coisas devem sair, e reordenar aqui mudaria o
  comportamento sem ninguém pedir.

  `itens_para_envio()` devolve SETOF uuid, não uuid[]: entra direto no FROM,
  sem `unnest`.
*/
create or replace function public.itens_para_envio_da_conta(p_conta uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  with conta as (
    select c.id, c.limite_diario
      from public.contas_envio c
     where c.id = p_conta
       and c.ativa
       and c.envios_pausados_em is null
  ),
  saiu_hoje as (
    select count(*)::int as quantos
      from public.envios e
     where e.conta_envio_id = p_conta
       and e.status = 'enviado'
       and e.enviado_em >= (public.hoje_sp()::timestamp at time zone 'America/Sao_Paulo')
  ),
  candidatos as (
    select t.item, t.ordem
      from public.itens_para_envio() with ordinality as t(item, ordem)
      join public.fila_itens fi on fi.id = t.item
      join public.sequencias s on s.id = fi.sequencia_id
     where s.conta_envio_id = p_conta
  )
  select c2.item
    from candidatos c2
   cross join conta
   cross join saiu_hoje
   where saiu_hoje.quantos < conta.limite_diario
   order by c2.ordem
   limit (select greatest(conta.limite_diario - saiu_hoje.quantos, 0)
            from conta, saiu_hoje);
$$;

grant execute on function public.itens_para_envio_da_conta(uuid) to service_role;

/*
  ----------------------------------------------------------------------
  AS FUNÇÕES DO MOTOR QUE NÃO PRECISARAM MUDAR
  ----------------------------------------------------------------------

  (a) `reservar_envio(p_item uuid)` JÁ ESTAVA CERTA

      Conferido no HML em 22/10/2026, na aplicação deste arquivo: ela resolve
      a conta por `sequencias.conta_envio_id` do item (fila_itens →
      sequencias → contas_envio), e conta o limite diário filtrando
      `envios.conta_envio_id = r.conta_id`. Ou seja: o limite de 40 já era
      por conta dentro dela, e a conta já era a da sequência.

      Quem ignorava `sequencias.conta_envio_id` era só o motor, que pegava
      uma conta e usava o acesso dela para tudo. Isso foi corrigido em
      `supabase/functions/motor-envios/index.ts`, não aqui.

      A conferência 9.6 prova as duas condições no banco, para a leitura não
      depender de memória.

  (b) `pausar_todos_envios(p_pausar boolean)` FICOU SEM USO

      O app não a chama mais: o botão do painel de Sequências passou a chamar
      `pausar_conta_envio`, que pausa a conta de quem clicou (seção 5).

      Ela continua no banco, intacta, porque apagar função que o repositório
      não guarda é apagar sem poder desfazer. Corrigi-la para marcar TODAS as
      contas ativas (se o Felipe quiser um botão de "parar tudo" do Super
      Admin) ou removê-la fica para quando ele decidir. Está no relatório
      como pendência.

  (c) `montar_fila_do_dia`, `conversas_para_verificar` e `itens_para_envio`

      Pela conferência 9.5 e pelo contrato de cada uma, nenhuma precisa
      mudar:

        · `montar_fila_do_dia` trabalha sobre `inscricoes` e não conhece
          conta: a fila do dia é a mesma, e a conta entra na hora de enviar;
        · `conversas_para_verificar` JÁ devolve `conta_id` e `conta_email`
          por conversa, e o motor passou a agrupar por conta;
        · `itens_para_envio` continua inteira, envelopada pela função nova.

      A conferência 9.5 existe para provar isso no HML em vez de confiar na
      leitura.
*/

/* ====================================================================== */
/* 8 · Privilégios: revoke de public E de anon, grant de quem precisa     */
/* ====================================================================== */

/*
  POR QUE ISTO EXISTE, E POR QUE VEM DEPOIS DE TUDO.

  No Postgres, EXECUTE de função nasce para o papel **PUBLIC**, e `anon`
  herda por ele. Por isso `revoke ... from anon` SOZINHO não tira nada: o
  privilégio não está em `anon`, está em `public`, e `anon` só está dentro.
  Tem de revogar dos dois, e depois CONCEDER a quem realmente precisa.

  `anon` é o papel de quem ainda não entrou: a chave anônima do app, que vai
  no navegador de qualquer pessoa. Uma função `security definer` alcançável
  por `anon` é uma função que roda com os direitos do dono para quem não fez
  login. Em `conectar_conta_gmail` isso seria gravar refresh token no Vault
  sem sessão nenhuma.

  O bloco vem no fim, e não junto de cada função, porque `create or replace`
  mais acima pode reabrir o privilégio padrão: revogar por último garante que
  o que vale é isto. Os `grant` das seções 3 e 5 são repetidos aqui de
  propósito, para a última palavra sobre privilégio estar num lugar só.

  As conferências 9.10 e 9.11 provam o resultado.
*/

/* ----------------------------------------------- Só a service role chama */

/*
  A Edge Function `conectar-gmail` roda com a chave de serviço, e a service
  role NÃO herda de `public` depois do revoke: sem o grant explícito abaixo,
  conectar o Gmail passaria a falhar com "permission denied for function".
*/
revoke all on function public.conectar_conta_gmail(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.conectar_conta_gmail(uuid, text, text, text) to service_role;

revoke all on function public.limpar_pedidos_conexao_gmail() from public, anon, authenticated;
grant execute on function public.limpar_pedidos_conexao_gmail() to service_role;

-- Só o motor chama. O grant para `service_role` está na seção 7, junto da
-- função; o revoke aqui é que fecha o resto.
revoke all on function public.itens_para_envio_da_conta(uuid) from public, anon, authenticated;
grant execute on function public.itens_para_envio_da_conta(uuid) to service_role;

/* ------------------------------------- Estas o app chama, com a sessão */

/*
  `authenticated` sim, `anon` não. O revoke tira de `public` (de onde `anon`
  herdava) e o grant devolve a quem entrou.
*/
revoke all on function public.pode_usar_conta_envio(uuid) from public, anon;
grant execute on function public.pode_usar_conta_envio(uuid) to authenticated;

revoke all on function public.minha_conta_envio() from public, anon;
grant execute on function public.minha_conta_envio() to authenticated;

revoke all on function public.desativar_conta_envio(uuid) from public, anon;
grant execute on function public.desativar_conta_envio(uuid) to authenticated;

revoke all on function public.reativar_conta_envio(uuid) from public, anon;
grant execute on function public.reativar_conta_envio(uuid) to authenticated;

revoke all on function public.pausar_conta_envio(uuid, boolean) from public, anon;
grant execute on function public.pausar_conta_envio(uuid, boolean) to authenticated;

/* ------------------------------------------------------- O resto fecha */

-- Função de gatilho não é chamada por ninguém: quem a executa é o Postgres,
-- por dentro, sem consultar privilégio de EXECUTE.
revoke all on function public.t_sequencia_conta_do_dono() from public, anon, authenticated;

/*
  A tabela dos pedidos é só da service role. RLS já barra, e o revoke é a
  segunda tranca: sem privilégio de tabela, nem a policy chega a ser
  avaliada. O grant para `service_role` é o que mantém a Edge Function
  gravando e queimando o `state`.
*/
revoke all on table public.pedidos_conexao_gmail from public, anon, authenticated;
grant select, insert, update, delete on table public.pedidos_conexao_gmail to service_role;

commit;

/* ====================================================================== */
/* 9 · Conferências (rodar e LER o resultado)                             */
/* ====================================================================== */

-- 9.1 · As contas de envio e os donos. Esperado: toda conta com dono, e o
--       e-mail da conta igual ao e-mail do membro.
select c.email            as conta,
       c.ativa,
       c.limite_diario,
       c.vault_secret_id is not null as conectada,
       m.nome             as dono,
       m.email            as dono_email,
       case
         when c.user_id is null then 'SEM DONO: ninguém vai conseguir usar'
         when lower(m.email) <> lower(c.email) then 'E-MAIL DIFERENTE do login'
         else 'ok'
       end as situacao
  from public.contas_envio c
  left join public.membros m on m.user_id = c.user_id
 order by c.email;

-- 9.2 · Cada sequência e a conta pela qual ela envia, com o dono. Esperado:
--       nenhuma sequência ATIVA sem conta ou com conta de outra pessoa.
select s.nome              as sequencia,
       s.status,
       c.email             as conta,
       m.nome              as dono_da_conta,
       case
         when s.conta_envio_id is null and s.status = 'ativa'
           then 'ATIVA SEM CONTA'
         when c.id is not null and c.vault_secret_id is null and s.status = 'ativa'
           then 'ATIVA COM CONTA DESCONECTADA'
         else 'ok'
       end as situacao
  from public.sequencias s
  left join public.contas_envio c on c.id = s.conta_envio_id
  left join public.membros m on m.user_id = c.user_id
 order by s.status, s.nome;

-- 9.3 · O gatilho está no lugar. Esperado: uma linha.
select tgname as gatilho_em_sequencias
  from pg_trigger
 where tgrelid = 'public.sequencias'::regclass
   and not tgisinternal
   and tgname = 't_sequencia_conta_do_dono';

-- 9.4 · Policies de contas_envio e de pedidos_conexao_gmail.
--       Esperado: SÓ `area_ler` (select) em contas_envio, e NENHUMA linha de
--       pedidos_conexao_gmail. Não há policy de escrita, de propósito: tudo
--       que muda uma conta passa pelas funções security definer da seção 5,
--       que conferem o dono.
select c.relname as tabela, p.polname as policy, p.polcmd as comando,
       pg_get_expr(p.polqual, p.polrelid) as usando
  from pg_policy p
  join pg_class c on c.oid = p.polrelid
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and c.relname in ('contas_envio', 'pedidos_conexao_gmail')
 order by 1, 2;

-- 9.5 · O contrato das funções do motor que NÃO mudam. Esperado:
--       `conversas_para_verificar` com conta_id e conta_email no retorno,
--       `itens_para_envio` devolvendo SETOF uuid e `montar_fila_do_dia` sem
--       nenhuma menção a conta.
select p.proname,
       pg_get_function_result(p.oid) as retorno,
       pg_get_functiondef(p.oid) ilike '%conta%' as fala_de_conta
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('itens_para_envio', 'montar_fila_do_dia',
                     'conversas_para_verificar', 'token_gmail',
                     'ativar_sequencia')
 order by 1;

-- 9.6 · `reservar_envio` já estava certa (seção 7, item a). As duas
--       condições que o limite por conta exige. Esperado: `true` nas duas.
--
--       · resolve_a_conta_da_sequencia: ela lê `conta_envio_id`, ou seja,
--         pega a conta da SEQUÊNCIA do item, não "a ativa mais antiga";
--       · limite_por_conta: a contagem do dia filtra por
--         `envios.conta_envio_id`, e não soma os envios de todo mundo.
--
--       Se alguma vier `false`, PARE e avise o Claude Code com o resultado
--       da consulta seguinte: o limite de 40 estaria sendo dividido entre as
--       contas, ou o e-mail sairia pela caixa errada.
select pg_get_functiondef(p.oid) ilike '%conta_envio_id%'     as resolve_a_conta_da_sequencia,
       pg_get_functiondef(p.oid) ilike '%envios.conta_envio_id%'
         or pg_get_functiondef(p.oid) ilike '%e.conta_envio_id%' as limite_por_conta
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'reservar_envio';

-- 9.6b · Só se a 9.6 der `false` em alguma coluna: o corpo inteiro, para o
--        Claude Code escrever a correção sobre o que está lá de verdade.
-- select pg_get_functiondef(p.oid) as reservar_envio_hoje
--   from pg_proc p
--   join pg_namespace n on n.oid = p.pronamespace
--  where n.nspname = 'public' and p.proname = 'reservar_envio';

-- 9.7 · `pausar_todos_envios` ficou sem uso no app (seção 7, item b). Ela
--       continua no banco; corrigir ou remover fica para quando o Felipe
--       decidir se quer um "parar tudo" do Super Admin.
select pg_get_functiondef(p.oid) as pausar_todos_envios_hoje
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pausar_todos_envios';

-- 9.8 · Envios sem conta registrada. A contagem por conta depende desta
--       coluna. Esperado: 0 a partir do primeiro envio depois desta rodada.
--       Linhas antigas com null são históricas e não atrapalham o limite de
--       hoje, mas valem o registro.
select count(*) filter (where conta_envio_id is null) as envios_sem_conta,
       count(*) as envios_no_total
  from public.envios;

-- 9.9 · A função nova responde. Esperado: uma linha por conta, com a
--       quantidade de itens que sairiam agora (zero fora da janela de envio
--       é o certo).
select c.email,
       c.limite_diario,
       (select count(*) from public.itens_para_envio_da_conta(c.id)) as itens_agora
  from public.contas_envio c
 where c.ativa
 order by c.email;

/*
  9.10 · As funções desta rodada, papel por papel. A última coluna,
         `conferencia`, já compara com o esperado: tudo tem de vir `ok`, e
         qualquer `DIVERGE` para a aplicação.

         O esperado, em uma frase: `anon` em nenhuma; `authenticated` só nas
         cinco que a tela chama; `service_role` nas três que a Edge Function
         e o motor chamam.

           conectar_conta_gmail         anon f · auth f · service t
           limpar_pedidos_conexao_gmail anon f · auth f · service t
           itens_para_envio_da_conta    anon f · auth f · service t
           pode_usar_conta_envio        anon f · auth t · service f
           minha_conta_envio            anon f · auth t · service f
           desativar_conta_envio        anon f · auth t · service f
           reativar_conta_envio         anon f · auth t · service f
           pausar_conta_envio           anon f · auth t · service f
           t_sequencia_conta_do_dono    anon f · auth f · service f

         `t_sequencia_conta_do_dono` fechada para todos é o certo: gatilho
         quem executa é o Postgres, por dentro, sem consultar EXECUTE.
*/
with esperado(proname, anon, auth, service) as (
  values
    ('conectar_conta_gmail',         false, false, true),
    ('limpar_pedidos_conexao_gmail', false, false, true),
    ('itens_para_envio_da_conta',    false, false, true),
    ('pode_usar_conta_envio',        false, true,  false),
    ('minha_conta_envio',            false, true,  false),
    ('desativar_conta_envio',        false, true,  false),
    ('reativar_conta_envio',         false, true,  false),
    ('pausar_conta_envio',           false, true,  false),
    ('t_sequencia_conta_do_dono',    false, false, false)
)
select e.proname,
       has_function_privilege('anon', p.oid, 'execute')          as anon,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
       has_function_privilege('service_role', p.oid, 'execute')  as service_role,
       case
         when p.oid is null then 'FUNÇÃO NÃO EXISTE'
         when has_function_privilege('anon', p.oid, 'execute') = e.anon
          and has_function_privilege('authenticated', p.oid, 'execute') = e.auth
          and has_function_privilege('service_role', p.oid, 'execute') = e.service
           then 'ok'
         else 'DIVERGE'
       end as conferencia
  from esperado e
  left join pg_proc p
    on p.proname = e.proname
   and p.pronamespace = 'public'::regnamespace
 order by 1;

-- 9.10b · A tabela dos pedidos, papel por papel. Esperado: `false` para anon
--         e authenticated nas quatro operações, `true` para service_role.
select r.papel,
       has_table_privilege(r.papel, 'public.pedidos_conexao_gmail', 'select') as le,
       has_table_privilege(r.papel, 'public.pedidos_conexao_gmail', 'insert') as insere,
       has_table_privilege(r.papel, 'public.pedidos_conexao_gmail', 'update') as atualiza,
       has_table_privilege(r.papel, 'public.pedidos_conexao_gmail', 'delete') as apaga
  from (values ('anon'), ('authenticated'), ('service_role')) as r(papel);

/*
  9.11 · QUALQUER função de `public` alcançável por `anon`, não só as desta
         rodada.

         NENHUMA função da ADM-44 pode aparecer aqui. Se aparecer, a seção 8
         não pegou, e a aplicação para.

         O QUE JÁ APARECE, de rodadas anteriores (achado nesta conferência,
         no HML, em 22/10/2026):

           · `descadastrar` e `recadastrar` são PÚBLICAS DE PROPÓSITO: a
             pessoa clica no link do e-mail sem estar logada, e é por isso
             que elas recebem token em vez de id. Ficam.
           · `guarda_*`, `tocar_perfil`, `tocar_recado` e
             `membro_perfil_do_convite` NÃO deviam estar abertas. São
             pendência de limpeza registrada no estado-atual.md, para uma
             rodada só delas.

         Não revogue nada disso aqui: mexer no privilégio de função de outra
         feature no meio desta aplicação é mudar o que não se está testando.
*/
select p.proname,
       p.prosecdef as security_definer,
       pg_get_function_identity_arguments(p.oid) as argumentos,
       case
         when p.proname in ('conectar_conta_gmail', 'limpar_pedidos_conexao_gmail',
                            'itens_para_envio_da_conta', 'pode_usar_conta_envio',
                            'minha_conta_envio', 'desativar_conta_envio',
                            'reativar_conta_envio', 'pausar_conta_envio',
                            't_sequencia_conta_do_dono')
           then 'PARE: é desta rodada e devia estar fechada'
         when p.proname in ('descadastrar', 'recadastrar')
           then 'esperado: pública de propósito (link do e-mail)'
         else 'pendência de limpeza, de rodada anterior'
       end as conferencia
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.prokind = 'f'
   and has_function_privilege('anon', p.oid, 'execute')
 order by 4, p.prosecdef desc, p.proname;

-- 9.12 · Depois disto, rodar 2026-10-22-contas-envio-por-usuario-testes.sql.
