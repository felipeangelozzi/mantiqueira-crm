# Button

Botão de ação da Órbita, com quatro variantes e um tamanho de toque para celular.

## Quando usar

- **primario**: a ação principal da tela, com o Gradiente Órbita (`azul-orbita` para `azul-orbita-fim`). Um por tela. O texto é `texto-sobre-acento` (Espaço Profundo), porque branco sobre esse azul fica abaixo de 4,5:1.
- **secundario**: o padrão para todo o resto. Fundo `superficie`, borda `linha`.
- **fantasma**: ação de texto em `acento`, como "Ver fila completa".
- **perigo**: cancelar inscrição, remover, descadastrar manualmente. Texto em `erro`, nunca fundo vermelho cheio.

## Regras

- Rótulo é um verbo curto que diz o que acontece: "Inscrever contatos", "Reconectar Gmail". Sem "Clique aqui".
- `tamanho="toque"` (44px) em toda tela de celular.
- Botão só com ícone exige `aria-label`.
- Ao pressionar, encolhe para 97%. Foco visível com contorno `acento`.
- Desativado só quando a ação é impossível, e a tela diz por quê (por exemplo, "Limite de hoje atingido").

## O que o consumidor fornece

O texto, o `onClick` ou o `href`. O componente cuida de cor, altura, raio (`raio-controle`) e foco.
