-- Sistema Órbita · molPay · Avisos de política na aprovação da proposta
--
-- Rodar DEPOIS de molpay-politica-fap.sql, renomear-fap-para-rap.sql e
-- 2026-10-30-molpay-faixa-na-proposta-e-rap-na-lista.sql, nessa ordem.
-- Aplicado no HML em 30/10/2026. Repetir igual no PROD.
--
-- NÃO APAGA DADOS. É IDEMPOTENTE.
--
-- POR QUÊ (decisões do Felipe em 30/10/2026)
--   1. Não existe alçada de diretoria: os avisos de política exigem a
--      aprovação que já existe (permissão "Aprovar propostas"). O texto dos
--      avisos perde o "da diretoria".
--   2. A proposta é retrato do dia. Os avisos do negócio são gravados na
--      proposta no envio para aprovação (propostas.alertas_politica), para a
--      tela de aprovação não mudar se o negócio mudar depois.

begin;

-- 1) Retrato dos avisos na proposta
alter table propostas add column if not exists alertas_politica text[] not null default '{}';

-- 2) Avisos sem "da diretoria"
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
      v := v || format('Único do %s em %s, abaixo do piso de %s: precisa de aprovação.', r.nome, fmt_brl(r.valor), fmt_brl(r.tabela - pol.desconto_max_unico));
    elsif r.frequencia = 'unica' and coalesce(r.papel,'') <> 'pacote' and r.valor < r.tabela then
      v := v || format('Desconto no único do %s (%s, tabela %s): a política só permite desconto no Completo. Precisa de aprovação.', r.nome, fmt_brl(r.valor), fmt_brl(r.tabela));
    elsif r.frequencia = 'mensal' and r.forma = 'percentual' and r.valor <> r.tabela then
      v := v || format('Percentual da Escala do %s alterado para %s%%: não negociável, precisa de aprovação.', r.nome, replace(r.valor::text, '.', ','));
    elsif r.frequencia = 'mensal' and r.forma <> 'percentual' and r.valor < r.tabela then
      v := v || format('Mensalidade do %s em %s, abaixo da tabela de %s: precisa de aprovação.', r.nome, fmt_brl(r.valor), fmt_brl(r.tabela));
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

-- 3) Envio para aprovação grava o retrato dos avisos do negócio
create or replace function enviar_proposta_para_aprovacao(p_proposta uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not e_membro() then raise exception 'Sem permissão.' using errcode = 'P0001'; end if;
  if not exists (select 1 from proposta_itens where proposta_id = p_proposta) then
    raise exception 'A proposta precisa ter pelo menos um produto.' using errcode = 'P0001';
  end if;
  perform mudar_status_proposta(p_proposta, array['rascunho'], 'aguardando_aprovacao');
  update propostas p set
    enviado_aprovacao_em = now(),
    comentario_aprovacao = null,
    alertas_politica = coalesce((select n.rap_alertas from negocios n where n.id = p.negocio_id), '{}')
  where p.id = p_proposta;
  perform set_config('orbita.proposta_fluxo', '', true);
end $$;

-- 4) O retrato só muda pelo fluxo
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
     or new.total_anual is distinct from old.total_anual or new.rap is distinct from old.rap
     or new.alertas_politica is distinct from old.alertas_politica then
    raise exception 'Status, número, totais e avisos da proposta só mudam pelo fluxo.' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- 5) Atualiza o texto dos avisos já gravados nos negócios
do $$ declare r record; begin
  for r in select id from negocios loop perform recalcular_valores_negocio(r.id); end loop;
end $$;

commit;

-- CONFERÊNCIA RÁPIDA
--   select count(*) from information_schema.columns where table_name='propostas' and column_name='alertas_politica';  -- 1
--   select count(*) from pg_proc where proname='alertas_negocio' and prosrc like '%diretoria%';                    -- 0
