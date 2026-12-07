-- Sistema Órbita · Logo da empresa (migração "empresas_logo")
--
-- APLICADO NO HML e no PROD em 17/10/2026 pelo Claude. Nada a rodar.
-- Não apaga dados.
--
-- A coluna guarda o caminho do arquivo no bucket, nunca a URL:
-- "<empresa_id>/logo-1729180000.png". A URL pública é montada pela tela e
-- pelo MCP a partir do caminho, em src/lib/empresaLogo.ts. Guardar a URL
-- amarraria o banco ao endereço do projeto Supabase, que muda entre HML e
-- PROD.
--
-- O timestamp no nome é de propósito: trocar o logo gera outro caminho, e o
-- navegador não mostra a imagem velha do cache.

alter table public.empresas add column if not exists logo_path text;

-- `vw_empresas_lista` também foi recriada, com `logo_path` como última coluna
-- e `security_invoker` ligado. O corpo da view nunca foi guardado neste
-- repositório, então não aparece aqui: o Claude recriou nos dois ambientes a
-- partir da definição real de cada um, que estavam idênticas.

/* ------------------------------------------------------------ Storage */

-- Bucket público: o logo aparece na lista, no cabeçalho da empresa e no
-- cartão do funil, e URL assinada por linha deixaria a lista lenta. Logo de
-- empresa não é dado sensível; o que é privado continua nos outros buckets.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'empresa-logos',
  'empresa-logos',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Escrever é só de membro. Ler é público, pela URL pública do bucket, e por
-- isso não há policy de select aqui.
create policy empresa_logos_inserir on storage.objects
  for insert to authenticated
  with check (bucket_id = 'empresa-logos' and public.e_membro());

create policy empresa_logos_atualizar on storage.objects
  for update to authenticated
  using (bucket_id = 'empresa-logos' and public.e_membro())
  with check (bucket_id = 'empresa-logos' and public.e_membro());

create policy empresa_logos_remover on storage.objects
  for delete to authenticated
  using (bucket_id = 'empresa-logos' and public.e_membro());
