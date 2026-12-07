-- =========================================================
-- FAP passa a se chamar RAP (Receita Anual Potencial) no banco
-- Sistema Órbita · 30/10/2026
-- Rodar no HML logo antes do prompt de RAP no Claude Code.
-- Entre este SQL e o deploy do código novo, a tela de negócios do HML fica quebrada.
-- =========================================================
begin;

-- 1) Colunas das tabelas
alter table negocios  rename column ganho_anual_potencial to rap;
alter table negocios  rename column fap_cliente    to rap_cliente;
alter table negocios  rename column fap_adquirente to rap_adquirente;
alter table negocios  rename column fap_calculo    to rap_calculo;
alter table negocios  rename column fap_alertas    to rap_alertas;
alter table propostas rename column fap to rap;

-- 2) Colunas das views (renomeia sem recriar)
alter view vw_negocios_lista   rename column ganho_anual_potencial to rap;
alter view vw_negocios_atencao rename column ganho_anual_potencial to rap;
alter view vw_tarefas_abertas  rename column ganho_anual_potencial to rap;
alter view vw_propostas_lista  rename column fap to rap;

-- 3) Função de simulação
alter function simular_fap(uuid, jsonb) rename to simular_rap;

-- 4) Funções que citam os nomes no corpo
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
    from simular_rap(p_negocio) s;
    v_calc := 'molpay';
  else
    v_cli := v.unica + 12 * v.mensal + v.anual; v_adq := 0; v_calc := 'padrao';
  end if;
  v_alertas := alertas_negocio(p_negocio);

  update negocios set
    valor_setup = round(v.unica, 2),
    valor_mensal = round(v.mensal, 2),
    valor_anual = round(v.anual, 2),
    rap = round(v_cli + v_adq, 2),
    rap_cliente = round(v_cli, 2),
    rap_adquirente = round(v_adq, 2),
    rap_calculo = v_calc,
    rap_alertas = v_alertas
  where id = p_negocio
    and (valor_setup, valor_mensal, valor_anual, rap, rap_cliente, rap_adquirente, rap_calculo, rap_alertas)
        is distinct from (round(v.unica,2), round(v.mensal,2), round(v.anual,2), round(v_cli+v_adq,2), round(v_cli,2), round(v_adq,2), v_calc, v_alertas);
end $$;

create or replace function recalcular_totais_proposta(p_proposta uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v record;
begin
  select
    coalesce(sum(case when c.frequencia='unica' then valor_cobranca(c.forma, c.valor, i.quantidade, c.volume_mensal_estimado, c.quantidade) end),0) as unica,
    coalesce(sum(case when c.frequencia='mensal' and c.faixa='todas' then valor_cobranca(c.forma, c.valor, i.quantidade, c.volume_mensal_estimado, c.quantidade) end),0) as mensal,
    coalesce(sum(case when c.frequencia='anual' then valor_cobranca(c.forma, c.valor, i.quantidade, c.volume_mensal_estimado, c.quantidade) end),0) as anual
  into v
  from proposta_itens i join proposta_cobrancas c on c.proposta_item_id = i.id
  where i.proposta_id = p_proposta;

  perform set_config('orbita.proposta_fluxo', '1', true);
  update propostas set
    total_unico = round(v.unica,2), total_mensal = round(v.mensal,2), total_anual = round(v.anual,2),
    rap = round(v.unica + 12*v.mensal + v.anual, 2)
  where id = p_proposta;
  perform set_config('orbita.proposta_fluxo', '', true);
end $$;

create or replace function proposta_validar_edicao()
returns trigger language plpgsql set search_path to 'public' as $$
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
     or new.total_anual is distinct from old.total_anual or new.rap is distinct from old.rap then
    raise exception 'Status, número e totais da proposta só mudam pelo fluxo.' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- texto do aviso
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
    v := v || 'Sem premissas de TPV: a RAP considera só único e mensalidades, sem comissão do adquirente.';
  end if;
  return v;
end $$;

-- 5) Recalcula tudo para atualizar o texto dos avisos
do $$ declare r record; begin
  for r in select id from negocios loop perform recalcular_valores_negocio(r.id); end loop;
end $$;

commit;
