-- Sistema Órbita · molPay · Testes de banco da faixa na proposta e da RAP na lista
--
-- Rodar no SQL Editor DEPOIS de aplicar
-- `2026-10-30-molpay-faixa-na-proposta-e-rap-na-lista.sql`.
--
-- NÃO ALTERA NADA: o arquivo inteiro roda dentro de uma transação que termina
-- em `rollback`. Se parar no meio por uma falha, a própria exceção aborta a
-- transação, e nada fica gravado.
--
-- O que ele prova:
--   1. `vw_negocios_lista` expõe rap, rap_cliente, rap_adquirente,
--      rap_calculo e rap_alertas, e rap = rap_cliente + rap_adquirente
--   2. `criar_proposta` leva a faixa das cobranças do negócio
--   3. a cobrança de faixa Escala NÃO entra em `propostas.total_mensal`
--   4. `adicionar_produto_proposta` leva a faixa do catálogo
--   5. `nova_versao_proposta` leva a faixa da versão anterior
--   6. a trava recusa trocar `linhas_negocio.calculo` com negócio aberto
--   7. a trava LIBERA a troca quando não há negócio aberto na linha
--
-- COMO ELE SE PASSA POR UM USUÁRIO: igual aos testes da ADM-44, com uma
-- conexão MCP de mentira e um JWT montado à mão, que é o caminho que
-- `e_membro()` aceita sem cookie de aparelho.

begin;

/* ---------------------------------------------------------- Preparação */

create temporary table t_cobaia on commit drop as
select m.user_id, m.email
  from public.membros m
 where m.super_admin
 order by m.criado_em
 limit 1;

do $$
begin
  if not exists (select 1 from t_cobaia) then
    raise exception 'Sem Super Admin no banco: não dá para rodar os testes.';
  end if;
end $$;

-- A linha molPay e os produtos que a migração criou.
create temporary table t_molpay on commit drop as
select l.id as linha_id,
       (select id from public.produtos where nome = 'Completo' and linha_negocio_id = l.id) as completo_id,
       (select id from public.produtos where nome = 'Marketplace' and linha_negocio_id = l.id) as marketplace_id
  from public.linhas_negocio l
 where l.calculo = 'molpay'
 limit 1;

do $$
begin
  if not exists (select 1 from t_molpay where completo_id is not null) then
    raise exception 'Catálogo molPay não encontrado: rode molpay-politica-fap.sql antes.';
  end if;
end $$;

/* ------------------------------------------------- 1. A view da lista */

do $$
declare v_faltando text;
begin
  select string_agg(c.nome, ', ')
    into v_faltando
  from (values ('rap'),('rap_cliente'),('rap_adquirente'),('rap_calculo'),('rap_alertas')) as c(nome)
  where not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'vw_negocios_lista' and column_name = c.nome
  );

  if v_faltando is not null then
    raise exception '1. FALHOU: vw_negocios_lista não expõe: %', v_faltando;
  end if;
  raise notice '1.1 OK: vw_negocios_lista expõe a RAP e a quebra dela.';
end $$;

do $$
declare v_fora integer;
begin
  select count(*) into v_fora
  from public.negocios
  where round(rap, 2) is distinct from round(rap_cliente + rap_adquirente, 2);

  if v_fora > 0 then
    raise exception '1.2 FALHOU: % negócio(s) com rap <> rap_cliente + rap_adquirente.', v_fora;
  end if;
  raise notice '1.2 OK: em todo negócio, rap = rap_cliente + rap_adquirente.';
end $$;

/* --------------------------------- Vira o Super Admin para o resto */

create temporary table t_conexao on commit drop as
select c.id
  from public.conexoes_mcp c
 where c.user_id = (select user_id from t_cobaia)
 limit 1;

do $$
declare v_user uuid := (select user_id from t_cobaia);
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
exception when others then
  raise exception 'Não foi possível assumir o usuário cobaia: %', sqlerrm;
end $$;

/* ------------------------------- 2 e 3. criar_proposta leva a faixa */

create temporary table t_cenario on commit drop as
select n.id as negocio_id
  from public.negocios n
  join public.funil_etapas e on e.id = n.etapa_id
 where e.natureza is distinct from 'ganho'
   and e.natureza is distinct from 'perdido'
   and e.natureza is distinct from 'cancelado'
   and e.natureza is distinct from 'finalizado'
 order by n.criado_em
 limit 1;

do $$
declare
  v_neg uuid := (select negocio_id from t_cenario);
  v_completo uuid := (select completo_id from t_molpay);
  v_prop uuid;
  v_escala integer;
  v_mensal numeric;
  v_esperado numeric;
begin
  if v_neg is null then
    raise notice '2. PULADO: não há negócio aberto no banco para montar o cenário.';
    return;
  end if;

  -- O negócio ganha o Completo; o gatilho copia as cobranças com a faixa.
  delete from public.negocio_produtos where negocio_id = v_neg;
  insert into public.negocio_produtos (negocio_id, produto_id, quantidade) values (v_neg, v_completo, 1);

  v_prop := public.criar_proposta(v_neg, 'completa');

  select count(*) into v_escala
  from public.proposta_itens i join public.proposta_cobrancas c on c.proposta_item_id = i.id
  where i.proposta_id = v_prop and c.faixa = 'escala';

  if v_escala = 0 then
    raise exception '2. FALHOU: a proposta nasceu sem nenhuma cobrança na faixa Escala.';
  end if;
  raise notice '2. OK: criar_proposta levou % cobrança(s) da faixa Escala.', v_escala;

  -- 3. O total mensal ignora a faixa Escala.
  select total_mensal into v_mensal from public.propostas where id = v_prop;

  select coalesce(sum(public.valor_cobranca(c.forma, c.valor, i.quantidade, c.volume_mensal_estimado, c.quantidade)), 0)
    into v_esperado
  from public.proposta_itens i join public.proposta_cobrancas c on c.proposta_item_id = i.id
  where i.proposta_id = v_prop and c.frequencia = 'mensal' and c.faixa = 'todas';

  if round(v_mensal, 2) is distinct from round(v_esperado, 2) then
    raise exception '3. FALHOU: total_mensal % e o esperado sem a Escala é %.', v_mensal, v_esperado;
  end if;
  raise notice '3. OK: a cobrança da faixa Escala ficou fora do total mensal da proposta.';
end $$;

/* ------------------- 4. adicionar_produto_proposta leva a faixa */

do $$
declare
  v_neg uuid := (select negocio_id from t_cenario);
  v_mkt uuid := (select marketplace_id from t_molpay);
  v_prop uuid;
  v_sem_faixa integer;
begin
  if v_neg is null or v_mkt is null then
    raise notice '4. PULADO: sem cenário ou sem o produto Marketplace.';
    return;
  end if;

  select id into v_prop from public.propostas where negocio_id = v_neg and status = 'rascunho' order by criado_em desc limit 1;
  if v_prop is null then
    raise notice '4. PULADO: nenhum rascunho para acrescentar produto.';
    return;
  end if;

  perform public.adicionar_produto_proposta(v_prop, v_mkt, 1);

  -- Toda cobrança copiada precisa casar com a faixa do catálogo.
  select count(*) into v_sem_faixa
  from public.proposta_itens i
  join public.proposta_cobrancas c on c.proposta_item_id = i.id
  join public.produto_cobrancas pc
    on pc.produto_id = i.produto_id and pc.forma = c.forma and pc.frequencia = c.frequencia and pc.ordem = c.ordem
  where i.proposta_id = v_prop and i.produto_id = v_mkt and pc.faixa is distinct from c.faixa;

  if v_sem_faixa > 0 then
    raise exception '4. FALHOU: % cobrança(s) do produto acrescentado vieram com a faixa errada.', v_sem_faixa;
  end if;
  raise notice '4. OK: adicionar_produto_proposta trouxe a faixa do catálogo.';
end $$;

/* --------------------------- 5. nova_versao_proposta leva a faixa */

do $$
declare
  v_neg uuid := (select negocio_id from t_cenario);
  v_prop uuid; v_nova uuid;
  v_antes integer; v_depois integer;
begin
  if v_neg is null then
    raise notice '5. PULADO: sem cenário.';
    return;
  end if;

  select id into v_prop from public.propostas where negocio_id = v_neg and status = 'rascunho' order by criado_em desc limit 1;
  if v_prop is null then
    raise notice '5. PULADO: nenhum rascunho para versionar.';
    return;
  end if;

  -- Nova versão só sai de aprovada, enviada ou recusada.
  update public.propostas set status = 'aprovada' where id = v_prop;

  select count(*) into v_antes
  from public.proposta_itens i join public.proposta_cobrancas c on c.proposta_item_id = i.id
  where i.proposta_id = v_prop and c.faixa = 'escala';

  v_nova := public.nova_versao_proposta(v_prop);

  select count(*) into v_depois
  from public.proposta_itens i join public.proposta_cobrancas c on c.proposta_item_id = i.id
  where i.proposta_id = v_nova and c.faixa = 'escala';

  if v_antes is distinct from v_depois then
    raise exception '5. FALHOU: a versão anterior tinha % cobrança(s) na Escala e a nova tem %.', v_antes, v_depois;
  end if;
  raise notice '5. OK: nova_versao_proposta copiou a faixa (% na Escala).', v_depois;
end $$;

/* --------------------- 6 e 7. A trava do cálculo da linha */

do $$
declare
  v_linha uuid := (select linha_id from t_molpay);
  v_neg uuid := (select negocio_id from t_cenario);
  v_recusou boolean := false;
begin
  if v_neg is null then
    raise notice '6. PULADO: sem negócio aberto com produto da linha.';
    return;
  end if;

  begin
    update public.linhas_negocio set calculo = 'padrao' where id = v_linha;
  exception when others then
    v_recusou := true;
  end;

  if not v_recusou then
    raise exception '6. FALHOU: a troca do cálculo passou mesmo com negócio aberto na linha.';
  end if;
  raise notice '6. OK: a trava recusou trocar o cálculo com negócio aberto.';
end $$;

do $$
declare
  v_linha uuid;
  v_passou boolean := true;
begin
  -- Uma linha sem produto em negócio aberto: a troca tem de passar.
  insert into public.linhas_negocio (nome, ordem, calculo)
  values ('Linha de teste da trava', 999, 'padrao')
  returning id into v_linha;

  begin
    update public.linhas_negocio set calculo = 'molpay' where id = v_linha;
  exception when others then
    v_passou := false;
  end;

  if not v_passou then
    raise exception '7. FALHOU: a trava barrou uma linha sem negócio aberto.';
  end if;
  raise notice '7. OK: a trava libera a troca quando não há negócio aberto.';
end $$;

rollback;
