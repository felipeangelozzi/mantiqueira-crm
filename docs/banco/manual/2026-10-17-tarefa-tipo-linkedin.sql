-- Sistema Órbita · Tipo de tarefa LinkedIn (migração "tarefa_tipo_linkedin")
--
-- APLICADO NO HML e no PROD em 17/10/2026 pelo Claude. Nada a rodar.
-- Não apaga dados.
--
-- O valor salvo é 'linkedin', minúsculo, como todos os outros tipos. O rótulo
-- "LinkedIn" mora em src/lib/rotulos.ts, que é onde ficam os valores fixos
-- (BIBLIA.md, seção 3).
--
-- LinkedIn se comporta como WhatsApp: é tarefa de negócio, e tarefa de
-- negócio exige data e hora.

alter table public.atividades drop constraint if exists atividades_tipo_check;

alter table public.atividades add constraint atividades_tipo_check
  check (tipo in (
    'resposta',
    'formulario',
    'nota',
    'ligacao',
    'whatsapp',
    'linkedin',
    'reuniao',
    'email',
    'plano',
    'dossie',
    'tarefa'
  ));

-- Além da constraint acima, foram recriados nos dois ambientes, todos com a
-- lista de tipos acrescida de 'linkedin':
--
--   1. a função public.atividade_preparar(), onde 'linkedin' entrou na lista
--      de tarefas de negócio que exigem vence_em, com a mesma mensagem
--      "Informe a data e a hora da tarefa.";
--   2. a view public.vw_tarefas_abertas;
--   3. a view public.vw_negocios_lista, na próxima tarefa e na contagem de
--      vencidas.
--
-- O corpo dessas três não está guardado neste repositório, então não aparece
-- aqui: o Claude recriou cada uma a partir da definição real do ambiente, que
-- no PROD estava idêntica à do HML. As duas views seguem com security_invoker
-- on.
