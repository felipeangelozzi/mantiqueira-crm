# Órbita Solutions

Design System da Órbita Solutions. Vale para o Sistema Órbita (o CRM próprio) e para qualquer peça da marca: apresentação, proposta, post ou assinatura de e-mail. A fonte é o Manual de Marca v1.0 (outubro de 2026), mais as decisões tomadas no desenho da Fase 1 do Sistema Órbita.

> Unimos Negócio, Finanças e Tecnologia para transformar visão em ativos rentáveis e escaláveis.

## Princípios

1. **Precisão antes de enfeite.** Densidade de informação e leitura rápida. Cada elemento precisa ter função.
2. **Um azul só, usado pouco.** O Azul Órbita marca o que importa: a palavra-chave, a ação principal, a barra do card que pede ação. Passou de 5% da tela, tem azul demais.
3. **Escuro é a casa.** O tema escuro é o padrão. O claro existe para documentos, impressos e preferência pessoal, sempre com o logo positivo.
4. **Estado em forma, não só em número.** Quem respondeu, o que deu erro e o que está pausado aparecem como selo, faixa ou linha colorida, para serem vistos de relance.

## Cores

A proporção do manual vale para telas e peças:

| Parte | Cor | Token |
|---|---|---|
| 60% | Espaço Profundo #070A13 | `espaco-profundo`, `fundo` |
| 25% | Superfície #0B111E e Linha de Órbita #20283C | `superficie`, `linha` |
| 10% | Branco Estelar #F8FAFC | `branco-estelar`, `texto` |
| 5% | Azul Órbita #1F8FFF, só para destacar | `azul-orbita`, `acento` |

Cores de apoio:

- **Gradiente Órbita**: `azul-orbita` para `azul-orbita-fim` (#0099E6), 135 graus. Só em botões principais e CTAs. O texto sobre ele é `texto-sobre-acento` (Espaço Profundo), porque branco fica abaixo de 4,5:1.
- **Azul Noturno** #1C2F4D: fundo de tags, sempre com borda Azul Órbita.
- **Gradiente OrbitaLab**: `azul-orbita` para `orbitalab-fim` (#BB33FF). Exclusivo do OrbitaLab. Nunca no Sistema Órbita nem em status.

Cores semânticas, discretas, só para estado:

| Token | Quando |
|---|---|
| `sucesso` | respondeu, nominal validado, Gmail conectado |
| `atencao` | pausada, e-mail genérico, limite atingido |
| `erro` | erro de envio, descadastrou, sem e-mail, Gmail desconectado |

Cada uma tem um `-fundo` translúcido para selos e faixas. No tema claro, `acento`, `texto-suave` e as semânticas escurecem para manter contraste sobre branco. Os nomes dos tokens são os mesmos nos dois temas: só os valores mudam.

## Tipografia

Inter, família única para títulos e textos, nos pesos Light (300), Regular (400), SemiBold (600) e Bold (700). Carregue pelo Google Fonts.

- **Escala de Interface**, para o Sistema Órbita: `titulo-pagina` 28, `titulo-secao` 17, `corpo` 14, `descricao` 15 Light, `numero` 30, `legenda` 12,5 e `rotulo` 12 em caixa alta.
- **Única exceção à Escala de Interface, decidida pelo Felipe em 16/11/2026 (ADM-74):** abaixo de 768 px, `input`, `select` e `textarea` vão a **16px**. O iPhone dá zoom sozinho em qualquer campo com fonte menor que 16, e a tela fica deslocada depois; tirar o zoom pelo `maximum-scale` do viewport tiraria também o zoom de pinça de quem precisa dele. Vale **só para o campo**: corpo, rótulo, legenda e todo o resto seguem em 14 e companhia. **No computador nada muda.** A regra mora em `src/app/globals.css`.
- **Escala de Marca**, do manual, para slides e peças: `display` 80 Bold, `titulo` 56 Bold, `subtitulo` 36 SemiBold, `corpo-marca` 28 Light e `rotulo-marca` 24 SemiBold em caixa alta.
- Títulos com espaçamento negativo (−2% a −2,5%). Números com `tabular-nums` e vírgula decimal.
- **Palavra em azul**: uma palavra ou expressão-chave por título, no máximo duas. "Coloque sua ideia em **Órbita!**"

## Espaço, forma e profundidade

- Espaçamento em degraus de 4: `espaco-1` (4) a `espaco-10` (40). Gaps de 16 entre cards e 24 entre seções.
- Raios: `raio-controle` 10 para botões e campos, `raio-card` 14 para cards (o manual pede de 12 a 24), `raio-pill` para tags, selos, filtros e busca.
- Cards não têm sombra. A profundidade vem da superfície sobre o fundo. `sombra-flutuante` só em avisos temporários e menus.
- **Card com barra**: `barra-destaque`, 2px de azul no topo. No máximo um por tela, no que pede ação.
- Alvos de toque com no mínimo 44px no celular (`altura-toque`). No desktop, controles com 36px.

## Logotipo

Versões oficiais em **Logos** (Assets):

- **Negativo** (preferencial): branco sobre Espaço Profundo. É o logo da barra lateral no tema escuro.
- **Positivo**: preto sobre fundos claros. Documentos, contratos, impressos e o tema claro.
- **Símbolo "O"**: favicon, ícone de app e menu recolhido.
- **Avatar**: redes sociais e WhatsApp.
- **Assinatura em movimento**: versões animadas, clara e escura, para aberturas e vídeos.
  - Exceção aprovada pelo Felipe em 17/10/2026: a **barra lateral do Sistema Órbita**, com o menu
    aberto, em laço contínuo. Sai do ar sozinha para quem pediu `prefers-reduced-motion: reduce`,
    que recebe o logotipo parado do mesmo tema. O menu recolhido e o cabeçalho do celular seguem
    com o símbolo parado. Nenhum outro uso em tela está autorizado.

Regras:

- Área de proteção de 2X, sendo X o diâmetro do pingo do i. Nenhum texto, borda ou imagem entra nela.
- Tamanho mínimo: 120 px de largura no digital, 30 mm no impresso, 32 px ou 8 mm para o símbolo.
- Não distorcer, rotacionar, recolorir, aplicar efeitos ou sombras, usar sem contraste ou sobre fundos poluídos.

Conceito: a **linha de horizonte** atravessa todas as letras (a trajetória que conecta negócio, finanças e tecnologia); o pingo do i e o ponto no t são **satélites**, ideias em movimento; letras pesadas com SOLUTIONS espaçado equilibram peso e leveza.

## Elementos da assinatura visual

1. **Tag**: Azul Noturno com borda Azul Órbita, cantos totalmente arredondados. Categoriza frentes e seções.
2. **Card com barra**: superfície escura, raio de 12 a 24 px, barra azul no topo ou à esquerda (no sistema, sempre no topo).
3. **Palavra em azul**: uma por título, no máximo duas.
4. **Fundo diagonal**: luz suave no topo e corte diagonal. Fundo padrão de capas e slides, nunca de telas do sistema.

Aplicações: apresentações com logo no canto superior esquerdo, tag acima do título e fundo diagonal; assinatura de e-mail com fundo branco, avatar redondo e link do site em Azul Órbita; redes sociais com uma frase forte por post, logo no rodapé e fundo Espaço Profundo.

## Arquitetura de marca

- **OrbitaLab**: método próprio, escrito junto e com L maiúsculo. Único lugar do Gradiente OrbitaLab.
- **molPay** e **molVendas**: produtos com identidade própria. Em materiais da Órbita, entram com o logo original completo, sem recolorir, em bloco separado.
- **Parceiros** (Celcoin, Fiserv, Clover): agrupados sob o título Parcerias, em cor original ou branco, nunca maiores que o logotipo Órbita.

## Tom de voz e escrita

- **Direta e provocativa**: nomeamos o problema sem rodeio. "Pare de operar seu orçamento como um cassino."
- **Racional, com evidência**: afirmamos com número, método ou caso. "Não aposte, valide."
- **Parceira, não fornecedora**: "Não criamos dependência; criamos autonomia."
- **Metáfora orbital com medida**: uma vez por peça, de preferência no fechamento. "Coloque sua ideia em Órbita!"

Regras de escrita:

- **Órbita Solutions** em texto corrido, com acento. Forma curta: **Órbita**. "orbita" minúsculo e sem acento existe só no logotipo.
- Sem travessões. Vírgula, dois-pontos ou ponto.
- Frases curtas, uma ideia por frase.
- Jargão sob medida: BaaS e Embedded Finance com público técnico; com os demais, linguagem simples.

| Usamos | Evitamos |
|---|---|
| validar | apostar, achismo |
| ativo rentável | projeto bonito |
| método, precisão | revolucionário |
| resultado, receita | sinergia |
| autonomia | dependência |

### Textos de interface

Português do Brasil, frase curta, fato e consequência. O botão diz o que acontece.

- "3 pessoas responderam"
- "Limite de hoje atingido. 40 de 40 enviados."
- "Gmail desconectado. Os envios estão pausados."
- "Nenhum envio para hoje"
- Erros dizem o que corrigir: "Falta o domínio do e-mail", nunca "Campo inválido".

## Padrões do Sistema Órbita

Os componentes leem os mesmos valores do banco:

- **Status da inscrição** (`StatusBadge`): ativa, pausada, respondeu, concluida, cancelada, descadastrou, erro.
- **Qualidade do e-mail** (`EmailQualityBadge`): nominal_validado, nominal, generico, sem_email, nao_avaliado.
- **Toque da sequência** (`ToqueMeter`): segmentos de 1 a 4.
- **Estágio da empresa**: lead, qualificado, oportunidade, cliente, perdido. Use `StatusBadge` com `tom`: lead neutro, qualificado e oportunidade acento, cliente sucesso, perdido erro.
- **Estados obrigatórios** em toda lista: vazio (`EmptyState`), carregando (esqueleto com o formato real das linhas em `linha`), erro de envio (linha com `erro-fundo`), Gmail desconectado e limite atingido (`Banner`).
- **Layout**: barra lateral de 232px com o logo no topo, conteúdo com margem de 40px no desktop e 16px no celular, tabelas densas com linhas de 48 a 56px. No celular, a navegação vai para uma barra inferior com Hoje, Empresas, Contatos, Sequências e Mais.

## Acessibilidade

- Texto com contraste de 4,5:1 nos dois temas (3:1 a partir de 24px).
- Status nunca só por cor: sempre com texto, e verde e vermelho diferem também em claridade.
- Botões reais, links reais, campos com rótulo. Ícone sozinho só com `aria-label`.
- Foco visível em `acento`. Movimento respeita `prefers-reduced-motion`.

## Como usar em código

Next.js com Tailwind. Copie as variáveis de `tokens.css` para o CSS global e aponte o tema do Tailwind para elas:

```js
// tailwind.config.js · theme.extend
colors: {
  fundo: 'var(--fundo)', superficie: 'var(--superficie)', 'superficie-2': 'var(--superficie-2)',
  linha: 'var(--linha)', texto: 'var(--texto)', 'texto-2': 'var(--texto-2)', 'texto-suave': 'var(--texto-suave)',
  acento: 'var(--acento)', 'tag-fundo': 'var(--tag-fundo)',
  sucesso: 'var(--sucesso)', atencao: 'var(--atencao)', erro: 'var(--erro)'
},
borderRadius: { controle: '10px', card: '14px', painel: '16px' },
backgroundImage: { orbita: 'linear-gradient(135deg, #1F8FFF, #0099E6)' },
fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] }
```

O tema claro é a mesma folha com `data-theme="claro"` no `<html>`. Os componentes deste sistema (`window.Orbita` aqui, com classes `ob-*`) são a referência de comportamento e aparência para os componentes React do repositório.
