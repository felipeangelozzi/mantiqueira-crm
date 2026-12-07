-- Sistema Órbita · molPay · % splitado padrão na política da linha
--
-- Arquivo 7 da ordem do PROD (depois dos seis de 30/10/2026).
-- Aplicado no HML em 30/10/2026. NÃO APAGA DADOS. É IDEMPOTENTE.
--
-- POR QUÊ (decisão do Felipe em 30/10/2026)
--   O dossiê de prospecção passa a gravar revendas da carteira e ticket médio,
--   mas o % splitado fica com um padrão fixo até existirem dados de clientes
--   reais. Esse padrão mora na política da linha, como a adesão e a rampa:
--   premissa vazia usa o padrão, e mudar o padrão recalcula os negócios.
--   Antes, % splitado vazio valia 0.

begin;

alter table linha_politica add column if not exists pct_splitado_padrao numeric not null default 30
  check (pct_splitado_padrao between 0 and 100);

create or replace function simular_rap(p_negocio uuid, p_premissas jsonb default null)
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
  v_split    := coalesce((p_premissas->>'pct_splitado')::numeric, v_split, pol.pct_splitado_padrao);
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
    v_ader := round(v_carteira * v_adesao / 100 * least(1, m / v_rampa));
    v_tpv  := v_ader * v_ticket;
    v_spl  := v_tpv * v_split / 100;
    v_acum := v_acum + v_tpv;

    if v_piloto_aberto then
      v_faixa := 'piloto';
      v_mens := 0;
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

-- create or replace mantém as permissões, mas deixo explícito
revoke execute on function simular_rap(uuid, jsonb) from public, anon;
grant execute on function simular_rap(uuid, jsonb) to authenticated;

-- Recalcula os negócios molPay (o padrão passa a valer onde o % estava vazio)
do $$ declare r record; begin
  for r in select id from negocios loop perform recalcular_valores_negocio(r.id); end loop;
end $$;

commit;
