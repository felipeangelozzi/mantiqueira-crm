-- Sistema Órbita · molPay · Conserta a concatenação dos avisos da política
--
-- Rodar DEPOIS de molpay-politica-fap.sql, renomear-fap-para-rap.sql,
-- 2026-10-30-molpay-faixa-na-proposta-e-rap-na-lista.sql e
-- 2026-10-30-molpay-alertas-aprovacao.sql.
--
-- NÃO APAGA DADOS. É IDEMPOTENTE. Só troca o corpo de uma função.
--
-- ----------------------------------------------------------------------
-- O QUE ESTÁ QUEBRADO HOJE NO HML
--
-- `alertas_negocio` monta a lista de avisos com `v := v || '...'`, onde `v`
-- é `text[]` e o literal não tem tipo. O Postgres resolve `text[] || unknown`
-- como `anyarray || anyarray`, tenta ler o literal como literal de ARRAY e
-- levanta:
--
--   ERROR: malformed array literal: "Sem premissas de TPV: ..."
--   DETAIL: Array value must start with "{" or dimension information.
--
-- Os quatro avisos que usam literal puro caem nisso. Os que usam `format(...)`
-- escapam por acaso: `format` devolve `text`, e aí o operador escolhido é
-- `anyarray || anyelement`, que é o certo.
--
-- Consequência prática: `alertas_negocio` levanta exceção, e com ela caem
-- `recalcular_valores_negocio` e todo gatilho que a chama. PÔR UM PRODUTO
-- molPay NUM NEGÓCIO FALHA, e nenhum negócio molPay consegue ser salvo.
--
-- Conferido no HML em 30/10/2026:
--   select array['a']::text[] || 'b';    -- ERRO
--   select array['a']::text[] || 'b'::text;  -- {a,b}
--
-- A correção é só dar tipo ao literal. Nenhum texto de aviso muda.
--
-- ----------------------------------------------------------------------

begin;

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

  -- O `::text` em cada literal é o conserto: sem ele o Postgres lê o texto
  -- como literal de array e levanta "malformed array literal".
  if n_pac > 0 and (n_base + n_adic) > 0 then
    v := v || 'O Completo já inclui os três módulos. Remova os outros produtos molPay deste negócio.'::text;
  elsif n_pac = 0 and n_base = 0 then
    v := v || 'Falta o Programa de Mercado: ele é obrigatório. Marketplace e Contratos são adicionais dele.'::text;
  end if;
  if n_pac > 1 or n_base > 1 then
    v := v || 'Produto molPay repetido no negócio.'::text;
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
    v := v || 'Sem premissas de TPV: a RAP considera só único e mensalidades, sem comissão do adquirente.'::text;
  end if;
  return v;
end $$;

-- Os negócios que existem hoje nunca chegaram a ter aviso gravado, porque a
-- função levantava antes. Agora recalcula tudo.
do $$ declare r record; begin
  for r in select id from negocios loop perform recalcular_valores_negocio(r.id); end loop;
end $$;

commit;

-- ----------------------------------------------------------------------
-- CONFERÊNCIA RÁPIDA (rodar solto)
--
--   -- Deve devolver o aviso de falta de premissas, sem levantar erro:
--   select alertas_negocio(id) from negocios limit 1;
--
--   -- E pôr um produto molPay num negócio deve passar:
--   begin;
--     insert into negocio_produtos (negocio_id, produto_id, quantidade)
--     select (select id from negocios limit 1), p.id, 1
--     from produtos p where p.nome = 'Completo';
--   rollback;
