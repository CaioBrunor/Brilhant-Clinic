# Design system

Os valores ficam em `frontend/src/styles/tokens.css`. Componentes e páginas usam os tokens,
nunca valores soltos de cor, espaço ou raio.

## Cores

| Token               | Valor     | Papel                                                |
| ------------------- | --------- | ---------------------------------------------------- |
| `--color-mocha`     | `#5B4632` | Sustenta a identidade: fundos e texto sobre claro    |
| `--color-amber`     | `#C8792C` | Acento: luzes e brilhos                              |
| `--color-champagne` | `#F4D9A0` | Acento: títulos, botões e ícones sobre escuro        |
| `--color-emerald`   | `#2ECC71` | Agenda: horário selecionado ou confirmado            |
| `--color-gray`      | `#808080` | Agenda: horário ocupado ou indisponível              |

Os tons derivados (`--color-espresso-*`, `--color-mocha-*`, `--color-champagne-*`) existem para
fundos e superfícies. O marrom domina a página; âmbar e champagne aparecem como luz.

Tons de apoio: `--color-sunbeam` (miolo claro dos feixes de luz) e `--color-hero-*` (fundo do hero:
`edge`, `title`, `glow`, `red`, `right`, `corner`, `light` e `shadow`, medidos em
`inspiracao/exemplo1.png`) e `--color-gold-light` e
`--color-gold` (pontas do degradê dourado dos títulos de destaque).

Cor com transparência parte sempre de um token:
`color-mix(in srgb, var(--color-espresso-900) 78%, transparent)`. Não se escreve `rgb()` solto.

### Contraste (WCAG)

| Combinação                               | Contraste | Uso permitido                 |
| ---------------------------------------- | --------- | ----------------------------- |
| Champagne sobre mocha                    | 6,5 : 1   | Qualquer texto                |
| Marfim (`--color-ivory`) sobre mocha     | 8,3 : 1   | Qualquer texto                |
| Mocha sobre champagne                    | 6,5 : 1   | Qualquer texto                |
| Âmbar sobre espresso                     | 5,5 : 1   | Qualquer texto                |
| Âmbar sobre mocha                        | 2,6 : 1   | Não usar em texto             |
| Âmbar sobre champagne                    | 2,5 : 1   | Não usar em texto             |
| Espresso sobre esmeralda                 | 8,8 : 1   | Qualquer texto                |
| Branco sobre esmeralda                   | 2,1 : 1   | Não usar em texto             |
| Espresso sobre cinza                     | 4,7 : 1   | Qualquer texto                |
| Branco sobre cinza                       | 4,0 : 1   | Só texto grande               |

O mínimo para texto comum é 4,5 : 1 e, para texto grande, 3 : 1. Para texto pequeno sobre fundo
claro, use `--color-amber-700` (5,2 : 1 sobre champagne) no lugar do âmbar.

Estados da agenda não podem depender só da cor: o horário selecionado também leva um ícone ou
texto, e o indisponível, um rótulo.

## Superfícies

Cada seção declara em que fundo está com o atributo `data-surface`. Os componentes leem os
tokens semânticos e se ajustam sozinhos.

| `data-surface` | Fundo            | Onde                                                                     |
| -------------- | ---------------- | ------------------------------------------------------------------------ |
| `dark`         | Espresso         | Todas as seções da landing, página do procedimento, menu, rodapé, área do paciente |
| `brand`        | Mocha            | Sem uso hoje (os tokens existem)                                         |
| `light`        | Champagne claro  | Sem uso hoje (os tokens existem)                                         |

Tokens semânticos: `--surface`, `--text`, `--text-muted`, `--heading`, `--accent`, `--border`,
`--border-strong`, `--focus-ring`, `--button-ink`.

## Tipografia

| Papel              | Fonte                  | Token                                    |
| ------------------ | ---------------------- | ---------------------------------------- |
| Títulos            | Bodoni Moda (variável) | `--font-display`                         |
| Texto e interface  | Montserrat (variável)  | `--font-body`                            |
| Caixa alta pequena | Montserrat             | `--tracking-caps` (0,28em)               |
| Título do hero     | Bodoni Moda            | `--gradient-gold-text` (degradê dourado) |

**Como foram escolhidas.** O título do exemplo1 é uma serifa Didone de alto contraste (hastes
grossas, filetes finíssimos, serifas finas), condensada, com "O" circular. Comparei, lado a lado
com a ampliação, Playfair Display, Bodoni Moda, Cormorant Garamond, DM Serif Display, Instrument
Serif, Gloock, Prata, Gilda Display e Bellefair. A Bodoni Moda foi a que mais se aproximou do
contraste e do desenho das serifas; Playfair e Cormorant têm contraste menor, DM Serif e Gloock
são pesadas demais e Instrument Serif é estreita como o exemplo, mas de contraste baixo. Nenhuma
é idêntica: o título do exemplo parece lettering sob medida. Duas adaptações aproximam o
resultado: tamanho óptico baixo (`opsz` 14) e peso 600, porque no tamanho óptico automático (96)
os filetes ficam finos demais e somem na tela; e compressão horizontal de 22% (`scale: 0.78 1`)
no hero, porque a Bodoni Moda é bem mais larga que o desenho do exemplo. A compressão vale só
para o título do hero; os demais títulos usam a fonte sem alteração.

Para o texto pequeno em caixa alta espaçada, o "M" do exemplo tem lados verticais e o "O" é um
círculo: é a Montserrat (a Jost, de "M" aberto nas pontas, foi descartada).

Dependências de fonte (`frontend/package.json`), todas servidas pelo próprio site, sem requisição
ao Google Fonts:

- `@fontsource-variable/bodoni-moda`: títulos. Variável, com eixos de peso e de tamanho óptico,
  num único arquivo. Só o subconjunto latino (`bodoni-moda-latin-opsz-normal.woff2`, 46 kB).
- `@fontsource-variable/montserrat`: texto e interface. Variável, só o latino
  (`montserrat-latin-wght-normal.woff2`, 38 kB).

Os `@font-face` ficam em `styles/fonts.css`, que aponta direto para o arquivo latino de cada
pacote; assim o navegador não baixa os outros alfabetos. `@fontsource/marcellus` e
`@fontsource-variable/jost` foram removidos. Os `<link rel="preload">` que apontavam para
`/node_modules/...` saíram do `index.html`: esse caminho não existe no build de produção.

Escala: `--text-xs` (13 px) a `--text-display` (até 76 px). O texto corrido usa `--text-md`
(17 px). Os tamanhos grandes são fluidos e crescem com a largura da tela. O menu, os rótulos e
os subtítulos do hero usam 11 px em caixa alta espaçada, como no exemplo.

Caixa alta com espaçamento largo (`--tracking-caps`) é a assinatura do cabeçalho, do hero e dos
botões, como no exemplo1. Fora dali, títulos de seção e rótulos seguem as regras de cada
componente.

## Espaçamento, raios e sombras

- Espaçamento: `--space-1` (4 px) a `--space-10` (128 px).
- Seções: `--section-pad` para o respiro vertical; `.container` para as margens laterais, iguais
  em toda a página.
- Raios crescem com o tamanho do elemento: `--radius-sm` (campos), `--radius-lg` (painéis de
  vidro), `--radius-xl` (molduras de imagem), `--radius-pill` (botões).
- Sombras tingidas de café: `--shadow-sm`, `--shadow-md`, `--shadow-lg`.
- Tamanhos: `--size-touch` (44 px, alvo de toque mínimo de botões e links de ícone) e
  `--size-icon` (20 px, ícone padrão).

## Breakpoints

| Nome | Largura mínima |
| ---- | -------------- |
| `sm` | 30rem (480 px) |
| `md` | 48rem (768 px) |
| `lg` | 64rem (1024 px) |
| `xl` | 80rem (1280 px) |

Variáveis CSS não funcionam dentro de `@media`; as media queries repetem esses valores.
O menu horizontal do cabeçalho aparece a partir de `lg`; abaixo disso só ficam os três
ícones. O hambúrguer abre o menu de tela cheia em qualquer largura.

## Componentes

### Botão (`components/Button`)

Pílula no estilo do componente "shiny-cta" enviado pelo usuário (2026-11-18), com o dourado do
site no lugar do azul. Substituiu o vidro (Liquid Glass) do mesmo dia. Texto em caixa alta
espaçada e ícone de traço fino à direita, no formato da referência `exemplo1`; no hero o ícone é
o calendário em champagne. Igual em qualquer superfície:

- Recheio espresso (`espresso-950`) com uma grade estática de pontinhos dourados quase
  invisíveis, e texto `champagne-100` (cerca de 17 : 1).
- Borda de 1 px em dourado discreto, com um arco de brilho (dourado → marfim → dourado) que dá
  uma volta a cada 3 s. Por dentro, um reflexo dourado fraco (22%) gira junto.
- Hover (só com mouse) e foco pelo teclado: a borda acende, o texto fica marfim e sobe um brilho
  dourado de baixo, que "respira". Ao pressionar, o botão desce 1 px.
- `variant="outline"` (padrão): borda discreta.
- `variant="solid"`: a ação principal da área, com borda mais clara, recheio mais quente
  (`mocha-700` no alto) e o brilho de baixo já aceso de leve. No máximo um por tela.
- Desabilitado: 50% de opacidade e nada gira.
- "Reduzir movimento": o brilho fica parado. "Mais contraste": borda cheia em champanhe, sem
  reflexo nem pontinhos. Alto contraste do Windows: cores do sistema, sem os efeitos.
- Desempenho: o giro é só `transform` de camadas da GPU, a 30 passos por segundo (`steps(90)`
  em 3 s), e só com o botão na tela (`data-shine`, um IntersectionObserver para todos, em
  `Button/shine.js`). No hero, o brilho anda no laço do próprio hero (`--shine-turn`, definido
  pelo `HeroFigure`), no mesmo quadro dos raios. Medição em
  [decisoes-tecnicas.md](decisoes-tecnicas.md), item 20.

A altura mínima é de 44 px (`--size-touch`), adequada ao toque.

### Vidro canelado (`styles/glass.css`)

`class="glass"` cria o painel de vidro; `glass--fluted` acrescenta as caneluras. Regras de uso:

- Só funciona sobre fundo com variação de luz. Sobre cor lisa, o efeito some.
- Poucos painéis por tela: o desfoque de fundo pesa em celulares modestos.
- Sem suporte a `backdrop-filter`, ou com a preferência de reduzir transparência do sistema, o
  painel fica opaco e o texto continua legível.

### Comparador de antes e depois (`components/BeforeAfter`)

Redesenho de 2026-12-14, a pedido do usuário ("sem sal", "genérico"). Conceito: **régua com
agulha**. Nada fica sobre o rosto; a precisão da escala remete ao design de sorriso. Divisor
arrastável, iniciado no centro. Aceita mouse, toque e teclado (setas, Shift + seta, PageUp,
PageDown, Home e End). O controle acessível é um `<input type="range">` invisível, lido por
leitores de tela como slider (`aria-label` "Divisor entre as fotos de antes e depois",
`aria-valuetext` "Mostrando X% antes e Y% depois").

- **Moldura:** `--radius-sm` (8 px), borda de 1 px em champagne a 35%. O fio é de 1 px em ivory:
  desce pela foto e, abaixo dela, vira a agulha da escala.
- **Escala** (abaixo da foto): tiques sem número, de 10 px (comuns) e 18 px (de destaque), em
  champagne a 70%. Os tiques perto da agulha crescem. A agulha termina num caret de 10 x 7 px em
  champagne. A faixa também arrasta, mas é decorativa (`aria-hidden`). Sem números, de propósito:
  um número seria uma medida inventada.
- **Rótulos "Antes" e "Depois":** botões reais em Bodoni Moda, `clamp(2rem, 4vw, 3.25rem)`, peso
  400, com tamanho óptico fixo (mais encorpado). O lado à mostra fica em ivory com sublinhado de
  1 px em champagne; o outro, a cerca de 55% (contraste de pelo menos 4,5 : 1). Tocar num rótulo
  leva o divisor ao extremo, com mola de cerca de 350 ms.
- **Selo:** "Caso real, autorizado" é o `<figcaption>`, em `0.875rem`, ivory a 80%, centralizado
  abaixo dos rótulos. A frase completa (caso real, autorização da paciente, resultado varia de
  pessoa para pessoa) vai só para leitor de tela, por `aria-describedby`. As duas linhas antigas
  ("Arraste o divisor…" e o aviso longo) saíram.
- **Movimento:** inércia de no máximo 300 ms; elástico só nas bordas (agulha até 14 px); ao soltar
  a menos de 6% de uma borda, encaixa em 0 ou 100%; sem ímã no centro; no toque e na caneta, zona
  morta de 6 px antes de capturar o ponteiro (o mouse agarra na hora); `touch-action: pan-y
  pinch-zoom` (a página rola na vertical e o zoom por pinça continua valendo). Varredura única 50, 76,
  24, 50 em 1,6 s quando o comparador entra na tela; cancela no primeiro toque, clique ou tecla e
  fica desligada com `prefers-reduced-motion`. Começa no centro.
- **Ética:** nenhum filtro nem ajuste na foto; nada escurece a pele (sem sombra sobre o rosto);
  não nomear procedimento nem prazo sem confirmação escrita da clínica.
- **Descartado:** pílulas de rótulo e alça redonda "<>" (genérico); marcas de corte na testa
  (os olhos alinham, mas a testa muda de altura com a expressão; cada metade pedia a marca numa
  altura e a moldura parecia quebrada no divisor); persiana canelada (deformava a pele e cheirava a retoque);
  lupa (fugia do divisor horizontal do CLAUDE.md e o zoom exagera a pele).

### Sobre: ordem do comparador (`pages/Landing/sections/About`)

Especificação de 2026-11-30, a pedido do usuário: no celular o comparador vinha antes do texto e a
legenda ficava no fim do texto, longe da imagem. Ordem no celular e no tablet em pé: **rótulo,
título e texto; depois o comparador; logo embaixo dele, a legenda**.

- **A ordem do DOM é a ordem de leitura.** `.about__text` vem primeiro; depois `<figure
  className="about__media">` com o `BeforeAfter` e, dentro dela, `<figcaption
  className="about__caption">`. Abaixo de 64rem é uma coluna nessa ordem, com o `gap` que já existe
  (`--space-7`). A partir de 64rem, duas colunas como hoje (comparador à esquerda, texto à
  direita), por posição explícita na grade, não por `order`: `.about__media { grid-column: 1;
  grid-row: 1 }` e `.about__text { grid-column: 2; grid-row: 1 }`. Só no desktop a ordem visual
  difere da do DOM, e o texto não tem nada focável, então o Tab não muda. Os `revealProps` ficam
  nos mesmos elementos de hoje (esquerda e direita já viram "subir" no celular, em `reveal.css`).
- **A `<figure>` é nomeada pela legenda.** Não precisa de `aria-label`. Desde 2026-12-14 a legenda
  é só o selo "Caso real, autorizado" (especificado em "Comparador de antes e depois", acima); as
  duas linhas anteriores (`.about__caption-hint` e `.about__caption-note`) saíram.
- No desktop o bloco figura + legenda continua centrado na vertical em relação ao texto
  (`align-items: center`).

### Divisórias entre seções (`.section--divided`, `styles/layout.css`)

Pedido do usuário (2026-11-30): uma linha bem fina entre Sobre e Procedimentos e outra entre
Procedimentos e Contato, "para ficar mais dividido". Vale **em todas as larguras**: as seções têm o
mesmo fundo espresso e só mudam as manchas de luz, então a divisória também faz falta no desktop, e
uma linha só no celular ficaria incoerente.

- Classe nova `.section--divided` (camada `layout`), aplicada em `.procedures` e em `.contact`. Ela
  desenha a linha no **topo** da seção, que é a emenda entre as duas: o respiro de baixo da seção
  anterior e o de cima da seguinte (`--section-pad`, de 72 a 136 px) ficam iguais dos dois lados da
  linha, e a página não cresce. A linha entre Procedimentos e Contato fica, portanto, depois da nota
  "Cada caso é único…", como pedido.
- Largura do `.container` (as pontas alinham com o texto e com o filete do rótulo "Odontologia"),
  1 px, cor `--border` (champagne a 20%). Sem degradê nas pontas e sem animação.
- A linha é `border-top` de um pseudo-elemento, não `background`: no alto contraste do Windows os
  fundos são trocados e a linha sumiria; a borda não.

```css
.container,
.section--divided {
  --container-gutter: max(var(--gutter), env(safe-area-inset-left), env(safe-area-inset-right));
}

.section--divided {
  position: relative;
}

.section--divided::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  width: min(100% - 2 * var(--container-gutter), var(--container-max));
  height: 0;
  translate: -50% 0;
  border-top: 1px solid var(--border);
  pointer-events: none;
}
```

- `.container` passa a dividir a declaração de `--container-gutter` com `.section--divided` (hoje
  ela está só em `.container`), para a linha e o conteúdo nunca divergirem. `.procedures` e
  `.contact` precisam ser `position: relative` (a classe já faz isso); ambos têm `overflow-x:
  clip`, que não corta a linha.
- Decorativa: pseudo-elemento, fora da árvore de acessibilidade. Não use `<hr>`: um "separador"
  anunciado duas vezes por página não ajuda quem usa leitor de tela.
- Não há linha entre o hero e Sobre (o hero é uma imagem de página inteira e não pediram) nem entre
  Contato e o rodapé (o rodapé já tem a dele).
- Conferido num protótipo injetado, em 390 e 1440 px: a linha fica no meio do respiro, visível e
  discreta.

### Procedimentos clicáveis e segundo toque (`pages/Landing/sections/Procedures`)

Pedido do usuário (2026-11-30): alguém que viu o site não percebeu de primeira que os
procedimentos eram clicáveis (eram só número e nome em Bodoni, sem sinal nenhum). E o segundo toque
no mesmo procedimento leva a uma página própria dele, `/procedimentos/<slug>`.

**Conjunto mínimo escolhido** (cada peça resolve um problema diferente):

1. **Um círculo com ícone à direita de cada linha**: o sinal universal de "isto é um controle". É a
   peça que resolve a queixa do usuário, e vale no celular e no desktop.
2. **Filete de 1 px entre as linhas**: transforma nomes soltos em linhas de uma lista tocável e liga
   o nome ao círculo (em telas largas, os nomes curtos ficam a 300 px ou mais dele). Mostra que a
   linha inteira é o alvo.
3. **Uma frase de instrução acima da lista** (`proceduresCopy.hint`): o "toque de novo" não é um
   padrão conhecido, e este é o único lugar onde dá para ensiná-lo antes do primeiro toque.
4. **Um link visível dentro do card** (`proceduresCopy.detailsLink`): o caminho acessível e
   descobrível para a página. O "toque de novo" é só um atalho dele.
5. **O segundo toque no item já selecionado navega.**

**Descartado**: seta em todas as linhas (não diz o que o próximo toque faz); caixa ou borda em
volta de cada linha (oito caixas pesam e viram "cartões de template"); o `Button` no card (ele é a
assinatura do "Agendar Consulta" e disputaria com ele; o link de texto basta); qualquer pulso ou
brilho chamando atenção sozinho (movimento sem ação da pessoa; o movimento do site responde ao
toque).

**Uma regra só para o ícone, em qualquer largura: ele diz o que o próximo clique faz.**

| Linha                              | Círculo                                   | Ícone (Lucide, traço 1,25, 1 rem) | Próximo clique            |
| ---------------------------------- | ----------------------------------------- | --------------------------------- | ------------------------- |
| Não selecionada                    | Borda de 1 px `--border-strong`, sem fundo | `Plus`, cor `--accent`            | Mostrar o resumo (card)   |
| Não selecionada, com o mouse em cima | Borda `--color-champagne` (só `hover: hover`) | igual                          | igual                     |
| Selecionada (aberta)               | Fundo e borda `--color-champagne`          | `ArrowRight`, cor `--button-ink` (espresso) | Abrir a página do procedimento |
| Pressionada (`:active`)            | `transform: scale(0.92)`                   | igual                             | (feedback de toque)       |

"Selecionada" é `aria-expanded="true"` no acordeão e `aria-selected="true"` nas abas. No desktop,
passar o mouse e dar foco já selecionam; portanto a seta aparece no item sob o mouse, e o clique
nele navega. Isso é consequência do "passar o mouse seleciona" que já existe, e o sinal visual é a
própria seta (mais o `cursor: pointer`). No toque (inclusive tablet deitado), o primeiro toque
seleciona e o segundo navega. No teclado, Tab e setas focam e selecionam, e Enter navega.

- **Estrutura.** `ProcedureLabel` recebe `active` e ganha um terceiro filho depois do nome:
  `<span className="procedures__cue" aria-hidden="true">` com dois SVG empilhados na mesma célula
  (`procedures__cue-plus` e `procedures__cue-arrow`, de `lucide-react`, sem dependência nova).
- **Grade da linha.** `.procedures__tab { --cue-size: 2rem; grid-template-columns: 2.25rem
  minmax(0, 1fr) var(--cue-size) }`. O círculo é `display: grid; place-items: center` com
  `width` e `height` iguais a `--cue-size`, `border-radius: var(--radius-pill)`; os dois SVG ficam
  em `grid-area: 1 / 1`. A linha continua com `min-height: var(--size-touch)`: o alvo de toque é a
  linha inteira, e o círculo de 32 px é só o sinal dentro dela.
- **Troca de ícone.** `Plus` sai com `opacity: 0` e `rotate(90deg)`; `ArrowRight` entra de
  `translateX(-4px)` e `opacity: 0` para `none` e `1`. Fundo e borda do círculo mudam junto.
  Durações e curva iguais às do nome da lista: 0,4 s com `--ease-out` (uma linguagem só). Com
  `prefers-reduced-motion: reduce`, tudo isso sem transição (entra na lista que já existe no fim do
  CSS).
- **Filetes.** `border-bottom: 1px solid var(--border)` em `.procedures__item` (acordeão; assim o
  card aberto fica dentro da linha) e em `.procedures__tablist > .procedures__tab` (abas). Não muda
  com a seleção: quem marca a linha escolhida é o degradê do nome, o círculo cheio e o deslocamento.
- **Pouco espaço.** Abaixo de 350 px (`max-width: 21.875rem`), `--cue-size: 1.75rem`, nome em
  `1.125rem` e o deslocamento do selecionado de `1rem` para `0.5rem`. Medido em 320 px: sem isso
  "BIOESTIMULADOR" (202 px de texto) estoura a coluna do nome (188 px). Com a regra, conferi todos
  os nomes, abertos e fechados, em 320, 351 e 360 px, sem estouro. No desktop a folga mínima entre o
  nome selecionado e o círculo foi de 12 px em 1024 px (e 30 px em 1100); reconferir
  "Bioestimulador de colágeno" selecionado em 1024.
- **Cursor.** `cursor: pointer` em todas as linhas (já vem do reset de `button`). Saem a regra
  `[aria-disabled='true'] { cursor: default }` e o atributo `aria-disabled`: o item aberto agora faz
  algo.
- **Contraste.** Borda do círculo `--border-strong` sobre espresso: cerca de 5,4 : 1 (mínimo de 3 : 1
  para componente de interface). Ícone champagne sobre espresso e seta espresso sobre champagne:
  cerca de 13 : 1.
- **Estado nunca só por cor.** O ícone muda de forma (+ vira seta), o nome desloca e ganha degradê,
  e há `aria-expanded` ou `aria-selected`. No alto contraste do Windows o fundo cheio some, e a seta
  continua distinguindo o selecionado.

**Frase de instrução** (`.procedures__hint`, texto em `proceduresCopy.hint`, que o redator deve
escrever sem depender do aparelho: serve para mouse, toque e teclado; na implementação ela ganhou
duas versões, de toque e de mouse, ver o fim desta subseção). Estrutura: um novo `div`
`.procedures__body` (grade com `gap: var(--space-5)`) envolve o `<p class="procedures__hint">` e o
`.procedures__lists`; o `.procedures__main` segue com seu `gap` de `--space-8` entre o cabeçalho da
seção e esse bloco. Estilo: `--text-sm`, `color: var(--text-muted)`, `max-width: 46ch`, sem ícone,
sem caixa e sem filete (o filete à esquerda é da nota de avaliação, no pé da seção). Revelação
"subir", como o resto.

**Link dentro do card** (`.procedures__card-link`). `Link` do React Router para
`/procedimentos/<slug>`, depois da descrição, dentro de `.procedures__card-body`. Texto
`proceduresCopy.detailsLink`, mais `ArrowRight` de 1,125 rem (traço 1,25). Estilo de link de texto,
igual ao `.contact__link` do site: `display: inline-flex; align-items: center; gap: var(--space-2);
min-height: var(--size-touch); margin-top: var(--space-1); color: var(--accent); font-size:
var(--text-sm); font-weight: 500; text-decoration: underline; text-decoration-color:
var(--border-strong); text-decoration-thickness: 1px; text-underline-offset: 0.35em`. Com mouse
(`hover: hover`): o sublinhado vai para `--color-champagne` e a seta anda 3 px (0,4 s, `--ease-out`).
Foco: o anel padrão do site. No acordeão ele fica logo depois do botão do item, dentro da
`<section>` nomeada por ele; nas abas, dentro do `tabpanel`, que já é focável. No desktop o card
fica um pouco mais alto (cerca de 50 px) e continua cabendo: a imagem encolhe e o texto fica
inteiro, como já previa a regra de `max-height`. Medido com o link num protótipo: em 1440 x 900 o
card fica com 796 px para 804 disponíveis (imagem de 497 px); em 1366 x 657 e 1280 x 720 o card
atinge o limite e a imagem encolhe uns 48 px (262 e 325 px de altura), o texto e o link ficam
inteiros.

**Comportamento do segundo clique.**

- No `onClick` de cada linha, tanto no acordeão quanto nas abas: se o índice clicado é o
  selecionado (`state.index`), navegue com `useNavigate` para `/procedimentos/<slug>`; senão,
  selecione/abra como hoje. Em `content/navigation.js`, uma função de rota ao lado das outras (por
  exemplo `routes.procedure(slug)`, que devolve `/procedimentos/<slug>`).
- Nas abas, `onFocus` e o passar do mouse continuam só selecionando; as setas, Home e End continuam
  só movendo o foco. Enter e Espaço na aba selecionada disparam o clique e navegam.
- O acordeão deixa de ter o guarda `if (!open)`: tocar no aberto navega.
- A troca automática do card (só no desktop) continua; um clique que chega na linha já selecionada
  por ela navega para o procedimento que a pessoa tocou.

**Acessibilidade do segundo clique.** Ninguém deve ser surpreendido por uma navegação:

- O item aberto continua sendo o mesmo `<button>`. Trocá-lo por `<a>` desmontaria o elemento e a
  pessoa perderia o foco.
- Só quando a linha está selecionada, `ProcedureLabel` acrescenta ao nome acessível o texto oculto
  `proceduresCopy.openPageHint` ("abrir a página do procedimento"), junto do `detail` oculto que já
  existe. O leitor lê, por exemplo, "Design de sorriso, abrir a página do procedimento, botão,
  expandido". Fechado, o nome é o de hoje.
- O link do card é o caminho acessível principal: tem papel de link, nome próprio e fica na ordem
  natural do Tab.
- O círculo e os ícones são `aria-hidden`.

**Conferido** num protótipo injetado no navegador (CSS e DOM temporários, sem tocar em `src`): o
círculo, os filetes e o link do card em 390 px (item aberto e fechados) e em 1440 x 900; estouro de
nomes em 320, 351, 360, 1024, 1100 e 1280 px; altura do card em três notebooks. Implementado em
2026-11-30 e conferido no navegador (390, 320, 1024 e 1440 px; mouse, teclado e voltar do
navegador). **Não conferido:** leitor de tela, toque em aparelho real, movimento reduzido e alto
contraste.

Duas regras da implementação que a especificação não previa: a frase de instrução tem duas
versões (`proceduresCopy.hint.touch` e `.mouse`), e a de mouse só aparece com
`(min-width: 64rem) and (hover: hover) and (pointer: fine)`, porque no acordeão passar o mouse não
abre nada. E, nas abas, o primeiro toque num tablet não navega: o foco seleciona antes do clique,
então o código guarda no `pointerdown` se o item já estava selecionado. Ao voltar da página do
procedimento, a lista reabre no mesmo item (`procedureMemory.js`): pelo botão voltar, por um mapa
em `sessionStorage` indexado pela entrada do histórico (`location.key`); pelo link "Voltar aos
procedimentos", pelo `state` do link. Entrar pelo logo ou abrir o site de novo começa no primeiro
item. A troca de página rola para o topo sem animação (`InstantPageScroll`, em `SiteLayout.jsx`);
âncoras na mesma página continuam suaves. A pasta `public/images/resultados/` segue fora do cache
da PWA (`pwa.config.js`), como as outras fotos de pessoas, mas nenhuma página a usa hoje: a página
do procedimento não tem mais galeria de resultados (2026-12-01).

### Página do procedimento (`pages/Procedure/ProcedurePage`, rota `/procedimentos/:slug`)

Pedido do usuário (2026-11-30): uma página só para cada procedimento. **Enxugada a pedido do usuário
em 2026-12-01**, porque o texto longo cansava: "um texto só, resumido e direto, logo embaixo do nome
do procedimento", com a categoria e o nome mais no alto "para caber um texto maior". A página tem
só isto, nesta ordem: **link de voltar, categoria, título (`h1`), resumo, passo a passo de 4 quadros
e imagem.** O passo a passo voltou no mesmo dia, a pedido do usuário, em formato bem menor (ver
"Passo a passo" abaixo). Mais nada: sem "O que é", sem "Resultados", sem a nota "Cada caso é
único…" e sem o botão "Agendar Consulta". A imagem do procedimento fica e será trocada no futuro.

Dados: `content/procedures.js` (nome, categoria, imagem, `imageAlt`, `detail`) e, em
`procedureDetails[slug]`, `summary`, um parágrafo de 50 a 80 palavras escrito pelo redator, que
substitui a antiga frase de abertura (`intro`), e `steps`, as 4 etapas do passo a passo (formato e
limites em "Passo a passo"). Slug que não existe: renderizar a página "Página não encontrada" que
já existe. `useDocumentTitle(nome)`. A rota é carregada sob demanda (`lazy`), como as outras.

**Identidade.** Fundo espresso (`data-surface="dark"`), Bodoni no título, Montserrat no texto,
degradê dourado só no título principal (`h1`). **Um só `GlowCard`**, o da imagem, que repete o card
que a pessoa acabou de ver na landing (continuidade). Os quadros do passo a passo não são
`GlowCard` nem vidro canelado (motivo em "Passo a passo").

**Estrutura** (`ProcedurePage.jsx` + `ProcedurePage.css`, camada `pages`):

```
<section class="procedure" data-surface="dark" aria-labelledby="procedimento-titulo">
  <div class="container">
    <Link class="procedure__back" to="/#procedimentos"> ArrowLeft + texto </Link>
    <div class="procedure__intro">
      <div class="procedure__head">                      (contêiner de largura, ver Passo a passo)
        <div data-reveal>  SectionHeading como h1 (categoria / nome / resumo no lead)  </div>
        <ol class="procedure__steps" role="list" aria-label="Como funciona, passo a passo">
          <li class="procedure__step" data-reveal>       (4 vezes)
            span.procedure__step-number  strong.procedure__step-title  p.procedure__step-text
            svg.procedure__step-arrow   (só nos 3 primeiros)
          </li>
        </ol>
      </div>
      <div class="procedure__visual"> GlowCard.procedure__figure > img </div>
    </div>
  </div>
</section>
```

- **Cabeçalho** (`.procedure__head`): reuse `SectionHeading` com `as="h1"` (padrão `h2`).
  `eyebrow` é o rótulo da categoria (`proceduresCopy.categoryLabels[categoria]`, com o filete curto
  que o componente já desenha), `title` é o nome e **`lead` é o `summary`** (era `intro`). Para o
  Botox, o `title` leva também `<span className="procedure__detail"> (toxina botulínica)</span>`,
  com `font-size: 0.5em`, como o card faz com `.procedures__card-detail`. Título maior que o das
  seções da landing, porque é o `h1`: `.procedure__head .section-heading__title { font-size:
  clamp(1.75rem, 8.4cqi, 3.25rem) }` (a unidade `cqi` funciona porque `.section-heading` é
  contêiner). O visual não muda, só o texto do `lead`. No código, o `revealProps('up')` sai do
  `.procedure__head` e vai para um `div` interno que envolve só o `SectionHeading`: o `ol` do passo
  a passo tem a revelação própria, e dois níveis de revelação aninhados somariam a subida e o
  desvanecer.
- **Resumo** (`p.section-heading__lead`, o mesmo elemento de antes; nenhum elemento novo). Regra em
  `.procedure__head .section-heading__lead` (a camada `pages` vence a do componente, que está na
  camada `components`):
  - `font-size: var(--text-md)` (17 px) e `line-height: var(--leading-body)` (1,62): o mesmo corpo de
    texto do Sobre (`.about__body`). O `lead` do componente usa `--text-lg` e `--leading-snug`, que
    servem a uma frase; para 6 a 13 linhas ficam pesados e apertados. **Não use `--text-lg`:** o
    resumo do Botox (77 palavras) em 1024 px passa da base da imagem em 133 px (medido).
  - `color: var(--text-muted)` e `margin-top: var(--space-5)` já vêm do componente; **não declare de
    novo**.
  - `max-width: 34rem` abaixo de `lg`, o mesmo limite de `.procedure__visual`: a borda direita do
    texto e a da imagem coincidem em tablet (544 px em 768). A partir de `lg`, `max-width: none`:
    quem manda é a coluna (565 px em 1440, 441 px em 1024). Dá cerca de 56 a 62 caracteres por linha
    em 1440, 45 em 1024 e 34 a 38 em 390, dentro da faixa boa de leitura.
  - Sem `text-wrap: balance` (é parágrafo longo), sem negrito, aspas ou ícone.
  - Contraste: `--text-muted` sobre espresso, 10,3 : 1; sobre a mancha âmbar a 24% do fundo (o pior
    ponto), 7,9 : 1. Passa de 4,5 : 1 com folga.
- **Voltar** (`.procedure__back`): primeiro filho do `.container`, **fora da grade** do cabeçalho.
  `ArrowLeft` de 1,125 rem (traço 1,25) e o texto (`procedurePageCopy.backLink`, "Voltar aos
  procedimentos"), `display: inline-flex; align-items: center; gap: var(--space-2); min-height:
  var(--size-touch); color: var(--accent); font-size: var(--text-sm); font-weight: 500`, sublinhado
  igual ao do link do card (`--border-strong`, 1 px, afastado 0,35 em). `margin-bottom`:
  `--space-4` no celular, `--space-5` a partir de `lg`. Destino `/#procedimentos` (o `SiteLayout` já
  rola e dá o foco). Sem mudança.
- **Imagem**: a mesma `/images/procedimentos/<slug>.webp` do card (800 x 800), já no cache do
  navegador. `GlowCard` com `--glow-radius: var(--radius-xl)` e `padding: var(--space-3)`; a `<img>`
  com `width: 100%; height: auto; aspect-ratio: 1; object-fit: cover` e raio concêntrico
  `calc(var(--radius-xl) - var(--space-3) - 2px)`. **`height: auto` é obrigatório:** o atributo
  `height="800"` do HTML vence o `aspect-ratio` e a imagem esticava. `alt` com o `imageAlt` do
  procedimento (descreve o objeto da ilustração, nunca promete resultado). `fetchpriority="high"` e
  sem `loading="lazy"`: é o maior elemento da página em qualquer largura, mesmo quando um resumo
  longo a empurra para baixo da primeira tela no celular. Como a arte será trocada, o quadrado de
  1 : 1 é o contrato do contêiner (`aspect-ratio: 1`), não o desenho atual. `.procedure__visual {
  max-width: 34rem }` abaixo de `lg`, alinhada à esquerda como o texto, e `max-width: none` a partir
  de `lg` (preenche a coluna).

**Passo a passo (`ol.procedure__steps`, 4 quadros e 3 setas).** Pedido do usuário (2026-12-01):
sobre o print da página de Design de Sorriso, ele desenhou 4 quadrados numerados no canto superior
esquerdo (1, 2, 3, 4), lado a lado numa linha logo abaixo do resumo, na mesma coluna, com uma seta
entre cada par (1 → 2 → 3 → 4), e pediu "um passo a passo dos procedimentos pequeno [...] de como
funciona o procedimento, bem resumidamente". Reproduza só isso: 4 quadros (cada um com o número
no canto, um título curto e uma frase) e 3 setas. **Sem** título acima da lista, legenda, botão,
ícone dentro dos quadros, linha ligando os quadros, barra de progresso ou estado de "etapa atual".
Os quadros não são clicáveis nem focáveis.

- **Dados e textos.** `procedureDetails[slug].steps`: exatamente 4 itens `{ title, text }`, o
  primeiro sempre "Avaliação" (formato e limites na tabela abaixo). Se `steps` não tiver 4 itens,
  não renderize o `ol`: a grade supõe 4. Em `content/landing.js`, `procedurePageCopy.stepsLabel`
  = "Como funciona, passo a passo" (nome acessível da lista; não há título acima dela). Sem o
  número no nome: o leitor de tela já anuncia "lista com 4 itens".
- **Lugar.** Dentro de `.procedure__head`, logo abaixo do resumo, com `margin-top: var(--space-6)`
  (32 px, o mesmo respiro entre o resumo e a imagem que já existia abaixo de `lg`). No celular e no
  tablet, fica entre o resumo e a imagem; no desktop, na coluna do texto. O `ol` tem
  `max-width: 34rem` (o limite do resumo e da imagem: as bordas direitas coincidem em 768 px) e
  `max-width: none` a partir de `lg`, como o resumo.
- **Quadro** (`li.procedure__step`). Mesma linguagem do card da imagem (borda fina, brilho no topo,
  sombra tingida de café), sem o holofote: `padding: var(--space-3)`; `border: 1px solid
  var(--border)`; `border-radius: var(--radius-md)` (o quadro é pequeno; os raios crescem com o
  elemento); `background-color: color-mix(in srgb, var(--color-espresso-900) 55%, transparent)` (o
  fundo do `GlowCard`); `box-shadow: inset 0 1px 0 color-mix(in srgb, var(--color-ivory) 8%,
  transparent), var(--shadow-md)`. Os 4 quadros têm a mesma altura (grade esticada).
  - Número (`span.procedure__step-number`, `aria-hidden`): no canto superior esquerdo, só o
    numeral, sem círculo nem filete. `font-family: var(--font-display); font-size: var(--text-xl);
    line-height: 1; color: var(--color-amber)`.
  - Título (`strong.procedure__step-title`): Bodoni 600 com a receita dos títulos do site
    (`font-optical-sizing: none; font-variation-settings: 'opsz' 14`), `font-size:
    calc(var(--text-sm) - 1px)` (14 px), `color: var(--heading)`, `line-height:
    var(--leading-heading)`, `text-wrap: balance`. Sem caixa alta: ela alargaria o título e o
    dobraria em duas linhas. 14 e não 15 px porque "Planejamento" (12 letras) mede 98 px em 15 px e
    não cabe no miolo do quadro; em 14 px mede 91 px. Na linha de 4, o quadro usa
    `padding-inline: var(--space-2)` (no `@container`), para o miolo do quadro mais estreito (118
    px) ter 100 px: com `--space-3` eram 92 px, e "procedimento" (93 px no texto de 13 px) se
    partia no meio (achado da revisão de 2026-12-01). Medido: 100 px de miolo em 599 a 1260 px de
    tela, 102 px em 1280 e 105 px em 1440.
  - Texto (`p.procedure__step-text`): `font-size: var(--text-xs)` (13 px, o mínimo do site),
    `color: var(--text-muted)`, `line-height: var(--leading-snug)`, `margin-top` de `--space-2` na
    linha e `--space-1` na coluna.
  - `overflow-wrap: break-word` no título e no texto, só como rede de segurança: com os limites
    abaixo, nunca deve disparar.
  - **Por que não `GlowCard` nem vidro canelado.** A página já tem um `GlowCard` (o da imagem) e a
    decisão é "um só"; quatro holofotes com `background-attachment: fixed` pesam e disputariam com a
    imagem. O vidro canelado pede fundo com variação de luz e poucos elementos por tela: aqui o
    fundo é quase chapado (a mancha âmbar a 12% é suave) e o texto tem 13 px, onde as listras
    prejudicam a leitura. O quadro leva uma borda fina no mesmo tom (champagne translúcido), o mesmo
    fundo e uma sombra tingida de café, como o card da imagem, então a página continua coerente.
- **Setas.** `ArrowRight` de `lucide-react`, `aria-hidden="true"`, `strokeWidth={1.25}` (o das outras
  setas do site), `width` e `height` de 1,125 rem, `color: var(--accent)` (champagne). Só dentro dos 3
  primeiros `li` (depois do 4º não há seta). Posição absoluta, centrada no vão de `--space-5`
  (24 px) entre os quadros: na linha, à direita do quadro e no meio da altura; na coluna, a mesma
  seta girada 90 graus (`rotate: 90deg`), embaixo do quadro e no meio da largura. Não é item da
  lista e não ocupa espaço (a grade não ganha colunas nem linhas por causa dela).
- **Disposição pela largura da coluna, não da tela.** `.procedure__head` vira contêiner
  (`container-type: inline-size; container-name: procedure-head`) e a regra `@container
  procedure-head (min-width: 34rem)` troca a coluna pela linha de 4. A coluna do texto mede 565 px
  em 1440 e 441 px em 1024, e em 768 o `ol` tem 544 px (limite de 34 rem) numa tela de 703 px; um
  `@media` pela tela erraria um desses casos. Por padrão (mobile first) é uma coluna; a linha vem
  no `@container`.

  | Tela                  | Coluna do texto | Disposição | Quadro                                   | Altura do `ol` |
  | --------------------- | --------------- | ---------- | ---------------------------------------- | -------------- |
  | 1440 e mais           | 565 px          | linha de 4 | 123 px de largura, 160 px de altura      | 160 px         |
  | de 1439 a 1260 (1280) | 567 a 544 px    | linha de 4 | 124 a 118 px (1280: 120 px), 160 px      | 160 px         |
  | de 1259 a 1024        | 543 a 441 px    | coluna     | largura da coluna, 64 a 81 px de altura  | 326 px         |
  | de 1023 a 598 (768)   | 544 px (limite) | linha de 4 | 118 px, 157 a 160 px                     | 157 px         |
  | de 597 a 320          | 542 a 280 px    | coluna     | largura da coluna, 64 a 81 px de altura  | 326 a 380 px   |

  A altura da coluna é 326 px com os textos de uma linha (colunas largas) e chega a 380 px em 320
  px, onde os textos de até 40 caracteres dão duas linhas (com 60 caracteres, 414 px). Os
  limiares são cerca de 1260 px de tela (acima de `lg`) e cerca de 598 px (abaixo de `lg`), os
  pontos em que a coluna chega a 544 px. **Justificativa em uma linha:** a linha única vale
  enquanto cada quadro tem pelo menos 118 px (o texto de 13 px ainda fecha em 4 linhas); abaixo
  disso, a coluna é a única disposição sem rolagem horizontal que mantém 1 → 2 → 3 → 4 com seta
  entre todos os pares (em 2 por 2 não há seta natural entre o 2 e o 3, e em 320 px os quadros
  teriam 128 px). Nenhum caso tem rolagem horizontal: `scrollWidth` igual à largura da tela em 320,
  390, 480, 560, 600, 768, 1024, 1100, 1180, 1250, 1260, 1280, 1366 e 1440 px.
- **Limites dos textos (valem para todas as larguras).** Os limites pedidos ao redator (título de
  1 a 2 palavras e até 18 caracteres; texto de 4 a 9 palavras e até 60 caracteres) **cabem na
  coluna, mas não nos 4 quadros lado a lado**: com 54 a 57 caracteres o texto ocupa 5 linhas, o
  quadro chega a 196 px, e "Acompanhamento" (14 letras, cerca de 121 px em 14 px de Bodoni, para
  100 px de miolo) se parte no meio. O limite que funciona na linha de 4, e portanto o que o
  redator deve seguir:

  | Campo  | Limite que funciona                                                                          |
  | ------ | -------------------------------------------------------------------------------------------- |
  | Título | 1 ou 2 palavras, **até 14 caracteres** no total, nenhuma palavra com mais de **12 letras**. Cabe em uma linha até 13 caracteres, como "Plano digital" e "Revisão final"; "Planejamento" (12) cabe, "Personalização" (14) não. |
  | Texto  | 4 a 7 palavras, **até 40 caracteres**, nenhuma palavra com mais de 12 letras. Fecha em 4 linhas (cabem cerca de 11 caracteres por linha, contando a sobra de cada palavra); 42 caracteres ainda fecham em 4 linhas, 54 a 57 dão 5. |

  O teste de dados (`content/procedureDetails.test.js`) exige as chaves `['summary', 'steps']` e,
  para cada slug, 4 itens `{ title, text }`, o primeiro "Avaliação" e os limites da tabela. É o
  que protege a página quando o texto for trocado.
- **Relação com a imagem no desktop.** Aceitável, sem ajuste na estrutura. Medido nos 8
  procedimentos, com textos de 4 linhas (quadro de 160 px): em 1440 px a linha de quadros termina
  de 65 px acima a 13 px abaixo da base da imagem (Clareamento dental e Bioestimulador de
  colágeno passam 13 px; Botox fica a 10 px); em 1280 px, de 56 px acima a 22 px abaixo (também o
  Bigode chinês passa 22 px; Botox fica rente). Quem passa são os de título em duas linhas ou de
  resumo mais longo. A categoria e o título continuam no topo, alinhados ao topo da imagem; nada se
  sobrepõe nem é cortado, a página só cresce esses poucos pixels. De `lg` até cerca de 1260 px a
  coluna vira lista vertical e fica mais alta que a imagem: 123 px em 1250 e 267 px em 1024 (Design
  de sorriso); o espaço vazio embaixo da imagem é fundo e a página rola normalmente. Não use
  `position: sticky` na imagem nem encurte o resumo por causa disso (a ordem e o texto são o que o
  usuário pediu). Se o usuário estranhar o vazio nessa faixa, a alternativa é a faixa de 4 quadros
  ocupando as duas colunas, abaixo da imagem: não é a recomendada, porque afasta os quadros do
  resumo (o print os põe logo abaixo) e obriga a tirar o `ol` do `.procedure__head`.
- **Revelação ao rolar.** Cada `li` leva `revealProps('up', index + 1)` (`data-reveal="up"` e atraso
  de 90 ms por posição: 90, 180, 270 e 360 ms; o cabeçalho tem atraso 0 e a imagem, 90 ms). A seta
  está dentro do `li` e entra com ele. Mesma curva e mesma distância das outras revelações (56 px
  no desktop, 28 px no celular); `prefers-reduced-motion: reduce` não esconde nem anima (medido:
  `opacity` 1, sem `transform`, `transition-duration` 0 s). Na coluna os quadros entram na tela
  em momentos diferentes e o atraso extra (até 360 ms) é pequeno: não o zere por CSS (exigiria
  `!important`, por causa do `style` inline do `revealProps`).
- **Acessibilidade.** `<ol role="list" aria-label={procedurePageCopy.stepsLabel}>` com 4 `<li>`: o
  `role="list"` é a convenção do projeto (`base.css` zera `ol[role='list']`, e o Safari tira a
  semântica de listas sem marcador). O numeral é `aria-hidden` porque a própria lista anuncia a
  posição; as setas são `aria-hidden`. O título do quadro é `<strong>` e o texto é `<p>`: a página
  continua com um só título (`h1`), sem `h2` nem `h3`. Nenhum elemento novo recebe foco, então a
  ordem do Tab não muda. Ordem do DOM e leitura: resumo, passo a passo, imagem. Nenhum estado
  depende de cor (não há estado). Em alto contraste (`prefers-contrast: more`) a borda do quadro
  usa `--border-strong`; em `forced-colors` o navegador impõe as cores do sistema e o desenho se
  mantém (borda, numeral, texto e seta). Contraste medido nos pixels de uma captura de 1440 px, no
  quadro da esquerda, que fica sobre a mancha âmbar do fundo (o pior caso): numeral âmbar 5,3 : 1,
  título champagne 12,9 : 1, texto `--text-muted` 10,0 : 1, seta champagne cerca de 12,9 : 1 (o mínimo
  para gráfico é 3 : 1). O quadro não é alvo de toque, então os 44 px não se aplicam.

CSS da subseção (camada `pages`, no `ProcedurePage.css`; é o que foi prototipado e medido, os
`@media` de `lg` ficam junto das regras de `lg` que já existem):

```css
@layer pages {
  .procedure__head {
    container-type: inline-size;
    container-name: procedure-head;
  }

  .procedure__steps {
    --steps-gap: var(--space-5);
    --step-arrow: 1.125rem;

    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--steps-gap);
    max-width: 34rem;
    margin-top: var(--space-6);
  }

  .procedure__step {
    position: relative;
    display: grid;
    grid-template-columns: var(--space-5) minmax(0, 1fr);
    column-gap: var(--space-3);
    align-content: start;
    padding: var(--space-3);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background-color: color-mix(in srgb, var(--color-espresso-900) 55%, transparent);
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--color-ivory) 8%, transparent),
      var(--shadow-md);
  }

  .procedure__step-number {
    grid-row: 1 / span 2;
    color: var(--color-amber);
    font-family: var(--font-display);
    font-size: var(--text-xl);
    line-height: 1;
  }

  .procedure__step-title {
    grid-column: 2;
    color: var(--heading);
    font-family: var(--font-display);
    font-size: calc(var(--text-sm) - 1px);
    font-weight: 600;
    font-optical-sizing: none;
    font-variation-settings: 'opsz' 14;
    line-height: var(--leading-heading);
    overflow-wrap: break-word;
    text-wrap: balance;
  }

  .procedure__step-text {
    grid-column: 2;
    margin-top: var(--space-1);
    color: var(--text-muted);
    font-size: var(--text-xs);
    line-height: var(--leading-snug);
    overflow-wrap: break-word;
  }

  .procedure__step-arrow {
    position: absolute;
    top: 100%;
    left: 50%;
    width: var(--step-arrow);
    height: var(--step-arrow);
    margin-top: calc((var(--steps-gap) - var(--step-arrow)) / 2);
    color: var(--accent);
    translate: -50% 0;
    rotate: 90deg;
  }

  @container procedure-head (min-width: 34rem) {
    .procedure__steps {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }

    .procedure__step {
      grid-template-columns: minmax(0, 1fr);
    }

    .procedure__step-number {
      grid-row: auto;
    }

    .procedure__step-title {
      grid-column: auto;
      margin-top: var(--space-3);
    }

    .procedure__step-text {
      grid-column: auto;
      margin-top: var(--space-2);
    }

    .procedure__step-arrow {
      top: 50%;
      left: calc(100% + (var(--steps-gap) - var(--step-arrow)) / 2);
      margin-top: 0;
      translate: 0 -50%;
      rotate: none;
    }
  }

  @media (min-width: 64rem) {
    .procedure__steps {
      max-width: none;
    }
  }

  @media (prefers-contrast: more) {
    .procedure__step {
      border-color: var(--border-strong);
    }
  }
}
```

Seletores novos: `.procedure__steps`, `.procedure__step`, `.procedure__step-number`,
`.procedure__step-title`, `.procedure__step-text`, `.procedure__step-arrow`, a regra de contêiner
em `.procedure__head` e o `@container procedure-head (min-width: 34rem)`. Nenhum token novo.

**Desktop (a partir de `lg`, 64 rem).** Duas colunas iguais, como hoje: `.procedure__intro` com
`grid-template-columns: repeat(2, minmax(0, 1fr))` e o `column-gap: clamp(var(--space-7), 6vw,
var(--space-9))` do Sobre e dos Procedimentos. O que muda:

- `.procedure__intro { align-items: start }` (era `center`). A coluna de texto sobe para o topo.
- `.procedure__head { padding-top: var(--space-2) }`. O topo do texto **alinha com o topo da
  imagem, não com a borda do `GlowCard`**, como o usuário pediu ("alinhados ao topo da imagem"). A
  borda do card (2 px, champagne a 14%) é um fio quase invisível; a imagem é a aresta que o olho lê.
  A conta: borda de 2 px + `padding` de 12 px = 14 px do alto do card até a imagem. A primeira
  linha, o rótulo da categoria (13 px, `line-height: 1,4`), tem a cabeça das maiúsculas cerca de
  4,7 px abaixo do alto da própria caixa; com 8 px de `padding`, elas começam a 12,7 px do alto do
  card, a 1,3 px do alto da imagem. Medido em 1440 px: card em 148, imagem em 162, maiúsculas do
  rótulo em cerca de 160,7.
- `.procedure__head .section-heading__lead { max-width: none }` (ver o Resumo).
- O resumo termina sempre acima da base da imagem. Medido com os oito resumos reais (62 a 77
  palavras): em 1440 px o texto acaba de 165 a 243 px acima da base da imagem (6 a 8 linhas) e, em
  1024 px, de 9 a 76 px acima (8 a 10 linhas). O vazio à esquerda, embaixo do texto, era o efeito
  pedido ("mais para cima"); desde 2026-12-01 quem o ocupa é o passo a passo, e mais nada (não
  preencha com outro elemento). Se um resumo passar de 80 palavras, a página apenas cresce: nada é
  cortado nem sobrepõe a imagem.

**Celular e tablet (abaixo de `lg`).** Uma coluna, nesta ordem: voltar, categoria, título, resumo,
passo a passo, imagem. Espaçamentos, todos com token:

| Do que para o quê          | Espaço                                                            |
| -------------------------- | ----------------------------------------------------------------- |
| Cabeçalho do site → voltar | `padding-top` da página: `header-height + --space-3` (60 px)      |
| Voltar → categoria         | `--space-4` (16 px) de `margin-bottom`; o alvo de 44 px dá o resto |
| Categoria → título         | `--space-5` (24 px), o `margin-top` do título no componente       |
| Título → resumo            | `--space-5` (24 px), o `margin-top` do `lead` no componente       |
| Resumo → passo a passo     | `--space-6` (32 px), o `margin-top` de `.procedure__steps`        |
| Entre os quadros           | `--space-5` (24 px), o `gap` (vertical) e o vão das setas         |
| Passo a passo → imagem     | `--space-6` (32 px), o `gap` de `.procedure__intro`               |

Em 390 px, os oito resumos ocupam de 10 a 13 linhas. Sem o passo a passo a imagem começava entre
555 e 637 px; com ele, que acrescenta de 326 a 380 px de altura mais 32 px de respiro, começa em
cerca de 910 a 1010 px (916 no Design de sorriso), abaixo da primeira tela de 844 px: a primeira
tela mostra o cabeçalho, o resumo e os 3 primeiros quadros. Em 320 px são de 12 a 17 linhas, e a
imagem fica mais abaixo ainda (rolagem normal). É a ordem que o usuário pediu (resumo, passo a
passo, imagem); não reordene nem encurte o texto por causa disso. Em 768 px o texto, o passo a
passo e a imagem têm a mesma largura (544 px) e a mesma borda direita.

**Fim da página.** Sem as seções, a página termina na imagem. O respiro até o rodapé é o
`padding-bottom: var(--section-pad)` que já existe, sem filete, divisória nem elemento novo: 72 px
em 390, 94 em 768, 109 em 1024 e 134 em 1440. O rodapé já tem o seu próprio filete de 1 px em cima
(`.site-footer`), e a transição do espresso da página para o espresso mais escuro do rodapé já fica
marcada. Uma regra nova, de robustez e não de aparência: `.procedure { min-height: 100svh }`, como
em `MessagePage`. A página ficou curta (a seção tem cerca de 850 px em 1440): sem a regra, num
monitor mais alto que ela, o rodapé (`--color-espresso-950`) sobe e deixa embaixo uma faixa da cor do
corpo (`--color-espresso-900`). Com a regra, o rodapé fica na borda de baixo, e a sobra vai para o
respiro. Em janelas de até cerca de 850 px de altura, nada muda.

- **Fundo**: duas manchas radiais, como as seções da landing, sem imagem: âmbar a 24% em `88% 8%`
  (`44rem 34rem`, atrás da imagem) e âmbar a 12% em `0 78%` (`40rem 30rem`), ambas `transparent 70%`.
  `overflow-x: clip` (nunca `hidden`). `padding-top: calc(var(--header-height) + var(--space-3))`,
  `calc(var(--header-height) + var(--space-6))` a partir de `lg`; `padding-bottom:
  var(--section-pad)`. Sem mudança, fora o `min-height`.
- **Cabeçalho do site**: nesta rota ele não é "sobre o clarão" (a classe `site-header--over-glow` é
  só da home), então os ícones ficam em marfim. Nada a mudar.
- **Entrada**: a mesma revelação ao rolar da landing (`useReveal` e `revealProps('up')`, 28 px no
  celular e 56 px no desktop, mesma curva, desligada com `prefers-reduced-motion`) no bloco do
  cabeçalho (o `div` interno, ver Cabeçalho), na imagem (`revealProps('up', 1)`) e em cada quadro
  do passo a passo (`revealProps('up', index + 1)`). Nenhuma animação nova.
- **Textos**: `procedurePageCopy` fica só com `backLink`, `notFoundTitle`, `notFoundText` e
  `stepsLabel` (o nome acessível do passo a passo); o resumo e as etapas vêm de
  `procedureDetails.js` (`summary` e `steps`). O `h1` é o único título da página (sem `h2` nem
  `h3`: o resumo é um parágrafo e o título de cada quadro é `<strong>`).
- **Acessibilidade**: `main` já vem do `SiteLayout` (o foco vai para ele ao trocar de página). A
  `<section>` é nomeada pelo `h1` (`aria-labelledby="procedimento-titulo"`). O `alt` da imagem é o
  `imageAlt`. Alvo de toque de 44 px no link de voltar. Foco visível padrão do site, sem regra nova.
  O passo a passo é uma lista nomeada (`ol` com `aria-label`), sem elemento focável. `prefers-reduced-motion`:
  a revelação some e nada mais anima. Nada comunica estado só por cor.

**Removido em 2026-12-01** (já apagado no código). No
`ProcedurePage.css`: `.procedure__section`, `.procedure__closing` (o bloco compartilhado, o
`margin-top` e o `padding-top` de `lg` e as regras `.procedure__section > :not(.procedure__section-title)`
e `.procedure__closing > *`), `.procedure__section-title`, `.procedure__prose`, as classes do passo
a passo antigo, em lista vertical (`.procedure__steps`, `.procedure__step` com `:first-child` e
`:last-child`, `.procedure__step-number`, `.procedure__step-title` e `.procedure__step-text`; os
mesmos nomes voltam, com regras novas, em "Passo a passo"), `.procedure__placeholder` (com `svg` e
`p`), `.procedure__gallery` (com `img` e o `@media (min-width: 48rem)` inteiro), `.procedure__note`, os
comentários "Seções e fechamento", "Como é feito", "Resultados" e "Fechamento" e o comentário de `lg`
que fala das seções. Em `lg`, o seletor das duas colunas fica só `.procedure__intro`. No
`ProcedurePage.jsx`: o componente `Results`, as três `<section>`, o `.procedure__closing`, os
imports que sobrarem sem uso (`CalendarDays`, `ImageIcon`, `routes`; `Button` continua em
`ProcedureNotFound`) e o uso de `details.intro`, `whatIs`, `steps` e `results` (`steps` volta com
formato novo, 4 itens `{ title, text }`: ver "Passo a passo"). Em `landing.js`:
`procedurePageCopy.whatIsTitle`, `stepsTitle`, `resultsTitle` e `resultsPlaceholder`
(`proceduresCopy.evaluationNote` fica: a landing ainda o usa). O espaço tracejado de resultados, a
galeria e o `PlaceholderNote` (apagado em 2026-11-24) não voltam a esta página.

**Conferido num protótipo injetado** (DOM e CSS temporários no navegador, com o CSS real da página
e os oito resumos reais de `procedureDetails.js`, sem tocar em `src`) em 320, 390, 768, 1024 e 1440
px: sem rolagem horizontal, o alinhamento do topo, as linhas e as folgas citadas acima; capturas de
1440, 1024, 768 e 390 px olhadas. Depois da implementação, a página real foi conferida nas mesmas
larguras: sem rolagem horizontal, foco visível no link de voltar e, numa janela de 1440 por 1400, o
rodapé logo abaixo da seção, sem faixa vazia. **Não conferido:** movimento reduzido, leitor de tela e
Safari/iOS.

**Passo a passo, conferido num protótipo injetado** (2026-12-01; DOM e CSS temporários na página
real do Design de sorriso, sem tocar em `src`; textos de teste no limite pedido ao redator, no
limite proposto e no maior caso, com 54 a 57 caracteres): geometria medida em 320, 390, 480, 560,
600, 768, 1024, 1100, 1180, 1250, 1260, 1280, 1366 e 1440 px, sem rolagem horizontal em nenhuma;
os 8 procedimentos em 1440 e 1280 px (fim da linha de quadros contra a base da imagem); contraste
lido nos pixels de uma captura; capturas de 1440 (também a 2x), 1024, 768, 390 e 320 px olhadas;
`prefers-reduced-motion: reduce` emulado (quadros visíveis, sem `transform`, `transition-duration`
0 s). **Não conferido:** a ordem da revelação em sequência (o teste rápido não foi conclusivo; o
mecanismo é o do resto da página), leitor de tela, `forced-colors`, toque em aparelho real e
Safari/iOS (o `@container` pede Safari 16 ou mais; o site já usa `cqi`, que tem o mesmo suporte).

### Menu de tela cheia: só o emblema

Pedido do usuário (2026-11-30): tirar o nome "Brilhant Clinic" ao lado do emblema, no topo do menu
aberto. Fica só o emblema, igual ao cabeçalho.

- `MobileMenu.jsx`: `<Brand onClick={onClose} />` (implementado: a `Brand` só tem o emblema, sem a
  prop `compact`). O emblema passa de 2,75 rem (celular) e
  3,25 rem de altura para 2,25 rem, os mesmos do cabeçalho, no mesmo ponto vertical (a barra do
  menu tem `--header-height`, como a do cabeçalho). O nome do link continua "Brilhant Clinic,
  página inicial" no `aria-label`.
- Com isso a variante de `Brand` com o nome fica sem uso (só o cabeçalho e o menu usam o
  componente): remova a prop `compact` (o emblema passa a ser o único formato), o `<span
  className="brand__name">` e as regras `.brand__name*` e o bloco responsivo do tamanho antigo em
  `Brand.css`, para não deixar código morto (CLAUDE.md, seção 12). `.brand` herda os 44 px de alvo
  e os 2,25 rem de `.brand--compact`.
- Posição horizontal: no menu, o emblema alinha com os links (`.container`) e não com o do
  cabeçalho (`--header-gutter`, 96 rem). Em 1440 px são 112 px contra 38 px; no celular é igual.
  Não mudei isso: alinhar o emblema ao do cabeçalho o separaria dos links do menu. Se o usuário
  quiser o emblema exatamente no mesmo lugar, a barra do menu (`.mobile-menu__bar`) passa a usar a
  largura da barra do cabeçalho.

### Hero (`pages/Landing/sections/Hero`)

Reproduz `inspiracao/exemplo1.png` (1087 x 644), trocando a mulher de origami pela figura
dourada. Os textos vêm do pedido do usuário; os dois blocos da coluna direita são trechos do
texto aprovado da seção Sobre.

- Esquerda: rótulo "Odontologia e harmonização facial" em duas linhas com traço curto; título
  "Brilhant Clinic" em duas linhas (BRILHANT recuada), em degradê dourado, com uma órbita fina
  (elipse inclinada que sai pela borda esquerda e passa atrás das letras) e uma estrela de
  quatro pontas, ambas decorativas; subtítulo em caixa alta; botão "Agendar Consulta". No
  celular a figura vem logo abaixo do botão, sem passar por baixo dele (2026-11-19); no tablet
  ela fica à direita do botão.
- Centro-direita: a figura, ancorada embaixo. A luz nasce num clarão no canto superior direito
  (centro a 90% x -5%, núcleo `--color-sunbeam`) e abre em leque para baixo e para a esquerda,
  entre 40 e 60 graus abaixo da horizontal; o feixe mais forte passa por trás da cabeça e do
  tronco. São duas camadas de gradiente cônico atrás da figura, com máscara e mistura normal,
  e faixas de sombra quente (`--color-hero-shadow`) entre os feixes no fundo. No desktop, a
  máscara enfraquece os feixes (até 25%) atrás da cabeça e do tronco: a figura fica na frente
  da luz e não parece "lavada". Desde 2026-11-18, a pedido do usuário, não há mais luz por cima
  da figura, e os feixes são mais fracos. O resto do fundo é marrom avermelhado e escuro, sem
  névoa acinzentada. Sobre o clarão, os ícones do cabeçalho ficam escuros até a página rolar.
- Direita (a partir de `lg`): "01 / 02 / 03" na vertical, com linha à esquerda, como links para
  `/#sobre`, `/#procedimentos` e `/#contato`; três blocos de texto com traço:
  "Sofisticação, tecnologia e cuidado humano", "Sorriso e rosto pensados juntos" e "A essência
  e a naturalidade de cada rosto". O do meio entrou em 2026-11-19, a pedido do usuário, no lugar
  da miniatura de rosto de escultura, que ele achou sem relação; os outros dois são trechos do
  texto aprovado da seção Sobre. Abaixo de `lg` a coluna some e o texto vem antes da figura.
- O hero tem `data-spotlight="strong"`: a luz que segue o mouse fica mais forte sobre ele, que
  já é claro (pedido do usuário em 2026-11-18; antes ela era desligada ali).
- O painel de vidro (especialidades, endereço, horário) e o botão de pausa foram removidos.
- Os links "01/02/03" têm 44 px de altura (alvo de toque), então a coluna ficou um pouco mais
  alta que a do exemplo.

### Luz que segue o mouse (`components/SpotlightCursor`)

Adaptação do componente "spotlight-cursor" enviado pelo usuário (2026-11-18): um círculo de luz
champanhe (raio de 13rem, 13% no centro) segue o mouse por todo o site, acima do conteúdo e
abaixo do cabeçalho. O original redesenhava um canvas do tamanho da tela a cada atualização do
monitor; aqui o círculo fica numa camada própria da GPU e só se move por `transform`, quando o
mouse se mexe. Não aparece em telas de toque, com "reduzir movimento" nem em alto contraste.
Sobre `data-spotlight="strong"` (o hero) o centro passa de 13% para 26% de champanhe: com 13% a luz sumia sobre o fundo claro, e
mais que 26% "lavava" a figura. A troca de força repinta o círculo uma vez, ao cruzar a borda.
Rolando a página com o mouse parado, a área sob o cursor é conferida de novo, no máximo uma vez
por quadro (`elementFromPoint`).

### Resumo do procedimento no agendamento (`components/ServiceSummary`)

Ao escolher o procedimento em `/agendar`, aparece no painel do passo 3 (Horário), abaixo dos
horários (pedido do usuário em 2026-11-19; CLAUDE.md, seção 3.4, passo 4; mudou de lugar no
redesenho de 2026-11-24, ver [design-area-do-paciente.md](design-area-do-paciente.md)):

- "Duração média", formatada em português ("1 hora", "1 h 30 min", "45 minutos"). Para o
  clareamento, cuja duração a clínica ainda não confirmou, "a confirmar com a clínica".
- "Valor": só o preço real do banco (`priceCents`); enquanto ele for nulo, "a confirmar com a
  clínica" (decisão do usuário em 2026-11-24: nenhum valor inventado nem etiqueta de "fictício"
  na área do paciente).
- A linha "O pagamento é feito direto com a clínica, presencialmente ou pelo WhatsApp." (seção
  3.6: agendar não é pagar).
- Sem caixa: um filete em cima separa o resumo dos horários, e cada item é uma linha com o
  rótulo à esquerda e o valor (Bodoni, `tabular-nums`) à direita. Num painel de 40 rem ou mais
  (container query), duração e valor ficam lado a lado.
- Lista de definição (`<dl>`) num contêiner sempre montado (vazio, ele anula o espaçamento do
  painel). Ele **não** é uma região viva: a região viva do agendamento é uma só, o resumo ao lado
  do botão (`<output>`, "Falta escolher..." ou "sex., 27 de nov. · 14:00 · ..."), para o leitor de
  tela não anunciar duas vezes a cada escolha. O `aria-live` do título do mês no calendário
  continua, porque anuncia a troca de mês.

### Área do paciente (fase 3, `layouts/PatientLayout`; redesenho de 2026-11-24)

Plano e justificativas em [design-area-do-paciente.md](design-area-do-paciente.md). O que está
no código:

- **Largura e navegação.** A área não usa `.container`: `width: min(100% - 2 * gutter,
  --patient-max)`, com `--patient-max` de 80 rem e a margem lateral do cabeçalho
  (`--header-gutter`). Barra lateral de `--patient-sidebar` (12 rem) a partir de `lg`, fixa
  (`sticky`); item ativo com peso, fundo e filete à esquerda (nunca só cor). Abaixo de `lg`, faixa
  de abas rolável com as pontas esmaecidas (`mask-image`). O item ativo leva `aria-current="page"`.
  Em telas com mais de 80 rem mais as margens o conteúdo fica centrado, então a borda esquerda da
  barra só coincide com a da logo em telas mais estreitas que isso.
- **Cartão de vidro** (revisão de 2026-11-24, pedido do usuário; `styles/glass.css`). Todos os
  cartões da área (passos de Agendar, ação, resultado do pedido, consultas, vazios, Perfil e A
  clínica) são `GlowCard` com a classe `glass-card`: o visual de vidro do prompt "glass calendar"
  (só o visual: preenchimento preto a 20%, borda branca a 10%, desfoque de 24 px, raio de 1,5 rem,
  sombra grande), com o holofote dourado que segue o ponteiro, igual ao de "A clínica". Os valores
  brutos ficam só em `tokens.css` (`--glass-fill`, `--glass-fill-strong`, `--glass-fill-dim`,
  `--glass-border`, `--glass-border-dim`, `--glass-divider`, `--glass-hover`, `--glass-hover-soft`,
  `--glass-icon`, `--glass-label`, `--glass-blur`, `--glass-shadow`, `--radius-glass`,
  `--gradient-day` e `--shadow-day`; o degradê do dia escolhido é âmbar para champanhe, a paleta da
  marca no lugar do rosa e laranja do prompt). Só os contêineres externos desfocam: o card da
  profissional é vidro interno (`glass-inset`, sem desfoque). No celular o desfoque é de 16 px
  (custo). Medido: Agendar tem 4 elementos com `backdrop-filter` (3 passos e a ação), mais o
  cabeçalho do site depois de rolar; o teto é 6. Fallbacks: sem `backdrop-filter`, com
  `prefers-reduced-transparency`, `prefers-contrast: more` ou `forced-colors`, o cartão fica opaco
  e sem desfoque. O fundo da área é estático (manchas radiais âmbar e champanhe, sem imagem e sem
  `background-attachment: fixed`): o vidro precisa de variação de luz atrás. Tudo isso foi
  copiado do prompt sem a estrutura dele (nada de faixa de dias, abas, botão de configurações,
  framer-motion, Tailwind, shadcn nem date-fns).
- **Painéis** (`.patient-panel`) só organizam o conteúdo (`display: grid`, `padding`, `gap`); a
  aparência vem do `glass-card`. Tokens de layout em `tokens.css`: `--text-page-title`,
  `--panel-pad` (1,25 rem; 1 rem em notebook baixo; 0,75 rem abaixo de 30 rem), `--panel-gap`,
  `--area-gap`, `--patient-max`, `--patient-sidebar`, `--ring-step-current`, `--ring-slot-selected`,
  `--size-control-fine` (40 px, mouse), `--size-control-compact` (36 px, mouse em notebook baixo),
  `--time-panel-min`, `--text-numeral` (hora e dia em Bodoni), `--z-raised` e `--z-action-bar`. O
  `@keyframes skeleton-pulse` fica em `styles/motion.css`.
- **Agendar: o quadro de três passos que se revelam** (`components/StepPanel`,
  `hooks/useStepReveal.js`). Dia, Procedimento e Horário, um por coluna a partir de 80 rem; de 48
  a 79,99 rem, dois painéis em cima e o passo 3 em faixa larga; abaixo disso, uma coluna. Só o
  passo 1 aparece completo; o 2 se revela com o dia (com o esqueleto da lista, se o catálogo
  atrasar) e o 3, com o procedimento. O que foi aberto fica aberto: trocar o dia ou o procedimento não trava
  nada (o horário é limpo, como antes). Passo travado: `inert` (o Tab e o leitor de tela o
  ignoram), `data-locked="true"` e só o cabeçalho visível, como mapa do caminho. Com três colunas
  o corpo travado continua ocupando o espaço (invisível) e o passo 3 tem altura mínima
  (`--time-panel-min`, medida do passo completo): a grade nasce no tamanho final e nada pula
  (conferido: as três colunas terminam na mesma altura antes e depois de cada escolha). Abaixo de
  80 rem o corpo travado some e a grade cresce para baixo. O número encoda uma sequência: o passo
  atual tem um anel champanhe, o feito troca o número por um check, e o progresso também é dito em
  texto oculto no título ("Dia, passo 1 de 3, concluído"). Entrada: a moldura enche em 320 ms e o
  corpo sobe 8 px em 360 ms, só sem "reduzir movimento".
- **Rolagem e foco na revelação.** Quando um passo é revelado pela primeira vez, o foco vai para o
  título dele (o leitor de tela anuncia "Procedimento, passo 2 de 3" e o Tab seguinte cai no
  primeiro controle) e a página rola até o painel, se ele não estiver na metade de cima da
  janela, abaixo do cabeçalho: suave, ou um salto com "reduzir movimento". Trocar uma escolha
  depois não rola nem move o foco. Exceção: se a escolha foi feita com setas num grupo de rádios,
  o foco fica no grupo (a seta já escolhe; tirar o foco no meio da navegação fere o WCAG 3.2.2) e
  a região viva do resumo da ação avisa. O `scroll-margin-top` do painel é só `--space-3`: o
  `scroll-padding-top` do `<html>` já reserva o cabeçalho, e somar os dois pararia o painel 48 px
  mais embaixo.
- **Notebook baixo** (80 rem ou mais de largura e até 47 rem, 752 px, de altura): o layout compacta
  (banner 7:1, horários de 36 px e linhas de 40 px com mouse, título e texto de apoio na mesma
  linha, padding de 1 rem e menos vão), para os três painéis e o botão caberem sem rolar. O limiar
  era 44 rem (704 px) no plano, mas a conta dele não fechou: sem o modo compacto a coluna 3
  terminava em y=736, 6 px além de uma tela de 730, e 1536×730 ficava fora dele. Com 47 rem entram
  1366×657, 1536×730 e 1280×720; 1366×768 e telas maiores têm folga.
- **Ação** (`.scheduling__action`, `GlowCard` + `glass-card`): filho direto do formulário. Com 80 rem
  ou mais, um cartão no pé da terceira coluna (`sticky`), com padding de `--space-3`. Abaixo
  disso, uma barra flutuante com o vidro mais escuro (`--glass-fill-strong`) e holofote menor, que
  deixa de ser fixa quando há um aviso da PWA na tela. O texto ao lado do botão diz o que falta
  ("Falta escolher: dia e horário.") ou o que foi escolhido ("sex., 27 de nov. · 14:00" e, embaixo,
  o procedimento); com três colunas ele ocupa sempre duas linhas, para o cartão não mudar de
  altura. O botão só habilita com tudo escolhido e conexão (CLAUDE.md, seção 3.4).
- **Calendário**: domingo primeiro; o título é o mês em Bodoni 600 com o ano pequeno embaixo, e um
  filete separa o cabeçalho dos dias; setas redondas de vidro; dias redondos (44 px no toque, 40 px
  com mouse), transparentes, que ganham branco a 20% no hover; o escolhido é o degradê âmbar para
  champanhe com sombra, peso 700 e tinta espresso; sem horário livre, riscado e com "sem horários"
  no nome acessível; dia passado ou além da janela, só apagado (sem risco); hoje leva um ponto.
  Enquanto os dias carregam, nenhum dia é riscado (a tabela leva `aria-busy`). Setas, Home, End,
  PageUp e PageDown navegam. O nome acessível do título continua "Novembro de 2026".
- **Procedimentos**: lista de linhas, com o rádio nativo invisível cobrindo a linha e uma marca à
  esquerda (o ponto do escolhido usa o mesmo degradê do dia); o rótulo da categoria leva um filete.
- **Horários**: livre em vidro com borda `--glass-divider`; escolhido em verde `--slot-selected`
  (`#2ecc71`) com check no canto e texto escuro `--slot-selected-ink`; ocupado em cinza
  `--slot-busy` (`#808080`), desabilitado e com o texto "ocupado" (o cinza só vale para controle
  desabilitado, nunca para texto ativo). O dia sem horário mostra o aviso e sugestões de dias em
  chips de vidro: o botão brilhante é só da ação principal.
- **Card da profissional** (`components/ProfessionalCard`): vidro interno, banner da clínica em
  faixa 4:1 (7:1 no modo compacto), a foto circular metade sobre ele, o nome e os registros.
- **Duração e valor**: só o preço real do banco; sem ele, "a confirmar com a clínica". Nenhum texto
  da área fala em "fictício", "provisório" ou "demonstrativo".
- **Carregamento**: esqueletos (`.skeleton`) dentro do mesmo formulário e dos mesmos painéis do
  estado pronto, só depois de 150 ms, com pulso a 30 quadros por segundo e parados com "reduzir
  movimento". Cada região diz o que carrega num `<output>` oculto.
- **Entrada da página**: uma vez ao montar, o cabeçalho, os painéis e a ação sobem 10 px em
  sequência (`patient-enter`), só sem "reduzir movimento".
- **Resultado do pedido** (`BookingSuccess`): `GlowCard` + `glass-card`, maior que os outros (raio
  `--radius-xl` e padding `--space-6`: é o pico da jornada). Ícone em champanhe (o pedido está
  "solicitado", não confirmado; o verde é de horário escolhido ou confirmado), dia, hora em
  Bodoni, estado e ações.
- **Minha agenda e Histórico**: cartão de vidro horizontal (bloco de data decorativo, hora em
  Bodoni, estado numa etiqueta com ícone e texto), lista de até 56 rem, esqueletos e estado vazio
  com ícone. Cancelado e realizado ficam apagados (`--glass-fill-dim`, sem sombra e sem
  desfoque), com o estado ainda escrito. No Histórico (prop `flat`) nenhum cartão desfoca, só
  mantém o fundo translúcido e a borda: a lista pode ter dezenas de cartões.
- **Perfil**: nome e telefone lado a lado, e-mail só leitura em largura total; "Sair" num cartão à
  parte.
- **A clínica**: três cartões de vidro com brilho, de mesma altura, em três colunas a partir de
  80 rem e, de 48 a 79,99 rem, o WhatsApp como faixa larga em cima e endereço e horário embaixo.
- Diálogo de confirmação (`ConfirmDialog`): `<dialog>` modal, sem desfoque no fundo; a opção
  segura ("Manter consulta") é a principal.

### Entrar e Criar conta (`components/AuthShell`)

Inspirados no componente "sign-in" enviado pelo usuário (2026-11-18), portado para JSX e CSS:

- A partir de `lg`, card à esquerda e, à direita, num painel de cantos arredondados que entra
  deslizando, a foto da profissional. Desde 2026-11-20 o painel é um `GlowCard` (borda e halo
  dourados que seguem o ponteiro, como os outros cards) e tem a altura que sobra da tela, para a
  página caber sem rolar; a foto fica numa moldura interna com o recorte arredondado, porque o
  halo fica fora do card e não pode ser cortado. Duas fotos (`photo` do `AuthShell`):
  - `cutout` (entrar e recuperar senha): sentada, recortada com a cadeira (desde 2026-11-19).
    Atrás dela, o marrom quente da marca (`--color-hero-edge`), uma luz âmbar na altura do
    rosto e um clarão champanhe no alto; apoiada na base do painel, com 92% da altura dele.
  - `full` (criar conta): a foto inteira, sem recorte (`brunna-register`, 2026-11-20). O painel
    tem a proporção dela (2:3) e fica centrado na coluna, então nada é cortado.
  No celular, só o card.
- Compacto (2026-11-20), para o card caber na altura de um notebook (testado em 1366 × 657,
  1536 × 730 e 1920 × 969): título menor, campos de 44 px, espaços de 12 px e, no cadastro,
  telefone e senha lado a lado a partir de 40rem. Com mouse, links e a caixa "Lembre de mim"
  têm 32 px de altura; no toque, 44 px.
- Aviso de privacidade do cadastro num accordion fechado ("Política de privacidade").
- Card de vidro (`auth-card`, variante do `GlowCard`): desfoque de 24 px com saturação, fundo
  escuro translúcido, brilho em cúpula, reflexo na borda de cima e o holofote dourado que segue
  o ponteiro. Só é aceitável porque o fundo da página é estático. Dentro dele o botão não
  desfoca de novo.
- Campos de vidro (`TextField`): com foco, borda e fundo âmbar, e o anel de foco continua
  visível.
- Entrada em cascata, uma vez: título, texto, campos, botão e rodapé, 600 ms cada, 100 ms entre
  eles, só sem "reduzir movimento".
- Ficaram de fora da referência: entrar com Google e depoimentos. "Lembre de mim" e "Esqueci
  minha senha" entraram em 2026-11-20, a pedido do usuário, na mesma linha abaixo da senha.

### Accordion (`components/Accordion`)

Do "interactive accordion" enviado pelo usuário (2026-11-20), portado para JSX e CSS, sem
framer-motion, Tailwind nem TypeScript, e sem o número antes do título (pedido dele). Um item
aberto por vez. O título desliza 4 px e clareia, o + (Lucide `Plus`) gira 45° até virar ×, um
traço cresce sobre a linha de baixo (30% no hover, inteiro aberto) e o conteúdo abre animando a
linha da grade de `0fr` a `1fr`. As molas do original viraram curvas `linear()` calculadas com
a mesma física. Fechado, o conteúdo fica com `visibility: hidden` (fora do leitor de tela).
Cada título é um `<hN>` com um botão (`aria-expanded`, `aria-controls`) e o conteúdo é uma
`<section>` nomeada pelo botão. Sem animação com "reduzir movimento".

### Outros

- `Brand`: só o emblema da logo, com 2,25 rem de altura e alvo de toque de 44 px, no cabeçalho e
  no menu de tela cheia (o nome saiu da barra em 2026-11-18 e do menu em 2026-11-30, a pedido do
  usuário, e continua no nome acessível do link). Ver "Menu de tela cheia: só o emblema".
- `Header`: no formato do exemplo1, com a logo na ponta esquerda (decisão do usuário em
  2026-11-17), como link para o início. Menu em caixa alta (Início, Sobre, Procedimentos,
  Contato) logo depois da logo a partir de `lg`, três ícones de traço fino à direita (WhatsApp, agendar
  consulta e menu) e uma linha de 1 px que atravessa a barra. O ponto cheio antes do item ativo
  e o trecho mais claro e grosso da linha deslizam até a seção visível durante a rolagem
  (`hooks/useActiveSection`, com IntersectionObserver; só `transform` e `opacity`). O item ativo
  leva `aria-current="location"`. Uma sombra suave sob o menu mantém o contraste onde os feixes
  do hero são mais fortes. Ao rolar, a barra vira vidro.
- `MobileMenu`: menu de tela cheia em `<dialog>`, aberto pelo hambúrguer em qualquer largura,
  como no exemplo. O emblema aparece aqui e no cabeçalho, igual nos dois; o rodapé não tem logo.
- Lista de Procedimentos: nomes em Bodoni Moda caixa alta, com letra cheia. Os inativos ficam em
  dourado envelhecido (champagne-400 a 62% sobre o espresso, cerca de 4,9 : 1), e o escolhido
  usa `--gradient-gold-text`. A letra vazada, só com contorno, saiu em 2026-11-17 a pedido do
  usuário. Cada linha leva um círculo com ícone à direita e um filete embaixo (2026-11-30, ver
  "Procedimentos clicáveis e segundo toque"). Lado a lado (a partir de `lg` e com 36rem de altura
  ou mais), o card fica fixo enquanto a lista rola, e a imagem encolhe para o card caber inteiro
  na tela.
- Procedimentos em coluna única (abaixo de `lg`: celular e tablet em pé): acordeão, no lugar
  das abas (pedido do usuário em 2026-11-19). O card abre logo abaixo do item tocado, entre os
  nomes, com a revelação da imagem; o que estava aberto fecha. Sempre há um aberto. Desde
  2026-11-30 o item aberto deixou de ser `aria-disabled`: tocar nele de novo abre a página do
  procedimento. Sem troca automática ali: o card mudaria de lugar sob o dedo. Ao
  abrir, o item tocado fica onde estava na tela e o card rola até ficar à vista. Padrão do
  WAI-ARIA APG: botão com `aria-expanded` dentro de um título `h3`, e o card numa
  `<section>` nomeada pelo botão. Lado a lado continuam as abas, com o card fixo ao lado.
- `MessagePage`: página simples de aviso (agendamento provisório, erro e 404).

## Marca

A logo foi fornecida pela clínica e fica em `frontend/assets-source/logo/` (`image.png`, sobre
fundo creme, e `image-1.png`, com fundo transparente), fora de `public/` para não ser publicada
no site. O script
`frontend/scripts/generate-brand-assets.py` recorta o emblema e gera:

- `src/assets/brand/emblem.webp`: emblema com fundo transparente, usado no cabeçalho;
- `public/icons/icon-*.png` e `apple-touch-icon.png`: ícones de instalação da PWA, sobre o
  fundo creme da logo (`#F7F2EC`);
- `public/icons/favicon-32.png` e `favicon-48.png`: ícone da aba, com o emblema inteiro e
  fundo transparente, como no cabeçalho (pedido do usuário em 2026-11-18). Nesses tamanhos o
  contorno oval fica com menos de 1 px; o script reforça a opacidade dos traços finos para ele
  continuar visível em abas claras e escuras.

Se a clínica enviar outra versão da logo, basta rodar o script de novo (requer Python 3 com
Pillow e numpy).

## Movimento

- Uma única sequência de entrada, no hero, ao carregar a página, com a curva expo-out
  (`--ease-out`, `cubic-bezier(0.16, 1, 0.3, 1)`): os feixes de luz surgem; o título sobe linha
  a linha por trás de uma máscara; depois entram o rótulo, a órbita (que se desenha), a estrela,
  o subtítulo, o botão e a coluna direita, em sequência. O h1 tem o nome acessível "Brilhant
  Clinic": as linhas visuais são `aria-hidden` e há um texto oculto com o nome completo.
- Cabeçalho: o ponto e o trecho da linha deslizam entre os itens (ver `Header`).
- Parallax discreto, só onde há `animation-timeline: scroll()`: a figura desce 7% da altura da
  janela durante a primeira tela, mais devagar que a página. Sem suporte, fica parada.
- Botões e links respondem ao ponteiro; cartões sem link não se movem.
- Os feixes de luz do hero se movem sem parar, de forma lenta e sutil: duas camadas balançam
  1 a 2 graus e variam a opacidade (14 s e 19 s), em vaivém suave. Só `transform` e `opacity`
  mudam. O balanço é calculado em `Hero/heroRays.js` e aplicado pelo mesmo laço da figura, a
  ~30 quadros por segundo (ver [decisoes-tecnicas.md](decisoes-tecnicas.md), item 17). Não há
  botão de pausa: o usuário não o pediu. A preferência do sistema por menos movimento desliga
  tudo, e raios e figura param com o hero fora da tela e com a aba oculta.
- A figura do hero se move como uma foto viva (cinemagraph), em WebGL 1 nativo, sem dependência:
  um `<canvas>` (`aria-hidden`) desenha a mesma imagem por cima da `<img>`, dentro de
  `.hero__figure`, com um shader. Código em `Hero/HeroFigure.jsx` (React) e `Hero/heroMotion.js`
  (WebGL, relógio e parâmetros em `MOTION`). Todos os efeitos valem zero em t = 0, sem salto.
  - Cabelo: onda horizontal que desce pelas mechas, guiada pela máscara
    `assets/hero/figura-dourada-cabelo.png` (364 x 256, na proporção da imagem com a mão; 0 =
    parado, 1 = máximo; a faixa da mão é toda parada). O shader recebe a proporção (`uAspect`)
    para o movimento continuar igual ao da figura quadrada. Amplitude nas
    pontas de ~7 px na escala de 1024, período de 7 s, mais uma ondulação secundária (4,3 s,
    30% do peso). Entra em 4 s, com suavização.
  - Respiração: zoom de 1,000 a 1,008 em torno do ponto (55%, 100%) da imagem, período de 7 s.
  - Luz: realce de até 6% nos pontos claros, que acompanha a intensidade dos raios do fundo: a
    cada quadro, usa a média da opacidade das duas camadas de raios (faixa de 0,55 a 1), no
    mesmo instante do balanço. Entra com a mesma rampa de 4 s do cabelo.
  - Melhoria progressiva: a `<img>` fica sempre (semântica, LCP, plano B). O WebGL só é
    preparado 3 s depois da montagem, com a página ociosa, quando a abertura do hero já
    terminou: prepará-lo trava a página por alguns décimos de segundo. O canvas só aparece
    depois do primeiro quadro. Sem WebGL, erro de shader, contexto perdido ou imagem que não
    carregou, só a `<img>` continua, e os raios seguem balançando. Não inicia com movimento
    reduzido e volta para a `<img>` se a preferência mudar com a página aberta.
  - Um só laço (`createFrameLoop`), a ~30 quadros por segundo, move raios e figura. Entre um
    quadro e outro ele dorme num timer, em vez de acordar a cada atualização do monitor. O laço
    para com o hero fora da tela e com a aba oculta, e o avanço entre quadros é limitado a
    100 ms. O buffer tem o tamanho CSS vezes `devicePixelRatio`, sem passar da resolução da
    imagem carregada.
  - Para gerar a máscara de novo: `python scripts/generate-hero-hair-mask.py`, a partir de
    `frontend/`. Se a imagem do hero for trocada, confira se a máscara ainda cobre o cabelo.
    A máscara acompanha a imagem espelhada, porque o espelhamento é feito no CSS.

### Desempenho das animações

Regras tiradas da medição de 2026-11-18 ([decisoes-tecnicas.md](decisoes-tecnicas.md), item 17).
O alvo é um notebook com GPU integrada e tela de 165 Hz, em que a tela pede um quadro novo a cada
6 ms.

- Movimento lento e contínuo não precisa de um quadro a cada atualização do monitor: 30 por
  segundo bastam (raios e figura do hero, respiro do card de procedimentos). Animação CSS
  infinita roda na taxa do monitor; por isso o balanço dos raios é feito em JavaScript. Quando
  for CSS, use `steps()` para 30 passos por segundo e pare a animação fora da tela (como no
  brilho dos botões); dentro do hero, pendure o movimento no laço dele.
- Nada de efeito caro sobre o que muda a cada quadro: `backdrop-filter`, `filter: blur()` e
  `drop-shadow()` são refeitos a cada quadro em que o conteúdo embaixo ou dentro deles muda.
  O card de brilho (`GlowCard`) não usa mais desfoque de fundo, e a imagem recortada dos
  procedimentos não tem mais sombra.
- O que é redesenhado a cada quadro fica numa camada própria (`will-change`), para não arrastar
  junto o redesenho do que está em volta (a imagem recortada dentro do card de brilho).
- Valor que não mudou não é regravado: regravar faz o navegador redesenhar à toa.
- Mistura de cor (`mix-blend-mode`) e máscara em tela cheia custam uma passada a mais da GPU a
  cada quadro, e ao rolar a página o hero é refeito a cada atualização do monitor. Por isso o
  hero ficou só com a mistura da figura (`lighten`, que some com o fundo escuro da imagem) e a
  máscara dos feixes. Não acrescente outra camada desse tipo sem medir de novo.
- Degradação automática: com "economia de dados", a figura não é animada. Passados 6 s (a
  abertura do hero não conta), se o ritmo real cair abaixo de ~18 quadros por segundo, a figura
  animada vira a imagem parada e, se ainda assim não der, os feixes param (`canAnimateFigure` e
  `createFrameHealth`, em `Hero/heroMotion.js`). Memória e núcleos informados pelo navegador
  não entram: o Brave os sorteia. Os botões não desfocam o fundo (os feixes atrás do botão do
  hero mudam a cada quadro).

## Imagens provisórias

Desde 2026-11-19 o comparador (seção Sobre) mostra um **caso real**: a foto `IMG_0378`, de
uma paciente, com autorização escrita dela (confirmada pelo usuário). A foto original traz o
antes em cima e o depois embaixo; `scripts/generate-before-after.py` acha a emenda, corta as
duas metades (1320 x 1171) e grava em WebP sem metadados. Nada de retoque, cor ou
alinhamento: as pupilas já estavam a menos de 1% de distância nas duas metades. A legenda
logo abaixo do comparador diz "Caso real, autorizado"; a frase completa, com "o resultado varia de
pessoa para pessoa", fica só para leitor de tela. As imagens de procedimentos continuam ilustrativas (geradas por IA; o componente de etiqueta
`PlaceholderNote` foi apagado em 2026-11-24, por falta de uso).

A foto do login (`public/images/login/`, gerada por `scripts/generate-login-photo.py`) é da
profissional, com a concordância dela. O recorte foi feito no Adobe: "remover fundo" deixou
a cadeira de fora, então a seleção "a poltrona em que ela está sentada" foi unida ao recorte.
A do cadastro (`brunna-register-{720,1200}.webp`, gerada por
`scripts/generate-register-photo.py` a partir de `assets-source/login/brunna-register.jpg`, fora
do Git) é outra foto dela, inteira, só reduzida e sem metadados (enviada pelo usuário em
2026-11-20). Nem a foto do caso (`public/images/antes-e-depois/`) nem as do login e do
agendamento (abaixo) entram no cache do service worker, nem no pré-cache nem no cache de imagens
(`pwa.config.js`).

A foto e o banner do card da profissional na tela Agendar (`public/images/agendamento/`) são
dela, enviados pelo usuário em 2026-11-24 com a autorização dela, segundo ele. Os originais ficam
em `assets-source/agendamento/` (fora do Git): `brunna-agendamento.jpg` (1284 x 2230) e
`banner-brunna.jpg` (1320 x 767, com EXIF, descartado).
`scripts/generate-agendamento-photos.py` (`python -I scripts/generate-agendamento-photos.py`, a
partir de `frontend/`) gera, sem metadados e sem retoque de cor:

- `brunna-foto-{160,320}.webp`: recorte quadrado de 760 x 760 px do retrato, com centro em
  (650, 800): cabeça, ombros e gola, sem as mãos, para o círculo de 3,5 rem;
- `brunna-banner-{720,1320}.webp`: o banner inteiro, só reduzido (1320 é a largura original). O
  recorte em faixa é feito no CSS (`object-position`: 50% 17% em 4:1 e 50% 23% em 6:1), que deixa
  o rosto no meio; `filter: brightness(0.88)` e um degradê no pé fundem o banner, claro, com o
  card. O `alt` do banner fica em `content/scheduling.js`; a foto é decorativa (`alt=""`).

O hero deixou de ser provisório e usa a imagem final, em `frontend/src/assets/hero/`:

- `figura-dourada-mao-1456.webp` (1456 x 1024) e `figura-dourada-mao-910.webp` (910 x 640),
  usadas com `srcSet` no hero e na seção Sobre. Desde 2026-11-19 a figura tem a mão (pedido do
  usuário): é a imagem original, com os pixels intactos (diferença zero, conferida), mais uma
  faixa de 432 px do lado do braço, onde a mão foi composta a partir de outra geração por IA.
  A caixa `.hero__figure` continua quadrada e no mesmo lugar; a imagem e o canvas têm
  1456/1024 da largura dela e sobram só para o lado do braço. No celular e no tablet, a mão
  fica além da borda da tela.
- As versões quadradas (`figura-dourada-1024/640.webp`) saíram em 2026-11-19: o painel de
  Entrar e Criar conta passou a usar a foto da profissional.
- Origens: `frontend/assets-source/hero-figura-dourada-mao.png` e
  `hero-figura-dourada.png` (esta não é alterada).
- Na tela grande, a mão fica sob o degradê escuro que protege o texto da coluna esquerda
  (`.hero__scrim`) e aparece mais apagada que o antebraço. Clarear ali exige medir de novo o
  contraste do texto e o custo na GPU.
- Gerador: `frontend/scripts/generate-hero-image.py` (Python 3 com Pillow e numpy), executado a
  partir de `frontend/`. Além de redimensionar, ele escurece até a cor do fundo da imagem uma
  faixa junto às bordas de cima e da esquerda, onde há feixes de luz pintados, e outra na
  borda direita, por onde o braço sai da imagem, sem tocar no rosto, na cabeça nem no cabelo.
- A imagem fica dentro de `.hero__figure`, que guarda posição, tamanho e `mix-blend-mode:
  lighten`. O fundo escuro da imagem some contra o fundo do hero, que por isso precisa ser,
  canal a canal, pelo menos tão claro quanto `rgb(23 10 2)` (o mais escuro é
  `--color-hero-edge`, `rgb(61 43 29)`).
- A figura é **espelhada** no CSS (`scale: -1 1` na `<img>` e no `<canvas>`): o feixe pintado
  na imagem passa a chegar do alto à direita, como os raios do exemplo1. Com o espelhamento, a
  borda direita da imagem de origem vira a borda esquerda do braço, no meio da tela; por isso o
  gerador a dissolve no fundo. Sobre o marrom mais claro e os raios, a figura não ficou lavada
  com `lighten`: não foi preciso gerar máscara alfa.

Para trocar a figura: substitua o PNG de origem, ajuste no script a cor do fundo e a
profundidade do degradê se a composição mudar, rode o script e atualize o `alt` em `Hero.jsx`.

As imagens de referência em `inspiracao/` servem só como direção visual. Uma delas é um quadro
de filme protegido por direitos autorais e não pode ser publicada.
