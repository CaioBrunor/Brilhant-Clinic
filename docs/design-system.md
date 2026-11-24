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

| `data-surface` | Fundo            | Onde                                   |
| -------------- | ---------------- | -------------------------------------- |
| `dark`         | Espresso         | Hero, antes e depois, contato, rodapé  |
| `brand`        | Mocha            | Procedimentos                          |
| `light`        | Champagne claro  | Sobre a clínica                        |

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

Divisor arrastável, iniciado no centro. Aceita mouse, toque e teclado (setas, Shift + seta,
PageUp, PageDown, Home e End). O controle acessível é um `<input type="range">` invisível, lido
por leitores de tela como slider.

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

- `Brand`: emblema da logo com o nome ao lado. No cabeçalho entra a variante `compact`: só o
  emblema, com 2,25 rem e alvo de toque de 44 px (o nome saiu da barra em 2026-11-18, a pedido
  do usuário, e continua no nome acessível do link). No menu de tela cheia, emblema e nome.
- `Header`: no formato do exemplo1, com a logo na ponta esquerda (decisão do usuário em
  2026-11-17), como link para o início. Menu em caixa alta (Início, Sobre, Procedimentos,
  Contato) logo depois da logo a partir de `lg`, três ícones de traço fino à direita (WhatsApp, agendar
  consulta e menu) e uma linha de 1 px que atravessa a barra. O ponto cheio antes do item ativo
  e o trecho mais claro e grosso da linha deslizam até a seção visível durante a rolagem
  (`hooks/useActiveSection`, com IntersectionObserver; só `transform` e `opacity`). O item ativo
  leva `aria-current="location"`. Uma sombra suave sob o menu mantém o contraste onde os feixes
  do hero são mais fortes. Ao rolar, a barra vira vidro.
- `MobileMenu`: menu de tela cheia em `<dialog>`, aberto pelo hambúrguer em qualquer largura,
  como no exemplo. A logo aparece aqui e no cabeçalho; o rodapé não tem logo.
- Lista de Procedimentos: nomes em Bodoni Moda caixa alta, com letra cheia. Os inativos ficam em
  dourado envelhecido (champagne-400 a 62% sobre o espresso, cerca de 4,9 : 1), e o escolhido
  usa `--gradient-gold-text`. A letra vazada, só com contorno, saiu em 2026-11-17 a pedido do
  usuário. Lado a lado (a partir de `lg` e com 36rem de altura ou mais), o card fica fixo
  enquanto a lista rola, e a imagem encolhe para o card caber inteiro na tela.
- Procedimentos em coluna única (abaixo de `lg`: celular e tablet em pé): acordeão, no lugar
  das abas (pedido do usuário em 2026-11-19). O card abre logo abaixo do item tocado, entre os
  nomes, com a revelação da imagem; o que estava aberto fecha. Sempre há um aberto (o aberto
  fica `aria-disabled`). Sem troca automática ali: o card mudaria de lugar sob o dedo. Ao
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
alinhamento: as pupilas já estavam a menos de 1% de distância nas duas metades. O aviso abaixo
do texto diz que é um caso real, publicado com autorização, e que o resultado varia de pessoa
para pessoa. As imagens de procedimentos continuam ilustrativas (geradas por IA; o componente de etiqueta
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
