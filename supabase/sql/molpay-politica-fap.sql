-- =========================================================
-- molPay: política comercial, faixas de cobrança e FAP
-- Sistema Órbita · 30/10/2026 · rodar no HML, validar, depois no PROD
-- =========================================================

-- 1) Tipo de cálculo da linha de negócio
alter table linhas_negocio add column if not exists calculo text not null default 'padrao'
  check (calculo in ('padrao','molpay'));

-- 2) Política comercial da linha (parâmetros da política)
create table if not exists linha_politica (
  linha_negocio_id uuid primary key references linhas_negocio(id) on delete cascade,
  piloto_tpv_acumulado numeric not null default 1000000 check (piloto_tpv_acumulado >= 0),
  piloto_dias integer not null default 180 check (piloto_dias >= 0),
  escala_tpv_mensal numeric not null default 10000000 check (escala_tpv_mensal >= 0),
  devolucao_meses integer not null default 18 check (devolucao_meses >= 0),
  devolucao_pct_fatura numeric not null default 50 check (devolucao_pct_fatura between 0 and 100),
  comissao_tpv_pct numeric not null default 0.30 check (comissao_tpv_pct between 0 and 100),
  comissao_por_revenda numeric not null default 10 check (comissao_por_revenda >= 0),
  desconto_max_unico numeric not null default 1000 check (desconto_max_unico >= 0),
  adesao_padrao_pct numeric not null default 50 check (adesao_padrao_pct between 0 and 100),
  rampa_padrao_meses integer not null default 6 check (rampa_padrao_meses between 1 and 12),
  atualizado_em timestamptz not null default now()
);
alter table linha_politica enable row level security;
create policy area_ler on linha_politica for select to authenticated using ((select e_membro()));
create policy area_escrever on linha_politica for all to authenticated
  using ((select pode_editar_configuracao())) with check ((select pode_editar_configuracao()));
create trigger t_linha_politica_atualizado before update on linha_politica
  for each row execute function atualizar_atualizado_em();

-- 3) Papel do produto na composição
alter table produtos add column if not exists papel text
  check (papel in ('base','adicional','pacote'));

-- 4) Faixa da cobrança (todas = vale fora do piloto; escala = só na faixa Escala)
alter table produto_cobrancas  add column if not exists faixa text not null default 'todas' check (faixa in ('todas','escala'));
alter table negocio_cobrancas  add column if not exists faixa text not null default 'todas' check (faixa in ('todas','escala'));
alter table proposta_cobrancas add column if not exists faixa text not null default 'todas' check (faixa in ('todas','escala'));

-- 5) Premissas do negócio (base do TPV e depreciador)
create table if not exists negocio_premissas (
  negocio_id uuid primary key references negocios(id) on delete cascade,
  revendas_carteira integer check (revendas_carteira >= 0),
  ticket_medio_mensal numeric check (ticket_medio_mensal >= 0),
  pct_splitado numeric check (pct_splitado between 0 and 100),
  pct_adesao numeric check (pct_adesao between 0 and 100),
  meses_rampa integer check (meses_rampa between 1 and 12),
  origem text not null default 'informado' check (origem in ('informado','dossie','estimado')),
  observacao text,
  atualizado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
alter table negocio_premissas enable row level security;
create policy area_ler on negocio_premissas for select to authenticated
  using ((select pode('negocios','visualiza')) and pode_negocio(negocio_id,'visualiza'));
create policy area_escrever on negocio_premissas for all to authenticated
  using ((select pode('negocios','edita')) and pode_negocio(negocio_id,'edita'))
  with check ((select pode('negocios','edita')) and pode_negocio(negocio_id,'edita'));
create trigger t_negocio_premissas_atualizado before update on negocio_premissas
  for each row execute function atualizar_atualizado_em();

-- 6) Quebra do FAP no negócio
alter table negocios add column if not exists fap_cliente numeric not null default 0;
alter table negocios add column if not exists fap_adquirente numeric not null default 0;
alter table negocios add column if not exists fap_calculo text not null default 'padrao' check (fap_calculo in ('padrao','molpay'));
alter table negocios add column if not exists fap_alertas text[] not null default '{}';

-- 7) Formatação em reais para os avisos
create or replace function fmt_brl(v numeric) returns text language sql immutable as $$
  select 'R$ ' || translate(to_char(coalesce(v,0), 'FM999,999,999,990.00'), ',.', '.,')
$$;

-- 8) Simulação mês a mês (12 meses) do FAP molPay
--    p_premissas (opcional) sobrescreve as premissas gravadas, para o popup simular sem salvar.
create or replace function simular_fap(p_negocio uuid, p_premissas jsonb default null)
returns table(
  mes integer, revendas_aderidas numeric, tpv_total numeric, tpv_splitado numeric, faixa text,
  unico numeric, anual numeric, mensalidade numeric, abatimento numeric,
  receita_cliente numeric, comissao_adquirente numeric, total_mes numeric)
language plpgsql stable set search_path to 'public' as $$
declare
  pol linha_politica%rowtype;
  v_carteira numeric; v_ticket numeric; v_split numeric; v_adesao numeric; v_rampa numeric;
  v_unico numeric; v_anual numeric; v_fixo numeric; v_pct numeric; v_fixo_esc numeric; v_pct_esc numeric;
  v_acum numeric := 0; v_piloto_aberto boolean := true; v_meses_piloto integer;
  v_credito numeric := 0; v_devolucao_iniciada boolean := false;
  m integer; v_ader numeric; v_tpv numeric; v_spl numeric; v_faixa text; v_mens numeric; v_abat numeric; v_un numeric; v_an numeric; v_com numeric;
begin
  select lp.* into pol
  from negocio_produtos np
  join produtos p on p.id = np.produto_id
  join linhas_negocio l on l.id = p.linha_negocio_id and l.calculo = 'molpay'
  join linha_politica lp on lp.linha_negocio_id = l.id
  where np.negocio_id = p_negocio
  limit 1;
  if not found then return; end if;

  select np2.revendas_carteira, np2.ticket_medio_mensal, np2.pct_splitado, np2.pct_adesao, np2.meses_rampa
    into v_carteira, v_ticket, v_split, v_adesao, v_rampa
  from negocio_premissas np2 where np2.negocio_id = p_negocio;

  v_carteira := coalesce((p_premissas->>'revendas_carteira')::numeric, v_carteira, 0);
  v_ticket   := coalesce((p_premissas->>'ticket_medio_mensal')::numeric, v_ticket, 0);
  v_split    := coalesce((p_premissas->>'pct_splitado')::numeric, v_split, 0);
  v_adesao   := coalesce((p_premissas->>'pct_adesao')::numeric, v_adesao, pol.adesao_padrao_pct);
  v_rampa    := greatest(1, coalesce((p_premissas->>'meses_rampa')::numeric, v_rampa, pol.rampa_padrao_meses));

  select
    coalesce(sum(case when nc.frequencia='unica' then valor_cobranca(nc.forma, nc.valor, np.quantidade, nc.volume_mensal_estimado, nc.quantidade) end),0),
    coalesce(sum(case when nc.frequencia='anual' then valor_cobranca(nc.forma, nc.valor, np.quantidade, nc.volume_mensal_estimado, nc.quantidade) end),0),
    coalesce(sum(case when nc.frequencia='mensal' and nc.faixa='todas'  and nc.forma<>'percentual' then valor_cobranca(nc.forma, nc.valor, np.quantidade, nc.volume_mensal_estimado, nc.quantidade) end),0),
    coalesce(sum(case when nc.frequencia='mensal' and nc.faixa='todas'  and nc.forma='percentual'  then nc.valor end),0),
    coalesce(sum(case when nc.frequencia='mensal' and nc.faixa='escala' and nc.forma<>'percentual' then valor_cobranca(nc.forma, nc.valor, np.quantidade, nc.volume_mensal_estimado, nc.quantidade) end),0),
    coalesce(sum(case when nc.frequencia='mensal' and nc.faixa='escala' and nc.forma='percentual'  then nc.valor end),0)
  into v_unico, v_anual, v_fixo, v_pct, v_fixo_esc, v_pct_esc
  from negocio_produtos np join negocio_cobrancas nc on nc.negocio_produto_id = np.id
  where np.negocio_id = p_negocio;

  v_meses_piloto := greatest(1, ceil(pol.piloto_dias / 30.0)::integer);

  for m in 1..12 loop
    -- depreciador: adesão esperada da carteira, crescendo em rampa linear
    v_ader := round(v_carteira * v_adesao / 100 * least(1, m / v_rampa));
    v_tpv  := v_ader * v_ticket;
    v_spl  := v_tpv * v_split / 100;
    v_acum := v_acum + v_tpv;

    if v_piloto_aberto then
      v_faixa := 'piloto';
      v_mens := 0;
      -- piloto encerra no primeiro marco; cobrança começa no mês seguinte
      if v_acum >= pol.piloto_tpv_acumulado or m >= v_meses_piloto then v_piloto_aberto := false; end if;
    elsif v_tpv > pol.escala_tpv_mensal then
      v_faixa := 'escala';
      v_mens := v_fixo + v_pct / 100 * v_spl + v_fixo_esc + v_pct_esc / 100 * v_spl;
      if not v_devolucao_iniciada and m <= pol.devolucao_meses then
        v_devolucao_iniciada := true;
        v_credito := v_unico;
      end if;
    else
      v_faixa := 'ativo';
      v_mens := v_fixo + v_pct / 100 * v_spl;
    end if;

    v_abat := 0;
    if v_credito > 0 and v_mens > 0 then
      v_abat := least(v_credito, v_mens * pol.devolucao_pct_fatura / 100);
      v_credito := v_credito - v_abat;
    end if;

    v_un := case m when 1 then round(v_unico / 2, 2) when 2 then v_unico - round(v_unico / 2, 2) else 0 end;
    v_an := case when m = 1 then v_anual else 0 end;
    v_com := v_tpv * pol.comissao_tpv_pct / 100 + v_ader * pol.comissao_por_revenda;

    mes := m; revendas_aderidas := v_ader; tpv_total := round(v_tpv,2); tpv_splitado := round(v_spl,2);
    faixa := v_faixa; unico := v_un; anual := v_an; mensalidade := round(v_mens,2); abatimento := round(v_abat,2);
    receita_cliente := round(v_un + v_an + v_mens - v_abat, 2);
    comissao_adquirente := round(v_com, 2);
    total_mes := receita_cliente + comissao_adquirente;
    return next;
  end loop;
end $$;

-- 9) Avisos da política no negócio
create or replace function alertas_negocio(p_negocio uuid) returns text[]
language plpgsql stable security definer set search_path to 'public' as $$
declare
  v text[] := '{}'; pol linha_politica%rowtype; r record;
  n_base int; n_adic int; n_pac int; v_tem_premissa boolean;
begin
  select lp.* into pol
  from negocio_produtos np join produtos p on p.id = np.produto_id
  join linhas_negocio l on l.id = p.linha_negocio_id and l.calculo = 'molpay'
  join linha_politica lp on lp.linha_negocio_id = l.id
  where np.negocio_id = p_negocio limit 1;
  if not found then return v; end if;

  select count(*) filter (where p.papel='base'), count(*) filter (where p.papel='adicional'), count(*) filter (where p.papel='pacote')
    into n_base, n_adic, n_pac
  from negocio_produtos np join produtos p on p.id = np.produto_id
  where np.negocio_id = p_negocio and p.linha_negocio_id = pol.linha_negocio_id;

  if n_pac > 0 and (n_base + n_adic) > 0 then
    v := v || 'O Completo já inclui os três módulos. Remova os outros produtos molPay deste negócio.';
  elsif n_pac = 0 and n_base = 0 then
    v := v || 'Falta o Programa de Mercado: ele é obrigatório. Marketplace e Contratos são adicionais dele.';
  end if;
  if n_pac > 1 or n_base > 1 then
    v := v || 'Produto molPay repetido no negócio.';
  end if;

  for r in
    select p.nome, p.papel, nc.forma, nc.frequencia, nc.faixa, nc.valor, pc.valor as tabela
    from negocio_produtos np
    join produtos p on p.id = np.produto_id
    join negocio_cobrancas nc on nc.negocio_produto_id = np.id
    join produto_cobrancas pc on pc.id = nc.produto_cobranca_id
    where np.negocio_id = p_negocio and p.linha_negocio_id = pol.linha_negocio_id
  loop
    if r.frequencia = 'unica' and r.papel = 'pacote' and r.valor < r.tabela - pol.desconto_max_unico then
      v := v || format('Único do %s em %s, abaixo do piso de %s: precisa de aprovação da diretoria.', r.nome, fmt_brl(r.valor), fmt_brl(r.tabela - pol.desconto_max_unico));
    elsif r.frequencia = 'unica' and coalesce(r.papel,'') <> 'pacote' and r.valor < r.tabela then
      v := v || format('Desconto no único do %s (%s, tabela %s): a política só permite desconto no Completo. Precisa de aprovação da diretoria.', r.nome, fmt_brl(r.valor), fmt_brl(r.tabela));
    elsif r.frequencia = 'mensal' and r.forma = 'percentual' and r.valor <> r.tabela then
      v := v || format('Percentual da Escala do %s alterado para %s%%: não negociável, precisa de aprovação da diretoria.', r.nome, replace(r.valor::text, '.', ','));
    elsif r.frequencia = 'mensal' and r.forma <> 'percentual' and r.valor < r.tabela then
      v := v || format('Mensalidade do %s em %s, abaixo da tabela de %s: precisa de aprovação da diretoria.', r.nome, fmt_brl(r.valor), fmt_brl(r.tabela));
    end if;
  end loop;

  select exists(select 1 from negocio_premissas where negocio_id = p_negocio
                and coalesce(revendas_carteira,0) > 0 and coalesce(ticket_medio_mensal,0) > 0)
    into v_tem_premissa;
  if not v_tem_premissa then
    v := v || 'Sem premissas de TPV: o FAP considera só único e mensalidades, sem comissão do adquirente.';
  end if;
  return v;
end $$;

-- 10) Recalcular valores do negócio (padrão ou molPay)
create or replace function recalcular_valores_negocio(p_negocio uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v record; v_molpay boolean; v_cli numeric; v_adq numeric; v_calc text; v_alertas text[];
begin
  select
    coalesce(sum(case when nc.frequencia='unica' then valor_cobranca(nc.forma, nc.valor, np.quantidade, nc.volume_mensal_estimado, nc.quantidade) end),0) as unica,
    coalesce(sum(case when nc.frequencia='mensal' and nc.faixa='todas' then valor_cobranca(nc.forma, nc.valor, np.quantidade, nc.volume_mensal_estimado, nc.quantidade) end),0) as mensal,
    coalesce(sum(case when nc.frequencia='anual' then valor_cobranca(nc.forma, nc.valor, np.quantidade, nc.volume_mensal_estimado, nc.quantidade) end),0) as anual
  into v
  from negocio_produtos np join negocio_cobrancas nc on nc.negocio_produto_id = np.id
  where np.negocio_id = p_negocio;

  select exists(
    select 1 from negocio_produtos np join produtos p on p.id = np.produto_id
    join linhas_negocio l on l.id = p.linha_negocio_id and l.calculo = 'molpay'
    join linha_politica lp on lp.linha_negocio_id = l.id
    where np.negocio_id = p_negocio) into v_molpay;

  if v_molpay then
    select coalesce(sum(s.receita_cliente),0), coalesce(sum(s.comissao_adquirente),0) into v_cli, v_adq
    from simular_fap(p_negocio) s;
    v_calc := 'molpay';
  else
    v_cli := v.unica + 12 * v.mensal + v.anual; v_adq := 0; v_calc := 'padrao';
  end if;
  v_alertas := alertas_negocio(p_negocio);

  update negocios set
    valor_setup = round(v.unica, 2),
    valor_mensal = round(v.mensal, 2),
    valor_anual = round(v.anual, 2),
    ganho_anual_potencial = round(v_cli + v_adq, 2),
    fap_cliente = round(v_cli, 2),
    fap_adquirente = round(v_adq, 2),
    fap_calculo = v_calc,
    fap_alertas = v_alertas
  where id = p_negocio
    and (valor_setup, valor_mensal, valor_anual, ganho_anual_potencial, fap_cliente, fap_adquirente, fap_calculo, fap_alertas)
        is distinct from (round(v.unica,2), round(v.mensal,2), round(v.anual,2), round(v_cli+v_adq,2), round(v_cli,2), round(v_adq,2), v_calc, v_alertas);
end $$;

-- 11) Cópia de cobranças levando a faixa
create or replace function negocio_produto_copiar_cobrancas()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  insert into negocio_cobrancas (negocio_produto_id, produto_cobranca_id, forma, frequencia, faixa, valor, unidade, descricao, ordem)
  select new.id, pc.id, pc.forma, pc.frequencia, pc.faixa, pc.valor, pc.unidade, pc.descricao, pc.ordem
  from produto_cobrancas pc where pc.produto_id = new.produto_id and pc.ativo;
  perform recalcular_valores_negocio(new.negocio_id);
  return null;
end $$;

create or replace function alinhar_negocio_com_proposta(p_proposta uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_neg uuid; r record; v_np uuid;
begin
  select negocio_id into v_neg from propostas where id = p_proposta;
  delete from negocio_produtos where negocio_id = v_neg;
  for r in select * from proposta_itens where proposta_id = p_proposta and produto_id is not null order by ordem loop
    insert into negocio_produtos (negocio_id, produto_id, quantidade) values (v_neg, r.produto_id, r.quantidade)
    returning id into v_np;
    -- o gatilho copiou as cobranças do catálogo; troca pelas da proposta, mantendo o vínculo com a cobrança do catálogo
    delete from negocio_cobrancas where negocio_produto_id = v_np;
    insert into negocio_cobrancas (negocio_produto_id, produto_cobranca_id, forma, frequencia, faixa, valor, unidade, descricao, volume_mensal_estimado, quantidade, ordem)
    select v_np,
      (select pc.id from produto_cobrancas pc where pc.produto_id = r.produto_id and pc.forma = c.forma and pc.frequencia = c.frequencia and pc.faixa = c.faixa order by pc.ordem limit 1),
      c.forma, c.frequencia, c.faixa, c.valor, c.unidade, c.descricao, c.volume_mensal_estimado, c.quantidade, c.ordem
    from proposta_cobrancas c where c.proposta_item_id = r.id;
  end loop;
  perform recalcular_valores_negocio(v_neg);
end $$;

-- 12) Gatilhos de recálculo
create or replace function negocio_premissas_recalcular()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  perform recalcular_valores_negocio(coalesce(new.negocio_id, old.negocio_id));
  return null;
end $$;
create trigger t_negocio_premissas_recalcular after insert or update or delete on negocio_premissas
  for each row execute function negocio_premissas_recalcular();

create or replace function linha_politica_recalcular()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare r record;
begin
  for r in select distinct np.negocio_id from negocio_produtos np join produtos p on p.id = np.produto_id
           where p.linha_negocio_id = coalesce(new.linha_negocio_id, old.linha_negocio_id) loop
    perform recalcular_valores_negocio(r.negocio_id);
  end loop;
  return null;
end $$;
create trigger t_linha_politica_recalcular after insert or update on linha_politica
  for each row execute function linha_politica_recalcular();

-- 13) Catálogo molPay
do $$
declare v_linha uuid; v_prog uuid; v_mkt uuid; v_ctr uuid; v_comp uuid;
begin
  select id into v_linha from linhas_negocio where lower(nome) = 'molpay';
  if v_linha is null then
    insert into linhas_negocio (nome, ordem, calculo)
    values ('molPay', coalesce((select max(ordem) from linhas_negocio),0) + 1, 'molpay')
    returning id into v_linha;
  else
    update linhas_negocio set calculo = 'molpay' where id = v_linha;
  end if;
  insert into linha_politica (linha_negocio_id) values (v_linha) on conflict do nothing;

  -- produtos provisórios saem do catálogo (histórico mantido)
  update produtos set ativo = false
  where nome in ('Setup molPay','Setup Marketplace','Integração Completa','Versão Whitelabel','Mensalidade Programa de Mercado');

  insert into produtos (nome, descricao, linha_negocio_id, papel, valor_setup, valor_mensal, ordem)
  values ('Completo', 'Os três módulos: Programa de Mercado, Marketplace e Contratos.', v_linha, 'pacote', 9700, 1900, 0)
  returning id into v_comp;
  insert into produtos (nome, descricao, linha_negocio_id, papel, valor_setup, valor_mensal, ordem)
  values ('Programa de Mercado', 'O programa com a marca do Participante: adesão das revendas, split das vendas no cartão e saldo de recompra.', v_linha, 'base', 4700, 1200, 1)
  returning id into v_prog;
  insert into produtos (nome, descricao, linha_negocio_id, papel, valor_setup, valor_mensal, ordem)
  values ('Marketplace', 'O catálogo do Participante no portal do programa, para a revenda comprar usando o saldo.', v_linha, 'adicional', 3700, 800, 2)
  returning id into v_mkt;
  insert into produtos (nome, descricao, linha_negocio_id, papel, valor_setup, valor_mensal, ordem)
  values ('Contratos', 'Contratos com as revendas dentro do programa, incluindo a renegociação de títulos com o saldo.', v_linha, 'adicional', 2700, 600, 3)
  returning id into v_ctr;

  insert into produto_cobrancas (produto_id, forma, frequencia, faixa, valor, descricao, ordem) values
    (v_comp, 'fixo', 'unica',  'todas',  9700, 'Setup: 50% na assinatura e 50% em 30 dias', 1),
    (v_comp, 'fixo', 'mensal', 'todas',  1900, 'Mensalidade, isenta durante o piloto', 2),
    (v_comp, 'percentual', 'mensal', 'escala', 0.15, 'Na faixa Escala: sobre o TPV splitado', 3),
    (v_prog, 'fixo', 'unica',  'todas',  4700, 'Setup: 50% na assinatura e 50% em 30 dias', 1),
    (v_prog, 'fixo', 'mensal', 'todas',  1200, 'Mensalidade, isenta durante o piloto', 2),
    (v_prog, 'percentual', 'mensal', 'escala', 0.15, 'Na faixa Escala: sobre o TPV splitado', 3),
    (v_mkt,  'fixo', 'unica',  'todas',  3700, 'Setup: 50% na assinatura e 50% em 30 dias', 1),
    (v_mkt,  'fixo', 'mensal', 'todas',  800,  'Mensalidade, isenta durante o piloto', 2),
    (v_ctr,  'fixo', 'unica',  'todas',  2700, 'Setup: 50% na assinatura e 50% em 30 dias', 1),
    (v_ctr,  'fixo', 'mensal', 'todas',  600,  'Mensalidade, isenta durante o piloto', 2);
end $$;

-- 14) Recalcula os negócios existentes
do $$ declare r record; begin
  for r in select id from negocios loop perform recalcular_valores_negocio(r.id); end loop;
end $$;
