-- Mantiqueira · Filtro regional em Negócios (fase 2, 08/12/2026)
-- Acrescenta cidade, UF e "Cidade, UF" da clínica no fim de vw_negocios_lista.
-- Só acrescenta colunas no fim: pode rodar de novo, não apaga nada.

begin;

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
    em.whatsapp AS empresa_whatsapp,
    em.cidade AS empresa_cidade,
    em.uf AS empresa_uf,
    NULLIF(concat_ws(', '::text, em.cidade, em.uf), ''::text) AS empresa_local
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

commit;
