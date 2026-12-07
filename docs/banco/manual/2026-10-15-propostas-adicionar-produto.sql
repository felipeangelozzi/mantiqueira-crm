-- ADM-43 · Propostas · adicionar produto do catálogo no rascunho
-- e alinhar o negócio com a proposta aceita.
-- Rodar no SQL Editor do HML (e repetir no PROD na promoção).

-- 1. Adicionar produto ao rascunho ------------------------------------------------
create or replace function public.adicionar_produto_proposta(p_proposta uuid, p_produto uuid, p_quantidade numeric default 1)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_status text; v_prod record; v_item uuid; v_ordem int;
begin
  if not e_membro() then raise exception 'Sem permissão.' using errcode = 'P0001'; end if;

  select status into v_status from propostas where id = p_proposta for update;
  if v_status is null then raise exception 'Proposta não encontrada.' using errcode = 'P0001'; end if;
  if v_status <> 'rascunho' then
    raise exception 'Esta proposta não pode mais ser alterada. Para alterar, crie uma nova versão.' using errcode = 'P0001';
  end if;

  select p.*, l.nome as linha_nome into v_prod
  from produtos p left join linhas_negocio l on l.id = p.linha_negocio_id
  where p.id = p_produto;
  if v_prod.id is null then raise exception 'Produto não encontrado.' using errcode = 'P0001'; end if;
  if not v_prod.ativo then raise exception 'Este produto está inativo.' using errcode = 'P0001'; end if;
  if exists (select 1 from proposta_itens where proposta_id = p_proposta and produto_id = p_produto) then
    raise exception 'Este produto já está na proposta.' using errcode = 'P0001';
  end if;

  select coalesce(max(ordem), 0) + 1 into v_ordem from proposta_itens where proposta_id = p_proposta;

  insert into proposta_itens (proposta_id, produto_id, nome, linha_negocio_id, linha_nome, descricao, texto_proposta, incluso, imagem_caminho, condicoes, quantidade, ordem)
  values (p_proposta, v_prod.id, v_prod.nome, v_prod.linha_negocio_id, v_prod.linha_nome, v_prod.descricao, v_prod.texto_proposta,
          coalesce(v_prod.incluso, '{}'), v_prod.imagem_caminho, v_prod.condicoes_padrao, greatest(coalesce(p_quantidade, 1), 0.01), v_ordem)
  returning id into v_item;

  insert into proposta_cobrancas (proposta_item_id, forma, frequencia, valor, unidade, descricao, ordem)
  select v_item, pc.forma, pc.frequencia, pc.valor, pc.unidade, pc.descricao, pc.ordem
  from produto_cobrancas pc where pc.produto_id = p_produto and pc.ativo;

  perform recalcular_totais_proposta(p_proposta);
  return v_item;
end $$;

revoke execute on function public.adicionar_produto_proposta(uuid, uuid, numeric) from public, anon;
grant execute on function public.adicionar_produto_proposta(uuid, uuid, numeric) to authenticated;

-- 2. Aceite alinha o negócio com a proposta aceita --------------------------------
-- Produtos, quantidades e cobranças do negócio passam a ser os da proposta.
create or replace function public.alinhar_negocio_com_proposta(p_proposta uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_neg uuid; r record; v_np uuid;
begin
  select negocio_id into v_neg from propostas where id = p_proposta;
  delete from negocio_produtos where negocio_id = v_neg;
  for r in select * from proposta_itens where proposta_id = p_proposta and produto_id is not null order by ordem loop
    insert into negocio_produtos (negocio_id, produto_id, quantidade) values (v_neg, r.produto_id, r.quantidade)
    returning id into v_np;
    -- o gatilho copiou as cobranças do catálogo; troca pelas da proposta
    delete from negocio_cobrancas where negocio_produto_id = v_np;
    insert into negocio_cobrancas (negocio_produto_id, forma, frequencia, valor, unidade, descricao, volume_mensal_estimado, quantidade, ordem)
    select v_np, c.forma, c.frequencia, c.valor, c.unidade, c.descricao, c.volume_mensal_estimado, c.quantidade, c.ordem
    from proposta_cobrancas c where c.proposta_item_id = r.id;
  end loop;
  perform recalcular_valores_negocio(v_neg);
end $$;
revoke execute on function public.alinhar_negocio_com_proposta(uuid) from public, anon, authenticated;

create or replace function public.registrar_aceite_proposta(p_proposta uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_neg uuid; v_funil uuid; v_etapa uuid;
begin
  if not e_membro() then raise exception 'Sem permissão.' using errcode = 'P0001'; end if;
  select p.negocio_id, n.funil_id into v_neg, v_funil from propostas p join negocios n on n.id = p.negocio_id where p.id = p_proposta;
  select id into v_etapa from funil_etapas where funil_id = v_funil and natureza = 'ganho' and ativa order by ordem limit 1;
  if v_etapa is null then raise exception 'O funil deste negócio não tem etapa de Ganho ativa.' using errcode = 'P0001'; end if;
  perform mudar_status_proposta(p_proposta, array['enviada'], 'aceita');
  update propostas set desfecho_por = auth.uid(), desfecho_em = now() where id = p_proposta;
  perform set_config('orbita.proposta_fluxo', '', true);
  perform alinhar_negocio_com_proposta(p_proposta);
  update negocios set etapa_id = v_etapa where id = v_neg;
end $$;
