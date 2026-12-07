-- Nome de lista não se repete entre as ativas (ADM-62, Parte 2).
--
-- APLICADA NO HML em 20/10/2026, pelo Claude do Projeto, como
-- "listas_nome_unico_ativa". PROD pendente.
--
-- RODAR SÓ DEPOIS DE RESOLVER OS REPETIDOS. O bloco abaixo confere antes e
-- para com a lista dos nomes na mensagem, em vez de deixar o índice falhar
-- com "could not create unique index" e nenhuma pista.
--
-- Nada é apagado aqui. Resolver um repetido é inativar uma das listas pela
-- tela (Listas → Inativar) ou pelo MCP (`inativar_lista`), o que já é
-- possível depois da migration anterior. Inativar tira a linha do índice,
-- porque ele é parcial em `where ativa`.
--
-- Conferido em 20/10/2026: não há nome repetido entre as ativas, nem no HML
-- nem no PROD. As duas listas "Empresas Tintas" duplicadas, criadas sem
-- querer pelo salvamento automático, já foram apagadas — são justamente as
-- que a Parte 1 impede de existir daqui em diante. O bloco abaixo passa.
--
-- Para ver o que está repetido antes de rodar:
--
--   select lower(trim(nome)) as chave, count(*), array_agg(id) as ids
--   from public.listas where ativa group by 1 having count(*) > 1;

do $$
declare
  repetidos text;
begin
  select string_agg(format('%s (%s listas)', chave, quantas), '; ' order by chave)
    into repetidos
  from (
    select lower(trim(nome)) as chave, count(*) as quantas
    from public.listas
    where ativa
    group by 1
    having count(*) > 1
  ) r;

  if repetidos is not null then
    raise exception
      'Há nome repetido entre as listas ativas: %. Inative uma de cada antes de criar o índice; nada foi alterado.',
      repetidos;
  end if;
end
$$;

-- Parcial em `ativa`: inativa pode repetir nome, porque ela saiu de
-- circulação e o histórico não deve ser reescrito para caber numa regra nova.
-- A chave é a mesma de `chaveDoNome` em `src/lib/listas.ts`, e as duas
-- precisam continuar iguais.
create unique index if not exists listas_nome_ativa_unico
  on public.listas (lower(trim(nome)))
  where ativa;
