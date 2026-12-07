Etapa 04 do Sistema Órbita: telas **Empresas** (lista e detalhe) e **Contatos** (ADM-12), no repositório `C:\dev\orbita-admin`. O banco de HML já foi preparado pelo Claude. Você não mexe no banco, não roda migrations e não usa o CLI do Supabase.

## Antes de começar

1. `git checkout hml && git pull`, depois crie `feat/ADM-12-empresas-e-contatos`.
2. Copie `docs/design/supabase/database.types.ts` por cima de `src/lib/supabase/database.types.ts` (versão nova do Claude, com as views `vw_empresas_lista` e `vw_contatos_lista`) e apague a cópia em `docs/design/supabase/`.
3. Se o servidor de desenvolvimento ainda estiver rodando de rodadas anteriores, desligue. **Teste local não faz parte desta rodada**: o Felipe testa no HML publicado depois do merge.

## Referência de design (leia antes de codar)

- `docs/design/HANDOFF.md`: regras gerais, "Estados obrigatórios em toda lista", "Rótulos dos valores do banco" e a linha de cada tela no "Mapa tela → dados".
- Telas: `docs/design/telas/png/` e `docs/design/telas/html/` dos artboards **Empresas**, **EmpresaDetalhe** e **Contatos**. O HTML estático tem as medidas, os espaçamentos e os textos exatos. Siga o layout, a hierarquia e os componentes; os dados de exemplo das imagens não são reais.
- Componentes: use os de `src/components/ui/` (`StatusBadge`, `EmailQualityBadge`, `Tag`, `Card`, `SearchField`, `Segmented`, `Button`, `EmptyState`, `Banner`, `Avatar`, `TextField`). Rótulos sempre de `src/lib/rotulos.ts`.

## O que o banco oferece (HML)

- `vw_empresas_lista`: todas as colunas de `empresas` mais `lote_grupo` ("Lote 1" a "Lote 4", tirado do prefixo de `lote`), `qtd_contatos` e `ultima_atividade_em`.
- `vw_contatos_lista`: contato com `empresa`, `cidade`, `uf`, `nome_completo` (nome + sobrenome), `descadastrado` (true se `descadastrado_em` existe ou o e-mail está em `descadastros`) e a inscrição mais recente (`ultima_inscricao_status`, `ultima_inscricao_sequencia`, `ultima_inscricao_em`).
- As duas views respeitam as regras de linha (só devolvem dados com MFA e aparelho aprovado, como as tabelas).
- Escrita direta nas tabelas `empresas`, `contatos` e `atividades` está liberada para membros. Ao inserir em `atividades`, preencha `criado_por` com o id do usuário logado.
- Dados atuais no HML: 230 empresas, 188 contatos (4 sem empresa), 0 atividades, 0 sequências, 0 inscrições. Há empresas duplicadas da importação do HubSpot (nome igual ao domínio, por exemplo "pilarexport.com"); a limpeza é o ADM-24 e não é desta rodada.

## 1 · Empresas · lista (`/empresas`)

1. Lê de `vw_empresas_lista` no servidor. Paginação no servidor, 50 por página, com página, busca, filtros e ordenação na URL (`searchParams`), para o link poder ser compartilhado e o botão voltar funcionar.
2. Busca por nome ou CNPJ (`ilike`, ignorando pontuação do CNPJ digitado).
3. Filtros: lote (`lote_grupo`), segmento, estágio, UF, faixa de faturamento (valores distintos vindos do banco) e score molPay (faixa de 0 a 100). Mostre os filtros ativos como `Tag` removível e um "Limpar filtros".
4. Colunas e visual conforme o artboard Empresas. Estágio com `StatusBadge` nos tons do HANDOFF. Score com `tabular-nums`. Última atividade em data relativa curta ("há 3 dias") e, se nula, "Sem atividade".
5. Ordenação padrão: score molPay decrescente (nulos por último), depois nome.
6. Linha inteira clicável para o detalhe (link real, acessível pelo teclado).
7. Estados: carregando (esqueleto com o formato das linhas), vazio sem filtro ("Nenhuma empresa cadastrada"), vazio com filtro ("Nenhuma empresa com esses filtros" + "Limpar filtros") e erro.

## 2 · Empresas · detalhe (`/empresas/[id]`)

1. Cabeçalho com nome, cidade/UF, site (link externo), CNPJ, segmento, lote, faixa e score, conforme o artboard EmpresaDetalhe. A `descricao` aparece como texto de apoio.
2. **Mudar estágio**: `Segmented` ou menu com os cinco estágios. Grava em `empresas.estagio` por server action, com atualização otimista e volta ao valor anterior se falhar.
3. **Contatos da empresa**: lista com nome completo, cargo, e-mail com `EmailQualityBadge`, telefone e a situação da inscrição mais recente. Contato descadastrado leva `StatusBadge` "Descadastrou".
4. **Adicionar contato**: formulário com nome, sobrenome, e-mail, cargo, telefone, papel (fornecedor ou revenda) e origem do consentimento (obrigatória). `qualidade_email` nasce `nao_avaliado` (ou `sem_email` se o e-mail ficar vazio). Valide o formato do e-mail e avise se já existir contato com o mesmo e-mail.
5. **Atividades** (mais recentes primeiro): linha do tempo com tipo, título, descrição, autor e data. **Registrar atividade** com os tipos nota, ligação, WhatsApp, reunião e tarefa (resposta e formulário não são manuais). Tarefa tem `vence_em` e pode ser marcada como concluída.
6. Empresa inexistente: tela de "Empresa não encontrada" com link para a lista.

## 3 · Contatos (`/contatos`)

1. Lê de `vw_contatos_lista`, com o mesmo padrão de paginação, busca e filtros na URL.
2. Busca por nome, e-mail ou empresa. Filtros: qualidade do e-mail, papel, origem do consentimento, UF e situação da inscrição.
3. Colunas conforme o artboard Contatos: nome completo (ou o e-mail quando não houver nome), empresa (link para o detalhe), cargo, e-mail com `EmailQualityBadge`, situação da inscrição com `StatusBadge` (ou "Sem sequência").
4. **Inscrever em sequência**: o botão e a seleção em massa aparecem como no design, mas ficam desabilitados com a dica "Disponível quando as sequências estiverem prontas (etapa 05)". Deixe pronta a função pura que decide se um contato pode ser inscrito, para a etapa 05 reutilizar: bloqueia se `descadastrado` ou `qualidade_email = 'sem_email'`; avisa (sem bloquear) se `generico` ou `nao_avaliado`.

## 4 · Celular

Abaixo de 768 px as tabelas viram cartões empilhados (nome, empresa ou cidade, badges), filtros num painel que abre por botão, alvos de toque com 44 px. Conforme a regra 7 do HANDOFF.

## 5 · Ajustes pequenos que entram nesta rodada

1. **Datas no fuso de Brasília.** Crie `src/lib/datas.ts` com formatação sempre em `America/Sao_Paulo` e `pt-BR` (data, data e hora, relativa). Use nas telas novas e troque na lista de Dispositivos, que hoje mostra o horário em UTC (02:02 em vez de 23:02 do dia anterior).
2. **Faixa do Gmail dentro de Configurações.** Em `/configuracoes`, a faixa "Nenhuma conta de envio conectada" não deve dizer "Conecte o Gmail em Configurações" nem ter botão que leva para a própria página. Ali o texto fica só "Nenhuma conta de envio conectada." e o botão some.

## 6 · Validação (sem servidor local)

1. `npm run build` e `npm run lint` sem erro.
2. Testes unitários (ou ao menos funções puras testadas por script) para: montagem dos filtros a partir de `searchParams`, normalização do CNPJ na busca, regra de "pode inscrever" e formatação de datas em `America/Sao_Paulo`.
3. Confira que a prévia da Vercel do PR construiu.
4. Deixe no relatório um roteiro curto de teste para o Felipe fazer no `hml.orbitasolutions.com.br` depois do merge: buscar uma empresa pelo nome, filtrar por Lote 1 e por estágio, abrir o detalhe, mudar o estágio, registrar uma nota e adicionar um contato de teste (e como apagar esse contato depois).

## 7 · Commit, PR e relatório

1. Commits no padrão `<tipo>(<escopo>): <descrição>`, citando ADM-12.
2. PR para `hml` com `gh pr create --base hml`.
3. Atualize o `estado-atual.md`.
4. Relatório no Protocolo de Relatório (1 Resumo, 2 Arquivos alterados, 3 Banco de dados, 4 Git com link do PR, 5 Como validar, 6 Pendências e riscos). Na seção 3, liste qualquer coisa que precisou do banco e não tinha.
