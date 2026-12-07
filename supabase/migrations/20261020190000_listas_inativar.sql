-- Listas podem ser inativadas (ADM-62, Parte 2).
--
-- Até aqui não havia como tirar uma lista de circulação: ela ficava para
-- sempre na consulta e no seletor de sequências. Nada no sistema é excluído,
-- só inativado (BIBLIA.md, seção 3), e a lista passa a seguir a mesma regra.
--
-- Esta migration só acrescenta colunas. O índice único de nome está na
-- migration seguinte, de propósito: ele não entra enquanto houver nome
-- repetido entre as listas ativas, e resolver isso é decisão de quem opera,
-- não do script.
--
-- APLICADA NO HML em 20/10/2026, pelo Claude do Projeto, como
-- "listas_inativar". PROD pendente: só depois da validação do Felipe.
--
-- Primeira migration versionada do projeto. Até 20/10/2026 o registro de
-- banco eram os arquivos de `docs/banco/manual/`, aplicados à mão pelo
-- Claude do Projeto.

alter table public.listas
  add column if not exists ativa boolean not null default true,
  add column if not exists inativada_em timestamptz,
  add column if not exists inativada_por uuid references auth.users(id);

comment on column public.listas.ativa is
  'Lista em circulação. Inativa não aparece na consulta por padrão nem no seletor de sequências.';
comment on column public.listas.inativada_em is
  'Quando saiu de circulação. Null enquanto ativa.';
comment on column public.listas.inativada_por is
  'Quem inativou. Null enquanto ativa.';

-- Quem já existe continua ativo: a coluna nasce com default true, e o
-- `not null` garante que ninguém fique em estado indefinido.

-- A consulta padrão passa a filtrar por `ativa`, então vale o índice.
create index if not exists listas_ativa_idx on public.listas (ativa);
