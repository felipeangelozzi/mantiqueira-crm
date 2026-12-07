-- Lista sem critério devolve só os contatos à mão (ADM-62, Parte 1).
--
-- APLICADA NO HML em 20/10/2026, pelo Claude do Projeto, como
-- "lista_membros_sem_criterio". PROD pendente.
--
-- Ao aplicar, o cabeçalho da função foi completado sem a cláusula
-- `security`, que é o mesmo que `security invoker` (o padrão). Se a
-- conferência de `prosecdef` no HML devolver DEFINER, este arquivo está
-- errado e a guarda abaixo vai parar a aplicação no PROD — que é o que se
-- quer que aconteça.
--
-- Conferido contra a definição original em 20/10/2026, igual em HML e PROD.
-- O diff é de UMA condição: tudo o mais abaixo é o corpo que já estava lá,
-- inclusive `c.email is not null`, `c.descadastrado_em is null`, o
-- `cross join l` e a ordem dos dois ramos do union.
--
-- O defeito: a original usava `cardinality(l.segmentos) = 0 or ...` nos
-- quatro critérios. Isso é certo quando SÓ UM critério está vazio — ele
-- deixa de restringir — e é errado quando TODOS estão: aí nada restringe e
-- a lista devolve a base inteira. Foi assim que duas listas "Empresas
-- Tintas" apareceram em produção, em 20/10/2026, com todas as empresas.
--
-- A correção é uma condição a mais, não um filtro a menos: o ramo do filtro
-- só contribui quando a lista tem ao menos um critério. Lista sem critério
-- nenhum passa a devolver apenas os contatos incluídos à mão, que é o que
-- "lista à mão" sempre quis dizer.
--
-- Lista COM critério não muda em nada. "Empresas Tintas" (lote
-- "Lote 5 - Tintas" e duas exclusões à mão) tem critério, então o ramo do
-- filtro roda igual e ela continua resolvendo os mesmos 11 contatos. Para
-- conferir antes e depois:
--
--   select count(*) from public.lista_membros(
--     (select id from public.listas where nome = 'Empresas Tintas' limit 1));
--
-- A mesma regra vale em `temCriterio`, em `src/lib/listas.ts`, que é o que a
-- tela e o MCP usam para recusar antes de gravar. As duas precisam continuar
-- iguais.

-- `create or replace function` NÃO preserva a cláusula de segurança: sem
-- declarar, ela volta ao padrão (invoker). Se a original fosse `definer`,
-- trocar mudaria o que `sincronizar_listas` e `previa_ativacao` enxergam.
-- Este bloco para antes disso acontecer.
do $$
begin
  if exists (
    select 1 from pg_proc
    where proname = 'lista_membros'
      and pronamespace = 'public'::regnamespace
      and prosecdef
  ) then
    raise exception
      'lista_membros está como SECURITY DEFINER e esta migration a recria como INVOKER. Ajuste a cláusula antes de aplicar; nada foi alterado.';
  end if;
end
$$;

create or replace function public.lista_membros(p_lista uuid)
returns table (contato_id uuid, origem text)
language sql
stable
security invoker
set search_path to ''
as $function$
  with l as (select * from public.listas where id = p_lista),
  manual as (
    select m.contato_id, m.tipo
    from public.lista_contatos_manuais m
    where m.lista_id = p_lista
  ),
  filtro as (
    select c.id
    from public.contatos c
    left join public.empresas e on e.id = c.empresa_id
    cross join l
    where not l.teste
      -- A condição que faltava, e a única coisa que muda aqui. Sem critério
      -- nenhum, ninguém entra pelo filtro — em vez de todo mundo entrar.
      and (cardinality(l.segmentos) > 0
        or cardinality(l.lotes) > 0
        or cardinality(l.qualidades) > 0
        or l.score_minimo is not null)
      and c.email is not null
      and c.descadastrado_em is null
      -- Daqui para baixo, cada critério vazio deixa de restringir, que é o
      -- comportamento certo quando os outros estão preenchidos.
      and (cardinality(l.segmentos) = 0 or e.segmento = any(l.segmentos))
      and (cardinality(l.lotes) = 0 or e.lote = any(l.lotes))
      and (cardinality(l.qualidades) = 0 or c.qualidade_email = any(l.qualidades))
      and (l.score_minimo is null or e.score_molpay >= l.score_minimo)
  )
  select f.id, 'filtro'::text from filtro f
   where not exists (select 1 from manual m where m.contato_id = f.id)
  union all
  select m.contato_id, 'manual'::text from manual m where m.tipo = 'incluido';
$function$;

comment on function public.lista_membros(uuid) is
  'Quem está na lista agora. Lista sem critério nenhum devolve só os contatos incluídos à mão — critério vazio nunca significa a base inteira (ADM-62, 20/10/2026).';

/* ------------------------------- Lista de teste não aceita critério */

-- Até aqui a flag `teste` ignorava os filtros em silêncio. A trava passa a
-- ser explícita, no banco e na tela: lista de teste com critério faria
-- prospect de verdade receber a sequência inteira em cerca de uma hora,
-- porque na lista de teste cada dia de espera vira 15 minutos.
--
-- Confere antes e para com os nomes na mensagem. Nada é alterado nem
-- apagado: resolver é tirar os critérios da lista, ou desmarcar o teste.
-- Em 20/10/2026 não havia nenhuma assim, nem no HML nem no PROD.
do $$
declare
  problema text;
begin
  select string_agg(format('%s (%s)', nome, id), '; ' order by nome)
    into problema
  from public.listas
  where teste
    and (cardinality(segmentos) > 0
      or cardinality(lotes) > 0
      or cardinality(qualidades) > 0
      or score_minimo is not null);

  if problema is not null then
    raise exception
      'Há lista de teste com critério preenchido: %. Tire os critérios ou desmarque o teste antes; nada foi alterado.',
      problema;
  end if;
end
$$;

alter table public.listas
  drop constraint if exists listas_teste_sem_criterio;

alter table public.listas
  add constraint listas_teste_sem_criterio check (
    not teste
    or (cardinality(segmentos) = 0
      and cardinality(lotes) = 0
      and cardinality(qualidades) = 0
      and score_minimo is null)
  );
