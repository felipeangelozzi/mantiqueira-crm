# StatusBadge

Selo de estado com ponto e cor semântica discreta, ligado aos valores do campo `inscricoes.status`.

## Mapa de status

| status | rótulo | tom |
|---|---|---|
| ativa | Ativa | acento |
| pausada | Pausada | atencao |
| respondeu | Respondeu | sucesso |
| concluida | Concluída | neutro |
| cancelada | Cancelada | neutro |
| descadastrou | Descadastrou | erro |
| erro | Erro | erro |
| agendado | Agendado | acento (fila do dia) |
| enviado | Enviado | neutro (fila do dia) |

## Regras

- Verde só para "respondeu" e o que é bom de verdade. Âmbar para pausa e alerta. Vermelho para erro e descadastro.
- Sempre com texto. A cor nunca carrega o significado sozinha.
- Para um selo livre, passe `tom` e o texto como filho.
- Nunca use o Gradiente OrbitaLab em status.
