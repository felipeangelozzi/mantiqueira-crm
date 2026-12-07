# EmailQualityBadge

Selo da qualidade do e-mail de um contato, ligado aos valores do campo `contatos.qualidade_email`.

| valor | rótulo | tom | significa |
|---|---|---|---|
| nominal_validado | Nominal validado (com check) | sucesso | caixa de uma pessoa, verificada |
| nominal | Nominal | acento | caixa de uma pessoa, sem verificação |
| generico | Genérico | atencao | contato@, financeiro@, sac@ |
| sem_email | Sem e-mail | erro | só telefone ou WhatsApp |
| nao_avaliado | Não avaliado | contorno tracejado | ainda sem classificação |

## Regras

- Mostre o selo logo abaixo do endereço, na lista e no detalhe.
- Ao inscrever um contato genérico ou não avaliado numa sequência, avise antes de confirmar.
- Lembrete do contexto: muitos "nominais" importados são de outra pessoa da empresa, não do decisor.
