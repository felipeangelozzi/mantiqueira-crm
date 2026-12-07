-- Logo da empresa: a policy que faltava para apagar, e a lista de órfãos.
--
-- Teste em PROD em 20/10/2026: trocar o logo deixava o arquivo antigo no
-- bucket. A empresa 6d9884cf-4b76-45e8-a4e7-3601fcdb3ef4 ficou com 3 arquivos
-- em empresa-logos/<id>/.
--
-- O código sempre esteve certo: `definirLogoDaEmpresa` apaga o antigo depois
-- de gravar o novo e atualizar `empresas.logo_path`, e `removerLogoDaEmpresa`
-- apaga também. O que falta é no banco.
--
-- Por que não apagava: para apagar um objeto, o Storage primeiro PROCURA a
-- linha em storage.objects com o token de quem chamou. O bucket empresa-logos
-- tem policy de insert, de update e de delete, mas não tem de select — foi
-- decisão registrada em 2026-10-17-empresas-logo.sql, com a ideia de que
-- bucket público não precisa, porque a leitura vai pela URL pública. E não
-- precisa mesmo para LER. Para APAGAR, precisa: sem select a linha é
-- invisível, o Storage não acha o que apagar, e devolve 200 com lista vazia.
-- Sem erro. Por isso não havia nem registro de falha.
--
-- ADM-61.

/* ------------------------------- 1. A policy que faltava — JÁ APLICADA */

-- APLICADA EM 20/10/2026 NOS DOIS AMBIENTES. Não rode de novo sem o drop:
--   HML  (uqtyqpkzcocsaaoamlhy): pelo Felipe, no SQL Editor.
--   PROD (lqkbuaghfyfddsxlfgyc): pelo Claude do Projeto, migration
--                               "empresa_logos_ler".
--
-- Ler a linha de metadado é só de membro. Isso não muda quem enxerga a
-- imagem: o arquivo já é público pela URL do bucket, e quem estava invisível
-- era a linha de storage.objects, não o arquivo. O `(select ...)` em volta da
-- função segue o padrão das outras três policies do bucket: assim o
-- planejador avalia uma vez por consulta, e não uma vez por linha.
--
-- O drop antes do create é para um reset futuro não quebrar aqui.
drop policy if exists empresa_logos_ler on storage.objects;

create policy empresa_logos_ler on storage.objects
  for select to authenticated
  using (bucket_id = 'empresa-logos' and (select public.e_membro()));

/* ------------------------------------- 2. Os órfãos que já existem (lista) */

-- SÓ LISTA. Não apaga nada: a aprovação é do Felipe, e a remoção vem depois.
-- Órfão é o arquivo do bucket que não é o logo_path atual de nenhuma empresa.
select
  o.name                                   as caminho,
  split_part(o.name, '/', 1)               as empresa_id,
  e.nome                                   as empresa,
  pg_size_pretty((o.metadata->>'size')::bigint) as tamanho,
  o.created_at
from storage.objects o
left join public.empresas e
  on e.id::text = split_part(o.name, '/', 1)
where o.bucket_id = 'empresa-logos'
  and not exists (
    select 1 from public.empresas a where a.logo_path = o.name
  )
order by empresa_id, o.created_at;

-- Quantos, e quanto pesam.
select
  count(*)                                        as orfaos,
  pg_size_pretty(sum((o.metadata->>'size')::bigint)) as peso
from storage.objects o
where o.bucket_id = 'empresa-logos'
  and not exists (
    select 1 from public.empresas a where a.logo_path = o.name
  );

/* ------------------------------------------- 3. A remoção dos órfãos */

-- NÃO SE FAZ AQUI. Um delete nesta tabela tira a linha de metadado e deixa o
-- arquivo no disco, sem linha nenhuma: fica pior do que estava.
--
-- A remoção sai pela API do Storage, com o script
-- `scripts/limpar-logos-orfaos.mjs`, que confere caminho por caminho que
-- nenhum deles é o `logo_path` de alguma empresa antes de apagar qualquer
-- coisa.
--
-- Lista aprovada pelo Felipe em 20/10/2026, em PROD, e mais nada:
--   51d1e1f1-82a2-427e-833f-d3273ea430da/logo-1792503025.png  (Gelius)
--   6d9884cf-4b76-45e8-a4e7-3601fcdb3ef4/logo-1792503007.png  (Ônix)
--   6d9884cf-4b76-45e8-a4e7-3601fcdb3ef4/logo-1792509332.png  (Ônix)
--
-- O `.emptyFolderPlaceholder` da raiz do bucket fica. É do próprio Storage.
-- O HML não tem órfão.
