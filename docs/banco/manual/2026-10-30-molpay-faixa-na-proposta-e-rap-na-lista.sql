-- Sistema Órbita · molPay · Faixa na proposta, RAP na lista e trava do cálculo
--
-- Rodar no SQL Editor do HML (uqtyqpkzcocsaaoamlhy) DEPOIS de
-- `supabase/sql/molpay-politica-fap.sql` e de
-- `supabase/sql/renomear-fap-para-rap.sql`, nessa ordem. Depois de validado
-- pelo Felipe, repetir igual no PROD (lqkbuaghfyfddsxlfgyc), também depois
-- daqueles dois.
--
-- NÃO APAGA DADOS. Só troca corpo de função e acrescenta colunas no fim de
-- uma view.
--
-- É IDEMPOTENTE: rodar duas vezes dá o mesmo resultado.
--
-- ----------------------------------------------------------------------
-- POR QUÊ
--
-- A migração da política molPay deixou três pontas soltas, que apareceram ao
-- ligar as telas:
--
--   1. A FAIXA NÃO CHEGA NA PROPOSTA. `negocio_produto_copiar_cobrancas` e
--      `alinhar_negocio_com_proposta` já levam `faixa`, mas os três caminhos
--      que MONTAM a proposta (`criar_proposta`, `adicionar_produto_proposta`
--      e `nova_versao_proposta`) continuam inserindo em
--      `proposta_cobrancas` sem a coluna, então toda cobrança nasce na faixa
--      padrão `todas`. Com isso o percentual da Escala entraria no total
--      mensal da proposta, que é justamente o que
--      `recalcular_totais_proposta` passou a excluir.
--
--   2. A LISTA NÃO ENXERGA A QUEBRA DA RAP. `vw_negocios_lista` expõe `rap`,
--      mas não `rap_cliente`, `rap_adquirente`, `rap_calculo` nem
--      `rap_alertas`. A lista, o Excel e o detalhe do negócio leem a view, e
--      é lá que a quebra e os avisos precisam aparecer.
--
--   3. TROCAR O CÁLCULO DA LINHA É IRREVERSÍVEL NA PRÁTICA. Com
--      `linhas_negocio.calculo` editável em tela (Super Admin), trocar de
--      `molpay` para `padrao` numa linha viva recalcularia todo negócio
--      aberto dela de uma vez, e o número que o comercial combinou com o
--      cliente mudaria sozinho. A trava recusa a troca enquanto houver
--      negócio ABERTO com produto da linha, no mesmo espírito de "etapa só é
--      inativada se estiver vazia".
--
-- ----------------------------------------------------------------------

begin;

/* -------------------------------------------------------------------- */
/* 1) A faixa viaja do negócio (e do catálogo) para a proposta           */
/* -------------------------------------------------------------------- */

-- 1.1 Proposta nova a partir do negócio: a faixa vem da cobrança do negócio.
create or replace function criar_proposta(p_negocio uuid, p_formato text default 'completa')
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare v_neg record; v_id uuid; v_ano int; v_seq int; v_validade int; v_item uuid; r record;
begin
  if not e_membro() then raise exception 'Sem permissão.' using errcode = 'P0001'; end if;
  select n.*, e.nome as empresa_nome, trim(concat_ws(' ', c.nome, c.sobrenome)) as contato_nome_completo, c.email as contato_email_
  into v_neg
  from negocios n left join empresas e on e.id = n.empresa_id left join contatos c on c.id = n.contato_id
  where n.id = p_negocio;
  if v_neg.id is null then raise exception 'Negócio não encontrado.' using errcode = 'P0001'; end if;
  if not exists (select 1 from negocio_produtos where negocio_id = p_negocio) then
    raise exception 'Adicione produtos ao negócio antes de gerar a proposta.' using errcode = 'P0001';
  end if;

  select * into v_ano, v_seq from proxima_numeracao_proposta();
  select coalesce((valor #>> '{}')::int, 30) into v_validade from configuracoes where chave = 'proposta_validade_dias';

  perform set_config('orbita.proposta_fluxo', '1', true);
  insert into propostas (negocio_id, ano, sequencial, numero, versao, formato, titulo, cliente_nome, contato_nome, contato_email, validade)
  values (p_negocio, v_ano, v_seq, v_ano || '-' || lpad(v_seq::text, 3, '0'), 1, coalesce(p_formato,'completa'),
          v_neg.titulo, coalesce(v_neg.empresa_nome, v_neg.contato_nome_completo), v_neg.contato_nome_completo, v_neg.contato_email_,
          current_date + coalesce(v_validade, 30))
  returning id into v_id;

  for r in
    select np.id as np_id, np.quantidade, p.id as produto_id, p.nome, p.descricao, p.texto_proposta, p.incluso, p.imagem_caminho,
           p.condicoes_padrao, l.id as linha_id, l.nome as linha_nome, row_number() over (order by p.ordem, p.nome) as ordem
    from negocio_produtos np join produtos p on p.id = np.produto_id left join linhas_negocio l on l.id = p.linha_negocio_id
    where np.negocio_id = p_negocio
  loop
    insert into proposta_itens (proposta_id, produto_id, nome, linha_negocio_id, linha_nome, descricao, texto_proposta, incluso, imagem_caminho, condicoes, quantidade, ordem)
    values (v_id, r.produto_id, r.nome, r.linha_id, r.linha_nome, r.descricao, r.texto_proposta, r.incluso, r.imagem_caminho, r.condicoes_padrao, r.quantidade, r.ordem)
    returning id into v_item;
    insert into proposta_cobrancas (proposta_item_id, forma, frequencia, faixa, valor, unidade, descricao, volume_mensal_estimado, quantidade, ordem)
    select v_item, nc.forma, nc.frequencia, nc.faixa, nc.valor, nc.unidade, nc.descricao, nc.volume_mensal_estimado, nc.quantidade, nc.ordem
    from negocio_cobrancas nc where nc.negocio_produto_id = r.np_id;
  end loop;

  perform recalcular_totais_proposta(v_id);
  perform set_config('orbita.proposta_fluxo', '', true);
  return v_id;
end $$;

-- 1.2 Produto acrescentado no rascunho: a faixa vem do catálogo.
create or replace function adicionar_produto_proposta(p_proposta uuid, p_produto uuid, p_quantidade numeric default 1)
returns uuid language plpgsql security definer set search_path to 'public' as $$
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

  insert into proposta_cobrancas (proposta_item_id, forma, frequencia, faixa, valor, unidade, descricao, ordem)
  select v_item, pc.forma, pc.frequencia, pc.faixa, pc.valor, pc.unidade, pc.descricao, pc.ordem
  from produto_cobrancas pc where pc.produto_id = p_produto and pc.ativo;

  perform recalcular_totais_proposta(p_proposta);
  return v_item;
end $$;

-- 1.3 Nova versão: a faixa vem da versão anterior, como todo o resto.
create or replace function nova_versao_proposta(p_proposta uuid)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare v_old propostas; v_id uuid; v_item uuid; r record;
begin
  if not e_membro() then raise exception 'Sem permissão.' using errcode = 'P0001'; end if;
  select * into v_old from propostas where id = p_proposta;
  if v_old.id is null then raise exception 'Proposta não encontrada.' using errcode = 'P0001'; end if;
  if v_old.status not in ('aprovada','enviada','recusada') then
    raise exception 'Só é possível criar nova versão de proposta aprovada, enviada ou recusada.' using errcode = 'P0001';
  end if;
  if exists (select 1 from propostas where numero = v_old.numero and versao > v_old.versao) then
    raise exception 'Já existe uma versão mais nova desta proposta.' using errcode = 'P0001';
  end if;

  perform set_config('orbita.proposta_fluxo', '1', true);
  insert into propostas (negocio_id, ano, sequencial, numero, versao, proposta_anterior_id, formato, titulo, cliente_nome, contato_nome, contato_email, validade, condicoes_gerais, observacoes)
  values (v_old.negocio_id, v_old.ano, v_old.sequencial, v_old.numero, v_old.versao + 1, v_old.id, v_old.formato, v_old.titulo,
          v_old.cliente_nome, v_old.contato_nome, v_old.contato_email, greatest(v_old.validade, current_date + 30), v_old.condicoes_gerais, v_old.observacoes)
  returning id into v_id;

  for r in select * from proposta_itens where proposta_id = v_old.id order by ordem loop
    insert into proposta_itens (proposta_id, produto_id, nome, linha_negocio_id, linha_nome, descricao, texto_proposta, incluso, imagem_caminho, condicoes, quantidade, ordem)
    values (v_id, r.produto_id, r.nome, r.linha_negocio_id, r.linha_nome, r.descricao, r.texto_proposta, r.incluso, r.imagem_caminho, r.condicoes, r.quantidade, r.ordem)
    returning id into v_item;
    insert into proposta_cobrancas (proposta_item_id, forma, frequencia, faixa, valor, unidade, descricao, volume_mensal_estimado, quantidade, ordem)
    select v_item, c.forma, c.frequencia, c.faixa, c.valor, c.unidade, c.descricao, c.volume_mensal_estimado, c.quantidade, c.ordem
    from proposta_cobrancas c where c.proposta_item_id = r.id;
  end loop;

  perform recalcular_totais_proposta(v_id);
  perform set_config('orbita.proposta_fluxo', '', true);
  return v_id;
end $$;

/* -------------------------------------------------------------------- */
/* 2) A quebra da RAP e os avisos na view da lista                       */
/* -------------------------------------------------------------------- */

-- As colunas novas entram NO FIM, que é o que `create or replace view`
-- aceita sem recriar. `security_invoker` vai escrito: a view confia na regra
-- de linha de quem consulta, e repetir a opção evita perdê-la na troca.
create or replace view vw_negocios_lista with (security_invoker = on) as
 SELECT n.id,
    n.titulo,
    n.funil_id,
    f.nome AS funil_nome,
    n.etapa_id,
    e.nome AS etapa_nome,
    e.ordem AS etapa_ordem,
    e.natureza,
    e.natureza <> ALL (ARRAY['ganho'::text, 'perdido'::text, 'cancelado'::text, 'finalizado'::text]) AS aberto,
    n.empresa_id,
    em.nome AS empresa_nome,
    n.contato_id,
    TRIM(BOTH FROM concat_ws(' '::text, c.nome, c.sobrenome)) AS contato_nome,
    c.email AS contato_email,
    n.responsavel_id,
    m.nome AS responsavel_nome,
    n.previsao_fechamento,
    n.valor_setup,
    n.valor_mensal,
    COALESCE(p.soma_setup, 0::numeric) AS soma_setup,
    COALESCE(p.soma_mensal, 0::numeric) AS soma_mensal,
    COALESCE(p.produtos, ''::text) AS produtos,
    COALESCE(p.produto_ids, '{}'::uuid[]) AS produto_ids,
    n.motivo_perda_id,
    mp.nome AS motivo_perda_nome,
    n.motivo_perda_obs,
    n.etapa_desde,
    CURRENT_DATE - (n.etapa_desde AT TIME ZONE 'America/Sao_Paulo'::text)::date AS dias_na_etapa,
    n.fechado_em,
    n.criado_em,
    n.atualizado_em,
    t.id AS proxima_tarefa_id,
    t.tipo AS proxima_tarefa_tipo,
    t.titulo AS proxima_tarefa_titulo,
    t.vence_em AS proxima_tarefa_em,
    (e.natureza <> ALL (ARRAY['ganho'::text, 'perdido'::text, 'cancelado'::text, 'finalizado'::text])) AND t.id IS NULL AS sem_tarefa,
    COALESCE(v.vencidas, 0::bigint) AS tarefas_vencidas,
    n.valor_anual,
    n.rap,
    n.rap_cliente,
    n.rap_adquirente,
    n.rap_calculo,
    n.rap_alertas
   FROM negocios n
     JOIN funis f ON f.id = n.funil_id
     JOIN funil_etapas e ON e.id = n.etapa_id
     LEFT JOIN empresas em ON em.id = n.empresa_id
     LEFT JOIN contatos c ON c.id = n.contato_id
     LEFT JOIN membros m ON m.user_id = n.responsavel_id
     LEFT JOIN motivos_perda mp ON mp.id = n.motivo_perda_id
     LEFT JOIN LATERAL ( SELECT sum(np.valor_setup * np.quantidade) AS soma_setup,
            sum(np.valor_mensal * np.quantidade) AS soma_mensal,
            string_agg(pr.nome, ', '::text ORDER BY pr.nome) AS produtos,
            array_agg(np.produto_id) AS produto_ids
           FROM negocio_produtos np
             JOIN produtos pr ON pr.id = np.produto_id
          WHERE np.negocio_id = n.id) p ON true
     LEFT JOIN LATERAL ( SELECT a.id,
            a.tipo,
            a.titulo,
            a.vence_em
           FROM atividades a
          WHERE a.negocio_id = n.id AND a.concluida = false AND (a.tipo = ANY (ARRAY['ligacao'::text, 'reuniao'::text, 'email'::text, 'whatsapp'::text, 'linkedin'::text, 'plano'::text, 'dossie'::text])) AND a.vence_em >= now()
          ORDER BY a.vence_em
         LIMIT 1) t ON true
     LEFT JOIN LATERAL ( SELECT count(*) AS vencidas
           FROM atividades a
          WHERE a.negocio_id = n.id AND a.concluida = false AND (a.tipo = ANY (ARRAY['ligacao'::text, 'reuniao'::text, 'email'::text, 'whatsapp'::text, 'linkedin'::text, 'plano'::text, 'dossie'::text])) AND a.vence_em < now()) v ON true;

/* -------------------------------------------------------------------- */
/* 3) Trava: não trocar o cálculo de uma linha com negócio aberto        */
/* -------------------------------------------------------------------- */

create or replace function linha_calculo_validar()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare v_abertos integer;
begin
  if new.calculo is not distinct from old.calculo then return new; end if;

  select count(*) into v_abertos
  from negocios n
  join funil_etapas e on e.id = n.etapa_id
  where e.natureza is distinct from 'ganho'
    and e.natureza is distinct from 'perdido'
    and e.natureza is distinct from 'cancelado'
    and e.natureza is distinct from 'finalizado'
    and exists (
      select 1 from negocio_produtos np join produtos p on p.id = np.produto_id
      where np.negocio_id = n.id and p.linha_negocio_id = new.id
    );

  if v_abertos > 0 then
    raise exception 'Esta linha de negócio tem % negócio(s) em aberto com produtos dela. Mudar a forma de cálculo recalcularia todos eles de uma vez. Feche ou mova esses negócios antes de trocar.', v_abertos
      using errcode = 'P0001';
  end if;

  return new;
end $$;

drop trigger if exists t_linha_calculo_validar on linhas_negocio;
create trigger t_linha_calculo_validar before update on linhas_negocio
  for each row execute function linha_calculo_validar();

commit;

-- ----------------------------------------------------------------------
-- CONFERÊNCIA RÁPIDA (rodar solto, fora da transação acima)
--
--   select column_name from information_schema.columns
--    where table_name = 'vw_negocios_lista'
--      and column_name in ('rap_cliente','rap_adquirente','rap_calculo','rap_alertas');
--   -- esperado: 4 linhas
--
--   select prosrc like '%nc.faixa%' as criar_proposta_leva_faixa
--     from pg_proc where proname = 'criar_proposta';
--   -- esperado: t
