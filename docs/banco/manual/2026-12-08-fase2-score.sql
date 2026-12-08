-- Mantiqueira · fase 2 (08/12/2026): score novo nas listas e no funil, e saída do score molPay.
-- Rodar DEPOIS de 2026-12-08-raspagem.sql. Pode rodar de novo.
begin;

-- 1. Listas passam a filtrar pelo score da Mantiqueira
CREATE OR REPLACE FUNCTION public.lista_membros(p_lista uuid)
 RETURNS TABLE(contato_id uuid, origem text)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with l as (select * from public.listas where id = p_lista),
  manual as (select m.contato_id, m.tipo from public.lista_contatos_manuais m where m.lista_id = p_lista),
  filtro as (
    select c.id
    from public.contatos c
    left join public.empresas e on e.id = c.empresa_id
    cross join l
    where not l.teste
      -- Sem critério nenhum, ninguém entra pelo filtro.
      and (cardinality(l.segmentos) > 0
        or cardinality(l.lotes) > 0
        or cardinality(l.qualidades) > 0
        or l.score_minimo is not null)
      and c.email is not null
      and c.descadastrado_em is null
      and (cardinality(l.segmentos) = 0 or e.segmento = any(l.segmentos))
      and (cardinality(l.lotes) = 0 or e.lote = any(l.lotes))
      and (cardinality(l.qualidades) = 0 or c.qualidade_email = any(l.qualidades))
      and (l.score_minimo is null or e.score_total >= l.score_minimo)
  )
  select f.id, 'filtro'::text from filtro f
   where not exists (select 1 from manual m where m.contato_id = f.id)
  union all
  select m.contato_id, 'manual'::text from manual m where m.tipo = 'incluido';
$function$
;

-- 2. Lista de empresas com score, grupo, Instagram e WhatsApp (sai o score molPay)
drop view if exists public.vw_empresas_lista;
create view public.vw_empresas_lista with (security_invoker=on) as
 SELECT id,
    nome,
    cnpj,
    cidade,
    uf,
    site,
    segmento,
    lote,
    "substring"(lote, '^Lote [0-9]+'::text) AS lote_grupo,
    score_total,
    grupo,
    instagram,
    whatsapp,
    faixa_faturamento,
    estagio,
    descricao,
    criado_em,
    atualizado_em,
    (( SELECT count(*) AS count
           FROM contatos c
          WHERE (c.empresa_id = e.id)))::integer AS qtd_contatos,
    ( SELECT max(a.ocorrido_em) AS max
           FROM atividades a
          WHERE (a.empresa_id = e.id)) AS ultima_atividade_em,
    logo_path
   FROM empresas e;
grant select on public.vw_empresas_lista to authenticated, service_role;

-- 3. Negócios com o grupo, o score e o Instagram da clínica (colunas novas no fim)
create or replace view public.vw_negocios_lista with (security_invoker=on) as
 SELECT n.id,
    n.titulo,
    n.funil_id,
    f.nome AS funil_nome,
    n.etapa_id,
    e.nome AS etapa_nome,
    e.ordem AS etapa_ordem,
    e.natureza,
    (e.natureza <> ALL (ARRAY['ganho'::text, 'perdido'::text, 'cancelado'::text, 'finalizado'::text])) AS aberto,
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
    COALESCE(p.soma_setup, (0)::numeric) AS soma_setup,
    COALESCE(p.soma_mensal, (0)::numeric) AS soma_mensal,
    COALESCE(p.produtos, ''::text) AS produtos,
    COALESCE(p.produto_ids, '{}'::uuid[]) AS produto_ids,
    n.motivo_perda_id,
    mp.nome AS motivo_perda_nome,
    n.motivo_perda_obs,
    n.etapa_desde,
    (CURRENT_DATE - ((n.etapa_desde AT TIME ZONE 'America/Sao_Paulo'::text))::date) AS dias_na_etapa,
    n.fechado_em,
    n.criado_em,
    n.atualizado_em,
    t.id AS proxima_tarefa_id,
    t.tipo AS proxima_tarefa_tipo,
    t.titulo AS proxima_tarefa_titulo,
    t.vence_em AS proxima_tarefa_em,
    ((e.natureza <> ALL (ARRAY['ganho'::text, 'perdido'::text, 'cancelado'::text, 'finalizado'::text])) AND e.pede_tarefa AND (t.id IS NULL)) AS sem_tarefa,
    COALESCE(v.vencidas, (0)::bigint) AS tarefas_vencidas,
    n.valor_anual,
    n.rap,
    n.rap_cliente,
    n.rap_adquirente,
    n.rap_calculo,
    n.rap_alertas,
    e.pede_tarefa,
    e.dias_limite,
    em.grupo AS empresa_grupo,
    em.score_total AS empresa_score,
    em.instagram AS empresa_instagram,
    em.whatsapp AS empresa_whatsapp
   FROM (((((((((negocios n
     JOIN funis f ON ((f.id = n.funil_id)))
     JOIN funil_etapas e ON ((e.id = n.etapa_id)))
     LEFT JOIN empresas em ON ((em.id = n.empresa_id)))
     LEFT JOIN contatos c ON ((c.id = n.contato_id)))
     LEFT JOIN membros m ON ((m.user_id = n.responsavel_id)))
     LEFT JOIN motivos_perda mp ON ((mp.id = n.motivo_perda_id)))
     LEFT JOIN LATERAL ( SELECT sum((np.valor_setup * np.quantidade)) AS soma_setup,
            sum((np.valor_mensal * np.quantidade)) AS soma_mensal,
            string_agg(pr.nome, ', '::text ORDER BY pr.nome) AS produtos,
            array_agg(np.produto_id) AS produto_ids
           FROM (negocio_produtos np
             JOIN produtos pr ON ((pr.id = np.produto_id)))
          WHERE (np.negocio_id = n.id)) p ON (true))
     LEFT JOIN LATERAL ( SELECT a.id,
            a.tipo,
            a.titulo,
            a.vence_em
           FROM atividades a
          WHERE ((a.negocio_id = n.id) AND (a.concluida = false) AND e_tipo_tarefa(a.tipo) AND (a.vence_em >= now()))
          ORDER BY a.vence_em
         LIMIT 1) t ON (true))
     LEFT JOIN LATERAL ( SELECT count(*) AS vencidas
           FROM atividades a
          WHERE ((a.negocio_id = n.id) AND (a.concluida = false) AND e_tipo_tarefa(a.tipo) AND (a.vence_em < now()))) v ON (true));

-- 4. O score molPay sai da empresa
alter table public.empresas drop constraint if exists empresas_score_molpay_check;
alter table public.empresas drop column if exists score_molpay;

commit;

-- Conferência: deve trazer 251 ou mais, com grupo preenchido
select grupo, count(*) from public.vw_empresas_lista group by grupo order by grupo;
