# Roteiro de prompts

Rode um por vez, revise e faça commit antes do próximo. O Claude escreve o prompt de cada etapa completo, com o contexto do que já foi feito, quando você chegar nela.

| # | Etapa | O que entrega | Precisa do Supabase? |
|---|---|---|---|
| 01 | Base visual | Tokens, temas, fonte, 15 componentes, página `/dev/componentes` | Não |
| 02 | Layout e acesso | Barra lateral (232 px, logo no topo, contador de envios), barra inferior no celular, login com Supabase Auth, bloqueio para quem não está em `membros`, faixas de Gmail desconectado e limite atingido | Sim: URL e chave pública do projeto `orbita-admin-hml` |
| 03 | Hoje | Contadores, "precisa de ação", fila do dia, versão celular | Sim: view de contadores (o Claude cria) |
| 04 | Empresas e Contatos | Listas com filtros, detalhe com linha do tempo, inscrever em sequência | Sim: view da lista de empresas (o Claude cria) |
| 05 | Sequências | Lista com métricas, editor de passos com prévia, configurações, inscrições | Já existe |
| 06 | Formulários, Descadastros e Configurações | Envios do site, lista global de descadastro, contas de envio e membros | Ajustes pequenos (o Claude cria) |

Ao fim de cada etapa, compare com `telas/png/` e com os estados de `telas/png/Estados.png`.
