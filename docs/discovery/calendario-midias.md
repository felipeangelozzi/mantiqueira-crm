# Discovery · Calendário de mídias
Data: 08/12/2026 · Status: aprovado · Jira: — · Apetite: 1 etapa

## 1. Problema e resultado esperado
O Manual de Publicação do Instagram pede 2 carrosséis por semana, stories em pelo menos 4 dias, uma ordem fixa de pilares e um checklist antes de publicar. Não havia onde planejar nem acompanhar a produção. Sem isso o ritmo cai, e o aquecimento das clínicas (seguir, interagir, direct) depende do perfil passar autoridade.

Resultado: cumprir o ritmo do manual em pelo menos 90% das semanas, medido no próprio calendário (`midia_ritmo`): uma semana encerrada cumpre quando o publicado alcança a meta de todos os formatos.

## 2. Usuários e ganho
O Felipe, que produz sozinho, algumas vezes por semana. O Claude, pelo MCP, para planejar o mês e responder o que sai na semana.
Ganho: abrir uma tela e saber o que publicar, em que etapa cada peça está e se a semana fecha a meta.

## 3. Solução escolhida (e alternativas descartadas, com motivo)
Uma área nova, **Mídias**, com três visões da mesma pauta: Calendário (mês e semana), Produção (kanban) e Lista (consulta com Excel). Canais, pilares e ritmo são cadastros editáveis.

Descartadas:
- Planilha ou Notion fora do CRM: não conversa com o MCP e fica longe da prospecção.
- Publicar direto no Instagram: exige app aprovado na Meta; não muda a meta agora.
- Puxar métricas dos Insights pela API: mesmo motivo. Os números entram à mão.

## 4. Hipóteses e como medir
Acreditamos que planejar e acompanhar as pautas no CRM, com aviso de ritmo e de rodízio, faz o Felipe manter o ritmo do manual, porque ele vê a semana inteira num lugar só. Saberemos quando 90% das semanas fecharem a meta em `midia_ritmo`.

## 5. Maior risco e versão mínima
Risco: o ritmo cair por falta de tempo de produção, não de planejamento.
Versão mínima: pautas, kanban, calendário, aviso de ritmo e de rodízio, planejamento automático do período e números do post à mão.

## 6. Tela aprovada
Sem Claude Design: a proposta aprovada na conversa de 08/12/2026 é a referência. Componentes ob-* e o padrão das telas de Negócios.
- **/midias** com abas Calendário, Produção e Lista, filtro de canal, pilar, formato e responsável.
- Calendário: mês (padrão) e semana. Cartão colorido pelo pilar, com formato e etapa. Arrastar muda o dia (mantém o horário). Faixa da semana com a meta: "Carrossel 1 de 2". Botões "Planejar período" e "Nova pauta" (clicar num dia abre a pauta já com a data).
- Produção: kanban Ideia, Roteiro, Design, Revisão, Agendado, Publicado. Arrastar muda a etapa. No celular, abas por etapa e "Mover para".
- Lista: filtros, ordenação, paginação e Exportar Excel.
- **/midias/[id]** e **/midias/nova**: título, canal, formato, pilar (sugestão do rodízio), etapa, data e hora, responsável, roteiro, legenda, link dos arquivos, checklist do canal, link do post e números (quando publicada). Inativar com confirmação.
- **/midias/configurar**: canais (nome, cor, checklist, rodízio de pilares, ritmo por formato com dias e horário) e pilares (nome, pergunta, cor, peso no mês, ordem, ativo).

## 7. Dados e regras
SQL: `docs/banco/manual/2026-12-08-calendario-midias.sql` (o Felipe roda no SQL Editor).
- Área nova `midias` em `perfil_permissoes` e em `minhas_permissoes()`. Perfis que editam Configurações começam editando Mídias.
- `midia_canais` (nome, cor, ordem, ativo, checklist text[], rotacao_pilares uuid[]).
- `midia_pilares` (nome, pergunta, cor, peso %, ordem, ativo).
- `midia_metas` (canal, formato, por_semana, dias_semana 1..7, hora, segue_rotacao, ativo).
- `midia_pautas` (título, canal, pilar, formato, etapa, publicar_em, responsável, roteiro, legenda, links, checklist_feito, números do post, publicado_em, ativo, criado_via).
- Formatos: carrossel, story, post, reels, video. Etapas: ideia, roteiro, design, revisao, agendado, publicado. Valores fixos em `src/lib/rotulos.ts`.
- Gatilho `midia_pauta_preparar`: título obrigatório; canal e pilar ativos; Agendado e Publicado exigem data; Publicado grava `publicado_em`; mexer nos números grava `metricas_em`; `criado_via` e `atualizado_via` = claude quando vem do MCP.
- Ritmo (`midia_metas`) não se exclui: desliga-se (ativo = false), como o resto do sistema.
- O planejamento não pula feriados: o perfil publica em qualquer dia.
- RLS: ler com `pode('midias','visualiza')`, criar e alterar com `pode('midias','edita')`. Sem exclusão: pauta, canal e pilar são inativados.
- `vw_midia_pautas`: pauta com canal, pilar, responsável, dia e semana em São Paulo, checklist feito/total, `atrasada` e `fora_do_rodizio`.
- Rodízio: o par (pilar anterior, pilar atual) dos formatos que seguem rodízio precisa aparecer em sequência no rodízio do canal, de forma circular. Seed do manual: Quanto cobrar, Qual tecnologia, Quanto rende, Quanto cobrar, Como financiar, Qual tecnologia.
- `midia_proximo_pilar(canal, antes)`: o pilar da vez.
- `midia_ritmo(inicio, fim)`: por semana e formato, meta, previstas, publicadas e falta.
- `midia_planejar(canal, inicio, fim)`: cria pautas em Ideia nos dias do ritmo, sem duplicar o dia, com o pilar da vez. Máximo de 3 meses por vez.
- Seed: canal Instagram com o checklist do manual; 4 pilares com peso 35/25/25/15; carrossel 2 por semana (seg e qui) com rodízio; story 4 por semana (seg, ter, qua, sex); horário 11h30.

Volume: umas 25 pautas por mês.

## 8. Ferramentas do MCP
Entram agora (todas chamam as mesmas consultas e operações da tela):
- `listar_pautas` (período, canal, etapa, formato, pilar) → `vw_midia_pautas`.
- `ver_pauta` (id) → `vw_midia_pautas` + checklist do canal.
- `criar_pauta` → `midia_pautas` (gatilho `midia_pauta_preparar`). Sem pilar em formato com rodízio, usa `midia_proximo_pilar`. Grava `criado_via = claude`; toda alteração pelo MCP grava `atualizado_via = claude`, e a tela mostra "via Claude".
- `atualizar_pauta` (etapa, data, pilar, textos, links, checklist, números) → mesma operação da tela.
- `planejar_midias` (canal, início, fim, confirmar) → `midia_planejar`. Sem `confirmar`, só conta quantas nasceriam (`p_simular`); o Claude mostra o número e só cria depois do sim da pessoa.
- `ritmo_midias` (período) → `midia_ritmo`.
- `listar_canais_e_pilares` → cadastros ativos, com rodízio e ritmo.

Ficam de fora: inativar pauta e editar canais, pilares e ritmo (configuração, protocolo de 16/10/2026).

## 9. Decisões de UX
- Visibilidade: faixa da meta por semana (conta as pautas previstas, para planejar), selo "Fora do rodízio", selo "Atrasada" (data passou e não está Publicado), checklist "5/8". O cabeçalho mostra a meta de verdade: das semanas encerradas, quantas tiveram a meta publicada.
- Linguagem: "pauta", "pilar", "rodízio", nomes de etapa do manual.
- Controle: arrastar volta se o banco recusar; inativar pede confirmação e pode ser desfeito na Lista (filtro Inativas).
- Prevenção: Agendado e Publicado sem data são recusados com a frase do banco; planejar mostra o período antes de criar.
- Cor nunca é o único sinal: o cartão leva o nome do pilar.
- Celular: kanban em abas, calendário vira agenda da semana em lista.
- Página de consulta (Lista): filtros, ordenação, paginação e Excel.

## 10. Critérios de aceite
- Dado o SQL rodado, quando abro Configurações > Acessos, então o perfil mostra a área Mídias.
- Quando crio uma pauta sem título, então vejo "Dê um título à pauta.".
- Quando arrasto uma pauta sem data para Agendado, então ela volta e vejo a mensagem do banco.
- Quando arrasto uma pauta no calendário para outro dia, então a data muda e o horário fica.
- Quando planejo janeiro de 2027 no Instagram, então a tela avisa antes que vão nascer 25 pautas (8 carrosséis às segundas e quintas e 17 stories) e, ao confirmar, elas nascem em Ideia com os pilares no rodízio; planejar de novo não duplica.
- Quando a semana tem 1 carrossel, então a faixa mostra "Carrossel 1 de 2" em atenção.
- Quando dois carrosséis seguidos quebram o rodízio, então o segundo leva "Fora do rodízio".
- Quando movo para Publicado e preencho salvamentos, então a data de publicação e a dos números ficam gravadas.
- Quando edito um pilar (nome, cor, peso) em Configurar, então o calendário mostra o novo nome e cor.
- Quando crio um canal novo, então ele aparece no filtro e no formulário da pauta.
- A Lista filtra, ordena, pagina e exporta Excel do que está filtrado.
- Quando inativo uma pauta, então ela sai do calendário e do kanban, aparece na Lista com "Mostrar inativas" e pode ser reativada.
- Mídias aparece no menu, no grupo Marketing, e a busca Ctrl+K acha a tela por "calendário", "instagram" ou "pautas".
- Pauta em Agendado com a data já passada aparece como Atrasada até ir para Publicado.
- Perfil com Mídias em Visualiza vê as telas sem botões e com o selo "Somente leitura"; sem acesso, a área some do menu.
- MCP: `planejar_midias`, `listar_pautas`, `criar_pauta` (marca via Claude), `atualizar_pauta` e `ritmo_midias` respondem com as mesmas regras da tela.

## 11. Armadilhas
- Fuso: dia e semana sempre em São Paulo.
- Rodízio com pilar repetido (Quanto cobrar aparece duas vezes): a posição é desempatada pelo penúltimo pilar.
- O planejamento só olha a existência de pauta do mesmo formato no dia; mudar o ritmo depois não apaga nada.

## 12. Fora do escopo
Publicar no Instagram, métricas automáticas, upload de imagens no CRM (só link), aprovação por outra pessoa, comentários na pauta, ligação da pauta com negócio ou empresa.

## 13. Decisões para a Bíblia do produto
- 08/12/2026: área Mídias na matriz de perfis, no grupo Marketing do menu. Canais, pilares e ritmo são configurados dentro da própria área (quem edita Mídias), como exceção à regra de Configurações: são o vocabulário de quem produz, não do sistema.
- 08/12/2026: números do post entram à mão até haver integração com a Meta.
- 08/12/2026: criação em lote pelo MCP (planejar) sempre passa por uma prévia com o número e pela confirmação da pessoa.

## 14. Pendências (decididas pelo Claude com a recomendação do PO; o Felipe pode rever)
- Configuração dentro de Mídias, e não em Configurações (sugestão do PO, adotada).
- Ritmo só se desliga, não se exclui (adotado).
- Planejamento não pula feriados (adotado: o perfil publica em qualquer dia).
- Meta conta o publicado; a faixa da semana mostra o previsto (adotado).
- Inativar pauta fica fora do MCP; em troca, planejar tem prévia obrigatória (adotado).
- Ritmo de stories: o planejamento cria um story por dia do ritmo; para planejar stories à mão, basta desligar o formato story em Configurar.
- Checklist marcado é guardado pelo texto do item: renomear um item desmarca ele nas pautas (aviso na tela de Configurar).
