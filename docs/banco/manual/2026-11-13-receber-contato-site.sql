-- Aplicado no HML como migration 20261113125625_receber_contato_site; no PROD aplicado via MCP pelo Claude do Projeto.
-- Formulário de contato do site institucional (orbitasolutions.com.br).
-- Grava em formularios_site (aparece na página Formulários do Admin), acha ou cria
-- empresa e contato, registra a atividade de formulário e abre uma tarefa de e-mail
-- para o Felipe responder no mesmo dia. Não cria negócio: quem decide é o comercial.
create or replace function public.receber_contato_site(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_resp    uuid;
  v_form    uuid;
  v_emp     uuid;
  v_cont    uuid;
  v_nome    text := btrim(coalesce(p->>'nome',''));
  v_empresa text := btrim(coalesce(p->>'empresa',''));
  v_email   text := lower(btrim(coalesce(p->>'email','')));
  v_fone    text := regexp_replace(coalesce(p->>'whatsapp',''), '\D', '', 'g');
  v_resumo  text;
begin
  if v_nome = '' or v_empresa = '' or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Contato incompleto.' using errcode = 'P0001';
  end if;

  select user_id into v_resp from membros where lower(email) = 'felipe@orbitasolutions.com.br' limit 1;

  insert into formularios_site (payload, campanha, utm_source, utm_medium, utm_campaign, utm_content, utm_term, pagina)
  values (p, 'site-institucional', p->>'utm_source', p->>'utm_medium', p->>'utm_campaign',
          p->>'utm_content', p->>'utm_term', p->>'pagina')
  returning id into v_form;

  select c.id, c.empresa_id into v_cont, v_emp from contatos c
  where lower(btrim(coalesce(c.email,''))) = v_email
  order by c.criado_em limit 1;

  if v_emp is null then
    select e.id into v_emp from empresas e where lower(btrim(e.nome)) = lower(v_empresa) order by e.criado_em limit 1;
  end if;
  if v_emp is null then
    insert into empresas (nome, estagio, lote, descricao)
    values (v_empresa, 'lead', 'Site institucional', 'Entrou pelo formulário de contato do site.')
    returning id into v_emp;
  end if;

  if v_cont is null then
    insert into contatos (empresa_id, nome, sobrenome, email, telefone, papel, qualidade_email, origem_consentimento)
    values (v_emp, split_part(v_nome,' ',1), nullif(btrim(substr(v_nome, length(split_part(v_nome,' ',1))+1)),''),
            v_email, nullif(v_fone,''), 'fornecedor', 'nao_avaliado', 'formulario')
    returning id into v_cont;
  end if;

  v_resumo := format('%s (%s) escreveu pelo site. Interesse: %s. Porte: %s. E-mail: %s%s.%s',
                     v_nome, v_empresa, coalesce(nullif(p->>'interesse',''),'?'), coalesce(nullif(p->>'porte',''),'?'),
                     v_email, case when v_fone <> '' then ', WhatsApp: ' || v_fone else '' end,
                     case when coalesce(p->>'mensagem','') <> '' then E'\nMensagem: ' || left(p->>'mensagem', 2000) else '' end);

  insert into atividades (tipo, titulo, descricao, dados, concluida, empresa_id, contato_id, responsavel_id, criado_por)
  values ('formulario', 'Formulário do site', v_resumo, p, true, v_emp, v_cont, v_resp, v_resp);

  insert into atividades (tipo, titulo, descricao, vence_em, empresa_id, contato_id, responsavel_id, criado_por)
  values ('email', 'Responder contato do site', v_resumo, now(), v_emp, v_cont, v_resp, v_resp);

  update formularios_site set contato_id = v_cont where id = v_form;

  return jsonb_build_object('ok', true, 'empresa_id', v_emp, 'contato_id', v_cont, 'resumo', v_resumo);
end $function$;

revoke all on function public.receber_contato_site(jsonb) from public, anon, authenticated;
grant execute on function public.receber_contato_site(jsonb) to service_role;
