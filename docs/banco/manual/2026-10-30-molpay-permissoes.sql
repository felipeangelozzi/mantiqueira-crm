-- Sistema Órbita · molPay · Permissões das tabelas e funções novas
--
-- Rodar DEPOIS dos outros cinco arquivos de 30/10/2026 (é o arquivo 6 da ordem do PROD).
-- Aplicado no HML em 30/10/2026. NÃO APAGA DADOS. É IDEMPOTENTE.
--
-- POR QUÊ
--   molpay-politica-fap.sql criou linha_politica e negocio_premissas sem GRANT.
--   Neste projeto o usuário logado (authenticated) não recebe permissão
--   automática, então a tela não enxergava a política: todo negócio molPay
--   aparecia como cálculo padrão, sem quebra cliente/adquirente, sem bloco de
--   premissas e sem o popup. As regras de linha (RLS) continuam decidindo
--   quem vê e quem edita; o GRANT só abre a porta.
--
--   No sentido oposto, simular_rap, alertas_negocio e fmt_brl ficaram com a
--   permissão padrão do Postgres (qualquer um, inclusive anon). O padrão do
--   projeto é liberar só para authenticated, e só o que a tela chama.

begin;

-- Tabelas: mesmo nível de produtos (sem DELETE pela API)
grant select, insert, update on table linha_politica to authenticated;
grant select, insert, update on table negocio_premissas to authenticated;

-- Funções: fechar para todos, abrir só o que a tela e o MCP chamam
revoke execute on function simular_rap(uuid, jsonb) from public, anon;
grant execute on function simular_rap(uuid, jsonb) to authenticated;

revoke execute on function alertas_negocio(uuid) from public, anon, authenticated;
revoke execute on function fmt_brl(numeric) from public, anon, authenticated;

commit;

-- CONFERÊNCIA RÁPIDA
--   select table_name, string_agg(privilege_type, ',') from information_schema.role_table_grants
--    where table_name in ('linha_politica','negocio_premissas') and grantee = 'authenticated' group by 1;
--   -- esperado: INSERT,SELECT,UPDATE (+ TRUNCATE,REFERENCES,TRIGGER que já vinham)
