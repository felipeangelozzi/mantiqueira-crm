# Discovery · Propostas
Data: 15/10/2026 · Status: aprovado · Jira: ADM-36 · Apetite: 2 etapas (A · Rascunho e fluxo, B · PDF e envio) · Prazo: a definir

Design aprovado: https://claude.ai/artifact/XvyqF6zziDgHnnukkBhTsK · HTML de referência: `docs/design/propostas/modelo-proposta.html` (Completa com 8 páginas, Simples com 2, e página de casos extremos).

## 1. Problema e resultado esperado
**Problema.** Montar uma proposta leva cerca de 1 hora no Canva. O que dói é a precificação, que não segue uma linha de trabalho padrão (valor por hora ou pacote, margem e desconto na cabeça), e ter um material que mostre o valor do que o cliente está contratando. São menos de 10 propostas por mês, com cerca de 2 versões cada.

**Resultado.**
- Proposta pronta em menos de 5 minutos, do "Gerar proposta" ao PDF aprovado.
- 100% das propostas saindo do sistema 30 dias após o lançamento. O Canva sai de cena.

## 2. Usuários e ganho
- Quem gera: Felipe (e, depois, Tayclon). Quem aprova: admin.
- Ganho: proposta padronizada, com a qualidade e a marca da Órbita, gerada a partir do que já está no negócio, sem refazer valores nem layout.

## 3. Solução escolhida
**Origem.** Botão "Gerar proposta" no detalhe do negócio. No MVP é manual; a automação "entrou na etapa X, pede proposta" fica para depois.

**Rascunho.** Nasce com os dados do negócio: cliente (empresa e contato), produtos com as cobranças do negócio (valor fixo, percentual, por unidade, incluindo hora), texto para proposta, "o que está incluso", imagem e as **condições padrão de cada produto**. Tudo é editável no rascunho, inclusive **adicionar produto do catálogo** que não estava no negócio: ele entra com texto, incluso, condições padrão e as cobranças ativas, e o mesmo produto não entra duas vezes. Formato escolhido: Completa ou Simples.

**Fluxo de status.** Rascunho → Aguardando aprovação → Aprovada → Enviada → Aceita ou Recusada (e Cancelada).
- No MVP, 100% das propostas passam por aprovação de um admin, inclusive a do próprio admin (um clique em "Aprovar").
- Aprovar ou devolver para rascunho (com comentário).
- Proposta aprovada não muda. Qualquer ajuste gera nova versão (v1, v2...) a partir da anterior.
- Os valores da proposta são um retrato do negócio no momento em que ela foi gerada. Mudar o negócio depois não altera propostas já geradas.

**Formatos (PDF A4, Manual de Marca da Órbita).**
| Seção | Completa | Simples |
|---|---|---|
| Capa (escura) | sim | cabeçalho compacto |
| Sobre a Órbita (PDF institucional A4, juntado logo após a capa) | sim | não |
| Solução por produto (imagem, texto, incluso, tag da linha) | completa | resumo de uma linha |
| Investimento (pagamento único, mensal, anual; % e por hora explicados) | sim | sim |
| Condições (por produto e gerais) | sim | sim |
| Próximos passos (por linha de negócio) | sim | não |
| Contracapa com contato e aceite | sim | rodapé com aceite |
A Receita Anual Potencial (RAP) é interno e nunca aparece para o cliente. Contexto do cliente fica fora do MVP (ADM-40, IA). Anexos contratuais ficam para o contrato, não entram na proposta.

**Envio.** Botão "Enviar por e-mail" (Gmail conectado, PDF anexado, registro na linha do tempo) e "Baixar PDF" para enviar por qualquer canal. Marcar como enviada manualmente quando baixado.

**Desfecho.** "Aceita" **alinha o negócio com a proposta** (produtos, quantidades e cobranças passam a ser os dela, com os valores da proposta e não os do catálogo) e move o negócio para a etapa de natureza Ganho do funil. "Recusada" pergunta se o negócio vai para Perdido e, se sim, pede o motivo de perda.

**Configurações (admin).** PDF institucional "Sobre a Órbita" (A4 retrato, uma ou mais páginas), enviado pelo admin; entra logo após a capa só na Completa; sem cabeçalho e rodapé do sistema; conta na numeração de páginas. "Próximos passos" por linha de negócio (lista de etapas). Produto ganha "Condições padrão".

**Alternativas descartadas.**
- Manter o Canva: não padroniza preço nem formato e leva 1 hora.
- Aprovação só por exceção (desconto acima do limite): mais complexa; no MVP tudo passa por aprovação.
- Contexto escrito à mão em cada proposta: sai do MVP; virá por IA (ADM-40).
- Anexos contratuais na proposta: pertencem ao contrato.

## 4. Hipóteses e como medir
- **H1 · Tempo.** Com o rascunho vindo pronto do negócio, a proposta sai em menos de 5 minutos. Medimos pelo tempo entre criar o rascunho e aprovar.
- **H2 · Padrão.** Com PDF no nível do Canva, 100% das propostas saem do sistema em 30 dias. Medimos contando propostas no sistema contra propostas enviadas.

## 5. Maior risco e versão mínima
**Maior risco:** o PDF não ter a qualidade da marca e o time voltar ao Canva.
**Versão mínima:** gerar a proposta de um negócio real nos dois formatos e comparar lado a lado com a feita no Canva. Seguir só se o Felipe considerar no mesmo nível.

**Etapas.**
- **A · Rascunho e fluxo:** tabelas de proposta, rascunho editável, status, aprovação, versões, Configurações (Sobre a Órbita, Próximos passos por linha, condições padrão do produto), lista de propostas e bloco no negócio.
- **B · PDF e envio:** geração dos PDFs Completo e Simples fiéis ao design, envio pelo Gmail, baixar, Aceita e Recusada movendo o negócio.

## 6. Tela aprovada
Design do PDF: https://claude.ai/artifact/XvyqF6zziDgHnnukkBhTsK. Telas do sistema (rascunho, lista, aprovação) seguem o Design System e os padrões existentes (formulário de negócio, consultas com filtros e Excel).

## 7. Dados e regras (proposta, nada aplicado)
| Tabela | Conteúdo |
|---|---|
| propostas (nova) | negocio_id, numero (sequencial por ano, ex.: 2026-014), versao, proposta_anterior_id, formato (completa, simples), status (rascunho, aguardando_aprovacao, aprovada, enviada, aceita, recusada, cancelada), validade, condicoes_gerais, comentario_aprovacao, totais (único, mensal, anual, RAP interno), pdf_caminho, criado_por, aprovado_por/em, enviado_por/em, desfecho_em |
| proposta_itens (nova) | retrato do produto: produto_id, nome, linha de negócio, texto_proposta, incluso, imagem_caminho, condicoes, ordem |
| proposta_cobrancas (nova) | retrato das cobranças do negócio: forma, frequência, valor, unidade, volume, quantidade, descrição |
| linhas_negocio (alterar) | + proximos_passos (lista de etapas) |
| produtos (alterar) | + condicoes_padrao |
| configuracoes (nova, chave/valor) | sobre_orbita_pdf = {caminho, nome, paginas}; proposta_validade_dias |
| Storage | bucket privado `proposta-arquivos` (só PDF, 20 MB): `institucional/` para o Sobre a Órbita, com escrita só de admin, e `propostas/<proposta_id>/` para os PDFs gerados (etapa B) |

**Travas no banco.** Só rascunho é editável, e adicionar produto também só em rascunho, sem repetir produto já incluído. Só admin aprova (função). Transições de status válidas apenas na ordem do fluxo. Número e versão únicos. Aceita alinha o negócio com a proposta e move para a etapa de natureza Ganho do funil (falha clara se o funil não tiver essa etapa).

## 8. Decisões de UX
- Rascunho em uma tela só, com prévia ao lado (desktop) e seções recolhíveis.
- Selo de status sempre visível; "Aguardando aprovação" destacado para admin na tela Hoje.
- Prevenção de erros: aprovar e enviar pedem confirmação; proposta aprovada mostra "Para alterar, crie nova versão".
- Lista de propostas é página de consulta: filtros (status, cliente, período, formato), ordenação, paginação, Exportar Excel.

## 9. Critérios de aceite
1. Dado um negócio com produtos, quando clico em "Gerar proposta", então nasce um rascunho com produtos, cobranças e condições padrão.
2. Dado um rascunho, quando edito valores, textos ou condições, então só a proposta muda, não o negócio.
2a. Dado um rascunho, quando adiciono um produto do catálogo, então ele entra com texto, incluso, condições padrão e cobranças ativas, e um produto já incluído não aparece na lista.
3. Dado um rascunho, quando envio para aprovação, então o status vira Aguardando aprovação e o admin vê na tela Hoje.
4. Dado o admin, quando aprova, então o status vira Aprovada e a proposta fica bloqueada para edição (no banco também).
5. Dado o admin, quando devolve com comentário, então a proposta volta para Rascunho com o comentário visível.
6. Dada uma proposta aprovada, quando crio nova versão, então nasce um rascunho v+1 copiado dela.
7. Dado um negócio alterado depois da proposta, então a proposta mantém os valores originais.
8. Dado o formato Completa, então o PDF tem capa, Sobre a Órbita, Solução, Investimento, Condições, Próximos passos e contracapa, fiel ao design.
9. Dado o formato Simples, então o PDF tem 1 ou 2 páginas, sem Sobre a Órbita nem Próximos passos.
10. Dado qualquer PDF, então a RAP não aparece.
11. Dado produto de linhas diferentes, então os Próximos passos mostram cada linha envolvida.
12. Dada uma proposta aprovada, quando clico em "Enviar por e-mail", então o PDF sai pelo Gmail, o status vira Enviada e a linha do tempo registra.
13. Dada uma proposta aprovada, quando baixo o PDF, então posso marcar como Enviada.
14. Dada uma proposta enviada, quando marco Aceita, então o negócio passa a ter os produtos, quantidades e cobranças da proposta e vai para a etapa Ganho.
15. Dada uma proposta enviada, quando marco Recusada, então o sistema pergunta se o negócio vai para Perdido e pede o motivo.
16. Dado o admin em Configurações, quando edita Sobre a Órbita e Próximos passos por linha, então as novas propostas usam os textos novos.
17. Dada a lista de propostas, então há filtros, ordenação, paginação e Exportar Excel.
18. Dado não admin, então ele não consegue aprovar (no banco também).
19. Dada uma proposta de linha molPay, então a mensalidade traz a nota "Isenta durante o piloto, que termina ao atingir R$ X de TPV acumulado ou em N dias, o que vier primeiro. A cobrança começa no mês seguinte ao fim do piloto.", com X e N lidos de `linha_politica` (30/10/2026).
20. Dada uma cobrança de faixa Escala, então ela aparece como "Na faixa Escala: + 0,15% do TPV splitado" e NÃO entra no total mensal, nem na tela nem no PDF (30/10/2026).
21. Dada uma proposta com avisos de política, então quem aprova lê os avisos gravados em `propostas.alertas_politica`, e não os do negócio hoje (30/10/2026).

Os critérios 19 e 20 valem para a tela desde 30/10/2026; no PDF, só quando a etapa B existir.

## 10. Armadilhas
- Gerar PDF fiel ao design na Vercel (decidir o caminho técnico no início da etapa B: HTML + CSS de impressão renderizado em servidor ou biblioteca de PDF).
- Fontes (Inter) e imagens embutidas no PDF.
- Retrato dos dados: a proposta copia tudo no momento da geração.
- Numeração sequencial por ano sem buracos em concorrência.

## 11. Fora do escopo
Contexto com IA (ADM-40); automação "entrou na etapa X, pede proposta"; aprovação só por exceção; contrato e assinatura eletrônica; anexos contratuais na proposta; link web com rastreio de abertura; papel comercial do Tayclon.

## 12. Decisões para a Bíblia do produto
| Data | Feature | Decisão | Motivo |
|---|---|---|---|
| 15/10/2026 | Propostas | Proposta gerada pelo sistema; Canva sai de cena | Padronizar preço e formato, de 1 hora para minutos |
| 15/10/2026 | Propostas | Dois formatos, Completa e Simples, em PDF A4 com o Manual de Marca | Qualidade Órbita em qualquer tamanho de negócio |
| 15/10/2026 | Propostas | No MVP, 100% das propostas passam por aprovação do admin, inclusive a do próprio admin | Simples e cria o hábito |
| 15/10/2026 | Propostas | Proposta aprovada não muda; ajuste gera nova versão; valores são retrato do dia | Rastreabilidade do que o cliente recebeu |
| 15/10/2026 | Propostas | RAP é interno e nunca aparece ao cliente | Número de gestão, não comercial |
| 15/10/2026 | Propostas | Aceita move o negócio para Ganho; Recusada pergunta por Perdido com motivo | Funil sempre em dia |
| 15/10/2026 | Propostas | Anexos contratuais ficam para o contrato, não para a proposta | Proposta enxuta |
| 15/10/2026 | Propostas | Sobre a Órbita é um PDF institucional A4 enviado pelo admin, juntado após a capa na Completa | Liberdade de design na página institucional |
| 15/10/2026 | Propostas | Produto pode ser adicionado no rascunho; o aceite alinha o negócio com a proposta aceita | A proposta é onde a conversa acontece, e o negócio precisa terminar igual ao que foi fechado |

## 13. Pendências
- Prazo das etapas A e B.
- PDF institucional "Sobre a Órbita" e próximos passos de cada linha de negócio.
- Condições padrão e cobranças reais dos produtos.
