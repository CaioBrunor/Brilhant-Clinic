# Design do painel administrativo (fase 4, etapas 2B e 4)

Situação: **direção revista em 2026-11-27** (especificação do passe visual, etapa 4, para o
frontend-developer implementar). Nada de código do `admin/` foi escrito por este documento; ele
só especifica. O protótipo que embasa os números foi CSS injetado na página aberta no navegador (nada foi
gravado em arquivo do repositório).

> **Revisão de 2026-11-27, e por quê.** Pedido do usuário: "O painel administrativo tá
> esteticamente feio, deixe mais bonito e condizente com o design do site normal." Isso
> **substitui** a direção de 2026-11-24 (claro por padrão, sem vidro, sem dourado, sem botão
> brilhante, Bodoni só no `h1`). A direção nova: o painel adota a linguagem visual da **área do
> paciente do site** (`/minha-conta` e `/agendar`), o análogo mais próximo de um painel com barra
> lateral: fundo café escuro com o brilho âmbar, cartões de vidro, títulos em Bodoni, botão em
> pílula, campos de vidro, chips de estado e a barra lateral do paciente.
>
> **Regra desta revisão: só visual.** Nenhum elemento, texto ou função novo, e nenhum removido.
> As telas 7.3 a 7.14 e a seção 8 não mudam de estrutura, só de pele (seções 6 e 13).
>
> **Marcação do que foi substituído:** seções 1, 2, 3, 6, 9, 10, 11 e 12 reescritas; 4, 5.2 e 5.3
> reescritas em parte; 7.1 e 7.2 ajustadas; 13 é nova (mapa de implementação). Onde um trecho
> antigo ficou, está dito. A frase "**Substituído em 2026-11-27**" marca cada decisão revogada.

**Acrescentada em 2026-11-29:** a seção 14 especifica a página **Vendas** (dashboard com gráficos,
só da proprietária). Só ela e os três pontos de ligação (5.2, ícones da 5.2 e 7.10) mudam; o resto
do documento segue como está.

**Acrescentadas em 2026-11-30** (três pedidos do usuário, uma só rodada): a seção **15** especifica a
**foto de perfil** em Minha conta (avatar da barra de topo e tela Equipe); a **16**, a **grade de
cartões** (Minha conta, Configurações, Estoque e as outras telas, sem espaço vazio à direita); e a
**17**, o **tema claro e escuro** com o *theme switcher* ao lado do avatar. A **18** reúne o mapa de
arquivos, a verificação e as dúvidas dessas três. Elas complementam a seção 0 (a pele vidro clara é
o tema claro, sem mudança) e substituem, só nos pontos que citam, 0.9 (o avatar), 0.8 (a folga embaixo)
e 7.14 (a coluna de 48 rem). **Acrescentada em 2026-12-07:** a seção **19** especifica permissões por pessoa (Equipe), gastos fixos e variáveis (Financeiro e Vendas), preço por região do rosto (Configurações), anamnese (modelos, ficha e impressão A4) e o item "Anamneses" da navegação; ela não altera as seções anteriores.

Base: [painel-administrativo.md](painel-administrativo.md) (seções 3.3, 4.1, 5, 6, 9 e 10 e a
etapa 4 da 13), [design-system.md](design-system.md),
[design-area-do-paciente.md](design-area-do-paciente.md), `frontend/src/styles/tokens.css`,
`frontend/src/styles/glass.css`, `frontend/src/layouts/PatientLayout.css` e a seção 2 do
`.claude/CLAUDE.md`.

Pedido original (2026-11-24): painel profissional, separado do site, "sem cara de projeto
amador", para a proprietária (que usa muito no celular) e para a recepção. Indicadores fáceis de
entender: "bota só o necessário".

Convenções: **P** = proprietária, **R** = recepção. Todos os textos de tela são proposta; o
content-writer pode revisar sem mudar o desenho.

> **Atualização de 2026-11-29 (a mais nova do documento): a pele "vidro" da seção 0 substitui a de
> 2026-11-27.** O visual passa a ser o do "glass workspace" de
> `inspiracao/prompt-painel-administrativo.txt`, com a paleta da marca. As seções antigas
> abaixo **ficam como histórico** e cada uma leva a marca "Substituída em 2026-11-29" quando a
> seção 0 a revoga. Continuam valendo, sem mudança: o conteúdo, a ordem das informações, os
> textos, as permissões, os estados e o comportamento de cada tela (seções 6 e 7 na parte
> funcional, 14.1 a 14.4 e 14.7 a 14.16), e a lógica dos gráficos de Vendas (escala, eixos,
> interação, tabela).

---

## 0. Pele "vidro" — 2026-11-29, substitui a de 2026-11-27

**Implementada em 2026-11-30.** O frontend-developer aplicou a seção em `admin/` e o code-reviewer
revisou, sem bloqueador. As correções da revisão também entraram. Os desvios e o que foi conferido
estão em 0.17, e as decisões D1 a D10 em 0.18. Pedido do usuário: "Faça o painel administrativo ficar igual ao
`prompt-painel-administrativo.txt`. [...] só o mesmo design, sem mudar o que tem no painel. Apenas
adeque o painel a esse novo design." A referência é o componente React `adjustable-glass-dashboard`
(CSS completo na string `styles`, linhas 1139 a 2584 do arquivo) e o `demo.tsx` com a `warmPalette`.

**Substituídas por esta seção** (continuam no documento só como histórico): 1.1 e 1.2 (o que o painel
herda do site), 2 (superfícies escuras), 3.1 e 3.3 (tokens de vidro e do layout), 4 (tipografia), 5.1 a
5.3 (grade e navegação), 6.0 a 6.16 **na parte visual** (a parte de comportamento fica), 7.1 e 7.2 (só
o fundo e o cartão), 9 (movimento), 10 (contraste), 13 (mapa) e, em 14, as cores, os traços e o
estilo dos gráficos (14.5, 14.6, 14.9 e 14.11 na parte visual).

### 0.1 Direção em seis linhas

1. **A referência, no visual, à risca.** Barra de topo de vidro arredondada com a marca à esquerda e
   as ações à direita; trilho de ícones à esquerda no desktop; uma área principal grande de vidro com
   cabeçalho (linha pequena + título grande, fino, com tracking negativo); painéis internos com borda de
   luz em cima e sombra suave; dock em pílula no desktop e barra segmentada no celular; controle
   segmentado, lista com ícone em quadrado arredondado, trilha de progresso, estado vazio com ícone,
   toast, gráfico de linha com área em degradê e grade tracejada. Medidas, raios, tamanhos e pontos de
   quebra (1550, 1050 e 700 px) são os da referência (exceções numeradas em 0.14 e 0.18).
2. **Uma só aparência, clara e quente.** Sem alternância de tema. O vidro é branco-marfim sobre um
   fundo de luz âmbar e champagne, como o da referência sobre a foto do ambiente.
3. **Mocha sustenta; âmbar e champagne acentuam.** Mocha `#5B4632` é a tinta secundária, o quadrado da
   marca, o botão principal e o toast. O âmbar, escurecido para passar nos contrastes, é o acento
   (`--gw-accent`). Champagne é a luz do fundo e o recheio dos quadradinhos de ícone. Verde
   `#2ecc71` e cinza `#808080` ficam só para estados de horário da agenda (0.10, E).
4. **O desfoque fica onde há o que desfocar.** Medido: com o fundo em CSS, tirar o `blur` das áreas
   grandes muda no máximo 3/255 por pixel (0.5). Só o dock e a barra do dia da Agenda no celular
   desfocam; o resto é cor translúcida com a mesma borda de luz.
5. **Nada que só a referência tem.** Fora: "Adjust glass" (sliders e predefinições), alternância de
   tema, sino, "Export CSV", metas e poupança, busca de transações, nota de rodapé (0.3).
6. **Só a aparência muda.** Os elementos, os textos, a ordem e as permissões das telas ficam como estão
   (0.12). O que a referência traz de estilo (botão de ação, segmento, lista, vazio, toast, avatar) é
   aplicado ao que **já existe**.

**Crítica do plano (o que revisei).**

- *Risco: vidro claro sobre fundo claro some.* A diferença de luminância entre o vidro e o fundo é de
  1,2 a 1,5 : 1 (medido no protótipo). É o que a referência faz: quem separa as camadas são a borda de
  luz no topo, a sombra suave e o escalonamento de opacidade (principal 30%, painel 31% dentro dele). O
  fundo tem 4 manchas de luz para as camadas terem onde "pegar". Não aumentei a opacidade nem pus
  borda de 1 px nos painéis (a referência não tem); a borda aparece só nos modos de contraste (0.14).
- *Risco: kit de cartões idênticos.* A hierarquia é por material, não por cartão: **principal** (vidro,
  raio 27) > **painel** (cor translúcida, raio 17) > **linha** (mesma receita, raio 15, sem sombra) >
  **peça interna** (quadrado de ícone, raio 10).
- *Risco: os números de contraste da referência não valem com a paleta da marca.* A referência usa
  `--gw-line` a 35% e um verde escuro como acento. O acento âmbar da marca, cru, mede 2,0 a 2,3 : 1 sobre
  o vidro; a borda de campo da referência mede cerca de 1,4 : 1. Por isso há dois acentos
  (gráfico e texto) e uma borda de campo própria (0.6 e 0.15).
- *Cortei:* a foto de fundo, o GSAP (a entrada dos painéis é CSS puro), o `light-dark()` e o
  `data-theme`, a nota de rodapé, o painel de notificações e o `Material`.

### 0.2 O que a referência traz e fica de fora (e por quê)

| Da referência | Decisão | Por quê |
| --- | --- | --- |
| Painel "Adjust glass" (sliders, predefinições, amostra, tom do vidro) e `onGlassChange` | **Fora** | Recurso novo. Os valores ficam fixos nos padrões: blur 22, opacidade 0,3, saturação 1,2, borda 0,6 |
| Alternância claro/escuro (`Sun`/`Moon`, `data-theme`, `light-dark()`) | **Fora** | Uma só aparência (pedido) |
| Sino de notificações e o painel "You're all caught up" | **Fora** | O painel não tem notificações. O contador de pendências já existe (0.9) |
| "Export CSV" | **Fora** | Não existe no painel |
| Metas e poupança (visão Savings, órbita, trilhas de meta, nota) | **Fora** | Não existem. A **trilha de progresso** é reaproveitada só no `StepProgress` e nas barras dos gráficos |
| Busca de transações (`.gw-search` como busca) | **Fora como busca**; o **estilo** vira o do campo de texto (0.10, C) | Não há busca nova |
| Nota de rodapé (`gw-footer`, "All figures are sample data"), `periodLabel`, saldo e conta (`gw-balance`, `gw-account`) | **Fora** (conteúdo de demonstração) | O painel tem o conteúdo dele |
| Foto de fundo de CDN de terceiro, `backgroundImage`, `onError` | **Fora** | Sem foto nem link externo (0.4) |
| GSAP e `@gsap/react` | **Fora** | A entrada dos painéis é `@keyframes` (0.13). Nenhuma dependência nova |
| shadcn, Tailwind, TypeScript, `"use client"` | **Fora** | A stack do projeto é React + JavaScript + CSS puro |
| Troca de visão por estado (`view`) | **Fora** | O painel navega por rotas (React Router) |

### 0.3 O que não muda

Elementos, textos, ordem das informações, rotas, permissões (o menu continua filtrado por permissão, a
API continua sendo a fonte), estados e o comportamento de cada componente: spec 6 e 7 nas partes
funcionais, 14.1 a 14.4 e 14.7 a 14.16. Os destinos de navegação são os mesmos 11 mais "Minha conta",
por perfil (0.9).

### 0.4 Fundo

**Decisão: fundo em CSS (degradês quentes da marca), sem imagem.**

Por quê:

- A referência usa uma **foto de ambiente** de um CDN de terceiro: não pode, nem como foto nem como
  link externo.
- As únicas imagens autorizadas do projeto são as fotos da Brunna (`frontend/public/images/login`,
  `agendamento`). Usá-las desfocadas atrás de dados de pacientes põe o rosto dela sob a agenda e custa
  de 30 a 120 KB por tela. Não há foto neutra de ambiente no repositório.
- O vidro precisa de variação de luz atrás: 4 manchas de luz dão isso, sem peso e sem rede.

**Fundo do root (`.admin-layout`; no login, `.auth-shell` com as 3 primeiras manchas):**

```css
background-color: var(--gw-background); /* champagne 78% + mocha 22% = #D2B988 */
background-image:
  linear-gradient(var(--gw-shade), var(--gw-shade)),                       /* o `.gw-room-shade`: marfim 10% */
  radial-gradient(38% 52% at 30% 24%, color-mix(in srgb, var(--color-amber) 30%, transparent), transparent 70%),
  radial-gradient(34% 46% at 82% 10%, color-mix(in srgb, var(--color-gold-light) 55%, transparent), transparent 70%),
  radial-gradient(40% 46% at 62% 86%, color-mix(in srgb, var(--color-amber) 20%, transparent), transparent 70%),
  radial-gradient(34% 40% at 6% 100%, color-mix(in srgb, var(--color-champagne-100) 45%, transparent), transparent 70%);
background-repeat: no-repeat;
```

As posições são as 4 manchas do fundo atual (`layout.css`), com as cores trocadas. Estático, sem
animação e **sem** `background-attachment: fixed` (instável e caro no iOS): em páginas altas as manchas
esticam com a altura. Cores medidas por pixel no protótipo (1440 x 900): canto `#D6C092`, vidro no centro
da mancha âmbar `#E6C794`, painel `#EDDDB8`, dock `#F9ECD0`. O pior caso usado na tabela de contraste
(0.15) é mais escuro que o medido (`#E3C38F`), para ter folga.

> Atualização de 2026-12-07: o fundo do claro ganhou feixes de luz, lavagem vertical e manchas mais fortes (17.12); o
> bloco acima descreve a versão anterior.

`html { background-color }` usa a mesma cor de `--gw-background` (a área de rolagem elástica do iOS
mostra essa cor). `<meta name="color-scheme" content="light">`, `theme-color` e o
`background_color`/`theme_color` do manifesto passam a `#D6C092` (era `#1a120b`): a abertura do app
instalado não pode piscar escuro.

### 0.5 Regra do vidro

**Material (fixo, os padrões da referência):** blur 22 px, opacidade 0,3, saturação 1,2, luz de borda
0,6, tom `--gw-tint` (champagne) em 12% por cima. Não há controle para mudar. **Receita** (a do
`.gw-glass` da referência, linhas 1386 a 1418):

```css
background-color: color-mix(in srgb, var(--gw-surface) calc(var(--gw-opacity) * 100%), transparent);
background-image: linear-gradient(color-mix(in srgb, var(--gw-tint) 12%, transparent),
                                  color-mix(in srgb, var(--gw-tint) 12%, transparent)); /* o `::before` da referência */
box-shadow:
  inset 0 1px 0 color-mix(in srgb, var(--gw-highlight) calc(var(--gw-edge) * 100%), transparent),
  inset 0 0 0 1px color-mix(in srgb, var(--gw-highlight) calc(var(--gw-edge) * 34%), transparent),
  0 20px 52px -25px var(--gw-shadow);
```

**Camadas (e os seletores de `styles/glass.css`, que continua existindo com a mesma ideia de listas):**

| Camada | Referência | Receita | Raio | Entra |
| --- | --- | --- | --- | --- |
| **Vidro** (casca) | `.gw-glass` | a receita acima | topbar 20, trilho 27, principal 27, dock 30 | `.topbar`, `.rail`, `.admin-layout__main`, `.dock` (e o cartão do login e do Primeiro acesso) |
| **Painel** | `.gw-panel` | `background: color-mix(in srgb, var(--gw-panel) calc((0.16 + var(--gw-opacity) * 0.5) * 100%), transparent)` (31%); `box-shadow: inset 0 1px 0 color-mix(in srgb, var(--gw-highlight) calc(var(--gw-edge) * 75%), transparent), 0 8px 22px -20px var(--gw-panel-shadow)`; **sem borda** | 17 (15 até 700) | lista 1 de hoje: `.indicator-card`, `.sales-chart`, `.account-section`, `.day-agenda-card`, `.day-table__table`, `.entries-list__table`, `.audit-list__table`, `.services-list__table` |
| **Linha** | `.gw-panel` sem sombra | a mesma cor do painel, só a luz de borda, sem sombra e sem borda | 15 | lista 2 de hoje: `.appointment-row__button`, `.request-card`, `.stock-row`, `.staff-card`, `.day-hours-card`, `.entries-list__row`, `.audit-list__row`, `.services-list__row`, `.finance-page__missing-item` e os `__skeleton` |
| **Peça interna** | `.gw-transaction-icon`, `.gw-account-icon` | `background-color: var(--gw-icon-surface)` | 10 | lista 3 de hoje: `.day-agenda-card__item`, `.blocks-page__conflict`, `.recovery-codes__code`, e o quadrado de ícone das linhas (0.10, A, F) |

Os 3 `@media` de acessibilidade da `glass.css` atual continuam, com valores novos (0.14).

**Onde há `backdrop-filter` (e onde não há).** Medido no protótipo (CSS da referência com a paleta da
marca e o fundo em CSS, 1440 x 900, Edge): com `backdrop-filter: saturate(1.2)` no lugar do
`blur(22px) saturate(1.2)` na barra de topo, no trilho e na área principal, **a diferença máxima é 3/255 e
nenhum pixel passa de 2/255**: o desfoque não muda nada visível, porque atrás só há degradê suave.
Sem nenhum `backdrop-filter` (também sem a saturação), a diferença **mediana é 5/255** (p95 8/255,
p99 14/255), só de tom. Então:

| Peça | Desfoque | Motivo |
| --- | --- | --- |
| Barra de topo, trilho, **área principal** | **Nenhum** (cor translúcida + borda de luz + sombra) | Atrás só há o fundo estático. Eram 3 camadas grandes de GPU, sendo uma a página inteira |
| Painéis, linhas, peças internas | Nenhum (como na referência) | |
| **Dock** (desktop, `sticky` sobre o conteúdo que rola) | `blur(var(--gw-dock-blur))` 20 px (o que a referência põe no dock) e `saturate(var(--gw-saturation))` | Há texto passando por baixo |
| **Barra do dia da Agenda** (`.agenda-page__nav`, `sticky`, menos de 1024 px) | `blur(var(--gw-blur))` e `saturate`, sobre `--gw-mobile-dock` | Cobre a lista que rola |
| Barra segmentada do celular | Nenhum (fica no fluxo, sobre o vidro da área principal; não rola por cima de nada) | |
| Folhas, diálogos | Nenhum | O fundo é marfim a 94%: o desfoque não apareceria |
| Toast e faixa "Sem conexão" | Nenhum (cor cheia de marca) | |
| Cartão de Entrar e de Primeiro acesso | Nenhum (era 24 px) | Atrás só há as manchas |

No máximo **dois** elementos desfocados por tela, nunca os dois grandes ao mesmo tempo. No celular
(até 700 px), `--gw-blur` e `--gw-dock-blur` caem para 16 px (a regra do projeto: `--glass-blur`
mobile) e a saturação só existe nesses dois elementos. A "saturação 1,2" e o "blur 22" ficam como
tokens fixos e valem onde há filtro; onde não há, a diferença medida é a de cima. Dúvida D4.

**Sem `backdrop-filter`:** `@supports not (backdrop-filter: blur(1px)) { .dock, .agenda-page__nav,
.sheet, .modal-dialog { background: var(--gw-fallback) } }` (champagne-100 opaco). Os painéis e a
casca continuam translúcidos (não dependiam do filtro). A referência põe o fallback em todo `.gw-glass`
e `.gw-panel` porque o vidro dela fica sobre uma foto; aqui não faz falta. `prefers-reduced-transparency:
reduce`: tudo opaco (0.14).

### 0.6 Tokens

**Arquivo e lugar exatos.** `admin/src/styles/tokens.css`:

1. **Valores novos no primeiro bloco `:root`** (tokens só do painel; não existem no site): os 8
   `--chart-*` (valores em 0.11), os 3 `--status-*` e o `--scrim`. Não mudam de nome nem de lugar; a
   regra "sem hex" de `chartTokens.test.js` continua valendo (só `var()` e `color-mix`).
2. **Bloco novo `[data-surface='glass']`**, dentro de `@layer tokens`, **no fim do arquivo, depois do
   bloco `[data-surface='work'], [data-surface='nav'], [data-surface='brand']`** (o bloco antigo **não
   é tocado**). Contém os `--gw-*`, os nomes semânticos que os componentes já leem (`--surface`,
   `--text`...) e `color-scheme: light`. Depois dele, três `@media` curtos com os tokens de geometria
   (0.8).

**Por que `tokens.test.js` continua verde sem editar:** (a) ele só compara nomes do primeiro `:root` que
existem nos dois arquivos, e nenhum `--gw-*` existe no site; (b) a regra "só hex que existe no site"
passa, porque o bloco novo só usa `var()` e `color-mix` de tokens da marca (zero hex); (c) o teste das
superfícies lê os blocos cujo seletor contém `[data-surface='work']`, e o novo se chama `glass`; (d) o
bloco `@media (max-width: 47.9375rem) { :root {...} }` do desfoque do site não é tocado. **Efeito
colateral:** o bloco `work/nav/brand` (escuro) e o `--glass-*`, `--gradient-day`, `--color-gold*` e
`--font-display/--font-body` copiados ficam no arquivo **sem uso**, só para o teste. Relato em vez de
decidir: apagar tudo isso exige mexer no teste (dúvida D10).

```css
@layer tokens {
  /* … bloco :root e bloco work/nav/brand como estão … */

  /* Pele "vidro" (docs/design-painel-administrativo.md, seção 0). Só o painel; claro, uma só aparência. */
  [data-surface='glass'] {
    /* Material: fixo, os padrões da referência (não há controle para mudar) */
    --gw-blur: 22px;
    --gw-dock-blur: 20px;
    --gw-opacity: 0.3;
    --gw-saturation: 1.2;
    --gw-edge: 0.6;
    --gw-tint: var(--color-champagne);

    /* Tinta e acento */
    --gw-ink: var(--color-espresso-900);
    --gw-muted: var(--color-mocha);
    --gw-accent: color-mix(in srgb, var(--color-amber) 68%, var(--color-espresso-900)); /* gráfico, barra, foco de dado: #905821 */
    --gw-accent-ink: color-mix(in srgb, var(--color-amber) 50%, var(--color-espresso-900)); /* texto e foco: #71461C */
    --gw-line: color-mix(in srgb, var(--color-mocha) 24%, transparent);        /* filete decorativo e trilha */
    --gw-line-strong: color-mix(in srgb, var(--color-mocha) 80%, transparent); /* borda que identifica um controle */

    /* Fundo e superfícies */
    --gw-background: color-mix(in srgb, var(--color-champagne) 78%, var(--color-mocha));
    --gw-shade: color-mix(in srgb, var(--color-ivory) 10%, transparent);
    --gw-surface: var(--color-ivory);
    --gw-panel: var(--color-ivory);
    --gw-fallback: var(--color-champagne-100);
    --gw-highlight: var(--color-ivory);
    --gw-strong-edge: color-mix(in srgb, var(--color-ivory) 60%, transparent);
    --gw-popover: color-mix(in srgb, var(--color-ivory) 94%, transparent);

    /* Marca */
    --gw-brand: var(--color-mocha);
    --gw-brand-ink: var(--color-ivory);
    --gw-button: var(--color-mocha);
    --gw-button-ink: var(--color-ivory);
    --gw-toast: var(--color-mocha);
    --gw-toast-ink: var(--color-ivory);
    --gw-avatar: var(--color-champagne-100);

    /* Peças */
    --gw-rail-active: color-mix(in srgb, var(--color-ivory) 75%, transparent);
    --gw-dock: color-mix(in srgb, var(--color-ivory) 70%, transparent);
    --gw-dock-active: var(--color-ivory);
    --gw-dock-ink: var(--color-espresso-900);
    --gw-mobile-dock: color-mix(in srgb, var(--color-ivory) 55%, transparent);
    --gw-segment: color-mix(in srgb, var(--color-mocha) 10%, transparent);
    --gw-segment-active: color-mix(in srgb, var(--color-ivory) 88%, transparent);
    --gw-icon-surface: color-mix(in srgb, var(--color-champagne) 45%, transparent);
    --gw-positive-surface: color-mix(in srgb, var(--gw-accent) 15%, var(--color-ivory));
    --gw-income-surface: color-mix(in srgb, var(--gw-accent) 15%, transparent);
    --gw-search: color-mix(in srgb, var(--color-ivory) 45%, transparent);
    --gw-pending: var(--gw-muted);
    --gw-hover: color-mix(in srgb, var(--color-mocha) 9%, transparent);
    --gw-dock-hover: color-mix(in srgb, var(--color-mocha) 10%, transparent);
    --gw-control-hover: color-mix(in srgb, var(--color-mocha) 12%, transparent);
    --gw-selection: color-mix(in srgb, var(--gw-accent) 35%, transparent);
    --gw-scrollbar: var(--gw-muted);

    /* Sombras (as proporções da referência, com o café no lugar do verde) */
    --gw-shadow: color-mix(in srgb, var(--color-espresso-900) 18%, transparent);
    --gw-panel-shadow: color-mix(in srgb, var(--color-espresso-900) 16%, transparent);
    --gw-soft-shadow: color-mix(in srgb, var(--color-espresso-900) 7%, transparent);
    --gw-segment-shadow: color-mix(in srgb, var(--color-espresso-900) 6%, transparent);
    --gw-dock-shadow: color-mix(in srgb, var(--color-espresso-900) 7%, transparent);
    --gw-popover-shadow: color-mix(in srgb, var(--color-espresso-900) 20%, transparent);
    --gw-toast-shadow: color-mix(in srgb, var(--color-espresso-900) 13%, transparent);

    /* Tipografia (0.7) */
    --gw-font: 'Segoe UI', system-ui, Arial, sans-serif;
    --gw-text-micro: 0.6875rem;  /* 11 px */
    --gw-text-sm: 0.75rem;       /* 12 px */
    --gw-text-md: 0.8125rem;     /* 13 px */
    --gw-text-base: 0.875rem;    /* 14 px */
    --gw-text-field: 1rem;       /* 16 px: campo em toque, evita o zoom do iOS */
    --gw-text-title: clamp(1.4375rem, 2.3vw, 1.9375rem); /* 23 a 31 px */
    --gw-text-display: clamp(1.75rem, 9cqi, 2.6875rem);  /* número do cartão: 28 a 43 px */
    --gw-tracking: -0.012em;
    --gw-ease: cubic-bezier(0.215, 0.61, 0.355, 1);      /* o `power3.out` da referência */

    /* Nomes semânticos que os componentes já leem: a pele nova entra sem editar cada `var()` */
    --surface: var(--gw-background);
    --text: var(--gw-ink);
    --text-muted: var(--gw-muted);
    --heading: var(--gw-ink);
    --accent: var(--gw-accent-ink);
    --alert: color-mix(in srgb, var(--color-amber) 45%, var(--color-espresso-900)); /* #68401A */
    --border: var(--gw-line);
    --border-strong: var(--gw-line-strong);
    --border-field: var(--gw-line-strong);
    --border-field-hover: var(--color-mocha);
    --focus-ring: var(--gw-accent-ink);
    --button-ink: var(--gw-button-ink);

    color-scheme: light;
  }
}
```

Na `:root` (primeiro bloco), valores novos (todos `var()` e `color-mix`, nenhum hex):

```css
--chart-revenue: var(--color-mocha);
--chart-expense: var(--color-espresso-900);
--chart-profit: color-mix(in srgb, var(--color-amber) 68%, var(--color-espresso-900));
--chart-profit-wash: color-mix(in srgb, var(--chart-profit) 23%, transparent); /* topo do degradê; embaixo, transparente */
--chart-grid: color-mix(in srgb, var(--color-espresso-900) 11%, transparent);
--chart-baseline: color-mix(in srgb, var(--color-mocha) 85%, transparent);
--chart-band: color-mix(in srgb, var(--color-mocha) 8%, transparent);
--chart-ring: var(--color-ivory);
--status-pending: color-mix(in srgb, var(--color-amber) 68%, var(--color-espresso-900));
--status-confirmed: color-mix(in srgb, var(--color-emerald) 55%, var(--color-espresso-900)); /* só "Confirmada" */
--status-inactive: color-mix(in srgb, var(--color-gray) 70%, var(--color-espresso-900));   /* só agenda: cancelada, recusada, bloqueio */
--scrim: color-mix(in srgb, var(--color-espresso-900) 42%, transparent);
```

(Os tokens `--chart-*` e `--status-*` ficam no `:root` porque `chartTokens.test.js` exige; por isso não
referenciam `--gw-*`, que só existe dentro de `[data-surface='glass']`: repetem a fórmula do acento.)

**Equivalência com a referência** (o `--gw-*` que a referência define e o que ele vira; os que somem estão
em 0.2):

| Referência | No painel | | Referência | No painel |
| --- | --- | --- | --- | --- |
| `--gw-ink` | espresso-900 | | `--gw-dock` | marfim 70% |
| `--gw-muted` | mocha | | `--gw-dock-active` / `-ink` | marfim / espresso-900 |
| `--gw-accent` | âmbar 68% + espresso (gráfico); `--gw-accent-ink`: 50% (texto) | | `--gw-button` / `-ink` | mocha / marfim |
| `--gw-line` | mocha 24% (+ `--gw-line-strong` 80%, novo) | | `--gw-search` | marfim 45% (vira o fundo do campo) |
| `--gw-background` | champagne 78% + mocha 22% | | `--gw-popover` | marfim 94% |
| `--gw-shade` | marfim 10% | | `--gw-fallback` | champagne-100 |
| `--gw-surface`, `--gw-panel` | marfim | | `--gw-mobile-dock` | marfim 55% |
| `--gw-brand` / `-ink` | mocha / marfim | | `--gw-toast` / `-ink` | mocha / marfim |
| `--gw-avatar` | champagne-100 | | `--gw-pending` | mocha |
| `--gw-rail-active` | marfim 75% | | `--gw-segment` / `-active` | mocha 10% / marfim 88% |
| `--gw-positive-surface` | acento 15% sobre marfim | | `--gw-hover`, `-dock-hover`, `-control-hover` | mocha 9%, 10%, 12% (a referência clareia sobre foto escura; aqui escurece sobre vidro claro) |
| `--gw-transaction-surface`, `--gw-goal-surface`, `--gw-account-surface` | um só: `--gw-icon-surface`, champagne 45% | | sombras (`shadow`, `panel-shadow`, `soft-shadow`, `segment-shadow`, `dock-shadow`, `popover-shadow`, `toast-shadow`) | espresso 18, 16, 7, 6, 7, 20, 13% (os mesmos %) |
| `--gw-highlight`, `--gw-strong-edge` | marfim, marfim 60% | | `--gw-selection`, `--gw-scrollbar` | acento 35%, mocha |

Sem equivalente por não haver o recurso: `--gw-account-action`, `--gw-savings-orb`, `--gw-sample-shadow`,
`--gw-notification`, `--gw-soft-edge` (era do painel "Adjust glass").

### 0.7 Tipografia

Segue a referência: **sans do sistema**, 14 px / 1,5, `letter-spacing: -0.012em`, algarismos tabulares em
tudo (`font-variant-numeric: tabular-nums` no `body`).

- `--gw-font`: `'Segoe UI', system-ui, Arial, sans-serif`. A referência pede `"Segoe UI", Arial`; o
  `system-ui` entra antes do Arial para Mac, iPhone e Android caírem na fonte do sistema deles (a
  referência cairia no Arial). No Windows é exatamente a da referência.
- Título da tela (`h1`): `--gw-text-title` (23 a 31 px), peso 500, `letter-spacing: -0.035em`, `line-height:
  1,18`; até 700 px: 25 px, `max-width: 290px`, `line-height: 1,12`. Cor `--gw-ink`. Não é mais Bodoni,
  nem champagne.
- Linha pequena acima do título (`.gw-greeting`): 13 px, `--gw-muted`, `margin-bottom: 5px`; até 700 px, 12 px.
- Título de painel e de seção (`h2`): 14 px, peso 600, `-0.02em`, `--gw-ink`. Rótulo do painel (a linha
  acima do número): 12 px `--gw-muted`. Contagem ao lado do título ("(3)"): 12 px `--gw-muted`, 6 px de
  margem.
- Número grande do cartão (`IndicatorCard`, `.gw-balance-value`): `--gw-text-display` (28 a 43 px; a
  referência: 29 a 43), peso 500, `-0.04em`, `line-height: 1,25`, `white-space: nowrap`. Até 1050 px o teto
  cai para 32 px; até 700 px, o piso vai a 39 px na referência: **aqui o `cqi` (a largura do cartão) manda** e
  o maior valor esperado ("R$ 999.999,99") tem de caber; o piso é 28 px.
- Linhas de lista e tabela: nome e valor 13 px, peso 500; apoio 12 px `--gw-muted`; rótulos de coluna 12
  px `--gw-muted`, peso 500.
- Botão, dock, aba, segmento, chip: 12 px, peso 500 (aba ativa e dock ativo, 600).
- Campo: 14 px (16 px com ponteiro grosso ou até 1050 px, para o iOS não dar zoom). Referência: 11 px.
- Texto muito pequeno (`--gw-text-micro`, 11 px): só rótulo de eixo e legenda de gráfico, nota de rodapé
  de gráfico, rótulo de aba empilhada (menos de 480 px).

**Correção em relação à referência: piso de 11 px.** A referência usa 8, 9 e 10 px (eixo do gráfico,
status, rodapé, aba do celular). Todo texto abaixo de 11 px sobe para 11 px; os de 11 px que carregam
informação (nome, valor, status, botão) sobem para 12 ou 13 px. É a única mudança de tamanho. O painel
fica **mais denso e com letra menor que o de hoje** (hoje: 15 a 17 px nas listas e campos; a seção 4
antiga: eixo em 13 px "nunca menor"). Como tudo lê `--gw-text-*`, subir um degrau é uma troca de token.
Dúvida D5.

**Mapa dos tamanhos antigos:** `--text-xs` (13) vira `--gw-text-sm` (12); `--text-sm` (15) vira
`--gw-text-md` (13); `--text-md` (17) vira `--gw-text-base` (14) e, em campo, `--gw-text-field`;
`--text-lg` e `--text-xl` (títulos Bodoni) viram o `h2` de 14 px ou o título de 0.7.
`--text-page-title` e `--tracking-label` (caixa alta espaçada dos botões) deixam de ser usados: **os
botões passam a ser em caixa baixa**, como o da referência.

**As fontes Bodoni e Montserrat saem.**

- Quem usava: `base.css` (`h1`, `h2` em Bodoni; `body` em Montserrat), `font-family: var(--font-body)`
  em 7 CSS de componentes (`ChartGrid`, `DayHoursCard`, `IndicatorCard` (2 vezes), `ServicesList`,
  `StaffCard`, `StockRow`), `fonts.css` e `utils/measureText.js` (`AXIS_FONT`).
- Depois do passe nada usa `--font-display` nem `--font-body`; os dois tokens ficam em `tokens.css`
  porque são copiados do site (o teste de igualdade exige), sem uso.
- **Dá para remover** `@fontsource-variable/bodoni-moda` e `@fontsource-variable/montserrat` do
  `admin/package.json`, apagar `styles/fonts.css` e o `@import './fonts.css'` de `index.css`. Peso que
  sai do build: 46,3 KB + 38,0 KB de `woff2` (84 KB) e duas requisições de fonte; as fontes do sistema não
  custam nada. Ordem: trocar os usos primeiro, `grep -rn "font-body\|font-display\|Bodoni\|Montserrat"
  admin/src` sem resultado, depois remover os pacotes.
- `AXIS_FONT` passa a `400 11px 'Segoe UI', system-ui, Arial, sans-serif` (a mesma de `.chart-axis__label`).
  Com fonte do sistema não há fonte web para esperar: `useFontsReady` fica sem função (resolve na hora);
  pode sair com o teste dele, ou ficar sem custo.
- A marca fica no ícone: **o emblema da clínica** (`admin/src/assets/brand/emblem.webp`, dourado sobre
  transparente) no lugar do `Layers`, dentro do quadrado de 29 px (0.8); **"Brilhant Clinic"** no lugar de
  "Workspace" e **"Painel administrativo"** no lugar de "Personal workspace" (`content/app.js`: duas chaves novas,
  `brandName` e `brandSubtitle`; `name`, "Painel Brilhant Clinic", continua no título da aba, no login e no
  manifesto).

### 0.8 Casca: barra de topo, trilho, área principal, dock e barra do celular

**Estrutura** (`AdminLayout.jsx`; a grade está em `styles/layout.css`):

```
.admin-layout  (root: fundo de 0.4, padding de 0.8)                          data-surface="glass"
 ├─ a.skip-link, ConnectionNotice, <output> (anúncio)                          (como hoje)
 └─ .workspace  (largura: min(var(--content-max) = 80rem, 100%), margin: auto)
     ├─ header.topbar  (vidro)
     └─ .workspace__stage  (flex, gap 16 px, align-items: flex-start)
         ├─ nav.rail  (vidro; só a partir de 1051 px)
         └─ main#conteudo.admin-layout__main  (vidro)
             ├─ nav.dock--segmented  (só até 700 px; 1º filho)
             ├─ WelcomeNotice, Notice de falha ao sair, <Outlet/>
             └─ nav.dock  (só a partir de 701 px; último filho, sticky)
```

Só uma estrutura de cada existe no documento (nada de `display: none` duplicando navegação): o
layout escolhe por `useMediaQuery` com **três** consultas, em `rem` (1050 / 16 = 65,625):
`railVisible = (min-width: 65.6875rem)` (≥ 1051 px), `dockVisible = (min-width: 43.8125rem)` (≥ 701 px) e,
por exclusão, a barra segmentada (≤ 700 px). **Sem `overflow: hidden` no root** (a referência tem): ele
quebra o `position: sticky` do trilho e do dock; use `overflow-x: clip`.

**Medidas por ponto de quebra** (todas da referência, exceto onde marcado):

| Peça | ≥ 1551 px | 1051 a 1550 | 701 a 1050 | ≤ 700 |
| --- | --- | --- | --- | --- |
| Padding do root (topo / lados / base) | 65 / 28 / 32 | 38 / 28 / 32 | 24 / 18 / 24 | 12 / 10 / 24 |
| Barra de topo: altura, raio, padding lateral, margem inferior | 62, 20, 20, 18 | = | = | 56, 17, 12, 12 |
| Marca: quadrado, raio, nome, filete + "Painel administrativo" | 29, 9, 14 px 600, sim | = | 29, 9, 14 px 600, **não** | 25, 9, 12 px 600, não |
| Ações (à direita) | "Sair" + avatar, gap 10 | = | = | só "Sair", gap 3 |
| Trilho | 54 x auto, raio 27, padding 8 / 5, gap 6, margem-topo 50, `sticky` | = | **não existe** | não |
| Área principal: raio, padding (topo / lados / base) | 27, 36 / 30 / 19 | 27, 30 / 30 / 19 | 27, 25 / 23 / 19 | 20, 23 / 15 / 23 |
| Painel: raio, padding | 17, 25 | 17, 21 | 17, 18 | 15, 18 |
| Espaço entre painéis | 16 | 16 | 16 | 12 |
| Cabeçalho da tela: margem inferior | 28 | 28 | 28 | 20 |
| Dock | sim (4 destinos) | sim (4) | sim (4 + "Mais") | **não** |
| Barra segmentada | não | não | não | sim (4 + "Mais") |

Diferenças deliberadas em relação aos números da referência: o trilho tem 54 px (e não 50) para os
botões terem **44 x 44 px** (a referência tem 40); o `padding-bottom` da área principal é 19 px (e não 98
nem 92) **porque o dock deixa de ser `absolute` e entra no fluxo como `sticky` embaixo** (0.9).

**Por largura de tela** (conferir 320, 390, 768, 1024, 1440 e 1600):

| Tela | Faixa | Largura do `.workspace` | Largura útil do conteúdo (dentro do padding da área principal) | O que aparece |
| --- | --- | --- | --- | --- |
| **320** | ≤ 700 | 300 | 270 | Topo de 56 px (emblema 25 px + "Brilhant Clinic" + "Sair"); barra segmentada de 5 colunas **empilhadas** (cada coluna cerca de 52 px: ícone sobre rótulo de 11 px; "Números" cabe, 46 px de texto); sem avatar, sem dock, sem trilho |
| **390** | ≤ 700 | 370 | 340 | O mesmo, colunas de cerca de 66 px |
| **768** | 701–1050 | 732 | 686 | Topo de 62 px com avatar; sem trilho; dock "Agenda, Pedidos, Nova, Números, Mais" no fim (sticky) |
| **1024** | 701–1050 | 988 | 942 | O mesmo, mais largo. A tabela de consultas da Agenda (`useMediaQuery('(min-width: 64rem)')`) já aparece (conteúdo de 942 px; hoje, com a barra de 15 rem, eram 726) |
| **1440** | 1051–1550 | 1280 | 1150 (principal 1210; trilho 54 + espaço 16) | Topo com "Painel administrativo"; trilho com todos os destinos; dock com 4 |
| **1600** | ≥ 1551 | 1280 (centrado, 160 de cada lado) | 1150 | Igual a 1440, com root de 65 px no topo, principal de 36 px no topo e painéis de 25 px |

Os pontos de quebra de **página** continuam os de hoje (`64rem` para tabela x lista, `80rem` para a quinta
coluna da Agenda e para as colunas de Vendas): a largura útil por viewport só cresceu (em 1280, de 976 para
1094 px; em 1024, de 726 para 942), então nenhum desenho de página quebra. Larguras internas dos gráficos
de Vendas (substituem a tabela da 14.3; contas, não medições): 320 → 234 px; 390 → 304 px; 768 → 650 px;
1024 → 906 px (gráficos 1 e 2) e 427 px cada (3 e 4); 1440 → 620 px (1) e 431 px (2), 525 px cada (3 e 4);
1600 → 612, 423 e 517 px. (Conta: largura útil menos 2 x o padding do painel, 18 px até 1050, 21 px de 1051
a 1550 e 25 px de 1551 em diante; espaço de 16 px entre painéis lado a lado.)

### 0.9 Navegação: trilho, dock e barra do celular

**Mapa dos destinos** (as permissões **não mudam**; a lista vem de `allowedDestinations`):

| Perfil | Destinos (ordem de `content/navigation.js`; o traço vertical separa os dois grupos) |
| --- | --- |
| **P** | Agenda, Pedidos, Nova consulta, Bloqueios, Indicadores, Estoque `\|` Vendas, Financeiro, Equipe, Configurações, Auditoria (11), mais Minha conta |
| **R** | Agenda, Pedidos, Nova consulta, Bloqueios, Indicadores, Estoque (6), mais Minha conta |

| Onde | O que mostra | Função |
| --- | --- | --- |
| **Trilho** (≥ 1051 px, ícones) | **Todos** os destinos que a pessoa pode ver, nos mesmos dois grupos da barra lateral (um filete `--gw-line` de 24 px entre eles), 6 itens para R e 11 para P. Sem "Minha conta" (é o avatar da barra de topo) | O **mapa completo**. 11 x 44 + 10 x 6 + 16 = 560 px de altura para P: cabe em 1051 x 650; se a tela for mais baixa, `max-height: calc(100svh - 32px)` e rolagem por dentro |
| **Dock** (≥ 701 px, rótulos) | Os 4 destinos que têm `tab` (Agenda, Pedidos, **Nova**, **Números**) e, **só de 701 a 1050 px**, o botão "Mais" | Os **atalhos**: a mesma lista de abas de hoje, com o nome curto. Em ≥ 1051 o trilho já tem tudo e o dock fica com 4 itens, como o da referência |
| **Barra do celular** (≤ 700 px) | Os mesmos 4 + "Mais" | Igual ao dock |
| **"Mais"** (folha `MoreSheet`, que já existe) | Os destinos sem `tab` + Minha conta + "Sair" | Sem mudança de conteúdo |
| **Avatar** (barra de topo, ≥ 701 px) | Link para "Minha conta" | A inicial do nome (Georgia 600 13 px, como a referência) num círculo de 32 px dentro de um alvo de 44 px; `aria-label="Minha conta"`, `title`, `aria-current="page"` na rota `/conta` (anel de 2 px) |
| **"Sair"** (barra de topo, sempre) | O botão de ação da referência (ícone `LogOut` de 16 px + "Sair", 12 px) | Ocupa o lugar de "Adjust glass". Continua à vista em todas as telas. Ocupado: `LoaderCircle` + "Saindo…", desabilitado |

**Nome e perfil da pessoa** (hoje no rodapé da barra lateral) vão para a **linha pequena acima do
título** (`.gw-greeting`), em todas as telas com `PageHeading`: "Brunna Emanuelly · Proprietária". É
informação que já existe, mudada de lugar (não há texto novo, nem "Bem-vinda de volta"). Sem sessão
(`RouteError`), a linha não aparece. Dúvida D7.

**Marca.** Quadrado de 29 px (25 até 700 px), raio 9, fundo `--gw-brand` (mocha), com o emblema dentro
(`height: 21px; width: auto`, `object-fit: contain`, `alt=""`). Ao lado, "Brilhant Clinic" (14 px 600,
`-0.025em`), filete de 1 x 16 px `--gw-line` e "Painel administrativo" (12 px `--gw-muted`); o filete e a
frase somem até 1050 px. A marca é um **link para a Agenda** (a referência volta à visão inicial).

**Estilo dos itens.**

- *Trilho* (`.gw-rail`): botões redondos de 44 px; ícone de 18 px, traço 1,7; inativo `--gw-muted`; **hover** (só
  `@media (hover: hover)`): fundo `--gw-hover`; **ativo** (`aria-current="page"`): fundo `--gw-rail-active`,
  sombra `0 3px 8px var(--gw-soft-shadow)`, tinta `--gw-ink`, **e um anel interno de 1,5 px
  `--gw-line-strong`** (correção: sem ele o ativo difere do inativo em 1,1 : 1; com o anel, 4,3 : 1). Nome
  acessível: texto oculto dentro do link (e não `aria-label`, para o contador entrar no nome: "Pedidos
  3 pendências") mais `title="Pedidos"`.
- *Dock* (`.gw-dock`): pílula `inline-flex`, gap 3, padding 5, raio 30, fundo `--gw-dock`, `backdrop-filter`
  (0.5). Botões: `min-height: 44px`, padding 0 17, gap 8, raio 24, 12 px; ícone de 16 px; transição de
  `background` e `color` em 0,22 s. Ativo: fundo `--gw-dock-active`, tinta `--gw-dock-ink`, peso 600,
  sombra `0 3px 7px var(--gw-dock-shadow)` e o mesmo anel de 1,5 px `--gw-line-strong`. Hover: `--gw-dock-hover`.
  **Posição:** `position: sticky; bottom: 19px; align-self: center; margin-top: 27px; z-index:
  var(--layer-nav)`, como **último filho** da área principal. É a única diferença de comportamento em
  relação à referência (ela usa `absolute` no fim da área): em tela curta o resultado é o mesmo; em tela
  longa (a Agenda da semana) o dock **flutua** sobre o conteúdo em vez de ficar no fim da página, e quem
  está de 701 a 1050 px (sem trilho) não precisa rolar até o fim para trocar de tela.
- *Barra do celular* (`.dock--segmented`): `width: 100%`, padding 4, raio 12, fundo `--gw-mobile-dock`,
  sem sombra, `margin-bottom: 20px`, **primeiro filho** da área principal (a referência a põe abaixo do
  título; aqui o título é de cada página e o layout não consegue ficar entre ele e o conteúdo: a barra vai
  **acima** do título). Itens `flex: 1`, raio 9, `min-height: 44px`. De 480 a 700 px: ícone (16 px) e
  rótulo (12 px) lado a lado, gap 5. **Abaixo de 480 px: ícone (18 px) sobre rótulo (11 px)**, 5
  colunas iguais (a referência põe lado a lado e estoura a 320 px). Ativo como o do dock.
- **Contador de pendências** (`PendingBadge`, regras da 5.5 intactas: número, "99+", zero some, anúncio só ao
  aumentar): pílula de 18 px de altura, `min-width: 18px`, 11 px 700, **fundo `--gw-accent`, texto
  `--gw-brand-ink`** (marfim, 5,5 : 1; o âmbar cru com espresso mede 2,3 : 1 de contorno), anel de 2 px
  `--gw-highlight` para separar do vidro. No trilho e na barra empilhada fica no canto superior direito
  do ícone; no dock, depois do rótulo.

**Teclado** (como a referência, adaptado a rotas): `Tab` percorre todos os itens (nenhum `tabindex`
negativo); **setas movem o foco** entre os itens da mesma barra, com volta ao fim (módulo, como o
`(i + 1) % 4`), **`Home`** vai ao primeiro e **`End`** ao último. No trilho (vertical): `ArrowUp` e
`ArrowDown`; no dock e na barra do celular: `ArrowLeft` e `ArrowRight`. Incluem o botão "Mais". **Diferença
da referência:** a seta **só move o foco**; `Enter` abre a página (a referência troca a visão na hora, o que
aqui carregaria uma tela a cada seta). `aria-current="page"` vem do `NavLink`; "Mais" leva
`data-current="true"` e o texto oculto de hoje quando a página atual está nele. Rótulos: o trilho é
`<nav aria-label="Principal">` e o dock e a barra do celular, `<nav aria-label="Atalhos">` (texto novo em
`navigationContent`, proposta; duas `nav` na mesma tela precisam de nomes diferentes).

### 0.10 Componentes e estados

Regra única: **todo componente lê só tokens** (`--gw-*` e os nomes semânticos de 0.6); nenhum CSS de
componente escreve cor, raio ou tamanho solto. Todo alvo tem **44 px ou mais** em qualquer largura (a
referência tem vários menores: segmento de 23 px, link de texto sem altura, ícone de 34 px). Foco
(todos): `outline: 2px solid var(--focus-ring); outline-offset: 4px` (a referência: 2 px no acento,
`offset 4`); dentro de peça que corta o anel (item de dock, segmento, campo, linha de tabela),
`outline-offset: -2px` (campo: `-3px`). Estado nunca só por cor: cada linha abaixo diz o outro canal.

**A. Casca** — `AppBar` (vira a barra de topo), `Brand`, `Sidebar` (vira o trilho), `TabBar` (vira o dock e
a barra do celular), `MoreSheet`, `PendingBadge`, `WelcomeNotice`, `ConnectionNotice`, "Pular para o conteúdo".

| Estado | Regra |
| --- | --- |
| Repouso | 0.8 e 0.9. `MoreSheet`: linhas de 52 px no padrão `.gw-transaction` (quadrado de ícone de 34 px, raio 10, `--gw-icon-surface`; rótulo 13 px 500; `ChevronRight` 16 px `--gw-muted`), filete `--gw-line` entre elas |
| Hover (só ponteiro fino) | Fundo `--gw-hover` (trilho e linhas), `--gw-dock-hover` (dock) |
| Foco | Anel de 2 px (acima). "Pular para o conteúdo": fundo `--gw-brand`, texto `--gw-brand-ink`, raio 9 |
| Ativo / atual | `aria-current="page"` + fundo + peso + anel de 1,5 px; "Mais" quando a página atual está nele: o mesmo, mais o texto oculto |
| Carregando | `Sair` ocupado: `LoaderCircle` e "Saindo…", desabilitado, largura reservada |
| Desabilitado | `Sair` e botões da `MoreSheet` com `opacity: 0.5`, `cursor: not-allowed` |
| Erro | Falha ao sair: `Notice error` no topo da área principal (como hoje) |
| `WelcomeNotice` | `Notice` (F) |
| `ConnectionNotice` | **Sem conexão:** faixa arredondada no topo do root (raio 14, margem inferior 12, `position: sticky; top: 12px`), fundo `--gw-toast`, texto `--gw-toast-ink` 13 px 500, ícone `WifiOff` em champagne (6,5 : 1), `role="status"`. **Restabelecida** (some em 6 s): vira o **toast** da referência: `position: fixed`, centrado, `bottom: 25px` (`bottom: 5.75rem` de 701 px em diante, para ficar acima do dock), raio 12, padding 13 x 20, fundo `--gw-toast`, `--gw-toast-ink`, sombra `0 10px 30px var(--gw-toast-shadow)`, 12 px, ícone `CircleCheck`; até 700 px: `max-width: calc(100% - 30px)`, 11 px, quebra de linha. O texto dos dois continua o de hoje |

**B. Botões** — `Button` (`primary`, `secondary`, `alert`, `ghost`, `icon`), `ContactButtons`,
`AppointmentActions`, `MonthNav`, `PeriodNav`. **Substitui a pílula brilhante da 6.1**: sem arco girando, sem
reflexo, sem caixa alta espaçada, sem `shine.js` (se já foi copiado, apagar com o `useShineRef`).

| Variante | Receita (referência) | Repouso |
| --- | --- | --- |
| `primary` | `.gw-button` | `min-height: 44px; padding: 0 16px; border-radius: 9px; gap: 7px`; fundo `--gw-button`, texto `--gw-button-ink`, 12 px 500; ícone de 14 px antes do rótulo (como o `Download` da referência) |
| `secondary` | `.gw-presets button` e `.gw-reset` | Mesmo molde; fundo transparente; `border: 1px solid color-mix(in srgb, var(--color-mocha) 40%, transparent)`; texto `--gw-ink` |
| `alert` | `secondary` com o tom de alerta | Borda de **2 px** `--alert` e texto `--alert` (5,3 a 6,2 : 1); o verbo ("Recusar pedido") e a espessura dizem "destrutivo" sem a cor |
| `ghost` | `.gw-text-button` | Sem fundo e sem borda; 12 px 500; `--accent` (texto de acento), **rótulo sublinhado** (`text-underline-offset: 0.25em`); alvo de 44 px por `padding-block` |
| `icon` | `.gw-icon-button` | 44 x 44 px, círculo, ícone de 17 px; `aria-label` obrigatório |

| Estado | Regra |
| --- | --- |
| Hover (só ponteiro fino) | `primary`: `filter: brightness(1.13)` (marfim sobre mocha continua 7,2 : 1); `secondary`, `alert`, `icon`: fundo `--gw-control-hover`; `ghost`: texto `--gw-ink` |
| Foco | Anel de 2 px (acima) |
| Pressionado | `primary`: `filter: brightness(0.96)`; os outros: fundo `--gw-control-hover` |
| Desabilitado | `opacity: 0.5; cursor: not-allowed`; sem hover. Motivo escrito ao lado, nunca `title` (regra de 6.1). Sem conexão: a faixa explica |
| Carregando | `aria-busy`, desabilitado; `LoaderCircle` girando 700 ms no lugar do ícone; rótulo no gerúndio com reticências; **largura reservada** pelo `data-reserve` (como hoje). Movimento reduzido: o ícone fica parado |
| Erro / vazio | Não se aplica ao botão. A falha vem em `Notice` |

`PasswordField` (botão de mostrar a senha): `Button variant="icon"` **dentro** do campo, sem círculo nem
fundo; ícone `--accent`; a regra do `position: absolute` de 6.1, item 8, continua. `MonthNav` e `PeriodNav`:
dois botões `icon` e o rótulo 13 px 500 `--gw-ink`, `min-width: 11rem`, centralizado.

**C. Campos** — `TextField`, `PasswordField`, `SelectField`, `TextAreaField`, `TimeField`, `MoneyField`,
`CodeField`, `CheckboxField`, `ChoiceField` e os formulários que os usam (`AuditFilter`, `BlockForm`,
`EntryForm`, `StockItemForm`, `ServiceForm`, `InviteForm`, `PasswordChangeForm`, `SessionsForm`,
`RecoveryCodesForm`, `ReauthDialog`). Receita: o `.gw-search` da referência.

| Estado | Regra |
| --- | --- |
| Repouso | Caixa no próprio `<input>`/`<select>`/`<textarea>` (como hoje): `min-height: 44px; padding: 0 12px; border-radius: 8px; background: var(--gw-search); border: 1px solid var(--border-field)` (mocha 80%: **3,4 a 3,8 : 1**; a da referência, `--gw-line`, mede cerca de 1,4 e reprovaria); texto 14 px `--gw-ink` (16 px em toque); `caret-color: var(--gw-accent)`; rótulo acima 13 px 500 `--gw-ink`; dica 12 px `--gw-muted` |
| Placeholder | `color-mix(in srgb, var(--color-mocha) 85%, transparent)`: 4,6 a 4,9 : 1; só formato, nunca instrução |
| Hover | `border-color: var(--border-field-hover)` (mocha cheio) |
| Foco | `border-color: var(--focus-ring)` e anel de 2 px `outline-offset: -3px`; fundo `color-mix(in srgb, var(--color-ivory) 70%, transparent)` |
| Somente leitura | Fundo `--gw-segment`, borda `--gw-line`, texto `--gw-muted`; o motivo vai na dica |
| Desabilitado | Como somente leitura, `border-style: dashed`, `cursor: not-allowed` |
| Erro | `aria-invalid`: borda de **2 px** `--alert`, ícone `TriangleAlert` de 18 px, mensagem 12 px 500 `--alert` abaixo, por `aria-describedby`; foco no primeiro campo com erro |
| Carregando | Esqueleto (F) no lugar do campo; botão desabilitado |
| Vazio | Placeholder (acima) |
| `option` do `<select>` | `background: var(--color-ivory); color: var(--gw-ink)`; `color-scheme: light` (o ícone da data sai escuro) |
| `CheckboxField` | Caixa nativa de 24 px com `accent-color: var(--gw-brand)` (mocha); o rótulo inteiro é o alvo de 44 px |
| `ChoiceField` (segmento) | Receita `.gw-segment`: trilha `--gw-segment`, raio 8, padding 3, gap 3, `role="radiogroup"`; segmentos de **44 px**, raio 6, 12 px; **marcado:** `--gw-segment-active`, sombra `0 2px 4px var(--gw-segment-shadow)`, `--gw-ink`, peso 600 **e o `Check` de 14 px antes do rótulo** (que já existe); foco `outline-offset: -2px`; setas navegam |
| `MoneyField`, `CodeField`, `TimeField` | Herdam a caixa; prefixo "R$" `--gw-muted`; código com `letter-spacing: 0.3em` centrado; horário 7,5 rem por `select` |

**D. Painéis, tabelas e linhas** — `IndicatorCard`, `AccountSection`, `DayAgendaCard`, `DayTable`,
`EntriesList`, `AuditList`, `ServicesList` (painel); `AppointmentRow`, `RequestCard`, `StockRow`,
`StaffCard`, `DayHoursCard`, o item de "consultas sem valor" do Financeiro (linha); `WorkingHoursEditor`
(os cartões são `DayHoursCard`). Receitas de 0.5.

| Estado | Regra |
| --- | --- |
| Repouso | Painel e linha como em 0.5. Título do painel (`.gw-panel-title`): `display: flex; justify-content: space-between; gap: 16px; margin-bottom: 20px` (18 até 700 px), `h2` de 14 px 600 à esquerda, rótulo ou controle à direita. **Tabela:** `th` 12 px 500 `--gw-muted`; células 13 px; filete `1px solid var(--gw-line)` entre linhas (o `.gw-transaction`); linha de 11 px de padding vertical (14 px em ≥ 1551); sem fundo de cabeçalho |
| Hover (só ponteiro fino) | Linha de tabela e `AppointmentRow`: fundo `--gw-hover`; `RequestCard` e `StockRow` (não são clicáveis): nenhum |
| Foco | Anel de 2 px com `outline-offset: -2px` em linha de tabela e `AppointmentRow` |
| Pressionado | `AppointmentRow`: fundo `--gw-control-hover` |
| Precisa de ação | A **barra de 4 px** (6.0) passa a `--gw-accent` (o âmbar cru mede 2,0 : 1; este 3,5 : 1); o chip repete em texto |
| Carregando | Esqueleto (F) com a forma final, **a mesma receita da linha** |
| Vazio | Estado vazio (F), centrado no próprio painel |
| Erro | `Notice error` na largura da região |
| Desabilitado | Botões da linha (B). A linha em si não desabilita |
| `IndicatorCard` | Rótulo (`h3`) 12 px `--gw-muted`; número em `--gw-text-display` 500 `--gw-ink` (não mais champagne); frase 12 px `--gw-muted`; aviso com ícone `--alert`; filete `--gw-line`; "Em outubro" 12 px `--gw-muted`. Sem ícone no canto (a referência tem; o painel não, e não se acrescenta) |

**E. Chips, selos e faixa** — `StatusChip`, `StaffStateChip`, `KindChip`, `OriginBadge`, `BlockStrip`,
selo "Hoje", `StockRow__chip`.

Chip: raio 8, `min-height: 28px`, padding `2px 10px 2px 8px`, gap 6, fundo `--gw-icon-surface`, **borda 1 px
na cor do estado**, **texto sempre `--gw-ink` 12 px 600**, ícone de 14 px (a cor só vai na borda; é o que a
6.5 já fazia). O texto nunca leva a cor do estado.

| Estado | Rótulo e ícone (iguais) | Borda | Contraste da borda (painel / vidro no centro da mancha) |
| --- | --- | --- | --- |
| `REQUESTED` | Aguardando confirmação, `Clock` | `--status-pending`, contínua | 4,0 / 3,5 : 1 |
| `PENDING_APPROVAL` | Aguardando aprovação, `Hourglass` | `--status-pending`, **tracejada** | 4,0 / 3,5 |
| `CONFIRMED` | Confirmada, `CircleCheck` | `--status-confirmed`, contínua (**o único verde**) | 3,8 / 3,2 |
| `COMPLETED` | Realizada, `CheckCheck` | `--border-strong` | 3,8 / 3,4 |
| `NO_SHOW` | Faltou, `UserX` | **2 px** `--accent`, fundo `--gw-positive-surface` | 5,6 / 4,8 |
| `CANCELLED` | Cancelada, `CircleX` | `--status-inactive`, contínua (**cinza, só agenda**) | 4,4 / 3,8 |
| `DECLINED` | Recusada, `CircleSlash` | `--status-inactive`, **tracejada** | 4,4 / 3,8 |

`StaffStateChip` (não são estados de horário, então **sem verde nem cinza**): Ativa, `CircleCheck`,
`--border-strong`; Aguardando primeiro acesso, `Hourglass`, `--status-pending` tracejada; Desativada,
`CircleX`, `--border-strong` **tracejada**. `KindChip`: Ganho com `--border-strong`, Gasto igual com
tracejado. `OriginBadge` ("Por fora"): retângulo de raio 6, borda 1 px `--border-strong`, sem fundo, 12 px
`--gw-muted`, ícone `ClipboardPen` de 14 px. Selo "Hoje": o `.gw-balance-meta .gw-positive` da
referência: fundo `--gw-positive-surface`, texto `--accent` (6,2 : 1), raio 5, padding 3 x 5, 12 px 600.
`BlockStrip`: listras `repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-gray) 20%,
transparent) 0 8px, color-mix(in srgb, var(--color-gray) 8%, transparent) 8px 16px)` (o cinza é de
agenda: indisponível), borda `--gw-line`, raio 10, ícone `Ban` e texto `--gw-ink` (10,7 : 1; o período em
600, o motivo em `--gw-muted` 5,1 : 1).

| Estado | Regra |
| --- | --- |
| Hover, foco, pressionado, desabilitado, carregando | Chip e selo **não são interativos**: nenhum |
| `prefers-contrast: more` | Borda do chip de 2 px em `--gw-ink` |

**F. Avisos e estados** — `Notice`, `PageState`, `Skeleton`, vazio, erro, sem permissão.

| Peça | Receita |
| --- | --- |
| `Notice` (bloco; **não** some sozinho, como em 6.4) | O `.gw-panel` de raio 15: fundo `color-mix(in srgb, var(--notice-accent) 12%, var(--gw-panel))`, borda 1 px `color-mix(in srgb, var(--notice-accent) 55%, transparent)` (a de `error`: **2 px** a 100%), padding 12 x 16, gap 12. O ícone vai no **quadrado de 34 px (raio 10)** do `.gw-transaction-icon`, tingido com o acento. Texto `--gw-ink` 13 px (10,7 a 11,1 : 1). `Fechar`: botão `ghost`. Tipos: `info` `--accent`; `warning` `--gw-accent`; `error` `--alert`; `success` `--gw-muted` (**mocha: o verde é só da agenda**). Ícones 4,7 / 3,5 / 5,2 / 5,2 : 1 |
| Vazio | O `.gw-empty`: `text-align: center; padding: 48px 16px` (a referência: 70 x 15; menor porque aqui o vazio é de uma seção, não da tela), ícone Lucide de 23 px `--gw-muted` com 12 px de margem, **a frase de hoje** em `--gw-ink` 13 px 500; botão `secondary` se houver (a referência usa texto sublinhado: aqui é o `ghost`) |
| Erro | `Notice error` + `secondary` "Tentar novamente" (`RefreshCw`), foco no contêiner (`tabindex="-1"`) |
| Sem permissão e página inexistente | Bloco vazio de 6.16 com ícone de 32 px `--accent`, `h1` no título de 0.7, frase, botão `primary` |
| `Skeleton` | `background: color-mix(in srgb, var(--color-mocha) 10%, transparent)`, raio 8, o pulso e o atraso de 150 ms de hoje; os esqueletos de painel e de linha usam a receita deles |

**G. Diálogos e folhas** — `ModalDialog`, `ConfirmDialog`, `ActionDialog`, `ReauthDialog`, `IncomeDialog`,
`Sheet`, `AppointmentSheet`. Receita: o popover `.gw-material` (linhas 2125 a 2141).

`<dialog>` com fundo `--gw-popover`, `box-shadow: inset 0 1px 0 var(--gw-strong-edge), 0 24px 80px
var(--gw-popover-shadow)`, **raio 22**, padding 22 (20 até 700 px), sem desfoque (0.5). `::backdrop`:
`--scrim` (espresso a 42%, sem desfoque). Título (`h2`): 17 px 500 `-0.03em` `--gw-ink`; texto 13 px
`--gw-muted`. Folha: no celular, de baixo, cantos superiores de raio 22; a partir de `64rem`, lateral
direita, canto esquerdo de raio 22. Botão `icon` "Fechar" (`X`, 44 px) à direita do título; filete
`--gw-line` abaixo do cabeçalho. Botões e ordem (principal, seguro, destrutivo) **como em 6.9**, na
variante nova de B. Comportamento (foco preso, Esc, foco devolvido, clique no fundo, entrada de 8 e 16 px)
**inalterado**.

| Estado | Regra |
| --- | --- |
| Carregando | Botão confirmar ocupado (B); esqueleto na folha |
| Erro | `Notice error` dentro, o diálogo continua aberto |
| Foco | Anel de 2 px; foco inicial como em 6.9 |
| Contraste alto / sem transparência | Opaco `--gw-fallback`, borda `--gw-line-strong` |

**H. Progresso** — `StepProgress` (Primeiro acesso): a trilha da referência (`.gw-goal-track`): 4 segmentos de
5 px de altura, raio 5, gap 4; pendentes `--gw-line`, atual e feitos `--gw-accent`; `aria-hidden`, o passo
é dito em texto ("Passo 2 de 4", 12 px `--gw-muted`).

**I. Entrar e Primeiro acesso** — `AuthShell`, `AuthenticatorSetup`, `InviteLink`, `RecoveryCodes`. O fundo
é o de 0.4 (as 3 primeiras manchas, centradas). O **cartão** é a casca de vidro (0.5): raio 27, padding 30
(24 até 700 px), largura de até 26 rem (30 no Primeiro acesso), sem desfoque. No topo: o quadrado da marca de
56 px (raio 17) com o emblema (`height: 40px`), o `h1` no título de 0.7 (25 px a 31 px; "Painel Brilhant
Clinic" cabe em uma linha de 26 rem: conferir), campos de C, botão `primary` em largura total. Rodapé 13 px
`--gw-muted`; link `--accent`, sublinhado. O QR code continua escuro sobre marfim, nunca invertido nem
tingido, `border-radius: 8px`. Os códigos de recuperação ficam em peças internas (`--gw-icon-surface`,
raio 10), 13 px 600 `--gw-ink`, tabulares. **Estados** de 7.1 e 7.2 (401, 429, sessão terminou, enviando,
sem conexão, convite inválido) **iguais**, com `Notice` e `Button` novos.

**J. Gráficos de Vendas:** 0.11.

### 0.11 Gráficos de Vendas

Vale `dataviz` (forma antes de cor; validador de paleta; marcas; interação; tabela). **A lógica de 14.6 a
14.11 não muda** (escala, eixos, geometria em px, mouse, toque, teclado, leitura, tabela, estados). Muda
a pele para o estilo do gráfico da referência (linhas 404 a 500 do arquivo e CSS 1742 a 1770).

**Papéis das séries** (fixos nos 4 gráficos; a cor segue a entidade):

| Série | Token | Cor | Marcador | Traço |
| --- | --- | --- | --- | --- |
| Receita | `--chart-revenue` | mocha `#5B4632` | círculo | linha 2 px |
| Gastos | `--chart-expense` | espresso-900, o `currentColor` da referência, **sem translucidez** | quadrado | linha 2 px |
| Lucro | `--chart-profit` | acento `#905821` | losango | linha **2,6 px** (a do acento na referência) **+ área em degradê** |

Mudança em relação à 14.5: antes eram champagne, âmbar e marfim sobre escuro; esses tons somem sobre
o vidro claro (marfim sobre o vidro: 1,1 : 1). **O Lucro ganha o acento** porque já é a série que carrega a
área (`.cumulative-chart__wash`) e é o número que a proprietária mais quer ver; a Receita é o marrom
da marca e os Gastos são a tinta. A segunda série da referência (`currentColor` a 45%) **reprova**: 2,4 a 2,8 : 1
sobre o vidro (o mínimo é 3 : 1); com 60% já mede 3,7 : 1 e fica quase igual ao mocha, então os Gastos
usam a tinta cheia. Ver 0.15 e dúvida D6.

**Estilo (o da referência):**

- **Linha**: `stroke-linejoin: round; stroke-linecap: round`, 2 px (Lucro 2,6 px). Sem curva suavizada.
- **Área do Lucro em degradê**: o `.cumulative-chart__wash` deixa de ser `fill` chapado e passa a
  `fill: url(#gradiente)`, com `<linearGradient>` no `<defs>` do SVG (id único por `useId`), `gradientUnits=
  "userSpaceOnUse"` ancorado no zero: **cor `--chart-profit-wash` (acento a 23%) na linha e transparente
  no zero**, como `stop-opacity .23 → 0` da referência. Lucro negativo: o mesmo degradê espelhado
  (abaixo do zero). É a **única** mudança de JSX dos gráficos (o `<defs>` e o atributo `fill`).
- **Grade tracejada**: `stroke: var(--chart-grid); stroke-dasharray: 3 5; stroke-width: 1` (a referência:
  `currentColor`, opacidade .11, tracejado `3 5`). **Linha do zero** contínua, 1 px, `--chart-baseline`
  (mocha 85%: 3,9 : 1 sobre o vidro), por cima da grade (a referência não tem zero porque não tem valor
  negativo; a Vendas tem).
- **Rótulos pequenos no muted**: `fill: var(--gw-muted)`, `--gw-text-micro` (11 px; a referência:
  8 e 9 px), `tabular-nums`, `font-family: var(--gw-font)`. **A 14.6 dizia 13 px "nunca menor"; passa a 11 px
  pelo estilo da referência.** A calha do eixo Y continua medida (`measureText`, fonte nova).
- **Marcador**: forma própria por série (círculo `r = 5`, quadrado 9 px, losango 12 px) com anel de 2 px
  `--chart-ring` (marfim, o halo sobre o vidro).
- **Colunas** (gráfico 2): cores do papel; raio de 4 px na ponta; 2 px de vão. **Faixa do mês ativo**:
  `--chart-band` (mocha 8%).
- **Barras** (3 e 4): trilha de 8 px de altura, raio 4, fundo `--gw-line` (o `.gw-category-track` da
  referência), preenchimento na cor da série (mocha em "Receita por procedimento", tinta em "Gastos por
  categoria"), **sem a opacidade decrescente** que a referência dá por linha (a cor segue a entidade, nunca
  a posição; e o piso de 3 : 1 não aguentaria 40% de opacidade). "Ganhos por fora": barra vazada com contorno de 2 px
  mocha e preenchimento mocha a 18% (6,1 : 1). Rótulo de valor fora da barra, como em 14.11.
- **Leitura do dia ativo** (`ChartReadout`): de 640 px de largura interna em diante, o **`.gw-chart-summary`**
  da referência: três colunas com gap 34 px (20 px até 1050 px), rótulo de 12 px `--gw-muted` com a **chave
  de forma** (28 x 12 px, a de hoje, no lugar do ponto de 5 px) e valor de 21 px 500 `-0.03em` `--gw-ink`
  (19 px até 1050 px; 22 px até 700 px). Abaixo de 640 px, as três linhas empilhadas de hoje, com o valor em 14 px
  600. Altura fixa, como em 14.9.
- **Tabela e legenda**: `ChartTable` sem vidro novo: `th` 12 px 500 `--gw-muted`, filete `--gw-line`, valores
  13 px tabulares; o `<summary>` "Ver os números em tabela" é o `ghost` de B.
- **Foco da área do gráfico**: anel de 2 px `--focus-ring`, `outline-offset: 4px`, raio 12.
- **`prefers-contrast: more`**: grade `--gw-line-strong` contínua; faixa `--gw-line`. **`forced-colors`**:
  linhas e marcadores `CanvasText`, grade `GrayText`, e as **texturas** de 14.11 (Receita cheia, Gastos
  hachura 45°, Lucro hachura 135°) mantidas.
- Sem animação nos gráficos (o degradê não anima).

**Tokens** em 0.6. **Validador `dataviz`** em 0.15.

### 0.12 O que muda em cada tela (só a aparência)

O conteúdo, a ordem das informações, os textos e os estados de cada tela ficam como em 7.x e 14.x. Toda
tela tem o cabeçalho da referência: linha pequena (nome e perfil), `h1` grande e, à direita, os
controles que já existem (`MonthNav`, "Novo bloqueio", "Incluir item", "Convidar recepção"), no lugar da
`.gw-heading-action`. A página é uma coluna de painéis com 16 px de espaço (12 px até 700 px) e a entrada de 0.13.

| Tela | Pele nova |
| --- | --- |
| **Agenda** (7.3) | Desktop (≥ 64rem): cada dia é um painel com a tabela dentro (título do dia em `h2` de 14 px + selo "Hoje" + contagem; as colunas de 6.8). Celular: a barra do dia (`agenda-page__nav`) é a **barra de vidro desfocada** sobre `--gw-mobile-dock`, `sticky top: 8px`, raio 12, dentro das margens (sem esticar até as bordas) e abaixo dela a lista de linhas. Bloqueio: `BlockStrip`. Detalhe: folha (G) |
| **Pedidos** (7.5) | Três grupos, cada um com `h2` + contagem e cartões-linha (barra de 4 px `--gw-accent`); duas colunas a partir de `64rem` como hoje |
| **Nova consulta** (7.6) | Formulário num painel de até 32 rem; "Agenda de <data>" em outro painel (peças internas); a `Notice info` da recepção acima do botão |
| **Bloqueios** (7.7) | Linhas com `BlockStrip`; botão `primary` no cabeçalho; folha para o formulário |
| **Indicadores** (7.8) | Grade de painéis (`IndicatorCard`); grupos com `h2`; `MonthNav` à direita do título |
| **Estoque** (7.9) | Lista de linhas (a coluna de 48 rem); `Em falta` é chip + barra `--gw-accent`; botões `secondary` "Acabou" e "Reposto" |
| **Vendas** (14) | Totais em 3 painéis; os 4 gráficos em painéis (0.11); o `Notice warning` e a linha "Mês em andamento" entre o cabeçalho e os totais |
| **Financeiro** (7.10) | `Notice info` fixo; "Consultas sem valor" em linhas; "Lançamentos" em painel com tabela (desktop) ou linhas (celular); `ChoiceField` como segmento |
| **Equipe** (7.11) | Linhas com `StaffStateChip`; "Convidar recepção" `primary`; diálogo com campo de código |
| **Configurações** (7.12) | Painel de procedimentos (tabela ou linhas) e painel do horário (um `DayHoursCard` por dia); `Notice warning` |
| **Auditoria** (7.13) | Painel com tabela (desktop) ou linhas; `AuditFilter` em painel pequeno acima |
| **Minha conta** (7.14) | `dl` no topo e três painéis (`AccountSection`): senha, códigos, sessões; "Sair" `secondary` no fim |
| **Entrar, Primeiro acesso** (7.1, 7.2) | I |
| **Sem permissão, 404, erro de rota** | F; sem a casca de trilho (no erro de rota, só o fundo) |

### 0.13 Animações

Uma linguagem só, a da referência: **os painéis entram subindo 12 px, de opacidade 0,45 e desfoque de 3 px
para o repouso, em 0,48 s, escalonados em 45 ms.** CSS puro, só com movimento permitido; sem biblioteca.

```css
@media (prefers-reduced-motion: no-preference) {
  @keyframes gw-reveal {
    from { transform: translateY(12px); opacity: 0.45; filter: blur(3px); }
    to   { transform: none; opacity: 1; filter: blur(0); }
  }
  /* Filhos do contêiner da página (o cabeçalho, os avisos e os painéis); o dock e a barra do celular não animam */
  .admin-layout__main > :not(.dock, .dock--segmented) > * {
    animation: gw-reveal 0.48s var(--gw-ease) backwards;   /* `backwards`: no fim não sobra `filter` */
  }
  .admin-layout__main > :not(.dock, .dock--segmented) > :nth-child(2) { animation-delay: 45ms; }
  .admin-layout__main > :not(.dock, .dock--segmented) > :nth-child(3) { animation-delay: 90ms; }
  /* … até o 9º; do 10º em diante, 360ms */
}
```

A referência escalona o `.gw-reveal` (só os painéis) a cada troca de visão; aqui é a cada troca de rota
(a página remonta). A entrada do cartão do login e do Primeiro acesso usa a **mesma** animação nos filhos do
cartão (substitui a `auth-rise` de 600 ms). Conferir na verificação que **trocar de mês, recarregar dados
ou abrir uma folha não repete a entrada** (só os filhos novos da página animam; os dados que chegam dentro
de um filho que já existe, não). Demais movimentos: hover de dock, trilho e linha em `background` e `color`,
0,22 s (`--gw-ease`); folha e diálogo, 16 e 8 px e `opacity` em `--duration-base` (como hoje); esqueleto, pulso
de hoje; `LoaderCircle`, 700 ms. Com `prefers-reduced-motion: reduce`: nenhuma entrada, nenhum `translate`
de folha, `transition: none`, esqueleto e `LoaderCircle` parados; o bloco de rede de segurança do
`base.css` continua.

### 0.14 Acessibilidade

- **Foco visível sempre:** `outline: 2px solid var(--focus-ring)` (acento escuro `#71461C`, 4,6 a 6,7 : 1
  sobre todos os fundos, inclusive o canto do fundo sem vidro). Com `offset` 4 (3 em campo, `-2` dentro
  de peça). A referência usa o acento claro, que mediria 3,3 : 1 no fundo sem vidro: por isso o anel usa
  `--gw-accent-ink`.
- **Alvos de 44 px** em todo controle, em qualquer largura (corrige: trilho de 40 px, segmento de 23 px, ícone de
  34 px, avatar de 30 px, botão de texto sem altura, abas de 33 px do celular). Espaço de 6 px ou mais entre alvos
  vizinhos.
- **Nada só por cor:** item atual (fundo, peso, anel de 1,5 px, `aria-current`); chips (ícone, texto, estilo da borda);
  "precisa de ação" (barra e chip em texto); erro (ícone, texto, borda de 2 px); destrutivo (borda de 2 px e
  verbo); segmento marcado (`Check`, peso); contador (número); série do gráfico (forma do marcador, legenda,
  área, texto).
- **`prefers-reduced-motion`:** 0.13. **`prefers-reduced-transparency: reduce`** e
  **`prefers-contrast: more`:** todo vidro, painel, linha, dock, folha e campo viram opacos
  (`background: var(--gw-fallback)`), com borda de 1 px `--gw-line-strong` e sem sombra; o texto
  `--gw-muted` vira `--gw-ink`; botão com borda de 2 px; chips com 2 px; sem `backdrop-filter`.
- **`forced-colors: active`:** vidro, painel e linha em `Canvas` com borda `CanvasText` de 1 px e sem sombra; botão em
  `ButtonFace`/`ButtonText`; foco em `Highlight`; item atual do trilho, do dock e da barra com `outline: 2px solid
  Highlight` e peso 700; barras e linhas de gráfico em `CanvasText` com as texturas de 14.11; a faixa de
  conexão e o toast em `Canvas` com borda.
- **Teclado:** 0.9. Skip link, `h1` focado ao trocar de rota, diálogos presos: como hoje.
- **Zoom e texto:** `rem` em todo tamanho; reflui em 200%; sem `user-scalable=no`.

### 0.15 Contraste medido

Método: razão de luminância WCAG 2.x calculada em Node sobre os hexadecimais, **misturando as transparências na ordem
em que o navegador as empilha** (fundo → luz de marfim 10% → vidro marfim 30% → tom champagne 12% → painel marfim 31%).
Fundos de referência: **W = vidro da área principal no centro da mancha âmbar, pior caso `#E3C38F`** (no
protótipo, o ponto mais escuro mediu `#E6C794`; usei o mais escuro para ter folga); **P = painel sobre W,
`#ECD3AB`**; dock sobre W `#F7E7CD`; popover sobre o fundo escurecido `#F8EFDF`; fundo sem vidro (canto) `#D6C092`.
Mínimos: 4,5 : 1 para texto, 3 : 1 para elemento gráfico e componente. Medido em 2026-11-29.

**Texto (≥ 4,5 : 1)**

| Par | W | P | Outros |
| --- | --- | --- | --- |
| `--gw-ink` `#1A120B` | 11,0 | 12,8 | dock 15,2; popover 16,3; avatar (champagne-100) 16,5 |
| `--gw-muted` mocha `#5B4632` | 5,3 | 6,1 | dock 7,3; barra do celular 6,8; popover 7,8; faixa do segmento 5,3; em hover de linha 5,4; em hover de controle 5,2; sobre quadrado de ícone 6,3; sobre chip 6,3 |
| `--accent` / `--gw-accent-ink` `#71461C` (links, "Hoje", ghost) | 4,8 | 5,6 | em hover de linha 4,9; no selo "Hoje" 6,2; no segmento ativo 7,4 |
| `--gw-accent` `#905821` como texto (**não usar**) | 3,5 | 4,0 | por isso há o `--gw-accent-ink` |
| `--alert` `#68401A` (erro, destrutivo) | 5,3 | 6,2 | sobre o campo 7,1 |
| Marfim sobre mocha (`primary`, toast, faixa offline) | 8,3 | | em hover do botão (brilho 1,13) 7,2 |
| Champagne (ícone da faixa offline) sobre mocha | 6,5 | | |
| Marfim sobre o acento (contador de pendências) | 5,5 | | |
| Tinta sobre item ativo: dock (marfim) 17,4; trilho (marfim 75%) 15,6; segmento 16,8 | | | |
| Placeholder (mocha 85%) sobre o campo | 4,6 | 4,9 | |
| Texto do `Notice` (tinta sobre acento a 12%) | 10,7 a 11,1 | | |
| Texto do chip (tinta sobre champagne 45%) | | 13,1 | |
| `BlockStrip`: tinta / `--gw-muted` sobre a listra forte | | 10,7 / 5,1 | |
| Botão desabilitado (50% de opacidade) | isento (WCAG 1.4.3) | | o motivo vai escrito |

**Componentes e gráficos (≥ 3 : 1)**

| Elemento | W | P | Resultado |
| --- | --- | --- | --- |
| Borda de campo (mocha 80%) | 3,4 | 3,8 | passa. A da referência (`--gw-line`, 24%): 1,4, **reprovaria** |
| Anel de foco (`--gw-accent-ink`) | 4,8 | 5,6 | passa (fundo sem vidro: 4,6; dock: 6,7; sobre o item ativo: 7,6) |
| Anel de 1,5 px do item ativo (mocha 80%) sobre o marfim / sobre o dock | | | 4,9 / 4,3 |
| Borda de chip: Confirmada / Cancelada e Recusada / Pendente e Aguardando / Realizada | 3,2 / 3,8 / 3,5 / 3,4 | 3,8 / 4,4 / 4,0 / 3,8 | passam. Os tons crus **reprovavam**: esmeralda 1,25 / 1,45, cinza 2,3 / 2,7, âmbar 2,0 / 2,3 |
| Barra "precisa de ação" (`--gw-accent`) | 3,5 | 4,0 | passa (o âmbar cru: 2,0 / 2,3) |
| Contador: pílula `--gw-accent` contra o vidro | 3,5 | 4,0 | passa |
| Ícones do `Notice`: info / warning / error / success | 4,8 / 3,5 / 5,2 / 5,2 | (sobre o aviso) | passam |
| Série **Receita** (mocha) | 5,3 | 6,1 | passa |
| Série **Gastos** (tinta) | 11,0 | 12,8 | passa. A `currentColor` a 45% da referência: 2,4 / 2,8 (reprova); a 60%: 3,7 / 4,3 |
| Série **Lucro** (acento) | 3,5 | 4,0 | passa (a mais justa) |
| Linha do zero (mocha 85%) | 3,9 | 4,4 | passa |
| Barra "Ganhos por fora" (contorno mocha) | | 6,1 | passa |
| Marcador: halo marfim contra a série mocha | 8,3 | | decorativo |
| Grade tracejada (tinta 11%), filete (`--gw-line` 24%: 1,4), trilha (`--gw-line`) | | | **decorativos**: o dado está nos rótulos, na leitura e na tabela |
| Progresso: acento contra o painel / contra a trilha | | 4,0 / 2,8 | o passo é dito em texto; a trilha é decorativa |

**Validador da skill `dataviz` (modo claro, superfície do painel `#ECD3AB`; ordem fixa Receita, Gastos, Lucro =
`#5B4632, #1A120B, #905821`):**

| Verificação | Resultado |
| --- | --- |
| Contraste contra a superfície (≥ 3 : 1) | **PASSA** nas três (também sobre W, `#E3C38F`) |
| Separação para daltonismo entre vizinhas (protanopia, deuteranopia; alvo 8) | **PASSA**: pior par vizinho tinta e mocha, ΔE 21,5 (tritanopia 22,3) |
| Piso de visão normal entre vizinhas (≥ 15) | **PASSA**: 22,2 |
| Banda de luminosidade (L 0,43 a 0,78) | **REPROVA** (mocha 0,41; tinta 0,19) |
| Piso de croma (C ≥ 0,10) | **REPROVA** (mocha 0,042; tinta 0,019): leem quase como cinza |
| Par **não vizinho** Receita e Lucro (`--pairs all`) | ΔE 9,4 (daltonismo) e **11,8** em visão normal, abaixo de 15 |

**Desvio consciente e como é compensado** (o mesmo raciocínio da 14.5): a marca, sobre fundo claro, só tem
tons escuros e quentes de pouco croma; a **identidade da série não pode depender de matiz**. Cada série
leva, sempre juntos: (1) marcador de forma própria; (2) legenda e leitura com a mesma forma e o nome; (3) ordem
fixa; (4) o nome em cada linha da leitura e da tabela; (5) a **área em degradê só no Lucro**, que é o par
mais próximo de Receita (mocha contra acento). Subir a banda e o croma exigiria um matiz fora da marca
(dúvida V1 de 14.16 continua válida). Nunca atenuar uma série (a regra de 14.5 vale).

### 0.16 Mapa de implementação (para o frontend-developer)

Nenhum `.jsx` de **conteúdo** muda. Os `.jsx` que mudam são só de **estrutura da casca**, de uma
troca de `data-surface` e de dois pontos dos gráficos. Ordem sugerida: (1) tokens, (2) `base`, `layout`,
`glass`, (3) casca, (4) botões e campos, (5) painéis, chips e avisos, (6) gráficos, (7) telas uma a uma.

**`admin/src/styles/`**

| Arquivo | O que fazer |
| --- | --- |
| `tokens.css` | 0.6: valores novos de `--chart-*`, `--status-*` e `--scrim` no primeiro `:root`; bloco novo `[data-surface='glass']` no fim da camada; `@media` curtos de geometria (abaixo). **Não tocar** nos tokens copiados nem no bloco `work/nav/brand`. Opcional: sair `--sidebar-width`, `--tabbar-height`, `--appbar-height` e `--page-pad` depois do grep |
| `base.css` | `html { background-color: <a mistura de --gw-background>; color-scheme: light }`; `body { font-family: var(--gw-font); font-size: var(--gw-text-base); line-height: 1.5; letter-spacing: var(--gw-tracking); font-variant-numeric: tabular-nums }`; `h1` (`--gw-text-title`, 500, `-0.035em`, `--gw-ink`), `h2` (14 px 600), `h3` (13 px 500); `p { max-width: 65ch }` fica; `::selection { background: var(--gw-selection) }`; foco de 0.14; apaga as referências a Bodoni e Montserrat; o bloco de `reduce` fica |
| `layout.css` | `.admin-layout` (fundo de 0.4, `min-height: 100svh`, `padding` do root e `overflow-x: clip`), `.workspace`, `.workspace__stage`, `.admin-layout__main` (vidro e padding da 0.8), `.topbar`, `.rail`, `.dock`, `.dock--segmented`, a animação de 0.13 e os 3 `@media` (`96.875rem`, `65.625rem`, `43.75rem`). `.skip-link` na pele nova |
| `glass.css` | Reescrever: receitas de 0.5 (vidro, painel, linha, peça interna), com as mesmas listas de seletores; o marcador "precisa de ação" em `--gw-accent`; os blocos de `prefers-reduced-transparency`, `prefers-contrast: more`, `forced-colors` e o `@supports not` de 0.14 |
| `fields.css` | A caixa de 0.10, C |
| `index.css`, `fonts.css` | Tirar o `@import './fonts.css'`; apagar `fonts.css` (depois do grep de 0.7) |
| `tokens.test.js` | **Sem mudança obrigatória.** Opcional: um teste que exija os `--gw-*` principais (como o de 15 tokens do passe anterior) |

`@media` de geometria no fim de `tokens.css` (nomes sugeridos, valores de 0.8): `--gw-root-pad-top`,
`--gw-root-pad-x`, `--gw-topbar-h`, `--gw-topbar-radius`, `--gw-main-radius`, `--gw-main-pad-top`,
`--gw-main-pad-x`, `--gw-panel-radius`, `--gw-panel-pad`, `--gw-gap`, com os três `@media (min-width:
96.875rem)`, `(max-width: 65.625rem)` e `(max-width: 43.75rem)`. Também `--gw-blur` e `--gw-dock-blur`
a 16 px em `(max-width: 43.75rem)`.

**Fora de `.css`**

| Arquivo | Mudança |
| --- | --- |
| `admin/index.html` | `<meta name="color-scheme" content="light">`, `theme-color` `#D6C092`, `<body data-surface="glass">` |
| `admin/public/manifest.webmanifest` | `background_color` e `theme_color` `#D6C092` |
| `admin/package.json` (+ lockfile) | Remover os dois `@fontsource-variable/*` (0.7) |
| `data-surface` | Trocar `work`, `nav` e `brand` por `glass` em: `AdminLayout.jsx`, `AuthShell.jsx` (2 vezes), `ModalDialog.jsx`, `Sheet.jsx`, `RequireStaff.jsx`, `RouteError.jsx`, `index.html`. (`AppBar`, `Sidebar` e `TabBar` são reescritos.) Conferir os testes que leem o atributo |
| `layouts/AdminLayout.jsx` | A estrutura de 0.8 e as duas consultas de 0.8 (`useMediaQuery`); o `desktop` de `64rem` sai daqui |
| `components/AppBar` → barra de topo | Marca (`Brand` novo), "Sair" (`Button` com `LogOut`), avatar-link para Minha conta (≥ 701 px) |
| `components/Brand/Brand.jsx` | Quadrado mocha com o emblema, "Brilhant Clinic", filete, "Painel administrativo"; link para a Agenda; sem `compact` |
| `components/Sidebar` → trilho | Só ícones; sem marca, sem rodapé; todos os destinos de `allowedDestinations`; nome por texto oculto; teclado de 0.9 |
| `components/TabBar` → dock e barra do celular | Um componente com duas apresentações; "Mais" só até 1050 px no dock; teclado de 0.9; `aria-label` "Atalhos" |
| `components/PageHeading/PageHeading.jsx` | Linha pequena com nome e perfil (do contexto da sessão) antes do `h1`, só quando há sessão |
| `content/app.js`, `content/navigation.js` | `brandName`, `brandSubtitle`; `navigationContent.shortcuts` ("Atalhos") |
| `components/Notice`, `ConnectionNotice`, `PendingBadge`, `StepProgress` | Sem mudança de estrutura (a pele é CSS). `ConnectionNotice`: o `--restored` vira o toast só por CSS |
| `components/CumulativeChart/CumulativeChart.jsx` | `<defs><linearGradient>` e `fill="url(#…)"` no `wash` (0.11) |
| `utils/measureText.js` | `AXIS_FONT` com a fonte e o tamanho de 0.7 |
| `components/Button/Button.jsx` + `shine.js` | Se o `useShineRef` já foi copiado: remover e ajustar `Button.test.jsx` |
| Testes: `Sidebar.test.jsx`, `TabBar.test.jsx`, `PageHeading.test.jsx`, `ConnectionNotice.test.jsx` | Acompanham as mudanças de estrutura |

**`admin/src/components/` (só `.css`, salvo o que está acima).** "Rever" = só tokens e receita.

| Componente | O que fazer |
| --- | --- |
| `AccountSection`, `IndicatorCard`, `DayAgendaCard`, `DayTable`, `EntriesList`, `AuditList`, `ServicesList`, `ChartCard` (`.sales-chart`) | Painel: tirar `border`, `box-shadow` e `background` próprios; entram na lista 1 de `glass.css`; títulos e números de 0.7; tabela de 0.10, D. `IndicatorCard`: `__value` em `--gw-text-display` 500 `--gw-ink`; `DayTable`: nome do paciente `--accent`, hover `--gw-hover` |
| `AppointmentRow`, `RequestCard`, `StockRow`, `StaffCard`, `DayHoursCard` | Linha: lista 2; barra de 4 px em `--gw-accent`; `font-family: var(--font-body)` sai; `:active` em `--gw-control-hover` |
| `StatusChip`, `StaffStateChip`, `KindChip`, `OriginBadge`, `BlockStrip` | 0.10, E: bordas com `--status-*`; sem `--glass-*` |
| `Button` (356 linhas) | **Reescrever** (0.10, B): apagar o arco, o reflexo, `--shiny-*`, `::before`, `::after`, a caixa alta e o `@media (hover: hover)` de brilho; 5 variantes novas; manter `data-reserve` e o giro do `LoaderCircle` |
| `TextField`, `PasswordField`, `SelectField`, `TextAreaField`, `TimeField`, `MoneyField`, `CodeField`, `CheckboxField`, `ChoiceField` | 0.10, C (a caixa fica em `fields.css`; `ChoiceField` vira o segmento) |
| `Notice`, `PageState`, `Skeleton` | 0.10, F |
| `ModalDialog`, `Sheet`, `ConfirmDialog`, `ReauthDialog`, `IncomeDialog`, `AppointmentSheet`, `MoreSheet` | 0.10, G (e A para a `MoreSheet`) |
| `AuthShell`, `AuthenticatorSetup`, `InviteLink`, `RecoveryCodes` | 0.10, I |
| `ConnectionNotice`, `WelcomeNotice`, `PendingBadge`, `StepProgress`, `MonthNav`, `PeriodNav`, `ContactButtons`, `AppointmentActions` | 0.10, A, B e H |
| `ChartGrid`, `ChartPlot`, `ChartReadout`, `ChartTable`, `CumulativeChart`, `MonthsChart`, `SeriesMarker`, `RankedBars`, `CategoryExpenseChart`, `ServiceRevenueChart` | 0.11 |
| `BlockForm`, `EntryForm`, `StockItemForm`, `ServiceForm`, `InviteForm`, `PasswordChangeForm`, `SessionsForm`, `RecoveryCodesForm`, `AuditFilter`, `WorkingHoursEditor`, `ActionDialog`, `ReauthError` | Rever (herdam de C, B e G) |

**`admin/src/pages/` e `routes/`:** `AgendaPage.css` (barra do dia: 0.12), e, em cada `<Tela>Page.css`, o
`__skeleton` na lista 2 e o espaço entre painéis com `--gw-gap`; `RequireStaff.css` (fundo `--surface`,
texto `--gw-muted`); `SalesPage.css` (as colunas de 14.3 ficam; o espaço vira `--gw-gap`).

**Conferência ao fim:** `grep -rn "font-body\|font-display\|Bodoni\|Montserrat" admin/src` sem resultado;
`grep -rnE "color-(champagne|ivory|espresso|amber|emerald|gray)|--glass-|--gradient-day|rgb\(" admin/src
--include=*.css` só em `tokens.css` e nos poucos casos da 0.10 (a listra cinza do `BlockStrip`, o brilho do
`filter` do botão); `npm run lint`, `npm run build`, `npm test` em `admin/`; capturas de 0.17.

### 0.17 Verificação

**Feito:**

- Leitura **integral** da referência (componente, CSS e `demo.tsx`), do `admin/src/styles/*`, do
  `AdminLayout`, `Sidebar`, `TabBar`, `AppBar`, `Brand`, `MoreSheet`, `PageHeading`, `Button.jsx`,
  `Notice`, `ConnectionNotice`, de `navigation.js` e do CSS dos gráficos, e das seções 1 a 14 deste documento.
- **Protótipo estático** (fora do repositório, no diretório temporário) com **o CSS da referência, copiado sem
  mudança, e os tokens de 0.6** (mais o fundo em CSS e o conteúdo da Agenda como exemplo): capturas em 1440 x 900,
  1024 x 768 e 390 x 844 no Edge (agent-browser). A composição confere com a descrição da referência
  (barra de topo, trilho, principal, painéis, segmento, gráfico com degradê e tracejado, lista, trilha, dock).
  Medido nele: as cores do vidro e do fundo de 0.4 e 0.15 (por pixel) e a diferença com e sem desfoque de 0.5.
- **Contraste por script** (Node, método de 0.15) de todos os pares de texto e de elemento citados; **validador
  da skill `dataviz`** nas séries (0.15).

**Não feito (não afirmo que funciona):**

- **Nada do `admin/` foi renderizado com a pele nova**: sem captura das telas reais, dos estados (carregando,
  erro, vazio), do trilho com 11 itens, do dock em 701 a 1050 px, da barra de 5 colunas a 320 px, do
  `Notice`, dos diálogos e folhas, do login, do gráfico de Vendas com a paleta nova. Os números de 0.8 (larguras
  úteis, 52 px por coluna a 320 px, 560 px de altura do trilho) são **conta**.
- **Comparação com a imagem da referência:** não há imagem (só o código). A comparação foi com o CSS dela renderizado, não
  com uma captura que o usuário tenha visto.
- Teclado (setas, `Home`, `End`), `prefers-reduced-motion`, `prefers-contrast`, `prefers-reduced-transparency`,
  `forced-colors`, leitor de tela: escritos, não emulados. Desempenho no celular: não medido (o custo foi
  reduzido por desenho, não medido por perfil).
- Conferir na implementação: a entrada dos painéis **não** repete ao carregar dados; "Painel Brilhant Clinic"
  cabe em uma linha no cartão do login; o dock `sticky` não cobre o último botão da página; o trilho com
  11 itens em 1051 x 650; a barra segmentada com os 5 rótulos a 320 px; "Mês em andamento" e o gráfico de
  Vendas com lucro negativo na paleta nova; o `Notice` dentro de uma folha; zoom de 200%.

#### 0.17.1 Implementação (2026-11-30)

**Feito.**
- Pele aplicada, com o trilho (`Rail`), o dock e a barra segmentada (`Dock`), e o esqueleto da casca
  (`ShellSkeleton`). A casca é a mesma no carregamento e na tela, sem remontar.
- Fontes `@fontsource` removidas.
- `IncomeDialog` carregado sob demanda, com retorno "Abrindo…" e nova tentativa se o pacote falhar.

**Conferido no Edge headless**, com dados fictícios, de 320 a 1600 px:
- Entrar, Agenda, Vendas e Financeiro na conta da proprietária.
- Pedidos e Estoque na conta da recepção.
- Teclado no trilho e foco de volta ao fechar diálogos.

**Desvios da especificação.**
- `PageHeading` ganhou um `div.page-heading` em volta do `h1`.
- O "Pular para o conteúdo" leva a `#titulo` no celular.
- O destaque do total "Lucro" em Vendas é um anel interno de 1,5 px.
- O topo do `RouteError` tem só o fundo.
- O espaçamento de 14 px das linhas a partir de 1551 px não foi aplicado nas tabelas.

**Exceção à regra "só tokens".** Os raios, espaços, ícones, foco e textos repetidos viraram tokens
`--gw-*` no bloco `[data-surface='glass']`. Ficaram literais as medidas que aparecem uma vez só e
vêm da referência:
- **Raios:** 5, 14, 17 e 24 px.
- **Espaços:** 2, 4, 5, 7, 8, 11, 18, 28 e 34 px.
- **Tamanhos:** marca 29/25 px, avatar 32 px, quadrado de ícone 34 px, selo 18 px, trilho 54 px.
- **Limite:** `max-width: 290px` do `h1` no celular.

**Defeito antigo corrigido.** Fechar um diálogo aberto dentro de uma folha fechava a folha junto.

**Não conferido.**
- `prefers-contrast`, `prefers-reduced-transparency`, `forced-colors` e zoom de 200%.
- Leitor de tela, aparelho real e Safari.

O desempenho antes e depois está em `docs/desempenho-painel.md`.

### 0.18 Dúvidas que dependem do usuário

**Situação em 2026-11-30.** D1 a D9 foram aplicadas como recomendado, por decisão do agente
principal, e ainda falta o usuário confirmar. A D10 continua adiada.

| # | Dúvida | Recomendação |
| --- | --- | --- |
| D1 | **Clara ou escura?** A referência tem as duas (`light-dark()`); pediram uma só. Escolhi a **clara**: é o padrão dela e o vidro branco com luz de borda só se lê sobre fundo claro ou médio. Isso **troca o escuro de 2026-11-27** (e o painel deixa de ser irmão da área do paciente do site, que é escura). A versão escura é uma segunda tabela de valores para o mesmo bloco de tokens, sem mudar componente | Clara |
| D2 | **Barra do celular: no topo do conteúdo (como a referência) ou fixa embaixo (como a barra de abas de hoje)?** No topo, ela rola junto e, numa lista longa, a pessoa sobe para trocar de tela (a barra do dia da Agenda é a única que gruda). Embaixo, alcança o polegar, mas não é o da referência | Como a referência. Se a equipe sentir falta, fixar embaixo é só CSS (`position: sticky; bottom`) |
| D3 | **Verde e cinza "só para estados de horário da agenda": leitura estrita?** Apliquei: verde só em "Confirmada"; cinza só em "Cancelada", "Recusada" e na faixa de bloqueio. Por isso o aviso `success`, "Ativa", "Desativada" (Equipe) e "Conexão restabelecida" perdem o verde e o cinza e usam mocha e acento, sempre com ícone e texto | Leitura estrita (é o que o usuário escreveu) |
| D4 | **Desfoque e saturação só no dock e na barra do dia, e 16 px (e não 22) no celular.** O pedido fixa 22 e 1,2. Mantive os valores como tokens; onde há filtro valem, e onde não há a diferença medida é invisível (0.5). O custo é de GPU: 3 camadas grandes a menos | Aprovar |
| D5 | **Letra menor e piso de 11 px.** A referência usa 8 a 11 px; o painel de hoje, 13 a 17 px. Subi tudo abaixo de 11 px e o que informa, para 12 a 13 px. Fica **mais denso e menor que hoje**; a proprietária usa muito no celular | Aprovar; se reclamarem, subir um degrau em `--gw-text-*` |
| D6 | **Cores das séries de Vendas mudaram de papel:** Receita (mocha), Gastos (tinta, sem translucidez: a `currentColor` a 45% da referência reprova 3 : 1) e Lucro (acento, com a área em degradê). Antes: champagne, âmbar e marfim. O validador reprova banda e croma (marca de tons escuros), como já reprovava | Aprovar (0.15) |
| D7 | **Linha pequena acima do título.** A referência a tem ("Welcome back, Troy." / "Your personal workspace"); o painel não tem texto equivalente. Usei o nome e o perfil da pessoa, que hoje ficam no rodapé da barra lateral (some com ela). Se preferir sem a linha, o nome e o perfil precisam de outro lugar (por exemplo, no `title` do avatar) | Manter |
| D8 | **A marca vira link para a Agenda** (a referência tem `<a href>`). Hoje a marca não é link | Manter |
| D9 | **Remover `@fontsource-variable/bodoni-moda` e `montserrat`** (84 KB, duas requisições) e `fonts.css`. Tira a Bodoni dos títulos, que era a assinatura do site | Aprovar (pedido do usuário: "siga a da referência") |
| D10 | **O que sobra de tokens e do teste de superfície escura.** Para não mexer em tokens copiados, o bloco `work/nav/brand`, `--glass-*`, `--gradient-day`, `--color-gold*` e `--font-*` ficam em `tokens.css` sem uso, e `tokens.test.js` segue comparando-os com o site. Remover é limpar o teste junto | Deixar agora; limpar numa rodada própria, com o usuário |

---

## 1. Direção

> **Substituída em 2026-11-29 pela seção 0** (1.1 e 1.2 descrevem a pele escura; 1.3 é histórico).

### 1.1 Em cinco linhas

1. **A área do paciente do site, em versão de trabalho.** Mesmo fundo café com o brilho âmbar,
   mesmo vidro, mesma Bodoni nos títulos, mesmo botão em pílula, mesmos campos, mesmo chip de
   estado. Quem entra no painel reconhece a casa.
2. **Uma superfície só: escura.** Os três nomes de `data-surface` do painel (`work`, `nav`,
   `brand`) passam a resolver para o mesmo conjunto de tokens escuros (seção 2); o que muda entre
   eles é só o que cada um pinta atrás.
3. **Ferramenta antes de vitrine.** Números em Montserrat tabular (a seção 4.2 continua valendo),
   tabela no desktop e lista no celular, densidade controlada, alvos de 44 px, estado nunca só por
   cor, sem vermelho na paleta.
4. **O brilho fica onde importa.** O arco dourado do botão gira só no botão `primary` e só quando
   está na tela; o resto do painel é parado.
5. **Desempenho do celular primeiro.** `backdrop-filter` em três lugares (barra de abas, barra do
   dia, cartão do login); cartões, linhas e tabelas têm vidro sem desfoque (6.0).

### 1.2 O que o painel herda do site e o que não herda

| Elemento do site | No painel | Referência no site |
| --- | --- | --- |
| Fundo espresso com 4 manchas de luz (âmbar e champagne), estático | **Sim**, cópia exata, em `.admin-layout` e, com as 3 manchas do login, em `.auth-shell` | `PatientLayout.css` (`.patient-area`), `AuthShell.css` |
| Cartão de vidro (`--glass-*`, `--radius-glass`, sombra) | **Sim**, sem o holofote que segue o ponteiro (é JS do `GlowCard`) e, em linhas e tabelas, sem desfoque | `glass.css` (`.glow-card.glass-card`, `.glass-inset`) |
| Título de página em Bodoni, champagne, 28 a 36 px | **Sim** (`h1`), e Bodoni no `h2` de seção | `PatientPage.css`, `StepPanel.css` |
| Botão "shiny-cta" em pílula, caixa alta, ícone fino | **Sim**; arco girando só no `primary` visível | `Button.css` |
| Campo de vidro (`TextField`, `PasswordField`) | **Sim**, com a borda mais forte (6.3) | `TextField.css`, `PasswordField.css` |
| Chip de estado (`Confirmado`, `Falta`, `Não confirmado`) | **Sim** | `AppointmentCard.css` |
| Barra lateral do paciente (item ativo com fundo de vidro e filete champagne) | **Sim** | `PatientLayout.css` (`.patient-nav`) |
| Diálogo opaco com borda forte, fundo escurecido sem desfoque | **Sim** | `ConfirmDialog.css` |
| Cartão de login em vidro sobre o fundo escuro | **Sim**, sem a foto da profissional | `AuthShell.css` (`.auth-card`) |
| Hero, feixes de luz, `SpotlightCursor`, vidro canelado, `GlowCard` com ponteiro, calendário, painel da foto no login, entrada de página (`patient-enter`) | **Fora** | |
| Caixa alta espaçada (`--tracking-label`, `--tracking-caps`) | **Só nos botões**, como no site. Rótulos, títulos de tabela, chips e links ficam em sentença | |
| Cabeçalho do site e sua linha champagne | Só a linha (barra do app, celular) | `Header.css` |

**Substituído em 2026-11-27** (direção de 2026-11-24): "claro por padrão", "vidro fora, inclusive
no login", "botão sóbrio com raio `--radius-md`", "degradê, órbita e estrela fora" (a estrela e a
órbita continuam fora; o dourado voltou), "caixa alta fora", "fundo escuro só na navegação",
"Bodoni só no `h1`".

### 1.3 Crítica do plano (o que revisei)

- **Risco: "kit de cartões de vidro idênticos".** Painel com tudo em vidro vira papel de parede.
  A composição continua por conteúdo: tabela por dia (desktop), lista de linhas (celular),
  cartão de indicador, cartão de pedido, linha de estoque. O vidro tem hierarquia: raio
  `--radius-glass` (1,5 rem) nos cartões e linhas, `--radius-md` nos campos e nas peças internas;
  sombra só nos blocos grandes (cartão de indicador, seção de conta, tabela), nunca em linha.
- **Risco: desfoque em tudo.** Medi: com e sem `backdrop-filter: blur(24px)` nos cartões, a
  diferença em pixels lisos foi de no máximo 5/255 (0,17% dos pixels acima de 2/255), porque atrás
  de cada cartão só há a mancha estática e suave. O desfoque custa GPU e não muda nada visível ali.
  Ele fica só onde há conteúdo rolando por baixo: a barra de abas, a barra do dia (celular) e o
  cartão do login (que é a receita do site).
- **Risco: botão brilhante em 30 lugares.** O site pede "no máximo um por tela". No painel o arco
  gira só no `primary` (uma por tela ou diálogo); os outros botões têm o mesmo visual parado.
- **Risco: Bodoni nos números.** Mantido o teste de 2026-11-24 (a Bodoni perde `$`, sinal de menos
  e a vírgula): títulos em Bodoni, dinheiro e indicadores em Montserrat tabular, agora em champagne.
- **Achado: o título do site não tem degradê dourado.** O `h1` de "Minha agenda", "Agendar
  consulta" e "Perfil" é champagne chapado (`--heading`); o degradê (`--gradient-gold-text`) é só
  da landing (`SectionHeading`, `Hero`, `Procedures`). Para copiar o site, o painel usa
  champagne chapado. Dúvida N2.
- **Achado: dois valores do site não passam em 4,5 : 1 ou 3 : 1 sobre a mancha.** A borda do
  campo (marfim a 24%) mede **2,0 : 1**; o âmbar claro de erro do `FormNotice` (72% âmbar) mede
  **4,46 : 1** sobre a página na mancha. O painel usa marfim a 50% na borda (3,4 a 4,8 : 1) e 60%
  de âmbar no `--alert` (5,2 : 1). Dúvida N3 (vale também para o site).
- **Cortei:** ícone decorativo em título, ilustração de estado vazio, entrada de página, rótulo em
  caixa alta fora dos botões, gradiente de título.

---

## 2. Superfícies

> **Substituída em 2026-11-29 pela seção 0** (0.4 a 0.6): a superfície passa a ser clara, `data-surface="glass"`. O bloco
> escuro `work`/`nav`/`brand` fica em `tokens.css` só porque o teste de igualdade com o site o lê (0.18, D10).

Cada raiz de seção declara `data-surface` (como hoje, **sem mudar nenhum `.jsx`**); os componentes
leem só os tokens semânticos. Os três nomes resolvem para os **mesmos** tokens escuros:

| `data-surface` | Tokens | O que pinta atrás | Onde |
| --- | --- | --- | --- |
| `work` (`body`, conteúdo, diálogos, folhas, cartão do login) | escuros (abaixo) | `.admin-layout` pinta espresso-900 com as 4 manchas; `<dialog>` pinta espresso-800 | Conteúdo, folhas, diálogos, cartão do login |
| `nav` | os mesmos | `--glass-fill` na barra lateral; `--glass-fill-strong` com desfoque na barra de abas; nada na barra do app | Barra lateral, barra de abas, barra do app |
| `brand` | os mesmos | `.auth-shell` pinta espresso-900 com as 3 manchas do login | Só o fundo de Entrar e Primeiro acesso |

Tokens semânticos (um só bloco `[data-surface='work'], [data-surface='nav'],
[data-surface='brand']` em `tokens.css`; os valores iguais ao `[data-surface='dark']` do site estão
marcados com *site*):

| Token | Valor |
| --- | --- |
| `--surface` | `var(--color-espresso-900)` *(site)* |
| `--surface-raised` | `var(--glass-fill)` (vidro: preto a 20%) |
| `--surface-sunken` | `var(--glass-hover-soft)` (branco a 10%: cabeçalho de tabela, esqueleto, hover) |
| `--text` | `var(--color-ivory)` *(site)* |
| `--text-muted` | `rgb(255 247 232 / 0.76)` *(site)* |
| `--heading` | `var(--color-champagne)` *(site)* |
| `--accent` | `var(--color-champagne)` *(site)* |
| `--alert` | `color-mix(in srgb, var(--color-amber) 60%, var(--color-ivory))` (`#DEAB77`; só do painel) |
| `--border` | `rgb(244 217 160 / 0.2)` *(site)* |
| `--border-strong` | `rgb(244 217 160 / 0.6)` *(site)* |
| `--border-field` | `color-mix(in srgb, var(--color-ivory) 50%, transparent)` (só do painel) |
| `--border-field-hover` | `color-mix(in srgb, var(--color-ivory) 72%, transparent)` (só do painel) |
| `--focus-ring` | `var(--color-champagne)` *(site)* |
| `--button-ink` | `var(--color-espresso-900)` *(site)* |

`color-scheme: dark` nos três (os seletores nativos, a barra de rolagem e o ícone do campo de data
ficam escuros). `--surface-raised` e `--surface-sunken` mantêm os nomes de hoje para os
componentes não precisarem de edição só por isso; o significado mudou, e o mapa (13) diz onde cada
um ainda aparece.

**Papel das cores.** Espresso: o fundo e o recheio do botão. Champagne `#F4D9A0`: títulos, número
do indicador, links, item ativo, foco e o selo "Hoje". Âmbar `#C8792C`: as manchas do fundo, o
contador de pendências, o filete "precisa de ação" e o aviso. Esmeralda: **só** "Confirmada",
"Ativa", `success` e "Conexão restabelecida". Cinza: **só** bloqueio, "Cancelada", "Recusada" e
"Desativada", sempre em borda ou listra, **nunca** em texto (`#808080` mede 3,25 : 1 sobre o
vidro). O marrom mocha continua sustentando a identidade como o café do fundo e o `mocha-700` no
recheio do botão principal; âmbar e champagne são os acentos.

**Não há vermelho na paleta.** Erro e ação destrutiva usam o âmbar claro `--alert` com ícone,
texto e borda de 2 px (precedente: `FormNotice` e `TextField` do site).

---

## 3. Tokens

### 3.1 Núcleo copiado do `frontend/` (entra em `admin/src/styles/tokens.css`)

> **Substituída em 2026-11-29 na parte de uso** (0.6): os 15 tokens do vidro escuro e os tons de Bodoni e Montserrat
> **continuam no arquivo** (o teste exige), mas **deixam de ser usados** pelos componentes.

Valores **idênticos** aos de `frontend/src/styles/tokens.css`; `tokens.test.js` falha se divergirem.
O que o painel já tem continua como está (marca, tons, tipografia, espaçamento, raios, sombras,
movimento, breakpoints).

**Entram agora (15 tokens, mesmo nome e mesmo valor do site):**

```css
@layer tokens {
  :root {
    /* Botão em pílula (recheio, pontinhos, arco e brilho) */
    --color-gold-light: #f3dfb0;
    --color-gold: #d9a85e;

    /* Tipografia */
    --text-page-title: clamp(1.75rem, 1.4rem + 1vw, 2.25rem); /* h1 das telas: 28 a 36 px */
    --tracking-label: 0.2em; /* só nos botões */

    /* Vidro (glass.css do site) */
    --glass-fill: rgb(0 0 0 / 0.2);
    --glass-fill-strong: rgb(0 0 0 / 0.5); /* barra de abas e barra do dia: cobrem o que rola */
    --glass-fill-dim: rgb(0 0 0 / 0.1); /* campo somente leitura ou desabilitado */
    --glass-border: rgb(255 255 255 / 0.1);
    --glass-divider: rgb(255 255 255 / 0.2);
    --glass-hover-soft: rgb(255 255 255 / 0.1);
    --glass-blur: 24px;
    --glass-shadow: 0 25px 50px -12px rgb(0 0 0 / 0.25);
    --radius-glass: 1.5rem;
    --radius-xl: 2rem; /* cartão do login */

    /* Seleção: segmento marcado (como a nota 0 a 10 do site) */
    --gradient-day: linear-gradient(to bottom right, var(--color-amber), var(--color-champagne));
  }

  /* Celular: desfoque menor (igual ao site). O teste lê só o primeiro bloco :root. */
  @media (max-width: 47.9375rem) {
    :root {
      --glass-blur: 16px;
    }
  }
}
```

**Ficam como estão (já iguais ao site):** `--color-mocha`, `--color-amber`, `--color-champagne`,
`--color-emerald`, `--color-gray`, `--color-espresso-950/900/800`, `--color-mocha-700`,
`--color-champagne-100`, `--color-ivory`, `--font-display`, `--font-body`, `--text-xs` a
`--text-xl`, `--leading-*`, `--tracking-display`, `--weight-*`, `--space-1` a `--space-7`,
`--size-touch`, `--size-icon`, `--breakpoint-*`, `--radius-sm/md/lg/pill`, `--shadow-sm/lg`,
`--ease-*`, `--duration-fast/base`.

**Saem (sem uso depois do passe; grep antes de apagar):** `--color-mocha-600`, `--color-mocha-400`,
`--color-mocha-300`, `--color-champagne-200`, `--color-amber-700` (o `--alert` agora é uma
mistura), e os só do painel `--status-done`, `--tint-pending`, `--tint-confirmed`, `--tint-done`,
`--tint-inactive`.

### 3.2 O que fica de fora (e por quê)

`--color-espresso-700`, `--color-champagne-400/500` e `--gradient-gold-text` (o título é champagne
chapado, como no site; ver 1.3), `--color-sunbeam`, `--color-hero-*` (hero e painel da foto),
`--glass-border-dim`, `--glass-hover`, `--glass-icon`, `--glass-label` (cartões apagados e
calendário do site), `--shadow-md`, `--shadow-day`, `--ring-*`,
`--slot-*`, `--patient-*`, `--panel-*`, `--area-gap`, `--size-control-*`, `--time-panel-min`,
`--text-2xl`, `--text-3xl`, `--text-display`, `--text-month-compact`, `--text-numeral`,
`--tracking-caps`, `--tracking-weekday`, `--leading-display`, `--space-8` a `--space-10`,
`--duration-slow`, `--container-max`, `--gutter`, `--section-pad`, `--header-*`, `--z-*` do site.
Se o passe precisar de um deles, copia-se com o mesmo valor e o teste passa a cobri-lo.

### 3.3 Tokens só do painel (não existem no `frontend/`; o teste ignora)

> **Substituída em 2026-11-29 em parte** (0.6): `--status-*`, `--scrim` e `--chart-*` mudam de valor; os de layout
> (`--sidebar-width`, `--tabbar-height`, `--appbar-height`, `--page-pad`) deixam de ser usados; entra o bloco `--gw-*`.

Os semânticos da seção 2 (`--alert`, `--border-field`, `--border-field-hover`, `--surface-raised`,
`--surface-sunken`) e:

```css
@layer tokens {
  :root {
    /* Estados: só o papel de cada cor (o chip usa a cor na borda; texto e ícone são --text) */
    --status-pending: var(--color-amber);
    --status-confirmed: var(--color-emerald);
    --status-inactive: var(--color-gray);
    /* Faixa de bloqueio: listras em cinza (mais fortes que no claro: sobre o escuro somem) */
    --hatch-strong: 20%;
    --hatch-soft: 8%;

    /* Layout (inalterado) */
    --sidebar-width: 15rem;
    --tabbar-height: 4rem;
    --appbar-height: 3rem;
    --content-max: 80rem;
    --page-pad: clamp(1rem, 0.5rem + 2vw, 2rem);
    --sheet-width: 28rem;
    --dialog-width: 28rem;
    --row-min: 3.5rem;
    --kpi-min: 18rem;
    --text-kpi-min: 1.75rem;
    --text-kpi-max: 2.75rem;
    --layer-nav: 20;
    --layer-banner: 40;
    --layer-skip-link: 100;
  }
}
```

### 3.4 Teste de igualdade

`admin/src/styles/tokens.test.js` continua comparando todo nome do `:root` do painel que também
existe no do site. **Mudanças necessárias** (o teste atual falharia com os 15 tokens novos):

1. O teste "não leva tokens do hero, do vidro nem da área do paciente" proíbe `glass`,
   `gradient`, `color-gold` e `ring`. Trocar a expressão por
   `/^--(color-hero|color-sunbeam|color-champagne-[45]|gradient-gold|ring|patient|panel|slot|glass-(border-dim|hover|icon|label)$)/`
   (o `$` deixa passar `--glass-hover-soft`) e renomear o teste: "não leva tokens do hero, do
   calendário nem da área do paciente".
2. Acrescentar um teste que exija os 15 tokens da lista de 3.1 no painel (para ninguém apagar um
   sem querer) e que `--glass-blur` seja `24px` no primeiro bloco.
3. A regra das cores hexadecimais (só as que existem no site) continua e passa: `#f3dfb0` e
   `#d9a85e` existem no site. O `--alert` e as bordas de campo são `color-mix` de tokens, sem hex.

### 3.5 Arquivos e camadas CSS

Mesma ordem do site: `@layer reset, tokens, base, layout, components, pages, utilities;`
declarada no `index.html` e em `index.css`.

| Arquivo | Camada | Conteúdo |
| --- | --- | --- |
| `styles/fonts.css` | (global) | Inalterado |
| `styles/tokens.css` | `tokens` | 3.1, 3.3 e os semânticos da seção 2 |
| `styles/base.css` | `reset`, `base` | Reset do site; `html`/`body`; `h1`/`h2`/`h3` em Bodoni; foco; seleção; `prefers-reduced-motion` |
| `styles/layout.css` | `layout` | `AdminLayout`: grade e o **fundo** (as 4 manchas) |
| `styles/glass.css` (**novo**; importar em `index.css`) | `components` | As receitas de vidro por lista de seletores (6.0): cartão, linha, peça interna, e as variantes de contraste e `forced-colors` |
| `components/<Nome>/<Nome>.css` | `components` | Um por componente; passam a ter **só layout**: o vidro (borda, fundo, raio, sombra) sai deles e vai para `glass.css` |
| `pages/<Tela>/<Tela>.css` | `pages` | Só composição da tela |

Base: `font-family: var(--font-body)`, `font-size: var(--text-sm)` (15 px) em tabelas e listas e
`--text-md` (17 px) no texto corrido e **nos campos** (16 px ou mais evita o zoom automático do
iOS). `-webkit-tap-highlight-color` com `color-mix` de champagne a 18% (igual ao site).
`a, button, input, label { touch-action: manipulation }`.

**Arquivos fora de `.css` que o passe toca** (lista completa em 13.3): `admin/index.html`
(`color-scheme` e `theme-color`), `admin/public/manifest.webmanifest` (`background_color`,
`theme_color`), `admin/src/styles/tokens.test.js` e, opcionalmente, `Button.jsx` com `shine.js`.

---
## 4. Tipografia

> **Substituída em 2026-11-29 pela seção 0.7** (sans do sistema da referência; Bodoni e Montserrat saem; botões em caixa
> baixa). Fica de pé só o que 4.2 diz sobre números inequívocos (agora resolvido pela fonte do sistema, que tem o sinal de menos).

### 4.1 Papéis

**Ajustada em 2026-11-27.** Mudam o `h1`, o `h2`, o botão, o link e a cor do número; o resto fica.

| Papel | Fonte | Tamanho | Peso | Observação |
| --- | --- | --- | --- | --- |
| `h1` (título da tela) | Bodoni Moda | `--text-page-title` (28 a 36 px) | 400 | Como `.patient-page__title`: cor `--heading` (champagne chapado), `--tracking-display`, **sem** `font-variation-settings` (o `opsz` automático dá os filetes finos do site). Uma por tela. |
| `h1` do login e do Primeiro acesso | Bodoni Moda | `--text-xl` (22 a 28 px) | 400 | "Painel Brilhant Clinic" cabe em uma linha no cartão de 26 rem (a 40 px quebrava em duas). |
| `h2` (grupo, dia, seção) | Bodoni Moda | `--text-lg` (18 a 21 px) | 400 | Como `.step__title` do site: champagne, `--leading-heading`. |
| `h2` de diálogo | Bodoni Moda | `--text-xl` | 400 | Como `.confirm-dialog__title`. |
| `h2` de folha | Bodoni Moda | `--text-lg` | 400 | |
| `h3` (título de cartão) | Montserrat | `--text-sm` | 600 | Cor `--text`. |
| Texto corrido, diálogo | Montserrat | `--text-md` | 400 | `--leading-body` só em parágrafos longos; resto `--leading-snug`. |
| Corpo de tabela e lista | Montserrat | `--text-sm` | 400 | |
| **Botão** | Montserrat | **11 px** (`0.6875rem`) | 500 | **Caixa alta, `--tracking-label`**, `line-height: 1.2`; é a assinatura do site (design-system.md). |
| **Link e botão `ghost`** | Montserrat | `--text-sm` | 500 | Sentença, sublinhado de 0,25 em, cor `--accent`; hover vai a `--text`. |
| Campos e entradas | Montserrat | `--text-md` | 400 | |
| Rótulo de campo | Montserrat | `--text-sm` | **500** (era 600) | Como `.text-field__label`. |
| Apoio, dica, contador, rótulo de aba | Montserrat | `--text-xs` (13 px) | 400; aba 400 (ativa 500) | |
| Chip, selo | Montserrat | `--text-xs` | 600 | |
| Número do indicador | Montserrat | `clamp(var(--text-kpi-min), 9cqi, var(--text-kpi-max))` | 600 | `tabular-nums`; **cor `--heading` (champagne)**, 9,3 : 1 sobre o vidro. Ver 4.2. |

Regras: **sentença em caixa baixa em tudo, exceto o texto dos botões** (que é caixa alta
espaçada, como no site). Sem sublinhado decorativo; link é sempre sublinhado. Datas por extenso
no cabeçalho ("terça-feira, 24 de novembro") e curtas em linhas ("ter., 24 de nov."); horas em
24 h com travessão ("09:00–10:00"); telefone "(83) 98808-1231"; dinheiro com
`Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })` e o sinal de menos real
(U+2212). Algarismos tabulares (`font-variant-numeric: tabular-nums`) em horas, telefones, valores
e indicadores. Limite de linha: texto corrido até 65 caracteres (`max-width: 65ch`).

**Botões de 11 px em caixa alta.** É o tamanho do site e o que a proprietária já vê nele; o
rótulo mais longo do painel ("ENCERRAR AS OUTRAS SESSÕES", 26 caracteres) cabe em duas linhas
dentro da pílula de 44 px. Dúvida N4.

### 4.2 Por que o número do indicador não é Bodoni

**Mantida.** Teste visual de 2026-11-24 (Edge, fontes do `frontend/`): em Bodoni Moda com `opsz`
automático a partir de 36 px o `$`, o sinal de menos e os filetes dos algarismos somem, e a
vírgula parece ponto. Dinheiro precisa ser inequívoco, então o número usa Montserrat 600 tabular
(largura medida: "R$ 999.999,99" tem 247 px a 32 px). O tamanho segue o cartão: com
`container-type: inline-size` no cartão, `cqi` faz o maior valor esperado (13 caracteres) caber;
o piso é 28 px e o teto 44 px. Nunca quebra linha. O que mudou em 2026-11-27 é só a cor: de
espresso-900 sobre marfim para champagne sobre o vidro (conferido na tela: "R$ 9.200,00" legível
em 1440 e 390 px).

---

## 5. Grade e navegação

### 5.1 Breakpoints e estrutura

> **Substituída em 2026-11-29 pela seção 0.8** (pontos de quebra de 700, 1050 e 1550 px; casca de vidro). 5.2 e 5.3 também
> (0.9). **Continuam valendo** o contador de pendências (5.5, com o estilo de 0.9) e a largura por tela (5.4).

| Largura | Estrutura |
| --- | --- |
| Menos de `lg` (1024 px) | Uma coluna. Barra do app (48 px) no topo, **barra de abas** fixa embaixo (64 px mais a área segura). |
| `lg` ou mais | Duas colunas: **barra lateral** de `--sidebar-width` (15 rem), `sticky`, altura da tela; conteúdo à direita. Sem barra do app nem barra de abas. |
| `xl` ou mais | Só muda a densidade dos cartões (3 colunas nos indicadores) e a tabela da agenda ganha a quinta coluna (5.4). |

`AdminLayout` é `data-surface="work"`; a barra lateral, a barra de abas e a barra do app são
`data-surface="nav"`. Conteúdo: `max-width: var(--content-max)`, margens laterais `--page-pad`
(16 px em 320 e 390; cerca de 29 px em 1024; 32 px de 1100 em diante, respeitando
`env(safe-area-inset-left/right)`), `padding-block-start: var(--space-4)` no celular e
`--space-6` no desktop. No celular, `padding-block-end: calc(var(--tabbar-height) + var(--space-5) +
env(safe-area-inset-bottom))` para a última linha não ficar atrás da barra.

Ritmo vertical: `--space-4` entre linhas de lista (em celular, `--space-2`); `--space-5` antes de
cada `h2` de grupo; `--space-3` entre `h2` e conteúdo. `h1` e controles do cabeçalho da tela:
`display: grid`, `gap: var(--space-3)`; a partir de `lg`, `grid-template-columns: 1fr auto` e
alinhados ao centro.

### 5.2 Barra lateral (a partir de `lg`)

**Reescrita em 2026-11-27.** Copia `.patient-nav` do site em `lg` (`PatientLayout.css`), com a
marca e o rodapé do painel. **Sem desfoque**: nada rola por baixo dela (é `sticky` ao lado do
conteúdo), então o `backdrop-filter` pintaria o mesmo que o fundo estático.

- Contêiner (`.sidebar`): `background-color: var(--glass-fill)`, `border-inline-end: 1px solid
  var(--border)`, largura `--sidebar-width` (15 rem; o site usa 12 rem, mas "Configurações" e o
  contador precisam de mais). Altura da tela, `sticky`.
- Bloco da marca no topo: emblema (`admin/src/assets/brand/emblem.webp`, 40 px, `alt=""`) e ao
  lado "Painel Brilhant Clinic" em duas linhas, `--text-sm` 600, cor `--heading`. O emblema é
  dourado sobre transparente e funciona direto sobre o escuro (é o mesmo do cabeçalho do site).
- Item (`.sidebar__link`): como `.patient-nav__link` em `lg`: `min-height: var(--size-touch)`,
  `padding: 0 var(--space-3)`, `gap: var(--space-3)`, `border: 1px solid transparent`,
  `border-radius: var(--radius-md)`, `--text-sm`, **peso 400**, cor `--text-muted`. Ícone Lucide
  de 20 px com **`stroke-width: 1.25`** (o do site; pelo CSS, `.sidebar__icon { stroke-width: 1.25 }`,
  que vence o atributo `strokeWidth={1.75}` do `.jsx`). **Sem sublinhado.**
- Estados: **hover** (só com ponteiro fino): fundo `color-mix(in srgb, var(--accent) 7%,
  transparent)`, texto `--text`. **Ativo** (`aria-current="page"`): fundo `color-mix(in srgb,
  var(--accent) 12%, transparent)`, texto `--accent`, **peso 500** e `box-shadow: inset 2px 0 0
  var(--accent)` (o filete champagne que acompanha a curva da pílula, como no site). **Foco**:
  anel padrão de 2 px champagne com `outline-offset: -2px` (dentro do item, não vaza no vizinho).
  Ativo é dito por fundo, peso e filete, nunca só por cor.
- Ordem e grupos (um filete `--border` entre grupos, sem rótulos): 1. Agenda, Pedidos
  (contador), Nova consulta, Bloqueios, Indicadores, Estoque. 2. (só P) Vendas (seção 14), Financeiro, Equipe,
  Configurações, Auditoria. 3. Rodapé (`margin-top: auto`): "Minha conta", filete, nome da pessoa
  (`--text-sm` 600, `--text`), perfil (`--text-xs`, `--text-muted`) e "Sair" (`ghost`).
- Ícones (inalterados): Agenda `CalendarDays`, Pedidos `Inbox`, Nova consulta `CalendarPlus`,
  Bloqueios `CalendarOff`, Indicadores `Gauge`, Estoque `Package`, Vendas `ChartNoAxesCombined`, Financeiro `Banknote`, Equipe
  `Users`, Configurações `Settings`, Auditoria `ScrollText`, Minha conta `CircleUser`, Sair
  `LogOut`.
- **Tela baixa** (`@media (min-width: 64rem) and (max-height: 47rem)`, como o "notebook baixo" do
  site): `.sidebar { gap: var(--space-3); padding-block: var(--space-4) var(--space-3) }` e
  `.sidebar__nav { gap: var(--space-2) }`. Medido em 1024 x 768: sem isso, "Sair" fica no limite
  da tela (a barra rola por dentro, então nada se perde, mas o rodapé deve caber).

### 5.3 Barra de abas e "Mais" (menos de `lg`)

**Reescrita em 2026-11-27.** O desenho (5 colunas, "Números", "Mais") não muda; muda a pele, que
copia a aba ativa do site no celular (`.patient-nav__link[aria-current]`: preenchimento cheio
champagne e tinta escura).

- `<nav aria-label="Principal">` fixa embaixo, 5 colunas iguais, `padding-bottom:
  env(safe-area-inset-bottom)`. É o único contêiner fixo sobre conteúdo que rola: **vidro mais
  escuro com desfoque** (como a barra de ação do agendamento do site):
  `background-color: var(--glass-fill-strong)`, `backdrop-filter: blur(var(--glass-blur))`
  (16 px no celular), `border-block-start: 1px solid var(--border)`.
- Aba: ícone de 20 px (`stroke-width: 1.25`) sobre o rótulo (`--text-xs`, peso 400), altura mínima
  de 44 px (a aba tem cerca de 52 px), `border-radius: var(--radius-lg)` (22 px: uma pílula
  inteira cortaria o rótulo nos cantos), cor `--text-muted`.
- Aba ativa (`aria-current="page"`; "Mais" também, via `data-current="true"`, quando a página
  atual está nela): `background-color: var(--accent)`, `color: var(--button-ink)`, **peso 500**.
  Fundo cheio, peso e tinta escura: não depende só da cor. O contador de pendências sobre a aba
  ativa leva `box-shadow: 0 0 0 2px var(--color-espresso-900)` (o âmbar sobre o champagne mede só
  2,45 : 1; o anel o separa).
- **Rótulo "Números"**, `Mais` e a folha de "Mais": como em 2026-11-24 (decisão 2 da 12.1).
- Barra do app (48 px, rola com a página, **não** fixa): emblema de 32 px, "Painel Brilhant
  Clinic" em `--text-sm` 600 `--heading` e o botão `ghost` "Sair". Sem fundo; **linha inferior**
  `1px solid color-mix(in srgb, var(--color-champagne) 26%, transparent)`, a mesma do cabeçalho
  do site (`.site-header__bar::after`).

### 5.4 Largura e colunas por tela

| Tela | Largura útil |
| --- | --- |
| Agenda, Auditoria, Financeiro | Até `--content-max`; tabelas ocupam toda a largura |
| Indicadores | `grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--kpi-min)), 1fr))`: 1 coluna até cerca de 640 px, 2 até cerca de 1280, 3 depois |
| Nova consulta | Formulário até 32 rem; a agenda do dia ao lado (a partir de `lg`) ou abaixo |
| Bloqueios, Estoque, Equipe, Configurações, Minha conta | Coluna de até 48 rem, alinhada à esquerda |
| Entrar, Primeiro acesso | Cartão de até 26 rem, centrado |

### 5.5 Contador de pendências

Pílula âmbar (`--color-amber`), texto `--color-espresso-950` 700, `--text-xs`, altura 20 px, largura
mínima 20 px, raio `--radius-pill`, recuo lateral 5 px. Na barra de abas fica no canto superior
direito do ícone; na barra lateral fica à direita do rótulo. Mostra o número, e "99+" acima de 99.
Zero: **não aparece** (sem pílula). Texto oculto: "3 pendências" (e a região `aria-live="polite"`
anuncia só quando o número aumenta, spec 5.4). A pílula tem 5,8 : 1 de texto (5,76 medido) e, sobre o
escuro, é só o fundo do número: o texto é o que conta. **Sem mudança em 2026-11-27**, exceto o
anel de 2 px sobre a aba ativa (5.3). O título da aba do navegador leva "(3) ". Soma
proposta: P = pedidos + aguardando aprovação + sem resultado; R = pedidos + sem resultado (o que
a R aprova ou resolve; os registros dela que esperam a P não contam). Ver dúvida 5.


---

## 6. Componentes e estados

> **Pele substituída em 2026-11-29 pela seção 0.5 e 0.10** (receitas de vidro, botão, campo, chip, aviso, diálogo, folha).
> **Continuam valendo** o comportamento, os textos, o ARIA, o foco inicial, a ordem dos botões e os estados de cada
> componente descritos aqui; só mudam cor, raio, sombra, tamanho de letra e fundo.

**Reescrita em 2026-11-27** (visual). O comportamento de cada componente (estados, textos, ARIA,
foco, ordem dos botões) é o de 2026-11-24 e está repetido aqui onde importa. Todo componente tem
estado de foco visível, e nenhum estado depende só da cor.

**Foco (todos):** o `:focus-visible` do site: `outline: 2px solid var(--focus-ring);
outline-offset: 3px` (champagne, 13,5 : 1 sobre a página e 9,3 : 1 sobre o vidro na mancha).
Dentro de peça que corta o anel (item da barra lateral, aba, segmento, campo, linha de tabela),
`outline-offset: -2px` (campo: `-3px`, como `.text-field__input`). Não copiar o
`border-radius: var(--radius-sm)` que o `base.css` do site põe no foco: aqui cada peça já tem o
raio dela.

### 6.0 Vidro: três receitas, uma lista de seletores

`styles/glass.css`, camada `components`. Cada componente deixa de declarar `border`,
`border-radius`, `background-color` e `box-shadow` do cartão e entra numa das listas. **Nenhum
`.jsx` muda** (o site põe `glass-card` no JSX; aqui o seletor faz o papel, porque são 20
componentes e a mudança é só visual).

```css
@layer components {
  /* 1. Cartão de vidro (bloco grande): o `.glow-card.glass-card` do site, sem holofote e sem desfoque */
  :is(.indicator-card, .account-section, .day-agenda-card,
      .day-table__table, .entries-list__table, .audit-list__table, .services-list__table) {
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-glass);
    background-color: var(--glass-fill);
    box-shadow: var(--glass-shadow);
  }

  /* 2. Linha de vidro (item de lista): o cartão sem sombra, como `.appointment-card--flat` */
  :is(.appointment-row__button, .request-card, .stock-row, .staff-card, .day-hours-card,
      .entries-list__row, .audit-list__row, .services-list__row, .finance-page__missing-item,
      .agenda-page__skeleton, .requests-page__skeleton, .indicators-page__skeleton,
      .blocks-page__skeleton, .stock-page__skeleton, .team-page__skeleton,
      .audit-page__skeleton, .settings-page__skeleton) {
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-glass);
    background-color: var(--glass-fill);
  }

  /* 3. Vidro interno: o `.glass-inset` do site (peça dentro de um cartão) */
  :is(.day-agenda-card__item, .blocks-page__conflict, .recovery-codes__code) {
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-md);
    background-color: var(--glass-hover-soft);
  }

  /* Mais contraste ou transparência reduzida: opaco, borda forte (igual ao site) */
  @media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
    :is(.indicator-card, /* … todos os seletores das listas 1, 2 e 3 … */ .recovery-codes__code) {
      border-color: var(--border-strong);
      background-color: var(--color-espresso-800);
      box-shadow: none;
    }
  }

  @media (forced-colors: active) {
    :is(.indicator-card, /* … todos os seletores das listas 1, 2 e 3 … */ .recovery-codes__code) {
      border-color: CanvasText;
      background: Canvas;
      box-shadow: none;
    }
  }
}
```

**Onde há `backdrop-filter` (só em contêineres, nunca em linha de lista nem de tabela):**

| Contêiner | Receita | Motivo |
| --- | --- | --- |
| Barra de abas (celular) | `--glass-fill-strong` + `blur(var(--glass-blur))` | Cobre o conteúdo que rola |
| Barra do dia (Agenda, celular, `sticky`) | `--glass-fill-strong` + `blur(var(--glass-blur))`; a partir de `lg` volta a transparente e sem desfoque | Cobre a lista que rola |
| Cartão do login e do Primeiro acesso | `blur(24px) saturate(1.5)` (a receita do `.auth-card` do site) | Um cartão só, sobre manchas |
| Barra lateral, cartões, linhas, tabelas, diálogos, folhas | **Nenhum** | Atrás só há o fundo estático e suave (diferença medida: até 5/255); diálogo e folha são opacos como o `ConfirmDialog` do site |

Sem `backdrop-filter` no navegador, as duas barras ficam em `color-mix(in srgb,
var(--color-espresso-900) 92%, transparent)` (`@supports not`, como o `.glass` do site). Com
`prefers-reduced-transparency: reduce`, `background-color: var(--color-espresso-900)` e sem
desfoque.

**Marcador "precisa de ação"** (substitui o `border-inline-start: 4px` âmbar, que numa borda de
1,5 rem formava um crescente): uma barra solta de 4 px, que não toca os cantos.

```css
.request-card,
.finance-page__missing-item,
.stock-row[data-out='true'],
.appointment-row[data-attention='true'] .appointment-row__button {
  position: relative;
}

.request-card::before,
.finance-page__missing-item::before,
.stock-row[data-out='true']::before,
.appointment-row[data-attention='true'] .appointment-row__button::before,
.day-table__row[data-attention='true'] td:first-child::before {
  content: '';
  position: absolute;
  inset-block: var(--space-4); /* na tabela: var(--space-3), e `td:first-child { position: relative }` */
  inset-inline-start: 0;
  width: 4px;
  border-radius: 0 var(--radius-pill) var(--radius-pill) 0;
  background-color: var(--color-amber); /* 3,8 : 1 sobre o vidro na mancha; o chip repete em texto */
}
```

### 6.1 Botão

**Reescrito em 2026-11-27.** O `Button.css` do painel passa a ser o do site
(`frontend/src/components/Button/Button.css`, "shiny-cta" em pílula) com os ajustes abaixo. O
`.jsx` não muda (opcional: `shine.js`, abaixo). Copie o arquivo do site inteiro e aplique:

1. **Ordem e ícone.** O painel põe o ícone **antes** do rótulo no DOM; o site o põe depois.
   Reproduza o site pelo CSS: `.button__label { order: 1 }`, `.button__icon { order: 2 }`,
   `gap: var(--space-4)` (o `--space-6` do site é para o botão do hero). Ícone de 1,125 rem,
   cor `--color-champagne`, `stroke-width: 1.25`.
2. **Variantes** (cada uma é só um jogo de variáveis; o desenho é o mesmo):

| Variante | Equivale no site | Variáveis e regras |
| --- | --- | --- |
| `primary` | `solid` | `--shiny-bg-top: var(--color-mocha-700)`; `--shiny-ring: color-mix(in srgb, var(--shiny-highlight) 55%, var(--shiny-bg))`; `--shiny-glow-rest: 0.45`. **Só aqui o arco gira.** Uma por tela ou diálogo. |
| `secondary` | `outline` (padrão) | Os padrões do site. Arco parado (`.button--secondary::before { display: none }`). |
| `alert` | `outline` com o âmbar de alerta | `--shiny-highlight: var(--alert)`; `--shiny-fg: var(--alert)`; `--shiny-ring: color-mix(in srgb, var(--shiny-highlight) 60%, var(--shiny-bg))`; **anel de 2 px** (`.button--alert::after { inset: 2px }`: a espessura, mais o texto do verbo, dizem "ação destrutiva", sem depender da cor). Arco parado. |
| `ghost` | `.auth-shell__link-button` (link) | Sem pílula: `::before`, `::after` e os pseudo-elementos do rótulo em `display: none`; `overflow: visible`; `background: transparent`; `padding: 0 var(--space-4)` (o mesmo de hoje, para as margens negativas que alinham o texto continuarem certas); `text-transform: none; letter-spacing: 0; font-size: var(--text-sm); font-weight: var(--weight-medium); color: var(--accent)`; **só o rótulo** sublinhado (`.button__label { text-decoration: underline; text-underline-offset: 0.25em }`); hover: rótulo em `--text`. |
| `icon` | `outline` sem rótulo | `width: var(--size-touch); padding: 0` (44 x 44 px, círculo pela pílula). `aria-label` obrigatório. Arco parado. |

3. **Carregando (`aria-busy="true"`, `disabled`).** Ícone `LoaderCircle` girando (700 ms) e rótulo
   no gerúndio; a largura não muda. **Conflito a resolver:** o painel reserva a largura com
   `.button__label[data-reserve]::after` (texto invisível), e o site usa esse mesmo pseudo-elemento
   para o brilho de baixo. Como o botão ocupado é desabilitado (sem brilho), a regra de reserva
   vence: `.button__label[data-reserve]::after { position: static; transform: none; width: auto;
   height: 0; box-shadow: none; opacity: 1; visibility: hidden; overflow: hidden; content:
   attr(data-reserve) }`.
4. **Hover** (só `@media (hover: hover)`, como no site): borda acende (`--shiny-ring-lit`), texto
   `--color-ivory`, brilho de baixo sobe e "respira". **Foco:** o mesmo acende e, além dele, o anel
   champagne de 2 px da base. **Pressionado:** desce 1 px (`translate`).
5. **Desabilitado:** `opacity: 0.5`, `cursor: not-allowed`, sem giro e sem brilho (o site; o
   tracejado de 2026-11-24 saiu). Quem lê o motivo: texto ao lado, nunca `title` (inalterado).
   **Sem conexão** vira desabilitado e a faixa global explica (6.15). O botão desabilitado com 50%
   de opacidade mede 5,0 a 5,2 : 1 (passa, e controle inativo é isento da WCAG 1.4.3 de qualquer
   forma); o motivo vai sempre escrito.
6. **Movimento.** As animações ficam dentro de `@media (prefers-reduced-motion: no-preference)`,
   como no site: com "reduzir movimento" o arco e o reflexo ficam **parados** (o botão continua
   com anel, pontinhos e brilho de baixo no hover), e a "respiração" do brilho não anda. O giro
   é só `transform` de camada, 90 passos em 3 s (30 por segundo), sem repintar.
7. **`prefers-contrast: more`** e **`forced-colors: active`:** copiar os dois blocos do site
   (anel cheio em champagne, sem reflexo nem pontinhos; cores do sistema, sem efeitos).
8. **Campo de senha.** O botão de mostrar a senha (`.password-field__toggle`, é um `Button
   variant="icon"`) **não** usa a pílula: `.button.password-field__toggle { position: absolute;
   inset-block: 0; inset-inline-end: 0; width: var(--size-touch); min-height: 0; padding: 0;
   overflow: visible; background: none; border-radius: 0 var(--radius-md) var(--radius-md) 0 }`
   com `::before` e `::after` em `display: none` e o ícone em `--accent` (como
   `.password-field__toggle` do site). **Sem isso o botão sai do campo** (visto no protótipo: o
   `position: relative` do `.button` vence o `absolute` quando os dois estão na mesma camada).
9. **Largura total** (`width: 100%`) em folhas e diálogos no celular, como hoje.

**Giro só com o botão na tela (opcional, recomendado).** O site liga `data-shine="on"` com um
`IntersectionObserver` (`Button/shine.js`, `useShineRef`). Para o painel: copiar `shine.js` e usar
`useShineRef` no `Button.jsx` (aceitar um `ref`), e prender a animação a
`.button--primary[data-shine='on']::before`. **Sem isso** (nenhuma mudança de `.jsx`): o arco do
`primary` roda sempre que o botão existe, o que custa pouco (uma camada, `transform`) mas não zero;
na pior hipótese, deixar o arco parado também no `primary` (continua idêntico ao site parado).

Estados e rótulos, ordem dos botões no diálogo e "destrutivo nunca é o principal": inalterados
(6.9).

### 6.2 Link

Texto `--accent` (champagne), **sempre sublinhado** (`text-underline-offset: 0.25em`), hover
`--text`. Alvo de 44 px por `padding-block` ou por estar dentro de linha de 44 px. É o link do
rodapé do cartão de login do site (`.auth-shell__link`). Telefone: `<a href="tel:+55...">`;
WhatsApp: botão `secondary` com ícone `MessageCircle` e texto "WhatsApp", abre `wa.me` em nova
aba com `rel="noopener noreferrer"` e **sem mensagem pronta**. Ligar: botão `secondary` com
`Phone` e "Ligar".

### 6.3 Campos

**Reescrito em 2026-11-27.** O campo de vidro do site (`TextField.css`), com a borda mais forte.
Estrutura (inalterada): rótulo acima (`--text-sm`, **500**, `--text`), dica (`--text-xs`,
`--text-muted`), controle, erro; `display: grid; gap: var(--space-2)`. Rótulo sempre visível e
associado; nunca só placeholder.

No painel a **caixa** (borda, fundo) fica no próprio `<input>`/`<select>`/`<textarea>`, e não no
`div` de fora como no site; o desenho é o mesmo, e assim o `TextField`, o `SelectField`, o
`TextAreaField` e o `TimeField` (cada um com o seu controle) compartilham uma receita sem mexer
no `.jsx`. Seletor da receita: `.text-field__input, .select-field__select,
.textarea-field__input, .time-field__select`.

```css
/* a caixa */
min-height: var(--size-touch); padding: var(--space-3) var(--space-4);
font-size: var(--text-md); line-height: var(--leading-snug); color: var(--text);
border: 1px solid var(--border-field);              /* o site usa marfim 24%: 2,0 : 1, abaixo de 3 : 1 */
border-radius: var(--radius-md);
background-color: color-mix(in srgb, var(--color-ivory) 6%, transparent);
box-shadow: inset 0 1px 0 color-mix(in srgb, var(--color-ivory) 14%, transparent);
transition: border-color var(--duration-base) var(--ease-standard),
            background-color var(--duration-base) var(--ease-standard);
/* foco: igual ao :focus-within do site */
:focus-visible { border-color: var(--accent); outline-offset: -3px;
  background-color: color-mix(in srgb, var(--color-amber) 14%, transparent); }
```

| Estado | Regra |
| --- | --- |
| Placeholder | `color-mix(in srgb, var(--color-ivory) 65%, transparent)`: 5,2 : 1 (a 55% daria 4,3 : 1). Só exemplo de formato, nunca instrução. |
| Hover (só ponteiro fino) | `border-color: var(--border-field-hover)` |
| Foco | Borda e anel champagne, fundo âmbar a 14% (como no login do site) |
| Somente leitura | `background-color: var(--glass-fill-dim)`, `border-color: var(--border)`, texto `--text-muted`; o motivo vai na dica |
| Desabilitado | Igual ao somente leitura com `border-style: dashed`, `cursor: not-allowed` |
| Erro | `aria-invalid="true"`: borda de **2 px** `--alert`, ícone `TriangleAlert` de 18 px e a mensagem abaixo (`--text-sm`, 500, `--alert`), ligada por `aria-describedby`; na validação, o foco vai ao primeiro campo com erro |
| Opções do `<select>` | `option { background-color: var(--color-espresso-800); color: var(--text) }` |

| Campo | Regras |
| --- | --- |
| Texto, e-mail, telefone | `autocomplete` correto (`username`, `current-password`, `new-password`, `tel`); telefone com dica "Digite só os números, com DDD." e máscara que forma "(83) 98808-1231" sozinha (2026-11-27); `inputmode` em e-mail e telefone |
| Senha | Botão `icon` à direita dentro do campo (ver 6.1, item 8); `padding-inline-end: calc(var(--size-touch) + var(--space-2))` |
| **Dinheiro** | Prefixo "R$" (`--text-muted`) dentro da caixa; `inputmode="decimal"`, `tabular-nums`, texto à direita; placeholder "0,00"; dica "Use vírgula para os centavos." |
| **Código de 6 dígitos** | **Um** `<input>` (`inputmode="numeric"`, `autocomplete="one-time-code"`, sem `maxlength` nem `pattern`: a máscara mostra "123 456" e limita a 6 dígitos), `tabular-nums`, `letter-spacing: 0.3em` (era 0.5em; com o espaço do meio o 6º dígito saía cortado de 600 px para cima), centrado, `--text-lg`, largura de 12 rem |
| **Código de recuperação** | Mesmo campo, `type="text"`, `autocorrect="off"`, máscara "XXXXX-XXXXX" (maiúsculas e hífen automáticos), sem `letter-spacing` largo |
| **Horário** | `<fieldset>` com dois `<select>`, "Hora" e "Minutos", e ":" entre eles. **Largura de 7,5 rem cada** (era 6,25 rem: no protótipo o "Minutos" saía cortado "Minutc" com a seta nativa) |
| Data | `<input type="date">` nativo; com `color-scheme: dark` o ícone do calendário sai claro |
| Seleção (`<select>`) | Nativo, `appearance: none`, `ChevronDown` de 20 px (`--text-muted`) à direita, `padding-inline-end` reservado; `<optgroup>` por categoria |
| Texto longo (200) | `<textarea rows="3">`, contador "0/200" (`--text-xs`, à direita, sem `aria-live`); dica "Uso interno. Não escreva dados de saúde." |
| **Caixa de seleção** | Nativa de 24 px com **`accent-color: var(--color-champagne)`** (como o "Lembre de mim" do site); o rótulo inteiro é o alvo de 44 px |
| **Escolha curta** (`ChoiceField`) | `role="radiogroup"`, rádios nativos escondidos por baixo. Caixa do grupo com a receita do campo (borda `--border-field`, fundo marfim a 6%, `overflow: hidden`, `--radius-md`); segmentos de 44 px, texto `--text` peso 500, separados por `1px solid var(--border-field)`. **Marcado:** `background-image: var(--gradient-day)`, texto `--color-espresso-950` (5,8 : 1 no lado âmbar, 14,1 : 1 no champagne), peso 700 e `Check` de 16 px antes do rótulo: a receita da opção marcada da nota 0 a 10 do site. Foco no segmento: `outline-offset: -2px`. Setas navegam |

### 6.4 Aviso em bloco (`Notice`)

**Reescrito em 2026-11-27.** O `FormNotice` do site (`FormNotice.css`): `display: flex`, `gap:
var(--space-3)`, `padding: var(--space-3) var(--space-4)`, `border-radius: var(--radius-md)`,
`border: 1px solid color-mix(in srgb, var(--notice-accent) 55%, transparent)`,
`background-color: color-mix(in srgb, var(--notice-accent) 10%, transparent)`, texto `--text`,
`--text-sm`; o ícone de 20 px leva a cor do acento. Tipos (ícone e texto sempre):

| Tipo | Ícone | `--notice-accent` | Papel ARIA |
| --- | --- | --- | --- |
| `info` | `Info` | `var(--accent)` (champagne) | `role="status"` |
| `warning` | `TriangleAlert` | `var(--color-amber)` | `role="status"` |
| `error` | `TriangleAlert` | `var(--alert)`; **borda de 2 px** a 100% | `role="alert"` |
| `success` | `CircleCheck` | `var(--color-emerald)` | `role="status"` |

O texto é sempre `--text` (marfim, 9,3 a 10,3 : 1 sobre o aviso); o acento só tinge borda, fundo e
ícone (ícone 3,8 a 6,3 : 1 sobre o vidro na mancha). Aviso de resultado ("Pedido confirmado.",
"Bloqueio criado.") fica no topo do conteúdo até a próxima ação ou até o botão `ghost` "Fechar";
**não** some sozinho.

### 6.5 Chip de estado

**Reescrito em 2026-11-27.** O chip "Confirmado" do `AppointmentCard`: pílula de 28 px de altura
mínima, `--text-xs` 600, ícone Lucide de 16 px (`currentColor`, em `--text`), recuo `2px 10px 2px
8px`, `gap: 6px`, **`background-color: var(--glass-fill)`**, **`border: 1px solid
var(--chip-color)`**, **texto sempre `--text`**: a cor só vai na borda. `white-space: nowrap` a
partir de `xl`; abaixo, pode ocupar duas linhas.

| Estado da API | Rótulo | Ícone | `--chip-color` e borda | Texto |
| --- | --- | --- | --- | --- |
| `REQUESTED` | Aguardando confirmação | `Clock` | `--color-amber`, contínua | 12,0 : 1 |
| `PENDING_APPROVAL` | Aguardando aprovação | `Hourglass` | `--color-amber`, **tracejada** | 12,0 : 1 |
| `CONFIRMED` | Confirmada | `CircleCheck` | `--color-emerald`, contínua | 12,0 : 1 |
| `COMPLETED` | Realizada | `CheckCheck` | `--border-strong` (champagne a 60%), contínua | 12,0 : 1 |
| `NO_SHOW` | Faltou | `UserX` | `--color-champagne`, **2 px**, fundo champagne a 14% | 8,4 : 1 |
| `CANCELLED` | Cancelada | `CircleX` | `--color-gray`, contínua | 12,0 : 1 |
| `DECLINED` | Recusada | `CircleSlash` | `--color-gray`, **tracejada** | 12,0 : 1 |

Pares que só diferem pela cor ficam distintos por ícone, texto e borda (`REQUESTED` e
`PENDING_APPROVAL`: ícone, texto, tracejado; `CANCELLED` e `DECLINED`: ícone, texto, tracejado).
`NO_SHOW` é o único com borda grossa e fundo: o evento que a clínica quer notar sem alarme de cor
(igual ao chip "Não compareceu" do site, seção 8.1). "Faltou" no painel e "Não compareceu" no site
são o mesmo estado (decisão 11 da 12.1). O chip "Sem resultado" (consulta `CONFIRMED` que já
passou, só na tela Pedidos) é `REQUESTED` com `CircleHelp` e o texto "Sem resultado". O selo
"Hoje" do cabeçalho do dia: fundo `--accent`, texto `--button-ink` (13,5 : 1), `--radius-sm`.
Os chips `KindChip` (Ganho: borda `--border-strong`; Gasto: igual com `border-style: dashed`),
`StaffStateChip` (Ativa: esmeralda; Aguardando primeiro acesso: âmbar tracejada; Desativada: cinza)
e `StockRow__chip` ("Em falta": âmbar) usam a mesma receita. `prefers-contrast: more`: borda de
2 px em `--border-strong`.

### 6.6 Selo "Por fora"

Rótulo de origem (`source: "OFFSITE"`), diferente do chip: **retângulo** `--radius-sm` (o chip é
pílula), borda 1 px **`--border-strong`**, sem fundo, `--text-xs` 500, `--text-muted` (7,7 : 1),
ícone `ClipboardPen` de 14 px, texto "Por fora". Ao lado do nome do paciente (tabela) ou em linha
própria (celular). Registros do site não levam selo.

### 6.7 Faixa de bloqueio

Faixa de largura total, `padding: var(--space-3) var(--space-4)`, `--radius-md` (reto dentro da
tabela), borda 1 px `--glass-border`, **listras diagonais** `repeating-linear-gradient(135deg,
color-mix(in srgb, var(--color-gray) var(--hatch-strong), transparent) 0 8px, color-mix(in srgb,
var(--color-gray) var(--hatch-soft), transparent) 8px 16px)` com `--hatch-strong: 20%` e
`--hatch-soft: 8%` (sobre o escuro, os 16% e 7% de antes quase somem; visto no protótipo). Ícone
`Ban` de 20 px, texto `--text-sm` com o período em 600 ("Bloqueado das 12:00 às 14:00" ou "Dia
inteiro bloqueado") e o motivo em `--text-muted` ("Almoço"). Marfim sobre a listra mais forte na
mancha: 8,2 : 1; `--text-muted`: 5,5 : 1. As listras, o ícone e o texto dizem "indisponível". Não
é interativa na Agenda; apagar é em Bloqueios.

### 6.8 Consulta na agenda

**Celular: linha de consulta.** Um `<li>` com um único `<button>` que ocupa a linha inteira (abre
a folha de detalhe); dentro, `display: grid` com spans:

```
┌─▌─────────────────────────────────────────┐   ▌ = barra de 4 px em âmbar (6.0) quando precisa de ação
│ 09:00–10:00           [⏱ Aguardando confirm.]│   hora 600 tabular, chip à direita; quebra de linha se não couber
│ Maria Silva                                   │   nome 600 --text-md
│ (83) 98808-1231 · Design de sorriso           │   --text-sm --text-muted
│ [Por fora]                                    │   selo, só se for por fora
└───────────────────────────────────────────────┘
```

`padding: var(--space-3) var(--space-4)`, **linha de vidro** (6.0, lista 2: `--glass-fill`, borda
`--glass-border`, `--radius-glass`, sem sombra), altura natural (cerca de 92 px). Estados: hover
(só ponteiro fino): `border-color: var(--border-strong)`; pressionado: `background-color:
var(--glass-hover-soft)`; foco: anel. A barra âmbar marca `REQUESTED`, `PENDING_APPROVAL` e "sem
resultado"; o chip repete a informação em texto. Nome acessível: "Maria Silva, 09:00 a 10:00,
aguardando confirmação, Design de sorriso, por fora. Abrir detalhes". Os telefones **não** são
links na linha (evita alvo dentro de alvo); Ligar e WhatsApp ficam na folha.

**Desktop: tabela.** Uma `<table>` por dia (todas com o mesmo `<colgroup>` e `table-layout:
fixed`), dentro de uma `<section aria-labelledby>`. Cabeçalho do dia (`h2` em Bodoni `--text-lg`,
champagne) com a data por extenso, o selo "Hoje" quando for hoje e a contagem ("5 consultas") em
`--text-muted`. Colunas a partir de `xl`: Horário 9 rem, Paciente flexível, Telefone 10 rem,
Procedimento flexível, Estado 15,5 rem; de `lg` a `xl`, quatro colunas (o procedimento vai para
uma segunda linha da célula do Paciente, `--text-muted`). **A própria `<table>` é o cartão de
vidro** (6.0, lista 1: borda, `--radius-glass`, sombra; `overflow: hidden` recorta os cantos).
`th`: `background-color: var(--glass-hover-soft)`, `--text-xs` 600, `--text-muted` (5,9 : 1).
Linhas: `min-height: var(--row-min)` (56 px), filete entre linhas `1px solid var(--glass-border)`,
hover `background-color: var(--glass-hover-soft)` (só ponteiro fino; texto marfim 8,9 : 1). O
**nome do paciente** é um `<button>` com aparência de link (**cor `--accent`**, sublinhado no
hover e no foco, alvo de 44 px) que abre a folha; a linha inteira é clicável como reforço. O
selo "Por fora" fica ao lado do nome. Bloqueios entram como linha com `colspan` (faixa de 6.7).
Telefone na tabela: texto simples com `tabular-nums`.

Quem renderiza: `useMediaQuery('(min-width: 64rem)')` escolhe **uma** das duas estruturas, sem
duplicar o DOM (inalterado).

### 6.9 Diálogo de confirmação

**Reescrito em 2026-11-27.** O `ConfirmDialog` do site (`ConfirmDialog.css`): `<dialog>` modal
(`showModal()`), `data-surface="work"`, `width: min(100% - 2 * var(--space-4),
var(--dialog-width))`, `padding: var(--space-5)`, **`background-color: var(--color-espresso-800)`
(opaco), `border: 1px solid var(--border-strong)`, `border-radius: var(--radius-lg)`**, sem
sombra. `::backdrop`: `background-color: rgb(18 12 7 / 0.78)`, **sem desfoque** (a página embaixo
muda). Título `h2` em Bodoni `--text-xl`, texto de uma a duas frases (`--text-md`), erro `error`
opcional, botões. Botões: empilhados e de largura total até `sm`; lado a lado alinhados à direita a
partir de `sm` (o principal à direita). Entrada: `translate` de 8 px e `opacity` (9).

- **Ação comum** (Confirmar pedido, Aprovar, Compareceu): o botão `primary` confirma e recebe o
  foco inicial; o outro, `secondary`, "Voltar".
- **Ação difícil de desfazer** (Recusar, Reprovar, Cancelar consulta, Retirar, Faltou, Apagar,
  Desativar, Redefinir acesso): a opção segura ("Voltar" ou "Manter consulta") é `primary` e
  recebe o foco inicial; a que confirma é `alert` com o verbo ("Recusar pedido", "Cancelar
  consulta").
- Texto diz o que acontece, com o nome e o horário; nunca promete envio de mensagem.
- Durante a chamada: botões `disabled`, o confirmar com `LoaderCircle` e "Recusando…". Erro de
  rede: `Notice error` dentro do diálogo, que continua aberto. 409: "Esta consulta foi atualizada
  por outra pessoa." e o item recarrega.
- Esc fecha (e devolve o foco ao botão que abriu); foco preso dentro; clique no fundo **não**
  fecha ações difíceis de desfazer.
- **Diálogo com campo** (valor, código do autenticador): mesmo molde, com o campo antes dos botões;
  `Enter` envia. Reautenticação: campo de 6 dígitos, dica "Digite o código atual do app
  autenticador.", erro "Código incorreto. Tente de novo." (`REAUTH_FAILED`) e 429 com o tempo.

### 6.10 Folha (detalhe e formulários)

**Reescrita em 2026-11-27.** `<dialog>` modal com a mesma pele do diálogo (espresso-800 opaco,
`border: 1px solid var(--border-strong)`, sem sombra, mesmo `::backdrop`). No celular, **de
baixo** (largura total, `max-height: 90svh`, cantos superiores `--radius-lg`, rola por dentro); a
partir de `lg`, **lateral direita** (`--sheet-width`, altura total, canto esquerdo
`--radius-lg`). Cabeçalho fixo: `h2` em Bodoni `--text-lg` e botão `icon` "Fechar" (`X`, 44 px)
à direita, com filete inferior `1px solid var(--border)`; rodapé fixo com os botões quando há
formulário (no celular, `padding-bottom: env(safe-area-inset-bottom)`). Esc e o botão fecham;
foco preso e devolvido a quem abriu; ao abrir, foco no `h2` (`tabindex="-1"`) se for detalhe, e no
primeiro campo se for formulário. Sem alça de arrastar. Usos: detalhe da consulta, "Novo
bloqueio", "Novo lançamento" e edição, item de estoque, convidar recepção, editar procedimento,
"Mais" (celular).

### 6.11 Cartão de indicador

**Cartão de vidro** (6.0, lista 1: com sombra), `<article aria-labelledby>`,
`container-type: inline-size`, `display: flex; flex-direction: column; gap: var(--space-2)`,
`padding: var(--space-4)`. Sem gráfico, sem seta, sem cor de bom ou ruim.

```
Receita                          ← h3, --text-sm 600, --text
R$ 12.345,67                     ← número: Montserrat 600 tabular, cor --heading (champagne, 9,3 : 1)
Tudo o que entrou no mês: ...    ← frase, --text-sm, --text-muted (7,7 : 1), até 3 linhas de 65ch
⚠ 3 consultas realizadas ...     ← opcional: aviso, ícone TriangleAlert em --alert + texto --text
─────────────────────────        ← filete --glass-divider
Em outubro: R$ 10.000,00         ← mês anterior, --text-sm, --text-muted, tabular
```

- Sempre na mesma ordem: título, número, frase, [aviso], filete, mês anterior. Os cartões da
  mesma linha esticam e o filete encosta no fim (`margin-top: auto`), então as linhas "Em outubro"
  alinham.
- Número sem base: o texto visível é "—"; o leitor de tela lê "Sem dado" (`<span
  aria-hidden="true">—</span><span class="visually-hidden">Sem dado</span>`). A frase diz por quê.
- Negativo: sinal "−" (U+2212) antes do "R$"; a frase diz "prejuízo". Mesma cor do positivo.
- Lista dentro do cartão: `<dl>` de linhas em `--text-sm`, valor `--text` tabular; no máximo 3
  linhas visíveis e um botão `ghost` "Mostrar todos (N)" (`aria-expanded`).
- NPS abaixo de 5 respostas: número "—", frase "Poucas respostas no mês (3). O número aparece a
  partir de 5."
- Grupo Comerciais: acima da grade, uma linha `Info` + "Contam só as consultas registradas no
  sistema.", fora de cartão.
- Carregando: 6 a 11 esqueletos do mesmo tamanho (6.16).

### 6.12 Seletores de período

Mês, dia e semana: botões `icon` (`ChevronLeft`/`ChevronRight`, círculos com o anel dourado) e o
rótulo em `--text-md` 600 `--text`, centrado, `min-width: 11rem`, `tabular-nums`. Comportamento
inalterado: **mês futuro não é oferecido** (no mês atual o "próximo" fica `disabled`); a troca
mantém o foco no botão usado; `<p aria-live="polite">` anuncia o novo período; "Hoje" e "Esta
semana" são `secondary`. A barra do dia no celular é `position: sticky; top: 0` com **vidro
escuro e desfoque** (6.0), filete inferior `1px solid var(--border)` e `z-index:
var(--layer-nav)`, esticada até as margens da página (`margin-inline: calc(var(--page-pad) *
-1)`); a partir de `lg` fica transparente, sem desfoque, ao lado do `h1`.

### 6.13 Linha de item de estoque

**Linha de vidro** (6.0, lista 2) de 72 px no mínimo, `padding: var(--space-3) var(--space-4)`.
Composição inalterada (celular em coluna; a partir de `md` numa linha): nome em `--text-md` 600;
situação em texto com ícone: **Em falta desde 12/11** (`PackageX`, chip âmbar de 6.5 e barra
âmbar de 6.0 na linha), **Reposto em 05/11** (`PackageCheck`, só texto `--text-muted`), **Sem
registro** (só texto). Botões `secondary` "Acabou" e "Reposto" lado a lado (1fr no celular,
44 px); **"Acabou" fica `disabled` com o item em falta** e o texto "Já está em falta." aparece em
`--text-xs` ao lado (não só `title`); "Reposto" fica sempre habilitado. "Desfazer último registro"
(`ghost`, `Undo2`) só se houver registro. "Editar" (`ghost`, `Pencil`) abre a folha do item. Ao
tocar "Acabou" ou "Reposto" a linha muda na hora e o aviso "Registrado: Toxina botulínica em
falta." vai ao `role="status"`. Inativos só com a caixa "Mostrar itens desativados".

### 6.14 Cartão do pedido (tela Pedidos)

`<article>`, **linha de vidro** com a barra âmbar (todo cartão aqui espera uma decisão), **sem**
ser botão: tudo o necessário está visível e as ações são botões dentro dele.

```
┌─▌─────────────────────────────────────────┐
│ ter., 24 de nov. · 09:00–10:00   [Aguardando confirmação]
│ Maria Silva                                   │
│ (83) 98808-1231        [Ligar] [WhatsApp]     │
│ Design de sorriso                             │
│ Pedido feito em 23/11, 18:40                  │   --text-xs --text-muted
│ [ Confirmar ]   [ Recusar ]                   │   primary + alert, 1fr cada no celular
└───────────────────────────────────────────────┘
```

Ações do grupo: pedidos do site (`Confirmar` + `Recusar`), aguardando aprovação de P (`Aprovar`
primary + `Reprovar` alert), enviados para aprovação de R (`Retirar`, alert), sem resultado
(`Compareceu` primary + `Faltou` alert). Cada ação abre o diálogo de 6.9. Num cartão com várias
ações o `primary` é o único com arco girando.

### 6.15 Avisos globais: conexão e sessão

**Sem conexão.** Faixa fixa no topo do app (acima da barra do app e do conteúdo, empurra o
layout, `position: sticky; top: 0; z-index: var(--layer-banner)`). **Reescrita em 2026-11-27:**
`background-color: var(--color-espresso-950)`, texto `--text` (18,2 : 1), `border-block-end:
2px solid var(--color-amber)`, ícone `WifiOff` em `--color-amber` (os avisos de conexão do site,
`PwaNotices.css`, usam o mesmo par ícone âmbar e texto marfim). Texto: "Sem conexão. Confirmar,
recusar e registrar ficam desativados até a conexão voltar." `role="status"`. Todos os botões que
gravam ficam `disabled` (nada é enfileirado). Conexão de volta: a mesma faixa passa a
`background-color: color-mix(in srgb, var(--color-emerald) 14%, var(--color-espresso-950))`
(marfim 14,8 : 1), borda inferior e ícone `CircleCheck` em esmeralda: "Conexão restabelecida." e
some em 6 s (o anúncio é feito pelo `role="status"`).

**Sessão encerrada.** Não é faixa dentro do app: o 401 leva a `/entrar` com um `Notice info`
(`role="status"`) no topo do cartão de login: "Sua sessão terminou. Entre de novo." Vale para
inatividade de 30 min, limite de 4 h e sessão encerrada por outra pessoa.

**Aviso de poucos códigos de recuperação** (depois de usar um): `Notice warning` no topo da
primeira tela após o login: "Restam N códigos de recuperação. Gere novos em Minha conta." com
link.

### 6.16 Esqueleto, vazio, erro e sem permissão

Molde comum, dentro do próprio painel da tela (nunca tela cheia nova):

| Estado | Composição | ARIA e foco |
| --- | --- | --- |
| **Carregando** | Esqueletos com a **mesma forma** do conteúdo final (linha, cartão, linha de tabela), `background-color: color-mix(in srgb, var(--color-ivory) 8%, transparent)` (o `.skeleton` do site), `--radius-sm`, pulso de opacidade (1,4 s, `steps` a 30 quadros por segundo). Só aparecem **depois de 150 ms**. Os esqueletos de cartão e de linha usam a receita de vidro da lista 2. Nada pula quando o dado chega. | Região com `aria-busy="true"` e `<output class="visually-hidden">Carregando a agenda</output>`. |
| **Vazio** | Linha ou bloco discreto: ícone Lucide de 24 px em `--text-muted` + frase que diz o que fazer + (se houver) botão `secondary`. Sem ilustração. | Texto simples; sem foco extra. |
| **Erro** | `Notice error` na largura da região: ícone, título, uma frase e botão `secondary` "Tentar novamente" (`RefreshCw`). | `role="alert"`. Ao tocar em "Tentar novamente" o foco vai ao contêiner da região (`tabindex="-1"`). |
| **Sem permissão** | Bloco central na área de conteúdo: ícone `ShieldOff` de 32 px em `--accent`, `h1` "Você não tem acesso a esta página", frase "Esta área é só da proprietária." e botão `primary` "Ir para a agenda". **Não busca nada na API.** | Foco no `h1` (`tabindex="-1"`). O mesmo bloco serve para o 403 no meio do uso. |
| **Sem conexão** | Faixa global (6.15) e botões que gravam desabilitados. | `role="status"`. |
| **Página inexistente** | Mesmo bloco do sem permissão, `h1` "Página não encontrada". | |

Esqueleto de linha de consulta (celular): três barras (hora 40%, nome 55%, apoio 70%), altura
total 92 px. De linha de tabela: 56 px. De cartão de indicador: título 40%, número 60% (44 px),
duas linhas de frase, filete e linha final. A tela de carregamento da sessão (`RequireStaff`) e
a página de erro de rota (`RouteError`) usam só `background-color: var(--surface)`.

---

## 7. Telas

Largura de referência: **celular** = 320 a 767 px (a barra de abas vale até 1023); **desktop** =
1024 px ou mais. Entre 768 e 1023 px o desenho do celular ganha espaço (colunas duplas onde
indicado), mas a navegação segue a barra de abas.

**Em 2026-11-27 só 7.1 e 7.2 mudam de texto aqui** (o fundo e o cartão). As telas 7.3 a 7.14
mantêm estrutura, textos e estados; a pele delas é a das seções 6 e 13. Onde um trecho antigo
fala de "cartão `--surface-raised`", leia "cartão de vidro" (6.0); "chip tingido de mocha", leia
o chip de 6.5.

### 7.1 Entrar (`/entrar`, pública)

> **Fundo e cartão substituídos em 2026-11-29** (0.4 e 0.10, I). Campos, estados, textos e foco inicial seguem como abaixo.

**Reescrita em 2026-11-27.** O cartão de vidro do login do site sobre o fundo escuro, **sem a
foto da profissional** (seria um elemento novo; ver dúvida N1). Fundo `data-surface="brand"`:
`.auth-shell` com as **3 manchas do `.auth-shell` do site** (`AuthShell.css`), conteúdo
centrado na vertical e na horizontal, `min-height: 100svh`.

```css
.auth-shell {
  background-color: var(--surface);
  background-image:
    radial-gradient(46% 52% at 22% 38%, color-mix(in srgb, var(--color-amber) 38%, transparent), transparent 72%),
    radial-gradient(38% 46% at 6% 96%, color-mix(in srgb, var(--color-champagne) 16%, transparent), transparent 70%),
    radial-gradient(60% 50% at 90% 0%, color-mix(in srgb, var(--color-amber) 20%, transparent), transparent 70%);
}

/* O `.auth-card` do site, sem o holofote do GlowCard (a camada que segue o ponteiro) */
.auth-shell__card {
  border: 1.5px solid color-mix(in srgb, var(--color-champagne) 24%, transparent);
  border-radius: var(--radius-xl);
  background-color: color-mix(in srgb, var(--color-espresso-900) 46%, transparent);
  background-image: radial-gradient(130% 70% at 50% -18%,
    color-mix(in srgb, var(--color-ivory) 20%, transparent), transparent 68%);
  box-shadow:
    inset 0 1px 0 color-mix(in srgb, var(--color-ivory) 55%, transparent),
    inset 0 -1.25rem 2rem -1.5rem color-mix(in srgb, var(--color-champagne) 30%, transparent),
    0 2rem 4rem -2rem rgb(0 0 0 / 0.75);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  backdrop-filter: blur(24px) saturate(1.5);
}
/* Sem desfoque: quase opaco (@supports not); reduced-transparency e contrast: more: espresso-800
   opaco, sem desfoque; forced-colors: Canvas e CanvasText. Os três blocos do AuthShell.css do site. */
```

Cartão de até 26 rem, `padding: var(--space-5)` (a partir de `sm`: `1.25rem var(--space-6)`, como o
site), emblema de 56 px no topo, `h1` "Painel Brilhant Clinic" em Bodoni `--text-xl`. Abaixo de 26
rem o cartão ocupa a largura menos `--page-pad`. **Entrada** (uma vez, só com
`prefers-reduced-motion: no-preference`): a cascata do site, `auth-rise` de 600 ms (`--ease-out`,
sobe 1 rem, de `opacity: 0` e `blur(6px)`), 100 ms entre os filhos, copiada de `AuthShell.css`
com `.auth-shell__card > *` e `.auth-shell__form > :not(.notice)` no lugar de `.auth-card >` e
`.form-notice`; avisos que surgem depois de um envio entram sem atraso.

```
        ┌──────────────────────────────┐
        │  [emblema 56 px]             │
        │  Painel Brilhant Clinic      │  h1, Bodoni 400, --text-xl, champagne
        │  ┌ Notice (se houver) ─────┐ │  sessão terminou / erro / bloqueio
        │  E-mail                      │
        │  Senha                [👁]   │
        │  Código do autenticador      │  campo de 6 dígitos
        │  Usar código de recuperação  │  ghost (link), alterna o campo
        │  [        ENTRAR          ]  │  primary, largura total
        │  Perdeu o acesso? Fale com   │  --text-sm --text-muted
        │  a proprietária.             │
        └──────────────────────────────┘
```

- Campos: E-mail (`autocomplete="username"`, `type="email"`), Senha (`current-password`), Código
  (6 dígitos; ao alternar, vira "Código de recuperação" com o formato "XXXXX-XXXXX").
- Estados: **401** `Notice error`: "E-mail, senha ou código incorretos." (único texto, nunca diz
  qual fator errou). **429**: "Muitas tentativas. Tente de novo em 14 minutos." e o botão
  `disabled` durante a espera. **Sessão terminou**: `Notice info` "Sua sessão terminou. Entre de
  novo." **Enviando**: botão "Entrando…" com `LoaderCircle`. **Sem conexão**: botão `disabled` e
  a faixa global. **Poucos códigos**: aviso na primeira tela do app.
- Foco inicial no campo de e-mail (ou no `Notice` de erro depois de uma falha, com o foco voltando
  ao primeiro campo ao digitar).
- Contraste no cartão (pior ponto, a cúpula de luz no topo do cartão sobre a mancha de 38%):
  marfim 7,1 : 1, `--text-muted` 4,9 : 1, `h1` champagne 5,5 : 1; mais abaixo, onde ficam os campos,
  marfim 13,1 : 1 (seção 10). A borda do campo mede 4,0 : 1 ali.
- Celular e desktop usam o mesmo cartão. Visto no protótipo em 1440 e 390 px.

### 7.2 Primeiro acesso (`/primeiro-acesso`, pública)

Mesmo fundo e cartão do login, cartão de até 30 rem. No topo do cartão: "Passo 2 de 4"
(`--text-sm`, `--text-muted`) e uma barra de 4 segmentos de 4 px (**`--glass-divider` os
pendentes, `--accent` o atual e os feitos**; é decoração, `aria-hidden`; o passo é dito em
texto). Um `h1` por passo, foco nele ao trocar de passo (`tabindex="-1"`).

| Passo | Conteúdo |
| --- | --- |
| 1. Seu convite | O painel lê o token do fragmento, apaga-o da barra e confirma: "Este convite é para Maria (maria@...). Se não for você, feche esta página." Botão "Continuar". |
| 2. Crie sua senha | Nova senha e confirmação (com "Mostrar senha"), regras em lista curta ("10 caracteres ou mais", "Diferente do seu nome e do e-mail"), erros por campo. |
| 3. Configure o autenticador | A partir de `md`: QR de 12 rem à esquerda; à direita, chave em grupos de 4 (`tabular-nums`, `letter-spacing: 0.08em`), botão `secondary` "Copiar chave" e link "Abrir no app autenticador". Abaixo de `md` o QR **não aparece** (não se escaneia a própria tela): chave, "Copiar chave" e o link vêm primeiro. Depois, o campo de 6 dígitos e o botão "Concluir configuração". Erro de código: `Notice error` "O código não confere. Confira a hora do celular e tente de novo." **O QR é uma imagem escura sobre marfim com a margem de silêncio desenhada dentro dela: nunca inverter nem tingir; sobre o escuro ele aparece como um quadrado claro de 12 rem com `--radius-sm`.** |
| 4. Guarde os códigos | `Notice warning` "Estes 10 códigos aparecem só agora. Guarde-os fora do celular." Grade de 2 colunas (1 abaixo de 20 rem) com os códigos "XXXXX-XXXXX" em células de **vidro interno** (6.0, lista 3), `--text-md` 600 `--text`, tabular. Botão `secondary` "Copiar códigos". Caixa "Guardei os códigos" (obrigatória) habilita "Ir para o login". |

Estados: **link inválido ou vencido** substitui o fluxo: ícone `Link` de 32 px em `--accent`, `h1`
"Este link não vale mais", "Ele venceu ou já foi usado. Peça um novo à proprietária." e nada mais.
**Carregando** o convite: esqueleto de duas linhas. **Sem conexão**: botões desabilitados.

### 7.3 Agenda (`/agenda`)

**Celular:** `h1` "Agenda"; barra do dia fixa (6.12); abaixo, "5 consultas" (`--text-sm`,
`--text-muted`, ou "Nenhuma consulta") e a lista de linhas (6.8) e faixas de bloqueio, ordenadas por
horário. Quase todos os dias cabem em 2 a 3 telas. Tocar numa linha abre a folha de detalhe (7.4).

**Desktop:** cabeçalho com `h1` e o seletor de semana à direita; abaixo, uma seção por dia (6.8),
de segunda a domingo, cada uma com tabela. Folha lateral para o detalhe.

| Estado | Celular e desktop |
| --- | --- |
| Carregando | Celular: barra do dia real + 4 esqueletos de linha. Desktop: cabeçalhos de dia reais + esqueleto de 3 linhas na primeira tabela. |
| Dia sem consultas | Celular: bloco vazio (`CalendarDays` + "Nenhuma consulta neste dia." + botão `secondary` "Registrar consulta" para `/consultas/nova`). Desktop: o cabeçalho do dia mostra "Sem consultas" em `--text-muted` e **sem tabela**. |
| Dia bloqueado | Faixa de bloqueio "Dia inteiro bloqueado" no lugar da lista (e consultas que já estavam no dia continuam aparecendo abaixo, com o aviso do bloqueio acima). |
| Dia fechado | Aguarda decisão (dúvida 4): sem dado do horário de atendimento para R, o painel só mostra "Dia inteiro bloqueado" quando existe bloqueio. |
| Erro | `Notice error` "Não foi possível carregar a agenda." + "Tentar novamente"; a barra do dia/semana continua usável. |
| Sem permissão | Não se aplica (os dois perfis veem a agenda); 403 mostra o bloco de 6.16. |
| Sem conexão | Faixa global; a lista continua; botões de ação da folha desabilitados. |

### 7.4 Detalhe da consulta (folha)

Folha de 6.10. Título `h2` "Maria Silva". Abaixo, na ordem:

1. Chip de estado + selo "Por fora" (se for).
2. Data e hora ("terça-feira, 24 de novembro, 09:00 às 10:00") em `--text-md` 600.
3. Contato: telefone em texto e dois botões `secondary` lado a lado, "Ligar" e "WhatsApp".
4. Lista de definição (`<dl>`, rótulo `--text-xs` `--text-muted`, valor `--text-sm`): Procedimento,
   Profissional, Origem ("Pedido do site" ou "Registrada por Fulana"), Recebido em ("23/11, 18:40").
5. Ações vindas de `allowedActions`, uma por botão, em largura total no celular e à direita no
   desktop; o principal é `primary`, as difíceis são `alert`, e o desabilitado **não aparece** (não
   é oferecido). Todas abrem o diálogo de 6.9.
6. Para R, em consulta realizada ou com falta: "Marcou errado? Peça à proprietária." (`--text-sm`).
7. P, "Marcar como realizada" (`primary`): abre o **diálogo de valor**: título "Valor recebido",
   campo de dinheiro preenchido com a sugestão (vazio e sem texto de valor provisório quando não
   há), dica "Registro interno. O pagamento é com a clínica." e botões "Voltar" e "Marcar como
   realizada". Aceita 0 ("sem cobrança"). Falha da segunda chamada: o diálogo fecha e a consulta
   aparece em "Consultas sem resultado", com o `Notice warning` "A consulta foi marcada como
   realizada, mas o valor não foi salvo."

| Estado | Folha |
| --- | --- |
| Carregando | Esqueleto de cabeçalho e 4 linhas da `<dl>` (se a folha abre por dados já em memória, não há esqueleto). |
| 409 | `Notice warning` no topo da folha: "Esta consulta foi atualizada por outra pessoa." e os dados recarregam; foco no aviso. |
| Erro | `Notice error` + "Tentar novamente"; "Fechar" continua. |
| Sem permissão | Ação não oferecida; se a API devolver 403, `Notice error` "Você não tem permissão para esta ação." |

### 7.5 Pedidos (`/pedidos`)

`h1` "Pedidos". Três grupos, cada um com `h2` e contagem entre parênteses ("Pedidos do site
(3)"). Celular: cartões (6.14) empilhados. Desktop: o mesmo cartão em **duas colunas** (`repeat(auto-fill,
minmax(24rem, 1fr))`).

| Grupo | P | R |
| --- | --- | --- |
| Pedidos do site | Confirmar, Recusar | Confirmar, Recusar |
| Aguardando aprovação | Aprovar, Reprovar | Título "Enviados para aprovação"; Retirar |
| Consultas sem resultado | Compareceu (abre valor), Faltou | Compareceu, Faltou |

| Estado | Texto |
| --- | --- |
| Grupo vazio | "Nenhum pedido novo do site." / "Nada aguardando aprovação." (R: "Nenhum registro seu aguardando aprovação.") / "Nenhuma consulta sem resultado." (ícone `Check` de 24 px + frase, em linha) |
| Carregando | Três esqueletos de cartão por grupo |
| Erro | `Notice error` por grupo ou geral, "Tentar novamente" |
| Depois de agir | O cartão sai do grupo; aviso `success` de resultado no topo ("Pedido de Maria Silva confirmado.") |
| Mais de 100 | Botão `secondary` "Carregar mais" no fim do grupo |

### 7.6 Nova consulta (`/consultas/nova`)

`h1` "Nova consulta". Desktop: duas colunas, formulário de até 32 rem à esquerda e, à direita, o
cartão "Agenda de <data>" (`h2`, lista compacta de consultas e bloqueios do dia, **mesma rota da
agenda**; sem folha de detalhe, só leitura). Celular: formulário e, abaixo, a agenda do dia.

Campos, nesta ordem: **Nome do paciente** (1 a 100), **Telefone** ("Digite só os números, com DDD.", com máscara), **Procedimento**
(`select` por categoria), **Profissional** (somente leitura, "Brunna Emanuelly", dica "Única
profissional da clínica"), **Data** (`date`), **Horário** (hora e minutos), e:

- P: caixa "Fora do horário de atendimento".
- R: `Notice info` fixo "Vai para a aprovação da proprietária." acima do botão.

Botão `primary`: P "Registrar consulta"; R "Enviar para aprovação". Dica abaixo do campo de nome:
"Só nome e telefone. Não escreva dados de saúde."

| Estado | Comportamento |
| --- | --- |
| Carregando (procedimentos) | Esqueleto de campo no `select`; botão desabilitado |
| Erro de campo | Inline (6.3); foco no primeiro |
| 409 `SLOT_UNAVAILABLE` | `Notice error` acima do botão com o motivo ("Este horário já está ocupado ou bloqueado."), a agenda do dia recarrega ao lado |
| 422 (janela) | `Notice error` "A data precisa estar entre 60 dias atrás e 180 dias à frente." |
| Sucesso | Vai ao detalhe da consulta em folha na Agenda do dia, com `Notice success` "Consulta registrada." (R: "Enviada para a aprovação da proprietária.") |
| Sem conexão | Botão desabilitado, faixa global |
| Sem permissão | Não se aplica |

### 7.7 Bloqueios (`/bloqueios`)

`h1` "Bloqueios" e, à direita (desktop) ou abaixo (celular), botão `primary` "Novo bloqueio" (`Plus`),
que abre a folha de formulário. Lista de bloqueios futuros, cada um uma linha de 6.7 com o botão
`alert` "Apagar" (diálogo de 6.9; ícone `Trash2`) à direita no desktop e abaixo no celular.
Ordem: mais próximo primeiro.

Formulário (folha): escolha curta **Dia inteiro / Período**; Dia inteiro: "De" e "Até" (datas, até
31 dias); Período: "Data" e dois campos de horário "Das" e "Às" (hora e minutos cada); "Motivo"
(opcional, 200). Botão "Criar bloqueio".

| Estado | Comportamento |
| --- | --- |
| Vazio | `CalendarOff` + "Nenhum bloqueio futuro." + "Novo bloqueio" |
| Carregando | Três esqueletos de linha |
| Erro | `Notice error` + "Tentar novamente" |
| Consultas no período (`conflicts`) | Depois de criar: `Notice warning` fixa no topo, "Bloqueio criado. Há 2 consultas neste período. Fale com os pacientes.", com a lista (nome, hora, telefone em texto, botões "Ligar" e "WhatsApp") e botão `ghost` "Fechar". Não some sozinho. |
| Apagar | Diálogo de ação difícil de desfazer; depois, `Notice success` "Bloqueio apagado. O horário voltou para a agenda." |

### 7.8 Indicadores (`/indicadores`)

`h1` "Indicadores" e o seletor de mês (6.12): à direita no desktop, abaixo do título no celular.
Grupos em ordem: **Financeiros** (só P), **Operacionais**, **Comerciais** (cada `h2` com os cartões
da spec 6.2; P vê 11 cartões e R vê 6). Cartões de 6.11. Frases e fórmulas: spec 6.2, sem
alteração. Grade em 5.4.

| Estado | Comportamento |
| --- | --- |
| Carregando | Esqueletos dos cartões dentro de cada grupo (P: 4 + 4 + 3; R: 4 + 2) |
| Indicador sem base | Número "—" e frase do motivo (spec 6.2); nunca zero inventado |
| Erro | **Por grupo**: o grupo Financeiros (chamada separada) mostra `Notice error` "Não foi possível carregar os indicadores financeiros." + "Tentar novamente" sem derrubar os outros, e vice-versa |
| Vazio (mês sem dado) | Os cartões mostram "0" ou "—" conforme a regra; **não** há tela vazia |
| Sem permissão | R não recebe nem vê Financeiros e o CAC, **e o painel não chama** `/finance/indicators`. Rota de outra tela aberta pelo endereço: bloco de 6.16 |
| Mês | Não oferece mês futuro; trocar o mês recarrega os dois grupos e anuncia o novo mês (`aria-live`) |
| Sem conexão | Faixa global; os números já carregados continuam |

### 7.9 Estoque (`/estoque`)

`h1` "Estoque", botão `primary` "Incluir item" (`Plus`), caixa "Mostrar itens desativados"
(`--text-sm`). Lista de linhas (6.13) por nome, em coluna única de até 48 rem.

| Estado | Comportamento |
| --- | --- |
| Vazio | `Package` + "Nenhum item cadastrado. Comece pelo primeiro material que a clínica controla." + botão "Incluir item" |
| Carregando | Quatro esqueletos de linha |
| Erro | `Notice error` + "Tentar novamente" |
| 409 | "Acabou" duplicado: `Notice warning` "Este item já está em falta." e a linha recarrega; nome repetido (folha): erro no campo "Já existe um item com este nome." |
| Em falta | Chip âmbar + filete + texto "Em falta desde 12/11" (ícone `PackageX`) |
| Sem permissão | Não se aplica (P e R) |

A tela foi revisada em 2026-12-07: ver 7.9.1, que **substitui** os textos, o vazio e a linha de
6.13 e 7.9 (a regra de estado, o vidro e os tokens continuam os deles).

#### 7.9.1 Estoque, revisão de usabilidade (2026-12-07)

> **Em 2026-12-13 a 7.9.2 substitui o que trata de "Acabou", "Reposto", "Desfazer", situação por
> data, cartão, formulário e textos de uso.** Seguem valendo daqui: vocabulário, "Remover" e
> "Restaurar", "Produtos removidos", busca, botão único no vazio e acessibilidade da estrutura.

Pedido do usuário: "Revise a área do estoque para ficar mais intuitivo. Porque não tem como
remover o produto, não tem como adicionar, tá muito difícil para quem é leigo do sistema
compreender como que cadastra um produto." Análise **estática** (código e docs); o painel não
estava no ar, então nada foi visto no navegador. Só tokens e componentes que já existem.

**Diagnóstico (por que a pessoa leiga não acha).**

1. **Remover não existe.** O único caminho é "Editar" e depois a caixa "Item ativo", e a palavra
   é "desativar", que a pessoa não liga a "remover". Ao salvar, o item some sem dizer para onde
   foi (o aviso diz só "Item atualizado"), e o único jeito de achá-lo é uma caixa solta no alto,
   "Mostrar itens desativados", que ninguém sabe para que serve.
2. **"Desfazer último registro" é o botão mais óbvio de "tirar"** e não tira o produto: apaga o
   último toque de "Acabou" ou "Reposto". É o que a pessoa tenta primeiro.
3. **"Incluir item"**: "incluir" e "item" são palavras de sistema; a pessoa pensa em "adicionar
   produto". O botão fica só no canto do título, sem frase que diga o que a tela faz.
4. **Estado vazio** ("Nenhum item cadastrado. Comece pelo primeiro material que a clínica
   controla.") não ensina o uso e repete um segundo botão "Incluir item" ao lado do primeiro;
   quando só há itens desativados, ele mente ("nenhum item cadastrado").
5. **"Acabou" e "Reposto"** aparecem sem nenhuma explicação; os dois botões têm o mesmo peso. A
   situação "Sem registro" também não diz o que fazer.
6. **Três botões de texto no cartão** (Editar no alto, Desfazer embaixo) sem hierarquia, todos
   com cara de link; nenhum deles diz "remover".
7. **Formulário**: título "Incluir item", campo "Nome do item", botão "Salvar" (o verbo da ação
   muda três vezes) e, na edição, uma caixa técnica ("Item ativo").
8. **Estrutura**: os nomes dos itens são `h3` direto sob o `h1` (pula o `h2`).

**Vocabulário único.** "Produto" em toda a tela, no lugar de "item" (também em
`content/indicators.js`, "os itens do estoque" vira "os produtos do estoque", e nos rótulos de
auditoria em `content/audit.js`). A ação é sempre **Adicionar**, **Editar nome**, **Remover**,
**Restaurar**. "Acabou" e "Reposto" não mudam (D19).

**O que muda, em uma frase cada.**

- O botão `primary` passa a ser **"Adicionar produto"**, e a tela ganha uma frase que explica o uso.
- **"Remover"** passa a existir no próprio cartão, com diálogo de confirmação.
- Remover **apaga de verdade** o produto que nunca teve registro e **guarda** o que já teve (para o
  giro do mês não perder histórico); o guardado fica em "Produtos removidos", com "Restaurar".
- A caixa "Item ativo" e a caixa "Mostrar itens desativados" **saem**.
- "Desfazer último registro" encolhe para um "Desfazer" junto da situação, longe de "Remover".
- Estado vazio que ensina em duas frases; busca só quando a lista cresce.

**Composição (celular de 390 px, uma coluna; de `md` em diante a mesma grade de cartões de 16.5).**

```
Estoque                                     ← h1
Marque “Acabou” quando um produto terminar e   ← --text-sm --text-muted, até 60ch
“Reposto” quando ele chegar.
[ + Adicionar produto ]                     ← primary; largura total no celular, à direita no título a partir de md
[ Buscar produto ........ ]                 ← só com 8 ou mais produtos
(h2 oculto: "Produtos em uso")
┌───────────────────────────────────────────┐
│ Luvas                                     │  h3 --text-md 600
│ [PackageX Em falta desde 12/11]  Desfazer │  situação (6.13) + ghost "Desfazer" à direita
│ [ Acabou ]  [ Reposto ]                   │  secondary, 1fr cada, 44 px (como hoje)
│ ✎ Editar nome     🗑 Remover               │  dois ghost; Remover não é alert (o alert fica para o diálogo)
└───────────────────────────────────────────┘
▸ Produtos removidos (2)                    ← h2 com botão de abrir/fechar, fechado; só existe se N > 0
```

Cartão de produto removido (dentro de "Produtos removidos"): nome, chip tracejado **Removido** (o
`stock-row__inactive` de hoje), a última situação em `--text-muted`, e um único botão `secondary`
**Restaurar** (`ArchiveRestore`). Sem "Acabou", "Reposto", "Editar nome" e "Remover". Abaixo do
título da seção, uma frase: "Estes produtos não aparecem na lista nem recebem registros. As
reposições deles continuam contando nos indicadores."

**Textos exatos (`content/stock.js`).**

| Onde | Texto |
| --- | --- |
| Título da tela | Estoque |
| Frase de uso (com produtos) | Marque “Acabou” quando um produto terminar e “Reposto” quando ele chegar. |
| Botão principal | Adicionar produto |
| Vazio (nenhum produto, nem removido) | `Package` 24 px + `h2` "Nenhum produto no estoque ainda" + "Aqui você acompanha os produtos da clínica. Adicione o primeiro e, depois, marque “Acabou” e “Reposto” conforme o uso." + botão `primary` "Adicionar produto" |
| Vazio (só há removidos) | "Nenhum produto na lista." + o mesmo botão + a seção "Produtos removidos (N)" logo abaixo |
| Busca | Rótulo "Buscar produto"; resultado `aria-live="polite"`: "3 produtos encontrados." / "Nenhum produto com “luva”." + botão `ghost` "Limpar busca" |
| Situação | "Em falta desde 12/11" · "Reposto em 05/11" · **"Ainda sem registro"** (era "Sem registro") |
| Botões do cartão | Acabou · Reposto · Desfazer · Editar nome · Remover · Restaurar |
| Rótulo falado (`aria-label`, começa pelo texto visível) | "Acabou: Luvas", "Reposto: Luvas", "Desfazer último registro: Luvas", "Editar nome: Luvas", "Remover: Luvas", "Restaurar: Luvas" |
| Folha de adicionar | Título "Adicionar produto"; campo "Nome do produto"; dica "Escreva como a equipe chama o material. Só o nome: sem quantidade, valor ou dados de pacientes."; botão "Adicionar produto" (ocupado: "Adicionando") |
| Folha de editar | Título "Editar nome do produto"; mesmo campo e dica; botão "Salvar nome" (ocupado: "Salvando"). **Sem** caixa "Ativo" |
| Nome repetido (campo) | "Já existe um produto com este nome." Se o repetido está em "Removidos" (a lista já está carregada, comparar sem maiúsculas e sem acentos): "“Luvas” foi removido antes. Restaure-o em vez de criar outro." e, dentro da folha, botão `secondary` "Restaurar “Luvas”" |
| Nome vazio / longo | "Digite o nome do produto." / "Use até 80 caracteres." |
| Aviso: adicionado | "Produto adicionado: Luvas." |
| Aviso: nome salvo | "Nome atualizado: Luvas." |
| Aviso: acabou / reposto / desfeito | "Registrado: Luvas em falta." / "Registrado: Luvas reposto." / "Registro desfeito: Luvas." |
| Aviso: removido | Apagado: "Produto removido: Luvas." Guardado: "Produto removido: Luvas. Para voltar com ele, abra “Produtos removidos”, no fim da página." |
| Aviso: restaurado | "Produto restaurado: Luvas." |
| Erros que recarregam | "Este produto já está em falta." · "Este produto foi removido. Restaure-o para registrar de novo." · "Este já não é o último registro do produto. A lista foi atualizada." · "Este produto não existe mais. A lista foi atualizada." |
| Seção de removidos | Botão "Produtos removidos (2)" (`aria-expanded`) |

**Diálogo "Remover" (`ConfirmDialog` com `hard`, 6.9: "Voltar" é o principal e leva o foco;
quem confirma é o `alert`).** O texto depende de `item.lastEvent === null`.

| | Produto que nunca teve registro | Produto com registro |
| --- | --- | --- |
| Título | Remover “Luvas”? | Remover “Luvas”? |
| Texto | “Luvas” será apagado da lista. Como nunca teve registro, não fica nada guardado. | “Luvas” sai da lista e deixa de receber registros. As reposições dele continuam contando nos indicadores. Dá para restaurar depois, em “Produtos removidos”. |
| Confirmar / ocupado | Remover produto / Removendo | Remover produto / Removendo |

O aviso final diz o que **de fato** aconteceu (a resposta da API traz `outcome`), mesmo que o
texto do diálogo tenha ficado desatualizado por uma corrida entre duas pessoas.

**Como reativar.** "Produtos removidos" → "Restaurar" (usa o `PATCH` de hoje com `{ active: true }`,
sem diálogo: não é destrutivo). O produto volta à lista com a situação que tinha.

**Dados.** O painel passa a pedir **sempre** `includeInactive=true` e separa na tela os ativos dos
removidos (uma chamada só; a lista de uma clínica é curta). Assim, "Produtos removidos (N)" só
aparece quando N > 0, a recarga não pisca ao abrir a seção e o aviso de nome repetido sabe se o
produto está removido.

**Busca.** Aparece com 8 ou mais produtos ativos; filtra no navegador, sem acento e sem maiúsculas,
por qualquer trecho do nome; `type="search"`, rótulo visível; busca ativa não esconde "Produtos
removidos". Esc limpa o campo.

| Estado | Comportamento |
| --- | --- |
| Carregando | O botão "Adicionar produto" já aparece; quatro esqueletos de linha (6.16) e `<output>` "Carregando o estoque" |
| Erro ao carregar | `Notice error` "Não foi possível carregar o estoque." + "Tentar novamente"; o botão "Adicionar produto" continua |
| Erro ao remover, restaurar ou registrar | `Notice error` no alto (404 recarrega e avisa; 429 com o tempo; 403 "Você não tem acesso a esta ação."); no diálogo, o erro fica dentro dele |
| Sem conexão | Botões que gravam `disabled` e faixa global (6.15); nada é enfileirado |
| Ocupado | Só o botão tocado mostra "Removendo" ou fica `disabled`; o resto da lista segue usável |

**Um primário por tela.** Com produtos, "Adicionar produto" fica no alto; no estado vazio ele fica
dentro do painel vazio e **sai do alto** (nunca dois botões iguais; hoje são dois).

**Acessibilidade.**

- Ordem de leitura e de Tab: `h1`, frase, "Adicionar produto", busca, cartões (Acabou, Reposto,
  Editar nome, Remover; "Desfazer" vem logo depois da situação, antes de "Acabou"), "Produtos
  removidos". Hierarquia certa: `h2` oculto "Produtos em uso" sobre a lista e `h2` "Produtos
  removidos"; os nomes ficam `h3`.
- Todo botão repetido tem rótulo falado com o nome do produto (tabela acima); o texto visível é o
  começo do rótulo (WCAG 2.5.3).
- "Remover" abre diálogo modal: foco em "Voltar", Esc fecha, foco preso e devolvido a "Remover"
  se o cartão continuar na tela; se o produto saiu da lista, o foco vai ao `h1` (`useRescueFocus`)
  e o aviso (`role="status"`) diz o que aconteceu. Clique no fundo não confirma.
- Estado nunca só por cor: situação com ícone e texto; "Removido" em chip tracejado com texto.
- Alvos de 44 px (`--size-touch`); os botões `ghost` do rodapé do cartão têm espaço de 8 px
  (`--space-2`) entre si, para não tocar um no outro.
- Resultado da busca e a abertura de "Produtos removidos" anunciados por `aria-live="polite"` e
  `aria-expanded`/`aria-controls`.
- Sem animação nova; a seção abre sem transição (respeita `prefers-reduced-motion` por não ter
  movimento).

**Responsividade.** 320 a 390 px: uma coluna; botão "Adicionar produto" com largura total logo
abaixo da frase; "Acabou" e "Reposto" `1fr` cada; rodapé do cartão com "Editar nome" e "Remover"
lado a lado (quebram em duas linhas só se faltar largura); diálogo com botões empilhados de largura
total; folha de baixo (6.10). `md` e acima: grade de cartões de 16.5, botão à direita do título.
O rodapé do cartão usa o recuo negativo do botão `ghost` (`margin-inline-start: calc(var(--space-3)
* -1)`) para alinhar o texto com o nome; a busca ocupa a largura da grade.

**Mapa para o frontend-developer.**

| Arquivo | Mudança |
| --- | --- |
| `admin/src/content/stock.js` | Todos os textos acima; sai `include`, `showInactive`, `form.active`, `form.activeHint` |
| `admin/src/pages/Stock/StockPage.jsx` (+ `.css`) | Frase de uso; busca; separar ativos e removidos; seção "Produtos removidos"; diálogo de remover; vazio com um só botão; `h2`s; sempre `includeInactive: true` |
| `admin/src/components/StockRow/StockRow.jsx` (+ `.css`) | Rodapé com "Editar nome" e "Remover"; "Desfazer" na linha da situação; variante de removido com "Restaurar"; sai "Editar" do alto |
| `admin/src/components/StockItemForm/StockItemForm.jsx` | Sem a caixa "Ativo"; textos novos; botão com o verbo certo; "Restaurar “X”" no erro de nome removido |
| `admin/src/services/stockApi.js`, `utils/stockSchemas.js` | `removeItem(id)`; `buildItemChanges` só com o nome |
| `admin/src/content/indicators.js`, `audit.js` | "item" vira "produto"; rótulo de `stock.item_removed` |
| Testes | Adicionar; remover sem registro (apaga) e com registro (guarda); restaurar; nome repetido de removido; busca; foco depois de remover; rótulos falados distintos |

**Contrato novo da API (`backend/src/modules/stock/`).** Uma rota, sem tocar nas existentes:

`DELETE /api/admin/stock/items/:id` — permissão `stock.manage` (proprietária e recepção), mesmo
limite de escrita das outras (`adminWrite`), sem corpo. Numa transação, com `lockItem` (como o
registro e o desfazer):

| Situação do produto | O que faz | Resposta |
| --- | --- | --- |
| Não existe (ou já foi apagado) | nada | 404 `NOT_FOUND` "Produto não encontrado." |
| Existe e **não tem nenhum registro** (ativo ou não) | apaga a linha de `stock_items` | 200 `{ "outcome": "DELETED", "id": "<id>" }` |
| Existe e **tem registro** e está ativo | `active = false` | 200 `{ "outcome": "ARCHIVED", "item": StockItem }` |
| Existe, tem registro e **já está removido** | nada (idempotente, sem auditoria nova) | 200 `{ "outcome": "ARCHIVED", "item": StockItem }` |

- Não há 409 novo: quem decide entre apagar e guardar é o servidor, depois de travar o produto,
  então não há corrida a resolver. Um "Acabou" que chegue junto com a remoção espera a trava e
  recebe 404 (apagado) ou 409 `STOCK_ITEM_INACTIVE` (guardado), que a tela já trata.
- A chave estrangeira `stock_events.stock_item_id` continua `RESTRICT`: o banco também impede
  apagar um produto com registro.
- Auditoria nova: `stock.item_removed`, `entityType: "stock_item"`, `details: { outcome:
  "DELETED" | "ARCHIVED" }` (`audit.actions.js`; `entity_id` não tem chave estrangeira, então o id
  do apagado fica no registro). Sem nome do produto no detalhe.
- O nome de um produto **guardado continua reservado** (nome único): criar outro igual dá 409
  `STOCK_ITEM_EXISTS`, e a tela explica e oferece "Restaurar". Apagado de verdade, o nome fica livre.
- `PATCH /items/:id` fica como está (a tela só manda `name`, ou `active: true` para restaurar).
- Mensagens do servidor passam de "item" para "produto" (`MESSAGES` em `stock.service.js`).
- Testes do backend: sem registro apaga e libera o nome; com registro guarda e o giro do mês
  (`restocksByItem`) continua contando o produto; segunda chamada idempotente; 404; recepção
  pode; sem sessão 401; resposta sem nenhuma chave de dinheiro (varredura da seção 12.1).
- `docs/painel-administrativo.md` (6.4 e 8.6) precisa ganhar a linha da rota nova e trocar
  "Ativo ou inativo (o inativo some...)" por "removido (guardado) ou apagado".

**Fora do plano (por decisão D19):** quantidade, validade, lote, fornecedor e valor.

**Perguntas para o usuário.**

1. Remover apagar de vez só o produto que nunca teve registro e guardar o que já teve (para o giro
   do mês e a lista de "Produtos removidos") serve? A alternativa é apagar sempre, o que faria o
   giro perder o nome e as reposições do produto.
2. O Estoque hoje só diz "Acabou" e "Reposto", sem quanto resta. Quantidade faria falta no dia a
   dia (por exemplo "restam 3")? Não está no plano; só registro a pergunta.
3. A dica do campo pode dar exemplos de produtos (como "luvas")? 6.4 diz que o plano não sugere
   itens, então ficou sem exemplo.
4. Faz sentido mostrar os produtos "Em falta" primeiro na lista? Hoje é só por nome.

#### 7.9.2 Estoque com quantidade (2026-12-13, alinhada à seção 18 em 2026-12-14)

**Substitui em parte a 7.9.1.** Decisão do usuário (CLAUDE.md 3.5): o produto tem nome, valor e
quantidade que ainda resta; "Reposto" pede a quantidade que chegou; **"Acabou" sai**; a quantidade
cai sozinha quando a consulta de um procedimento que usa o produto é concluída; chegando a zero,
o produto fica "Em falta". O valor é dinheiro: só quem tem `finance.view` (a proprietária, P) vê e
só quem tem `finance.manage` informa; a recepção (R) vê nome e quantidade e adiciona e repõe sem
valor. O contrato é o da seção 18 de `docs/painel-administrativo.md` (18.2 a 18.6). Análise
estática; só tokens, componentes e peças que já existem (`SwitchField` de 19.1, `MoneyField`,
`Sheet`, `ConfirmDialog`, `Notice`).

**Continua da 7.9.1:** vocabulário "produto"; "Adicionar produto" como único botão `primary`
(no alto, ou dentro do painel vazio); "Remover" (apaga se nunca teve movimento, guarda se teve) e
"Restaurar"; "Produtos removidos"; busca com 8 ou mais produtos; `h2` oculto "Produtos em uso";
rótulos falados com o nome do produto; diálogo `hard`; carregando, erro e sem conexão.
**Sai:** "Acabou", "Reposto", "Desfazer" (um engano se acerta com "Corrigir"), a situação "Em
falta desde 12/11" e a frase de uso antiga. **Sem "Acabando"** (plano 18.1, Q9): só "Em falta".
**Lista:** produtos "A conferir" primeiro, depois "Em falta", depois os demais, cada grupo por
nome.

**O que a tela lê (18.4).** Produto: `id`, `name`, `unit`, `quantity`, `quantityKnown`,
`status` (`OUT` = quantidade 0 e conferida, `IN_STOCK`, `CHECK` = veio do estoque antigo, sem
quantidade), `active`, `hasMovements` (ignora o movimento inicial), `usage`
(`[{ serviceId, serviceName, perAppointment }]`) e `unitPriceCents`, **chave que só existe para
quem tem `finance.view`**: R nunca a recebe, e o painel não deixa espaço para ela. Movimento: `id`,
`kind` (`INITIAL`, `RESTOCK`, `CONSUMPTION`, `CORRECTION`), `delta`, `balanceAfter`, `shortfall`,
`occurredAt`, `serviceName` (só no consumo) e `reason` (`COUNT`, `LOSS`, `DISCARD`, `OTHER`; só na
correção); **nunca paciente, consulta ou valor**. Rotas que a tela chama: `GET /stock/items`,
`POST /stock/items`, `PATCH /stock/items/:id`, `DELETE /stock/items/:id`, `POST
/stock/items/:id/restocks`, `POST /stock/items/:id/corrections` (manda `expectedQuantity`),
`GET /stock/items/:id/movements` (30 mais recentes) e, para "Usado nos procedimentos", o `GET
/services` que já existe (`agenda.view`, toda a equipe; só procedimentos ativos).

**Unidade.** Lista fixa num campo de escolha (assim "1 frasco" e "49 frascos" saem certos, sem
adivinhar plural): Unidade/unidades (padrão), Frasco/frascos, Ampola/ampolas, Seringa/seringas,
Caixa/caixas, Pacote/pacotes, Tubo/tubos, Par/pares. O texto da tela usa a forma certa pela
quantidade (1 = singular).

**Cartão do produto (celular de 390 px, uma coluna; a partir de `md`, a grade de 16.5).**

```
┌─▌─────────────────────────────────────────┐   barra âmbar só se "Em falta"
│ Ácido hialurônico                         │   h3 --text-md 600
│ 49 frascos                                │   número --text-xl 600 tabular-nums + unidade --text-md
│ [PackageX Em falta]                       │   chip âmbar (6.5), só com status OUT
│ Usado em: Preenchimento labial            │   --text-sm --text-muted
│ (1 frasco por atendimento)                │
│ Valor unitário R$ 120,00 · Total R$ 5.880,00   ← só P, --text-sm
│ [ Repor ]  [ Corrigir ]                   │   secondary, 1fr cada, 44 px
│ Histórico   Editar   Remover              │   ghost (History, Pencil, Trash2)
└───────────────────────────────────────────┘
```

- **Quantidade é a informação principal**: número grande e a unidade, lidos juntos ("49 frascos")
  em um só `<p>`. Com 0: "0 frascos" mais o chip **Em falta** (ícone e texto; a cor sozinha não
  basta). Sem estado "Em estoque": o número já diz.
- **"Usado em"**: até 2 procedimentos ("Usado em: Preenchimento labial (1 frasco por
  atendimento)"; com mais: "…e mais 2"); nenhum: "Não está ligado a nenhum procedimento. A
  quantidade só muda quando você repõe ou corrige."
- **Valor (só com `finance.view`)**: "Valor unitário R$ 120,00 · Total R$ 5.880,00"
  (`formatMoney`; o total é quantidade vezes valor, só com `status` diferente de `CHECK`). Sem
  valor: "Valor não informado" e "Editar" leva ao campo. R não vê a linha.
- "Corrigir" mostra só esse texto; o rótulo falado é "Corrigir quantidade: Ácido hialurônico". Com
  menos de 20 rem de cartão (320 px), "Repor" e "Corrigir" empilham em largura total (container
  query, como em `StockRow.css`).

**Produto que veio do estoque antigo (`status` `CHECK`; chip "Conferir quantidade").** Os produtos
que já existiam nasceram com quantidade 0 que **ninguém conferiu**; mostrar "0 frascos" ou "Em
falta" seria mentira. É um terceiro estado, diferente de "Em falta":

```
┌───────────────────────────────────────────┐   sem barra âmbar
│ Toxina botulínica                         │
│ Quantidade a conferir                     │   no lugar do número, --text-md 600
│ [ClipboardCheck Conferir quantidade]      │   chip de borda tracejada, texto --text
│ Usado em: Botox (1 ampola por atendimento)│
│ [ Informar quantidade ]                   │   secondary, largura total; sem "Repor" nem "Corrigir"
│ Histórico   Editar   Remover              │
└───────────────────────────────────────────┘
```

- O chip "Em falta" é cheio, âmbar, com `PackageX`; o "Conferir quantidade" é **tracejado**, com
  `ClipboardCheck`: as duas formas e os dois ícones diferem sem depender de cor.
- Sem número, sem "Total" (P vê só o valor unitário). Fora da soma do estoque (resumo, abaixo).
- **"Informar quantidade"** abre a mesma folha de "Corrigir quantidade" com estas diferenças:
  título "Informar quantidade: Toxina botulínica"; contexto "Este produto veio do estoque antigo,
  sem quantidade. Conte quanto há agora."; campo "Quantas unidades há agora" (foco inicial, 0
  vale); **sem "Motivo"** (a tela manda `COUNT`) e sem prévia; botão `primary` "Salvar quantidade"
  (ocupado: "Salvando"). Aviso: "Quantidade informada: Toxina botulínica tem 12 ampolas." Depois,
  o cartão vira um cartão normal ("Repor" e "Corrigir").
- **"Repor" fica escondido** no cartão `CHECK`: repor sobre uma quantidade desconhecida soma ao
  zero errado.
- **Aviso no alto da tela** (`Notice warning`, sem fechar; some quando não resta nenhum `CHECK`),
  logo abaixo da frase de uso: "3 produtos vieram do estoque antigo e estão sem quantidade. Toque
  em “Informar quantidade” em cada um." (um produto: "1 produto veio do estoque antigo e está sem
  quantidade. Toque em “Informar quantidade” nele.").

**Resumo no alto (`dl` em painel de 6.0, abaixo da frase de uso e do aviso acima).** 3 colunas a
partir de `md`, uma linha por dado (rótulo à esquerda, valor à direita) no celular: **Produtos**
(12, só os ativos), **Em falta** (2, `PackageX`, só `OUT`) e, só com `finance.view`, **Valor do
estoque** (R$ 12.340,00, `tabular-nums`; soma quantidade vezes valor dos produtos com valor e
quantidade conferida). Se algum ficou fora, uma linha `--text-xs --text-muted`: "3 produtos sem
valor ou sem quantidade conferida não entram na soma." R vê só Produtos e Em falta.

**Folha "Adicionar produto".** Campos, nesta ordem (um por linha; `focusFirstField`):

| Campo | Rótulo e dica | Regra |
| --- | --- | --- |
| Nome | "Nome do produto" / "Escreva como a equipe chama o material. Sem dados de pacientes." | 1 a 80, igual a hoje |
| Unidade | "Unidade" / "Como você conta este produto." | Escolha da lista acima, padrão "Unidade" |
| Quantidade | "Quantidade que tem agora" / "Só números. Conte o que está guardado hoje." | `quantityMask`, 0 a 99.999; vazio é erro ("Digite a quantidade.") |
| Valor (só com `finance.view`) | "Valor de cada unidade" / "Só números; se tiver centavos, use a vírgula: 120 ou 120,50. Só a proprietária vê este valor." | `MoneyField` (com a máscara de 7.9.3); opcional |
| Usado nos procedimentos | Grupo (`fieldset`, legenda "Usado nos procedimentos") com apoio: "Quando uma consulta destes procedimentos for concluída, a quantidade diminui sozinha. Pode deixar tudo desligado e ligar depois." | Uma linha por procedimento ativo (de `GET /services`) |

Cada linha de procedimento repete o molde de 19.4: `SwitchField` com o nome do procedimento
(Ligado/Desligado) e, **ligado**, logo abaixo um campo "Quantidade usada por atendimento:
Preenchimento labial" (`quantityMask`, 1 a 999, padrão 1, sufixo com a unidade: "frasco(s)"). Desligado, o
número fica guardado até fechar a folha. Rótulo falado distinto por procedimento. Botão
`primary` **"Adicionar produto"** (ocupado: "Adicionando"), fixo no fim da folha como em 19.4.
Aviso: "Produto adicionado: Ácido hialurônico, 50 frascos."

**Folha "Editar produto"** (substitui "Editar nome do produto"): Nome, Unidade, Valor (só com
`finance.view`; esvaziar o campo limpa o valor) e o mesmo grupo "Usado nos procedimentos". **A
quantidade não se edita aqui** (a API recusa): aparece só como texto ("Quantidade agora: 49
frascos. Para mudar, use Repor ou Corrigir.") para toda mudança ficar no histórico; no produto
`CHECK`: "Quantidade ainda não informada. Use “Informar quantidade”." Botão "Salvar produto"
(ocupado: "Salvando"). Aviso: "Produto atualizado: Ácido hialurônico."

**Folha "Repor" (título "Repor: Ácido hialurônico").**

- Linha de contexto: "Agora há 49 frascos."
- Campo **"Quantidade que chegou"** (foco inicial; `quantityMask`; dica "Só o que chegou agora. A
  quantidade é somada ao que já há."). Mínimo 1; com a soma acima de 99.999: "O total não pode
  passar de 99.999."
- Prévia `aria-live="polite"`, que muda ao digitar: "Vão ficar 99 frascos."
- **Só com `finance.manage`**: `MoneyField` "Novo valor de cada unidade (opcional)", já
  preenchido com o valor atual, dica "Deixe como está se o valor não mudou." O valor novo passa a
  ser o valor unitário do produto; a reposição **não** lança gasto no Financeiro (D37).
- Botão `primary` **"Registrar reposição"** (ocupado: "Registrando"). O aviso usa a quantidade
  que a **resposta** traz (não a prévia, que pode ter ficado velha): "Reposto: Ácido hialurônico,
  mais 50. Agora há 99 frascos."
- Erros: vazio "Digite a quantidade que chegou."; zero "Digite 1 ou mais."; produto removido
  (409 `STOCK_ITEM_INACTIVE`): a folha fecha e a página avisa "Este produto foi removido.
  Restaure-o para registrar de novo."

**Folha "Corrigir quantidade" (título "Corrigir quantidade: Ácido hialurônico").** Para acertar a
contagem (perda, quebra, conferência), não para repor.

- Contexto: "O sistema diz que há 49 frascos."
- **"Quantidade certa agora"** (foco inicial; `quantityMask`; já preenchida com a atual; 0 vale).
- **"Motivo"** (campo de escolha, obrigatório): Contagem, Perda ou quebra, Descarte, Outro motivo
  (`COUNT`, `LOSS`, `DISCARD`, `OTHER`; sem texto livre).
- Prévia: "Vai de 49 para 47 (2 a menos)." / "(2 a mais)."; igual à atual: erro "A quantidade é a
  mesma. Não há nada para corrigir."; sem motivo: "Escolha o motivo."
- A tela manda `expectedQuantity` = a quantidade que a pessoa **viu**. Se outra pessoa repôs ou uma
  consulta consumiu nesse meio-tempo, a API devolve 409 `STOCK_QUANTITY_CHANGED`: a folha fecha, a
  lista recarrega e a página mostra `Notice warning` "A quantidade mudou enquanto você corrigia. A
  lista foi atualizada; confira e corrija de novo."
- Botão `primary` **"Corrigir quantidade"** (ocupado: "Corrigindo"). Aviso: "Quantidade
  corrigida: Ácido hialurônico agora tem 47 frascos."

**Histórico (folha "Histórico: Ácido hialurônico")**, os 30 movimentos mais recentes, mais novos em
cima, em `ul`:

| Tipo | Linha |
| --- | --- |
| Quantidade inicial | "12/11, 09:10 · Quantidade inicial: 50" |
| Reposição | "05/12, 14:30 · Reposição: mais 50 · Ficaram 99" |
| Consumo | "12/12, 10:00 · Consumo: menos 1 · Preenchimento labial · Ficaram 98" |
| Consumo com falta | "13/12, 11:00 · Consumo: menos 1; faltou 2 · Preenchimento labial · Ficaram 0" |
| Correção | "12/12, 18:00 · Correção: de 98 para 96 · Contagem" (o "de" vem de `balanceAfter` menos `delta`) |

O sinal vai em palavra ("mais", "menos"), não só em cor ou símbolo. Vazio: "Ainda não há
movimentos. Reposições, consumos dos procedimentos e correções aparecem aqui." Carregando: três
esqueletos de linha; erro: `Notice error` "Não foi possível carregar o histórico." + "Tentar
novamente". O consumo mostra o procedimento e **nunca o paciente**. Os registros antigos de
"Acabou" e "Reposto" (sem quantidade) não aparecem.

**Remover (muda só o texto).** "Sem movimento" vale por `hasMovements` (o registro inicial não
conta). Sem: "“Luvas” será apagado da lista. Como nunca teve movimento, não fica nada guardado.
As consultas concluídas daqui para a frente não descontam mais dele." Com movimento: "“Luvas” sai
da lista e deixa de receber reposições e consumos. O histórico dele continua guardado. Dá para
restaurar depois, em “Produtos removidos”." Se `quantity > 0`, a frase "Ainda há 49 frascos."
vem antes.

**Aviso de produto que acabou, na consulta (`stockAlerts`).** Quando concluir uma consulta (botão
"Compareceu" ou "Concluir com valor", o `PUT` do valor) deixa algum produto em 0, a resposta
traz `stockAlerts` = `[{ itemId, name, unit, quantity, shortfall }]` (`shortfall` 0 = só acabou;
maior que 0 = faltou). Sem alerta, nada muda. Com alerta, um `Notice warning` (ícone
`TriangleAlert`), igual para P e R (não tem dinheiro), no mesmo lugar onde o aviso de sucesso da
ação já aparece:

| Onde | Como |
| --- | --- |
| **Folha da consulta** (`AppointmentSheet`) | Pelo `notice` que a folha já tem (anunciado e com o foco, 6.10): o aviso de sucesso fica e o `Notice warning` entra logo abaixo, **sem sumir sozinho** |
| **Diálogo de valor recebido** (`IncomeDialog`, modo concluir) | Hoje fecha ao dar certo. **Com alerta**, em vez de fechar vira uma tela de resultado dentro do mesmo diálogo: título "Consulta concluída", `Notice success` "Consulta marcada como realizada. Valor registrado.", o `Notice warning` e um só botão `primary` "Entendi" (foco no aviso, `tabindex="-1"`; Esc e "Entendi" fecham e entregam `onDone` como hoje). Sem alerta: o comportamento de hoje |
| **Lista sem folha** (cartão de Pedidos, linha da Agenda) | O aviso da própria página, `Notice warning` abaixo do de sucesso, até a pessoa fechar |

Texto (o conteúdo é de `content/stock.js`; o content-writer pode revisar): um produto,
"Ácido hialurônico acabou com esta consulta." (`shortfall` 0) ou "Ácido hialurônico acabou:
faltou 1 frasco para esta consulta." (`formatQuantity(shortfall, unit)`); vários produtos,
título "Produtos que acabaram com esta consulta" e uma lista com uma frase por produto. Fecha com
a frase "Confira o estoque e use “Repor” quando chegar mais." e, para quem tem `stock.manage`, um
link `ghost` "Ir para o Estoque". A reabertura da consulta devolve o consumo sem aviso (a
resposta não traz alerta).

**Textos novos (resumo; o resto de 7.9.1 vale).**

| Onde | Texto |
| --- | --- |
| Frase de uso | Aqui você vê quanto resta de cada produto. A quantidade diminui sozinha quando uma consulta é concluída; use “Repor” quando chegar mais. |
| Vazio | `h2` "Nenhum produto no estoque ainda" + "Aqui você acompanha quanto resta de cada produto. Adicione o primeiro e diga quantos há; depois ligue-o aos procedimentos que o usam e a quantidade diminui sozinha." + `primary` "Adicionar produto" |
| Botões do cartão | Repor · Corrigir · Informar quantidade (só `CHECK`) · Histórico · Editar · Remover · Restaurar |
| Rótulos falados | "Repor: X", "Corrigir quantidade: X", "Informar quantidade: X", "Histórico: X", "Editar: X", "Remover: X", "Restaurar: X" |
| Erros (recarregam a lista) | "Este produto foi removido. Restaure-o para registrar de novo." · "A quantidade mudou enquanto você corrigia. A lista foi atualizada; confira e corrija de novo." · "Este produto não existe mais. A lista foi atualizada." |

**Estados e acessibilidade (somam-se aos de 7.9.1).**

| Estado | Comportamento |
| --- | --- |
| Carregando | Botão "Adicionar produto", resumo e quatro esqueletos de cartão com a forma do cartão |
| Erro | `Notice error` "Não foi possível carregar o estoque." + "Tentar novamente"; o botão de adicionar fica |
| Corrigir com a quantidade desatualizada | 409 `STOCK_QUANTITY_CHANGED`: folha fecha, lista recarrega, aviso na página (texto acima) |
| Sem conexão | "Repor", "Corrigir", "Informar quantidade", "Remover" e os botões das folhas `disabled`; faixa global (6.15) |
| Sem `finance.view` (R) | Nenhum campo, linha, texto ou dica de valor; nem espaço vazio no lugar |

- Número e unidade num só texto para o leitor de tela ("49 frascos"; no `CHECK`, "Quantidade a
  conferir"). Os chips "Em falta" e "Conferir quantidade" têm texto.
- Folhas: foco no primeiro campo; Esc fecha; foco volta ao botão que abriu (ou ao `h1` se o
  produto sumiu); erros por campo ligados por `aria-describedby`; o campo com erro recebe o foco.
- A prévia ("Vão ficar 99 frascos.") é `aria-live="polite"` e não repete a cada tecla: só quando o
  número fecha (pausa de 400 ms).
- `SwitchField` por procedimento: nome do procedimento no rótulo; o campo de quantidade de cada um
  tem rótulo próprio com o nome do procedimento.
- O aviso de `stockAlerts` é `role="status"` (o `Notice warning` já é) e leva o foco quando a
  folha ou o diálogo o mostram, para quem usa leitor de tela ouvir antes de fechar.
- Alvos de 44 px; sem animação nova (a seção de removidos e as folhas seguem 6.10).

**Responsividade.** 1440 px: resumo em 3 colunas, grade de cartões de 16.5, folha lateral. 768 px:
2 colunas de cartões, folha lateral a partir de `lg` (1024), de baixo antes disso. 390 px: uma
coluna, resumo em linhas, "Adicionar produto" em largura total, folhas de baixo com o botão
fixo no fim, rodapé do cartão em duas linhas se faltar largura; o aviso de `stockAlerts` na
folha da consulta ocupa a largura da folha e quebra o texto. 320 px: "Repor" e "Corrigir"
empilhados, linha de valor quebra em duas ("Valor unitário R$ 120,00" e "Total R$ 5.880,00"),
o diálogo de resultado com botão de largura total.

**Campos que se formatam sozinhos (`admin/src/utils/inputMask.js`).** A pessoa digita só
números. Duas máscaras novas, no mesmo molde `{ max, isKept, strip, format }` das de telefone e
código.

- `quantityMask`: só dígitos, até 5 (até 3 no "por atendimento"), sem separador; teclado
  numérico (`inputMode="numeric"`). Letras e sinais colados são descartados.
- `moneyMask`: ver 7.9.3, vale para todo valor em reais do painel.

#### 7.9.3 Máscara de valor em todo campo de dinheiro (2026-12-14)

**Comportamento.** Quem digita "120" fica com **R$ 120,00** e vê "120" enquanto digita; "1200"
vira "1.200" na hora (o ponto de milhar aparece sozinho); "120,5" fica "120,5" e, ao sair do campo,
"120,50". Os centavos só entram com a **vírgula**; não é a máscara de "centavos que andam da
direita" (quem digita 120 não pode receber 1,20). Os cinco usos (`EntryForm`, `FixedExpenseForm`,
`ServiceForm`, `FaceRegionsField`, `IncomeDialog`) mais o do estoque ganham o mesmo
comportamento, sem mudar nenhum deles.

**`moneyMask` (em `utils/inputMask.js`, mesmo molde).**

| Peça | Regra |
| --- | --- |
| `isKept` | Dígito ou vírgula (o ponto é enfeite que a máscara recoloca, como o parêntese do telefone) |
| `strip(raw)` | Tira "R$", espaços e letras; **só a primeira vírgula** vale; no máximo **7 dígitos** antes dela e **2** depois; zeros à esquerda saem ("007" vira "7"; "0" fica "0"). Um ponto que **não** é de milhar vale como vírgula: texto colado "120.50" ou "120.5" (sem vírgula, 1 ou 2 dígitos depois do último ponto) vira "120,50" e "120,5", em vez de virar 12.050; "1.234" (3 dígitos) continua sendo milhar. Uma vírgula sozinha vira "0," |
| `format(chars)` | Parte inteira em grupos de 3 com ponto; mantém a vírgula e os centavos como foram digitados, inclusive a vírgula no fim ("120,") para a pessoa poder continuar |
| `max` | 10 (7 + vírgula + 2); o corte fino é o do `strip` |

Exemplos: "120" → "120"; "1200" → "1.200"; "1234567" → "1.234.567"; "12345678" → "1.234.567" (corta
no 8º); "120,567" → "120,56"; "R$ 1.234,56" colado → "1.234,56"; ",5" → "0,5"; "abc" → ""; "120.50"
colado → "120,50". O cursor segue a lógica atual (conta os caracteres úteis antes dele, então
inserir um ponto de milhar não o desloca); Backspace sobre o ponto apaga o dígito ao lado, como
já faz com o parêntese do telefone.

**O que muda no `MoneyField`** (`components/MoneyField/MoneyField.jsx`, é o único arquivo de
componente que muda; os chamadores continuam com `{...register('campo')}`):

1. O campo passa a embrulhar o `onChange` que recebe: `onChange={(event) => { applyMask(moneyMask,
   event); onChange?.(event) }}`. A máscara roda **antes** de o React Hook Form ler o valor
   (igual a `withMask`, só que dentro do componente, para ninguém esquecer).
2. `onBlur`: antes de `parseMoney`, tira uma vírgula solta no fim ("120," vira "120"); depois o
   que já existe (um valor claro fica "120,00" via `formatMoneyInput`; um texto que não é valor
   fica como está, para o formulário mostrar o erro).
3. Dica e substituto de texto continuam (`fieldContent.moneyHint` "Use vírgula para os
   centavos.", `moneyPlaceholder` "0,00"); `inputMode="decimal"` e o "R$" dentro da caixa e fora
   do `<input>` continuam como estão.
4. `parseMoney` e `formatMoney`/`formatMoneyInput` **não mudam**: o valor que a máscara deixa ("1.234,56",
   "120") já é aceito por `parseMoney`; valores que a tela preenche ("1.234,56" vindo de
   `formatMoneyInput`) passam pela máscara sem mudar.
5. Testes: `inputMask.test.js` ganha os exemplos acima, mais cursor no meio, colar, Backspace
   sobre o ponto; `MoneyField.test.jsx` confere que digitar "1200" mostra "1.200" e que o valor
   lido pelo formulário continua em centavos corretos; os testes dos cinco chamadores que
   digitam valor continuam passando (o valor final não muda) e os de `routes/*.test.jsx` do
   estoque cobrem "120" = R$ 120,00.

**Mapa para o frontend-developer.**

| Arquivo | Mudança |
| --- | --- |
| `admin/src/content/stock.js` | Textos acima; unidades (singular e plural); `status` com `CHECK`; `stockAlerts`; sai "Acabou", "Reposto", "Desfazer" |
| `admin/src/utils/inputMask.js` (+ teste) | `quantityMask`, `moneyMask` |
| `admin/src/components/MoneyField/` (+ teste) | O `onChange` com máscara e o `onBlur` de 7.9.3 |
| `admin/src/utils/stock.js`, `stockSchemas.js` | `formatQuantity(n, unit)`, ordem (conferir, em falta, demais), soma do estoque (sem `CHECK` e sem valor), esquemas de adicionar, repor, corrigir e informar |
| `admin/src/services/stockApi.js` | `restockItem` (`POST /restocks`), `correctItem` (`POST /corrections` com `expectedQuantity`), `fetchMovements`; leitor aceita `status` `CHECK`, `quantityKnown`, `usage`, e `unitPriceCents` só se vier; sem `recordEvent` nem `undoEvent` |
| `admin/src/utils/apiErrors.js`, `content/errors.js` | `STOCK_QUANTITY_CHANGED` |
| `admin/src/pages/Stock/StockPage.jsx` (+ `.css`) | Resumo, ordem, aviso dos `CHECK`, folhas de repor, corrigir, informar e histórico |
| `admin/src/components/StockRow/` | Quantidade, chips Em falta e Conferir quantidade, "Usado em", valor, botões novos |
| `admin/src/components/StockItemForm/` | Nome, unidade, quantidade (só ao adicionar), valor, grupo de procedimentos |
| Novos: `StockRestockForm/`, `StockCorrectForm/`, `StockHistory/`, `StockUsageFields/`, `StockSummary/`, `StockAlertsNotice/` | Cada um com `.css`; `StockUsageFields` usa `SwitchField`; `StockAlertsNotice` serve a folha, o diálogo e a página |
| `admin/src/components/AppointmentSheet/`, `IncomeDialog/` (+ `.css`), `services/appointmentsApi.js`, `services/financeApi.js` | Ler `stockAlerts` da resposta; mostrar o aviso (folha pelo `notice`, diálogo com a tela de resultado, lista pelo aviso da página) |
| `admin/src/content/indicators.js`, `audit.js` | Giro por reposições continua; rótulos de repor, corrigir, consumo |
| Testes | R sem nada de valor no DOM; máscaras; plural; repor e corrigir com prévia e 409; `CHECK` (chip, sem "Repor", "Informar quantidade"); consumo no histórico sem paciente; ordem; `stockAlerts` nos três lugares; `moneyMask` nos cinco `MoneyField` |

**Para o planejador (a 7.9.2 supõe; ajustar se a seção 18 decidir outro caminho).**

1. **Informar quantidade em produto `CHECK` que tem de fato 0.** "Corrigir" com a mesma quantidade
   dá 422 (18.3); no `CHECK`, 0 para 0 precisa valer (é o que liga `quantityKnown`).
2. **Consumo de produto `CHECK`.** Concluir uma consulta consome de um produto cuja quantidade
   ninguém conferiu e geraria um `stockAlerts` "acabou" falso. Sugestão: pular produto com
   `quantityKnown = false` no consumo e no alerta.
3. **`GET /services`** precisa trazer só procedimentos ativos (ou o painel filtra por `active`).
4. O texto do aviso de 18.3 foi mantido; o `StockAlertsNotice` mostra o `unit` com plural certo.

### 7.10 Financeiro (`/financeiro`, só P)

`h1` "Financeiro", abaixo, `Notice info` fixo "Registro interno. Não é cobrança." Seletor de mês.
Seções:

1. **Consultas sem valor informado** (`h2`, com contagem): lista de cartões curtos (data, paciente,
   procedimento) com botão `secondary` "Informar valor" que abre o diálogo de valor (7.4). Vazio:
   "Nenhuma consulta realizada sem valor neste mês."
2. **Lançamentos** (`h2`) com "Novo lançamento" (`primary`, `Plus`) e a escolha curta Todos /
   Ganhos / Gastos. **Desktop:** tabela (Data 6 rem, Descrição flexível, Tipo 8 rem, Valor 9 rem à
   direita `tabular-nums`, Ações). **Celular:** linhas com data e descrição em cima, valor à direita
   e ações abaixo.

Tipo e sinal não dependem de cor: chip **Ganho** (`ArrowDownLeft`, borda `--border-strong`) ou **Gasto**
(`ArrowUpRight`, mesma borda, tracejada; receita de 6.5), e o valor leva "+" ou "−". Ganho de consulta mostra
"Consulta: <procedimento>", **sem** Editar nem Apagar, com "Corrigir valor" (`ghost`) que abre o
diálogo de valor. Lançamento manual: Editar (`ghost`, `Pencil`) e Apagar (`alert`, `Trash2`, com
diálogo de 6.9). Formulário (folha): Tipo (escolha curta), Valor, Data, Categoria (campo com
`<datalist>` das já usadas), Descrição (opcional, 140, dica "Não escreva dados de saúde nem dados
de pacientes."), e, **só no gasto**, a caixa "Gasto com divulgação (entra no custo por paciente
novo)". Paginação: "Carregar mais" (`secondary`) ao fim, 50 por página.

| Estado | Comportamento |
| --- | --- |
| Mês sem lançamentos | `Banknote` + "Nenhum lançamento neste mês." + "Novo lançamento" |
| Carregando | Esqueleto de duas linhas por seção |
| Erro | `Notice error` por seção + "Tentar novamente" |
| 409 (ganho de consulta) | "Este ganho vem de uma consulta. Corrija o valor da consulta." |
| Sem permissão | R não vê o item na navegação; abrir pelo endereço mostra o bloco de 6.16 sem buscar nada |

O resumo gráfico do mesmo dinheiro (totais, gráficos do mês e dos últimos 6 meses) é a tela
**Vendas** (`/vendas`, só P), especificada na seção 14.

### 7.11 Equipe (`/equipe`, só P)

`h1` "Equipe", botão `primary` "Convidar recepção" (`Plus`). Lista de pessoas (cartão simples:
nome 600, e-mail, perfil, estado, "Último acesso: 21/11, 14:32" ou "Nunca entrou"). Estado em chip:
**Ativa** (`CircleCheck`, esmeralda), **Aguardando primeiro acesso** (`Hourglass`, âmbar,
tracejado), **Desativada** (`CircleX`, cinza). A proprietária aparece com "Proprietária" e sem
ações. Ações por recepção: "Redefinir acesso" (`secondary`, `KeyRound`) e "Desativar" (`alert`).
**Cada ação pede o código do autenticador** (diálogo com campo de 6 dígitos, 6.9).

Convidar (folha): Nome, E-mail, Código do autenticador; botão "Criar convite". **Link mostrado uma
vez**: depois do sucesso, a folha troca o conteúdo por: `Notice warning` "Este link aparece só
agora. Vale por 12 horas e só funciona uma vez. Envie por um canal privado.", o link num campo
somente leitura com `select all` ao focar, botão `primary` "Copiar link" (`Copy`; depois do clique o
rótulo vira "Link copiado" por 4 s, com `aria-live="polite"`), a validade ("Vale até 25/11, 14:30")
e botão `secondary` "Fechar". Redefinir acesso mostra a mesma tela do link.

| Estado | Comportamento |
| --- | --- |
| Vazio (só a P) | `Users` + "Nenhuma recepção cadastrada." + "Convidar recepção" |
| Carregando | Três esqueletos de cartão |
| Erro | `Notice error` + "Tentar novamente" |
| 401 `REAUTH_FAILED` | Erro no campo de código: "Código incorreto. Tente de novo." |
| 409 `EMAIL_IN_USE` | Erro no campo de e-mail: "Já existe uma conta com este e-mail." |
| 429 | "Muitas tentativas. Tente de novo em 14 minutos." |
| Sem permissão | R não vê o item; endereço direto: bloco de 6.16 |

### 7.12 Configurações (`/configuracoes`, só P)

`h1` "Configurações". Duas seções:

1. **Procedimentos** (`h2`): desktop, tabela (Nome, Categoria, Duração, Preço, Ativo, "Editar");
   celular, uma linha por procedimento (nome, "1 hora · a confirmar com a clínica" e "Editar"). A
   folha "Editar procedimento" tem Duração (minutos, múltiplos de 15), Preço (dinheiro, vazio =
   "a confirmar com a clínica"), caixa "Ativo", e `Notice warning` fixo **"O preço aparece no site
   para os pacientes."** Nome e categoria aparecem somente leitura.
2. **Horário de atendimento** (`h2`): editor semanal. Cada dia (segunda a domingo) é um cartão com
   o nome do dia, os períodos (**"Das"** e **"Às"**, campos de horário de 6.3, no celular em duas
   linhas, a partir de `md` lado a lado), botão `icon` "Remover período" (`Trash2`) e botão `ghost`
   "Adicionar período" (`Plus`). Sem período, o cartão mostra "Fechado". Botão `primary`
   "Salvar horário" no fim. Depois de salvar: se `appointmentsOutsideHours` não vier vazio, `Notice
   warning` "N consultas ficaram fora do novo horário." com a lista (nome, data, hora); o horário
   novo vale só para pedidos novos.

| Estado | Comportamento |
| --- | --- |
| Carregando | Esqueletos de linha / de cartão de dia |
| Erro de validação (períodos sobrepostos) | Erro no cartão do dia: "Os períodos não podem se sobrepor." |
| Erro de carga | `Notice error` + "Tentar novamente" por seção |
| Sem permissão | R não vê; endereço direto: bloco de 6.16 |

### 7.13 Auditoria (`/auditoria`, só P)

`h1` "Auditoria". Filtro de período: duas datas (De, Até; padrão últimos 7 dias) e botão
`secondary` "Filtrar". **Desktop:** tabela (Data e hora 10 rem, Quem 12 rem, Ação flexível,
Detalhe flexível). **Celular:** linhas com a ação em 600, "Quem · data e hora" em `--text-xs`
`--text-muted` e o detalhe abaixo. Ações em texto de equipe ("Confirmou pedido", "Marcou falta",
"Apagou bloqueio"), nunca códigos internos. Detalhe em palavras ("Aguardando confirmação →
Confirmada"; "Valor: R$ 150,00"); chaves desconhecidas não aparecem. 50 por página, botão
"Carregar mais".

| Estado | Comportamento |
| --- | --- |
| Período vazio | `ScrollText` + "Nenhuma ação registrada neste período." |
| Carregando | Cinco esqueletos de linha |
| Erro | `Notice error` + "Tentar novamente" |
| Sem permissão | R não vê; endereço direto: bloco de 6.16 |

### 7.14 Minha conta (`/conta`)

`h1` "Minha conta". Topo: `<dl>` com Nome, E-mail, Perfil, "Último acesso". Abaixo, três seções (cada
uma um cartão de vidro (6.0, lista 1), `padding: var(--space-4)`, `h2`), cada formulário com o campo de
código do autenticador (reautenticação):

1. **Senha**: Senha atual, Nova senha (com as regras), Código; botão "Trocar senha". Sucesso:
   `Notice success` "Senha trocada. As outras sessões foram encerradas."
2. **Códigos de recuperação**: texto "Gere 10 códigos novos. Os antigos deixam de valer." + Código +
   botão `secondary` "Gerar novos códigos". Sucesso: a grade de 10 códigos (como 7.2, passo 4), o
   `Notice warning` "Aparecem só agora. Guarde fora do celular." e "Copiar códigos".
3. **Sessões**: "Encerrar as outras sessões" + Código + botão `alert`.

No fim, botão `secondary` "Sair" (`LogOut`). Estados: erro de código ("Código incorreto. Tente de
novo."), 429, sem conexão (botões desabilitados), carregando (esqueleto da `<dl>`).

---

## 8. Site do paciente (`frontend/`)

### 8.1 Chips `NO_SHOW` e `DECLINED` em `AppointmentCard`

O cartão da área do paciente é de vidro escuro; os estados leem `--text` (marfim) e a borda do chip
leva a cor. Os dois estados novos (ícones `UserX` e `CircleSlash`, texto vindo de `statusLabels`):

```css
/* AppointmentCard.css, dentro de @layer components */
.appointment-card[data-status='NO_SHOW'] .appointment-card__status {
  --status-color: var(--color-champagne);

  border-width: 2px;
  background-color: color-mix(in srgb, var(--color-champagne) 14%, transparent);
}

.appointment-card[data-status='DECLINED'] .appointment-card__status {
  --status-color: var(--slot-busy);

  border-style: dashed;
}
```

Os dois também entram na lista de cartões apagados (junto com `CANCELLED` e `COMPLETED`, mesmo
`--glass-fill-dim`, sem sombra, sem desfoque e data em `--text-muted`) e na linha de cor da data.
`PENDING_APPROVAL` (só defesa; não chega a paciente) usa o padrão de `REQUESTED` e o ícone `Clock`
(o `STATUS_ICONS ?? Clock` já cobre). Nada depende só de cor: ícone, texto e borda (contínua,
espessa ou tracejada) diferenciam os sete estados. Texto marfim sobre o vidro: 12,0 : 1 no pior
fundo (mancha âmbar a 36%); borda tracejada cinza sobre o vidro: 3,25 : 1.

Orientação do `DECLINED` (spec 10): linha de apoio abaixo do chip, `--text-sm` `--text-muted`, com
o botão "Falar com a clínica" (o mesmo `Button` com `MessageCircle` já usado em
`appointment-card__late`).

### 8.2 Cartão da nota (`components/RatingPrompt`)

`GlowCard` com `glass-card`, igual ao cartão de "Minha agenda", no topo da página, **sem** moldura
extra nem ilustração. Largura da coluna da lista (até 56 rem). Estrutura:

```
┌──────────────────────────────────────────────────────────────┐
│ De 0 a 10, quanto você recomendaria a Brilhant Clinic a um   │  <legend> --text-lg
│ amigo ou familiar?                                           │
│ Consulta de 12/11, Design de sorriso                         │  --text-sm --text-muted
│ ( 0)( 1)( 2)( 3)( 4)( 5)( 6)( 7)( 8)( 9)(10)                 │  11 opções
│ 0 — Não recomendaria          10 — Recomendaria com certeza  │  --text-xs
│ Resposta opcional. A equipe vê só o resultado geral do mês.  │  --text-xs --text-muted
│ (texto da revisão de segurança: a nota não é anônima no banco)│
│ [ Enviar ]  [ Agora não ]                                    │
└──────────────────────────────────────────────────────────────┘
```

- `<fieldset>` com `<legend>`; 11 rádios nativos visualmente escondidos, cada um com um rótulo
  de **44 x 44 px no mínimo**. O rótulo de 0 leva o texto oculto "0, não recomendaria" e o de 10 "10,
  recomendaria com certeza"; as pontas também aparecem escritas abaixo.
- **Grade:** abaixo de 24 rem, 4 colunas (4/4/3 linhas; cada opção tem cerca de 58 px em 320);
  de 24 rem a 47,99 rem, 6 colunas (6/5; 47 px em 384); a partir de 48 rem, 11 colunas numa linha
  (54 a 56 px). `gap: var(--space-2)`. Conferido por conta para 320, 390, 768, 1024 e 1440 px.
- Opção: fundo `--glass-hover-soft`, borda 1 px `--glass-border`, raio `--radius-md`, `--text-md` 600,
  texto marfim (8,9 : 1). **Marcada:** fundo `--gradient-day` (âmbar para champagne), texto
  `--color-espresso-950` (5,8 : 1 no lado âmbar, 14,1 : 1 no champagne), peso 700, `Check` de 16 px
  antes do número e `--ring-slot-selected` não se usa (o anel é o foco). Foco: o anel padrão do
  site (`--focus-ring`, champagne) em volta da opção.
- Botões: "Enviar" (`Button variant="solid"`, desabilitado até marcar uma opção e sem conexão) e
  "Agora não" (`Button` outline). Sem campo de texto.
- Estados: **enviando** ("Enviando…" no botão); **erro** `FormNotice` (`role="alert"`) "Não foi
  possível enviar sua resposta. Tente de novo."; **obrigado**: o cartão vira uma linha com
  `CheckCheck` e "Obrigado pela resposta." (`role="status"`); **sem conexão**: botão desabilitado e o
  aviso de conexão que o site já usa; **agora não**: o cartão some até a página abrir de novo.
- Quando `GET /api/ratings/pending` devolve `null`, ou falha, **nada aparece**.

---

## 9. Movimento e acessibilidade

> **Substituída em 2026-11-29 pelas seções 0.13 (movimento) e 0.14 (acessibilidade).** A entrada dos painéis, que esta
> seção dizia não existir, passou a existir por pedido do usuário. O resto da lista (regiões vivas, um `h1` por tela, foco
> no `h1`, `lang`, zoom) segue valendo.

**Reescrita em 2026-11-27.** Mesma linguagem do site (curva `--ease-out`, distâncias curtas); o
que entra é o brilho do botão e a cascata do login.

**Movimento:**

| Elemento | Animação | Duração |
| --- | --- | --- |
| Folha (de baixo no celular, lateral no desktop) e diálogo | `translate` de 16 px (folha) ou 8 px (diálogo) e `opacity` 0 para 1; o fundo escurecido só `opacity` | `--duration-base` |
| Hover e foco de botão, linha, item, aba | `background-color`, `border-color`, `color` | `--duration-fast`, `--ease-standard` (o botão usa 800 ms no anel e no brilho, como o site) |
| **Arco de brilho do botão `primary`** | Gira por `transform`, 90 passos em 3 s (30 por segundo), só com o botão na tela (`data-shine`) | 3 s, infinito |
| Brilho de baixo do botão (hover e foco) | "Respira" (`scale` 1 a 1,2), 135 passos em 4,5 s | 4,5 s |
| Campo (foco) | `border-color` e `background-color` | `--duration-base` |
| Esqueleto | Pulso de opacidade, a 30 quadros por segundo | 1,4 s |
| Botão carregando | `LoaderCircle` girando | 700 ms, linear |
| Entrada do login e do Primeiro acesso | `auth-rise`: sobe 1 rem, `opacity` e `blur(6px)`, em cascata de 100 ms | 600 ms, uma vez |
| Faixa de conexão | Aparece e some sem deslizar | 0 |
| Troca de mês, dia, passo, rota | Nenhuma (o conteúdo troca; o anúncio é por `aria-live`) | 0 |

Não há animação de entrada de página, de rolagem nem de lista (o site tem `patient-enter`; no
painel cada troca de tela seria uma espera a mais para quem trabalha com pressa).

**Com `prefers-reduced-motion: reduce`:** o arco do botão e o reflexo ficam **parados** (todas as
animações do botão ficam em `no-preference`, como no site); a "respiração" do brilho não anda; a
cascata do login não roda; sem `translate` na folha e no diálogo (só `opacity` imediata,
`0.01ms`); esqueleto parado; `LoaderCircle` parado (o ícone e o texto "Salvando…" bastam);
`scroll-behavior: auto`. O bloco `*, *::before, *::after { animation-duration: 0.01ms !important
… }` do `base.css` continua como rede de segurança.

**Acessibilidade:**

- `lang="pt-BR"`; **`<meta name="color-scheme" content="dark">`** e `theme-color` `#1a120b` no
  `index.html` (era `light` e mocha); `html { color-scheme: dark }`. Um `<main id="conteudo">` e um
  "Pular para o conteúdo" (`z-index: var(--layer-skip-link)`, visível ao receber foco; fundo
  `--accent`, texto `--button-ink`).
- A navegação lateral é `<nav aria-label="Principal">`; a barra de abas também. O item atual leva
  `aria-current="page"`.
- Cada tela tem **um** `h1`; o foco vai ao `h1` (`tabindex="-1"`) ao trocar de rota (conferido:
  a ordem de Tab recomeça a partir do `h1`). O título da aba do navegador é "Agenda · Painel
  Brilhant Clinic" (com "(3) " na frente quando houver pendências).
- Alvos de 44 x 44 px em todo controle (botões, linhas clicáveis, abas, caixas e rádios por meio
  do rótulo). Distância de 8 px entre alvos vizinhos.
- Diálogos e folhas: foco preso, Esc fecha (exceto clique no fundo em ação difícil de desfazer),
  foco devolvido, `aria-labelledby` no `h2`.
- Regiões vivas: o contador de pendências (`aria-live="polite"`, só quando aumenta), o período dos
  indicadores, o resultado de ações (`role="status"`), erros (`role="alert"`); **uma** região por
  evento.
- Cor nunca sozinha: chips (ícone, texto, estilo da borda), bloqueio (listras, ícone, texto),
  item ativo (fundo, peso, filete; aba: fundo cheio e peso), "precisa de ação" (barra e chip em
  texto), erro (ícone, texto, borda de 2 px), botão de ação destrutiva (anel de 2 px e verbo),
  tipo de lançamento (ícone, texto, sinal), contador (número), segmento marcado (`Check`, peso).
- `prefers-contrast: more`: cartões, linhas, tabelas e campos opacos (`--color-espresso-800` e
  `--color-espresso-950`) com borda `--border-strong`; botão com anel cheio em champagne e sem
  reflexo; chips com borda de 2 px. `prefers-reduced-transparency: reduce`: sem desfoque (barras
  em espresso-900 opaco) e fundos opacos. `forced-colors: active`: bordas em `CanvasText`, cartões
  em `Canvas` sem sombra, botão em `ButtonFace`/`ButtonText`, foco em `Highlight`, item e aba ativos
  com `outline: 2px solid Highlight`.
- `touch-action: manipulation` em controles; sem `user-scalable=no`; texto reflui em zoom de
  200%.

---

## 10. Contraste medido

> **Substituída em 2026-11-29 pela seção 0.15.** Estas tabelas medem a pele escura (espresso e champagne) e **não valem
> mais** para o painel; 10.6 e 10.7 são do site e continuam válidas.

**Reescrita em 2026-11-27** (as tabelas de 2026-11-24 eram sobre fundo claro e deixaram de valer;
a 10.6, do site, ficou). Método: razão de luminância relativa do WCAG 2.x, calculada em script
(Node) sobre os hexadecimais dos tokens, **misturando as transparências** na ordem em que o
navegador as empilha. Mínimos: 4,5 : 1 para texto comum, 3 : 1 para texto grande e para
componentes de interface. **O pior caso é o vidro sobre o centro da mancha âmbar** (a mancha 1 do
fundo, 36% de âmbar sobre espresso-900, no ponto mais claro); onde o texto não tem vidro por
baixo, o pior fundo é a própria mancha. **Conferido contra pixel renderizado:** no protótipo, o
pixel dentro de um cartão no centro da mancha mediu `#472C13` (previsto `#472C12`), o que valida a
mistura. Medido em 2026-11-27.

### 10.1 Fundos (hexadecimais resultantes)

| Fundo | Cor | Onde |
| --- | --- | --- |
| Página | `#1A120B` | Fora das manchas |
| Mancha âmbar 36% | `#593717` | Pior fundo **sem** vidro (título, campo, texto solto) |
| Vidro (preto 20%) sobre a mancha | `#472C12` | Pior fundo de cartão, linha, tabela e chip |
| Vidro + branco 10% | `#59412A` | Cabeçalho de tabela, linha em hover |
| Campo (marfim 6%) sobre o vidro | `#52381F` | Campo de formulário; focado (âmbar 14%): `#593716` |
| Diálogo e folha | `#241910` | Opaco |
| Barra de abas (preto 50%) sobre a mancha | `#2C1C0B` | Mais claro ainda se rolar um cartão marfim por baixo: ver 10.3 |
| Login: mancha 38% / cartão / cúpula de luz | `#5C3918` / `#3E2712` / `#64513D` | A cúpula só cobre o topo do cartão (emblema); título e campos ficam no `#3E2712` |

### 10.2 Texto

| Par (texto sobre fundo) | Página | Mancha | Vidro na mancha | Cab. de tabela | Diálogo | Login cartão |
| --- | --- | --- | --- | --- | --- | --- |
| `--text` marfim | 17,4 | 9,95 | 12,04 | 8,88 | 16,14 | 13,12 |
| `--text-muted` (marfim 76%) | 10,26 | 6,52 | 7,65 | 5,94 | 9,72 | 8,22 |
| `--heading`, `--accent`, número do indicador, link (champagne) | 13,46 | 7,71 | 9,33 | 6,88 | 12,51 | n/a |
| `--alert` (`#DEAB77`, âmbar a 60%) | 9,01 | **5,16** | 6,25 | **4,61** | 8,37 | 6,80 |

No login, sobre a cúpula do topo (pior caso, só o emblema fica ali): marfim 7,09, `--text-muted`
4,91, `h1` champagne 5,49. **Por que o `--alert` é 60% e não os 72% do site:** com 72%
(`#D79C61`) o texto de erro sobre a mancha sem vidro mede **4,46 : 1** e sobre o cabeçalho de
tabela **3,98 : 1**, as duas abaixo de 4,5.

| Outros textos | Razão |
| --- | --- |
| Placeholder (marfim 65%) sobre campo / campo focado | 5,32 / 5,24 |
| Marfim sobre campo focado | 9,96 |
| Selo "Por fora" (`--text-muted` sobre vidro) | 7,65 |
| `--text-muted` sobre a barra do dia no celular (preto 50% sobre a mancha) | 9,39 |

### 10.3 Botões e navegação (texto)

| Par | Razão |
| --- | --- |
| Champagne-100 sobre espresso-950 (`secondary`, `icon`) | 17,32 |
| Champagne-100 sobre mocha-700 (recheio do `primary`, no alto) | 11,64 |
| Idem com o reflexo dourado a 22% / com o brilho de baixo em repouso (45%) | 7,56 / 7,16 |
| `--alert` sobre espresso-950 (`alert`) | 8,18 |
| Marfim sobre espresso-950 (texto em hover) | 18,24 |
| Hover, **pior caso teórico** (ouro a 55%, a intensidade só do rente à borda de baixo, no ponto do texto): `primary` / `secondary` / `alert` | 4,21 / 5,32 / 5,70 |
| Desabilitado (50% de opacidade) sobre página / vidro na mancha | 4,98 / 5,22 |
| Champagne sobre o item ativo da barra lateral (champagne 12%) sobre vidro / sobre mancha | 10,72 / 6,86 |
| `--text-muted` na barra lateral (vidro sobre espresso) | 10,49 |
| Marfim no item em hover (champagne 7%) sobre vidro na mancha | 10,09 |
| Espresso-900 sobre a aba ativa (champagne) | 13,46 |
| `--text-muted` na barra de abas: sobre a mancha / sobre um cartão marfim a 20% rolando por baixo | 9,39 / 7,74 |
| Espresso-950 sobre o contador âmbar | 5,76 |

O `primary` em hover fica em 4,21 : 1 **só** no ponto teórico em que o brilho de baixo chega a 55%
na altura do texto; o brilho decai com a distância da borda (o texto fica a cerca de 22 px dela) e
o estado dura enquanto o ponteiro está em cima. É o comportamento do botão do site, que não mudou;
se o usuário quiser o mínimo garantido mesmo nesse ponto, a intensidade do brilho de baixo do
`primary` (os 55% de `.button__label::after`) cai para 45% (5,1 : 1). Dúvida N4.

### 10.4 Componentes de interface (3 : 1)

| Elemento | Medida |
| --- | --- |
| Borda de campo (marfim 50%) sobre campo/vidro na mancha / página / mancha sem vidro / diálogo / login | 3,83 / 4,80 / 3,42 / 4,59 / 4,04 |
| **Borda de campo do site (marfim 24%), para comparação** | **1,98** (vidro na mancha) e 2,14 (página) |
| Anel de foco champagne sobre vidro na mancha / página / cúpula do login | 9,33 / 13,46 / 5,49 |
| Barra âmbar "precisa de ação" sobre vidro na mancha / página | 3,80 / 5,49 |
| Borda de chip: esmeralda / âmbar / champagne sobre vidro na mancha | 6,10 / 3,80 / 9,33 |
| Borda de chip cinza sobre vidro na mancha / página | 3,25 / 4,83 |
| Ícone do aviso: `info` / `warning` (âmbar puro) / `error` / `success` sobre vidro na mancha | 9,33 / 3,80 / 6,25 / 6,10 |
| Borda do diálogo (`--border-strong`) sobre o diálogo | 5,92 |
| Segmento marcado (espresso-950 sobre âmbar / sobre champagne) | 5,76 / 14,13 |
| Caixa de seleção e marca (champagne) sobre vidro na mancha | 9,33 |
| **Anel do botão** (30% de ouro em repouso / 55% no `primary` / 70% aceso) sobre vidro na mancha | **1,2 / 2,3 / 3,2** |

**Honestidade sobre o botão.** O anel dourado do botão em repouso mede 1,2 a 2,3 : 1, abaixo de
3 : 1, igual ao botão do site. Não é ele que identifica o controle: o **rótulo** (17,3 : 1) e o
**foco** (champagne, 9,3 : 1) identificam; a WCAG 1.4.11 não exige a borda de um botão cujo texto
já o identifica. O campo vazio, que não tem texto, **tem** borda a 3,4 : 1 ou mais.

### 10.5 Chips, avisos e faixas

| Elemento | Razão |
| --- | --- |
| Marfim sobre o chip de vidro (sobre a mancha) | 12,04 |
| Marfim sobre o chip `NO_SHOW` (champagne 14%) | 8,39 |
| Espresso-950 / espresso-900 sobre o selo "Hoje" (champagne) | 14,13 / 13,46 |
| Marfim sobre o aviso (acento a 10%): `info` / `warning` / `error` / `success`, sobre vidro na mancha | 9,33 / 10,29 / 10,08 / 10,31 |
| Idem direto sobre a mancha, sem vidro | 7,81 / 8,62 / 8,44 / 8,66 |
| Faixa de conexão (marfim sobre espresso-950) / restabelecida (esmeralda 14%) | 18,24 / 14,78 |
| Faixa de bloqueio: marfim sobre a listra forte (cinza 20% sobre a mancha) / suave | 8,19 / 9,22; `--text-muted`: 5,54 |

**Todos passam.** O texto do chip e do aviso nunca leva a cor do estado, só `--text`; o estado é
lido pelo texto e pelo ícone.

### 10.6 Site (cartão da nota e chips novos), pior caso: mancha âmbar a 36% sobre espresso-900, vidro a 20% por cima (`#472C12`)

| Par | Razão |
| --- | --- |
| Marfim sobre o vidro | 12,04 |
| Marfim a 76% (`--text-muted`) | 7,65 |
| Marfim a 60% (`--glass-label`) | 5,39 |
| Marfim sobre a opção não marcada (branco a 10% sobre o vidro) | 8,88 |
| Espresso-950 sobre âmbar (lado escuro do `--gradient-day`) | 5,76 |
| Espresso-950 sobre champagne (lado claro) | 14,13 |
| Borda champagne (NO_SHOW) sobre o vidro | 9,33 |
| Borda cinza tracejada (DECLINED) sobre o vidro | 3,25 |


### 10.7 Achados no site (não alterados nesta rodada)

Medidos com o mesmo método, sobre o vidro na mancha: a borda do campo do site (marfim a 24%,
`TextField.css`) mede **1,98 : 1** e, sobre a página, 2,14 : 1, abaixo dos 3 : 1 da WCAG 1.4.11
para a fronteira de um campo vazio; o âmbar de erro do `FormNotice` e do `TextField` (72% de
âmbar, `#D79C61`) mede **4,46 : 1** sobre a mancha sem vidro, abaixo de 4,5 : 1. O painel corrige
os dois nos próprios tokens (`--border-field`, `--alert`); o site é do frontend-developer.
Dúvida N3.

---

## 11. Verificação

**Reescrita em 2026-11-27.**

**Feito:**

- **Protótipo no painel de verdade**, sem tocar em `admin/`: CSS injetado (sem `@layer`) na página
  aberta em `http://localhost:5174`, logado como a proprietária fictícia de demonstração, em Chrome
  (agent-browser). Capturas inspecionadas: **1440 px**: Agenda (tabela), Pedidos, Indicadores,
  Financeiro, Estoque, Configurações, Minha conta, Equipe, folha de detalhe da consulta, diálogo
  "Faltou", faixa de bloqueio (injetada, a tela real não tinha bloqueio), foco de teclado no nome
  do paciente; **1024 px**: Agenda; **390 px**: Agenda, Pedidos, Nova consulta, Indicadores, folha
  "Mais" e Entrar; **320 px**: Pedidos; Entrar em 1440 px.
- **Painel × site lado a lado** (capturas de "Minha agenda", "Agendar consulta", "Perfil" e
  "Entrar" do site em 1440 e 390 px): fundo, item ativo da barra lateral, campo, botão, chip e
  cartão de login conferem na composição e nos tons.
- **Contraste:** script (Node) com mistura de transparência, todas as tabelas da seção 10;
  conferido contra o pixel renderizado (`#472C13` medido, `#472C12` previsto) para o pior fundo.
- **Desfoque:** comparei capturas com e sem `backdrop-filter` nos cartões (pixels lisos, fora de
  texto e borda): diferença máxima de 5/255, só 0,17% dos pixels acima de 2/255.
- **Teclado:** o anel de foco champagne aparece no nome do paciente da tabela; o foco vai ao `h1`
  ao trocar de rota (a ordem de Tab recomeça a partir do `h1`), como a seção 9 prevê.
- Achados que o protótipo revelou e já estão na spec: o botão de ver a senha saía do campo (6.1,
  item 8); "Minutos" cortado no horário (6.3); o crescente do filete âmbar em borda arredondada
  (6.0); o `--alert` do site e a borda de campo do site abaixo do mínimo (1.3 e 10); o título do
  login em duas linhas (4.1); o texto das opções da escolha curta sumindo (6.3, "Escolha curta").

**Não verificado (e por quê):**

- **768 px**, e **320 px** em quase todas as telas (só Pedidos): o protótipo cobre 1440, 1024 e
  390. Em 320 as contas de largura da spec valem, mas não conferi tela por tela.
- **O que o protótipo não tinha:** as regras dentro de `prefers-reduced-motion`,
  `prefers-contrast: more`, `prefers-reduced-transparency` e `forced-colors` (estão escritas, não
  foram emuladas). O arco do botão no protótipo gira também no `primary` fora da tela (o
  `data-shine` não existe no painel).
- **Hover, estados carregando e desabilitado** dos botões e dos campos, e a entrada em cascata do
  login: escritos na spec, não vistos.
- **Telas e estados:** Bloqueios (a API do demo respondeu "Não foi possível carregar os
  bloqueios", então não vi a lista com dados), Auditoria e o editor de horário em Configurações
  (capturados, não inspecionados), Primeiro acesso, o Entrar com `Notice` de erro.
- **Leitor de tela, zoom de 200%, Safari e iOS** (`backdrop-filter`, `cqi`), **celular real** e
  **desempenho** (sem perfil de GPU: a decisão de girar só o arco do `primary` e de tirar o
  desfoque de cartões é de conta e de comparação de pixels, não de medição de quadros).
- `npm run lint` e `npm run build`: não se aplicam (nada em `admin/` nem em `frontend/` foi
  alterado). Os testes do backend não foram rodados (apagam o banco de demonstração).

---

## 12. Dúvidas e pontos para o agente principal

### 12.0 Dúvidas novas do passe visual (2026-11-27)

**N1. Foto da profissional no login.** O login do site tem a foto (painel à direita, a partir de
`lg`); o do painel está **sem**, porque seria um elemento novo que ninguém pediu. Se o usuário
quiser a mesma composição de duas colunas, é uma opção: reusar `.auth-shell__art` do site e uma
das fotos autorizadas (a do login do site), só em Entrar. Decidir.

**N2. Título com degradê dourado.** O pedido citou títulos "com o degradê dourado". As páginas da
área do paciente do site (Minha agenda, Agendar consulta, Perfil) usam **champagne chapado**; o
degradê é só da landing. Segui o site. Se o usuário quiser o degradê no `h1` do painel: entram
`--color-champagne-400` e `--gradient-gold-text` (mesmos valores do site) e, no `h1`,
`background-image: var(--gradient-gold-text); background-clip: text; -webkit-text-fill-color:
transparent` (a receita de `SectionHeading.css`).

**N3. Dois valores do site abaixo do mínimo de contraste.** A borda do campo (marfim a 24%) mede
2,0 : 1 (mínimo 3 : 1), e o âmbar de erro do `FormNotice` (72%) mede 4,46 : 1 sobre a mancha sem
vidro (mínimo 4,5 : 1). O painel usa 50% e 60%. **O site continua com os valores originais**
(`TextField.css` e `FormNotice.css` são do frontend-developer, fora do meu escopo nesta rodada).
Corrigir o site também? É uma linha em cada arquivo.

**N4. Botões em caixa alta de 11 px.** Fiel ao site e à referência. Para a proprietária lendo no
celular ao ar livre, "INFORMAR VALOR" a 11 px é pequeno; alternativa: 12 px (`0.75rem`) só no
painel, sem tocar nos tokens. E o hover do `primary` mede 4,21 : 1 no pior ponto teórico (10.3);
reduzir o brilho de 55% para 45% resolve. Aceitar o tamanho do site ou ajustar?

**N5. Arco de brilho: só no `primary` e só na tela.** O site gira em todo botão visível. No
painel, 10 cartões de pedido têm 20 botões; por isso o arco gira só no `primary`. Para "só na
tela" precisa do `shine.js` e de `useShineRef` no `Button.jsx` (mudança de `.jsx`, 13.3).
Aprovar, ou preferir sem JS (o arco gira sempre no `primary`, ou fica parado)?

**N6. Cartões sem desfoque.** O pedido lista o desfoque entre as receitas do site. Medido: com ou
sem desfoque a diferença visível é nula (5/255), e o custo em GPU é real em 7 tabelas por semana.
Se o usuário quiser o desfoque mesmo assim, é `backdrop-filter: blur(var(--glass-blur))` na
lista 1 de 6.0.

**N7. Barra lateral de 15 rem** (a do site tem 12 rem). "Configurações" e o contador de Pedidos
precisam do espaço. Aceitar?

**N8. Aba ativa do celular em champagne cheio**, como a aba do site no celular. É forte numa
barra fixa. Alternativa, igual à barra lateral do desktop: fundo champagne a 12%, texto
champagne e o filete de 2 px. A primeira é mais fiel ao site; a segunda, mais discreta.

**N9. Sem animação de entrada de página** (o site tem `patient-enter`). Mantive o painel sem ela:
tela que abre para confirmar um pedido não deve esperar 600 ms. Aceitar?

**N10. `data-surface`.** Mantive `work`, `nav` e `brand` com os mesmos tokens para não mexer em
oito `.jsx` (13.3). Renomear tudo para `dark` é uma troca mecânica, se o usuário preferir um nome
só.

**N11. Observação sobre o demo (não é CSS):** a tela Bloqueios mostrou "Não foi possível carregar
os bloqueios" na API de demonstração, e o botão "Novo bloqueio" ficou visível ao lado.

### 12.A Dúvidas de 2026-11-24: situação depois da revisão

São as 16 dúvidas originais, com a situação de 2026-11-27 marcada nas que mudaram (1, 3, 9, 13);
as demais valem como estão.

1. **Números em Montserrat, não em Bodoni.** **Mantida** (seção 4.2). Em 2026-11-27 a Bodoni passou
   a ser também o `h2` e o título de diálogo e folha; nunca nos números.
2. **Rótulo "Números" na aba.** "Indicadores" não cabe numa aba de celular. Opções: "Números" só na
   aba (proposta), "Dados" ou renomear a tela. Qual?
3. **Sem vermelho na paleta.** **Mantida.** Erro e ação destrutiva usam o âmbar claro `--alert`
   (60% de âmbar sobre marfim, `#DEAB77`; antes `amber-700`) com ícone, texto e borda de 2 px
   (precedente do `FormNotice` do site). Se a clínica aceitar um vermelho derivado, só o
   `--alert` muda de valor.
4. **"Dia fechado" (spec 9.2).** R não lê o horário de atendimento (`settings.manage`), então a
   agenda não sabe que o domingo é fechado. O desenho mostra "Dia inteiro bloqueado" quando há
   bloqueio e "Sem consultas" no resto. Para mostrar "Fechado", a API de agenda precisaria
   devolver os dias sem expediente.
5. **Soma do contador de pendências** (P: pedidos + aguardando aprovação + sem resultado; R: pedidos +
   sem resultado). A API devolve três números; o frontend decide. Confirmar.
6. **"Informar o valor depois".** O desenho não oferece "marcar como realizada sem valor" para P
   (o diálogo exige o valor, aceita 0), embora a API permita (`complete`). Se a Brunna quiser
   marcar rápido pelo celular, vale um botão `ghost` no diálogo.
7. **"Mostrar itens desativados" no Estoque.** A API tem `includeInactive`, mas a spec 9.2 não cita
   a caixa; sem ela, não há como reativar. Incluí a caixa.
8. **Lista dentro do cartão de indicador** (atendimentos e giro por item): 3 linhas e "Mostrar
   todos". A spec diz "só os itens repostos"; o limite protege o cartão de crescer sem fim.
9. **Vidro no login.** **Substituída em 2026-11-27:** o login agora tem o cartão de vidro do site
   (7.1), sem a foto (N1). Antes: nenhum vidro, cartão marfim sobre mocha.
10. **Horário em dois `select`** (hora e minutos de 15 em 15) em vez de `type="time"`, que ignora o
    passo no iOS.
11. **"Faltou" (painel) e "Não compareceu" (site)** para `NO_SHOW`: tom de equipe e de paciente.
    Podem ser unificados.
12. **`cqi`** (unidade de container query) no tamanho do número: suporte amplo desde 2023; se o
    alvo de navegadores for mais antigo, o piso de 28 px entra como valor fixo.
13. **Verde esmeralda mais escuro.** **Não se aplica mais:** os chips são de vidro com borda na cor e
    texto marfim (6.5). Sem token novo fora da paleta.
14. **D14 do planejador** continua em aberto no `CLAUDE.md` (seção 3.5) e vale também para este
    desenho: a R vê indicadores sem dinheiro.
15. **QR no primeiro acesso:** não aparece abaixo de `md` (não se escaneia a própria tela). A chave
    e o link `otpauth://` cobrem o celular.
16. **Arquivos fora do meu escopo nesta etapa** que o documento prevê para a etapa 4:
    `frontend/src/components/AppointmentCard/AppointmentCard.css` (trecho em 8.1) e
    `frontend/src/components/RatingPrompt/RatingPrompt.css` (seção 8.2); o `.jsx` correspondente
    (ícones `UserX` e `CircleSlash` em `STATUS_ICONS`, marcação do `RatingPrompt`) é do
    frontend-developer.

### 12.1 Respostas do agente principal (2026-11-24)

Valem para a implementação; o usuário pode ajustar no fechamento da fase.

| # | Resposta |
| --- | --- |
| 1, 3, 4, 5, 7, 8, 9, 10, 12, 13, 15 | Aceitos como propostos. O site também não tem vermelho: erros usam a paleta, como no `FormNotice`. |
| 2 | "Números" só na aba do celular; o título da tela e a barra lateral continuam "Indicadores". |
| 6 | Entra o botão `ghost` "Informar depois" no diálogo de conclusão da proprietária: marca como realizada sem valor (`complete`) e a consulta vai para "Consultas sem valor informado". |
| 11 | Mantidos os dois textos: "Faltou" no painel e "Não compareceu" no site. |
| 14 | Resolvida: o `CLAUDE.md` (seção 3.5) já diz que a recepção vê só os indicadores sem dinheiro. |
| 16 | Na etapa 3, o frontend-developer aplica o CSS das seções 8.1 e 8.2 nesses dois arquivos do site, junto com o `.jsx`. O designer revisa na etapa 4. |

### 12.2 Respostas do agente principal (2026-11-27)

Valem para a implementação do passe visual. Onde o site tem precedente, vale o site. O usuário pode
ajustar depois.

| # | Resposta |
| --- | --- |
| N1 | Sem a foto. Fica como opção para o usuário decidir. |
| N2 | Champagne chapado, como as páginas da área do paciente. Conferido em `frontend/src/styles/base.css`: o `h1` usa `--heading`, e o degradê só aparece na landing. |
| N3 | O painel usa os valores que passam (50% e 60%). O site fica como está nesta rodada; a correção vai ao usuário como sugestão. |
| N4 | 11 px, como o site. O brilho do hover do `primary` cai de 55% para 45% para passar de 4,5 : 1. |
| N5 | Aprovado: `shine.js` copiado do site e `useShineRef` no `Button.jsx`, com o teste ajustado. |
| N6 | Aprovado: cartões sem desfoque. |
| N7 | Aprovado: 15 rem. |
| N8 | Champagne cheio, como a aba ativa do site no celular. |
| N9 | Aprovado: sem animação de entrada de página. |
| N10 | Mantidos os três nomes. |
| N11 | Não era a demonstração. A página pedia hoje + 62 dias (63 contando as duas pontas), mas a API aceita no máximo 62 (`MAX_BLOCKS_RANGE_DAYS`, conferido em `agenda.validator.js` com as duas pontas). Por isso a tela sempre falhava com 422. A correção entra nesta rodada (`BlocksPage.jsx`, com teste). |


---

## 13. Mapa de implementação do passe visual (para o frontend-developer)

> **Substituído em 2026-11-29 pela seção 0.16** (mapa da pele "vidro"). Este mapa descreve a pele escura de 2026-11-27.

**Nova em 2026-11-27.** Cobre todo `.css` de `admin/src/styles/`, `admin/src/components/*/`,
`admin/src/pages/*/` e `admin/src/routes/`. Referências do site (em `frontend/src/`): **PL** =
`layouts/PatientLayout.css`; **GL** = `styles/glass.css`; **BT** = `components/Button/Button.css`;
**TF** = `components/TextField/TextField.css`; **PF** = `components/PasswordField/PasswordField.css`;
**FN** = `components/FormNotice/FormNotice.css`; **AC** = `components/AppointmentCard/AppointmentCard.css`;
**CD** = `components/ConfirmDialog/ConfirmDialog.css`; **AS** = `components/AuthShell/AuthShell.css`;
**PP** = `components/PatientPage/PatientPage.css`; **RP** = `components/RatingPrompt/RatingPrompt.css`;
**PN** = `components/PwaNotices/PwaNotices.css`; **HD** = `components/Header/Header.css`.
"Lista 1, 2, 3" são as de 6.0. "Sem mudança" quer dizer que o arquivo herda a pele dos tokens e
das receitas, sem nova regra.

### 13.1 Ordem sugerida

1. `tokens.css` + `tokens.test.js` (seções 2 e 3) e rodar o teste.
2. `base.css`, `layout.css`, `glass.css`: o painel já muda de cara (fundo, vidro, títulos).
3. `Button` (6.1), depois os campos (6.3), `Notice`, chips (6.4, 6.5).
4. Navegação (`Sidebar`, `TabBar`, `AppBar`, `Brand`), diálogo e folha.
5. Telas, uma por vez, 1440 e 390 px: Agenda, Pedidos, Indicadores, Entrar, o resto.
6. Conferir 13.4.

### 13.2 Arquivo por arquivo

**`admin/src/styles/`**

| Arquivo | Copia do site | Ajustes |
| --- | --- | --- |
| `tokens.css` | `styles/tokens.css` (`:root` e `[data-surface='dark']`) | Entram os 15 tokens de 3.1 (e o bloco `@media (max-width: 47.9375rem)` do `--glass-blur`); saem os de "Saem". Os blocos `work` e `nav`/`brand` viram **um** (seção 2), com `color-scheme: dark`. `--hatch-strong: 20%`, `--hatch-soft: 8%`. |
| `base.css` | `styles/base.css` | `html { color-scheme: dark; background-color: var(--color-espresso-900) }`. `h1`: Bodoni 400, `--text-page-title`, sem `font-variation-settings`. `h2`: Bodoni 400, `--text-lg`, `--heading`. `h3`: Montserrat 600 `--text-sm` `--text`. `:focus-visible`: `outline-offset: 3px`. Mantém `p { max-width: 65ch }` e o bloco de `reduce`. |
| `layout.css` | PL (`.patient-area`) | `.admin-layout`: `background-color: var(--surface)` e as **4 manchas** do `.patient-area` copiadas (`background-repeat: no-repeat`; sem `background-attachment: fixed`). `.skip-link`: fundo `--accent`, texto `--button-ink`. A grade não muda. |
| `index.css` | — | Importar `./glass.css`. |
| `fonts.css` | — | Sem mudança. |
| `glass.css` (**novo**) | GL | Seção 6.0: três listas, barras, variantes de contraste e `forced-colors`; o marcador âmbar. |
| `tokens.test.js` | — | Seção 3.4. |

**`admin/src/components/`**

| Componente | Copia do site | Ajustes |
| --- | --- | --- |
| `AccountSection` | GL (`glass-card`) | Lista 1. Tirar `border`, `border-radius`, `background-color`, `box-shadow`. O `h2` já sai em Bodoni pelo `base.css`. |
| `AppBar` | HD (`.site-header__bar::after`) | Sem fundo; `border-block-end: 1px solid color-mix(in srgb, var(--color-champagne) 26%, transparent)`. O `Sair` (`ghost`) mantém a margem negativa. |
| `AppointmentActions` | — | Sem mudança. |
| `AppointmentRow` | AC (`--flat`) | `.appointment-row__button` na lista 2 (tirar borda, fundo, raio, sombra); hover `border-color: var(--border-strong)`; pressionado `background-color: var(--glass-hover-soft)`; **barra âmbar** (6.0) no lugar de `border-inline-start: 4px`. |
| `AppointmentSheet` | — | Sem mudança (a pele vem de `Sheet`); `dt` em `--text-muted`. |
| `AuditFilter` | — | Sem mudança. |
| `AuditList` | GL | `.audit-list__table` na lista 1 (tirar borda, fundo, raio; manter `overflow: hidden`, `table-layout`); `th` `--glass-hover-soft`; `tr + tr td` com `--glass-border`; `.audit-list__row` na lista 2. |
| `AuthShell` | AS | 7.1: manchas do `.auth-shell`, cartão sem holofote, `.auth-shell__title` e `h1` do cartão em `--text-xl`, cascata de entrada; `box-shadow` do cartão sai (vem na receita); rodapé `--text-muted`. |
| `AuthenticatorSetup` | — | `.authenticator-setup__link`: `--accent`, sublinhado, `padding-block` de 44 px; `__secret` `--text`; o QR **não** é tingido nem invertido, `border-radius: var(--radius-sm)`. |
| `BlockForm` | — | Sem mudança. |
| `BlockStrip` | — | `border: 1px solid var(--glass-border)`; listras com os `--hatch-*` novos; texto `--text`; `td > .block-strip` continua reto. |
| `Brand` | BR (`.brand`), HD | Cor `--heading`; emblema igual (já dourado sobre transparente). |
| `Button` | BT | **Seção 6.1 inteira** (arquivo do site + variantes + `data-reserve` + ghost + campo de senha). |
| `CheckboxField` | AS (`.auth-shell__check`) | `accent-color: var(--color-champagne)`; rótulo `--text` peso 500. |
| `ChoiceField` | RP (`.rating-prompt__option`) | 6.3, "Escolha curta": caixa do campo, segmento `--text` 500, marcado `--gradient-day` + `--color-espresso-950` + peso 700 + `Check`; foco `outline-offset: -2px`. |
| `CodeField` | — | Sem mudança (herda a caixa). |
| `ConfirmDialog` | CD | Só o layout dos botões (herda `ModalDialog`); texto `--text`. |
| `ConnectionNotice` | PN | 6.15: `--color-espresso-950`, borda inferior de 2 px âmbar (restabelecida: esmeralda), ícone na mesma cor, texto `--text`. |
| `ContactButtons` | — | Sem mudança. |
| `DayAgendaCard` | GL | Lista 1; `__item` na lista 3; `__empty` `--text-muted`. |
| `DayHoursCard` | GL | Lista 2; `__name` Montserrat 600 `--text`; `__error-icon` `--alert`. |
| `DayTable` | AC, GL | 6.8: `.day-table__table` na lista 1; `th` `--glass-hover-soft`; `tr + tr td` `--glass-border`; hover `--glass-hover-soft` (só ponteiro fino); `.day-table__today` fundo `--accent` e texto `--button-ink`; `.day-table__patient` cor `--accent`; barra âmbar na 1ª célula (6.0, `inset-block: var(--space-3)`); larguras de coluna iguais. |
| `EntriesList` | GL | Tabela na lista 1; `.entries-list__row` na lista 2; `__tag` borda `--border-strong`; valor `--text` tabular. |
| `EntryForm` | — | Sem mudança. |
| `IncomeDialog` | — | Sem mudança (herda `ModalDialog`); `__text` `--text-muted`. |
| `IndicatorCard` | GL, AC | Lista 1; `__value` cor **`--heading`** (era espresso-900); `__note-icon` `--alert`; `__previous` `border-top-color: var(--glass-divider)`; `__row dd` `--text`. |
| `InviteForm` | — | Sem mudança. |
| `InviteLink` | — | Sem mudança. |
| `KindChip` | AC | 6.5: `background-color: var(--glass-fill)`, borda `1px solid var(--border-strong)` (Gasto: tracejada); tirar o tingimento de mocha. |
| `ModalDialog` | CD | 6.9: `background-color: var(--color-espresso-800)`, `border: 1px solid var(--border-strong)`, `border-radius: var(--radius-lg)`, **sem** `box-shadow`; `::backdrop` `rgb(18 12 7 / 0.78)`; `h2` `--text-xl`; a animação de entrada fica como está. |
| `MoneyField` | — | Sem mudança (o prefixo já é `--text-muted`). |
| `MonthNav` | — | `__label` `--text`; os botões `icon` herdam. |
| `MoreSheet` | — | `__link` filete `--border`, hover `--glass-hover-soft`; ícones `--text-muted`; ativo continua em peso 700. |
| `Notice` | FN | 6.4: receita do `FormNotice`; `--notice-accent` por tipo; `error` com borda de 2 px; ícone na cor do acento; texto `--text`. |
| `OriginBadge` | — | Borda `--border-strong`; texto `--text-muted`. |
| `PageState` | — | Ícone `--text-muted`; no "sem permissão", 32 px e `--accent`. |
| `PasswordField` | PF | 6.1, item 8 (o botão fica dentro do campo; sem pílula). |
| `PendingBadge` | — | Sem mudança (âmbar, texto espresso-950, 5,76 : 1). |
| `PeriodNav` | — | `__label` `--text`. |
| `ReauthDialog` | — | Sem mudança. |
| `RecoveryCodes` | GL (`.glass-inset`) | `__code` na lista 3; texto `--text`. |
| `RequestCard` | AC | Lista 2 + **barra âmbar** (tirar o `border-inline-start`); `__meta` `--text-muted`. |
| `SelectField` | TF | 6.3: caixa no `select`; chevron `--text-muted`; opções `espresso-800`; foco e erro como o campo. |
| `ServiceForm` | — | Sem mudança (`dt` `--text-muted`). |
| `ServicesList` | GL | Tabela na lista 1 (tirar `border`/fundo/raio); `thead th` `--glass-hover-soft`; `.services-list__row` na lista 2. |
| `Sheet` | CD | 6.10: espresso-800 opaco, `border: 1px solid var(--border-strong)`, sem `box-shadow`; `::backdrop` `rgb(18 12 7 / 0.78)`; cabeçalho `border-block-end-color: var(--border)`; `__title` em Bodoni `--text-lg`. |
| `Sidebar` | PL (`.patient-nav`, `lg`) | **5.2 inteira**: fundo `--glass-fill`, linha `--border`, itens, ativo, foco, tela baixa. |
| `Skeleton` | PP (`.skeleton`) | `background-color: color-mix(in srgb, var(--color-ivory) 8%, transparent)`; o resto (150 ms, 30 quadros) como está. |
| `StaffCard` | GL | Lista 2; `__alert-icon` `--alert`. |
| `StaffStateChip` | AC | 6.5: fundo `--glass-fill`, borda na cor (esmeralda / âmbar tracejada / cinza); sem tingimento. |
| `StatusChip` | AC | 6.5: tabela de estados; `NO_SHOW` borda de 2 px champagne com fundo champagne 14%; tirar `--tint-*`. |
| `StepProgress` | — | Segmentos: `--glass-divider` (pendentes) e `--accent` (atual e feitos). |
| `StockItemForm` | — | Sem mudança. |
| `StockRow` | AC | Lista 2 + barra âmbar em `[data-out='true']`; `__chip` como 6.5; `__inactive` borda tracejada `--text-muted`. |
| `TabBar` | RP, PL (`.patient-nav__link`) | **5.3 inteira**: vidro escuro com desfoque, aba `--radius-lg`, ativa `--accent`/`--button-ink` peso 500, anel no contador. |
| `TextAreaField` | TF | 6.3 (a mesma caixa); contador `--text-muted`. |
| `TextField` | TF | 6.3: caixa no `.text-field__input`; foco `border-color: var(--accent)` + fundo âmbar 14% + `outline-offset: -3px`; erro de 2 px `--alert`; placeholder marfim 65%; somente leitura e desabilitado. |
| `TimeField` | TF | 6.3; **largura 7,5 rem** nos dois `select`; os `option` escuros. |
| `WelcomeNotice` | — | `__link` `--accent`, sublinhado. |
| `WorkingHoursEditor` | — | Sem mudança (os cartões são `DayHoursCard`). |

**`admin/src/pages/` e `admin/src/routes/`**

| Arquivo | Copia do site | Ajustes |
| --- | --- | --- |
| `Login/LoginPage.css` | — | Sem mudança (`ghost` mantém a margem negativa; o padding inline do `ghost` continua `--space-4`). |
| `Account/AccountPage.css` | PP | `dt` `--text-muted`, `dd` `--text`; os cartões são `AccountSection`. |
| `FirstAccess/FirstAccessPage.css` | — | `__invalid-icon` `--accent`; `__rules` `--text-muted`. |
| `NewAppointment/NewAppointmentPage.css` | — | Sem mudança. |
| `Agenda/AgendaPage.css` | PL, GL | `.agenda-page__nav` (celular): `background-color: var(--glass-fill-strong)`, `backdrop-filter: blur(var(--glass-blur))`, `border-block-end-color: var(--border)`; a partir de `lg`, transparente e sem desfoque. `__skeleton` na lista 2. |
| `Requests/RequestsPage.css` | GL | `__skeleton` na lista 2 (tirar borda, fundo, raio). |
| `Blocks/BlocksPage.css` | GL | `__skeleton` na lista 2; `__conflict` na lista 3. |
| `Finance/FinancePage.css` | GL, AC | `__missing-item` na lista 2 + barra âmbar; `__skeleton` na lista 2. |
| `Indicators/IndicatorsPage.css` | GL | `__skeleton` na lista 2 (raio `--radius-glass`); `__note` `--text-muted`. |
| `Stock/StockPage.css`, `Team/TeamPage.css`, `Audit/AuditPage.css`, `Settings/SettingsPage.css` | GL | `__skeleton` na lista 2. |
| `routes/RequireStaff.css` | — | `.require-staff { background-color: var(--surface) }`; texto `--text-muted`. |

### 13.3 Fora de `.css`

| Arquivo | Mudança | Por quê |
| --- | --- | --- |
| `admin/index.html` | `<meta name="color-scheme" content="dark">`; `theme-color` `#1a120b` | O navegador pinta a barra e os controles nativos pelo tema |
| `admin/public/manifest.webmanifest` | `background_color` e `theme_color` para `#1a120b` | A abertura do app instalado não pode piscar claro (`appConfig.test.js` não confere as cores) |
| `admin/src/styles/tokens.test.js` | 3.4 | O teste atual proíbe `glass`, `gradient` e `color-gold` |
| `admin/src/components/Button/Button.jsx` + novo `shine.js` (**opcional**) | `useShineRef` no botão (copiar de `frontend/src/components/Button/shine.js`); aceitar `ref`; ajustar `Button.test.jsx` | Arco só com o botão na tela (6.1, N5). Sem isso nada quebra |
| Comentários de `AuthShell.jsx`, `Sidebar.jsx`, `Button.css`, `Button.jsx` | Trocar "fundo mocha liso, cartão claro", "botão sóbrio" | Descrevem a direção de 2026-11-24 |

Nenhuma mudança de estrutura de `.jsx`, e nenhum `data-surface` muda.

### 13.4 Conferência ao fim

- `grep -rn "mocha-400\|mocha-300\|mocha-600\|champagne-200\|amber-700\|--tint-\|status-done" admin/src`
  sem resultado (tokens que saíram).
- `grep -rn "surface-raised\|surface-sunken" admin/src` só onde a tabela acima manda manter (o
  valor agora é vidro; nada deve depender de ser claro).
- Nenhum `border`, `border-radius`, `background-color` ou `box-shadow` de cartão sobrando nos CSS
  dos componentes das listas 1 a 3 (viraria duas fontes da mesma regra).
- `npm run lint`, `npm run build` e `npm test` em `admin/`.
- Capturas em 320, 390, 768, 1024 e 1440 px, com teclado (Tab), com `prefers-reduced-motion:
  reduce` e com `prefers-contrast: more`; contraste de qualquer cor nova conferido na seção 10.

---

## 14. Vendas (`/vendas`, só P): dashboard com gráficos

**Nova em 2026-11-29. Só especificação:** nenhum arquivo de `admin/` foi escrito nem alterado por
esta seção, e nada foi renderizado (14.15 diz o que foi e o que não foi conferido). O frontend-developer
implementa a partir daqui. Pedido do usuário: a proprietária quer "ter noção de lucro e de receita
feita no mês". Skill de gráficos usada: `dataviz` (forma antes de cor, validador de paleta, marcas,
interação, tabela equivalente).

### 14.1 Direção em cinco linhas

1. **Uma pergunta por tela: "como está o dinheiro do mês?"** Primeiro os três totais (receita,
   gastos, lucro) com a comparação em palavras; depois quatro gráficos, do mais importante ao menos.
2. **Cada dado tem a forma do seu trabalho.** Acumulado no tempo: **linhas**. Seis meses lado a
   lado: **colunas agrupadas**. Partes de um todo, para comparar e ordenar: **barras horizontais
   ordenadas** (sem pizza nem rosca). O total é número, não gráfico (cartão, como em Indicadores).
3. **Mesma pele do painel.** Cartões de vidro, Bodoni nos títulos, Montserrat tabular nos números,
   sem animação de entrada. O gráfico não ganha moldura nem efeito novo.
4. **Só as cores da marca, sem verde nem cinza** (decisão do usuário: ficam para os estados da
   agenda). Como a marca é de tons próximos, **a cor nunca é o único canal**: forma do marcador,
   legenda com a mesma forma, ordem fixa, leitura em texto e tabela (14.5 e 14.11).
5. **Zero invenção.** Sem meta, sem previsão, sem linha tracejada de "projeção", sem percentual
   que o painel não tenha. Mês em andamento diz "até 29/11" e não é comparado como se estivesse
   completo.

**O que fica de fora:** gráfico de pizza ou rosca, eixo duplo, meta, previsão, tendência, média,
exportar, filtro por profissional ou por procedimento, comparação "mesmo dia do mês passado"
(a API não manda; ver dúvida V3), animação de desenho das linhas.

### 14.2 Menu, rota e permissão

| Item | Decisão |
| --- | --- |
| Nome | **Vendas** (o `h1`, o item de menu e o título da aba: "Vendas · Painel Brilhant Clinic") |
| Rota | `/vendas` (`routes.sales`), com `?mes=AAAA-MM` como Indicadores e Financeiro |
| Permissão | `finance.view`, a mesma do Financeiro (só P). Recepção **não vê o item** e, abrindo o endereço, recebe o bloco "sem permissão" de 6.16 **sem chamar a API** (`guarded('finance.view', …)` em `routeConfig.jsx`) |
| Ícone | `ChartNoAxesCombined` (lucide-react 1.79 confirmado): colunas e linha juntas, diferente de `Gauge` (Indicadores) e `Banknote` (Financeiro). `strokeWidth` 1.25 pelo CSS, como os outros |
| Barra lateral | Grupo 2 (só P), **antes de Financeiro**: Vendas, Financeiro, Equipe, Configurações, Auditoria. Em `destinations` (`content/navigation.js`): `{ id: 'sales', label: 'Vendas', to: routes.sales, permission: 'finance.view', group: 2 }`, colocado antes do item `finance` |
| Celular | **Sem `tab`**: fica na folha "Mais" (a barra de abas tem 5 colunas fixas: Agenda, Pedidos, Nova, Números, Mais; uma sexta quebra a grade). Dúvida V2 |
| Ícone no código | `navigationIcons.sales = ChartNoAxesCombined` em `layouts/navigationIcons.js` |
| Dados | `GET /api/admin/finance/dashboard?month=AAAA-MM`, uma chamada só (`useApiResource`, chave `sales:<mês>`); a recepção nunca dispara |
| Carga | Tela e gráficos em `lazy` (divisão por rota, como as outras); sem biblioteca de gráficos |

### 14.3 Composição da página

`h1` "Vendas" e `MonthNav` (`max` = mês atual; sem mês futuro; a troca atualiza `?mes=` e anuncia o
mês por `aria-live`, como em 6.12): lado a lado a partir de `lg`, empilhados antes disso. Abaixo,
nesta ordem: (a) linha "Mês em andamento: valores até 29/11." (só no mês atual), (b) aviso de
consultas sem valor (só se `missingIncomeCount > 0`), (c) totais, (d) os quatro gráficos.

```
CELULAR (320 a 767)             1024 a 1279                    1280 em diante (1440)
Vendas                          Vendas             ‹ mês ›     Vendas                    ‹ mês ›
‹  novembro de 2026  ›          até 29/11 · [aviso]            até 29/11 · [aviso]
até 29/11 · [aviso]             [Receita][Gastos][Lucro]       [Receita ][Gastos ][Lucro ]
[Receita]                       [ 1 Acumulado dia a dia ]      [ 1 Acumulado ][ 2 Seis meses ]
[Gastos]                        [ 2 Seis meses         ]      [ 3 Por proced.][ 4 Por categ.]
[Lucro]                         [ 3 Por proced.][ 4 Cat.]
[ 1 Acumulado ]
[ 2 Seis meses ]
[ 3 Por procedimento ]
[ 4 Por categoria ]
```

| Faixa | Totais | Gráficos |
| --- | --- | --- |
| menos de 48rem (768) | 1 coluna, ordem Receita, Gastos, Lucro | 1 coluna |
| 48rem a 63,99rem | 3 colunas iguais | 1 coluna |
| 64rem a 79,99rem (`lg`) | 3 colunas | 1 e 2 em largura total; 3 e 4 lado a lado |
| 80rem ou mais (`xl`) | 3 colunas | 1 (`7fr`) e 2 (`5fr`) na mesma linha; 3 e 4 (`1fr` cada) na linha de baixo |

`gap: var(--space-3)` entre cartões e `var(--space-5)` entre os blocos (totais e gráficos). O `h1`
e o `MonthNav` seguem o molde de `.indicators-page__header`. As larguras internas que a geometria
dos gráficos recebe (cartão menos o recuo de `--space-4` abaixo de 48rem e `--space-5` depois):

| Viewport | Gráfico 1 | Gráfico 2 | Gráficos 3 e 4 |
| --- | --- | --- | --- |
| 320 | 256 px | 256 px | 256 px |
| 390 | 326 px | 326 px | 326 px |
| 768 | 673 px | 673 px | 673 px |
| 1024 | 679 px | 679 px | 309 px cada |
| 1440 | 607 px | 420 px | 514 px cada |

(Conta: recuo da página `clamp(1rem, 0.5rem + 2vw, 2rem)`, barra lateral de 15 rem a partir de 1024.)

### 14.4 Totais do mês

Três `IndicatorCard` (6.11), **sem mudar o componente**: `h3` Receita, Gastos e Lucro; número em
Montserrat tabular, champagne; `phrase`, `detail` e `previous` abaixo. Um `h2` **oculto**
("Totais do mês") dá o contorno de títulos. O cartão do Lucro leva `border-color:
var(--border-strong)` (é o número que ela mais quer ver); os outros dois seguem a lista 1 de 6.0.
Sem seta, sem verde nem vermelho: o sinal é dito em palavras e no "−" (U+2212).

| Cartão | `phrase` | `detail` (comparação com o mês anterior) | `previous` |
| --- | --- | --- | --- |
| Receita | "Tudo o que entrou no mês." | ver regras abaixo | "Em outubro: R$ 10.000,00" |
| Gastos | "Tudo o que saiu no mês." | idem | "Em outubro: R$ 4.000,00" |
| Lucro | "Receita menos gastos." Se negativo: "Prejuízo: os gastos passaram da receita." (texto que Indicadores já usa) | idem | "Em outubro: R$ 6.000,00" (ou "−R$ 500,00") |

Regras do `detail` (a conta usa só `months`; o mês anterior é o penúltimo item):

1. **Mês fechado**, diferença `d = mês − anterior`: `d > 0`: "R$ 2.000,00 a mais do que em
   outubro."; `d < 0`: "R$ 2.000,00 a menos do que em outubro." (valor absoluto); `d = 0`:
   "Igual a outubro." Vale também para lucro (diferença de valores com sinal) e para base zero.
2. **Mês em andamento** (o atual): **não há veredito** (nada de "a mais" ou "a menos"), porque comparar 29 dias com um mês inteiro
   engana. `detail`: "Mês em andamento, até 29/11." e `previous`: "Em outubro, mês inteiro: R$
   10.000,00."
3. Sem percentual, sem "melhor" ou "pior", sem cor por direção.
4. Mês sem nenhum lançamento: o cartão mostra "R$ 0,00" (soma de nada é zero, não "—").

O número não precisa de `aria-label`: o texto visível já é completo ("R$ 9.200,00"); o sinal
negativo é o "−" de `formatMoney`.

### 14.5 Cores das séries, contraste e tokens

> **Substituída em 2026-11-29 pela seção 0.11 e 0.15** (cores, validador e valores dos 8 tokens `--chart-*`: Receita mocha, Gastos
> tinta, Lucro acento). Os **nomes** dos 8 tokens e o lugar deles no primeiro `:root` não mudam.

**Papéis (ficam fixos em todos os gráficos: a cor segue a entidade, nunca a posição):**

| Série | Token | Cor | Marcador | Onde aparece |
| --- | --- | --- | --- | --- |
| Receita | `--chart-revenue` | champagne `#F4D9A0` | círculo | linha, coluna, barra de procedimento |
| Gastos | `--chart-expense` | âmbar `#C8792C` | quadrado | linha, coluna, barra de categoria |
| Lucro | `--chart-profit` | marfim `#FFF7E8` | losango | linha, coluna |

O mocha `#5B4632` não serve como cor de dado: mede **1,45 : 1** sobre o vidro na mancha. Verde e
cinza ficam de fora (reservados). Não há quarta série em nenhum gráfico.

**Validador de paleta (`validate_palette.js`, modo escuro, superfície `#472C12`, a mais clara que
um gráfico pode ter):**

| Verificação | Resultado |
| --- | --- |
| Contraste contra a superfície (>= 3 : 1) | PASSA nas três (menor: âmbar, 3,80) |
| Separação para daltonismo (protanopia e deuteranopia) entre vizinhas na ordem Receita, Gastos, Lucro | PASSA: pior par âmbar e champagne, ΔE 24,4 (alvo 8) |
| Piso de visão normal entre vizinhas (>= 15) | PASSA: champagne e âmbar 25,5; âmbar e marfim 34,8 |
| Banda de luminosidade (L entre 0,48 e 0,70) | **REPROVA** para champagne (L 0,894) e marfim (L 0,978) |
| Piso de croma (C >= 0,10) | **REPROVA** para champagne (0,079) e marfim (0,022): leem quase como cinza |
| Par não vizinho champagne e marfim | ΔE 10,2, **abaixo de 15** |

**Desvio consciente e como é compensado.** As duas reprovações de banda e croma vêm de a marca ter
só tons claros e quentes sobre fundo escuro: a **identidade da série não pode depender de matiz**.
Cada série leva, **sempre juntos**: (1) um marcador de forma própria (círculo, quadrado, losango,
todos com 8 px ou mais); (2) a legenda com a mesma forma e o nome por extenso; (3) ordem fixa de
posição (Receita, Gastos, Lucro, da esquerda para a direita nas colunas); (4) o nome em cada linha
da leitura e da tabela; (5) a área de lucro sombreada em marfim a 10%, que só o Lucro tem. Receita
e Lucro são os dois tons que podem se confundir (ΔE 10,2) e estão em formas diferentes em tudo.
Se o usuário preferir passar no validador por completo, é preciso um matiz fora da marca (dúvida V1).

**Tabela de contraste medida** (script em Node, mesmo método da seção 10: razão de luminância
WCAG 2.x, transparências misturadas na ordem do navegador; pior fundo = vidro no centro da mancha
`#472C12`; melhor = vidro sobre a página `#150E09`; diálogo `#241910`):

| Elemento | Vidro na mancha | Vidro na página | Mínimo | Resultado |
| --- | --- | --- | --- | --- |
| Receita, champagne (linha, coluna, barra) | 9,33 | 13,91 | 3 : 1 | passa |
| Gastos, âmbar (linha, coluna, barra) | **3,80** | 5,67 | 3 : 1 | passa (o mais justo) |
| Lucro, marfim (linha, coluna) | 12,05 | 17,95 | 3 : 1 | passa |
| Linha de base do zero (marfim a 50%) | 4,25 | 5,10 | 3 : 1 | passa |
| Texto dos eixos e legenda, `--text-muted` | 7,65 | 10,49 | 4,5 : 1 | passa |
| `--text-muted` sobre a faixa do dia ativo (branco a 10%) | 5,93 | 8,70 | 4,5 : 1 | passa |
| Marfim (`--text`) sobre a faixa do dia ativo | 8,91 | 14,01 | 4,5 : 1 | passa |
| Contorno champagne da barra "Ganhos por fora" | 9,33 | 13,91 | 3 : 1 | passa |
| Linhas de grade (`--glass-divider`, branco a 20%) | 1,86 | 1,82 | n/a | decorativo: o valor está nos rótulos, na leitura e na tabela |
| Sombra de área do lucro (marfim a 10%) | 1,34 | 1,27 | n/a | decorativo: a linha de 2 px é que carrega o dado |

**Nunca atenuar uma série** (opacidade menor ao passar o mouse nas outras): o âmbar a 45% mede
1,88 : 1 e reprova. O destaque do dia ativo é só a faixa e o marcador, nunca apagar o resto.

**Tokens novos (8), com o local exato.** Em `admin/src/styles/tokens.css`, dentro do **primeiro**
bloco `:root { … }` de `@layer tokens`, logo depois do bloco "Só do painel: estados" (o que tem
`--hatch-soft`) e antes de `--scrim`:

```css
/* ---------- Só do painel: gráficos de Vendas (seção 14) ---------- */
--chart-revenue: var(--color-champagne);
--chart-expense: var(--color-amber);
--chart-profit: var(--color-ivory);
--chart-profit-wash: color-mix(in srgb, var(--color-ivory) 10%, transparent);
--chart-grid: var(--glass-divider);
--chart-baseline: color-mix(in srgb, var(--color-ivory) 50%, transparent);
--chart-band: var(--glass-hover-soft);
--chart-ring: var(--color-espresso-900);
```

**Por que isto não quebra `tokens.test.js`:** (1) o teste só compara nomes que existem nos dois
arquivos, e `--chart-*` não existe em `frontend/src/styles/tokens.css` (conferido por busca: zero
ocorrências); (2) a regra das cores hexadecimais não vê nada, porque os valores são `var()` e
`color-mix` de tokens, sem hex novo; (3) a proibição de nomes do hero, do calendário e da área do
paciente não casa com `--chart`; (4) os tokens ficam no `:root` e não nos blocos `[data-surface]`,
então o teste "os três nomes resolvem para o mesmo conjunto" não muda; (5) o teste lê só o primeiro
bloco `:root`: **não** pôr em `@media`. Opcional: um teste novo que exija os 8 nomes, como já existe
para os 15 do passe visual. `--chart-ring` é o anel de 2 px dos marcadores; a superfície real é vidro
(varia), então usa o café escuro da página, que lê como um halo e não carrega informação.
Tamanhos de marca (2 px de linha, 12 px de barra) ficam no CSS dos gráficos e a **geometria** (px de
margens, alturas) numa constante do módulo de gráficos, porque o SVG precisa dos números.

### 14.6 Anatomia comum dos gráficos feitos em SVG (1 e 2)

> **Em parte substituída em 2026-11-29 (0.11):** texto de eixo de 11 px (e não 13), grade tracejada, linha do Lucro de 2,6 px
> e área em degradê. **Continuam valendo** as alturas, margens, calha do eixo Y medida, escala "agradável", rótulos pt-BR e o
> raio de 4 px das colunas.

SVG à mão, `<svg aria-hidden="true">` dentro de um contêiner. **Sem `viewBox` esticado**: o texto
não pode encolher. O contêiner mede a própria largura (`ResizeObserver`, hook `useElementWidth`) e o
SVG usa `width = largura medida` e a altura da tabela abaixo. Antes da primeira medida (e nos
testes, no jsdom, onde a largura é 0) usar 640 px de largura; a altura do espaço já fica reservada,
então nada pula. `font-family: var(--font-body)`; texto dos eixos `--text-xs` (13 px, nunca menor),
`fill: var(--text-muted)`, `font-variant-numeric: tabular-nums`.

| Medida | Valor |
| --- | --- |
| Altura da área de plotagem | largura medida menor que 480 px: **200 px**; 480 px ou mais: **240 px** |
| Faixa do eixo X | 28 px abaixo da área (rótulo de 13 px e folga de 8 px); o "ano" do rótulo de mês, quando houver, soma mais 16 px |
| Margens | topo **12 px** (o primeiro rótulo de valor não corta), direita **12 px** (o marcador de 5 px mais o anel de 2 px não corta), esquerda = **calha do eixo Y** |
| Calha do eixo Y | largura do maior rótulo de valor, **medida** (`canvas.measureText` na fonte do eixo, ou `getComputedTextLength`) mais 8 px; nunca fixa, porque "−R$ 12,5 mil" é mais largo que "R$ 0" |
| Linhas de grade | horizontais, **1 px, contínuas** (`--chart-grid`), uma por valor de eixo; sem grade vertical |
| Linha do zero | 1 px contínua, `--chart-baseline` (4,25 : 1), por cima da grade e mais forte que ela |
| Linha da série | **2 px**, `stroke-linejoin: round`, `stroke-linecap: round`; segmentos retos entre dias (sem curva suavizada, que inventaria valor entre os pontos) |
| Marcador | círculo `r = 5`, quadrado de 9 px, losango de 12 px de ponta a ponta (todos >= 8 px visíveis), `fill` da série, **anel de 2 px** `--chart-ring` (`paint-order: stroke`) |
| Coluna | até **24 px** de largura, base reta no zero, **extremidade de dado com raio de 4 px**; **2 px** de vão entre colunas vizinhas (fundo aparece, sem contorno) |

**Eixo Y (valores em reais).** O domínio sempre inclui o zero.

1. `menor = min(0, menor valor)`, `maior = max(0, maior valor)`, em reais (centavos / 100).
2. Quantidade-alvo de intervalos `T = 4` quando a área tem 200 px, `T = 5` com 240 px.
3. `bruto = (maior − menor) / T`. **Passo** = o menor de `1, 2, 5, 10, 20, 25, 50` × `10^k` (k >= 0)
   que seja `>= bruto`. Passo mínimo: R$ 1.
4. `eixoMin = floor(menor / passo) × passo`; `eixoMax = ceil(maior / passo) × passo`; marcas de
   `eixoMin` a `eixoMax`, de `passo` em `passo`. Dá de 3 a 7 marcas; o espaço entre marcas nunca
   fica abaixo de 28 px.
5. `y(v) = topo + (eixoMax − v) / (eixoMax − eixoMin) × alturaDaÁrea`.

Exemplos para teste unitário (`utils/chartScale.test.js`): 0 a R$ 9.200 → passo 2.000, marcas 0, 2 mil,
4 mil, 6 mil, 8 mil, 10 mil. −R$ 500 a R$ 3.000 → passo 1.000, marcas −1 mil a 3 mil. 0 a R$ 32 →
passo 10, marcas 0 a 40. 0 a R$ 1.234.567 (T = 5) → passo 250 mil, marcas 0, 250 mil, …, 1,5 mi.

**Rótulos do eixo Y (pt-BR, uma regra por eixo).** Zero é sempre "R$ 0". Menos de 1.000: inteiro
("R$ 500"). De 1.000 a 999.999: em mil, no máximo uma casa decimal e sem ",0" ("R$ 1 mil", "R$ 2,5
mil", "R$ 12,5 mil", "R$ 250 mil"). A partir de 1.000.000: "R$ 1,5 mi". Negativo: "−R$ 1 mil" (sinal
de menos U+2212 antes do "R$"). **Abaixo de 480 px de largura medida** o prefixo "R$ " sai dos
rótulos do eixo (para dar espaço ao gráfico) e o subtítulo do gráfico diz "valores em reais"; de
480 px em diante todos os rótulos levam "R$ ". Valores exatos (leitura, tabela, resumo) são sempre
`formatMoney`: "R$ 1.234,56".

### 14.7 Gráfico 1: acumulado dia a dia (receita, gastos e lucro)

**Forma:** três linhas sobre o mesmo eixo (uma unidade, um eixo; nunca eixo duplo). Linha porque
é um valor que acumula no tempo e o interesse é o caminho e o encontro das linhas.

- **Dados.** De `daily`, o acumulado dia a dia: `receita[d] = soma(revenueCents até d)`, `gastos[d]`
  idem, `lucro[d] = receita[d] − gastos[d]`. As linhas vão **do dia 1 até `throughDate`** e param
  ali (nada é desenhado depois de hoje: sem previsão nem tracejado).
- **Eixo X.** O mês inteiro (dia 1 ao último dia do mês), para a escala do mês ficar a mesma
  sempre. Rótulos só com o número do dia: de 480 px de largura, `1, 5, 10, 15, 20, 25` e o último
  dia (o último sai se ficar a menos de 3 dias do 25); abaixo de 480 px, `1, 10, 20` e o último
  dia. O último rótulo usa `text-anchor: end` para não passar da margem. O mês e o ano vão no
  subtítulo, não em cada rótulo.
- **Ordem de desenho** (de baixo para cima): grade, área do lucro, linha do zero, linhas de Gastos,
  Receita e Lucro, marcadores. Marfim fica por cima porque é a série da história.
- **Lucro.** Linha marfim de 2 px e **área sombreada** (`--chart-profit-wash`) entre a linha e o
  zero. É a única série com área: o sombreado diz de que lado do zero o lucro está sem depender da
  cor, e dá uma segunda marca para quem confunde champagne e marfim.
- **Lucro negativo.** O domínio estende-se abaixo do zero (item 1 do eixo Y); a linha do zero
  continua em 4,25 : 1 e fica no meio do gráfico, a área sombreada passa a cair **abaixo** do zero e
  o valor aparece com "−R$". O eixo X fica **na base da área** (não no zero), então os dias nunca
  se misturam com a linha do lucro. Não há cor "de prejuízo".
- **Marcadores.** Só no último ponto (`throughDate`) e, quando houver dia ativo, nos três pontos
  daquele dia. Não há marcador em todo ponto.
- **Um único dia de dados** (dia 1 do mês): nada a ligar; só os marcadores aparecem.
- **Legenda com leitura (14.9).** Acima do gráfico, uma legenda que também mostra os valores do dia
  ativo; no repouso mostra o último dia. Substitui o rótulo direto no fim das linhas: as três
  linhas se juntam no começo do mês e quando não há gastos, e o texto se chocaria; sem empurrar
  rótulos (o que os soltaria da linha), o nome fica na legenda e a forma do marcador liga uma coisa
  à outra.
- **Título e subtítulo.** `h2` "Receita, gastos e lucro, dia a dia". Subtítulo (`--text-sm`,
  `--text-muted`): "Soma dos lançamentos de 1 a 29 de novembro. Valores em reais." (mês fechado:
  "…de 1 a 30 de outubro."; abaixo de 480 px o "Valores em reais." é obrigatório, porque o eixo
  perde o "R$").
- **Larguras.** Em 320 px a área de plotagem fica com cerca de 180 px para até 31 dias (menos de 6
  px por dia): por isso o dia é escolhido pelo **ponto mais próximo na horizontal** (14.10), nunca por
  acertar uma linha. Em 1440 px, no `xl`, o gráfico tem 607 px de largura interna. A altura é 200 ou
  240 px conforme a tabela de 14.6.

### 14.8 Gráfico 2: seis meses (receita, gastos e lucro)

**Forma:** **colunas agrupadas**, três por mês (Receita, Gastos, Lucro, nesta ordem), seis meses que
terminam no mês escolhido. Colunas porque cada mês é um total separado (não há caminho a seguir) e a
comparação é de altura contra o zero comum. Mesma escala de 14.6, domínio com o zero e, se algum
lucro for negativo, estendido abaixo.

- **Geometria.** `larguraDoGrupo = áreaX / 6`. Folga do grupo `max(6, 0,2 × larguraDoGrupo)`, repartida
  nos dois lados. `larguraDaColuna = clamp(6, (larguraDoGrupo − folga − 2×2) / 3, 24)`: cerca de 7 px em 320, 10 px
  em 1280 no `xl`, 24 px de 1024 a 1279 (largura total). O vão entre as três colunas é 2 px; o
  grupo fica centrado no espaço dele. Altura da coluna = `|y(0) − y(v)|`, **mínimo de 2 px** quando
  `v ≠ 0`; `v = 0` não desenha nada (o valor está na leitura e na tabela).
- **Coluna negativa** (lucro abaixo de zero): sai do zero para baixo; o raio de 4 px fica na ponta de
  baixo. A linha do zero atravessa o gráfico; a raiz de cada coluna fica no zero.
- **Mês escolhido** (o último grupo) e o mês ativo: faixa de fundo (`--chart-band`) por trás do
  grupo inteiro, da base ao topo, e rótulo do mês em `--text` peso 600 (os outros, `--text-muted`
  peso 400). Sem apagar as outras colunas (item "Nunca atenuar" de 14.5).
- **Eixo X.** Três letras do mês em caixa baixa ("jun", "jul", "ago", "set", "out", "nov"), a partir
  de `formatMonthName`; **segunda linha com o ano** só no primeiro grupo e em todo janeiro
  ("2026"). Mesmo em 320 px (grupo de cerca de 30 px) cabem as três letras de 13 px; conferir na
  captura (14.15).
- **Mês em andamento.** O último grupo é o mês parcial. Subtítulo e leitura dizem "até
  29/11"; na tabela a linha diz "novembro de 2026 (até 29/11)". Nenhuma coluna é tracejada, vazada ou
  menos opaca.
- **Rótulos de valor.** Nenhum número em cima de cada coluna (18 colunas): os valores estão na
  leitura do mês ativo, no eixo e na tabela.
- **Legenda com leitura**: igual à do gráfico 1, com um quadrado (a legenda espelha a marca: retângulo
  para colunas) de 12 px e cantos de 2 px em vez de linha com marcador.
- **Título e subtítulo.** `h2` "Últimos 6 meses". Subtítulo: "Receita, gastos e lucro de junho a
  novembro de 2026. Valores em reais." (se parcial: "O último mês vai só até 29/11.").
- **Mês sem lançamentos** dentro dos seis: o grupo fica vazio (sem colunas), o rótulo do mês aparece
  e a tabela diz R$ 0,00.

### 14.9 Legenda com leitura (gráficos 1 e 2)

Um bloco acima da área de plotagem, **de altura fixa** (não pula ao trocar de dia):

```
29/11, acumulado até este dia                  ← legenda do bloco, --text-xs --text-muted
─●─ Receita   R$ 9.200,00                     ← chave (linha + marcador) + nome + valor
─■─ Gastos    R$ 3.100,00
─◆─ Lucro     R$ 6.100,00
```

- `<dl>` com três linhas `<div><dt>` (chave e nome, `--text-sm` `--text-muted`) `<dd>` (valor,
  `--text-sm` peso 600 `--text`, `tabular-nums`, alinhado à direita). Abaixo de 640 px de largura
  interna: as três linhas empilhadas, valor à direita. De 640 px: as três em colunas lado a lado.
- A **chave** é um SVG de 28 × 12 px: no gráfico 1, linha de 2 px com o marcador da série no meio;
  no gráfico 2, um quadrado de 12 px. A chave tem `aria-hidden` (o nome está no texto).
- A legenda do bloco: no gráfico 1, "29/11, acumulado até este dia"; no 2, "novembro de 2026" (e
  " (até 29/11)" se parcial).
- No repouso mostra o **último dia** (gráfico 1) ou o **último mês** (gráfico 2). Com o dia
  ativo, mostra aquele dia. O texto troca sem animação.
- Este bloco **é o tooltip**, preso acima do gráfico em vez de flutuar junto do ponteiro. Vantagens:
  funciona igual no toque (o dedo não cobre o valor), dispensa lógica de posição e de virar nas
  bordas, nunca sai da tela e já serve de legenda. É um desvio consciente do tooltip flutuante da
  skill; o requisito (mesma informação por mouse, teclado e toque) está cumprido.

### 14.10 Interação, teclado e toque (gráficos 1 e 2)

| Entrada | Efeito |
| --- | --- |
| Mouse | Ao passar na área de plotagem, o dia (ou mês) **mais próximo** na horizontal fica ativo (o alvo é a coluna inteira da área, nunca 6 px de uma linha). Mostra uma linha vertical (1 px, `--chart-baseline`), os três marcadores daquele dia e a faixa (gráfico 2). Ao sair, volta ao último dia |
| Toque | `touch-action: pan-y` na área: rolar na vertical continua rolando a página; encostar e arrastar na horizontal escolhe o dia. Fica no último dia tocado até outro toque ou `Esc` (sem botão extra) |
| Teclado | A área de plotagem é **um** ponto de Tab (`tabindex="0"`, `role="group"`, `aria-roledescription="gráfico"`). Setas esquerda e direita: um dia (ou um mês). `Home` e `End`: primeiro e último. `PageUp` e `PageDown`: 7 dias (gráfico 1). `Esc`: volta ao último. O foco aparece como o anel champagne de 2 px (`outline-offset: 3px`, `border-radius: var(--radius-md)`) em volta da área, **e** o dia ativo fica marcado dentro dela |
| Leitor de tela | A cada tecla (não a cada movimento do mouse) uma região `role="status"` `aria-live="polite"` recebe "29 de novembro: receita R$ 9.200,00, gastos R$ 3.100,00, lucro R$ 6.100,00." (mês: "novembro de 2026, até 29/11: receita …"). Uma região por gráfico |

O rótulo acessível da área: "Gráfico de linhas: receita, gastos e lucro acumulados dia a dia. Use as
setas para ver cada dia." (gráfico 2: "Gráfico de colunas: … por mês. Use as setas para ver cada mês.").
**Tooltip nunca é o único caminho**: tudo que a leitura mostra também está na tabela (14.11).

**Movimento.** Os gráficos **não têm animação** (nem entrada, nem desenho das linhas, nem transição da
faixa), consistente com a seção 9. Com `prefers-reduced-motion: reduce` não há nada a desligar nos
gráficos; vale o que já existe para o esqueleto.

### 14.11 Barras ordenadas (gráficos 3 e 4) e acessibilidade comum

> **Em parte substituída em 2026-11-29 (0.11):** barra de 8 px com trilha `--gw-line`, cores mocha e tinta, contorno mocha
> em "Ganhos por fora". Estrutura, ordem, "Mostrar todos", tabela equivalente e `forced-colors` seguem como abaixo.

#### Forma

Lista `<ul role="list">` de linhas, **HTML e CSS** (sem SVG: o texto quebra e mede sozinho). Uma
barra horizontal por linha, a maior à esquerda do zero comum (`inline-size = valor / maior valor`),
base reta no início e **raio de 4 px na ponta** (`border-radius: 0 4px 4px 0`), **12 px de altura**,
largura mínima de 4 px quando o valor é maior que zero (`--share` como propriedade CSS inline, que é o
único estilo inline justificado: um número calculado). A barra tem `aria-hidden="true"`; a linha é
texto completo.

```
CONTÊINER < 480 px (celular; 1024 a 1279 em duas colunas)    CONTÊINER >= 480 px
Facetas                         R$ 4.000,00                  Facetas          ▇▇▇▇▇▇▇▇▇▇▇▇▇▇  R$ 4.000,00
3 consultas                                                   3 consultas
▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇
```

- Linha em duas células mais a barra: nome (`--text-sm` 600 `--text`) com a contagem embaixo
  (`--text-xs` `--text-muted`: "3 consultas"; gráfico 4: "2 lançamentos"), valor (`--text-sm` 600
  tabular, alinhado à direita), barra. `container-type: inline-size` no cartão e `@container (min-width:
  30rem)` troca de "nome e valor em cima, barra embaixo" para três colunas `minmax(8rem, 12rem)
  minmax(0, 1fr) auto`.
- Espaço entre linhas `var(--space-3)`. O nome quebra em duas linhas se precisar; nunca é cortado
  com reticências (nomes de categoria são livres).
- **Rótulo de valor fora da barra** (no fim da linha), porque a barra mais comprida não deixa espaço
  na ponta em 320 px: é o caso previsto de "não cabe, vai para fora".
- Mostra **8 linhas** e um botão `ghost` "Mostrar todos (N)" com `aria-expanded` (o padrão de
  `IndicatorCard`), quando houver mais de 8.

#### Gráfico 3: receita por procedimento

`h2` "Receita por procedimento". Subtítulo: "O que cada procedimento rendeu em novembro de 2026.
Ganhos por fora são os que não vêm de consultas." Barras `--chart-revenue` (champagne, a mesma cor de
Receita nos outros gráficos). Ordem: do maior para o menor valor; empate, por nome. Linhas com
`revenueCents = 0` e `count = 0` não aparecem. "N consultas" vem de `count`.

**"Ganhos por fora" é uma linha própria**, sempre **por último** (não entra na ordem, não é um
procedimento), separada das anteriores por um filete `--glass-divider` e `padding-block-start:
var(--space-3)`. Sua barra é **vazada**: contorno champagne de 2 px e preenchimento champagne a 18%
(barra cheia = procedimento; barra vazada = ganho por fora). Isso, mais o filete e o nome, é o que o
distingue (nunca só cor). Aparece só se `otherRevenue.count > 0` ou `revenueCents > 0`; contagem
"2 lançamentos". Usa a mesma escala dos procedimentos (é comparável), fora do limite das 8 linhas.

#### Gráfico 4: gastos por categoria

`h2` "Gastos por categoria". Subtítulo: "Os gastos lançados em novembro de 2026, do maior para o menor."
Barras `--chart-expense` (âmbar, a mesma cor de Gastos). Nome: `category`, ou **"Sem categoria"** se for
`null`. Ordem: maior para menor valor (inclusive "Sem categoria", que é uma categoria como as
outras). **Divulgação identificada** (`marketing: true`) por uma etiqueta ao lado do nome: retângulo
`--radius-sm`, borda 1 px `--border-strong`, ícone `Megaphone` de 14 px e o texto "Divulgação" em
`--text-xs` 500 `--text-muted` (a mesma receita do selo "Por fora" de 6.6); some só se o dado
não for de divulgação. Contagem: "3 lançamentos".

#### Título, resumo, tabela (todos os gráficos)

| Peça | Regra |
| --- | --- |
| Título | `h2` do cartão (Bodoni, 6.0), ligado ao `<section aria-labelledby>` |
| Resumo curto | Um `<p class="visually-hidden">` ligado por `aria-describedby` à área do gráfico (1 e 2) ou à lista (3 e 4). Texto, gráfico 1: "Em 29/11, o acumulado do mês é: receita R$ 9.200,00, gastos R$ 3.100,00 e lucro R$ 6.100,00." (se o lucro passou por valor negativo: "O lucro ficou abaixo de zero em parte do mês."). Gráfico 2: "Seis meses, de junho a novembro de 2026. Em novembro (até 29/11): receita …, gastos …, lucro …. Todos os meses estão na tabela." Gráfico 3: "Receita de novembro de 2026 por procedimento. A maior é Facetas, R$ 4.000,00. Ganhos por fora: R$ 300,00." Gráfico 4: igual, com a maior categoria |
| Tabela equivalente | `<details class="sales-chart__table">` com `<summary>` "Ver os números em tabela" (alvo de 44 px, estilo do `ghost`: champagne, sublinhado só no texto, ícone `ChevronDown` que gira 180° com `[open]` **sem transição**) e uma `<table>` com `<caption class="visually-hidden">`, `<th scope="col">` e `<th scope="row">` na primeira coluna. Valores com `formatMoney`, alinhados à direita, `tabular-nums`. Dentro de um `div` com `overflow-x: auto`, `tabindex="0"` e `role="region"` com `aria-label` (a tabela do gráfico 1 pode ser mais larga que 256 px) e, no gráfico 1, `max-block-size: 20rem` com rolagem |
| Colunas das tabelas | 1: Dia, Receita, Gastos, Lucro (acumulado, até `throughDate`). 2: Mês, Receita, Gastos, Lucro. 3: Procedimento, Consultas, Receita (e a linha "Ganhos por fora"). 4: Categoria, Divulgação ("Sim" ou "Não"), Lançamentos, Gasto |
| Pele da tabela | Sem vidro de novo (já está num cartão); `th` com fundo `--glass-hover-soft`; filete `--glass-border` entre linhas; texto `--text-sm` |

**Alto contraste e cores forçadas.** `prefers-contrast: more`: `--chart-grid` passa a `--border`
(champagne a 20%) e a faixa do dia ativo a `--glass-divider`; sombra de área mantida. `forced-colors:
active`: linhas e marcadores em `CanvasText`, grade em `GrayText`, e as colunas usam **textura** em
vez de cor (a skill reserva a textura a este caso): Receita cheia, Gastos com hachura 45°, Lucro com
hachura 135° (`<pattern>` no `<defs>` do SVG, ids únicos com `useId`); a barra vazada continua vazada.
A legenda usa a mesma textura.

### 14.12 Estados

Todos dentro da própria tela, na ordem da página. Um único `useApiResource`: o aviso de erro e o
esqueleto valem para a tela toda.

| Estado | Composição |
| --- | --- |
| **Carregando** | Região `aria-busy="true"` e `<output class="visually-hidden">Carregando as vendas do mês</output>`. Esqueletos (`Skeleton`, só depois de 150 ms): três cartões de totais (título 55%, número 70% com 44 px, linha de frase, filete e linha final, como o `indicators-page__skeleton`) e **quatro cartões de gráfico** com a **mesma altura final**: título 40%, subtítulo 60%, bloco da leitura (3 linhas de 1,25 rem) e um bloco liso com a altura da área de plotagem (200 ou 240 px, `--radius-md`); nas listas, 5 linhas de barra. Receita fica no vidro da lista 2 (6.0) |
| **Troca de mês** | A tela inteira volta ao esqueleto (o `useApiResource` descarta o dado do outro mês, de propósito: nunca mostrar os números de outubro sob o título de novembro). Desvio consciente de "manter o quadro anterior" da skill, para seguir a regra do painel; o mês anuncia por `aria-live` |
| **Erro** | No lugar de totais e gráficos: `Notice error` "Não foi possível carregar as vendas." e botão `secondary` "Tentar novamente" (`RefreshCw`); o foco vai ao contêiner da região (`tabindex="-1"`). Sem dado velho por baixo |
| **Sem conexão** | A faixa global (6.15) já avisa. Dados já carregados continuam visíveis e funcionam (a página só lê). Se a **primeira** carga falhar sem conexão: o mesmo erro, com o texto "Sem conexão. As vendas voltam quando a conexão voltar." e o botão **desabilitado** enquanto offline, com o motivo escrito no aviso (nunca `title`); volta a habilitar ao reconectar |
| **Mês atual, parcial** | Linha `--text-sm` `--text-muted` logo abaixo do cabeçalho: "Mês em andamento: valores até 29/11." (data de `throughDate`, `formatDayMonth`). Repetida no `detail` dos totais e nos subtítulos dos gráficos 1 e 2. Mês fechado: sem a linha |
| **Consultas sem valor** | `Notice warning` (6.4), `role="status"`, entre a linha de "até" e os totais, só se `missingIncomeCount > 0`: "3 consultas concluídas sem valor informado: a receita pode estar incompleta." (singular: "1 consulta concluída sem valor informado: a receita pode estar incompleta.") com o link `--accent` sublinhado "Informar no Financeiro" para `/financeiro?mes=AAAA-MM` do mês da tela (alvo de 44 px). Não bloqueia nem esconde nada |
| **Mês sem lançamentos** | Quando, no mês, totais, `daily`, procedimentos, "ganhos por fora" e categorias estão todos vazios ou zerados **e** os seis meses de `months` são zero: some tudo abaixo do aviso e entra um bloco (como o de 7.10): `Banknote` 24 px `--text-muted`, "Nenhum lançamento em novembro de 2026." e o botão `secondary` "Ir para o Financeiro" (link com a aparência do botão). Se **outros meses** têm dado: os totais mostram "R$ 0,00" com a comparação (regra 1 de 14.4), o gráfico 2 aparece normalmente (com o grupo do mês vazio) e cada gráfico sem dado mostra no corpo "Nenhum lançamento neste mês." no lugar do desenho (título e subtítulo ficam) |
| **Sem permissão** | Bloco 6.16, sem buscar nada |

### 14.13 Textos (proposta; o content-writer pode revisar sem mudar o desenho)

Em `admin/src/content/sales.js`. Frases curtas, sentença em caixa baixa, "Tentar novamente" igual
ao resto do painel, nunca "pago" nem "cobrança" (CLAUDE.md, 3.6).

| Chave | Texto |
| --- | --- |
| `pageTitle` | Vendas |
| `through(d)` | Mês em andamento: valores até {d}. |
| `missing(n)` | {n} consulta(s) concluída(s) sem valor informado: a receita pode estar incompleta. |
| `missingLink` | Informar no Financeiro |
| `totalsHidden` | Totais do mês |
| `compare.more / less / same` | R$ {x} a mais do que em {mês}. / R$ {x} a menos do que em {mês}. / Igual a {mês}. |
| `compare.partial` | Mês em andamento, até {d}. |
| `previous` / `previousPartial` | Em {mês}: {valor} / Em {mês}, mês inteiro: {valor} |
| `loss` | Prejuízo: os gastos passaram da receita. |
| `loading` | Carregando as vendas do mês |
| `failed` / `offline` / `retry` | Não foi possível carregar as vendas. / Sem conexão. As vendas voltam quando a conexão voltar. / Tentar novamente |
| `emptyPage` / `emptyChart` / `goFinance` | Nenhum lançamento em {mês de ano}. / Nenhum lançamento neste mês. / Ir para o Financeiro |
| `showTable` / `showAll(n)` | Ver os números em tabela / Mostrar todos ({n}) |
| `noCategory` / `marketing` / `byAside` | Sem categoria / Divulgação / Ganhos por fora |
| `count(n)` | 1 consulta, 2 consultas (gráfico 3); 1 lançamento, 2 lançamentos (gráficos 3, "Ganhos por fora", e 4) |

### 14.14 Mapa de implementação (para o frontend-developer)

Nomes sugeridos; o desenvolvedor pode reagrupar, desde que a separação "JSX sem estilo, CSS à parte"
continue.

| Arquivo | O que tem |
| --- | --- |
| `content/navigation.js`, `layouts/navigationIcons.js`, `routes/routeConfig.jsx` | 14.2 (`routes.sales`, destino antes de `finance`, ícone, rota `guarded('finance.view', …)` com `lazy`) |
| `services/financeApi.js` | `fetchFinanceDashboard({ month }, signal)` para `GET /api/admin/finance/dashboard` |
| `content/sales.js` | 14.13 |
| `utils/chartScale.js` (+ teste) | passo e marcas (14.6), rótulos de eixo, acumulado de `daily`, formatação "R$ 1,2 mil" |
| `utils/salesSummary.js` (+ teste) | `detail` e `previous` dos totais (14.4), textos de resumo (14.11), regra de "mês vazio" |
| `hooks/useElementWidth.js` | `ResizeObserver` com largura inicial de 640 |
| `pages/Sales/SalesPage.jsx` e `.css` | página, estados e grade (14.3, 14.12); `.sales-page__skeleton` entra na lista 2 de 6.0 |
| `components/SalesChart/…` | `ChartCard` (título, subtítulo, leitura, área, resumo, tabela), `CumulativeChart`, `MonthsChart`, `RankedBars`, `ChartTable` e o CSS de cada um |
| `styles/tokens.css` (e opcional `tokens.test.js`) | os 8 tokens de 14.5, no local exato dado lá |
| `styles/glass.css` | `.sales-chart` na **lista 1** (cartão com sombra) e nas duas variantes de contraste e `forced-colors`; `.sales-page__skeleton` na **lista 2** |

Testes sugeridos: `chartScale` (os quatro exemplos de 14.6); rótulos ("R$ 0", "R$ 500", "R$ 1 mil",
"R$ 2,5 mil", "−R$ 1 mil", "R$ 1,5 mi"); `detail` dos totais (mais, menos, igual, mês parcial);
mês vazio; lucro negativo; a página não chama a API sem `finance.view`; recepção não vê o item.

### 14.15 Verificação

**Feito.**

- Leitura do painel real: `MonthNav`, `IndicatorCard`, `Notice`, `Skeleton`, `PageHeading`,
  `useApiResource`, `content/navigation.js`, `Sidebar`, `TabBar`, `MoreSheet`, `routeConfig.jsx`,
  `tokens.css` e `tokens.test.js` (a regra dos tokens de 14.5 vem de ler o teste, não de executá-lo).
- Existência dos ícones em lucide-react 1.79 (`ChartNoAxesCombined`, `Megaphone`, `ChevronDown`,
  `RefreshCw`).
- **Contraste e distância de cor medidos por script** (Node): razão de luminância WCAG 2.x das três
  séries, da linha de base, dos textos e da faixa sobre os fundos de vidro (`#472C12` na mancha,
  `#150E09` na página, `#241910` no diálogo), e o ΔE em OKLab dos pares de séries. O validador da
  skill `dataviz` foi executado nas três cores (resultado em 14.5, com as duas reprovações de banda e
  croma explicadas). Os números do vidro sobre a mancha batem com a seção 10.
- Conferido que nenhum dos 8 tokens novos existe no site e que nenhum valor é hexadecimal.

**Não feito (não afirmo que funciona):**

- **Nada foi renderizado.** Sem protótipo no navegador e sem captura em 320, 390, 768, 1024 e 1440
  px. As larguras internas de 14.3 são **conta**, não medição; o cabimento do rótulo "−R$ 12,5 mil",
  das três letras do mês em grupos de cerca de 30 px e das colunas de cerca de 7 px em 320 px precisa ser visto.
- Teclado, toque, leitor de tela, `prefers-reduced-motion`, `prefers-contrast: more` e
  `forced-colors` (as hachuras): escritos, não emulados.
- A API `GET /api/admin/finance/dashboard` não foi chamada; o contrato é o do pedido.
- Desempenho do `ResizeObserver` e do desenho de até 31 pontos: sem medição.

**Conferência ao fim (frontend):** as capturas de 13.4 mais: lucro negativo (inclusive o mês inteiro
negativo), mês de um dia só, mês sem lançamentos, mês com `missingIncomeCount`, categoria com nome
longo em 320 px, "Mostrar todos", tabela aberta em 320 px (rolagem lateral), tema de contraste
alto, `Tab` até a área do gráfico e setas.

### 14.16 Dúvidas que dependem do usuário

- **V1. Verde e cinza ficaram de fora, e a paleta de dados reprova o validador (14.5).** Champagne e
  marfim são claros e pouco saturados; só a forma, a legenda e a área do lucro os distinguem. Se
  preferir passar em todas as verificações, é preciso um matiz fora da marca (por exemplo um
  verde-azulado sóbrio para o Lucro). Recomendo manter a marca e aceitar o desvio.
- **V2. Posição no celular.** "Vendas" fica na folha "Mais". Para ir à barra de abas teria de
  substituir "Números" (ou a barra passa a ter seis colunas, o que aperta os rótulos).
- **V3. Comparação justa de mês em andamento.** Hoje o painel mostra "Em outubro, mês inteiro" ao
  lado do parcial, sem dizer "a mais" ou "a menos". Comparar "até o dia 29 de cada mês" pediria
  um campo novo na API (total do mês anterior até o mesmo dia).
- **V4. Aviso "Registro interno. Não é cobrança."** O Financeiro leva; Indicadores e esta tela
  não. Se quiser, é a mesma frase em `Notice info` abaixo do cabeçalho.
- **V5. "Ganhos por fora".** Entendi como `otherRevenue` (ganhos lançados que não vêm de consulta).
  Confirmar o nome e a posição fixa no fim da lista.

---

## 15. Foto de perfil — 2026-11-30

Pedido do usuário: "Bota a opção de colocar foto de perfil nas configurações do painel administrativo."
Decisões dele: a opção fica em **Minha conta** (`/conta`); cada pessoa da equipe (proprietária e
recepção) envia, troca e remove **a própria** foto; a foto aparece no **avatar da barra de topo**, no
lugar da inicial, e na **tela Equipe** (só a proprietária vê), ao lado de cada pessoa; fica guardada
no banco, reduzida para 256 x 256. Vale a pele "vidro" da seção 0 (claro e escuro, seção 17). Nada
além do pedido: sem editor de recorte, sem filtro, sem foto de paciente.

### 15.1 Direção em cinco linhas

1. **Um cartão a mais em Minha conta, "Foto de perfil", o primeiro da grade** (seção 16): identidade
   antes de segurança. Não pede o código do autenticador (não é uma mudança de segurança); se o
   backend exigir, é a dúvida F1.
2. **O navegador faz o recorte e a redução** (quadrado central, 256 x 256, JPEG, sem metadados). A
   pessoa vê a **prévia redonda**, exatamente o que o avatar vai mostrar, e só então salva.
3. **Mesmo avatar em todo lugar**: um componente `Avatar` (círculo, `object-fit: cover`, borda da
   pele, inicial como plano de fundo e como plano B). Tamanhos 32 (barra de topo), 40 (Equipe) e 96
   (prévia).
4. **Sem conexão, nada se envia**: botões desabilitados, com o motivo escrito (como o resto do painel).
5. **Estado nunca só por cor**: a prévia ainda não salva tem anel tracejado **e** a frase "Prévia. A
   foto ainda não foi salva."; a foto salva tem anel contínuo e "Foto atual".

### 15.2 Minha conta: onde entra e como se compõe

Ordem na página (conteúdo e ordem dos demais blocos não mudam; só entra o cartão novo e um `div` que
agrupa os quatro cartões para a grade da seção 16):

```
.account-page
 ├─ PageHeading "Minha conta"
 ├─ dl  Nome, E-mail, Perfil, Último acesso               (como hoje)
 ├─ Notice info  (só quem entrou com código de recuperação) (como hoje)
 ├─ div.account-page__cards.card-grid                      ← novo, só agrupa (16.3)
 │    ├─ ProfilePhotoForm     "Foto de perfil"              ← NOVO, 1º
 │    ├─ PasswordChangeForm   "Senha"
 │    ├─ RecoveryCodesForm    "Códigos de recuperação"
 │    └─ SessionsForm         "Sessões"
 ├─ Notice error (falha ao sair) e Button "Sair"           (como hoje)
```

O cartão usa o `AccountSection` que já existe (painel de 0.5, `h2` de 14 px 600). Dentro dele:

```
AccountSection "Foto de perfil"
 ├─ div.profile-photo__row      flex, wrap, gap 16 px, align-items: center
 │    ├─ Avatar lg 96 px  (a prévia)
 │    └─ div.profile-photo__side   flex: 1 1 10rem; display: grid; gap 12 px
 │         ├─ p.profile-photo__status   13 px 500 --gw-ink  (aria-live="polite")
 │         └─ div.profile-photo__actions   flex wrap, gap 8 px  (os botões)
 ├─ Notice (erro ou sucesso, quando houver)               largura do cartão
 ├─ p.profile-photo__offline   (só sem conexão)           ícone WifiOff 14 px + texto 12 px
 └─ p.profile-photo__help      12 px --gw-muted           (formatos e quem vê)
```

- **Prévia**: `Avatar` de **96 x 96 px** (`--gw-avatar-lg`), círculo, anel de 2 px
  (`--gw-line-strong`, contínuo; tracejado na prévia não salva). 96 px é o menor tamanho em que o
  rosto ainda é reconhecível e que cabe ao lado de 10 rem de botões num cartão de 335 px
  (768 px de tela); com 192 px reais em tela 2x, a imagem de 256 px fica nítida.
- **Quebra**: lado a lado quando o cartão tem pelo menos 96 + 16 + 160 px de conteúdo (cartão de
  cerca de 300 px, com o padding de 18 px). Abaixo disso (320 px de tela: cartão de 270 px, miolo de
  234 px) a coluna dos botões desce para baixo da prévia, que fica à esquerda. Sem media query: é o
  `flex-wrap`.
- **Botões** (componente `Button` existente, 44 px de altura, 12 px 500): na coluna dos botões,
  empilhados com `gap: 8px` (a coluna tem 160 a 380 px). `Escolher foto` e `Trocar foto` são
  `secondary` com `ImagePlus`; `Salvar foto` é `primary` com `Check`; `Cancelar` é `secondary`;
  `Remover foto` é `ghost` com `Trash2` (rótulo sublinhado, 0.10 B). Só um `primary` por cartão.
- **Ajuda** (texto de ajuda curto, 15.8): duas frases no mesmo `p`, ligado ao botão de escolher por
  `aria-describedby`.

### 15.3 Estados

| Estado | Prévia (96 px) | Frase de estado | Botões | Foco e anúncio |
| --- | --- | --- | --- | --- |
| **Sem foto** | Inicial do nome sobre `--gw-avatar` (Georgia 600, 40% do diâmetro); anel contínuo | "Sem foto. O avatar mostra a inicial do seu nome." | `Escolher foto` | Nada se move |
| **Com foto** | A foto salva; anel contínuo | "Foto atual" | `Trocar foto`, `Remover foto` | Nada se move |
| **Prévia, antes de salvar** | A foto recortada (círculo); **anel tracejado** de 2 px | "Prévia. A foto ainda não foi salva." (região `aria-live="polite"`: é o anúncio) | `Salvar foto`, `Cancelar` (o botão de escolher some; para trocar de imagem, `Cancelar` e escolher de novo) | O foco vai para `Salvar foto` (o botão que abriu o seletor deixou de existir) |
| **Salvando** | Igual à prévia | Igual | `Salvar foto` ocupado (`aria-busy`, `LoaderCircle`, "Salvando…", largura reservada); `Cancelar` desabilitado | Foco fica no botão ocupado. O cartão leva `aria-busy="true"` |
| **Erro de arquivo** (não é imagem, não abre, pequena demais) | Volta ao estado de antes (sem foto ou com foto); nenhuma prévia | A mesma de antes | O mesmo conjunto de antes | `Notice error` (`role="alert"`, lido na hora) no cartão. O foco **fica** no botão de escolher |
| **Erro ao salvar** (rede ou servidor) | A prévia continua | A de prévia | `Salvar foto` volta a ficar ativo (tentar de novo); `Cancelar` | `Notice error` com `role="alert"`; o foco vai para `Salvar foto` |
| **Salva** | A foto nova; anel contínuo | "Foto atual" | `Trocar foto`, `Remover foto` | `Notice success` "Foto salva." (`role="status"`, é o anúncio); o foco volta para `Trocar foto` |
| **Removendo** (diálogo aberto) | Sem mudança até confirmar | — | `ConfirmDialog` (15.8) | Foco no botão seguro do diálogo; ao fechar, foco no botão que o abriu |
| **Removida** | Volta a inicial | "Sem foto. ..." | `Escolher foto` | `Notice success` "Foto removida."; o foco vai para `Escolher foto` (o botão que abriu o diálogo deixou de existir) |
| **Sem conexão** | Igual ao estado atual | A do estado atual | Todos desabilitados (`opacity: 0.5`, `cursor: not-allowed`) | Linha escrita `p.profile-photo__offline`; a faixa `ConnectionNotice` também avisa |

Regras: o `Notice` do cartão é fechado pelo `Fechar` do componente e some quando uma nova ação começa.
Com a prévia aberta, trocar de tela não pede confirmação (a prévia só vive na memória; nada foi
gravado). `Skeleton` não é usado: a foto atual vem com os dados da sessão, e o disco com a inicial já
é o "esqueleto" enquanto a imagem carrega (15.6).

### 15.4 Seletor de arquivo acessível

- **O que a pessoa toca é um `Button` de verdade** ("Escolher foto" ou "Trocar foto"): alvo de
  44 px, foco visível, `Enter` e `Espaço` funcionam, o leitor de tela diz "botão". Ele chama
  `inputRef.current.click()`.
- **O `<input type="file">` fica escondido com o atributo `hidden`** (`display: none`): fora da ordem do
  `Tab` e da árvore de acessibilidade, então não duplica o botão. Atributos:
  `accept="image/jpeg,image/png,image/webp"`, sem `multiple`, **sem `capture`** (com `capture` o
  celular abriria só a câmera; sem ele, o seletor nativo oferece galeria, arquivos e câmera).
- **Rótulo**: o texto do botão. O botão leva `aria-describedby` apontando para a frase de ajuda
  (formatos e quem vê). Depois de escolher, `input.value = ''` para que escolher o mesmo arquivo de
  novo dispare o `onChange`.
- **Foco**: anel de 2 px `--focus-ring`, `outline-offset: 4px` (0.10). Teclado: `Tab` percorre
  `Escolher/Trocar`, `Salvar`, `Cancelar`, `Remover`, na ordem do HTML.
- **Alternativa que descartei**: `<label>` estilizado como botão com o `input` só escondido
  visualmente. Funciona, mas obriga a reescrever foco, desabilitado, ocupado e 44 px; o `Button`
  já resolve tudo isso.

### 15.5 Regras da imagem (para o frontend; o backend valida de novo)

Em `admin/src/utils/profilePhoto.js` (constantes e a função `prepareProfilePhoto(file)`):

| Regra | Valor | Por quê |
| --- | --- | --- |
| Formatos aceitos | JPEG, PNG, WebP (`file.type`) | Os três que todo navegador decodifica; o pedido do usuário |
| Menor lado mínimo | **128 px** | Maior tamanho mostrado: 96 px. Em tela 2x pede 192 px; uma fonte de 128 px é ampliada no máximo 1,5x, ainda aceitável. Abaixo disso (miniatura, captura recortada, ícone) a prévia sai borrada. 96 px, que o coordenador sugeriu, seria ampliada 2x |
| Saída | **256 x 256 px**, JPEG, qualidade 0,85, canvas | Uma saída só (o backend valida um tamanho). JPEG porque o WebP do `canvas.toBlob` não existe no Safari. Cerca de 15 a 30 KB |
| Recorte | Quadrado central: `lado = min(largura, altura)`, `sx = (largura - lado) / 2`, `sy = (altura - lado) / 2` | Sem editor (simplicidade). A frase de ajuda avisa que o centro é usado |
| Fundo | Preencher o canvas com champagne-100 (`#FCF1DA`, `--color-champagne-100`) antes de desenhar | PNG e WebP com transparência virariam preto em JPEG |
| Suavização | `imageSmoothingQuality = 'high'` | Reduz sem serrilhar |
| Metadados | Saem sozinhos: o canvas só leva pixels (some a localização do EXIF) | Privacidade (LGPD) |
| Orientação | `createImageBitmap(file)` (respeita o EXIF); plano B `<img>` com `URL.createObjectURL` | Foto de celular em pé não pode sair deitada |
| Prévia | `URL.createObjectURL(blob)` do resultado; revogar ao cancelar, salvar ou desmontar | Mostra os bytes que vão ser enviados |
| Envio | `multipart/form-data` (ou o corpo que o backend definir), só quando a pessoa clica em `Salvar foto` | O backend decide o contrato |

Ordem das verificações: (1) tipo; (2) decodificar; (3) menor lado maior ou igual a 128; (4) recortar,
reduzir e gerar a prévia. Falhou em qualquer uma: mensagem de 15.8, sem prévia.

### 15.6 Avatar da barra de topo

Hoje (`AppBar.jsx` e `AppBar.css`): link de 44 px, disco de 32 px, inicial em Georgia 600 13 px sobre
`--gw-avatar`, `aria-label="Minha conta"`, `title="Minha conta"`, anel de 2 px mais 4 px na rota
`/conta`.

Com a foto:

- **Mesmo disco, mesmo link.** O `span.topbar__avatar-disc` passa a ser o `Avatar` (`size="sm"`):
  32 x 32 px, `border-radius: 50%`, `overflow: hidden`, `position: relative`.
- **A inicial continua por baixo.** O disco sempre desenha a inicial. A `<img>` fica por cima
  (`position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover`), com `opacity: 0` até
  o `onLoad` e `opacity: 1` depois (transição de 0,2 s, desligada com movimento reduzido). Assim a
  inicial é o carregamento.
- **Falhou ao carregar** (`onError`: rede, 404, imagem corrompida): a `<img>` some (`hidden`) e a
  inicial fica, como hoje. O estado de falha é por endereço; mudar a foto tenta de novo.
- **Borda da pele**: com foto, um anel interno de 1 px `--gw-line-strong` por `::after`
  (`position: absolute; inset: 0; border-radius: 50%; box-shadow: inset 0 0 0 1px var(--gw-line-strong);
  pointer-events: none`), porque um `box-shadow` do pai ficaria por baixo da imagem. O anel de "página
  atual" (2 px `--gw-ring-gap` mais 4 px `--gw-line-strong`) continua por fora, igual.
- **Nome acessível igual**: `aria-label="Minha conta"` no link; a `<img>` é decorativa, `alt=""`, e o
  disco e o `::after` ficam `aria-hidden`. Nada novo para o leitor de tela.
- **Atributos da imagem**: sem `loading="lazy"` (o avatar está no topo da página); `decoding="async"`;
  `width` e `height` de 32 para não deslocar o layout.

### 15.7 Equipe

`StaffCard` (cabeçalho do cartão, `.staff-card__head`): o avatar entra **à esquerda do nome**.

```
.staff-card__head   display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px 12px   (como hoje)
 ├─ Avatar md 40 px           flex: none
 ├─ div (nome e e-mail)       flex: 1 1 9rem; min-width: 0
 └─ StaffStateChip            (quebra para baixo, sozinho, quando não cabe)
```

- **Tamanho**: 40 x 40 px (`--gw-avatar-md`), círculo, `alt=""`. Não é interativo (sem alvo de 44 px).
  A inicial em Georgia 600, 16 px, sobre `--gw-avatar`, quando não há foto ou a imagem falha.
- **A proprietária também tem avatar** (é uma pessoa da lista); "Proprietária" segue na linha de
  perfil. A conta de quem está vendo a tela também.
- **Nome acessível**: o nome já está no `h3` do cartão; a imagem é decorativa. Os botões continuam com
  o `aria-label` por pessoa.
- **320 px**: cartão de 270 px, miolo de 234 px: 40 + 12 + nome em 182 px; o chip desce.

### 15.8 Textos (todos em `content/`)

`admin/src/content/account.js`, objeto novo `accountContent.photo` (com a skill `ux-writing`: verbo
no infinitivo nos botões, frase curta, o que fazer em cada erro, a mesma palavra do começo ao fim:
"foto"):

| Chave | Texto |
| --- | --- |
| `title` | Foto de perfil |
| `statusNone` | Sem foto. O avatar mostra a inicial do seu nome. |
| `statusCurrent` | Foto atual |
| `statusPreview` | Prévia. A foto ainda não foi salva. |
| `help` | JPEG, PNG ou WebP. Usamos o centro da imagem, em quadrado. Aparece no seu avatar e na tela Equipe, que só a proprietária vê. |
| `choose` / `change` | Escolher foto / Trocar foto |
| `remove` | Remover foto |
| `save` / `saving` | Salvar foto / Salvando (o `Button` acrescenta as reticências) |
| `cancel` | Cancelar |
| `altCurrent` | Sua foto de perfil |
| `altPreview` | Prévia da foto escolhida, recortada em círculo |
| `saved` | Foto salva. |
| `removed` | Foto removida. |
| `offline` | Sem conexão. Volte a ficar online para mudar a foto. |
| `errors.notImage` | Esse arquivo não é uma imagem aceita. Escolha uma foto JPEG, PNG ou WebP. |
| `errors.unreadable` | Este aparelho não consegue abrir essa imagem. Escolha outra foto, de preferência em JPEG. |
| `errors.tooSmall` | A imagem é pequena demais. Escolha uma foto com pelo menos 128 pixels de largura e de altura. |
| `errors.saveFailed` | Não foi possível salvar a foto. Confira a conexão e tente de novo. |
| `errors.rejected` | O servidor não aceitou essa foto. Escolha outra imagem. |
| `errors.removeFailed` | Não foi possível remover a foto. Tente de novo. |
| `removeDialog.title` | Remover a foto de perfil? |
| `removeDialog.text` | O avatar volta a mostrar a inicial do seu nome. Você pode enviar outra foto quando quiser. |
| `removeDialog.confirm` / `busy` | Remover foto / Removendo |
| `removeDialog.keep` | Manter foto |

- `errors.unreadable` cobre o HEIC fora do Safari: não diz "HEIC" (a pessoa do iPhone não sabe o que
  é), diz o que fazer ("outra foto, em JPEG").
- Falhas de limite de uso (429) e inesperadas reaproveitam `describeRateLimit` e `errorMessages.unexpected`.
- **Remover**: `ConfirmDialog` com `hard` (o foco cai em "Manter foto", o botão seguro; quem confirma é
  o `alert` "Remover foto"; clicar no fundo não fecha). A ação se desfaz enviando outra foto, mas a
  anterior se perde; por isso a confirmação que o usuário pediu.

### 15.9 Acessibilidade

- **A foto do avatar é decorativa** (`alt=""`) na barra de topo e na Equipe: o nome está no link
  ("Minha conta") e no `h3` da linha. **A prévia no cartão tem texto alternativo útil**: "Sua foto de
  perfil" (salva) e "Prévia da foto escolhida, recortada em círculo" (não salva). Sem foto: a inicial é
  `aria-hidden`; a frase de estado já diz "Sem foto".
- **Anúncios**: prévia pronta (a frase de estado, `aria-live="polite"`); "Foto salva." e "Foto removida."
  (`Notice success`, `role="status"`); erros em `role="alert"` (o `Notice error` já faz isso).
- **Nada só por cor**: prévia = anel tracejado e frase; erro = ícone, texto e borda de 2 px (o `Notice`);
  sem conexão = frase escrita e botões com opacidade.
- **Alvos de 44 px** em todos os botões (o `Button` já garante) e espaço de 8 px entre eles.
- **Foco visível** e sem armadilha; o foco é movido só nos quatro pontos da tabela 15.3, sempre para um
  botão que existe.
- **Contraste**: textos do cartão são os de 0.15 (claro) e 17.4 (escuro); o anel da prévia usa
  `--gw-line-strong` (3,4 : 1 ou mais).
- **`prefers-reduced-motion`**: sem o fade da imagem (aparece direto) e o `LoaderCircle` do botão
  parado. **`forced-colors`**: o anel da prévia e do avatar em `CanvasText`; a imagem sem filtro.
- **Imagem que não carrega** não quebra o layout: o disco mantém o tamanho e a inicial.

### 15.10 Responsividade (cartão "Foto de perfil")

| Tela | Cartão (colunas da grade, 16.3) | Prévia e botões |
| --- | --- | --- |
| 320 | 1 coluna, 270 px (miolo 234) | Prévia de 96 px à esquerda; botões embaixo, largura total da coluna, empilhados |
| 390 | 1 coluna, 340 px (miolo 304) | Prévia e botões lado a lado (96 + 16 + 192) |
| 768 | 2 colunas, 335 px (miolo 299) | Lado a lado (96 + 16 + 187) |
| 1024 | 2 colunas, 463 px | Lado a lado; botões à vontade |
| 1440 e 1600 | 2 colunas, 567 px (miolo 525) | Lado a lado; frase de ajuda em uma ou duas linhas |

Todas as medidas são contas (não renderizei a tela).

---

## 16. Grade de cartões — 2026-11-30

Pedido do usuário: "os cards nas config podem ficar um do lado do outro, no estoque a mesma coisa,
elimine espaços desnecessários e faça com que em certas situações possam ficar um do lado do outro."
Ele mandou uma captura de Minha conta a cerca de 1250 px: o cartão "Senha" ocupa só a metade esquerda,
a direita fica vazia, os outros cartões descem empilhados, e os campos da senha ficam estreitos.

**Causa medida no código**: `.account-page`, `.team-page`, `.stock-page` e `.blocks-page` têm
`max-width: 48rem` (768 px) numa área útil de até 1150 px, e `.account-section form` tem
`max-width: 26rem` (416 px). Settings tem o cartão do dia preso em 40 rem. É por isso que sobra vidro
vazio à direita. Esta seção troca "coluna de 48 rem" por uma regra de grade única. **Conteúdo, textos e
ordem das informações não mudam.**

### 16.1 A regra

Uma classe, `card-grid`, em `admin/src/styles/grid.css` (`@layer layout`), importada em `index.css`:

```css
@layer layout {
  .card-grid {
    display: grid;
    gap: var(--gw-gap);
    align-items: start;
    /* Quantas colunas couberem, de no mínimo --gw-card-min cada, até --gw-card-cols. */
    grid-template-columns: repeat(
      auto-fit,
      minmax(
        min(100%, max(var(--gw-card-min), calc((100% - (var(--gw-card-cols) - 1) * var(--gw-gap)) / var(--gw-card-cols)))),
        1fr
      )
    );
    margin: 0;
    padding: 0;
    list-style: none;
  }

  /* Cartões do mesmo tipo e conteúdo parecido: altura igual na linha. */
  .card-grid--even {
    align-items: stretch;
  }

  /* Tabela ou lista longa: a linha inteira. */
  .card-grid > .card-grid__wide {
    grid-column: 1 / -1;
  }
}
```

- **Mínimo por cartão**: `--gw-card-min: 20rem` (320 px). É a largura em que "Código do
  autenticador" e seu aviso ainda quebram em duas linhas, os dois botões da linha de estoque cabem lado
  a lado e o chip "Aguardando primeiro acesso" cabe. Menos que isso aperta os campos e corta rótulos.
  Telas com cartão mais largo trocam o valor (`--gw-card-min: 24rem` em Pedidos, `18rem` em
  Indicadores, que já usavam esses números).
- **Máximo de colunas**: `--gw-card-cols: 3` por padrão (4 em Indicadores, 2 em Minha conta). O
  `max(mínimo, (100% - folgas) / colunas)` faz o mínimo valer "pelo menos 1/N da largura", o que impede
  uma quarta coluna; o `min(100%, ...)` impede estouro quando a tela tem menos de 20 rem de área útil.
  Com `auto-fit`, faixa vazia desaparece e os cartões da última linha não esticam além de uma coluna.
- **Espaço entre cartões**: `var(--gw-gap)` (16 px; 12 px até 700 px), o mesmo que separa os painéis
  da página. **Nenhum token novo de espaço**: a grade é só mais um painel na coluna da página.
- **Alinhamento**: `align-items: start` por padrão, e `stretch` (`card-grid--even`) nas listas de
  linhas parecidas. Justificativa: cartões de formulário têm alturas muito diferentes (Senha com três
  campos mede cerca de 440 px, Sessões, cerca de 240 px). Esticar a Sessões até 440 px empurraria 200 px
  de vidro vazio para dentro do cartão, o que é exatamente o espaço que o usuário quer tirar; com
  `start`, o vazio fica no fundo da página, onde ninguém lê. Já Estoque, Equipe e Bloqueios têm linhas
  de 80 a 140 px, quase iguais, e a linha de cartões fica mais limpa com a mesma altura.
- **Quando um cartão ocupa a linha inteira**: `card-grid__wide` no filho. Vale para tabela (a
  `DayTable`, `ServicesList` em tabela, `EntriesList`, `AuditList`), lista longa de linhas de uma
  linha só e aviso (`Notice`) que esteja dentro da grade. Cabeçalho, avisos e botão da página **não
  entram** na grade: ficam como irmãos dela, na coluna da página.
- **Ordem de leitura e do `Tab`**: a grade **não reordena**. Nada de `order`, `grid-row`, `grid-column`
  numérico nem `grid-auto-flow: dense` nos cartões; a ordem visual (esquerda para a direita, de cima
  para baixo) é a do HTML. A única coluna fixa é `1 / -1` (linha inteira), que não troca a posição de
  ninguém.
- **Entrada animada** (0.13): continua nos filhos da página; a grade conta como um filho e entra de uma
  vez (não repete por cartão).

### 16.2 Tokens

Dois tokens novos no bloco `[data-surface='glass']` (nenhuma troca por largura; depois do bloco de
`--gw-gap`, em `admin/src/styles/tokens.css`):

```css
--gw-card-min: 20rem;  /* menor largura de um cartão na grade */
--gw-card-cols: 3;     /* máximo de colunas (cada tela pode trocar) */
```

Cada página escreve só o que muda, no seu `.css`, por exemplo
`.account-page__cards { --gw-card-cols: 2; }`. O teste `tokens.test.js` ignora (não existem no site).

### 16.3 Minha conta

Cartões: Foto de perfil, Senha, Códigos de recuperação, Sessões (quatro, nesta ordem). O bloco de dados
(`dl`) fica **acima** da grade, linha inteira, e o "Sair" **abaixo**.

| Tela | Área útil | Grade | Resultado |
| --- | --- | --- | --- |
| 320 | 270 px | 1 coluna | Um cartão por linha, 270 px |
| 390 | 340 px | 1 coluna | Um por linha, 340 px |
| 768 | 686 px | **2 colunas** de 335 px | (Foto, Senha), (Códigos, Sessões) |
| 1024 | 942 px | 2 colunas de 463 px | idem |
| 1440 | 1150 px | 2 colunas de 567 px (limite de 2) | idem; miolo de 525 px |
| 1600 | 1150 px | igual a 1440 (a área útil para em 1150) | idem |
| 1250 (a captura do usuário) | 1064 px | 2 colunas de 524 px | idem |

Por que 2 e não 3 colunas em tela larga: com quatro cartões, três colunas dariam 3 + 1 (um órfão com 2/3
da linha vazia). Duas dão 2 + 2. Por isso `--gw-card-cols: 2` aqui.

**O que sai (espaço desnecessário):**

- `.account-page { max-width: 48rem; justify-items: start }` e `.account-page > * { max-width: 100% }`:
  saem. A página vira a coluna de painéis de sempre; o `div.account-page__cards` leva a grade.
- `.account-section form { max-width: 26rem; justify-items: start }`: sai. **O formulário e os campos
  ocupam a largura do cartão** (`width: 100%`; `.text-field`, `.password-field` e `.select-field`
  `width: 100%`). O campo do código segue com `max-width: 12rem` (é um código de 6 dígitos; a caixa
  de 12 rem é o desenho, 0.10 C). Botões continuam do tamanho do texto, alinhados à esquerda.
- `.account-section { justify-items: start }`: fica só para os textos curtos; os `p` da seção têm
  `max-width: none` para não quebrar a linha antes do cartão acabar.
- **Bloco de dados (`dl`)**: 1 coluna até 479 px, 2 colunas de 480 a 1023 px e **4 colunas em uma só
  linha a partir de 1024 px** (`grid-template-columns: repeat(4, minmax(0, 1fr))` em
  `@media (min-width: 64rem)`), cada `dt`/`dd` com o `gap` de hoje. Tira uma linha inteira em tela
  larga. O e-mail quebra em `overflow-wrap: anywhere`, como hoje.
- Espaço entre `dl`, avisos, grade e "Sair": o `gap` da página (`--gw-gap`), que já existe. Sem
  margens extras.

### 16.4 Configurações

Há **duas** seções e cada uma tem um tipo de conteúdo:

1. **Procedimentos**: tabela (a partir de 1024 px) ou linhas.
2. **Horário de atendimento**: um cartão por dia, e cada cartão com "Das", "Às" e a lixeira.

**Por que o cartão do dia não vira 2 por linha.** Medi o conteúdo: uma linha de horário tem dois
`TimeField` (cada um com dois `select` de 7,5 rem: o placeholder "Minutos" não cabe em menos) mais a
lixeira de 44 px, cerca de 600 px, mais o padding do cartão, cerca de 632 px. Dois cartões lado a lado
pediriam 1280 px, e a área útil máxima é 1150. Se a linha de horário fosse empilhada para caber (Das,
Às e lixeira em três linhas), cada cartão passaria de 184 para 324 px de altura, e quatro linhas de dois
cartões ocupariam o mesmo que sete de um: sem ganho. **O espaço que sobra à direita dos dias é
ocupado pela outra seção.**

**Layout de duas colunas da página, a partir de 78 rem (1248 px de tela):**

```
.settings-page   (grid; a partir de 78rem: grid-template-columns: minmax(0, 1fr) minmax(0, 40rem); align-items: start)
 ├─ PageHeading        grid-column: 1 / -1
 ├─ Notice (se houver) grid-column: 1 / -1
 ├─ section Procedimentos   (coluna 1)   linhas (card-grid), não tabela
 └─ section Horário         (coluna 2)   cartões dos dias em uma coluna de até 40 rem
```

A regra no CSS: `.settings-page > :not(.settings-page__section) { grid-column: 1 / -1 }`; as duas
seções caem sozinhas nas duas colunas, na ordem do HTML (Procedimentos primeiro, depois Horário). Abaixo
de 78 rem, uma coluna só (como hoje).

`ServicesList` hoje escolhe tabela ou linhas com `useMediaQuery('(min-width: 64rem)')`. Passa a ser
`useMediaQuery('(min-width: 64rem) and (max-width: 77.9375rem)')`: **tabela só quando a seção ocupa a
linha toda (1024 a 1247 px); linhas fora disso**, inclusive na coluna estreita de 78 rem em diante. A
tabela exige cerca de 700 px; a coluna esquerda tem de 406 a 494 px.

| Tela | Layout | Procedimentos | Horário |
| --- | --- | --- | --- |
| 320 | 1 coluna | Linhas, 1 por linha (270 px) | Cartões do dia, 1 coluna; "Das" e "Às" em duas linhas |
| 390 | 1 coluna | Linhas, 1 por linha | idem |
| 768 | 1 coluna | Linhas em **2 colunas** de 335 px (`card-grid`, até 2) | Cartão do dia de 640 px (a coluna de 40 rem), "Das", "Às" e lixeira lado a lado |
| 1024 | 1 coluna | **Tabela** de largura total (942 px) | Cartão de 640 px; 286 px livres à direita (sobra conhecida, ver abaixo) |
| 1250 | 2 colunas (406 + 16 + 640) | Linhas, 1 coluna de 406 px | Cartão de 640 px |
| 1440 e 1600 | 2 colunas (494 + 16 + 640) | Linhas, 1 coluna de 494 px | Cartão de 640 px |

**Sobra que fica**: entre 1051 e 1247 px de tela (área útil de 865 a 1061 px, com o trilho), o horário
ocupa 640 px e a direita fica vazia (de 225 a 420 px). Ocupar isso exigiria encurtar a linha do
horário; não é sobra de layout. Dúvida G3.

**O que sai**: `.working-hours-editor { justify-items: start }` e o `max-width: 40rem` do cartão
continuam (é a coluna de verdade); o botão "Salvar horário" fica no fim da coluna, sem largura extra.
`.settings-page__section { gap: var(--space-3) }` e os esqueletos (`__skeletons`, `__skeleton`) usam o
mesmo `gap` da grade. As linhas de procedimento (`.services-list__rows`) viram `card-grid` com
`--gw-card-cols: 2`, `card-grid--even`.

### 16.5 Estoque

`.stock-page { max-width: 48rem }` sai. Estrutura:

```
.stock-page  (coluna de painéis, como hoje)
 ├─ cabeçalho (título e "Incluir item")   largura total
 ├─ "Mostrar itens inativos"              largura total
 ├─ Notice                                largura total
 ├─ ul.stock-page__list.card-grid.card-grid--even     ← as linhas (StockRow)
 └─ vazio ou erro                          largura total
```

Linhas (`StockRow`): mínimo 20 rem, até 3 colunas, mesma altura.

| Tela | Área útil | Colunas |
| --- | --- | --- |
| 320 | 270 px | 1 |
| 390 | 340 px | 1 |
| 768 | 686 px | 2 (335 px) |
| 1024 | 942 px | 2 (463 px; três pediriam 992) |
| 1440 e 1600 | 1150 px | 3 (372 px) |

Dentro do cartão: os botões ("Acabou", "Reposto") trocam de `flex: 1 1 0` para `flex: 0 0 auto` por
**largura do cartão**, não da tela: hoje a regra está em `@media (min-width: 48rem)`, que com a
grade ficaria errada (a tela tem 768 px, mas o cartão tem 335). Troca por container query:
`.stock-row { container-type: inline-size }` e `@container (min-width: 28rem) { ... }`. O esqueleto
(`stock-page__skeletons`) usa a mesma grade, com quatro retângulos. O estado vazio e o erro ficam
fora da grade, em largura total.

### 16.6 Outras telas: onde vale e onde não vale

| Tela | Aplicar? | Como |
| --- | --- | --- |
| **Equipe** | **Sim** | `ul.team-page__list` vira `card-grid card-grid--even`, mínimo 20 rem, até 3; `max-width: 48rem` sai. Com a proprietária e 2 pessoas da recepção, tudo cabe numa linha a 1440 px. O cartão ganha o avatar (15.7) |
| **Bloqueios** | **Sim** | `ul.blocks-page__list` vira `card-grid card-grid--even`; `max-width: 48rem` sai. Os `conflicts` ficam dentro do cartão que os mostra |
| **Pedidos** | Já cumpre | Já é `auto-fill` com `minmax(24rem)`; passa a usar a classe e `--gw-card-min: 24rem` (mesmo resultado: 2 colunas a 1440), com o `gap` de `--gw-gap` |
| **Indicadores** | Já cumpre | Já é `auto-fill` com `--kpi-min` (18 rem); passa a usar a classe com `--gw-card-min: var(--kpi-min)`, `--gw-card-cols: 4` e o `gap` de `--gw-gap` (hoje é `--space-3`, 12 px, menor que o espaço dos outros painéis) |
| **Financeiro** | Só nos "consultas sem valor" | `finance-page__missing` (linhas de uma frase) pode ser `card-grid` de 2 colunas; a tabela de lançamentos é `card-grid__wide` (não muda). Opcional |
| **Nova consulta** | Não | Já tem duas colunas (formulário de 32 rem e a agenda do dia) |
| **Agenda, Auditoria, Vendas** | Não | Tabelas e gráficos que pedem a linha inteira; Vendas já tem a própria grade |
| **Entrar, Primeiro acesso** | Não | Um cartão centralizado, de propósito |

### 16.7 Folga embaixo da página (o dock)

Medi o que fica entre o último cartão e a borda de baixo, em tela com trilho (1051 px ou mais):
`gap` 16 + `margin-top` extra do dock 11 (a conta é `calc(27px - var(--gw-gap))`) + dock de 54 +
`padding-bottom` da área principal 19 + `padding-bottom` do root 32 = cerca de **132 px**. O dock é `sticky`:
no fim da rolagem ele está parado nesse lugar, e não cobre nada; a folga é só espaço.

- `layout.css`, `.dock`: `margin-block-start: 0` (sai o `calc(27px - var(--gw-gap))`; o `gap` de 16 px
  da coluna já separa o dock do conteúdo). **-11 px.**
- `tokens.css`, `--gw-root-pad-bottom`: de 32 px para **24 px** nas telas de 1051 px ou mais (as menores
  já têm 24 px). **-8 px.**
- `--gw-main-pad-bottom` (19 px) **fica**: é a distância de repouso do dock até a borda do vidro e
  precisa ser igual ao `inset-block-end: 19px` do `sticky`, senão o dock "pula" quando a rolagem
  chega ao fim.
- Em telas de 700 px ou menos não há dock (a barra segmentada fica no alto): sem mudança.

Resultado: cerca de 113 px em vez de 132. É pouco porque a maior parte é o próprio dock; quem quiser
mais tem de decidir esconder o dock quando o trilho existe (hoje ele tem os 4 atalhos dos quais o trilho
já é o mapa completo, 0.9). Dúvida G4.

### 16.8 O que ficou sem verificar

Todas as larguras de coluna e alturas acima são **conta** a partir de `tokens.css`, `layout.css` e
dos `.css` de cada tela; **não renderizei** nada. A medida da linha de horário (cerca de 600 px) vem
dos tamanhos escritos no CSS, não de captura. Conferir na implementação: 1250 px em Minha conta (a
captura do usuário), 768 px em Configurações (linhas em 2 colunas) e 1440 px em Estoque.

---

## 17. Tema claro e escuro — 2026-11-30

Pedido do usuário: "faça também um tema claro e escuro, com o escuro tendo a cor marrom mocha de antes
e o claro sendo o painel atual, use esse theme switcher que vou te mandar, deixe do lado do perfil para
ver 'Minha conta'." Ele enviou o componente `cinematic-theme-switcher.tsx` (trilho em pílula de
104 x 64 px, polegar de 44 px com mola, partículas, sombras neumórficas).

### 17.1 Direção

1. **Claro** = a pele vidro da seção 0, **sem nenhuma mudança** de valor. **Escuro** = a **mesma** casca,
   layout e componentes, com a paleta mocha escura: fundo espresso `#1A120B` com manchas âmbar e
   champagne (as de 2026-11-27, mais fracas), vidro em tom de mocha, texto marfim, títulos e acento em
   champagne.
2. **O que reaproveitei da pele escura de 2026-11-27** (seções 2 e 3; blocos `work/nav/brand`): o fundo
   espresso-900, as manchas âmbar e champagne, o marfim como tinta, o champagne como acento e foco, o
   âmbar claro como "alerta" (sem vermelho na paleta), a borda champagne a 20% e a forte. **O que não
   reaproveitei**: o vidro de **preto a 20%** (`--glass-fill`). Sobre o espresso quase não aparece, e a
   pele vidro depende de camadas que se distinguem (casca, painel, linha); aqui o vidro é mocha
   translúcido, por cima do mesmo espresso. Os tokens `--glass-*` do site e o bloco `work/nav/brand`
   seguem em `tokens.css` sem uso (D10 de 0.18; o teste de igualdade continua verde).
3. **Mocha sustenta; âmbar e champagne acentuam**: no escuro o mocha é a cor do vidro, do avatar, do
   quadrado da marca e do item ativo; o champagne é o botão principal, o foco e os títulos de acento; o
   âmbar é o contador e a série do lucro. Verde e cinza continuam só nos estados de horário da agenda.
4. **Um atributo manda em tudo**: `data-theme="light" | "dark"` no `<html>`. Os tokens vivem nos mesmos
   lugares de hoje; o escuro só **sobrescreve** valores (17.3). Nenhum componente muda de CSS por causa
   do tema, exceto cerca de 15 literais de cor que viram tokens (17.3, "o que deixa de ser literal").
5. **Zero hexadecimal novo**: toda cor escura é `var(--color-*)` ou `color-mix` das cores da marca. Os
   tokens copiados do site não mudam, e `tokens.test.js` não precisa de edição (17.11).

### 17.2 Como o tema é escolhido, guardado e aplicado

| Assunto | Decisão |
| --- | --- |
| **Primeira visita** | Segue `prefers-color-scheme` do aparelho (`matchMedia('(prefers-color-scheme: dark)')`). Sem preferência declarada, **claro** |
| **Depois da escolha** | Guardada neste aparelho em `localStorage`, chave **`brilhant-painel-tema`**, valor `"light"` ou `"dark"`. É só preferência visual: não é dado pessoal, não é token, e não vai para o servidor. Antes da escolha **nada é gravado** (a pessoa continua seguindo o aparelho) |
| **Sistema muda** | Sem escolha guardada, o painel acompanha a mudança do aparelho na hora (`change` do `matchMedia`). Com escolha guardada, ignora |
| **Aplicado antes do React** | Um arquivo próprio, `admin/public/tema.js`, **síncrono** no `<head>` (sem `type="module"`, sem `defer`). Define `document.documentElement.dataset.theme` e a `meta theme-color` antes da primeira pintura, então o tema errado nunca pisca |
| **CSP** | O host do painel em produção envia `script-src 'self'; style-src 'self'` (`docs/painel-administrativo.md`, seção de cabeçalhos). **Script inline não passa**; por isso o arquivo em `public/`. O script só usa `setAttribute` e `dataset`, que a CSP permite. Atenção: o `<style>` de camadas que já está em `admin/index.html` é inline e, com `style-src 'self'`, seria bloqueado em produção (não mexi; está em F4) |
| **`<meta name="color-scheme">`** | De `light` para `light dark` (o CSS decide por `data-theme`; a meta ajuda a barra de rolagem e os controles nativos antes do CSS carregar) |
| **`<meta name="theme-color">`** | Claro `#D6C092` (o de hoje), escuro `#1A120B` (`--color-espresso-900`). O `tema.js` troca o `content` ao aplicar; o botão do tema troca de novo ao alternar |
| **Manifesto** | `theme_color` e `background_color` são estáticos e **ficam em `#D6C092`**: o manifesto não segue o tema. Só afeta a tela de abertura do app instalado. Dúvida F5 |
| **Telas Entrar e Primeiro acesso** | O tema vale nelas (o atributo está no `<html>`). O botão também aparece nelas (17.8) |

`admin/public/tema.js` (o conteúdo que o frontend-developer copia):

```js
// Aplica o tema antes de o React carregar, para a tela não piscar na cor errada.
// Mesma chave e mesmas cores de src/utils/theme.js.
;(function () {
  var KEY = 'brilhant-painel-tema'
  var theme = null
  try {
    theme = window.localStorage.getItem(KEY)
  } catch (error) {
    theme = null
  }
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  var root = document.documentElement
  root.setAttribute('data-theme', theme)
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#1A120B' : '#D6C092')
})()
```

Em `admin/index.html` (depois das `<meta>`, antes de qualquer CSS): `<script src="/tema.js"></script>`.
O Vite avisa que o script "não pode ser empacotado sem `type=module`" e o deixa como está; é esperado.
O `catch` não é vazio por descuido: sem `localStorage` (modo privado antigo), o tema segue o aparelho,
e isso é dito no comentário. `src/utils/theme.js` repete a chave e as duas cores (um teste lê
`public/tema.js` e confere a chave e os dois valores, para os dois arquivos não divergirem).

`src/utils/theme.js` (lógica, sem JSX): `THEME_KEY`, `getTheme()` (lê o atributo do `<html>`),
`setTheme(theme)` (grava a chave, troca o atributo e a `meta`, liga `data-theme-fading` por 450 ms,
**só se o movimento for permitido**) e `followSystem()` (o `change` do `matchMedia`, só sem escolha
guardada). `src/hooks/useTheme.js`: `useSyncExternalStore` sobre o atributo `data-theme` + um evento
próprio, devolve `{ theme, setTheme }`. O estado vive no DOM (não em contexto): o botão da barra de topo
e o das telas de entrada ficam sempre de acordo.

### 17.3 Tokens

**Lugar exato.** `admin/src/styles/tokens.css`, dentro de `@layer tokens`, **depois** do bloco
`[data-surface='glass']` e dos três `@media` de geometria (o fim do arquivo). Dois blocos novos. O
seletor começa em `html[data-theme='dark']` (e não em `:root`) para não ser lido como um segundo bloco
`:root` por `tokens.test.js` nem por `chartTokens.test.js`.

**Tokens novos no tema claro** (entram no bloco `[data-surface='glass']` com o valor de hoje, para o
escuro poder trocá-los; o claro **não muda de aparência**):

| Token | Valor claro (igual ao literal de hoje) | Usado em |
| --- | --- | --- |
| `--gw-tint-amount` | `12%` | `glass.css`: a mancha de tom do vidro (`color-mix(... var(--gw-tint-amount) ...)`), no lugar do literal `12%` |
| `--gw-spot-1` a `--gw-spot-4` | `color-mix(amber 30%, transparent)`, `(gold-light 55%)`, `(amber 20%)`, `(champagne-100 45%)` | `layout.css` (`.admin-layout`, 4 manchas) e `AuthShell.css` (3 manchas: 1, 2 e 3) |
| `--gw-ring-gap` | `var(--gw-highlight)` | O anel de 2 px que separa o contador (`PendingBadge.css`) e o avatar atual (`AppBar.css`) do vidro. Antes lia `--gw-highlight` direto; no escuro a luz de borda é champagne e o anel tem de ser escuro |
| `--gw-on-accent` | `var(--gw-brand-ink)` | Texto sobre o acento (o número do contador). No escuro o acento é claro e o texto é espresso |
| `--gw-outline` | `color-mix(mocha 40%, transparent)` | Borda do botão `secondary` (`Button.css:53`) |
| `--gw-placeholder` | `color-mix(mocha 85%, transparent)` | `fields.css:34` |
| `--gw-field-focus` | `color-mix(ivory 70%, transparent)` | Fundo do campo em foco (`fields.css:56`) |
| `--gw-option` | `var(--color-ivory)` | `option` do `select` (`fields.css:95`) |
| `--gw-skeleton` | `color-mix(mocha 10%, transparent)` | `Skeleton.css:6` e `ShellSkeleton.css:10` |
| `--gw-toast-icon` | `var(--color-champagne)` | Ícone da faixa "Sem conexão" (`ConnectionNotice.css:50`); no escuro a faixa é champagne e o ícone tem de ser escuro |

Mais `base.css`: `html { background-color: ... }` (linha 56) ganha, depois dele,
`html[data-theme='dark'] { background-color: var(--color-espresso-900); }`.

**Bloco escuro 1: tokens `--gw-*` e semânticos.**

```css
@layer tokens {
  html[data-theme='dark'] [data-surface='glass'] {
    /* Material: as mesmas receitas; só a luz de borda e o tom ficam mais discretos */
    --gw-edge: 0.26;
    --gw-tint: var(--color-champagne);
    --gw-tint-amount: 5%;

    /* Tinta e acento */
    --gw-ink: var(--color-ivory);
    --gw-muted: color-mix(in srgb, var(--color-ivory) 76%, transparent);
    --gw-accent: color-mix(in srgb, var(--color-amber) 80%, var(--color-champagne));  /* barras, gráfico, foco de dado: #D18C43 */
    --gw-accent-ink: var(--color-champagne);                                         /* texto, link, foco */
    --gw-line: color-mix(in srgb, var(--color-champagne) 20%, transparent);
    --gw-line-strong: color-mix(in srgb, var(--color-champagne) 60%, transparent);

    /* Fundo e superfícies (vidro em mocha-700; painel em mocha) */
    --gw-background: var(--color-espresso-900);
    --gw-shade: transparent;
    --gw-spot-1: color-mix(in srgb, var(--color-amber) 16%, transparent);
    --gw-spot-2: color-mix(in srgb, var(--color-gold-light) 14%, transparent);
    --gw-spot-3: color-mix(in srgb, var(--color-amber) 10%, transparent);
    --gw-spot-4: color-mix(in srgb, var(--color-champagne-100) 5%, transparent);
    --gw-surface: var(--color-mocha-700);
    --gw-panel: var(--color-mocha);
    --gw-fallback: var(--color-espresso-800);
    --gw-highlight: var(--color-champagne);
    --gw-ring-gap: var(--color-espresso-900);
    --gw-strong-edge: color-mix(in srgb, var(--color-champagne) 28%, transparent);
    --gw-popover: color-mix(in srgb, var(--color-espresso-800) 96%, transparent);

    /* Marca */
    --gw-brand: var(--color-mocha);
    --gw-brand-ink: var(--color-ivory);
    --gw-button: var(--color-champagne);
    --gw-button-ink: var(--color-espresso-900);
    --gw-on-accent: var(--color-espresso-900);
    --gw-toast: var(--color-champagne);
    --gw-toast-ink: var(--color-espresso-900);
    --gw-toast-icon: var(--color-mocha);
    --gw-avatar: var(--color-mocha);

    /* Peças */
    --gw-rail-active: color-mix(in srgb, var(--color-mocha) 85%, transparent);
    --gw-dock: color-mix(in srgb, var(--color-espresso-900) 72%, transparent);
    --gw-dock-active: var(--color-mocha);
    --gw-dock-ink: var(--color-ivory);
    --gw-mobile-dock: color-mix(in srgb, var(--color-espresso-900) 55%, transparent);
    --gw-segment: color-mix(in srgb, var(--color-ivory) 8%, transparent);
    --gw-segment-active: color-mix(in srgb, var(--color-mocha) 92%, transparent);
    --gw-icon-surface: color-mix(in srgb, var(--color-champagne) 14%, transparent);
    --gw-accent-surface: color-mix(in srgb, var(--gw-accent) 20%, var(--color-mocha-700));
    --gw-search: color-mix(in srgb, var(--color-espresso-950) 35%, transparent);
    --gw-hover: color-mix(in srgb, var(--color-ivory) 7%, transparent);
    --gw-dock-hover: color-mix(in srgb, var(--color-ivory) 9%, transparent);
    --gw-control-hover: color-mix(in srgb, var(--color-ivory) 12%, transparent);
    --gw-selection: color-mix(in srgb, var(--gw-accent) 38%, transparent);
    --gw-outline: color-mix(in srgb, var(--color-champagne) 45%, transparent);
    --gw-placeholder: color-mix(in srgb, var(--color-ivory) 62%, transparent);
    --gw-field-focus: color-mix(in srgb, var(--color-espresso-950) 55%, transparent);
    --gw-option: var(--color-espresso-800);
    --gw-skeleton: color-mix(in srgb, var(--color-ivory) 8%, transparent);

    /* Sombras: espresso-950 mais denso, porque o fundo já é escuro */
    --gw-shadow: color-mix(in srgb, var(--color-espresso-950) 55%, transparent);
    --gw-panel-shadow: color-mix(in srgb, var(--color-espresso-950) 42%, transparent);
    --gw-soft-shadow: color-mix(in srgb, var(--color-espresso-950) 28%, transparent);
    --gw-segment-shadow: color-mix(in srgb, var(--color-espresso-950) 22%, transparent);
    --gw-dock-shadow: color-mix(in srgb, var(--color-espresso-950) 30%, transparent);
    --gw-popover-shadow: color-mix(in srgb, var(--color-espresso-950) 62%, transparent);
    --gw-toast-shadow: color-mix(in srgb, var(--color-espresso-950) 50%, transparent);

    /* Nomes semânticos com valor próprio (os que leem `--gw-*` já seguem sozinhos) */
    --alert: color-mix(in srgb, var(--color-amber) 40%, var(--color-ivory));
    --border-field-hover: color-mix(in srgb, var(--color-ivory) 80%, transparent);

    color-scheme: dark;
  }
}
```

`--border-field` (= `--gw-line-strong`), `--border-strong`, `--focus-ring` (= `--gw-accent-ink`),
`--surface`, `--text`, `--text-muted`, `--heading` e `--button-ink` leem `--gw-*` e **não precisam de
valor escuro próprio**. Atenção ao `--border-field`: no escuro ele fica champagne a 60% (4,1 a 5,4 : 1
sobre o campo, 17.4). O `--gw-accent-surface` usa o `--gw-accent` **do próprio elemento**: confirmar
que a resolução é a do escuro (o `var()` lê o valor já sobrescrito no mesmo elemento).

**Bloco escuro 2: tokens de `:root` (gráficos, estados, fundo atrás de diálogo).**

```css
@layer tokens {
  html[data-theme='dark'] {
    /* Gráficos de Vendas (17.5): só var() e color-mix, como exige chartTokens.test.js */
    --chart-revenue: color-mix(in srgb, var(--color-champagne) 45%, var(--color-mocha));   /* #A08864 */
    --chart-expense: var(--color-ivory);                                                  /* #FFF7E8 */
    --chart-profit: color-mix(in srgb, var(--color-amber) 80%, var(--color-champagne));    /* #D18C43 */
    --chart-profit-wash: color-mix(in srgb, var(--chart-profit) 28%, transparent);
    --chart-grid: color-mix(in srgb, var(--color-ivory) 12%, transparent);
    --chart-baseline: color-mix(in srgb, var(--color-ivory) 70%, transparent);
    --chart-band: color-mix(in srgb, var(--color-ivory) 7%, transparent);
    --chart-ring: var(--color-mocha-700);

    /* Estados (a cor vai só na borda do chip; texto e ícone são --text) */
    --status-pending: color-mix(in srgb, var(--color-amber) 80%, var(--color-champagne));
    --status-confirmed: var(--color-emerald);                                             /* só "Confirmada" */
    --status-inactive: color-mix(in srgb, var(--color-gray) 70%, var(--color-ivory));      /* só agenda: #A6A49F */

    --scrim: color-mix(in srgb, var(--color-espresso-950) 62%, transparent);
    color-scheme: dark;
  }
}
```

**O que deixa de ser literal** (cerca de 15 pontos, para o tema trocar sem mexer em componente): `glass.css` (os
três `12%` do tom), `layout.css` (as 4 manchas), `AuthShell.css` (3 manchas), `AppBar.css` e
`PendingBadge.css` (`--gw-highlight` para `--gw-ring-gap`), `PendingBadge.css` (texto para
`--gw-on-accent`), `Button.css:53`, `fields.css:34, 56, 95`, `Skeleton.css:6`, `ShellSkeleton.css:10`,
`ConnectionNotice.css:50`, `base.css:56`. Conferência: `grep -rnE "color-(champagne|ivory|espresso|amber|mocha|gold)" admin/src --include=*.css`
só em `tokens.css` e nos casos já listados em 0.16 (listra do `BlockStrip`, `filter` do botão).

**O que não muda de aparência no escuro** (por decisão): o QR code do primeiro acesso continua escuro
sobre marfim (a regra de 0.10 I); a listra cinza do `BlockStrip` (cinza de agenda) funciona nos dois
temas; os raios, espaços, tipografia e movimento são os mesmos.

### 17.4 Contraste medido no escuro

Método (o de 0.15): Node, razão de luminância WCAG 2.x, **misturando as transparências na ordem em que o
navegador as empilha**: fundo, luz de marfim (no escuro, `--gw-shade` é transparente), vidro `mocha-700`
a 30%, tom champagne a 5%, painel `mocha` a 31%; o campo é espresso-950 a 35% sobre o painel. Três
fundos de pior caso: **A = fundo liso** (`#1A120B`; main `#2F2418`, painel `#3D2E20`, campo `#2E2217`),
**B = sobre a mancha âmbar** (`#362210`; main `#412F1C`, painel `#493623`) e **C = sobre a mancha
dourada** (`#382F22`; main `#433728`, painel `#4A3C2B`, o mais claro, o pior caso). Medido em 2026-11-30.
Cada célula é A / B / C.

**Texto (mínimo 4,5 : 1)**

| Par | A / B / C |
| --- | --- |
| `--gw-ink` marfim sobre a área principal | 14,2 / 12,0 / 10,9 |
| `--gw-ink` sobre o painel | 12,2 / 10,7 / 10,0 |
| `--gw-ink` sobre o dock / sobre o popover | 16,0 / 15,6 / 15,4 · 16,2 / 16,1 / 16,0 |
| `--gw-muted` (marfim a 76%) sobre a área principal | 8,8 / 7,6 / 7,0 |
| `--gw-muted` sobre o painel | 7,8 / 7,0 / 6,6 |
| `--gw-muted` sobre o dock / sobre o popover | 9,7 / 9,5 / 9,4 · 9,7 em todos |
| `--gw-accent-ink` champagne (links, "Hoje", ghost, foco) sobre o painel | 9,5 / 8,3 / 7,8 |
| `--gw-accent-ink` sobre a área principal | 11,0 / 9,3 / 8,4 |
| `--alert` (âmbar 40% e marfim) sobre o painel / o campo / o popover | 8,0 / 7,0 / 6,6 · 9,5 / 8,8 / 8,5 · 10,6 / 10,5 / 10,5 |
| Placeholder (marfim a 62%) sobre o campo | 6,4 / 6,1 / 6,0 |
| `--gw-ink` sobre o campo / sobre o chip (champagne 14%) | 14,5 / 13,5 / 12,9 · 8,5 / 7,5 / 7,1 |
| Botão `primary`: espresso sobre champagne (repouso / hover 1,13 / pressionado 0,96) | 13,5 / 16,7 / 12,4 |
| Contador: `--gw-on-accent` espresso sobre o acento `#D18C43` | 6,7 (marfim daria 2,6: por isso o token novo) |
| Marfim sobre o mocha (quadrado da marca, avatar, item ativo do dock) | 8,3 |
| Toast e faixa offline: espresso sobre champagne / ícone mocha sobre champagne | 13,5 / 6,5 |
| Botão desabilitado (50% de opacidade) | isento (WCAG 1.4.3); o motivo vai escrito |

**Componentes e gráficos (mínimo 3 : 1)**

| Elemento | A / B / C |
| --- | --- |
| Borda de campo (marfim a 55%) sobre o campo | 5,4 / 5,2 / 5,0 |
| `--gw-line-strong` (champagne a 60%) sobre o painel / sobre a área principal | 4,5 / 4,1 / 3,9 · 4,9 / 4,4 / 4,1 |
| Anel de foco (champagne) sobre o painel / sobre o dock | 9,5 / 8,3 / 7,8 · 12,4 / 12,1 / 11,9 |
| Barra "precisa de ação" e borda do chip "Aguardando" (`--gw-accent`) sobre o painel | 4,7 / 4,1 / 3,8 |
| Chip "Confirmada" (esmeralda) / "Cancelada" e "Recusada" (cinza 70% e marfim 30%) | 6,2 / 5,4 / 5,1 · 5,2 / 4,6 / 4,3 |
| Série **Receita** (tan `#A08864`) / **Gastos** (marfim) / **Lucro** (`#D18C43`) sobre o painel | 3,8 / 3,4 / 3,2 · 12,2 / 10,7 / 10,0 · 4,7 / 4,1 / 3,8 |
| Linha do zero (marfim 70%) | 6,8 / 6,2 / 5,9 |
| Item ativo do dock (mocha) contra o dock | 1,9: **isento por desenho**, o item atual se distingue pelo anel de 1,5 px `--gw-line-strong` (≥ 4), pelo peso 600 e por `aria-current`; é o mesmo critério do claro (0.9) |
| Grade, filete (`--gw-line`), trilha | decorativos (o dado está nos rótulos, na leitura e na tabela) |

**Validador da skill `dataviz`** (modo escuro, superfície `#4A3C2B`, a mais clara, ordem fixa Receita,
Gastos, Lucro = `#A08864, #FFF7E8, #D18C43`):

| Verificação | Resultado |
| --- | --- |
| Contraste contra a superfície (≥ 3 : 1) | **PASSA** nas três (também sobre `#3D2E20` e `#493623`) |
| Separação para daltonismo entre vizinhas (alvo 8) | **PASSA**: pior par vizinho `#D18C43` e `#FFF7E8`, ΔE 28,9 (deuteranopia), 29,8 (tritanopia) |
| Piso de visão normal entre vizinhas (≥ 15) | **PASSA**: 30,0 |
| Banda de luminosidade | **REPROVA** (marfim 0,98) |
| Piso de croma | **REPROVA** (tan 0,058; marfim 0,022): leem quase como cinza |
| Par **não vizinho** Receita e Lucro (`--pairs all`) | ΔE 6,1 (daltonismo) e **8,7** em visão normal, abaixo de 15 |

**Desvio consciente, o mesmo raciocínio do claro (0.15 e 14.5):** a marca só tem tons quentes de pouco
croma, então a identidade da série não pode depender de matiz. Cada série leva, sempre juntas: marcador
de forma própria, legenda e leitura com a mesma forma e o nome, ordem fixa, o nome em cada linha da
tabela e a **área em degradê só no Lucro**. A ordem foi pensada para o par mais próximo (tan e âmbar)
**não ser vizinho**: Receita (tan), Gastos (marfim, o mais claro, é a tinta), Lucro (âmbar), o mesmo
papel das três séries do claro (mocha, tinta, acento). Procurei trocar a paleta por uma que passasse
tudo: testei mais de cem combinações de tons derivados da marca (marfim, champagne, âmbar, misturas de tan e de
âmbar, cinza); nenhuma sem cinza passa de ΔE 8,7 entre dois tons quentes, e o cinza seria usar o cinza
de agenda numa série (proibido). Só um laranja fora da marca (`#F7931E`, ΔE 15,4) passaria; não usei.
**Dúvida F3.**

### 17.5 Estados e chips no escuro

Mesma regra de 0.10 E: o texto do chip é sempre `--gw-ink`; a cor vai só na borda de 1 px (2 px em
`NO_SHOW`), com o ícone e o rótulo iguais ao claro; borda tracejada para os estados "pendente
de aprovação", "recusada", "desativada" e "Gasto".

| Estado | Borda no escuro | Contraste sobre o painel (A / B / C) |
| --- | --- | --- |
| Aguardando confirmação e aprovação | `--status-pending` (`#D18C43`) | 4,7 / 4,1 / 3,8 |
| Confirmada (**o único verde**) | `--status-confirmed` (`#2ECC71`) | 6,2 / 5,4 / 5,1 |
| Realizada | `--border-strong` (champagne 60%) | 4,5 / 4,1 / 3,9 |
| Faltou | 2 px `--accent` (champagne), fundo `--gw-accent-surface` | 9,5 / 8,3 / 7,8 |
| Cancelada, Recusada (**cinza, só agenda**) | `--status-inactive` (`#A6A49F`) | 5,2 / 4,6 / 4,3 |
| Ativa, Desativada, Ganho e Gasto (Equipe e Financeiro) | `--border-strong` (**sem verde nem cinza**) | 4,5 / 4,1 / 3,9 |

`Notice`: o mesmo desenho; o acento de cada tom troca para `info` `--accent` (champagne), `warning`
`--gw-accent`, `error` `--alert` e `success` `--gw-muted` (o verde segue só da agenda).

### 17.6 O switcher

Reproduzido do componente do usuário, em CSS puro, sem `framer-motion`, `next-themes`, Tailwind nem
TypeScript. É um componente **novo**, `admin/src/components/ThemeSwitch/ThemeSwitch.jsx` e `.css`.

**Tamanho escolhido (e por quê).** A barra de topo tem 62 px (56 px no celular) e o original tem
104 x 64 px. Escala **proporcional de 0,656** (42 / 64): trilho de **68 x 42 px**, polegar de **30 px**
(44 x 0,656 = 28,9, arredondado para cima para o ícone de 14 px respirar), padding de 4 px, borda de 1 px,
ícones de 14 px, curso do polegar de **28 px** (= 68 - 2 de borda - 8 de padding - 30 de polegar; o
original usa 46 px, 2 px além do alinhamento, que a mola recupera). A relação 68 / 42 = 1,62 é a do
original (1,63). **Celular (até 700 px): 56 x 34 px**, polegar de 24 px, padding de 3 px, ícones de 12 px,
curso de 24 px (mesma proporção, 1,65). O botão em si tem **44 px de altura** (alvo de toque), o trilho
desenhado fica no centro dele.

| Token (bloco `[data-surface='glass']`) | Desktop | Até 700 px |
| --- | --- | --- |
| `--gw-switch-w` | 68px | 56px |
| `--gw-switch-h` | 42px | 34px |
| `--gw-switch-thumb` | 30px | 24px |
| `--gw-switch-pad` | 4px | 3px |
| `--gw-switch-travel` | 28px | 24px |
| `--gw-switch-icon` | 14px | 12px |

Os valores de 700 px entram no `@media (max-width: 43.75rem)` que já existe no fim de `tokens.css`.

**Estrutura (`ThemeSwitch.jsx`).** Um `<button type="button" role="switch">` com `aria-checked={dark}` e
`aria-label="Tema escuro"` (o estado é lido pelo `aria-checked`: "Tema escuro, ligado"). Dentro,
tudo `aria-hidden`:

```
button.theme-switch  (alvo: w x 44 px, transparente)
 └─ span.theme-switch__track   (a pílula de 68 x 42, relevo)
     ├─ span.theme-switch__groove     sulco interno (inset de 2 px)
     ├─ span.theme-switch__sheen      brilho, mix-blend-mode: overlay
     ├─ span.theme-switch__glow       brilho interno
     ├─ span.theme-switch__icons      Sol à esquerda, Lua à direita (Lucide, 14 px)
     └─ span.theme-switch__thumb      polegar de 30 px, overflow: hidden
         ├─ span.theme-switch__thumb-sheen
         ├─ span.theme-switch__burst  (key = contagem de trocas; só existe depois da 1ª troca)
         │    └─ 3 x span.theme-switch__spark
         └─ Sol (claro) ou Lua (escuro)
```

**Tradução das cores (slate para mocha).** O claro do componente (branco e cinza) combina com a pele
clara, mas o cinza-azulado de ardósia destoa da marca; troquei a rampa ardósia por uma rampa
champagne-mocha e o preto por espresso, mantendo o mesmo jogo de luz e sombra (as mesmas posições,
opacidades e raios; só os tons mudam):

| Do componente | Para (token) |
| --- | --- |
| Branco `#fff` | `--color-ivory` |
| `#f1f5f9`, `#fefefe`, `#f8fafc` | `--color-champagne-100` |
| `#cbd5e1` (fim do degradê claro) | `color-mix(champagne 62%, mocha)` = `--ts-mid` (`#BAA176`) |
| `rgba(148,163,184,*)` (sombra interna clara) | `color-mix(mocha 55%, champagne)` = `--ts-a` |
| `rgba(100,116,139,*)`, slate-700 do ícone da Lua | `--color-mocha` = `--ts-b` |
| Escuro `#1e293b`, `#0f172a`, `#020617` | `--color-mocha-700`, `--color-espresso-800`, `--color-espresso-950` |
| Preto das sombras escuras | `--color-espresso-950` = `--ts-void` |
| `rgba(71,85,105,*)` (luz de borda do escuro) | `--color-mocha` = `--ts-lo` |
| `rgba(100,116,139,*)` do escuro | `color-mix(mocha 78%, champagne)` = `--ts-hi` (`#7D664A`) |
| Polegar escuro `#64748b`, `#475569`, `#334155` | `--ts-hi`, `--color-mocha`, `--color-mocha-700` |
| Ícones do trilho no escuro (`yellow-100`) / Lua no polegar (`yellow-200`) | `--color-champagne-100` / `--color-champagne` |
| Sol do trilho no claro (`amber-600`) / Sol no polegar (`amber-500`) | `--gw-accent-ink` (`#71461C`) / `--gw-accent` (`#905821`; o âmbar cru mede 3,2 : 1 sobre o marfim, este 5,5) |
| Partículas claras `rgba(251,191,36,.7)` / escuras `rgba(147,197,253,.5)` | `--color-amber` a 70% / **`--color-champagne` a 50%** (no lugar do azul) |

As variáveis `--ts-*` são locais, declaradas em `.theme-switch` (claro) e em
`html[data-theme='dark'] .theme-switch` (escuro); o resto do CSS escreve as sombras uma vez só.

**O relevo, com as medidas já escaladas** (todos os `px` do original x 0,656; `color-mix(X N%, transparent)`
abreviado `X/N`):

```css
.theme-switch__track {                              /* claro */
  background: radial-gradient(ellipse at top left, var(--color-ivory) 0%, var(--color-champagne-100) 40%, var(--ts-mid) 100%);
  border: 1px solid color-mix(in srgb, var(--ts-mid) 60%, transparent);
  box-shadow:
    inset 3px 3px 8px  color-mix(in srgb, var(--ts-a) 50%, transparent),
    inset -3px -3px 8px var(--color-ivory),
    inset 5px 5px 10px color-mix(in srgb, var(--ts-b) 30%, transparent),
    inset -5px -5px 10px color-mix(in srgb, var(--color-ivory) 90%, transparent),
    inset 0 1px 3px color-mix(in srgb, var(--ts-a) 40%, transparent),
    inset 0 -1px 3px var(--color-ivory),
    inset 0 0 13px color-mix(in srgb, var(--ts-mid) 30%, transparent),
    0 1px 1px var(--color-ivory),
    0 1px 3px color-mix(in srgb, var(--color-espresso-900) 10%, transparent),
    0 5px 10px color-mix(in srgb, var(--color-espresso-900) 8%, transparent),
    0 10px 21px color-mix(in srgb, var(--color-espresso-900) 6%, transparent),
    0 16px 31px color-mix(in srgb, var(--color-espresso-900) 4%, transparent);
}
html[data-theme='dark'] .theme-switch__track {
  background: radial-gradient(ellipse at top left, var(--color-mocha-700) 0%, var(--color-espresso-800) 40%, var(--color-espresso-950) 100%);
  border-color: color-mix(in srgb, var(--color-mocha) 60%, transparent);
  box-shadow:
    inset 3px 3px 8px  color-mix(in srgb, var(--ts-void) 90%, transparent),
    inset -3px -3px 8px color-mix(in srgb, var(--ts-lo) 40%, transparent),
    inset 5px 5px 10px color-mix(in srgb, var(--ts-void) 70%, transparent),
    inset -5px -5px 10px color-mix(in srgb, var(--ts-hi) 20%, transparent),
    inset 0 1px 3px var(--ts-void),
    inset 0 -1px 3px color-mix(in srgb, var(--ts-lo) 40%, transparent),
    inset 0 0 13px color-mix(in srgb, var(--ts-void) 60%, transparent),
    0 1px 1px color-mix(in srgb, var(--color-champagne-100) 5%, transparent),
    0 1px 3px color-mix(in srgb, var(--ts-void) 40%, transparent),
    0 5px 10px color-mix(in srgb, var(--ts-void) 40%, transparent),
    0 10px 21px color-mix(in srgb, var(--ts-void) 30%, transparent),
    0 16px 31px color-mix(in srgb, var(--ts-void) 20%, transparent);
}
```

- **Sulco** (`__groove`, `inset: 2px`): claro `inset 0 1px 4px ts-b/40, inset 0 -1px 2px ivory/80`;
  escuro `inset 0 1px 4px void/90, inset 0 -1px 2px lo/30`.
- **Brilho** (`__sheen`, `inset: 0`, `mix-blend-mode: overlay`): claro
  `radial-gradient(ellipse at top, ivory/80 0%, transparent 50%), linear-gradient(to bottom, ivory/70 0%, transparent 30%, transparent 70%, ts-a/15 100%)`;
  escuro `radial-gradient(ellipse at top, lo/15 0%, transparent 50%), linear-gradient(to bottom, lo/20 0%, transparent 30%, transparent 70%, void/30 100%)`.
- **Brilho interno** (`__glow`): claro `inset 0 0 10px ts-a/20`; escuro `inset 0 0 10px void/50`.
- **Polegar** (30 x 30 px, `border-radius: 50%`, `overflow: hidden`, `border: 1px solid`): claro
  `linear-gradient(145deg, ivory 0%, ivory 50%, champagne-100 100%)`, borda `ivory/90`, sombras
  `inset 1px 1px 3px ts-mid/30, inset -1px -1px 3px ivory, inset 0 1px 1px ivory, 0 1px 1px ivory, 0 5px 21px espresso-900/18, 0 3px 8px espresso-900/12, 0 1px 3px espresso-900/8`;
  escuro `linear-gradient(145deg, ts-hi 0%, mocha 50%, mocha-700 100%)`, borda `champagne/30`, sombras
  `inset 1px 1px 3px ts-hi/40, inset -1px -1px 3px void/80, inset 0 1px 1px champagne-100/15, 0 1px 1px champagne-100/10, 0 5px 21px void/60, 0 3px 8px void/50, 0 1px 3px void/40`.
  O brilho do polegar (`__thumb-sheen`, overlay): `linear-gradient(to bottom, ivory/40 0%, transparent 40%, void/10 100%)`.

**A mola, em CSS.** O polegar usa `transform: translateX(0)` (claro) e
`translateX(var(--gw-switch-travel))` (escuro, `aria-checked="true"`). A curva é a mola do original
(rigidez 300, amortecimento 20, massa 1: razão de amortecimento 0,58, passagem de 10,8% do curso,
pico em 0,22 s, assenta em 0,34 s) calculada em 19 pontos, em `linear()`:

```css
.theme-switch__thumb {
  transition: transform 0.6s linear(0, 0.26, 0.686, 0.982, 1.099, 1.098, 1.054, 1.014, 0.993, 0.988, 0.992, 0.997, 1);
}
@supports not (transition-timing-function: linear(0, 1)) {
  .theme-switch__thumb { transition-duration: 0.5s; transition-timing-function: cubic-bezier(0.34, 1.45, 0.64, 1); }
}
```

O fundo, a borda e as sombras do trilho e do polegar trocam em 0,3 s (`transition: background-color,
border-color, box-shadow 0.3s`, como o `duration-300` do original; os degradês não interpolam e trocam
na hora, como no original). Pressionar: `.theme-switch:active .theme-switch__track { transform: scale(0.98) }`
em 0,1 s (o `whileTap`).

**As partículas, em CSS.** Ao trocar, `ThemeSwitch` renderiza `span.theme-switch__burst` com
`key={contagem}` (a troca de `key` reinicia as animações); na primeira pintura **não há partículas**.
Três `span.theme-switch__spark`, círculos de **7 px** (10 x 0,656), centrados no polegar:

```css
.theme-switch__spark {
  position: absolute; inset-block-start: 50%; inset-inline-start: 50%;
  width: 7px; height: 7px; margin: -3.5px 0 0 -3.5px; border-radius: 50%;
  background: radial-gradient(circle, var(--ts-spark) 0%, transparent 100%);
  opacity: 0;
  animation: ts-spark var(--ts-dur) ease-out var(--ts-delay) both;
}
.theme-switch__spark:nth-child(1) { --ts-delay: 0s;   --ts-dur: 0.6s; }
.theme-switch__spark:nth-child(2) { --ts-delay: 0.1s; --ts-dur: 0.7s; }
.theme-switch__spark:nth-child(3) { --ts-delay: 0.2s; --ts-dur: 0.8s; }
html[data-theme='dark'] .theme-switch__spark { --ts-dur: 0.5s; }     /* escuro: 0,5 s nas três */
.theme-switch__burst { --ts-spark: color-mix(in srgb, var(--color-amber) 70%, transparent); --ts-grow: 8; }
html[data-theme='dark'] .theme-switch__burst { --ts-spark: color-mix(in srgb, var(--color-champagne) 50%, transparent); --ts-grow: 6; }
@keyframes ts-spark {
  0%   { transform: scale(0); opacity: 0; }
  50%  { opacity: 1; }
  100% { transform: scale(var(--ts-grow)); opacity: 0; }
}
```

O grão: o `::after` de cada faísca, mesmo tamanho, com o SVG de ruído do componente
(`feTurbulence`, `baseFrequency` 0,9, 4 oitavas), `opacity: 0.4`, `mix-blend-mode: overlay`:

```css
.theme-switch__spark::after {
  content: ''; position: absolute; inset: 0; border-radius: 50%; opacity: 0.4; mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}
```

A CSP do painel tem `img-src 'self' data:`, que cobre o `data:` do SVG. O `overflow: hidden` do
polegar mantém as partículas dentro do círculo (como no original, onde o polegar também corta).

### 17.7 Posição: do lado do perfil, em todas as larguras

O botão do tema entra na `.topbar__actions`, **entre "Sair" e o avatar**, e a ordem do HTML (e do
`Tab`) é **Sair, Tema, Avatar**:

| Tela | Barra de topo | Observação |
| --- | --- | --- |
| 1440 e 1600 | Marca, filete e "Painel administrativo" à esquerda; à direita **Sair, [Tema 68 x 42], Avatar de 32 px** (gap de 10 px) | Fica ao lado do avatar que leva a Minha conta |
| 1024 e 768 | Marca e nome à esquerda; à direita Sair, Tema, Avatar | Igual (o avatar existe a partir de 701 px) |
| 390 | Quadrado da marca de 25 px e nome à esquerda; à direita **Sair, [Tema 56 x 34]** | Sem avatar (abaixo de 701 px "Minha conta" está na folha "Mais"); o botão do tema fica **ao lado de "Sair"**, no lugar que o avatar teria. Nada é tirado |
| 320 | O mesmo, em 276 px úteis | Conta: marca 25 + 8 + nome cerca de 96 = 129; ações = Sair cerca de 79 + 3 + tema 56 = 138; total 267 mais o `gap` de 20 px da barra = 287 > 276. **Para caber a 320 px**, até 360 px de tela: `gap` da barra de 20 para 10 px (`--gw-gap-md`) e o padding horizontal do "Sair" de 16 para 10 px, o que dá 129 + 10 + 132 = 271. Folga de 5 px: **conferir no navegador a 320 px**; se estourar, o nome da marca ganha `min-width: 0` e reticências (sem tirar o emblema) |

O alvo é de 44 px de altura em todas as larguras; no celular o botão tem 56 x 44 px. Na tela
Entrar e Primeiro acesso (17.8) ele fica no canto superior direito do fundo.

### 17.8 Transição, movimento e as telas de entrada

- **Troca de cores da página**: 450 ms (o demo usa 700 ms; numa ferramenta de trabalho, 700 ms deixa a
  tela "lenta", e os 450 ms ainda mostram a mudança sem atrapalhar quem troca de tema só para
  conferir). O `setTheme` liga `data-theme-fading` no `<html>` por 450 ms (e desliga), e
  em `@layer utilities`:

  ```css
  html[data-theme-fading] *,
  html[data-theme-fading] *::before,
  html[data-theme-fading] *::after {
    transition: background-color 0.45s var(--gw-ease), color 0.45s var(--gw-ease), border-color 0.45s var(--gw-ease),
      fill 0.45s var(--gw-ease), stroke 0.45s var(--gw-ease), box-shadow 0.45s var(--gw-ease) !important;
  }
  ```

  Só existe durante a troca (não custa nada em repouso). As **manchas de luz do fundo são
  `background-image` e trocam na hora** (não interpolam); é aceito. Se incomodar, registrar
  `--gw-spot-1` a `--gw-spot-4` com `@property` (`syntax: '<color>'`) e fazer a transição deles; fica
  como melhoria, não como requisito.
- **O polegar e as partículas** têm a duração própria de 17.6 (cerca de 0,6 s); são a resposta ao
  clique, não animação de entrada.
- **`prefers-reduced-motion: reduce`**: sem partículas (nem são renderizadas), sem mola (a troca do
  polegar é imediata, `transition: none`), sem `scale(0.98)` ao pressionar, sem o fade de 450 ms
  (`setTheme` nem liga o atributo) e sem a transição de 0,3 s do trilho. O tema troca na hora.
- **Telas Entrar e Primeiro acesso**: o tema vale (o atributo está no `<html>`) **e o botão aparece**
  num canto, para quem prefere o outro tema poder trocar antes de entrar: dentro do `AuthShell`,
  `position: absolute; inset-block-start: var(--gw-root-pad-x); inset-inline-end: var(--gw-root-pad-x)`
  (o `AuthShell` já tem `position` do `min-height: 100svh`; se não tiver, `position: relative`). Fica
  fora do cartão, não entra no `Tab` antes do formulário (último no HTML: vem depois do cartão). Se o
  usuário preferir sem o botão nessas telas, é só omitir; o tema continua valendo. Dúvida F6.

### 17.9 Acessibilidade

- **Semântica**: `role="switch"`, `aria-checked` (escuro = marcado), nome "Tema escuro" (o leitor diz
  "Tema escuro, interruptor, ligado" ou "desligado"). Um botão com `role="switch"` já responde a
  `Enter` e `Espaço`. Sem `title` (regra de 0.10: motivo nunca em `title`).
- **Foco visível**: `outline: 2px solid var(--focus-ring); outline-offset: 3px; border-radius: 999px` no
  botão (o alvo de 44 px), não no trilho. Contraste do anel: 7,8 a 12,4 no escuro e 4,6 a 6,7 no claro.
- **Alvo de toque**: 44 px de altura e, no celular, 56 px de largura; o trilho desenhado tem 42 px
  (34 px no celular) e o espaço restante é área clicável (o botão é maior que o desenho).
- **Estado nunca só por cor**: a posição do polegar (esquerda ou direita) **e** o ícone dentro dele
  (Sol ou Lua) dizem o tema; o `aria-checked` diz ao leitor de tela.
- **Contraste dos ícones e do polegar** (medido, 3 : 1 para ícone): claro, Sol do polegar em `--gw-accent` sobre
  o marfim 5,5 : 1 (o do trilho, `--gw-accent-ink`, 7,6), Lua em mocha sobre o trilho 8,3 / 7,9 / 3,6 (os três pontos do degradê);
  escuro, ícones champagne-100 sobre o trilho 11,6 a 17,3, Lua champagne sobre o polegar 3,9 / 6,5 / 9,5.
  O contorno do trilho contra o vidro e o polegar contra o trilho medem 1,1 a 2,3 : 1: são relevo
  decorativo; o componente se identifica pelos ícones e pelo texto lido ("Tema escuro").
- **`forced-colors: active`**: `.theme-switch__track` em `Canvas` com borda de 1 px `CanvasText`, sem
  sombra, sem brilho; polegar em `CanvasText` com o ícone em `Canvas`; foco em `Highlight`;
  partículas ocultas.
- **`prefers-contrast: more`**: sem mudança (o trilho já tem o ícone e a posição).
- **Teclado**: `Tab` chega entre "Sair" e o avatar; `Espaço` e `Enter` alternam. O foco permanece no
  botão ao trocar (o elemento não é recriado).

### 17.10 Textos

`admin/src/content/theme.js` (novo): `themeContent.label` = **Tema escuro**. Mais nada: a troca é
anunciada pelo `aria-checked`, e o rótulo do botão não muda com o estado (um interruptor tem nome fixo e
estado variável).

### 17.11 O que os testes existentes exigem

- `tokens.test.js` lê o primeiro bloco `:root` e compara nomes com os do site; nenhum nome novo existe
  no site (`--gw-*`, `--ts-*`). Não há hex novo. Os blocos escuros usam `html[data-theme='dark']`.
- `chartTokens.test.js` exige que os 8 `--chart-*` do primeiro `:root` sejam só `var()` e `color-mix`:
  continuam, e os valores escuros também são.
- Teste novo sugerido: `ThemeSwitch.test.jsx` (papel `switch`, `aria-checked` troca, grava a chave,
  não renderiza partículas com movimento reduzido) e `theme.test.js` (a chave e as duas cores de
  `public/tema.js` iguais às de `utils/theme.js`).

### 17.12 Tema claro com luz dourada — 2026-12-07

**Pedido do usuário:** o claro estava "sem sal, uma cor só", diferente do escuro, que tem um brilho dourado no
fundo. **Diagnóstico** (medido nas capturas): no escuro o brilho existe porque a mancha de âmbar é *mais clara*
que o espresso do fundo (há contraste de luminosidade). No claro, o fundo era champagne com mocha, as manchas
eram champagne e âmbar a 20 a 30% sobre o mesmo champagne, e ainda havia um véu de marfim a 10% por cima de
tudo: a luz e a sombra quase não diferiam, e o vidro (marfim a 30%) e o cartão (31%) tinham o mesmo tom do fundo.

**O que mudou (só no claro; o escuro ficou pixel a pixel igual, conferido por diferença de capturas):**

| Token | Antes | Agora | Por quê |
| --- | --- | --- | --- |
| `--gw-shade` | marfim 10% | âmbar 16% | o véu claro chapava; o de âmbar tira o tom oliva do champagne com mocha |
| `--gw-spot-1` / `-3` | âmbar 30% / 20% | âmbar 58% / 52% | poças de mel que dão sombra e profundidade |
| `--gw-spot-2` | gold-light 55% | champagne-100 72% | a luz alta, à direita, de onde saem os feixes |
| `--gw-spot-4` | champagne-100 45% | âmbar com mocha a 42% | sombra quente no canto, para a luz ter contra o quê aparecer |
| `--gw-beam`, `-soft`, `-glow` | (não existia) | marfim 66%, champagne-100 44%, marfim 78% | feixes de luz dourada vindos de cima (a linguagem do hero do site) |
| `--gw-wash-top` / `-bottom` | (não existia) | champagne-100 28% / âmbar 34% | lavagem vertical: luz no alto, mel mais fundo embaixo |
| `--gw-shell-mix` (vidro) | 30% (`--gw-opacity`) | 40% | o vidro mostra o fundo, mas já separa do fundo |
| `--gw-panel-mix` (cartão) | 31% | 68% | o cartão passa a ser a peça mais clara da tela, como no escuro |
| `--gw-shell-sheen`, `--gw-panel-sheen` | (não existia) | marfim 55% e champagne 72% em diagonal | reflexo de luz no canto, sem blur |
| `--gw-rail-active` / `--gw-dock-active` | marfim 75% / marfim | champagne 88% com marfim / champagne | item atual em champagne (o anel de 1,5 px continua dizendo "atual") |
| `--gw-icon-surface` (chips, ícones) | champagne 45% | champagne 78% | |
| `--gw-label` (título do cartão de indicador, linha de saudação, ícones do trilho) | `--text-muted` (mocha) | `--gw-accent-ink` (âmbar-café `#71461C`) | acento nos pontos certos, sem pintar o texto corrido |

No escuro, os tokens novos valem o que o escuro já usava (`transparent`, `none`, 30%, 31%, `--gw-muted`), por isso
nada muda lá. **Estrutura:** `layout.css` ganhou a camada de lavagem no fundo e o pseudoelemento
`:is(.admin-layout, .auth-shell)::before` com os feixes (radial de brilho mais um `conic-gradient` a partir de um
ponto acima do canto direito), com máscara que esvanece para baixo. É estático: sem animação, sem `filter`, sem
`backdrop-filter` (custo de GPU igual ao de antes no celular). Some com `prefers-contrast: more` e
`forced-colors`. `glass.css` lê `--gw-shell-mix`, `--gw-panel-mix` e as duas camadas de reflexo.
`IndicatorCard.css`, `PageHeading.css` e `Rail.css` trocaram `--text-muted` por `--gw-label` (no escuro é o mesmo valor).

**Não mudou:** a cor de abertura `#D6C092` (`THEME_COLORS.light`, `tema.js`, manifesto), a paleta de estados
(verde só em "Confirmada", cinza só em estados de agenda), os tokens `--chart-*` (o lucro a 68% de âmbar mede 3,4 : 1
sobre a área mais escura; subir para 78% cairia a 2,8 : 1 e reprovaria) e o escuro.

**Contraste medido em 2026-12-07** (captura com o texto transparente; o pior pixel de fundo sob a caixa de cada
texto, contra a cor calculada do texto; telas de entrada e de prévia, a 1440 e 390 px):

| Par | Antes (0.15) | Agora |
| --- | --- | --- |
| Tinta sobre cartão e vidro | 11,0 a 12,8 | 13,5 a 16,5 |
| Texto de apoio (mocha) sobre cartão / sobre a barra de topo | 5,3 / 5,3 | 6,7 a 7,5 / 6,2 |
| Texto de apoio na tela de entrada (dica, rodapé) | | 5,2 a 5,6 |
| Título do cartão e saudação (âmbar-café) | 4,8 | 6,2 a 6,5 |
| Link ("Ver detalhes") direto sobre o vidro, o mais escuro da página (fim, sob a mancha âmbar) | 4,8 | 4,7 a 4,9 (o par mais justo; passa) |
| Link da tela de entrada | 4,8 | 5,2 a 5,3 |
| Ícones do trilho (âmbar-café) sobre o trilho | (eram mocha; não medido) | 5,6 a 6,3 (mínimo 3 : 1) |
| Tinta sobre o item atual (champagne) | 15,6 a 17,4 | 13,5 |
| Anel de 1,5 px (mocha) sobre o item atual (champagne) | 4,9 / 4,3 | 6,5 |
| Série Lucro (68% de âmbar) sobre a área mais escura do gráfico | 3,5 | 3,4 |
| Borda do chip "Pendente" sobre o fundo do chip | 3,5 | 4,3 |

**Acessibilidade:** estado continua dito por ícone, texto e anel (o champagne do item atual é reforço). Movimento:
nada se anima. Mais contraste ou cores forçadas: sem feixes, painéis opacos (já era assim). Os alvos de 44 px e o foco
não mudaram.

**Não verificado:** telas reais logadas (a prévia usou o markup real de cartões, trilho, dock e gráfico, sem banco);
modais, folhas, Agenda com a barra do dia e Financeiro no claro novo; navegadores que não sejam o Chromium.

---

## 18. Mapa de implementação, verificação e dúvidas (seções 15, 16 e 17)

### 18.1 Ordem sugerida

(1) Tokens e tema (`tokens.css`, `tema.js`, `index.html`, `theme.js`): sem isso nada do escuro funciona e
é a base de tudo. (2) Grade (`grid.css`, as telas). (3) Avatar e Foto de perfil (precisa do backend: F1).
(4) `ThemeSwitch` e a barra de topo. Cada passo roda `npm run lint`, `npm run build` e `npm test` em
`admin/`.

### 18.2 `admin/src/styles/` e raiz

| Arquivo | O que fazer |
| --- | --- |
| `tokens.css` | 17.3: tokens novos no bloco claro; os dois blocos `html[data-theme='dark']` no **fim** da camada; `--gw-card-min` e `--gw-card-cols` (16.2); `--gw-avatar-sm: 32px`, `--gw-avatar-md: 40px`, `--gw-avatar-lg: 96px`; os seis `--gw-switch-*` (17.6) com os valores de 700 px no `@media` do fim; `--gw-root-pad-bottom: 24px` (16.7) |
| `grid.css` (novo) | A regra `.card-grid` de 16.1; `@import './grid.css'` em `index.css` |
| `glass.css` | `12%` do tom vira `var(--gw-tint-amount)` (3 lugares) |
| `layout.css` | As 4 manchas leem `--gw-spot-1` a `--gw-spot-4`; `.dock { margin-block-start: 0 }`; o bloco `data-theme-fading` fica em `utilities` (17.8) |
| `base.css` | Linha 56 e `html[data-theme='dark']` (17.3) |
| `fields.css` | `--gw-placeholder` (linha 34), `--gw-field-focus` (56), `--gw-option` (95) |
| `admin/index.html` | `<meta name="color-scheme" content="light dark">`; `<script src="/tema.js"></script>` depois das `<meta>` |
| `admin/public/tema.js` (novo) | 17.2 |

### 18.3 Componentes e telas

| Arquivo | O que fazer |
| --- | --- |
| `components/Avatar/Avatar.jsx` + `.css` (novos) | `Avatar({ name, photoUrl, size })`: disco com a inicial, `<img alt="" decoding="async" width height>` por cima, `onLoad` mostra, `onError` esconde; tamanhos `sm` 32, `md` 40, `lg` 96 (`--gw-avatar-*`); `::after` com o anel 1 px `--gw-line-strong` só com foto (15.6). Teste: sem foto mostra a inicial; `onError` volta a inicial |
| `components/AppBar/AppBar.jsx` + `.css` | `span.topbar__avatar-disc` vira `Avatar size="sm"` (o link e o `aria-label` iguais); `ThemeSwitch` entre "Sair" e o avatar; `--gw-ring-gap` no anel; no celular, gap e padding do "Sair" de 17.7 |
| `components/ThemeSwitch/ThemeSwitch.jsx` + `.css` (novos) | 17.6; `useTheme` |
| `components/AuthShell/AuthShell.jsx` + `.css` | `ThemeSwitch` no canto (último filho); manchas leem `--gw-spot-1..3` |
| `components/ProfilePhotoForm/ProfilePhotoForm.jsx` + `.css` (novos) | O cartão de 15.2 a 15.4 dentro de `AccountSection`; estados de 15.3; `ConfirmDialog` de remoção |
| `components/AccountSection/AccountSection.css` | Sai `max-width: 26rem` do `form` e o `justify-items: start` onde atrapalha (16.3); `p { max-width: none }` |
| `components/StaffCard/StaffCard.jsx` + `.css` | `Avatar size="md"` no cabeçalho (15.7); `flex: 1 1 9rem` no bloco do nome |
| `components/StockRow/StockRow.css` | `container-type: inline-size`; `@media (min-width: 48rem)` vira `@container (min-width: 28rem)` (16.5) |
| `components/ServicesList/ServicesList.jsx` + `.css` | `useMediaQuery('(min-width: 64rem) and (max-width: 77.9375rem)')`; `.services-list__rows` com `card-grid card-grid--even` e `--gw-card-cols: 2` |
| `components/PendingBadge/PendingBadge.css` | `--gw-ring-gap`; texto `--gw-on-accent` |
| `components/Button/Button.css` (53), `Skeleton.css`, `ShellSkeleton.css`, `ConnectionNotice.css` (50) | Os tokens novos de 17.3 |
| `pages/Account/AccountPage.jsx` + `.css` | `div.account-page__cards.card-grid` em volta dos quatro cartões; `ProfilePhotoForm` primeiro; sai o `max-width` e o `justify-items`; `dl` de 4 colunas a partir de 64 rem; `--gw-card-cols: 2` |
| `pages/Settings/SettingsPage.css` | Grade de duas colunas a partir de 78 rem (16.4); `:not(.settings-page__section) { grid-column: 1 / -1 }`. O `.jsx` não muda |
| `pages/Stock/StockPage.css` | Sai `max-width: 48rem`; `ul.stock-page__list` e os esqueletos com `card-grid card-grid--even` |
| `pages/Team/TeamPage.css`, `pages/Blocks/BlocksPage.css` | Sai `max-width: 48rem`; a lista vira `card-grid card-grid--even` |
| `pages/Requests/RequestsPage.css`, `pages/Indicators/IndicatorsPage.css` | Passam a usar a classe com `--gw-card-min` próprio e o `gap` de `--gw-gap` |
| `utils/profilePhoto.js` (novo) | 15.5: constantes `PHOTO_SIZE = 256`, `PHOTO_MIN_SIDE = 128`, `prepareProfilePhoto(file)` |
| `utils/theme.js`, `hooks/useTheme.js` (novos) | 17.2 |
| `content/account.js` | `accountContent.photo` (15.8) |
| `content/theme.js` (novo) | `themeContent.label` |
| `services/adminApi.js` | `uploadProfilePhoto(blob)` e `removeProfilePhoto()` (o contrato é do backend, F1) |
| Testes | `ProfilePhotoForm.test.jsx` (estados, foco, mensagens, sem conexão), `Avatar.test.jsx`, `ThemeSwitch.test.jsx`, `theme.test.js`, `profilePhoto.test.js` (quadrado central, 128 px, tipo), e acompanhar `AccountPage.test.jsx`, `TeamPage.test.jsx`, `AppBar` (se houver) |

Fora de `docs/design-painel-administrativo.md` (o frontend ou o backend decidem, não é desta especificação):
a rota e o corpo do envio, o endereço e o cache da imagem (privada, `Cache-Control: private`, com um `?v=`
da data para a troca aparecer na hora), o campo `photoUrl` da sessão e da lista da Equipe, e a validação
de tipo e tamanho no servidor.

### 18.4 Verificação

**Feito**

- Leitura integral de `AccountPage.jsx/.css`, `AccountSection`, `StaffCard`, `AppBar`, `TeamPage.css`,
  `SettingsPage.jsx/.css`, `StockPage.jsx/.css`, `StockRow.css`, `ServicesList`, `WorkingHoursEditor`,
  `DayHoursCard`, `TimeField`, `Button`, `Notice`, `ConfirmDialog`, `tokens.css`, `layout.css`,
  `glass.css` (trecho), `AuthShell.css`, `index.html`, `manifest.webmanifest` e das seções 0 e 7 deste
  documento.
- **Contraste do tema escuro por script** (Node, o método de 0.15; arquivo de trabalho fora do
  repositório): todas as linhas de 17.4 e 17.5, nos três fundos de pior caso.
- **Validador da skill `dataviz`** nas séries do escuro (17.4), em três superfícies, e uma busca de
  mais de cem combinações (17.4).
- **Escala e geometria do switcher** por conta (17.6, 17.7); a curva da mola calculada no Node.

**Não feito (não afirmo que funciona)**

- **Nada foi renderizado.** Nenhuma tela do `admin/` foi aberta com o tema escuro, a grade nova, a foto
  ou o switcher. As larguras de coluna (16.3 a 16.5), as alturas, a conta de 320 px da barra de topo
  (17.7), o relevo e as partículas do switcher (17.6) são **cálculo e transcrição do componente**, não
  comparação com captura. O componente do usuário foi lido como código; **não tenho a imagem dele**.
- Foco, leitor de tela, `forced-colors`, `prefers-contrast`, `prefers-reduced-motion` e zoom de 200%:
  escritos, não emulados.
- Recorte de imagem em aparelho real (HEIC no iPhone, foto em pé, PNG com transparência): descrito em
  15.5, não testado.
- Desempenho do tema (a transição de 450 ms em todos os elementos) e do relevo do switcher (12
  sombras): não medido.

### 18.5 Dúvidas e recomendações

| # | Dúvida | Recomendação |
| --- | --- | --- |
| **F1** | **Contrato do backend da foto.** Quem define a rota, o formato do envio, o limite de tamanho e o campo `photoUrl`? Trocar a foto exige o código do autenticador? | Não exigir (não é mudança de segurança); o backend recusa tipo e tamanho por conta própria e a imagem é servida só a quem tem sessão. Se o backend exigir o código, o cartão ganha o campo `CodeField` como os outros três e a altura sobe |
| **F2** | **Limite do arquivo original.** A foto de um celular chega a 10 MB ou mais e é decodificada na memória do aparelho. Pôr um teto (por exemplo 20 MB, com a mensagem "A imagem é grande demais. Escolha uma foto com até 20 MB.")? | Sim, 20 MB. O teto não estava no pedido; só entra com o seu aval, porque é uma mensagem a mais |
| **F3** | **Paleta de dados no escuro reprova a banda de luminosidade, o piso de croma e o piso entre séries não vizinhas** (17.4); só um laranja fora da marca passaria. | Manter a marca e aceitar o desvio, com os cinco apoios de 0.15 (como no claro) |
| **F4** | **O `<style>` de camadas em `admin/index.html` é inline.** Com a CSP de produção (`style-src 'self'`) seria bloqueado, e a ordem das camadas só ficaria a cargo do CSS importado. Já era assim antes desta seção. | Tirar o bloco do HTML e manter só o `@layer` de `index.css` (confira se o build o coloca primeiro); decisão do frontend/segurança |
| **F5** | **Manifesto estático**: `theme_color` e `background_color` seguem `#D6C092` mesmo no tema escuro (só a tela de abertura do app instalado). | Manter. Um manifesto por tema exigiria servir dois arquivos conforme a preferência, o que o painel não faz |
| **F6** | **O botão do tema nas telas Entrar e Primeiro acesso.** O pedido disse "vale também"; entendi o tema como valendo e o botão aparecendo. | Mostrar o botão (17.8). Se preferir sem, é só não renderizar `ThemeSwitch` no `AuthShell` |
| **G1** | **Minha conta em duas colunas e o cartão "Foto de perfil" primeiro**: a Foto (cerca de 250 px) divide a linha com a Senha (cerca de 440 px), deixando uns 190 px livres embaixo da Foto. | Aceitar: o vazio fica no fundo do vidro, não dentro de um cartão (16.1). Alternativa: Foto depois da Sessões (sem par de altura igual, só muda o vazio de lugar) |
| **G2** | **Configurações a partir de 1248 px com Procedimentos como linhas (e não tabela) na coluna da esquerda**: troca o desenho do cartão conforme a largura. | Aprovar. A tabela só aparece de 1024 a 1247 px, onde cabe inteira |
| **G3** | **Sobra à direita do horário entre 1051 e 1247 px** (16.4). | Aceitar; só se resolve encurtando a linha do horário (trocar os `select` por um campo de hora), e isso é mudança de comportamento que não foi pedida |
| **G4** | **Folga embaixo da página**: só dá para tirar cerca de 19 px (16.7). O resto é o dock. | Aprovar os 19 px. Esconder o dock quando o trilho existe tiraria uns 70 px, mas muda a navegação (0.9) |
| **G5** | **Tema escuro e o "Primeiro acesso" do QR code**: o QR continua escuro sobre marfim (0.10 I). | Manter |

### 18.6 Skills usadas

`design-skills:ux-writing` (os textos de 15.8 e 17.10), `design-skills:accessibility-audit` (os critérios
de 15.9 e 17.9), `dataviz` (o validador de paleta do escuro, 17.4), `frontend-design` e `ui-taste` (a
regra de grade e a crítica das alternativas, 16.1 e 16.4), `image-to-ui` (a leitura do componente do
usuário, 17.6, só por código: não havia imagem).

---

## 19. Ampliação de 2026-12-07: permissões por pessoa, gastos fixos, preço por região, anamnese e impressão

**Só especificação.** Nenhum arquivo de `admin/` foi escrito nem alterado por esta seção. Pedido do usuário
(2026-12-07): cinco funções novas para a proprietária. O coordenador chamou esta seção de "18", mas a 18 já é o
mapa das seções 15 a 17; por isso ela é a **19**. Os textos são proposta; o content-writer pode revisar sem mudar o desenho.
A pele é a "vidro" das seções 0 e 17 (tema claro e escuro, 17.12 para o claro novo). **Nada de pele nova:** tudo
reaproveita os painéis, linhas, chips, folhas e diálogos que já existem; as únicas peças novas de verdade são a
chave liga/desliga (19.1), a folha de papel da impressão (19.7) e duas máscaras de digitação.

**O que ainda precisa casar com o planejador.** A seção 17 de `docs/painel-administrativo.md` (fluxo, API,
permissões) ainda não existia quando isto foi escrito. Os nomes abaixo são os de `backend/src/modules/staff/staff.permissions.js`
para o que já existe e **propostos** para o que é novo; cada ponto marcado com **[alinhar]** depende dessa seção.
O que vem de `docs/anamnese-modelos.md` (tipos, `detailLabel`, 113 caracteres de privacidade, os dois modelos
provisórios) está escrito conforme esse arquivo.

### 19.1 Peças novas e tokens

| Peça | O que é | Onde |
| --- | --- | --- |
| `SwitchField` | Chave liga/desliga com rótulo, dica e a palavra do estado ("Ligado"/"Desligado"; "Ligada"/"Desligada" nas regiões) | Permissões (19.2), regiões do rosto (19.4) |
| `SwitchField` na grade das regiões | Mesma peça, com o campo de preço logo abaixo da linha quando ligada | 19.4 |
| `TemplateStateChip` | Chip de estado do modelo: Em uso, Desativado, Oculto, Provisório | 19.5 |
| `AnamnesisPaper` | Folha A4 (tela e impressão), em branco ou preenchida | 19.7 |
| `dayOfMonthMask`, `monthMask` | Máscaras de `utils/inputMask.js`: dia (1 a 31) e mês (MM/AAAA), a pessoa digita só números | 19.3 |
| `KindChip` com `recurring` | Chip "Gasto fixo" ou "Gasto variável" | 19.3 |
| `IndicatorCard` com `breakdown` | Lista curta de duas linhas dentro do cartão de Gastos | 19.3 |

**`SwitchField`** (a única peça de interação nova).

- Marcação: `<label class="switch-field">` inteiro (alvo de toda a linha, mínimo 56 px de altura) com o texto à
  esquerda e o controle à direita; dentro, `<input type="checkbox" role="switch">` (Espaço liga e desliga; o leitor
  de tela diz "interruptor, ligado"), a dica ligada por `aria-describedby`. A palavra do estado é `aria-hidden` (o
  `role="switch"` já diz o estado; a palavra é só para quem enxerga).
- Linha: `display: grid; grid-template-columns: minmax(0, 1fr) 4rem; gap: var(--space-3); align-items: center; min-height: 56px;
  padding-block: var(--space-2)`. Texto: rótulo 13 px 600 `--gw-ink`; dica 12 px `--gw-muted`. Controle: coluna de 4 rem
  (64 px) centrada, o interruptor em cima e a palavra do estado embaixo (12 px 600 `--gw-ink`). A palavra fica **sempre embaixo**,
  em qualquer largura: assim a linha não muda de desenho entre 320 e 1440 px e o texto ainda tem 204 px em 320 px.
- Interruptor: trilho 52 x 32 px, raio `--radius-pill`, polegar de 24 px com 4 px de respiro (`--gw-toggle-w`, `--gw-toggle-h`,
  `--gw-toggle-thumb`, `--gw-toggle-pad`, geometria sem cor, no bloco de 17.6 do `tokens.css`).

| Estado | Trilho | Polegar | Outro canal além da cor |
| --- | --- | --- | --- |
| Desligado | Fundo `--gw-segment`, borda de 2 px `--gw-line-strong` (4,9 : 1 sobre o marfim, medido) | `--gw-muted`, à esquerda | Polegar à esquerda, sem ícone, palavra "Desligado" |
| Ligado | Fundo `--gw-accent` (o polegar `--gw-on-accent` sobre ele: 5,5 : 1 no claro, 6,7 : 1 no escuro, medido) | `--gw-on-accent`, à direita (desloca 20 px), com `Check` de 14 px na cor `--gw-accent` | Polegar à direita, `Check`, palavra "Ligado" |
| Foco (`:focus-visible` do `input`) | Anel de 2 px `--focus-ring`, `outline-offset: 3px`, em volta do trilho | | |
| Hover (só ponteiro fino) | Borda `--border-field-hover`; ligado: `filter: brightness(1.08)` | | |
| Desabilitado | `opacity: 0.5`, borda **tracejada**, `cursor: not-allowed`; o **motivo escrito** na dica, nunca `title` | | |
| `forced-colors` | Borda `ButtonText`; ligado: fundo `Highlight`, polegar `HighlightText` | | `Check` e palavra seguem |
| `prefers-contrast: more` | Borda `--gw-ink` | | |

Transição do polegar e do fundo: 0,22 s com `--gw-ease`; com `prefers-reduced-motion: reduce`, nenhuma. O `Check` é um `<svg>` irmão do
`input` (`pointer-events: none`), visível só com `input:checked + svg`. O `input` fica com `appearance: none` e é o próprio
trilho; o polegar é `::before`. As props: `label`, `hint`, `stateLabels = ['Ligado', 'Desligado']`, e o resto vai para o `input`
(compatível com `register` do React Hook Form).

**Tokens.** Só os quatro `--gw-toggle-*` são novos (geometria; entram junto dos `--gw-switch-*`). Todo o resto usa os do
tema claro e escuro que já existem: `--gw-ink`, `--gw-muted`, `--gw-line`, `--gw-line-strong`, `--gw-accent`, `--gw-accent-ink`,
`--gw-on-accent`, `--gw-segment`, `--gw-segment-active`, `--gw-icon-surface`, `--gw-search`, `--gw-popover`, `--gw-fallback`,
`--alert`, `--focus-ring`, `--gw-radius-*`, `--gw-text-*`, `--space-*`, `--gw-gap-*`, `--gw-card-min` e `--gw-card-cols` (16.2).
Nenhuma cor, raio ou espaço solto.

### 19.2 Permissões por pessoa (Equipe, só proprietária)

**Entrada.** No `StaffCard` de cada pessoa que **não é a proprietária** (qualquer estado: ativa, aguardando primeiro acesso ou
desativada), um botão `secondary` novo **"Permissões"** (`SlidersHorizontal`) vem **antes** de "Redefinir acesso" e "Desativar"
(ordem de 6.9: o seguro antes do destrutivo). Nome acessível: "Permissões: Maria Silva". Abaixo da linha de perfil e último
acesso, uma linha de apoio `staff-card__meta`: **"5 de 8 permissões ligadas."** Os botões já quebram linha (`flex-wrap`), então em 320 px
são três botões em duas linhas.

**A folha** (`Sheet`, título "Permissões de Maria Silva"; abre com o foco no título, sem `focusFirstField`, para o leitor de tela
ouvir a introdução primeiro). Desktop (≥ 64rem): lateral de 28 rem, altura total. 768, 390 e 320 px: de baixo, 90svh, rola por dentro.
Largura útil do corpo: 404 px no desktop, 350 em 390 px, 280 em 320 px. Ordem:

1. **Introdução** (13 px `--gw-muted`): "Escolha o que Maria pode fazer no painel. Só você muda isto. Vale assim que você salvar."
2. **Sempre ligado** (uma linha, sem interruptor): título "Ver a agenda", dica "Toda a equipe vê a agenda. Isto não pode ser desligado.",
   no lugar do interruptor um chip estático (receita 0.10, E) `Lock` + "Sempre ligado", borda `--border-strong` contínua.
3. **Os oito interruptores**, em três grupos. Cada grupo é um `<fieldset>` com `<legend>` (13 px 600 `--gw-label`); linhas separadas por filete
   `--gw-line` de 1 px, sem cartões (evita o "kit de cartões idênticos"):

| Grupo (legend) | Interruptor | Dica | Permissão |
| --- | --- | --- | --- |
| Pedidos e consultas | Confirmar e recusar pedidos do site | Responde aos pedidos de horário que chegam pelo site. | `requests.review` |
| | Registrar consulta feita por fora | Anota consultas marcadas por telefone ou pessoalmente. Elas só valem depois que você aprovar. | `offsite.create` |
| | Marcar compareceu ou faltou | Registra se o paciente veio à consulta. | `outcome.mark` |
| Agenda, estoque e números | Bloquear dias e horários | Fecha a agenda em folgas, feriados e imprevistos. | `blocks.manage` |
| | Cuidar do estoque | Dar baixa e repor os materiais. | `stock.manage` |
| | Ver os indicadores sem dinheiro | Atendimentos, faltas, retorno de pacientes e estoque. Nenhum valor em reais. | `indicators.view` |
| Anamnese (dado de saúde) | Ver anamneses preenchidas | Lê e imprime as fichas de saúde dos pacientes. | `anamnesis.view` **[alinhar]** |
| | Preencher anamnese | Escolhe o modelo e anota as respostas com o paciente na consulta. Também permite editar a ficha. | `anamnesis.fill` **[alinhar]** |

   Embaixo da legenda do grupo "Anamnese", uma linha de apoio de 12 px `--gw-muted`: "Anamnese é dado de saúde. Libere só para quem precisa."
4. **Dependência.** "Preencher anamnese" **depende de** "Ver anamneses preenchidas": com "Ver" desligado, "Preencher" fica desabilitado e a dica troca para
   **"Ligue "Ver anamneses preenchidas" primeiro."**; desligar "Ver" desliga "Preencher" junto e um `<output>` (polite) diz **"Preencher anamnese também foi desligado,
   porque depende de ver."** Motivo: quem preenche precisa reabrir a ficha que acabou de salvar. **[alinhar]** com a API (a regra tem de existir no servidor também).
5. **"Fica só com você"** (peça interna `--gw-icon-surface`, raio 10, padding 16, ícone `Lock` de 16 px `--gw-muted`, `h3` 13 px 600): "Estas áreas nunca são liberadas para a recepção:" e
   uma lista de 12,5 px (`ul`, marcadores do navegador, sem ícones):
   - **Dinheiro:** ganhos, gastos, vendas e valores recebidos.
   - **Equipe:** convidar, redefinir acesso e desativar pessoas.
   - **Auditoria:** o histórico de tudo que foi feito no painel.
   - **Configurações:** procedimentos, preços e horário de atendimento.
   - **Modelos de anamnese:** criar e editar. *(acréscimo do designer: é o que 19.5 decide)*
   - **Aprovar, cancelar e reabrir consultas.** *(derivado de `offsite.review`, `appointments.cancel` e `outcome.reopen` em `staff.permissions.js`; confirmar com o usuário)*
6. **Código do autenticador** (`CodeField` com a máscara `totpMask`; mesma dica de `teamContent.reauth.codeHint`), porque mudar permissão é mudança de segurança, como as
   outras ações da Equipe (7.11). Rótulo: "Código do autenticador".
7. Botão `primary` **"Salvar permissões"** (busy "Salvando…"). Sem mudança: ao salvar, `Notice info` "Nada foi alterado." (mesmo padrão do `EntryForm`). Fechar a folha sem salvar
   descarta as mudanças (a folha não consegue interceptar o fechamento); por isso, perto do botão, 12 px `--gw-muted`: "As mudanças só valem depois de Salvar permissões."

**Valores iniciais.** Quem nunca teve permissões personalizadas vê **ligado o que a recepção já faz hoje** (os seis primeiros) e **desligadas as duas de anamnese**. **[alinhar]**

**Efeito nas telas** (o frontend só esconde; a API decide): sem `requests.review`, "Confirmar" e "Recusar" não são oferecidos (nem desabilitados); sem `offsite.create`,
some "Nova consulta" do menu; sem `blocks.manage`, "Bloqueios"; sem `indicators.view`, "Indicadores"; sem `stock.manage`, "Estoque". "Ver a agenda" nunca some.
**[alinhar]** se o menu deve atualizar sem a pessoa entrar de novo (sugestão: reler `GET /auth/me` ao voltar o foco para a aba).

| Estado | Comportamento |
| --- | --- |
| Carregando | `aria-busy`, `<output class="visually-hidden">Carregando as permissões</output>`; 8 esqueletos de linha de 56 px |
| Erro de carga | `Notice error` "Não foi possível carregar as permissões." + `secondary` "Tentar novamente" |
| Salvando | Botão ocupado, interruptores desabilitados, Esc não fecha |
| Sucesso | Folha fecha; na Equipe, `Notice success` **"Permissões de Maria Silva atualizadas."**; a linha "5 de 8" atualiza; o foco volta ao botão "Permissões" daquele cartão |
| Código errado (401 `REAUTH_FAILED`) | Erro no campo: "Código incorreto. Tente de novo." (texto que já existe) |
| 429 | `describeRateLimit` ("Muitas tentativas. Tente de novo em 14 minutos.") |
| 404 | Folha fecha, `Notice warning` "Esta conta não existe mais. A lista foi atualizada." (já existe) |
| Sem conexão | A faixa global avisa; interruptores funcionam, o botão salvar fica desabilitado com o motivo escrito ao lado: "Sem conexão. Volte a ficar online para salvar." |
| Pessoa desativada | A introdução ganha a frase "A conta está desativada. As permissões valem quando ela for reativada." |
| Entrou com código de recuperação | Botões desabilitados como os outros da Equipe (`actionsOff`), com o texto que `teamContent.recoveryUsed` já mostra |

**Acessibilidade.** `fieldset`/`legend` por grupo; o interruptor tem nome (rótulo), estado (`role="switch"`) e descrição (dica). A ordem de Tab é a visual. Nenhum estado depende só de
cor (polegar, `Check`, palavra). O foco inicial no título, e devolvido ao botão "Permissões" ao fechar (o `<dialog>` faz isso).

### 19.3 Gastos fixos e variáveis (Financeiro e Vendas, só proprietária)

**Ideia.** *Variável* é o lançamento comum de hoje. *Fixo* é cadastrado uma vez, entra sozinho todo mês e acaba quando for encerrado. A tela precisa de: lista dos fixos
ativos com criar, editar e encerrar; distinguir fixo de variável nos lançamentos do mês; e o dashboard (Vendas) com os dois separados.

**Financeiro: ordem das seções** (a página continua `h1` "Financeiro", `MonthNav`, `Notice info` "Registro interno. Não é cobrança."): 1) Consultas sem valor informado (como hoje);
2) **Gastos fixos** (novo); 3) Lançamentos (como hoje, com o chip e o filtro novos). A seção "Gastos fixos" **não depende do mês** que o `MonthNav` mostra: lista os fixos **ativos**
(sem mês de fim, ou com fim ainda não passado). Recurso próprio no `useApiResource` (chave `fixed`); trocar de mês não o recarrega.

**Seção "Gastos fixos"** (`section aria-labelledby`, `h2` "Gastos fixos (3)").

- Cabeçalho: `h2` à esquerda, botão `secondary` **"Novo gasto fixo"** (`Plus`) à direita (o `primary` da tela continua sendo "Novo lançamento"; uma só ação principal). Abaixo, `p` 12 px `--gw-muted`:
  **"Entram sozinhos todo mês, no dia combinado, até você encerrar."**
- Lista `ul` na grade de cartões (16.1): `card-grid card-grid--even`, `--gw-card-min: 20rem`, **linha** (receita 0.5, lista 2). Cada cartão:

```
Aluguel                                   (categoria, 13 px 600; descrição embaixo, 12 px muted, se houver)
Sala da clínica
R$ 0,00 por mês · todo dia 5              (valor 14 px 600 tabular; resto 12 px muted)
Desde 03/2026 · sem data para acabar      (ou "De 03/2026 até 12/2026")
[Editar]  [Encerrar]
```

  Botões: "Editar" `ghost` com `Pencil`; "Encerrar" `alert` (verbo e borda de 2 px dizem "destrutivo", 0.10 B). Nomes acessíveis com a categoria ("Editar o gasto fixo: Aluguel", "Encerrar o gasto fixo: Aluguel"). 320 px: o cartão
  ocupa a largura toda, os dois botões lado a lado cabem (2 x 44 px de altura, `flex-wrap` se não couber).
- **Vazio:** `Repeat` 24 px `--gw-muted`, **"Nenhum gasto fixo cadastrado."**, apoio "Aluguel, internet e outras contas de todo mês entram sozinhos.", botão `secondary` "Novo gasto fixo".
- Carregando: dois esqueletos de linha. Erro: `Notice error` "Não foi possível carregar os gastos fixos." + "Tentar novamente". Sem conexão: botões desabilitados, a faixa global explica.

**Folha "Novo gasto fixo" / "Editar gasto fixo"** (`Sheet`, `focusFirstField`; componente `FixedExpenseForm`, irmão do `EntryForm`). Campos, nesta ordem:

| Campo | Componente | Regras e texto |
| --- | --- | --- |
| Categoria | `TextField` com `datalist` das categorias já usadas | Obrigatória, até 40. Dica "Escolha uma já usada ou escreva uma nova." (mesma do lançamento) |
| Descrição | `TextAreaField` (140) | Opcional. Dica "Opcional. Não escreva dados de saúde nem dados de pacientes." |
| Valor por mês | `MoneyField` | Maior que zero, até R$ 1.000.000,00 (mesmas mensagens de `financeContent.validation`) |
| Dia do mês | `TextField` numérico, `inputMode="numeric"`, **`dayOfMonthMask`** (só dígitos, até 2) | 1 a 31. Dica "De 1 a 31. Em meses mais curtos, entra no último dia." **[alinhar]** regra do dia 31. Erro: "Use um dia de 1 a 31." |
| Mês de início | `TextField` com **`monthMask`** (digita `122026`, vira `12/2026`), placeholder `mm/aaaa` | Novo: já vem com o mês atual. Dica "O primeiro mês em que o gasto entra." Erro: "Escreva o mês e o ano, como 03/2027." |
| Mês de fim (opcional) | O mesmo | Vazio = sem fim. Dica "Deixe vazio se não tem fim. Você também pode encerrar depois." Erro "O mês de fim não pode ser antes do início." |

- **Editar:** o **Mês de início fica somente leitura** (dica "Para mudar o começo, encerre este gasto e cadastre outro.") **[alinhar]**. Se o **valor** mudou, aparece acima do botão um `Notice info` fixo:
  **"O novo valor vale a partir de {mês}. Os meses anteriores não mudam."** (a regra de qual é o {mês}, proposta: o mês atual, é do planejador **[alinhar]**).
- Botão `primary`: "Criar gasto fixo" / "Salvar alterações" (busy "Salvando…"). Sem mudança ao editar: "Nada foi alterado."
- Avisos na tela, `Notice success`: "Gasto fixo criado. Ele entra todo mês a partir de {mês}." / "Gasto fixo atualizado." / "Gasto fixo encerrado."
- **"Encerrar"** abre o `ConfirmDialog` **`hard`**: título "Encerrar Aluguel?", texto **"Ele entra pela última vez em {mês}. Os meses já lançados continuam na lista. Para voltar a lançar, cadastre um novo gasto fixo."**,
  confirmar `alert` "Encerrar gasto fixo" (busy "Encerrando…"), seguro "Voltar" (principal e com o foco). Para encerrar em outro mês, a pessoa usa "Editar" e o Mês de fim.
- Erros: 404 (já não existe) fecha a folha com `Notice warning` "Este gasto fixo já não existe. A lista foi atualizada."; 429 e validação como os outros formulários.

**Lançamentos do mês: fixo ou variável.**

- Chip de tipo (`KindChip`, prop nova `recurring`): **Ganho** (como hoje), **Gasto fixo** (`Repeat` + texto, borda **tracejada** de gasto) e **Gasto variável** (`ArrowUpRight` + texto, tracejada). Fixo e variável
  se distinguem por **ícone e texto**; a borda tracejada é só "é gasto". Coluna "Tipo" da tabela passa de 8 rem a **9,5 rem** ("Gasto variável" em 12 px 600 mais ícone e respiro cabe em 7,5 rem; a folga é para fonte maior do usuário).
- Linha de um gasto fixo: sob a descrição, 12 px `--gw-muted`, **"Entrou sozinho · todo dia 5"**. Ações: só **"Editar gasto fixo"** (`ghost`, `Pencil`), que abre a folha do fixo de origem; **sem "Apagar"** (mesma lógica do ganho de consulta, que só tem "Corrigir valor"). **[alinhar]** se um mês avulso pode ser corrigido ou apagado.
- Filtro (`ChoiceField`, legenda "Mostrar"): **Todos, Ganhos, Gastos fixos, Gastos variáveis** (quatro opções no lugar das três; "Gastos" inteiro sai, "Todos" já o cobre). Até 47,9 rem o controle vira **duas colunas por duas linhas**
  (`grid-template-columns: repeat(2, 1fr)`, o segmento pode quebrar o texto em duas linhas, `min-height: 44px`); a partir de 48 rem, uma linha. Em 320 px cada célula tem 138 px.
- No formulário "Novo lançamento", com Tipo = Gasto, uma dica de 12 px abaixo do tipo: **"Gasto que se repete todo mês, como o aluguel? Cadastre em Gastos fixos."** (texto simples, sem link).

**Vendas (o dashboard).** O cartão **Gastos** (`IndicatorCard`) ganha a prop `breakdown`: um `<dl>` de duas linhas, entre `phrase` ("Tudo o que saiu no mês.") e `detail`, com o filete e o `previous` como hoje:

| Linha | Marca | Valor |
| --- | --- | --- |
| Gastos fixos | Quadrado cheio de 10 px `--chart-expense` | 13 px 600 tabular, à direita |
| Gastos variáveis | Quadrado com hachura (`--hatch-soft`) de 10 px, borda 1 px `--chart-expense` | idem |

Rótulos 12 px `--gw-muted`. As duas marcas têm **formas diferentes** (cheio e hachurado) e o nome por escrito; a cor não é o canal. O número grande do cartão continua sendo o total (fixos + variáveis). Receita e Lucro não mudam, e o
cartão de Gastos fica mais alto que os vizinhos (a grade alinha ao topo). A **tabela equivalente do gráfico 4** (Gastos por categoria) ganha duas colunas, "Fixo" e "Variável" (valores com `formatMoney`, alinhados à direita); as barras
e o resto não mudam. Sem mês com gasto: as duas linhas mostram "R$ 0,00".

### 19.4 Preço por região do rosto (Configurações, folha da consulta e valor recebido)

**Onde fica: dentro da folha "Editar procedimento"** (`ServiceForm`), em vez de uma tela nova: é o mesmo procedimento, o mesmo "Salvar", e a folha já traz o aviso "O preço aparece no site para os pacientes."
Ordem do formulário: Nome e categoria (somente leitura) → Duração → **"Cobrar por região do rosto"** (interruptor mestre, novo) → o preço **ou** as regiões → Ativo → `Notice warning` fixo → botão.

- **Interruptor mestre** (`SwitchField`, palavras Ligado/Desligado): rótulo **"Cobrar por região do rosto"**, dica "O paciente escolhe as regiões no site e o preço é a soma delas." Desligado (o padrão, e o certo para facetas e clareamento): a folha é a de hoje, com o campo "Preço".
- **Ligado:** o campo "Preço" **sai** e entra uma linha de texto 13 px `--gw-muted`: "O preço deste procedimento vem das regiões abaixo." (não há preço duplo). Entram o `h3` **"Regiões do rosto"**, o apoio "Ligue as regiões deste procedimento e informe o preço de cada uma. Sem preço, o site mostra "a confirmar com a clínica"." e o contador
  `aria-live="polite"` **"3 de 11 regiões ligadas"** (12 px `--gw-muted`).
- **A lista**, 11 linhas, nesta ordem fixa: Testa, Entre as sobrancelhas, Pés de galinha, Olheiras, Nariz, Maçãs do rosto, Bigode chinês, Boca e lábios, Queixo, Mandíbula, Pescoço. Cada uma é um `<li role="group" aria-labelledby>`:
  `SwitchField` com o nome da região (13 px 600), sem dica, palavras **Ligada / Desligada**; filete `--gw-line` entre as linhas. **Ligada:** logo abaixo da linha entra um `MoneyField` de largura total, rótulo visível **"Preço de Testa"**, `hint={null}` (a dica geral já está no apoio do topo),
  sem animação. Desligada: o campo some; **o valor digitado fica guardado** e volta se ela religar na mesma sessão da folha. O foco continua no interruptor; o campo é o próximo na ordem de Tab.
  Preço vazio é válido (o site mostra "a confirmar com a clínica", como no preço único).
- **Rosto de referência: não.** Decisão: lista só de texto. O nome já basta para quem usa o painel, o desenho do site (`faceMapArt.js`) ainda está sendo feito por outro designer e um mapa aqui duplicaria o texto para leitor de tela e pesaria a folha. Se
  o desenho ficar pronto, vale um miniatura de 56 px **só como realce de leitura** (a região em destaque), nunca como controle.
- **Validação:** com o mestre ligado e nenhuma região ligada, erro no mestre: **"Ligue pelo menos uma região ou desligue o preço por região."**; valor inválido: "Informe um valor, como 150,00." (o de hoje).
- **Botão salvar fica colado embaixo da folha** (`position: sticky; inset-block-end: 0`, fundo `--gw-popover`, filete `--gw-line` em cima), porque com 11 linhas a folha rola. Só dentro de folha; em páginas não se usa barra colada (o dock já ocupa o rodapé a partir de 701 px).
- Estados: os de `ServiceForm` (duração e preço de hoje); salvando = botão ocupado; erro por campo com `applyFieldErrors`.

**Lista de procedimentos** (`ServicesList`, coluna "Preço" e linha do celular): procedimento com regiões mostra **"Por região · 5 regiões"** (1: "1 região") no lugar do preço; sem nenhuma região com preço, acrescenta " · a confirmar com a clínica".

**Folha da consulta** (`AppointmentSheet`, Agenda e Pedidos): na `<dl>` entra o item **"Regiões escolhidas"**, depois de Procedimento, só quando o procedimento cobra por região. O `<dd>` é uma lista (`ul role="list"`) de etiquetas na receita de peça interna (`--gw-icon-surface`, raio 8, 12 px 500 `--gw-ink`,
sem ícone), que quebram linha; nenhuma região: "Nenhuma região escolhida." **Sem preços e sem soma**, para os dois perfis (a folha da consulta nunca mostra dinheiro, 7.4). Não há mudança no `RequestCard`.

**Diálogo de valor recebido** (`IncomeDialog`, só proprietária). Quando a consulta tem regiões, antes do campo entra o bloco "Regiões escolhidas": `<dl>` com o nome da região à esquerda e o preço à direita (13 px, tabular, `formatMoney`; sem preço: "a confirmar"), filete e a linha **"Soma: R$ 0,00"** em 600.
O campo "Valor" nasce com **a soma** (modo `conclude`); a dica troca para **"Valor sugerido: a soma das regiões escolhidas."** Se alguma região escolhida não tem preço: `Notice warning` acima do botão **"Sem preço cadastrado: Nariz, Queixo. A soma não inclui essas regiões."** e o valor sugerido é a soma das que têm preço (se nenhuma tem, o campo nasce vazio, como hoje). No modo `correct`
(valor já informado), o campo mantém o valor informado e o bloco serve só de referência. Continua aceitando 0 e editando à mão. **[alinhar]** se o preço da região vale o do dia do pedido ou o de agora.

### 19.5 Anamnese: modelos (lista e editor, só proprietária)

**Dado de saúde.** A ficha preenchida é dado de saúde (CLAUDE.md, seção 9). O painel nunca guarda resposta no navegador (nada em `localStorage`, nada em cache do service worker), a API manda `Cache-Control: private, no-store`, e a frase do
`docs/anamnese-modelos.md` (113 caracteres) aparece onde a ficha é escrita e lida, **sempre a mesma**, vinda de um único lugar (`anamnesisContent.privacy`):
**"Estas respostas são informações de saúde. Ficam guardadas com acesso restrito e são usadas só para o atendimento."** Estilo discreto: linha de 12 px `--gw-muted` com `Lock` de 14 px, sem fundo e sem borda.

**Tipos e nomes na tela** (o código é o do `anamnese-modelos.md`):

| Código | Nome para a pessoa | Como aparece no formulário |
| --- | --- | --- |
| `SIM_NAO` | Sim ou Não | Segmento de dois (`ChoiceField`) |
| `SIM_NAO_DETALHE` | Sim ou Não, com detalhe | Segmento de dois; ao marcar "Sim", abaixo entra um campo curto com o **rótulo do detalhe** de cada pergunta ("Qual tratamento?", "A quê?") |
| `TEXTO_CURTO` | Resposta curta | `TextField` (até 200) |
| `TEXTO_LONGO` | Resposta longa | `TextAreaField` (até 1000, com contador) |
| `ESCOLHA_UNICA` | Escolher uma opção | Lista de opções com rádio |
| `MULTIPLA_ESCOLHA` | Escolher várias opções | Lista de opções com caixa de seleção |

Limites propostos (cabem nos modelos prontos: o maior texto de pergunta tem 98 caracteres e a maior opção 52): título do modelo até 80; pergunta até 200; opção até 80; rótulo do detalhe até 60; até 40 perguntas; até 15 opções por pergunta. **[alinhar]**

**Rota e permissão.** `/anamneses` (`routes.anamnesis`), permissão proposta **`anamnesis.templates`** (só proprietária, **[alinhar]**). Rotas filhas: `/anamneses/modelos/novo` e `/anamneses/modelos/:id`. Título da aba "Anamneses · Painel Brilhant Clinic".

#### Lista de modelos (`/anamneses`)

`h1` "Anamneses"; à direita (a partir de `lg`; embaixo do título antes disso) o botão `primary` **"Novo modelo"** (`Plus`). Duas seções, cada uma com `h2` e contagem:

1. **"Modelos prontos (2)"**. `Notice warning` fixo no topo da seção: **"Estes modelos são rascunhos para você revisar. Confira as perguntas antes de usar com pacientes."** (vem do aviso do próprio `anamnese-modelos.md`: enquanto não houver revisão, os dois ficam provisórios).
   Cartões na grade (16.1, `--gw-card-min: 20rem`), receita **linha**:

```
Odontologia                        [Provisório] [Em uso]
20 perguntas
[Ver perguntas]  [Duplicar]  [Imprimir em branco]  [Ocultar]
```

   Os dois prontos: **Odontologia (20 perguntas)** e **Harmonização facial (18 perguntas)**. Estados (chips da receita 0.10, E, ícone + texto + borda; nunca só cor): **Provisório** (`Hourglass`, borda `--status-pending` tracejada) enquanto a clínica não revisou; **Em uso** (`CircleCheck`, `--border-strong`);
   **Oculto** (`EyeOff`, `--border-strong` tracejada). "Provisório" só some quando o dado `provisional` deixar de ser verdadeiro **[alinhar]**. **"Usar"** acontece na consulta (19.6): um modelo "Em uso" aparece na escolha da ficha; "Ocultar" o tira de lá e o botão vira **"Mostrar"**. Os prontos não se editam nem se apagam: **"Ver perguntas"** abre o modelo em modo leitura (abaixo).
2. **"Meus modelos (N)"**. O mesmo cartão: título, "N perguntas · atualizado em 07/12", chip **Em uso** ou **Desativado** (`CircleX`, `--border-strong` tracejada) e os botões **"Editar"** (`secondary`, `Pencil`), **"Duplicar"** (`Copy`), **"Imprimir em branco"** (`Printer`), **"Desativar"** / **"Ativar"** (`ghost`; desativar não apaga e não mexe nas fichas). Não há "Excluir": as fichas já preenchidas dependem do modelo.
   Vazio: `ClipboardList` 24 px, **"Você ainda não criou modelos."**, apoio "Crie um do zero ou duplique um modelo pronto e ajuste.", `secondary` "Novo modelo".

Os botões repetem o verbo e levam o nome do modelo no rótulo falado ("Duplicar o modelo Odontologia"). Em 320 px os quatro botões do cartão quebram em duas linhas (cada um com 44 px de altura); nada é cortado. **Duplicar** cria "Cópia de Odontologia" e leva direto ao editor da cópia, com `Notice success` "Cópia criada. Edite as perguntas à vontade." Carregando: três esqueletos de cartão. Erro: `Notice error` "Não foi possível carregar os modelos." + "Tentar novamente". Sem conexão: os botões que gravam ficam desabilitados, o motivo está na faixa global.

#### Editor do modelo (`/anamneses/modelos/novo`, `/anamneses/modelos/:id`)

Página inteira, não folha: um modelo tem até 40 perguntas. Coluna de até 44 rem dentro do vidro principal. De cima para baixo:

- `ghost` **"Voltar aos modelos"** (`ArrowLeft`), `PageHeading` ("Novo modelo" ou "Editar modelo").
- Editando um modelo que já tem fichas: `Notice info` fixo **"Mudar as perguntas vale para as próximas fichas. As fichas já preenchidas ficam como estão."** **[alinhar]** (a ficha precisa guardar uma cópia das perguntas).
- `TextField` **"Título do modelo"** (obrigatório, até 80), dica "É o nome que aparece na lista e no topo da ficha impressa."
- `h2` **"Perguntas (20)"**; lista `<ol>` de perguntas; botão `secondary` **"Adicionar pergunta"** (`Plus`) no fim da lista; depois, `primary` **"Salvar modelo"** (busy "Salvando…") e `secondary` "Cancelar". Não há barra colada: a partir de 701 px o dock já flutua embaixo (0.9), e uma segunda barra brigaria com ele.

**Cada pergunta é um bloco recolhível** (receita **linha**, `--gw-panel-pad`), todos **recolhidos ao abrir um modelo existente** (20 blocos abertos seriam 5 000 px de rolagem) e **aberto** o da pergunta recém-criada. O cabeçalho do bloco tem o botão do título (`aria-expanded`, `aria-controls`, `ChevronDown`
que gira 180° sem transição) com **"Pergunta 3"** em 12 px `--gw-muted`, o texto da pergunta em 13 px 600 (quebra linha, nunca é cortado) e, embaixo, "Resposta curta · obrigatória" em 12 px `--gw-muted`; e os três botões `icon` de 44 px: **Subir**
(`ChevronUp`), **Descer** (`ChevronDown`) e **Excluir** (`Trash2`, `alert`). Abaixo de 30 rem o cabeçalho quebra em duas linhas: o título em cima, os três botões embaixo à direita.

Dentro do bloco aberto:

| Campo | Componente | Regras |
| --- | --- | --- |
| Texto da pergunta | `TextAreaField` (200) | Obrigatório. Erro "Escreva a pergunta." |
| Tipo de resposta | `SelectField` com os seis nomes da tabela acima | Trocar o tipo mantém o texto; as opções somem se o tipo novo não as usa (se havia opções preenchidas, antes um `ConfirmDialog`: "Trocar o tipo apaga as opções desta pergunta?") |
| Texto do detalhe | `TextField` (60), **só em "Sim ou Não, com detalhe"** | Obrigatório. Dica "Aparece quando a resposta for Sim. Por exemplo: Qual tratamento?" |
| Opções | **Só em "Escolher uma opção" e "Escolher várias opções"**: uma lista de `TextField` "Opção 1", "Opção 2"... (80), cada uma com botão `icon` "Remover opção N" (`X`) e, no fim, `ghost` "Adicionar opção" (`Plus`) | Mínimo 2 opções preenchidas. Erro "Escreva pelo menos duas opções." Repetida: "Esta opção já existe." |
| Opção exclusiva (só em "várias") | `CheckboxField` pequeno sob cada opção: "Se marcar esta, as outras desmarcam" | Para "Nenhuma", "Não se aplica" e "Ainda não sei" dos modelos prontos. **[alinhar]**: o `anamnese-modelos.md` não traz o campo; sem ele, a ficha aceita "Diabetes" e "Nenhuma" juntas |
| Mostrar esta pergunta | `SelectField`, **só da 2ª pergunta em diante, se a anterior for do tipo "uma opção", "várias opções" ou "Sim ou Não"** | Opções: **"Sempre"** (padrão); para cada opção da pergunta anterior, **"Só se marcarem «Outra»"**; para Sim ou Não, **"Só se a anterior for Sim"**. É o que faz a pergunta 3 dos dois modelos ("Se marcou "Outra", qual condição?") aparecer só depois de marcar "Outra" na 2. **[alinhar]**: a regra precisa existir no dado (por exemplo `showWhen: { option }`) e nos dois modelos prontos; hoje o JSON do seed não a traz |
| Resposta obrigatória | `CheckboxField` | Marcada por padrão (nos modelos prontos a maioria é obrigatória) |

Se a pergunta anterior muda de tipo, perde a opção usada ou a pergunta é movida, o campo "Mostrar esta pergunta" volta a "Sempre" e um `<output>` (polite) diz **"A pergunta 3 voltou a aparecer sempre."**

**Reordenar sem mouse.** Subir e Descer são botões. O foco **acompanha a pergunta movida** (continua no mesmo botão, que agora está na nova posição) e o `<output>` anuncia **"Pergunta movida para a posição 2 de 20."** O "Subir" da primeira e o "Descer" da última usam `aria-disabled="true"` com aparência de desabilitado,
**sem `disabled`** (para o foco não se perder quando a pergunta chega ao topo). **Arrastar não entra nesta etapa:** com 20 perguntas os botões bastam, e arrastar exigiria alternativa para teclado, rolagem automática e `pointer events`. Fica como melhoria opcional. Os números ("Pergunta 3") fazem parte do dado, porque é uma sequência; não são decoração.

**Excluir pergunta.** `ConfirmDialog` **`hard`**: título "Excluir a pergunta 3?", texto **"Ela sai do modelo. As fichas já preenchidas não mudam."**, confirmar `alert` "Excluir pergunta", seguro "Voltar". Depois, `<output>`: "Pergunta excluída. Agora são 19." e o foco vai ao botão do título da pergunta que ocupou o lugar (ou da anterior, se era a última; ou a "Adicionar pergunta", se não sobrou nenhuma).
**Adicionar** acrescenta ao fim, abre o bloco, leva o foco ao "Texto da pergunta" e anuncia "Pergunta 21 adicionada."

**Validação ao salvar:** `Notice error` no topo **"Corrija N campos antes de salvar."**, o foco vai para o primeiro campo com erro e **o bloco da pergunta com erro abre sozinho** (um bloco recolhido nunca esconde um erro). Nenhuma pergunta: "Adicione pelo menos uma pergunta."
**Sair com mudanças:** `useBlocker` + `ConfirmDialog` **`hard`** "Sair sem salvar?" / "As mudanças deste modelo serão perdidas." / seguro "Continuar editando", destrutivo "Sair sem salvar".

**Modelo pronto em modo leitura** (`/anamneses/modelos/:id` de um pronto): nada de campos. Os mesmos blocos recolhíveis mostram, abertos, o texto, o tipo, as opções, o detalhe, a condição e "obrigatória" como `<dl>` (texto, não controles); sem Subir, Descer, Excluir nem Adicionar. No topo, `Notice info` "Modelo pronto: não dá para mudar. Duplique para editar.",
`primary` **"Duplicar para editar"** e `secondary` "Imprimir em branco".

| Estado | Comportamento |
| --- | --- |
| Carregando | Título e três blocos de esqueleto |
| Erro de carga | `Notice error` "Não foi possível carregar o modelo." + "Tentar novamente" |
| 404 | Volta à lista com `Notice warning` "Este modelo já não existe." |
| Salvando | Botão ocupado; os campos continuam editáveis (nada se perde se a chamada falhar) |
| Sucesso | Volta à lista com `Notice success` "Modelo salvo." |
| Erro do servidor | `Notice error` no topo, o formulário continua |
| Sem conexão | "Salvar modelo" desabilitado com o motivo escrito: "Sem conexão. Volte a ficar online para salvar." |

### 19.6 Anamnese: preencher, ver e editar a ficha

**Quem faz o quê.** Preencher: `anamnesis.fill`. Ver e imprimir: `anamnesis.view`. A proprietária tem as duas. A recepção só se a proprietária ligar (19.2). **[alinhar]**

**Entrada: um bloco na folha da consulta** (`AppointmentSheet`), depois da `<dl>` e antes das ações, **só** para consulta **confirmada, realizada ou com falta** (pedido ainda não confirmado, recusado ou cancelado não tem paciente presente) e para quem tem `anamnesis.view` ou `anamnesis.fill`.
`h3` "Anamnese" com `ClipboardList` de 16 px, a frase de privacidade (acima) em 12 px, e:

- **Sem ficha deste paciente:** "Nenhuma anamnese preenchida." e `secondary` **"Preencher anamnese"** (`NotebookPen`; só com `fill`).
- **Com fichas** (do mesmo paciente, de qualquer consulta; **[alinhar]** como o paciente é identificado): uma linha por ficha, "Odontologia · 07/12/2026" e dois `ghost`, **"Abrir"** e **"Imprimir"** (`Printer`); depois, `secondary` "Preencher outra anamnese" se tiver `fill`.
- Quem só tem `fill` sem `view` não existe (a dependência de 19.2).

**"Preencher anamnese" fecha a folha e abre a página** `/anamneses/ficha/nova?consulta=<id>`. Página própria porque o formulário é longo (20 perguntas), o paciente está ali e precisa de espaço para tocar e digitar; uma folha de 90svh em cima de outra folha seria apertada. O voltar do navegador devolve à agenda com a folha aberta (`?consulta=`).

**Página de preencher** (`AnamnesisFillPage`), em dois passos na mesma rota:

1. **Escolher o modelo.** `h1` "Anamnese", linha pequena "Maria Silva · Facetas, 07/12 às 09:00" (nome, procedimento e horário da consulta). `fieldset` com `legend` **"Modelo da anamnese"** e um cartão-rádio por modelo "Em uso" (prontos e meus; desativados e ocultos não aparecem): título 14 px 600, "20 perguntas", chip "Provisório" nos prontos ainda provisórios.
   Marcado: borda de 2 px `--accent` e `Check`. Botão `primary` **"Começar"** (sem modelo marcado: erro "Escolha um modelo."). Nenhum modelo em uso: `ClipboardList` + "Nenhum modelo disponível. A proprietária precisa deixar um modelo em uso." Um `ghost` "Imprimir em branco" (`Printer`) leva a 19.7, para quem quer a folha em papel.
2. **Responder.** `h1` com o título do modelo ("Odontologia"), a linha do paciente, a frase de privacidade e o `ghost` "Trocar modelo" (se já digitou algo, `ConfirmDialog` "Trocar o modelo apaga as respostas digitadas?"). Abaixo, uma linha de apoio: **"As perguntas sem "(opcional)" precisam de resposta."**

**As perguntas** ficam num único painel (não um cartão por pergunta), separadas por filete `--gw-line`, coluna de até 40 rem, 24 px de respiro vertical. Cada pergunta é um `fieldset` (ou um campo com rótulo) cujo texto é a `legend`/rótulo, em 14 px 600, **"1. Está em tratamento médico no momento?"**; as **não obrigatórias** levam "(opcional)" em 12 px `--gw-muted` no fim (marca-se a minoria: nos modelos prontos 13 de 20 (Odontologia) e 14 de 18 (Harmonização) são obrigatórias, e o painel já usa "Opcional" nas dicas).

- `SIM_NAO` e `SIM_NAO_DETALHE`: `ChoiceField` com "Sim" e "Não" (segmentos de 44 px, `Check` no marcado). Com "Sim" em `SIM_NAO_DETALHE`, **logo abaixo** entra o `TextField` cujo rótulo é o `detailLabel` da pergunta (200), opcional.
- `TEXTO_CURTO`: `TextField`. `TEXTO_LONGO`: `TextAreaField` com contador.
- `ESCOLHA_UNICA` e `MULTIPLA_ESCOLHA`: **`OptionListField`** (novo, 19.11): `fieldset`, uma linha de **44 px** por opção (`--gw-search`, raio `--gw-radius-sm`, padding 8 x 12) com o controle nativo de 24 px (`accent-color: var(--gw-brand)`) e o texto, que quebra linha; marcado = borda de 2 px `--accent` além do controle marcado (nunca só cor).
  Coluna única em todas as larguras (a leitura segue a ordem da impressão).
- **Pergunta condicional** (a 3 dos dois modelos): fica **escondida** até a opção ser marcada. Ao marcar "Outra", a pergunta "Se marcou "Outra", qual condição?" aparece **logo abaixo** da 2, sem animação, e um `<output>` (polite) diz **"Nova pergunta abaixo: Se marcou "Outra", qual condição?"**; o foco **fica** na caixa que a pessoa marcou. Se desmarcar, ela some e a resposta digitada **não é enviada** (continua na memória da página até ela religar). Pergunta escondida nunca é obrigatória.
- **Exclusiva** ("Nenhuma", "Não se aplica"): marcar uma desmarca as outras e vice-versa, com `<output>` "As outras opções foram desmarcadas." **[alinhar]**

**Rodapé do formulário** (no fim da página, **não colado**: a partir de 701 px o dock já flutua embaixo): texto "Obrigatórias respondidas: 9 de 14" (12 px `--gw-muted`, sem `aria-live`; atualiza ao parar de digitar), `primary` **"Salvar anamnese"** (busy "Salvando…") e `secondary` "Cancelar".
**Ao salvar com pendência:** `Notice error` no topo **"Responda as perguntas obrigatórias: faltam 3."**, foco na primeira sem resposta, e em cada uma, embaixo, "Responda esta pergunta." (12 px 500 `--alert`, ícone `TriangleAlert`, `aria-invalid` e `aria-describedby`; borda de 2 px `--alert` nos campos de texto).
**Sair com respostas digitadas:** `useBlocker` + `ConfirmDialog` **`hard`** "Sair sem salvar?" / "As respostas digitadas serão perdidas." / "Continuar preenchendo" (seguro, principal) e "Sair sem salvar" (`alert`).

| Estado | Comportamento |
| --- | --- |
| Carregando modelos | Esqueleto de dois cartões-rádio |
| Erro | `Notice error` "Não foi possível carregar os modelos." + "Tentar novamente" |
| Sem conexão | "Salvar anamnese" desabilitado, motivo escrito: "Sem conexão. As respostas continuam aqui; salve quando a conexão voltar." As respostas ficam só na memória da página |
| Sessão terminou | O painel já leva ao login; **as respostas digitadas se perdem** (nada é guardado no aparelho por ser dado de saúde). Vale registrar no documento de segurança, não na tela |
| 403 | Bloco "sem permissão" de 6.16 |
| 409 (a consulta mudou) | `Notice warning` "Esta consulta foi atualizada por outra pessoa. Confira e salve de novo." |
| Sucesso | Vai a `/anamneses/ficha/<id>` com `Notice success` "Anamnese salva." (passado por estado de rota e anunciado) |

**Ver a ficha** (`/anamneses/ficha/:id`, `anamnesis.view`). `h1` "Anamnese · Odontologia", linha "Maria Silva · preenchida em 07/12/2026 por Brunna Emanuelly", a frase de privacidade e, num painel, a lista de perguntas e respostas (`<dl>`: pergunta em 13 px 600, resposta embaixo em 13 px;
"Sim" com o detalhe como "Sim: Dipirona"; várias opções em lista; sem resposta: "Não respondida" em `--gw-muted`; pergunta condicional escondida não aparece). Botões: `secondary` **"Imprimir"** (`Printer`) e, com `fill`, `secondary` **"Editar"** (`Pencil`); `ghost` "Voltar".
**Editar** (`/anamneses/ficha/:id/editar`, `anamnesis.fill`) é o mesmo formulário de preencher, já respondido, sem o passo do modelo, com "Salvar alterações" e "Cancelar"; ao salvar, volta à ficha com "Anamnese atualizada." Quem editou e quando entram na auditoria (não é tela nova).

### 19.7 Anamnese: impressão A4 (em branco e preenchida)

**Decisão: rota própria, sem a casca do painel.** A impressão sai de uma rota que mostra só a folha, com uma barra de ferramentas que não imprime, em vez de `@media print` sobre a página do painel: o painel tem vidro, fundo dourado, trilho, dock e `<dialog>` (que imprime "flutuando"); esconder tudo isso peça por peça é frágil e, no tema escuro,
a impressão sairia com a cor errada. Na rota própria **a tela mostra exatamente o que sai no papel** (a pessoa confere antes). A rota não abre a caixa de impressão sozinha: a pessoa aperta **"Imprimir"** (`window.print()`).

| Rota | O que imprime | Permissão |
| --- | --- | --- |
| `/anamneses/modelos/:id/imprimir` | A folha **em branco** do modelo | `anamnesis.view` (alinhado com `painel-administrativo.md` 17.5 em 2026-12-07: quem preenche também vê, e o papel em branco não tem dado de saúde) |
| `/anamneses/ficha/:id/imprimir` | A folha **preenchida** | `anamnesis.view` |

As duas ficam **fora do `AdminLayout`**, dentro de `RequireStaff` e `RequirePermission` (como a tela de erro de rota: só o fundo). Pontos de entrada: "Imprimir em branco" nos cartões de modelo e no passo 1 de preencher; "Imprimir" na ficha e na linha de ficha da folha da consulta.

**Tela (a pré-visualização).** Barra de ferramentas (não imprime): `ghost` "Voltar" (`ArrowLeft`), `primary` **"Imprimir"** (`Printer`), e a dica "Para salvar em PDF, escolha "Salvar como PDF" na janela de impressão." Abaixo, a **folha**: fundo branco do papel (`background: Canvas` com `color-scheme: light` no próprio elemento, para ser branca também no tema escuro, como o papel de verdade),
largura `min(210mm, 100%)`, padding `var(--space-4)` em tela estreita e `16mm` a partir de `48rem`, sombra `--shadow-sm`. O texto do papel usa as **primitivas** (`--color-espresso-900` no texto, `--color-mocha` no apoio e nas linhas), **nunca** os `--gw-*`, que mudam com o tema. Contraste medido: `--color-espresso-900` sobre branco **18,5 : 1**; `--color-mocha` sobre branco **8,9 : 1**.
O `<title>` do documento vira "Anamnese · Odontologia · 07-12-2026" (é o nome sugerido do PDF), **sem o nome do paciente**, e volta ao normal ao sair; a versão em branco usa "Anamnese em branco · Odontologia". Critério bloqueante (`painel-administrativo.md` 17.5, revisão de segurança de 2026-12-07): o navegador guarda o título no histórico, e o computador da recepção pode ser compartilhado. O nome continua no cabeçalho do papel; quem salva o PDF renomeia o arquivo, se quiser.

**A folha** (`AnamnesisPaper`). Estrutura: **uma `<table role="presentation">` com `<thead>`, `<tbody>` e `<tfoot>`**. Motivo, **verificado** (ver abaixo): só a tabela de verdade repete cabeçalho e rodapé em cada página; `display: table-header-group` num `div` não repetiu.
Conteúdo do `<thead>` (repete em todas as páginas, cerca de 18 mm):

```
[emblema 10 mm]  Brilhant Clinic                     Paciente  ____________________
                 Anamnese: Odontologia               Data      ____________________
─────────────────────────────────────────────────────────────────────────────────
```

- Emblema (`assets/brand/emblem.webp`, `alt=""`) no canto superior esquerdo; "Brilhant Clinic" em 13 pt 600; o título do modelo em 10,5 pt, em `h1`. À direita, **Paciente** e **Data**: na folha preenchida, o nome e a data da ficha (dd/mm/aaaa); **em branco, uma linha para escrever** (borda inferior de 0,3 mm).
- **Pendente da clínica** (`anamnese-modelos.md`, ponto 7): CRO e outras identificações no cabeçalho, e se a ficha terá termo de ciência. **Nada disso foi inventado**: o cabeçalho só tem o nome "Brilhant Clinic", e acima das assinaturas não há texto de declaração. Os lugares existem (`.paper__identity` e `.paper__consent`, vazios e sem altura) para entrar quando a clínica informar.
- `<tbody>`: a lista de perguntas (`<ol>`) e as assinaturas. `<tfoot>`: uma linha de 9 pt `--color-mocha`, "Brilhant Clinic · Anamnese: Odontologia"; na ficha preenchida acrescenta " · Contém informações de saúde. Guarde com cuidado."

**Página.** `@page { size: A4 portrait; margin: 14mm 16mm 18mm; @bottom-right { content: "Página " counter(page) " de " counter(pages); font-size: 9pt; } }`. **Verificado** no Edge 158 (Chromium): sai "Página 1 de 3". Firefox e Safari ignoram a caixa de margem e ficam sem o número; o `<tfoot>` continua.
`@page` fica **fora das camadas** (um `print.css` do componente, no fim): é regra de página e não pertence à cascata de elementos. A caixa de margem não lê `var()` de elemento, por isso não leva cor (sai na cor padrão do papel, preto, a 9 pt). **Não verificado:** `@page` dentro de `@layer` (se funcionar, pode ir para a camada). O resto do CSS de impressão entra em `@layer components`, dentro de `@media print`.

**Regras de economia e de quebra:**

- **Nada de fundo, sombra ou gradiente.** `html, body { background: none }` em `@media print` (o `body` do painel pinta `--surface`; quem ligar "Gráficos de fundo" imprimiria o champagne). Só bordas de 0,3 mm e texto. O emblema é o único colorido.
- Tipografia em pt: corpo 10,5 pt / 1,4; pergunta 10,5 pt 600; apoio 9 pt (nunca abaixo de 9 pt); título do modelo 10,5 pt; "Brilhant Clinic" 13 pt. Fonte `--gw-font`.
- **Cada pergunta não se parte entre páginas:** `.q { break-inside: avoid; margin-block: 0 4.5mm }`, `.q__label { break-after: avoid }`, cada opção `break-inside: avoid`. Exceção: **resposta longa já preenchida** (`.answer--long { break-inside: auto; orphans: 3; widows: 3 }`), porque um texto de 1000 caracteres pode ser maior que o espaço que sobra na página.
- O **bloco de assinaturas** (`.sign`, duas colunas com 14 mm de vão, `break-inside: avoid`, 16 mm de espaço para assinar acima da linha) fica **inteiro** e, se couber, junto da última pergunta (`break-before: avoid`). Linhas de 0,3 mm `--color-espresso-900`; embaixo, 9 pt: **"Assinatura do paciente"** e **"Assinatura da profissional"** (na preenchida, o nome da profissional da consulta embaixo; sem registro profissional, que não foi informado para este documento).

**Como cada tipo sai no papel:**

| Tipo | Em branco | Preenchida |
| --- | --- | --- |
| `SIM_NAO` | Caixa "Sim" e caixa "Não" (3,6 mm, borda 0,3 mm) | A marcada leva um **X** dentro da caixa **e** o texto em 600; a outra fica vazia |
| `SIM_NAO_DETALHE` | As duas caixas e, embaixo, o `detailLabel` ("Qual tratamento?") seguido de uma linha para escrever | Idem; se "Sim", o rótulo e a resposta digitada sobre a linha; se "Não", o rótulo não aparece |
| `TEXTO_CURTO` | Uma linha (borda inferior, 8 mm de altura) | A resposta sobre a linha |
| `TEXTO_LONGO` | Três linhas de 8 mm | O texto (`white-space: pre-wrap`), com filete à esquerda de 0,5 mm |
| `ESCOLHA_UNICA` | Opções com **círculo** vazio, em **2 colunas** (`columns: 2; column-gap: 8mm`) | O círculo marcado leva **X** e a opção em 600 |
| `MULTIPLA_ESCOLHA` | Opções com **caixa** vazia, em 2 colunas | Caixas marcadas com **X** e a opção em 600 |
| Pergunta opcional sem resposta | n/d | "Não respondida" em 9 pt `--color-mocha` |
| Pergunta condicional | **Sempre impressa** (o próprio texto diz "Se marcou "Outra"…") | **Só se a condição foi cumprida**; escondida na tela, não sai |

A marca é um **X** de texto, não um fundo: fundo e `box-shadow` somem com "Gráficos de fundo" desligado, o X imprime sempre e se lê em qualquer impressora em preto e branco.

**Acessibilidade e movimento.** A folha é HTML semântico: `h1` do modelo, `ol` de perguntas, `ul` de opções; as caixas desenhadas são `aria-hidden` e o estado vai em texto oculto ("marcada" ou "não marcada"). Sem animação na rota. A barra de ferramentas leva `display: none` em impressão. `forced-colors`: a folha continua `Canvas`/`CanvasText`, bordas `CanvasText`.

**Verificado em 2026-12-07** (Edge 158, PDF gerado por linha de comando, protótipo fora do repositório com este CSS e as 20 perguntas do modelo Odontologia **em branco**, texto de `docs/anamnese-modelos.md`): 3 páginas A4; cabeçalho e rodapé repetem nas três com a tabela de verdade (e **não** repetem com `display: table-header-group`); "Página X de 3" sai; nenhuma pergunta se parte; as perguntas 18 e 19 não se separam do título;
o bloco de assinaturas ficou inteiro na terceira página; as opções em duas colunas quebram direito (a mais longa tem 52 caracteres). **Não verificado:** a versão preenchida, a pré-visualização em tela, o tema escuro, Firefox e Safari, impressora real e a rota dentro do React.
Ponto de atenção: o modelo de Odontologia **em branco ocupa 3 páginas** com estas margens (a terceira só leva as perguntas 19 e 20 e as assinaturas). Se a clínica preferir 2 páginas, o ajuste é reduzir as linhas de resposta longa de 8 mm para 7 mm e o espaço entre perguntas de 4,5 para 3,5 mm; não foi feito para não apertar a escrita à mão.

### 19.8 Navegação

| Item | Decisão |
| --- | --- |
| Nome, rota, permissão | **Anamneses**, `/anamneses`, `anamnesis.templates` (só proprietária) **[alinhar]**. A recepção que recebeu `view` ou `fill` **não vê item de menu**: chega às fichas pela folha da consulta (19.6). Por isso "só aparece para quem tem permissão" é verdade: o item é da proprietária, e a recepção usa a anamnese dentro da consulta |
| Ícone | `ClipboardList` (neutro e claro; `ClipboardPen` já é do selo "Por fora" e `FileHeart` pareceria promessa clínica). `navigationIcons.anamnesis = ClipboardList`, traço e tamanho como os outros |
| Grupo e posição | **Grupo 2** (o da proprietária), **depois de Equipe e antes de Configurações**: Vendas, Financeiro, Equipe, **Anamneses**, Configurações, Auditoria |
| Sem `tab` | Fica fora do dock e da barra do celular (a grade de 5 colunas não aceita uma sexta). Aparece no **trilho** (≥ 1051 px) e na folha **"Mais"** (até 1050 px), como Vendas e Financeiro |
| Trilho | A proprietária passa a ter 12 itens: 12 x 44 + 11 x 6 + 16 = **610 px** (eram 560); cabe em 1051 x 650 com folga de 8 px e, abaixo disso, já rola por dentro (`max-height: calc(100svh - 32px)`, 0.9) |
| "Mais" | A proprietária passa a ter 9 linhas de 52 px (468 px) mais "Sair"; a folha de 90svh rola por dentro |
| `destinations` | `{ id: 'anamnesis', label: 'Anamneses', to: routes.anamnesis, permission: 'anamnesis.templates', group: 2 }` entre `team` e `settings`; `routes.anamnesis = '/anamneses'` |
| Rotas | As 8 rotas de 19.5 a 19.7. Só a lista tem item de menu. O teste de matriz de rotas (`routes.test.jsx`, `SPEC`) ganha as 8, cada uma com a permissão dela |
| Item atual | `aria-current="page"` em `/anamneses` e em qualquer rota sob `/anamneses/modelos`; as fichas e a impressão não passam pelo trilho |

### 19.9 Acessibilidade, movimento e temas (vale para tudo acima)

- **Teclado:** tudo se faz sem mouse. Interruptor: Espaço. Subir e Descer: Enter ou Espaço, e o foco acompanha. Blocos recolhíveis: Enter ou Espaço no botão do título. Diálogos: Esc fecha (menos ocupado).
- **Foco sempre visível:** anel de 2 px `--focus-ring` (0.10); dentro de peça que corta o anel, `outline-offset: -2px`. **Alvos de 44 px ou mais**, inclusive o interruptor (a linha inteira é o alvo), os botões `icon` de Subir, Descer e Excluir, e as linhas de opção.
- **Estado nunca só por cor:** interruptor (posição, `Check`, palavra), chips (ícone, texto, borda contínua ou tracejada), opção marcada (controle nativo mais borda de 2 px), erro (ícone e texto), X na impressão.
- **Anúncios** (`<output>` polite): pergunta que aparece, pergunta movida, excluída ou adicionada, dependência de permissão, opções exclusivas. Erro de envio: o `role="alert"` do `Notice error`.
- **Movimento:** nada de animação nova; o polegar do interruptor usa 0,22 s e **desliga** com `prefers-reduced-motion: reduce`; o `ChevronDown` do bloco recolhível gira sem transição.
- **Temas claro e escuro:** os componentes leem só `--gw-*` e os nomes semânticos (o escuro já os troca). Medido: polegar sobre o acento, 5,5 : 1 no claro e 6,7 : 1 no escuro; acento contra o fundo da folha, 5,5 : 1 (claro) e 6,2 : 1 (escuro). A **folha de impressão** é a exceção de propósito: sempre clara, com as primitivas.
- **`prefers-contrast: more` e `forced-colors`:** as bordas dos interruptores e das opções passam a `--gw-ink` e `ButtonText`; os chips ganham borda de 2 px (0.10, E).
- **Privacidade e cache:** sem `localStorage` nem cache do service worker para resposta de anamnese; a rota de impressão não é guardada; o título do PDF **não** leva o nome do paciente (alinhado com `painel-administrativo.md` 17.5: o título vai para o histórico do navegador de um computador que pode ser compartilhado).

### 19.10 Onde ficam os textos

Todos os textos desta seção vão para `admin/src/content/`, nenhum dentro do JSX. Arquivos novos: `permissions.js` (19.2) e `anamnesis.js` (19.5 a 19.7). Chaves novas em arquivos que já existem: `team.js` (botão "Permissões", linha "5 de 8", avisos de sucesso), `finance.js` (seção "Gastos fixos", folha, chips, filtro, dica do lançamento), `sales.js` (as duas linhas do cartão de Gastos e as colunas "Fixo" e "Variável"),
`settings.js` (interruptor mestre, regiões, "Por região · 5 regiões") e `agenda.js`/`finance.js` (`detailContent.fields.regions` "Regiões escolhidas", bloco de regiões e soma no diálogo de valor), `navigation.js` (o destino). Os 11 nomes das regiões e os 6 nomes de tipo são listas dentro dos arquivos de conteúdo, na ordem de 19.4 e 19.5. A frase de privacidade de 113 caracteres é **uma** chave (`anamnesisContent.privacy`) usada
no formulário, na ficha e no bloco da folha da consulta.

### 19.11 Mapa de arquivos (para o frontend-developer)

**Ordem sugerida.** (1) Máscaras e `SwitchField` (sem eles nada do resto fecha). (2) Permissões na Equipe. (3) Gastos fixos e chip nos lançamentos, depois o cartão de Vendas. (4) Regiões do rosto (Configurações, folha da consulta, diálogo de valor). (5) Navegação e rotas da anamnese. (6) Lista e editor de modelos. (7) Preencher, ver e editar a ficha. (8) Impressão. Cada passo roda `npm run lint`, `npm run build` e `npm test` em `admin/`.

| Arquivo | O que fazer |
| --- | --- |
| `styles/tokens.css` | `--gw-toggle-w: 52px`, `--gw-toggle-h: 32px`, `--gw-toggle-thumb: 24px`, `--gw-toggle-pad: 4px` junto dos `--gw-switch-*`. Nenhuma cor nova |
| `utils/inputMask.js` + teste | `dayOfMonthMask` (só dígitos, até 2) e `monthMask` (até 6 dígitos, `MM/AAAA`), no formato `{ max, isKept, strip, format }`; casos: digitar `122026` mostra `12/2026`, apagar com Backspace no `/`, colar `12/2026` e `12 2026` |
| `components/SwitchField/` (novo) | 19.1. Teste: Espaço liga e desliga, nome e estado lidos (`getByRole('switch', { name })`), palavra do estado, `disabled` com a dica, `register` do React Hook Form |
| `components/OptionListField/` (novo) | Lista de opções com rádio ou caixa, linhas de 44 px (19.6). Props: `legend`, `options`, `multiple`, `value`, `onChange`, `error`, `optional`. Teste: setas no rádio, múltiplas, exclusiva |
| `components/ChoiceField/ChoiceField.css` | Com 4 opções, abaixo de 48 rem, duas colunas por duas linhas e quebra de texto no segmento (19.3) |
| `components/StaffCard/StaffCard.jsx` + `.css` | Botão "Permissões" antes dos outros; linha "5 de 8 permissões ligadas" |
| `components/PermissionsSheet/` (novo) + `utils/permissionsSchema.js` | A folha de 19.2 (grupos, dependência, bloco "Fica só com você", `CodeField`, `Sheet` sem `focusFirstField`); `onSaved` e `onGone` como `ServiceForm` |
| `pages/Team/TeamPage.jsx` | Abrir a folha, aviso de sucesso, devolver o foco ao botão "Permissões" |
| `components/FixedExpenseForm/` (novo) + `utils/financeSchemas.js` | 19.3; zod: dia 1 a 31, mês `MM/AAAA` válido, fim não antes do início |
| `components/FixedExpensesList/` (novo) | Cartões `card-grid` com Editar e Encerrar; vazio, carregando, erro |
| `components/KindChip/KindChip.jsx` + `.css` | Prop `recurring`: "Gasto fixo" (`Repeat`) e "Gasto variável" |
| `components/EntriesList/EntriesList.jsx` + `.css` | Chip novo, linha "Entrou sozinho · todo dia 5", só "Editar gasto fixo" no gasto fixo, coluna Tipo 9,5 rem |
| `components/EntryForm/EntryForm.jsx` | Dica de 12 px quando Tipo = Gasto |
| `pages/Finance/FinancePage.jsx` + `.css` | Seção "Gastos fixos" (recurso `fixed` próprio), filtro de quatro opções, `ConfirmDialog` de encerrar, folha do fixo (carga preguiçosa como `EntryForm`: `lazyDialogs.js`) |
| `components/IndicatorCard/IndicatorCard.jsx` + `.css` | Prop `breakdown` (`dl` de duas linhas, marcas cheia e hachurada) |
| `pages/Sales/SalesPage.jsx`, `components/CategoryExpenseChart/` | Cartão de Gastos com `breakdown`; colunas "Fixo" e "Variável" na tabela do gráfico 4 |
| `components/ServiceForm/ServiceForm.jsx` + `.css` | Interruptor mestre, lista de 11 regiões, `MoneyField` por região, botão salvar colado (`position: sticky`) |
| `components/ServicesList/ServicesList.jsx` | "Por região · N regiões" |
| `components/AppointmentSheet/AppointmentSheet.jsx` + `.css` | Item "Regiões escolhidas" na `<dl>`; **bloco "Anamnese"** (19.6); sem preço |
| `components/IncomeDialog/IncomeDialog.jsx` + `.css` | Bloco de regiões, soma, valor sugerido, aviso de região sem preço |
| `content/navigation.js`, `layouts/navigationIcons.js` | Destino `anamnesis`, ícone `ClipboardList`, `routes.anamnesis` (19.8) |
| `routes/routeConfig.jsx` + `routes.test.jsx` | As 8 rotas, as duas de impressão **fora** do `AdminLayout` |
| `pages/Anamnesis/AnamnesisPage.jsx` + `.css` (novos) | Lista de modelos (19.5) |
| `components/TemplateCard/`, `components/TemplateStateChip/` (novos) | Cartão de modelo e chip |
| `pages/Anamnesis/TemplateEditorPage.jsx` + `components/QuestionBlock/` (novos) | Editor, bloco recolhível, reordenar com foco acompanhando, `useBlocker` |
| `pages/Anamnesis/FillPage.jsx`, `ViewPage.jsx`, `components/AnamnesisForm/`, `components/AnamnesisAnswers/` (novos) | 19.6; `AnamnesisForm` serve a preencher e a editar |
| `pages/Anamnesis/PrintPage.jsx` + `components/AnamnesisPaper/AnamnesisPaper.jsx` + `.css` + `print.css` (novos) | 19.7; `@page` em `print.css` fora das camadas |
| `services/anamnesisApi.js`, `utils/anamnesisSchemas.js` (novos) | Chamadas e zod; **nunca** guardar resposta fora da memória da página |
| `content/permissions.js`, `content/anamnesis.js` (novos) e as chaves de 19.10 | Textos |
| Testes | Cada componente novo; `AppointmentSheet.test.jsx`, `IncomeDialog.test.jsx`, `TeamPage.test.jsx`, `FinancePage.test.jsx`, `SettingsPage.test.jsx`, `routes.test.jsx` e a matriz de permissões acompanham; `lightTheme.test.js` e `layers.test.js` continuam verdes (o CSS novo está em camadas; `print.css` com `@page` é a exceção documentada) |

### 19.12 Verificação

**Feito**

- Leitura de `design-painel-administrativo.md` (seções 0, 7.3 a 7.14, 14.3, 14.4, 14.11, 17.12 e 18), de `staff.permissions.js`, de `navigation.js`, `navigationIcons.js`, `Sheet`, `ModalDialog`, `ConfirmDialog`, `ChoiceField`, `CheckboxField`, `MoneyField`, `SelectField`, `StaffCard`, `ServiceForm`, `ServicesList`, `SettingsPage`, `FinancePage`, `EntriesList`, `EntryForm`, `IncomeDialog`, `AppointmentSheet`, `IndicatorCard`, `KindChip`, `inputMask.js` e `tokens.css`; e de `docs/anamnese-modelos.md`.
- **Contraste por conta** (Node): polegar do interruptor sobre o acento, 5,5 : 1 no claro e 6,7 : 1 no escuro; borda de 2 px do interruptor desligado, 4,9 : 1 sobre o marfim; texto do papel, 18,5 : 1 (tinta) e 8,9 : 1 (mocha) sobre branco.
- **Impressão A4 em navegador real:** protótipo fora do repositório, Microsoft Edge 158 (Chromium) por linha de comando, a folha **em branco** do modelo Odontologia com as 20 perguntas reais: cabeçalho e rodapé repetidos (só com `<table>` de verdade), número de página por `@page`, perguntas inteiras, assinaturas inteiras, duas colunas de opções. 3 páginas. Detalhes e limites em 19.7. As imagens das páginas foram olhadas.
- Existência dos ícones citados (`lucide-react` 1.79): `Repeat`, `SlidersHorizontal`, `Printer`, `Lock`, `ClipboardList`, `NotebookPen`, `Copy`, `ChevronUp`, `ChevronDown`, `EyeOff`, `Hourglass`, `Trash2`.

**Não feito (não afirmo que funciona)**

- **Nenhuma tela do `admin/` foi renderizada.** Interruptor, folha de permissões, folha do gasto fixo, regiões do rosto, lista e editor de modelos, formulário da ficha e a pré-visualização da impressão são **especificação por leitura de código**. As larguras de 320, 390, 768, 1024 e 1440 px foram calculadas (largura útil, quebra de linha dos botões, altura do trilho) e não conferidas em captura.
- Foco, leitor de tela, `forced-colors`, `prefers-contrast`, `prefers-reduced-motion`, zoom de 200% e o tema escuro: escritos, não emulados.
- Impressão: a versão **preenchida**, o tema escuro da rota, Firefox, Safari, impressora e PDF reais, `@page` dentro de `@layer`.
- Os modelos prontos têm 13 de 20 perguntas obrigatórias (Odontologia) e 14 de 18 (Harmonização): a escolha de marcar "(opcional)" e não "(obrigatória)" parte desta contagem, não de teste com pessoas.

### 19.13 Dúvidas

**Para o usuário (Caio ou a Brunna)**

| # | Dúvida | Recomendação |
| --- | --- | --- |
| **A1** | **"Usar" um modelo pronto** (pedido: "usar, duplicar, ocultar"). Entendi "usar" como "deixar em uso", isto é, aparecer na escolha da ficha dentro da consulta; "Ocultar" tira de lá. Não há botão "Usar" na lista porque, sem paciente, não há o que preencher. | Manter. Se "usar" era outra coisa (por exemplo, começar uma ficha direto da lista), diga |
| **A2** | **Gasto fixo: valor e mês.** (a) Trocar o valor vale "a partir de qual mês"? Propus o mês atual. (b) O mês de início pode ser no passado (e lançar os meses que já passaram)? (c) Dia 31 em mês de 30 dias entra no último dia: certo? (d) Dá para corrigir ou apagar um único mês de um gasto fixo? Propus que não (só Editar o gasto fixo). | Aprovar (a) mês atual, (b) só do mês atual em diante, (c) último dia, (d) não; mudar o fixo vale dali em diante |
| **A3** | **Preço por região no lugar do preço único.** Com "Cobrar por região" ligado, o preço único some. A soma usa o preço atual da região ou o do dia em que o paciente pediu? | Preço do dia do pedido (não muda um pedido que já foi feito), mas é uma regra do backend |
| **A4** | **Lista de fichas por paciente.** Hoje a ficha só se abre pela folha da consulta. Não desenhei uma tela com todas as fichas e busca porque não foi pedida. | Deixar de fora por enquanto |
| **A5** | **Texto antes da assinatura e dados do cabeçalho** (CRO, termo de ciência): pendentes da clínica (`anamnese-modelos.md`, ponto 7). A folha imprime só "Brilhant Clinic" e as duas linhas de assinatura, sem texto legal. | Aguardar o texto da Brunna |
| **A6** | **As regiões do rosto não são as mesmas nos dois lugares.** O preço por região (site e Configurações) tem 11 regiões (Pés de galinha, Olheiras, Maçãs do rosto, Boca e lábios, Mandíbula, Pescoço...); a pergunta 15 da anamnese de Harmonização tem 10 (Ao redor dos olhos, Bochechas, Lábios, Contorno do rosto e mandíbula...). Não há ligação entre as duas listas. | Só para você saber; unificar exige decidir qual vale |
| **A7** | **Modelos provisórios.** A lista avisa que os dois modelos prontos são rascunho até a Brunna revisar. Quem marca a revisão como feita? | Por enquanto só o desenvolvedor, trocando o dado; um botão "Marquei como revisado" seria recurso novo |

**Para o agente principal e o planejador ([alinhar])**

1. **Nomes de permissão novos:** `anamnesis.view`, `anamnesis.fill`, `anamnesis.templates`. Os oito interruptores de 19.2 usam os nomes que já existem em `staff.permissions.js` (`requests.review`, `offsite.create`, `outcome.mark`, `blocks.manage`, `stock.manage`, `indicators.view`).
2. **Dependência** "preencher exige ver" (19.2) precisa existir na API, não só na tela. E o **valor inicial** das duas de anamnese desligado.
3. **Dado das perguntas:** o seed de `anamnese-modelos.md` não tem (a) a regra "mostrar esta pergunta só se marcarem X" (a pergunta 3 dos dois modelos), (b) a marca de **opção exclusiva** ("Nenhuma", "Não se aplica", "Ainda não sei") nem (c) o campo `provisional`. Os três são necessários para a tela de 19.5 e 19.6.
4. **A ficha guarda uma cópia das perguntas** do dia em que foi preenchida (senão editar o modelo mudaria fichas antigas).
5. **Identificação do paciente** nas fichas (por telefone? por conta?) para a folha da consulta listar as fichas anteriores.
6. **Cache e logs:** `Cache-Control: private, no-store` nas respostas de anamnese; nada de resposta em log nem em auditoria (a auditoria registra quem leu, preencheu ou editou, não o conteúdo).
7. **Menu ao mudar permissão:** o menu da recepção precisa refletir a mudança sem novo login (sugestão: reler `/auth/me` ao voltar o foco para a aba).
8. **Gastos fixos:** regra do dia 31, mês de início no passado, "valor novo vale a partir de {mês}", e o filtro por `kind` mais recorrência na API de lançamentos.
9. **Limites** de 19.5 (título 80, pergunta 200, opção 80, detalhe 60, 40 perguntas, 15 opções, resposta curta 200 e longa 1000).

### 19.14 Skills usadas

`design-skills:interaction-design` (estados e comportamento do interruptor, dos blocos recolhíveis e da reordenação), `design-skills:ux-writing` (todos os textos de 19.2 a 19.7), `design-skills:accessibility-audit` (19.9 e os critérios de cada tela), `design-skills:design-critique`
(a crítica das alternativas: página x folha para a ficha, barra colada x fim da página, "Gastos" x "fixos e variáveis" no filtro, rosto de referência), `frontend-design` e `ui-taste` (sem pele nova, lista em vez de cartões idênticos, uma só ação principal por tela).
