# Área do paciente: plano de design (2026-11-24)

Plano de UI/UX para o Frontend Developer implementar à risca. Prioridade: a tela **Agendar
consulta**. Depois: Minha agenda, Histórico, Perfil e A clínica. Este documento só planeja; nada de
código foi alterado. Os valores de CSS abaixo usam os tokens de `frontend/src/styles/tokens.css`;
os tokens novos estão listados na seção 4.0.

> **Atualização (2026-11-24, mais tarde):** a seção 9 (vidro, revelação dos passos e brilho)
> **tem precedência** sobre as seções 2 a 5 onde elas divergem: painéis de vidro com `GlowCard`
> (4.0, 4.3, 4.4, 4.7, 4.8, 5), passos que se revelam (3 e 4.3) e a retirada de qualquer texto
> de "valor de exemplo" ou "provisório" (4.7, 6, 7.4, 7.5).

Pedido do usuário (2026-11-24): "Tô achando essa área de agendamento toda muito feia."
Capturas analisadas: as duas enviadas (`5.png`, `6.png`) e as que tirei do site ao vivo
(1536×730, 1366×657 e 390×844; Agendar, Minha agenda, Perfil).

---

## 1. Diagnóstico

### 1.1 Como foi feito e o que cada skill trouxe

| Skill | Carregada | O que trouxe para este plano |
| --- | --- | --- |
| `design-skills:design-critique` | sim | Passada por heurísticas de Nielsen (H1 estado do sistema, H4 consistência, H5 prevenção de erro, H6 reconhecimento, H8 minimalismo), leis de UX (proximidade, região comum, Fitts, Zeigarnik/efeito de progresso, Peak-End), teste de Krug e checklist de estados (vazio, carregando, erro, sucesso). |
| `design-skills:interaction-design` | sim | Postura do produto (transitória: tarefa curta e objetiva), análise de excise (rolagem e troca de lugar que não servem à tarefa), inventário de estados, gatilho-regras-feedback e limiares de resposta (skeleton entre 100 ms e 1 s). |
| `design-skills:ux-writing` | sim | Padrões de microcopy: mensagem de "o que falta" específica, erro com saída, rótulo de botão com verbo, sentença-caso. Só mexe em texto onde ajuda (seção 6). |
| `apple-design` | sim (só o método) | As cinco lentes (acessibilidade, convenções, craft, interação, texto) e os princípios Simplicity, Craft e Agency. **Não abri as páginas da HIG** em `references/hig/`, então não cito nenhuma; o que veio de "interface Apple" aqui é o princípio (barra de ação flutuante sobre o conteúdo, hierarquia por peso e tamanho, vidro só na camada funcional), nunca cópia de elemento. |
| `design-taste-frontend` | sim (como referência) | O gate e os checadores dela são para landing pages e **não foram ativados** (decisão do projeto, `docs/decisoes-tecnicas.md`, item 8). Usei só os princípios que valem para app: bordas iguais ao cabeçalho, um sistema só (um raio por nível, um par de botões), movimento que responde ao ponteiro, nada de cartão que "aparece" na rolagem, texto que nomeia coisas. |
| `anti-ui-slop`, `ui-taste`, `frontend-design`, `image-to-ui` | sim (já no contexto do agente) | O método: plano compacto de tokens e layout, **crítica do plano contra o padrão genérico antes de fechar** (seção 2.3) e a lista de "marcas de template" (kit de cartões idênticos, rótulo em caixa alta em tudo, gradiente decorativo). O passo "gerar imagem-alvo primeiro" **não foi possível**: não há ferramenta de geração de imagem aqui; a referência foram as capturas reais. |
| `web-design-guidelines` | sim | Baixei as regras (Vercel Web Interface Guidelines) e as apliquei ao código lido. Achados: item 1.3. |
| `ui-design`, `ui-radar`, referências Uizze | **não usadas** | Dependem do serviço pago (MCP) da Uizze, que não está conectado. **Não há pesquisa de telas reais de outros produtos neste plano**; as decisões vêm das heurísticas, do código e das capturas. |

**Limite deste plano:** as alturas e larguras da seção 3 são contas em cima do CSS atual e das
capturas, não medições do DOM novo. A conferência com captura é parte do checklist (seção 7).

### 1.2 Os seis problemas do agente principal: confirmados

| # | Problema | Evidência | Veredito |
| --- | --- | --- | --- |
| 1 | Grade de duas colunas desequilibrada | Em 1366×657 a página tem 1281 px de altura. A coluna do calendário acaba em y≈712 e deixa cerca de 330 px vazios; a da direita empilha três painéis. | **Confirmado.** Proximidade e região comum quebradas (leis de proximidade). |
| 2 | Botão e frase soltos, sem resumo | O botão fica em y≈460 da segunda tela, a 600 px de onde o horário foi escolhido. Está em 55% de opacidade, então "parece quebrado"; a frase ("Escolha o dia, o procedimento e o horário…") não diz o que falta. | **Confirmado.** H1 e H9; Fitts (ação longe do foco). Severidade 3. |
| 3 | Sem progressão dos passos | Três painéis com rótulos em caixa alta ("DIA", "PROCEDIMENTO", "HORÁRIOS DISPONÍVEIS") e nenhum estado. A leitura em Z (calendário à esquerda, depois direita-cima, depois direita-baixo) não é a ordem do fluxo. | **Confirmado.** Falta de progresso (efeito de progresso/Zeigarnik). Severidade 3. |
| 4 | Card da profissional alto | Banner de 5,5 rem + corpo de 6,5 rem = cerca de 190 px, para nome e dois registros. | **Confirmado.** Agora, com a foto e o banner reais, o card ganha presença, mas em 140 px (seção 4.7). |
| 5 | Título grande, barra lateral com espaço morto | `h1` de 56 px mais texto de 21 px em duas linhas: o primeiro painel só começa em y=245 (37% da altura útil de 657 px). A barra lateral ocupa 232 px + 48 px de vão para cinco rótulos curtos. Bordas: a barra começa em x=75 e o conteúdo termina em x=1291, enquanto o cabeçalho do site usa x=36 e x=1330. | **Confirmado**, com um achado novo: **as bordas da área não alinham com as do cabeçalho** (regra de bordas iguais). |
| 6 | "A clínica": grade 2×2 com órfão | Cartões de alturas diferentes (`align-items: start`), terceiro cartão sozinho e vazio à direita; ícone solto, sem hierarquia. | **Confirmado.** |

### 1.3 Achados novos (código lido; os marcados "ao vivo" também vi na tela)

| # | Achado | Onde | Heurística | Sev. |
| --- | --- | --- | --- | --- |
| A | Dia **passado** e dia **sem horário** ficam iguais (riscados). A legenda diz "riscados não têm horário livre", o que é falso para os passados. (ao vivo) | `Calendar.jsx` (`data-unavailable` vale para qualquer dia fora de `selectable`); `Calendar.css` | H1, H4 | 3 |
| B | Enquanto os dias carregam (`availableDates === null`), **todos** os dias aparecem riscados: um estado falso de "sem horários" antes do dado chegar. | mesmo | H1 | 3 |
| C | Dias disponíveis são caixas com borda forte: 6 ou 7 quadrados disputam a atenção e não há marca de "hoje" (só `aria-current`, invisível). (ao vivo) | `Calendar.css` | Prägnanz, H8 | 2 |
| D | Procedimentos em pílulas que quebram em linhas de largura irregular (3, 2, 1, 1 por linha). (ao vivo) | `ServicePicker.css` | Similaridade, Prägnanz | 2 |
| E | O resumo de duração e valor fica **dentro** do painel do procedimento (cartão dentro de cartão, três níveis) e longe do botão. | `SchedulingPage.jsx`, `ServiceSummary.css` | Proximidade, H8 | 2 |
| F | Mensagem de horário tomado diz "Os horários **abaixo** foram atualizados", mas os horários ficam **acima** do botão. | `content/scheduling.js` `errors.slotUnavailable` | H9 | 2 |
| G | Carregamento só em texto (`<output>`). O projeto pede skeletons (CLAUDE.md, seção 11) e o texto não reserva espaço: a tela salta. | `SchedulingPage.jsx`, `SlotsSection.jsx`, páginas | H1, CLS | 2 |
| H | O painel "Horários disponíveis" mostra uma frase solta antes de haver dia e procedimento: um painel inteiro para uma linha. | `SlotsSection.jsx` | H8 | 1 |
| I | Foco e rolagem: nenhum alvo de foco da área tem `scroll-margin-top`; o cabeçalho fixo (48 px) pode cobrir o título de sucesso, o aviso de cancelamento e o primeiro erro (`TextField` já tem; os da área do paciente não). A barra de ação fixa do plano precisará de `scroll-margin-bottom` pelo mesmo motivo. | `BookingSuccess`, `AgendaPage`, `Calendar` | Web Interface Guidelines, "Focus States" | 2 |
| J | Botões de dia e de horário sem `touch-action: manipulation` explícito (o `base.css` já define para o corpo; conferir se vale para `button`). | `Calendar.css`, `TimeSlots.css` | Web Interface Guidelines | 1 |
| K | Cartão de agendamento empilha tudo (dia, hora, detalhes, estado, ações): cerca de 250 px por consulta no celular, 200 no desktop. A tela vazia de Minha agenda é um cartão pequeno no canto de uma tela escura. (ao vivo) | `AppointmentCard.css`, `AgendaPage.css` | H8, hierarquia | 2 |
| L | Cinza `#808080` do "ocupado" sobre o painel tem cerca de 4,1 : 1. É controle desabilitado (exceção do WCAG 1.4.3) e o texto "ocupado" acompanha, mas **não** deve ser usado em texto ativo. | `TimeSlots.css` | acessibilidade | 1 |

### 1.4 Teste de Krug (5 segundos) na tela atual

Do que é a tela? "Agendar", pelo título: ok. Qual é a ação principal? Não está visível (o botão está
abaixo da dobra). Para onde clico primeiro? Para o calendário, por acaso. O que me confunde? A
sidebar enorme, os dois blocos de texto de apoio e a ausência de ordem. **Reprovada em "ação
principal" e "onde estou no fluxo".**

---

## 2. Direção visual

### 2.1 O porquê

A área do paciente é uma interface **transitória** (o paciente entra para uma tarefa curta: marcar
uma consulta) com cuidado de marca. Ela deve parecer a **mesma casa** do login e da landing
(Bodoni + Montserrat, marrom mocha, champanhe como luz, brilho dourado) mas com a disciplina de
uma ferramenta: pouco texto, tudo à vista, um caminho.

### 2.2 Decisões, em poucas linhas

1. **Um passo por coluna, da esquerda para a direita** (Dia, Procedimento, Horário) e a ação no
   fim da terceira coluna. A ordem do fluxo vira a ordem de leitura e, no desktop, tudo cabe numa
   tela. É a única coisa "memorável" da tela: o **quadro de três passos que se arma** (o painel do
   passo atual ganha um anel champanhe; o do passo feito troca o número por um check).
2. **Numeração justificada**: os passos são mesmo uma sequência, então o 1, 2, 3 encoda
   informação (`frontend-design`: só numerar quando é sequência).
3. **O brilho dourado fica concentrado.** Os painéis de passo são estáticos (a luz que segue o
   mouse já existe no site todo, `SpotlightCursor`); o `GlowCard` entra só no **resultado**
   (BookingSuccess, o pico da jornada) e nos cartões de "A clínica".
4. **Vidro só onde há conteúdo passando por baixo:** a barra de ação flutuante em telas menores
   que 80 rem. É o único elemento com `backdrop-filter` da tela.
5. **Hierarquia por peso e tamanho, não por caixas.** Menos bordas: dia disponível é preenchimento
   suave (sem contorno), procedimento é lista de linhas (sem pílulas), resumo é texto com filete
   (sem cartão dentro de cartão).
6. **Estado nunca só por cor**: selecionado = preenchimento + peso + ícone/ponto; ocupado = texto
   "ocupado"; sem horário = traço riscado; hoje = ponto.

### 2.3 Crítica do plano (o que mudei depois de olhar para ele)

- **Primeira ideia**: duas colunas com um "trilho de resumo" fixo à direita (padrão de checkout).
  Revisei: é o padrão que qualquer template de agenda teria, não nasce desta tela, e obriga o
  horário a ficar abaixo da dobra. Troquei pelo quadro de três passos, em que o horário aparece ao
  lado do calendário.
- **Risco de "kit de cartões"** (três painéis idênticos com a mesma sombra): mitiguei com
  composições internas diferentes (grade, lista de linhas, cartão com banner), o passo atual
  destacado, e a ação **sem** moldura de painel no desktop (parece o fecho da coluna, não um
  quarto cartão).
- **Cortei**: gradiente decorativo novo, ícones em cada rótulo, ilustração de estado vazio,
  contador "passo 2 de 3" em texto (o número e o check já dizem), rolagem automática entre passos
  (desorienta no celular).
- **Ficou**: uma assinatura (o quadro de passos) e o resto quieto.

---

## 3. Layout da tela Agendar

Contas feitas com: cabeçalho fixo de 48 px, `.patient-area` com `padding-top = 48 + 16 = 64 px`,
cabeçalho da página de 69 px, vão de 24 px: **os painéis começam em y≈157**.

### 3.1 Largura da área (todas as telas da área do paciente)

- `.patient-area__inner` deixa de usar `.container` (76 rem, centralizado com sobra). Passa a
  `width: min(100% - 2 * var(--patient-gutter), var(--patient-max))`, com `--patient-max: 80rem`
  e `--patient-gutter: max(var(--header-gutter), env(safe-area-inset-left), env(safe-area-inset-right))`.
  Resultado: a borda esquerda do conteúdo alinha com a logo do cabeçalho (x≈36 em 1366) e a
  direita com o menu, como no login e no hero.
- Barra lateral a partir de `lg` (64 rem): `--patient-sidebar: 12rem` (192 px), vão de 2 rem.
  Área principal: 1056 px em 1366 e 1536; 742 px em 1024.

### 3.2 Desktop largo, a partir de 80 rem (1366×657, 1536×730, 1920×969)

Três colunas iguais (`repeat(3, minmax(0, 1fr))`, vão de 16 px): cerca de 341 px cada, painel com
padding de 16 px (conteúdo de 309 px).

```
 SIDEBAR 12rem   ÁREA PRINCIPAL 1056 px
 ┌────────────┐  Agendar consulta                                              (h1 36 px, champanhe)
 │ ▌Agendar   │  Escolha o dia, o procedimento e o horário. A clínica ...      (17 px, 1 linha)
 │  Minha ag. │
 │  Histórico │  ┌ ① Dia ──────────────┐ ┌ ② Procedimento ─────┐ ┌ ③ Horário  Sexta, 27 de nov ┐
 │  Perfil    │  │ ‹  Novembro de 2026 ›│ │ ODONTOLOGIA ──────── │ │ ┌── banner 4:1 ───────────┐ │
 │  A clínica │  │ DOM SEG TER QUA QUI  │ │ ( ) Design de sorriso│ │ │ ░░░░░░░░░░░░░░░░░░░░░░░ │ │
 │            │  │  .   .   .   .   .   │ │ ( ) Facetas          │ │ └─(●)─ Brunna Emanuelly ──┘ │
 │ (sticky)   │  │ 22  23  24  25  26   │ │ ( ) Facetas em resina│ │      CRO-PB 11782 PB-EPAO.. │
 │            │  │ 27● 28  29  30       │ │ ( ) Clareamento dent.│ │ [09:00][10:00][11:00][14:00]│
 │            │  │                      │ │ HARMONIZAÇÃO ─────── │ │ [15:00][16:00][17:00][18:00]│
 │            │  │ Dias riscados não... │ │ ( ) Botox            │ │ Duração média     1 hora    │
 │            │  │                      │ │ (•) Rinomodelação    │ │ Valor      R$ 1.200,00      │
 │            │  │                      │ │ ( ) Bioestimulador.. │ │ O pagamento é feito direto..│
 │            │  │                      │ │ ( ) Bigode chinês    │ └─────────────────────────────┘
 │            │  └──────────────────────┘ └──────────────────────┘  sex., 27 de nov. · 14:00 · Rino..
 │            │                                                     [          AGENDAR          ]
 └────────────┘
```

Regras de composição:

- Áreas de grade: `"date service time"` e `"date service action"`, com
  `grid-template-rows: 1fr auto`. `date` e `service` ocupam as duas linhas, então as três colunas
  terminam juntas, e o botão fica sempre no pé da terceira coluna.
- **Ordem do DOM** = ordem do Tab = `date`, `service`, `time`, `action`.
- Fixos: cabeçalho do site (já é fixo), barra lateral (`position: sticky`, topo em
  `calc(var(--header-height) + var(--space-4))`) e o bloco de ação (`position: sticky; bottom:
  var(--space-3)`, só atua se a página rolar; ver 4.8).
- Alturas estimadas (1366): calendário 426 a 470 px (5 ou 6 semanas), procedimento 462 px,
  horário 439 px + ação 86 px. **A coluna 3 manda: 525 px, termina em y≈682.**
  - 1536×730: cabe com 48 px de folga. Sem rolagem.
  - 1366×657 (altura ≤ 44 rem): ativar o **modo compacto por altura** (item abaixo). Termina em
    y≈617.
- **Modo compacto por altura**, `@media (min-width: 80rem) and (max-height: 47rem)`
  (implementação, 2026-11-24: o plano dizia 44 rem, mas a coluna 3 mede 736 px sem o modo
  compacto, e não os 682 px da conta acima; em 1536×730, que tem 730 px de altura, o botão
  passava da tela por 6 px. Com 47 rem, 752 px, o compacto cobre 1366×657, 1536×730 e 1280×720;
  1366×768 e telas maiores têm folga e ficam no layout normal):
  banner do card em 6:1 (51 px em vez de 77), `h1` em 1,875 rem, texto de apoio em `--text-sm`,
  `padding-top` da área em `header + 12 px`, vão da página em 16 px, horários de 40 px, linhas do
  resumo de 28 px. Economiza cerca de 65 px.

### 3.3 Tablet e notebook estreito, de 48 rem a 79,99 rem (inclui 1024×768 com barra lateral)

Duas colunas no alto, passo 3 em faixa larga embaixo, ação como barra flutuante.

```
 [barra lateral só a partir de 64 rem; abaixo disso, a faixa de abas rolável no topo]
 Agendar consulta
 Escolha o dia, o procedimento e o horário. ...
 ┌ ① Dia ─────────────────────┐ ┌ ② Procedimento ──────────────┐
 │ calendário                  │ │ lista de linhas (8)           │
 └─────────────────────────────┘ └──────────────────────────────┘
 ┌ ③ Horário ──────────────────────────────────────  Sexta, 27 de novembro ┐
 │ ┌ card banner 4:1 + foto ┐   [09:00][10:00][11:00][14:00][15:00][16:00]   │
 │ └ Brunna Emanuelly ──────┘   [17:00][18:00]                              │
 │ ─────────────────────────────────────────────────────────────────────── │
 │ Duração média 1 hora      Valor a confirmar com a clínica                 │
 │ O pagamento é feito direto com a clínica, presencialmente ou pelo WhatsApp│
 └───────────────────────────────────────────────────────────────────────────┘
   ╭─ barra flutuante (vidro), fixa embaixo ───────────────────────────────╮
   │ Sex., 27 de nov. · 14:00 · Rinomodelação              [ AGENDAR ]      │
   ╰───────────────────────────────────────────────────────────────────────╯
```

- Grade de 2 colunas `repeat(2, minmax(0, 1fr))`; áreas `"date service" "time time" "action action"`.
- O painel `time` usa **container query** (`container-type: inline-size`): a partir de 40 rem de
  largura própria, o card da profissional fica à esquerda (largura `minmax(15rem, 20rem)`) e os
  horários à direita; o resumo (duração, valor, pagamento) ocupa as duas colunas embaixo.
- Em 1024×768 a faixa `time` começa em y≈620: os horários aparecem parcialmente sem rolar e a
  barra de ação já está visível. Aceito (a tela de 1024 é exceção, não alvo principal).
- Calendário em 768: conteúdo de 311 px, células de 42 px de largura por 44 de altura.

### 3.4 Celular, abaixo de 48 rem (390×844 de referência, 320 como mínimo)

```
 ┌ faixa de abas (rola) ───────────┐
 │ [Agendar][Minha agenda][Hist…   │
 │ Agendar consulta           (28) │
 │ Escolha o dia, o procedimento…  │
 │ ┌ ① Dia ──────────────────────┐ │
 │ │ ‹ Novembro de 2026 ›        │ │   uma linha só
 │ │ DOM SEG TER QUA QUI SEX SÁB │ │
 │ │  grade, células 45×44       │ │
 │ └─────────────────────────────┘ │
 │ ┌ ② Procedimento ─────────────┐ │
 │ │ ODONTOLOGIA ─────────────── │ │
 │ │ ( ) Design de sorriso       │ │   linhas de 48 px, largura toda
 │ └─────────────────────────────┘ │
 │ ┌ ③ Horário ──────────────────┐ │
 │ │ banner + foto + nome        │ │
 │ │ [09:00][10:00][11:00][14:00]│ │   4 colunas
 │ │ Duração · Valor · pagamento │ │
 │ └─────────────────────────────┘ │
 ╭─ barra flutuante, fixa ─────────╮
 │ Falta escolher: dia,            │
 │ procedimento e horário. [AGENDAR]│
 ╰─────────────────────────────────╯
```

- Coluna única, vão de 12 px, painéis com padding de 12 px (`--space-3`) abaixo de 30 rem.
  Conteúdo do calendário: 342 px em 390 (células de 45 px), 256 px em 320 (células de 35 px, com
  vão de 2 px; aceito: o WCAG 2.5.8 pede 24 px e a altura continua 44 px).
- A barra de ação é `position: sticky` dentro do formulário, **acima do rodapé** (acaba quando o
  formulário acaba) e **flutuando** (raio `--radius-lg`, 12 px de margem lateral e inferior,
  `env(safe-area-inset-bottom)`).
- Avisos da PWA (`.pwa-notices`, fixos embaixo, z-index 110): quando aparecem, a barra deixa de
  ser fixa (`body:has(.pwa-notice) .scheduling__action { position: static }`), para os dois não
  se cobrirem.

---

## 4. Especificação por componente

### 4.0 Tokens novos (acrescentar em `tokens.css`, `@layer tokens`, `:root`)

| Token | Valor | Uso |
| --- | --- | --- |
| `--text-page-title` | `clamp(1.75rem, 1.4rem + 1vw, 2.25rem)` | `h1` da área (28 a 36 px) |
| `--surface-panel` | `color-mix(in srgb, var(--color-mocha-700) 70%, var(--color-espresso-900))` | painéis; hoje repetido em `PatientPage.css` e `AppointmentCard.css` |
| `--surface-inset` | `color-mix(in srgb, var(--color-espresso-950) 40%, transparent)` | blocos rebaixados (hoje repetido em `ServiceSummary.css` e `ProfessionalCard.css`) |
| `--panel-pad` | `var(--space-4)` | padding dos painéis (12 px abaixo de 30 rem) |
| `--panel-gap` | `var(--space-3)` | vão entre blocos de um painel |
| `--area-gap` | `var(--space-4)` | vão entre painéis |
| `--patient-max` | `80rem` | largura máxima da área |
| `--patient-sidebar` | `12rem` | largura da barra lateral |
| `--ring-step-current` | `0 0 0 1px color-mix(in srgb, var(--color-champagne) 34%, transparent), 0 20px 40px -24px color-mix(in srgb, var(--color-amber) 70%, transparent)` | painel do passo atual |
| `--ring-slot-selected` | `0 0 0 3px color-mix(in srgb, var(--slot-selected) 28%, transparent)` | horário escolhido |
| `--size-control-fine` | `2.5rem` | altura de célula e botões de calendário com mouse |

Convenções que valem para tudo abaixo:

- Panel: `border: 1px solid var(--border)`, `border-radius: var(--radius-lg)`, fundo
  `--surface-panel` mais um reflexo no alto (`linear-gradient(180deg, color-mix(in srgb,
  var(--color-champagne) 5%, transparent), transparent 40%)`), sombra
  `inset 0 1px 0 color-mix(in srgb, var(--color-ivory) 8%, transparent), var(--shadow-sm)`.
  Sem `backdrop-filter`.
- Raio por nível: painel `--radius-lg`; linha de lista, horário, bloco: `--radius-md`; célula de
  dia: `--radius-sm`; botão e etiqueta: pílula.
- Números sempre com `font-variant-numeric: tabular-nums`.
- Foco: o global (`2px solid var(--focus-ring)`). Em calendário e horários, `outline-offset: 2px`
  e `position: relative; z-index: 1`, para o anel não ser cortado pelo vizinho.
- Nenhum `transition: all`. Só `background-color`, `border-color`, `color`, `box-shadow`,
  `opacity`, `transform`.

### 4.1 `PatientLayout` e barra lateral

JSX: tirar a classe `container` de `.patient-area__inner`. Nada mais muda na estrutura.

| Item | Especificação |
| --- | --- |
| `.patient-area` | `padding-block: calc(var(--header-height) + var(--space-4)) var(--space-7)`. Fundo: o brilho âmbar de cima (existente) mais um de champanhe a 8% embaixo à esquerda (`radial-gradient(60% 45% at 8% 100%, color-mix(in srgb, var(--color-champagne) 8%, transparent), transparent 70%)`). Estático. |
| Barra lateral (≥ 64 rem) | Coluna de `--patient-sidebar`, vão de `--space-6`. `position: sticky; top: calc(var(--header-height) + var(--space-4))`. |
| Item da lista | `min-height: 2.75rem`; `padding-inline: var(--space-3)`; `gap: var(--space-3)`; `font-size: var(--text-sm)`; `border-radius: var(--radius-md)`; ícone de 18 px com traço 1,25. Fundo transparente. |
| Hover (só `hover: hover`) | Fundo `color-mix(in srgb, var(--accent) 7%, transparent)`, texto `--text`. |
| Ativo (`aria-current="page"`) | Texto `--accent`, `font-weight: 500`, fundo `color-mix(in srgb, var(--accent) 12%, transparent)`, `box-shadow: inset 2px 0 0 var(--accent)`. Peso, fundo e barra: nunca só cor. |
| Foco | Anel global, `outline-offset: -2px` (não vaza do item). |
| Faixa de abas (< 64 rem) | Como hoje (pílulas, 44 px). Acrescentar `mask-image: linear-gradient(90deg, transparent 0, #000 var(--space-4), #000 calc(100% - var(--space-5)), transparent 100%)` na faixa rolável, para indicar que rola. |
| Movimento | Só `background-color` e `color` em `--duration-fast`. Sem movimento: instantâneo. |

### 4.2 Cabeçalho da página (`PatientPage`)

| Item | Especificação |
| --- | --- |
| `h1` | `font-size: var(--text-page-title)` (28 a 36 px), Bodoni, champanhe (`--heading`), `line-height: var(--leading-heading)`. |
| Texto de apoio | `--text-md`, `max-width: 60ch`, `margin-top: var(--space-1)`, `line-height: 1.4`, `--text-muted`. Em celular: `--text-sm`. Mantém as duas frases. |
| Vão até o conteúdo | `--space-5` (24 px) desde `md`; `--space-4` abaixo. |
| Altura resultante | 69 px no desktop (era cerca de 160 px). |
| Entrada | Ver 4.10. |

Os painéis de todas as páginas passam a usar `--surface-panel` e `--panel-pad`
(`.patient-panel`); `.patient-panel__title` deixa de ser usado nos passos (os passos usam
`StepPanel`) e continua nos painéis de "A clínica".

### 4.3 `StepPanel` (componente novo, `components/StepPanel/`)

Justificativa: o passo se repete três vezes e carrega o estado de progresso; sem ele o JSX do
`SchedulingPage` repete a estrutura três vezes.

```jsx
<StepPanel number={1} title="Dia" state="current|done|todo" meta={…} id="scheduling-date" className=…>
  {children}
</StepPanel>
```

Marcação: `<section class="patient-panel step" data-step-state aria-labelledby>` com
`<header class="step__header">` contendo o emblema numérico (`aria-hidden`), o `<h2>` e o
`meta` opcional. O `<h2>` leva, depois do título, um `<span class="visually-hidden">` com
", passo 1 de 3" e, quando feito, ", concluído".

| Parte | Especificação |
| --- | --- |
| Cabeçalho | `display: flex; align-items: center; gap: var(--space-3)`; altura 28 px. |
| Emblema | 1,75 rem, círculo, `font: 500 var(--text-xs) var(--font-body)`, `tabular-nums`. |
| Título | Bodoni, `--text-lg`, `line-height: 1.1`, `--heading`. (Não é caixa alta: a caixa alta fica para rótulos pequenos.) |
| `meta` | `margin-inline-start: auto; min-width: 0`; `--text-xs`, `--text-muted`, `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`. No passo 3: o dia por extenso ("Sexta-feira, 27 de novembro"). |

Estados do painel e do emblema (`data-step-state`):

| Estado | Painel | Emblema |
| --- | --- | --- |
| `todo` | Borda `--border`. | Contorno `--border-strong`, número em `--text-muted`, fundo transparente. |
| `current` | Borda `color-mix(in srgb, var(--color-champagne) 38%, transparent)`, `box-shadow` somado a `--ring-step-current`. | Contorno e número `--accent`, fundo `color-mix(in srgb, var(--accent) 12%, transparent)`. |
| `done` | Borda `--border`. | Fundo `--accent`, contorno `--accent`, ícone `Check` de 14 px (traço 2) em `--button-ink`. O número some. |

Regra de estado (em `SchedulingPage`): passo 1 `done` se há `date`; passo 2 `done` se há
`serviceId`; passo 3 `done` se há `slot`. `current` é o primeiro que não está `done`; o resto
é `todo`.

Movimento: `border-color` e `box-shadow` em `--duration-base` (260 ms) com `--ease-standard`;
emblema com `background-color` e `color` em 200 ms; o check entra com `opacity` e `scale`
(0,6 a 1, 180 ms, `--ease-out`). Sem movimento: instantâneo.

### 4.4 `Calendar`

Mudanças de JSX (pequenas):

1. `data-unavailable` só quando o dia está **dentro** da janela e sem horário:
   `data-unavailable={inRange(dateKey) && !selectable ? 'true' : undefined}`. Dia fora da
   janela fica só `disabled` (resolve o achado A).
2. Não mudar rótulos acessíveis nem a navegação por teclado (testes cobrem).

| Parte | Especificação |
| --- | --- |
| Cabeçalho | `display: flex; align-items: center; gap: var(--space-2)`. Título Bodoni `--text-lg`, centralizado, `flex: 1`, `white-space: nowrap` (uma linha em 320 px). |
| Botões de mês | 2,75 rem de lado; com `hover: hover` e `pointer: fine`, `--size-control-fine`. Borda `--border`, ícone 18 px. Hover: borda `--accent`. Desabilitado: `opacity: 0.4`, `cursor: not-allowed`. |
| Grade | `border-spacing: 2px` (3 px a partir de 30 rem); `table-layout: fixed`. |
| Dia da semana (`th`) | `--text-xs`, caixa alta, `letter-spacing: 0.08em`, `--text-muted`, `padding-block: var(--space-1)`. |
| Célula (`.calendar__day`) | Altura `2.75rem`; em `(hover: hover) and (pointer: fine) and (min-width: 64rem)`, `--size-control-fine`. `border: 0`; `border-radius: var(--radius-sm)`; `font-size: var(--text-sm)`; `touch-action: manipulation`. |

Estados da célula:

| Estado | Visual | Não depende só da cor porque |
| --- | --- | --- |
| Disponível (padrão) | Texto `--text`, fundo `color-mix(in srgb, var(--accent) 12%, transparent)`, sem borda. | O fundo preenchido o separa do indisponível, que é riscado e apagado. |
| Hover (`hover: hover`) | Fundo a 24%. | (reforço) |
| Foco (teclado) | Anel global, `outline-offset: 2px`. | contorno |
| Selecionado (`aria-pressed="true"`) | Fundo `--accent`, texto `--button-ink`, `font-weight: 500`, `box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 24%, transparent)`, `opacity: 1`. | forma preenchida e peso; o nome acessível leva "selecionado" |
| Hoje (`aria-current="date"`) | Ponto de 4 px no centro, a 5 px da base (`::after`, `background: currentColor`). | forma (ponto) |
| Sem horário (`data-unavailable`) | Texto `--text-muted`, `opacity: 0.6`, `text-decoration: line-through` (1 px), sem fundo, `cursor: not-allowed`. | traço riscado; nome acessível leva "sem horários" |
| Fora da janela (`:disabled`) | `opacity: 0.28`, **sem** risco, `cursor: default`. | está desabilitado de fato |
| Carregando (`.calendar__grid[aria-busy='true']`) | Todas as células não desabilitadas: sem risco, `opacity: 0.5`, fundo `color-mix(in srgb, var(--color-ivory) 8%, transparent)`, pulso de opacidade (4.9). Resolve o achado B. | `aria-busy` na tabela e `output` "Carregando os dias com horário" |
| Erro ao carregar dias | Como hoje (aviso de erro + "Tentar novamente"), mas o aviso fica **dentro** do painel, abaixo do calendário, com o calendário a 50% de opacidade. | ícone e texto do `FormNotice` |

Legenda e dica: um só parágrafo, `--text-xs`, `--text-muted`, com `margin-top: var(--space-1)`:
"Dias riscados não têm horário livre. O ponto marca hoje. Use as setas do teclado para mudar de
dia." (microcopy: seção 6).

Movimento: `background-color` e `color` em 140 ms. Pressionar (`:active`, só selecionável):
`scale: 0.96`. Sem movimento: sem transição e sem escala.

### 4.5 `ServicePicker`

Estrutura mantida (`fieldset`, `legend` oculta, rádios nativos com `label`). Acrescentar um
`<span class="service-picker__mark" aria-hidden="true">` antes do nome. O `<p>` da categoria
continua com o texto exato ("Odontologia", "Harmonização facial"): os testes buscam por ele.

| Parte | Especificação |
| --- | --- |
| Grupo | `display: grid; gap: var(--space-1)`; entre grupos `--space-4`. |
| Rótulo da categoria | `--text-xs`, caixa alta, `--tracking-label`, `--text-muted`, `display: flex; align-items: center; gap: var(--space-3)`, com filete depois (`::after`: `flex: 1; height: 1px; background: var(--border)`). `margin-bottom: var(--space-1)`. |
| Lista | `display: grid; gap: 4px` (era flex com quebra). |
| Linha (`.service-picker__option`) | `display: flex; align-items: center; gap: 10px; min-height: 2.75rem; padding-inline: var(--space-3); border: 1px solid transparent; border-radius: var(--radius-md); font-size: var(--text-sm); line-height: 1.25; overflow-wrap: anywhere`. O rádio nativo continua invisível, cobrindo a linha (`inset: 0`): toda a linha é o alvo. |
| Marca (`__mark`) | 1,125 rem, círculo, borda 1,5 px `--border-strong`. |

Estados:

| Estado | Visual |
| --- | --- |
| Normal | Linha sem fundo e sem borda; marca vazia. |
| Hover (`hover: hover`) | Fundo `color-mix(in srgb, var(--accent) 8%, transparent)`. |
| Foco (`:has(:focus-visible)`) | Anel global, `outline-offset: 2px`. |
| Selecionado (`:has(:checked)`) | Borda `color-mix(in srgb, var(--accent) 55%, transparent)`, fundo `color-mix(in srgb, var(--accent) 12%, transparent)`, `font-weight: 500`; marca com borda `--accent` e ponto interno de 0,5 rem em `--accent`. Peso, borda e ponto: nunca só cor. |
| Desabilitado | Não existe hoje; se vier, `opacity: 0.5` e `cursor: not-allowed`. |
| Carregando | 8 barras de esqueleto (4.9) no lugar das linhas, dois rótulos de categoria em esqueleto. |

Movimento: fundo e borda 140 ms; o ponto da marca entra com `scale` 0,4 a 1 em 160 ms
(`--ease-out`). Sem movimento: instantâneo.

### 4.6 `TimeSlots`

JSX: sem mudança. O nome acessível continua "09:00" / "10:00 ocupado" (testes).

| Parte | Especificação |
| --- | --- |
| Grade | `display: grid; grid-template-columns: repeat(auto-fill, minmax(3.75rem, 1fr)); gap: var(--space-2)` (4 colunas no conteúdo de 309 px do desktop e de 342 px do celular; mais colunas só quando a faixa é larga, como no tablet). |
| Horário | `position: relative; min-height: 2.75rem` (40 px em `pointer: fine` com altura ≤ 44 rem); `padding: var(--space-2)`; `border: 1px solid var(--border-strong)`; `border-radius: var(--radius-md)`; `font-size: var(--text-md)`; `touch-action: manipulation`. Texto centralizado. |
| Marca de escolhido | O `Check` (já no JSX) passa a ser posicionado em um canto: `position: absolute; top: 3px; right: 4px; width: 0.6875rem; height: 0.6875rem`. Assim não empurra o texto. |

Estados:

| Estado | Visual |
| --- | --- |
| Livre | Contorno `--border-strong`, fundo transparente, texto `--text`. |
| Hover | Fundo `color-mix(in srgb, var(--accent) 16%, transparent)`, contorno `--accent`. |
| Foco | Anel global, `outline-offset: 2px`. |
| Escolhido (`data-state="selected"`, `aria-pressed="true"`) | Fundo e contorno `--slot-selected` (`#2ecc71`), texto `--slot-selected-ink` (8,8 : 1), `font-weight: 500`, `box-shadow: var(--ring-slot-selected)`, ícone de check no canto. |
| Ocupado (`data-state="busy"`, `disabled`) | Contorno e texto `--slot-busy` (`#808080`), `cursor: not-allowed`, o texto "ocupado" (`--text-xs`) abaixo do horário; altura mínima 3 rem. Estado = texto "ocupado", nunca só cinza. O cinza sobre o painel dá 4,1 : 1: aceito por ser controle desabilitado; **não** usar `#808080` para texto ativo. |
| Carregando | 8 retângulos de esqueleto com a mesma altura (4.9). |
| Vazio | Ver 4.7 (a faixa de horários mantém altura mínima). |

Movimento: fundo e contorno 140 ms; o check entra com `scale` 0,6 a 1 em 180 ms. Sem movimento:
instantâneo.

### 4.7 `SlotsSection`, `ProfessionalCard` e `ServiceSummary` (o passo 3)

O painel do passo 3 contém, **nesta ordem**: card da profissional, horários, resumo (duração,
valor e pagamento). É a ordem do CLAUDE.md, seção 3.4 (profissional e horários, depois o card de
valor e duração). O `ServiceSummary` **sai** do painel do procedimento e passa a ficar aqui.

**`SlotsSection` (estados do passo 3):**

| Estado | Conteúdo |
| --- | --- |
| Falta escolha (`!ready`) | Uma linha: ícone `CalendarClock` de 20 px (`--text-muted`, `aria-hidden`) + a frase certa para o que falta (seção 6). Altura mínima do bloco de horários mantida (`min-height: calc(2 * 2.75rem + var(--space-2))`) para a coluna não pular quando os horários chegarem. O resumo (duração e valor) já aparece se há procedimento. |
| Carregando | `<output class="visually-hidden">Carregando os horários</output>` + 8 esqueletos de horário + esqueleto do card (banner e linha). |
| Erro | `FormNotice` de erro e botão "Tentar novamente" (como hoje). |
| Sem horário livre no dia | `FormNotice` info "Não há horários livres neste dia." + a introdução "Dias com horário livre mais próximos:" + **chips** de dia (abaixo). O card da profissional continua. |
| Lista | Card da profissional + grade de horários. |

**Chips de sugestão de dia:** trocar o `Button` (o botão "shiny" é a ação principal; três dele
pesam demais) por `<button type="button" class="chip">`. Mantém o nome acessível atual (por
exemplo "Terça-feira, 24 de novembro", os testes dependem) e o `onClick`. Estilo: pílula,
`min-height: 2.75rem`, `padding-inline: var(--space-4)`, borda `color-mix(in srgb,
var(--accent) 45%, transparent)`, `--text-sm`; hover: fundo `color-mix(in srgb, var(--accent)
12%, transparent)`; foco: anel global. Lista com `flex-wrap`, vão `--space-2`.

**`ProfessionalCard` (com a foto e o banner reais; os placeholders deixam de existir neste card):**

Estrutura nova:

```jsx
<article className="professional-card" aria-label={`${content.label}: ${name}`}>
  <div className="professional-card__banner">  {/* banner: <img> (ver 7.11) */}
  <div className="professional-card__body">
    <span className="professional-card__photo">  {/* foto: <img alt=""> */}
    <div className="professional-card__text">
      <p className="professional-card__name">{name}</p>
      <ul className="professional-card__registrations"> … li por registro … </ul>
    </div>
  </div>
</article>
```

Contratos de teste a manter: o nome em um elemento próprio; **uma única `<ul>`** dentro do
card, com um `<li>` por registro (`CRO-PB 11782`, `PB-EPAO-1329`); nenhuma outra lista.

| Parte | Especificação |
| --- | --- |
| Card | `overflow: hidden; border: 1px solid var(--border); border-radius: var(--radius-md); background-color: var(--surface-inset)`. |
| Banner | `aspect-ratio: 4 / 1` (77 px em 309 px de largura); em `(min-width: 80rem) and (max-height: 44rem)`, `6 / 1`. Fundo de reserva: o degradê da marca de hoje (`linear-gradient(120deg, var(--color-mocha-600), color-mix(in srgb, var(--color-amber) 55%, var(--color-mocha-700)))`), que aparece até a imagem carregar. A `<img>` ocupa tudo: `width: 100%; height: 100%; object-fit: cover`. |
| Enquadramento do banner | A figura está no centro (x≈52%) e o rosto a 31% da altura. `object-position: 50% 17%` em 4:1 e `50% 23%` em 6:1 colocam o rosto no meio da faixa (fórmula: `p = (0,31·H − crop/2) / (H − crop)`, com a altura `H` e o recorte `crop` em px da imagem escalada). Conferir na tela: o rosto não pode ser cortado. |
| Acabamento do banner | O banner é claro (creme e dourado) sobre uma tela escura e atrairia o olhar para a última coluna. Suavizar com `filter: brightness(0.88)` na `<img>` e um degradê por cima, no pé (`::after`, `linear-gradient(180deg, transparent 40%, var(--surface-panel))`), que funde a imagem com o corpo do card. |
| Corpo | `display: grid; grid-template-columns: 3.5rem minmax(0, 1fr); column-gap: var(--space-3); align-items: start; padding: var(--space-2) var(--space-3) var(--space-3)`. |
| Foto | 3,5 rem, círculo, `margin-top: -1.75rem` (metade sobre o banner), `border: 3px solid var(--color-mocha-700)` (recorte limpo contra o painel; usar a mesma cor do fundo do painel) e um anel externo `box-shadow: 0 0 0 1px color-mix(in srgb, var(--color-champagne) 45%, transparent)`; `object-fit: cover`. Recorte da foto: ver 7.11 (rosto no centro, já quadrado). |
| Nome | Bodoni, `--text-lg`, `line-height: 1.14`, `--heading`. |
| Registros | `--text-xs`, `--tracking-label`, `--text-muted`, em linha, vão `--space-3`. Sem o rótulo "Profissional" visível: ele continua no `aria-label` do card (decisão: a foto, o nome e o CRO já dizem o que é; economiza 16 px). |
| Altura | banner 77 + corpo 62 = cerca de 139 px (era 190). |

Estados: carregando = esqueleto do card (banner + círculo + duas linhas); a imagem do banner e a
foto têm `width`/`height`, então não há salto. Sem estados interativos (o card não é link).

Enquanto as imagens finais não entram (último item do checklist), manter as etiquetas
`PlaceholderNote` no canto superior direito do **banner** (empilhadas, 20 px cada), que não
cobrem texto. Quando as imagens entrarem, **as etiquetas e as strings `photoNote`/`bannerNote`
são removidas** deste card.

**`ServiceSummary` (resumo de duração e valor):**

Contratos de teste a manter: `<dl>` com `dt` "Duração média" e "Valor" e o `dd` como
`nextElementSibling` do `dt`; o contêiner **sempre montado** e sem filhos
quando não há procedimento (na implementação ele deixou de ser `aria-live`: a região viva é só
o resumo da ação, ver `design-system.md`); (a etiqueta de valor de exemplo **saiu**, seção 9.6) o `dd` do
valor; a frase do pagamento. O texto `a confirmar com a clínica` continua nos dois casos.

| Parte | Especificação |
| --- | --- |
| Moldura | Sem caixa: `border-top: 1px solid var(--border); padding-top: var(--space-3)`. (Fim do cartão dentro de cartão.) |
| Linhas | Cada item é uma linha com rótulo à esquerda e valor à direita: `display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-3)`; altura 32 px (28 px no modo compacto). |
| Rótulo (`dt`) | `--text-xs`, caixa alta, `--tracking-label`, `--text-muted`. |
| Valor (`dd`) | Bodoni, `--text-lg`, `--heading`, `tabular-nums`; sem etiqueta ao lado (seção 9.6). Sem `priceCents` no banco: "a confirmar com a clínica": Montserrat, `--text-sm`, `--text-muted`, sem Bodoni (classe `service-summary__value--pending`). |
| Pagamento | `--text-xs`, `--text-muted`, `line-height: var(--leading-snug)`, duas linhas no máximo em 309 px. |
| Região vazia | `:empty` continua anulando o vão: `margin-block-start: calc(var(--panel-gap) * -1)`. |
| Entrada | `opacity` 0 a 1 em 200 ms ao aparecer o procedimento (o conteúdo, não a região). Sem movimento: instantâneo. |

### 4.8 Área de confirmação e botão Agendar (`.scheduling__action`)

É um **filho direto do `<form>`** (necessário para o `position: sticky` valer a página inteira) e
o último item da grade (`grid-area: action`).

Marcação:

```jsx
<div className="scheduling__action" data-ready={canSubmit}>
  {submitError && <FormNotice tone="error">{submitError}</FormNotice>}
  {!online && <FormNotice tone="info">…</FormNotice>}
  <p className="scheduling__summary" role="status">…resumo ou o que falta…</p>
  <Button type="submit" variant="solid" disabled={!canSubmit}>{sending ? 'Enviando' : 'Agendar'}</Button>
</div>
```

**Texto do resumo (`.scheduling__summary`):**

| Situação | Conteúdo |
| --- | --- |
| Falta alguma escolha | "Falta escolher: dia, procedimento e horário." (só o que falta, juntado com vírgula e "e"). `--text-muted`. |
| Tudo escolhido | Linha 1, `<strong>`, `font-weight: 500`, `--text`: dia curto e hora, por exemplo "sex., 27 de nov. · 14:00" (formatar com `Intl.DateTimeFormat` no fuso da clínica, como os outros formatadores de `clinicDate.js`). Linha 2, `<span>`, `--text-xs`, `--text-muted`: o nome do procedimento. A profissional não entra aqui (já está no card ao lado). |

Em `≥ 80 rem` a `<strong>` e o `<span>` ficam na mesma linha ("sex., 27 de nov. · 14:00 · Rinomodelação");
abaixo disso, cada um na sua linha.

**Desktop largo (≥ 80 rem):** sem moldura de painel; `display: grid; gap: var(--space-3)`;
`position: sticky; bottom: var(--space-3); align-self: end`; o botão ocupa a largura toda da
coluna. Como o bloco é sticky, se a página precisar rolar (por exemplo, mês de seis semanas ou
nome longo), o botão continua visível.

**Abaixo de 80 rem (barra flutuante):**

| Parte | Especificação |
| --- | --- |
| Posição | `grid-column: 1 / -1; position: sticky; bottom: max(var(--space-3), env(safe-area-inset-bottom)); z-index: 5`. |
| Aparência | `display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--space-3); padding: var(--space-3); border: 1px solid var(--border-strong); border-radius: var(--radius-lg); box-shadow: var(--shadow-lg)`. Vidro (`glass`, **sem** `glass--fluted`): `background-color: color-mix(in srgb, var(--color-espresso-900) 78%, transparent); backdrop-filter: blur(16px) saturate(1.4)` (e `-webkit-`). Fallback sem `backdrop-filter`, com `prefers-reduced-transparency: reduce` ou `prefers-contrast: more`: fundo `var(--color-espresso-800)` opaco, sem desfoque. `forced-colors`: borda `CanvasText`, fundo `Canvas`. |
| Avisos | `FormNotice` de erro e de offline ocupam a linha inteira (`grid-column: 1 / -1`), acima do resumo. |
| Botão | `min-width: 7.5rem`. |
| Foco não coberto | `scroll-margin-block-end: 6.5rem` nos controles do formulário, para a barra não tapar o item focado. |
| Avisos da PWA | `body:has(.pwa-notice) .scheduling__action { position: static }`. |

**Estados do botão e da área:**

| Estado | Visual e comportamento |
| --- | --- |
| Incompleto | Botão `disabled` (opacidade 50%, padrão do design system), e o resumo diz o que falta. O botão deixa de "parecer quebrado" porque a frase ao lado explica. (O CLAUDE.md, seção 3.4, exige o botão só com tudo escolhido; a regra do Web Interface Guidelines de manter o botão ativo foi **descartada** por isso.) |
| Pronto (`data-ready="true"`) | Botão habilitado, `variant="solid"`. O resumo troca para a escolha. Transição de `opacity` do botão em 260 ms. |
| Pressionado | O próprio do `Button` (desce 1 px). |
| Enviando | Texto "Enviando", `disabled`, `aria-busy="true"`, `cursor: progress`. |
| Sem conexão | `FormNotice` info (texto atual de `pwaContent.scheduling`) e botão `disabled`. |
| Erro | `FormNotice` de erro (`role="alert"`) na área, acima do resumo; só um `alert` visível por vez (os testes usam `findByRole('alert')`). |
| Horário tomado | Mensagem de erro (sem a palavra "abaixo"), horário limpo, lista recarregada (já é o comportamento atual). |

Movimento: a troca do texto do resumo é um `opacity` de 160 ms; nada se move em loop. Sem
movimento: troca instantânea.

### 4.9 Esqueletos e carregamento (padrão para todas as telas)

Classe `.skeleton` (em `PatientPage.css`, `@layer components`): `display: block; border-radius:
var(--radius-sm); background-color: color-mix(in srgb, var(--color-ivory) 8%, transparent)`.
Pulso de opacidade (0,5 a 1) com `animation: skeleton-pulse 1.4s steps(42) infinite alternate`
(30 quadros por segundo, regra do design system para movimento contínuo), **só** com
`prefers-reduced-motion: no-preference`; com movimento reduzido, bloco parado a 70%.

- Todo bloco de esqueleto é `aria-hidden="true"`. A região fala por um `<output
  class="visually-hidden">` com o texto atual ("Carregando os procedimentos", "Carregando os
  horários", etc.).
- **Catálogo carregando** (Agendar): renderizar o mesmo `<form class="scheduling">` e os mesmos
  três `StepPanel` (estado `todo`), com esqueletos dentro: 35 células no calendário, 8 barras na
  lista, o bloco de horários. Assim a grade e as alturas não mudam quando os dados chegam, e
  **não há desmontagem** (a entrada de 4.10 não se repete).
- Mostrar o esqueleto só depois de 150 ms de espera (evita piscar em resposta rápida).
- Minha agenda e Histórico: dois cartões de esqueleto com a forma do `AppointmentCard`.

### 4.10 Movimento da área (uma linguagem só)

Mesma curva do site (`--ease-out`), distâncias curtas.

| O quê | Como | Sem movimento |
| --- | --- | --- |
| Entrada da página | Uma sequência, uma vez ao montar: cabeçalho da página, os três painéis e a ação. `opacity` 0 a 1 e `translateY(10px)` a 0, `--duration-slow` (620 ms), atraso de 70 ms entre um e outro (`animation-delay: calc(var(--enter-index) * 70ms)`, `animation-fill-mode: both`). | Sem animação: tudo já visível. |
| Troca de passo | Anel do painel atual (260 ms), check no emblema (180 ms). | Instantâneo. |
| Escolhas | Dia, linha, horário: 140 a 180 ms (4.4 a 4.6). | Instantâneo. |
| Resumo e ação | Fade de 160 a 200 ms. | Instantâneo. |
| Esqueletos | Pulso (4.9). | Parados. |

Tudo dentro de `@media (prefers-reduced-motion: no-preference)`. Nada anima na rolagem.

### 4.11 `BookingSuccess` (o pico da jornada)

Estrutura e textos atuais mantidos, na mesma ordem. Contratos de teste: `heading` "Pedido enviado"
recebe o foco; o dia ("Sexta-feira, 20 de novembro") e a hora ("09:00") em elementos próprios e
**únicos** na tela; os textos "Solicitado: aguardando confirmação da clínica." e "A clínica vai
confirmar pelo WhatsApp."; nenhuma palavra "confirmado" nem "pagamento" na tela; o link "Ver minha
agenda".

Composição (largura máxima de 40 rem, alinhada à esquerda da área, sem centralizar):

```
┌ GlowCard ─────────────────────────────────────────────┐
│ (✓)  Pedido enviado                                     │   título Bodoni --text-2xl
│                                                         │
│  Sexta-feira, 27 de novembro                            │   --text-sm, muted
│  14:00                                                  │   Bodoni 42 px, champanhe
│  Rinomodelação  ·  Brunna Emanuelly                     │   --text-md
│ ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄ │   filete tracejado (o "bilhete")
│ (⏱) Solicitado: aguardando confirmação da clínica.      │   ícone Clock + texto, peso 500
│     A clínica vai confirmar pelo WhatsApp.              │
│ [ VER MINHA AGENDA ]  [ AGENDAR OUTRA CONSULTA ]        │
└─────────────────────────────────────────────────────────┘
```

| Parte | Especificação |
| --- | --- |
| Cartão | `GlowCard` com `--glow-radius: var(--radius-xl)`, `padding: var(--space-6)`, fundo `--surface-panel`. É o **único** brilho que segue o ponteiro nesta tela. |
| Ícone | `CircleCheck` de 2,5 rem em **champanhe** (não esmeralda: o pedido está "solicitado", não confirmado; o verde é de horário escolhido/confirmado e induziria a erro). Anel de 1 px champanhe a 40% em volta. |
| Resumo | Dia em `--text-sm` muted; hora em Bodoni 42 px (`tabular-nums`), champanhe (como o relógio do cartão de consulta); procedimento e profissional em `--text-md`, cada um em um elemento próprio (`dd`), lado a lado com vão de `--space-4` (quebram para baixo se faltar espaço). Os rótulos atuais ("Procedimento", "Dia", "Horário", "Profissional") continuam como `dt` da lista de definição, mas ficam `visually-hidden` (o conteúdo já é óbvio); o leitor de tela segue lendo a lista. |
| Filete | `border-top: 1px dashed var(--border-strong)` entre o resumo e o estado. |
| Estado | Ícone `Clock` (o mesmo do cartão de consulta "solicitado") + o texto de estado em `font-weight: 500`; abaixo, a frase do WhatsApp em `--text-muted`. |
| Ações | "Ver minha agenda" `solid`; "Agendar outra consulta" `outline`. Em celular, empilhados, largura total. |
| Foco | O título recebe o foco ao montar (como hoje) com `scroll-margin-top: calc(var(--header-height) + var(--space-4))`. |

Movimento (uma vez, ao montar): o anel e o check do ícone entram com `opacity` e `scale` (0,7
a 1, 420 ms, `--ease-out`); resumo, filete e ações sobem 8 px com 50 ms entre eles. Sem
movimento: tudo parado.

---

## 5. Diretrizes das outras páginas

### 5.1 Minha agenda e Histórico (`AppointmentCard`)

Cartão horizontal em vez de pilha (K).

- A partir de `md`: `grid-template-columns: 5.5rem minmax(0, 1fr) auto`, `align-items: center`,
  vão `--space-5`, padding `--space-4 --space-5`. Altura cerca de 110 px.
  - **Coluna 1, bloco de data** (decorativo, `aria-hidden="true"`): dia da semana curto
    (`--text-xs`, caixa alta), número do dia em Bodoni 40 px champanhe, mês curto (`--text-xs`).
    Fecha com um filete vertical (`border-right: 1px solid var(--border)`). Serve para varrer a
    lista pelo número do dia. O texto completo continua no `<time dateTime>` visível.
  - **Coluna 2**: o `<time>` com os dois spans atuais (dia por extenso e hora), a hora em Bodoni
    `--text-xl`; embaixo, procedimento (`--text-md`) e profissional (`--text-sm` muted), cada um
    no seu `dd`.
  - **Coluna 3**: o estado e as ações, alinhados à direita (abaixo de `md`, empilhados abaixo).
- Estado como **etiqueta** (pílula com borda de 1 px, ícone + texto, `--text-xs`, `font-weight: 500`),
  nunca só cor: `REQUESTED` borda `--color-amber` (ícone `Clock`); `CONFIRMED` borda `--slot-selected`
  (ícone `CircleCheck`, e o verde é o do CLAUDE.md para confirmado); `CANCELLED` borda `--slot-busy`
  (ícone `CircleX`, texto riscado não); `COMPLETED` borda `--border-strong` (ícone `CheckCheck`).
  O texto atual de cada estado continua (`statusLabels`); "Confirmado" fica em elemento próprio.
- Ações (cancelar ou "falar com a clínica") numa faixa embaixo, com filete, como hoje, mas o
  botão "Cancelar consulta" é `outline` e o parágrafo de aviso `--text-sm`.
- Cancelado e realizado: fundo transparente e borda `--border` (já é assim); a data em
  `--text-muted`.
- Lista: `max-width: 56rem`, vão `--space-3`. Histórico: igual; "Carregar mais" centralizado
  abaixo da lista.
- **Vazio** (Minha agenda): painel de `max-width: 38rem` com o ícone `CalendarPlus` de 28 px
  (`--text-muted`, decorativo), a frase atual e o botão `solid` "Agendar consulta". Sem
  ilustração.
- **Carregando**: dois esqueletos (4.9). **Erro**: `FormNotice` + "Tentar novamente".
- O aviso de cancelamento (`agenda__notice`) ganha `scroll-margin-top`.
- Contratos de teste: `getByText('Botox')` único; `getByText('14:00')` único; `Confirmado`
  em elemento próprio. O bloco de data decorativo mostra "25" e "nov.", que não colidem.

### 5.2 Perfil

- Painel de `max-width: 44rem`. Dentro, grade de 2 colunas a partir de 40 rem: **Nome** e
  **Telefone** lado a lado; **E-mail** (somente leitura) em largura total. Vão `--space-4`.
- Botão "Salvar alterações" `solid`, alinhado à esquerda, no pé do painel. `disabled` (opacidade
  50%) enquanto não há mudança, como hoje.
- "Sair": painel próprio, discreto (`border-style: dashed`), `max-width` igual, botão `outline`.
  Sem texto novo.
- Campo somente leitura: texto `--text-muted`, cursor padrão. Sem mudança de lógica.

### 5.3 A clínica (correção da grade)

Os três cartões deixam de ser uma grade 2×2 com órfão.

- **Abaixo de `md`**: coluna única.
- **De `md` a 79,99 rem**: `grid-template-areas: "whatsapp whatsapp" "address hours"`. O
  WhatsApp vira uma **faixa larga** (ícone e número à esquerda, botão à direita); abaixo, Endereço
  e Horário com a mesma altura (`align-items: stretch`).
- **A partir de 80 rem**: três colunas iguais numa linha (`repeat(3, minmax(0, 1fr))`), na ordem
  do DOM (WhatsApp, Endereço, Horário), todas da mesma altura.
- Ordem do DOM inalterada (a ordem visual das áreas segue a do DOM).
- Cartão (`patient-panel` com `GlowCard`, `--glow-radius: var(--radius-lg)`): ícone dentro de um
  círculo de 2,75 rem (`background: color-mix(in srgb, var(--accent) 12%, transparent)`, ícone
  de 22 px, traço 1,25); rótulo `--text-xs` em caixa alta; valor em destaque: o número do
  WhatsApp em Bodoni `--text-xl`; o endereço em `--text-lg`; os horários em Bodoni `--text-lg`.
  Botões no pé (`margin-top: auto`), `justify-self: start`.
- Horário de atendimento: cada linha é `dt` (dia, `--text-sm` muted) e `dd` (períodos, Bodoni
  `--text-lg`). Contrato de teste: os textos exatos "Segunda a sexta", "09h às 12h e 14h às
  19h", "09h às 13h".
- Botões: "Conversar no WhatsApp" `solid`, "Como chegar na clínica" `outline` com o ícone
  `Navigation` (como hoje).

---

## 6. Microcopy

Só onde muda ajuda. Nada de informação nova da clínica.

| Onde | Hoje | Passa a ser | Por quê |
| --- | --- | --- | --- |
| `submit.incomplete` (frase fixa) | "Escolha o dia, o procedimento e o horário para agendar." | Dinâmica: **"Falta escolher: dia, procedimento e horário."** com só o que falta ("Falta escolher: horário.", "Falta escolher: dia e horário."). | Diz o que falta (H1, H9). |
| `slots.pickPrompt` | "Escolha o dia e o procedimento para ver os horários." (única) | Três: nenhuma escolha, a atual; só o dia escolhido: **"Escolha o procedimento para ver os horários."**; só o procedimento escolhido: **"Escolha o dia para ver os horários."** | Específico. |
| `errors.slotUnavailable` | "...Os horários abaixo foram atualizados: escolha outro." | **"Esse horário acabou de ser reservado por outra pessoa. Os horários foram atualizados: escolha outro."** (os testes buscam "acabou de ser reservado") | A lista fica acima do botão. |
| `calendar.legend` | "Dias riscados não têm horário livre." | **"Dias riscados não têm horário livre. O ponto marca hoje."** | Explica a marca nova. |
| Título do passo 3 | "Horários disponíveis" | **"Horário"** (já existe em `steps.time`) | Paralelo com "Dia" e "Procedimento". |
| Texto oculto dos passos | não existe | "passo 1 de 3", "concluído" (só leitor de tela) | O progresso não fica só visual. |
| Resumo da ação | não existe | "sex., 27 de nov. · 14:00" e o nome do procedimento | Confirmar o que se escolheu (H5, H6). |
| Etiquetas de imagem do card da profissional | (existiam, enquanto as fotos não chegaram) | **Removidas** (as fotos são reais) | Pedido do usuário. |
| `alt` do banner | (não existe) | **"Recepção da Brilhant Clinic, com o consultório ao fundo."** (em `content/scheduling.js`, `professional.bannerAlt`) | Descreve a imagem; o nome já está em texto ao lado. |
| `alt` da foto | (não existe) | `alt=""` (decorativa: o nome da profissional é o texto do lado) | Evita ler o nome duas vezes. |

Manter: o intro da página (as duas frases), todos os textos de estado do agendamento, de erro,
de cancelamento, "Agendar", "Enviando", "Duração média", "Valor", a frase do
pagamento. A convenção do projeto é sentença-caso, sem reticências no "Carregando"/"Enviando";
mantida.

---

## 7. Checklist de implementação (Frontend Developer)

### 7.1 Ordem e arquivos

1. **Tokens e base.** Acrescentar os tokens de 4.0 em `frontend/src/styles/tokens.css`. Em
   `PatientPage.css`: `.patient-panel` com os tokens novos, `.skeleton` e `@keyframes
   skeleton-pulse`, entrada de 4.10. Em `PatientPage.jsx`: `h1` com `--text-page-title`, vão menor.
2. **`PatientLayout`** (`.jsx` e `.css`): tirar `container`, largura de 80 rem, barra de 12 rem,
   fundo, sticky, abas com máscara (4.1).
3. **`StepPanel`** (criar `components/StepPanel/StepPanel.jsx` e `.css`).
4. **`SchedulingPage`** (`.jsx` e `.css`): grade com áreas (3.2 a 3.4), três `StepPanel`, estado
   dos passos, `scheduling__action` como filho direto do form, esqueletos com o mesmo form,
   resumo da ação, "o que falta" dinâmico. Mover o `<ServiceSummary>` para dentro do painel do
   passo 3 (via `SlotsSection` ou como irmão no painel). Remover `.scheduling__submit`.
5. **`Calendar`** (`.jsx` mínimo e `.css`): 4.4.
6. **`ServicePicker`** (`.jsx` com a marca e `.css`): 4.5.
7. **`TimeSlots`** (`.css`): 4.6.
8. **`SlotsSection`** (`.jsx` e `.css`), **`ProfessionalCard`** (`.jsx`, `.css`) e
   **`ServiceSummary`** (`.css`): 4.7. Chips de sugestão. Deixar as `PlaceholderNote` do card
   até o item 11.
9. **`BookingSuccess`** (`.jsx` com `GlowCard` e `.css`): 4.11.
10. **`AppointmentCard`**, `AgendaPage`, `HistoryPage`, `ProfilePage`, `ClinicInfoPage` (`.jsx` e
    `.css`): seção 5. Textos novos em `content/scheduling.js`.
11. **Documentação:** atualizar `docs/design-system.md` (seção "Área do paciente (fase 3)": o novo
    quadro de passos, a barra de ação, os tokens novos, as imagens reais; "Imagens provisórias").
12. **Verificação** (7.3), **testes** (7.4) e, por último, **as imagens** (7.5).

### 7.2 Critérios de aceitação verificáveis

Medir com `agent-browser`, depois de escolher dia, procedimento e horário:

- **1536×730:** os três painéis e o botão "Agendar" aparecem **sem rolar a página**
  (`document.documentElement.scrollHeight <= innerHeight + footer`; o botão com `getBoundingClientRect().bottom <= innerHeight`).
- **1366×657:** com o modo compacto por altura, o botão aparece sem rolar. Sem o modo compacto
  ele não cabe (cerca de 25 px a mais), então o modo compacto é parte do aceite.
- **1920×969:** a área principal fica em 1056 px de largura e os três painéis alinhados.
- As três colunas terminam na **mesma altura** (diferença de 0 px entre as bordas inferiores
  dos painéis do passo 1, 2 e do bloco 3 + ação).
- A borda esquerda da barra lateral e a da logo do cabeçalho coincidem (±2 px) em 1366 e 1536.
- 1024×768 e 768×1024: calendário e procedimento lado a lado; passo 3 em faixa larga; a barra
  de ação fixa visível; sem rolagem horizontal.
- 390×844 e 320×568: coluna única; célula de dia com 44 px de altura; barra de ação visível
  sem cobrir o conteúdo ao fim da página; sem rolagem horizontal; sem texto cortado.
- Barra de ação **nunca** cobre o item focado ao navegar com Tab (conferir os horários e o
  último procedimento).
- Com um aviso da PWA visível (offline), a barra de ação deixa de ser fixa e o aviso não a cobre.
- O calendário: dia passado **sem risco**; dia sem horário riscado; durante o carregamento
  **nenhum** dia riscado; hoje com ponto; selecionado preenchido.
- Estado dos passos: com nada escolhido o passo 1 é `current`; ao escolher o dia, o 1 vira
  `done` (check) e o 2 `current`; ao escolher o procedimento, o 2 `done` e o 3 `current`; ao
  escolher o horário, os três `done` e o botão habilitado.
- O resumo muda: sem escolha diz o que falta; com tudo, mostra dia, hora e procedimento.
- Estados cobertos e **vistos na tela**: carregando (esqueleto), sem horários no dia (com os
  chips), dia riscado, horário ocupado, erro de catálogo, erro de horários, erro ao agendar,
  horário tomado, sem conexão, sucesso.
- Teclado: Tab percorre calendário, procedimentos, horários, botão; setas, Home, End, PageUp e
  PageDown no calendário como antes; setas nos rádios; o foco é sempre visível.
- `prefers-reduced-motion: reduce`: nenhuma entrada, transição ou pulso; tudo visível e correto.
- `prefers-reduced-transparency` e `forced-colors`: a barra de ação opaca e legível.
- Contraste (calcular): texto do painel sobre `--surface-panel` ≥ 4,5 : 1; texto `--text-muted` ≥
  4,5 : 1; `--button-ink` sobre champanhe ≥ 4,5 : 1; tinta sobre esmeralda 8,8 : 1.
- Alvos de toque de 44 px em celular (dias, linhas, horários, chips, abas, botões).
- Nenhum `transition: all`, nenhuma cor/espaço/raio solto fora de token, nenhum `backdrop-filter`
  fora da barra de ação, CSS em `@layer components`/`layout`/`pages`, sem Tailwind.
- Verificar também (não verificado por mim): se, ao trocar de página da área, a rolagem volta ao
  topo (nas capturas de Minha agenda e Perfil o título apareceu sob o cabeçalho fixo; pode ser só
  efeito da automação).

### 7.3 Verificação

`npm run lint` e `npm run build` em `frontend/`. Capturas em 320, 390, 768, 1024, 1366×657,
1536×730 e 1920×969, com teclado e com movimento reduzido. Nenhum agendamento real: parar antes
de clicar em "Agendar" (ou usar o mock dos testes).

### 7.4 Testes que precisam ser conferidos (`npm test`)

`routes/patient.routes.test.jsx` e os componentes dependem destes contratos; **manter** ou
atualizar de propósito:

- Papéis e nomes: `radio "Botox"`, `button "09:00"` e `"10:00 ocupado"`, `button "Agendar"`,
  `button "Terça-feira, 24 de novembro"` (os chips), `heading` nível 1 "Agendar consulta", nível 3
  "Dezembro de 2026" (título do mês), `button "Mês anterior"`, `"Próximo mês"`, "Tentar novamente".
- Textos: "Odontologia", "Harmonização facial", "Duração média" e "Valor" (com `dd` como irmão
  seguinte), "pagamento é feito direto com a clínica", "Não há horários livres
  neste dia.", "Dias com horário livre mais próximos:", "Pedido enviado", "Solicitado: aguardando
  confirmação da clínica.", "A clínica vai confirmar pelo WhatsApp.", "Agendar exige conexão".
- `ProfessionalCard`: nome e **uma só lista** com os dois registros.
- `findByRole('alert')` exige **um só** alerta por vez.
- **Precisam mudar** (de propósito): as linhas 255 e 256 do `patient.routes.test.jsx`
  (`getByText('Foto provisória')` e `getByText('Banner provisório')`), pois o card deixa de ter
  etiquetas. Trocar por: a `<img>` do banner com o `alt` novo e a existência da foto (`img` com
  `alt=""`, que não tem papel; conferir por `container.querySelector`).

### 7.5 Último item: foto e banner reais da profissional

Executar **no fim**, depois dos outros itens, pelo Frontend Developer (por decisão do usuário).
Não foi processado nem copiado nada neste plano.

Imagens enviadas pelo usuário (da profissional, com autorização dela, segundo ele):

| Arquivo | Dimensões | Conteúdo | Uso |
| --- | --- | --- | --- |
| `C:\Users\Caio Bruno\Downloads\BRUNNA-AGENDAMENTO.jpg` | 1284 × 2230 | Retrato em pé, terno vinho e blusa branca, fundo cinza-escuro em degradê; rosto a ~50% x e 33% y. | **Foto** (círculo de 3,5 rem no card). |
| `C:\Users\Caio Bruno\Downloads\Banner-brunna.jpg` | 1320 × 767 | A profissional na recepção, luz quente em faixa ondulada, arco com o consultório ao fundo, balcão à esquerda; figura no centro (x≈52%), rosto a ~31% y. | **Banner** do card (faixa 4:1 e 6:1). |

Decisões de design (lidas nas duas imagens):

- **Foto:** o retrato é vertical e o círculo é pequeno (56 px). Com `object-fit: cover` em
  um quadrado, o rosto ficaria com cerca de 17 px: pouco. O script faz um **recorte quadrado
  centrado no rosto**: região de 800 × 800 px com centro em aproximadamente (x 650, y 790) da
  imagem original (cabeça, ombros e a gola do terno, sem as mãos). Conferir o resultado olhando a
  imagem; ajustar o centro se o rosto sair descentrado. O fundo cinza do retrato combina com o
  painel escuro; o terno vinho é a única cor quente forte do card, o que ajuda a identificá-la.
- **Banner:** é claro (creme e dourado) e quente; combina com a paleta, mas é o ponto mais
  luminoso da tela. Por isso o acabamento de 4.7 (`brightness(0.88)` e o degradê no pé). Em 4:1 e
  6:1 a faixa corta o balcão e o piso e mantém rosto, ombros e a luz em faixa. Os dois recortes
  são feitos no CSS (`object-position`), então **uma imagem só** serve para todos os tamanhos.
- Foto e banner mostram a mesma pessoa (retrato de perto e ambiente). Mantidos os dois porque
  o usuário pediu a foto e o banner da clínica para o card (CLAUDE.md, seção 3.4).

Passos:

1. **Originais** copiados para `frontend/assets-source/agendamento/` (por exemplo
   `brunna-agendamento.jpg` e `banner-brunna.jpg`). Acrescentar
   `frontend/assets-source/agendamento/` ao `.gitignore`, na lista junto de
   `frontend/assets-source/login/`, atualizando o comentário ("e a profissional").
2. **Script** `frontend/scripts/generate-agendamento-photos.py`, no padrão de
   `generate-register-photo.py`: docstring com origem, saídas e uso; `ImageOps.exif_transpose`
   antes de tudo; `convert("RGB")`; reamostragem `LANCZOS`; gravação **sem metadados** (colar os
   pixels numa imagem nova); `webp` `quality=84` e `method=6`; imprimir nome e dimensões.
3. **Saídas** em `frontend/public/images/agendamento/`:
   - Foto (recorte quadrado de 800 × 800 do passo 1): `brunna-foto-160.webp` e
     `brunna-foto-320.webp` (160 px cobre 56 px a 2x e 72 px a 2x; 320 cobre 3x e o uso futuro em
     96 px).
   - Banner (sem recorte, só reduzido): `brunna-banner-720.webp` (720 × 418) e
     `brunna-banner-1320.webp` (1320 × 767, a largura original, sem ampliar). Exibido em até
     350 px de largura: 720 cobre 2x; 1320 cobre 3x.
4. **Marcação:**
   - Banner: `<img src="/images/agendamento/brunna-banner-720.webp" srcset="…-720.webp 720w,
     …-1320.webp 1320w" sizes="(min-width: 48rem) 20rem, calc(100vw - 4rem)" width="1320"
     height="767" alt={content.bannerAlt} loading="lazy" decoding="async" />`. (`width` e `height`
     da imagem original; o contêiner reserva o espaço com `aspect-ratio`.) `loading="lazy"` porque
     o card só aparece depois de dia e procedimento escolhidos, fora da primeira tela.
   - Foto: `<img src="/images/agendamento/brunna-foto-160.webp" srcset="…-160.webp 160w,
     …-320.webp 320w" sizes="3.5rem" width="320" height="320" alt="" decoding="async" />`:
     `alt=""` porque é decorativa e o nome da profissional é texto ao lado. (Se um dia a foto
     aparecer sem o nome, dar `alt` com o nome.)
   - Remover as duas `PlaceholderNote` do `ProfessionalCard` e as strings `photoNote` e
     `bannerNote` de `content/scheduling.js` (e do que mais as use).
   - Trocar o bloco do ícone `UserRound` pela `<img>` (o ícone sai).
5. **Fora do cache do service worker**, como `images/login/`: em `frontend/pwa.config.js`, no
   `urlPattern` do `runtimeCaching`, acrescentar
   `!url.pathname.startsWith('/images/agendamento/')` e atualizar o comentário (a profissional no
   login **e no agendamento**); `globIgnores: ['images/**']` já deixa as imagens fora do
   pré-cache. Acrescentar o caso em `pwa.config.test.js` (hoje há um para `/images/login/`).
6. **Documentação:** em `docs/design-system.md`, seção "Imagens provisórias", registrar as duas
   imagens, o script, o recorte e que não entram no cache; atualizar os testes do item 7.4.
7. Conferir em 320, 390, 768 e 1366: o rosto do banner nunca é cortado; a foto circular mostra o
   rosto inteiro; sem salto de layout ao carregar; `npm run build`.

---

## 8. Riscos e decisões

### 8.1 Precisam de decisão do usuário

1. **Foto e banner reais no CLAUDE.md.** O CLAUDE.md (seção 3.4, "Utilizar placeholders até que as
   imagens sejam fornecidas") e o item 8 da lista de decisões ficam desatualizados. O agente
   principal deve registrar que a foto do agendamento e o banner são da profissional, enviados
   em 2026-11-24 com a autorização dela, segundo o usuário (como já foi feito com a foto do login).
2. **Banner por profissional ou da clínica?** Hoje o card repete banner e foto por profissional.
   Com uma só profissional não importa. Se entrar mais gente, o banner deve virar da clínica (um
   só, fora do card) e a foto vir do banco junto com os registros.
3. **Ordem dia, depois procedimento.** O CLAUDE.md fixa essa ordem, e o plano a respeita
   (numeração 1, 2, 3). Mas o calendário depende do procedimento (`fetchAvailabilityDays` leva
   `serviceId`): trocar de procedimento pode tornar indisponível um dia já escolhido. Hoje o dia
   continua escolhido e a faixa de horários mostra "sem horário". Aceitável? Se não, o certo é
   limpar o dia quando ele deixar de estar disponível (mudança de comportamento, não de design).

### 8.2 Riscos de implementação

- **Altura de 1366×657 é apertada.** As contas dão 617 px com o modo compacto por altura e
  folga de 40 px; sem ele, 682 px. Se na medição passar, as alavancas, em ordem: banner em 8:1,
  vão de 12 px entre os painéis, horários de 36 px, intro do cabeçalho em uma linha mais curta.
  O bloco de ação é sticky, então o botão não fica escondido mesmo no pior caso.
- **`position: sticky` do bloco de ação** exige que o `<form>` e seus pais não tenham `overflow`
  diferente de `visible` (confirmar `.patient-area`, `.patient-area__content`, `main`).
- **`:has()`** na regra do aviso da PWA (`body:has(.pwa-notice)`): o projeto já usa `:has` em
  `ServicePicker.css`; sem suporte, a barra e o aviso se sobrepõem (efeito pequeno e passageiro).
- **`backdrop-filter` da barra de ação** (só abaixo de 80 rem): é a única superfície de vidro da
  tela, num elemento largo mas baixo; o conteúdo sob ela muda com a rolagem. Medir em um celular
  modesto. Se pesar, usar o fundo opaco (já previsto como fallback).
- **Entrada em cascata** não pode repetir quando o catálogo carrega: o `<form>` e os painéis
  precisam ser os mesmos elementos nos estados de carregamento e pronto (4.9).
- **Cinza do ocupado** (4,1 : 1): vale só enquanto o horário é um controle desabilitado com o
  texto "ocupado". Não reutilizar para texto ativo.
- **Largura de 80 rem** para a área do paciente é uma decisão nova (antes 76 rem centralizada).
  Em 1920 a área fica com 1280 px e margens iguais às do cabeçalho; sem sobra desigual.
- **Breakpoints:** três colunas só a partir de 80 rem; de 64 a 79,99 rem a barra lateral e duas
  colunas convivem (conteúdo de 742 px). Se a barra lateral incomodar ali, a alternativa é
  mostrá-la só a partir de 80 rem e usar a faixa de abas abaixo; não adotei para não mexer na
  navegação além do necessário.
- **Rótulo "Profissional" invisível** no card: continua no `aria-label`. Se o usuário sentir
  falta, voltar custa 16 px de altura.
- **Não verificado por mim:** comportamento no Safari/iOS (`env(safe-area-inset-bottom)`,
  `backdrop-filter`, `:has`), leitores de tela (a ordem de leitura e os anúncios do resumo com
  `role="status"` precisam ser ouvidos), e a medição real das alturas no DOM novo.

---

## 9. Revisão de 2026-11-24: vidro, revelação dos passos e brilho

Pedidos do usuário, nas palavras dele: (1) "Faça o calendário e os outros nesse design de vidro
desse prompt... SÓ QUERO QUE VOCÊ COPIE O DESIGN DE VIDRO DO PROMPT, APENAS ISSO"; (2) "Faça os
cards brilhando iguais ao do 'A clínica'"; (3) "Faça com que as etapas do agendamento se revelem a
cada escolha do cliente... no celular/PWA o scroll se redirecione sozinho a cada passo"; (4) tirar
"valor fictício" e qualquer texto parecido.

Esta seção substitui as anteriores onde divergir. Ela foi escrita **depois de ler o código já
implementado** (`SchedulingPage`, `StepPanel`, `Calendar`, `ServicePicker`, `TimeSlots`,
`SlotsSection`, `ProfessionalCard`, `ServiceSummary`, `BookingSuccess`, `AppointmentCard`,
`PatientLayout`, `ClinicInfoPage` e os CSS).

### 9.0 Estado atual e o que muda

| Hoje | Passa a ser |
| --- | --- |
| Painéis do `.patient-panel` são lisos (fundo `--surface-panel`, sem desfoque). Só os cartões de "A clínica" e o `BookingSuccess` são `GlowCard`. A área tem dois brilhos de fundo. | **Todos** os cartões da área são `GlowCard` com o vidro do prompt, sobre um fundo estático de luzes (9.1 a 9.3). |
| Os três passos aparecem juntos desde o início (só muda o anel do passo atual). | Só o passo 1 aparece completo; o 2 e o 3 se revelam a cada escolha (9.5). |
| Mês do calendário em `--text-lg`, dias em quadrados suaves, selecionado em champanhe liso. | Título forte, dias redondos, selecionado em degradê âmbar para champanhe com sombra (9.4.1). |
| O resumo de valor já está sem etiqueta (limpeza do agente principal). | Garantir que nenhum texto fale em "fictício", "provisório", "demonstrativo" (9.6). |

Skills: `design-taste-frontend` e `anti-ui-slop` reaplicadas (já carregadas nesta sessão, não
chamadas de novo) e `design-skills:interaction-design` (estados, gatilho-regras-feedback e fluxo
sem interrupção) para a revelação e a rolagem. O gate e os checadores da `design-taste-frontend`
continuam desligados (decisão do projeto).

**Crítica do plano (anti-slop):** vidro em tudo é, por si só, uma marca de template. O pedido do
usuário manda, então mitiguei: só os contêineres externos têm desfoque (nada de vidro dentro de
vidro); o degradê aparece **uma vez** (o dia escolhido); nenhum ornamento novo; o fundo de luzes
é o do login, que ele já aprovou.

**Não consegui medir a tela implementada ao vivo:** a conta de teste (`teste-design@example.com`)
foi recusada ("E-mail ou senha incorretos") e não criei conta nova. Os orçamentos de altura
abaixo são estimativas; o primeiro item do checklist é medir a linha de base.

### 9.1 Fundo estático de luzes (para o vidro ter o que desfocar)

O vidro só aparece se houver variação de luz atrás. **Sem imagem nova**: as manchas radiais
âmbar e champanhe do login (`AuthShell.css`), estáticas, em `.patient-area` (em
`PatientLayout.css`, no lugar dos dois gradientes atuais), com uma mancha atrás de cada coluna:

```css
background-image:
  radial-gradient(38% 52% at 30% 24%, color-mix(in srgb, var(--color-amber) 36%, transparent), transparent 70%),
  radial-gradient(34% 46% at 82% 10%, color-mix(in srgb, var(--color-amber) 24%, transparent), transparent 70%),
  radial-gradient(40% 46% at 62% 86%, color-mix(in srgb, var(--color-champagne) 14%, transparent), transparent 70%),
  radial-gradient(34% 40% at 6% 100%, color-mix(in srgb, var(--color-champagne) 12%, transparent), transparent 70%);
background-repeat: no-repeat;
```

Sem animação e sem `background-attachment: fixed` (no iOS é instável e caro). Em página alta
(celular), as manchas esticam junto com a altura: continua suave. O pior caso de contraste do
texto marfim fica sobre a mancha âmbar mais forte (36%), com o preenchimento do vidro por cima:
cerca de 12 : 1 (conta: fundo `#593717` com 20% de preto por cima, luminância 0,033).

### 9.2 O vidro do prompt, traduzido (tokens novos em `tokens.css`, `@layer tokens`)

Copiado do prompt, sem a estrutura do componente dele (nada de faixa de dias, abas, botão
Settings, framer-motion, Tailwind, shadcn ou date-fns). Os valores brutos ficam **só no arquivo
de tokens**; os componentes leem os tokens.

| Token | Valor | Vem de (prompt) |
| --- | --- | --- |
| `--glass-fill` | `rgb(0 0 0 / 0.2)` | `bg-black/20` (painel e controles) |
| `--glass-fill-strong` | `rgb(0 0 0 / 0.5)` | só onde o vidro cobre conteúdo que rola (barra de ação abaixo de 80 rem) e no pé do banner da profissional |
| `--glass-fill-dim` | `rgb(0 0 0 / 0.1)` | passo travado e consulta cancelada ou realizada |
| `--glass-border` | `rgb(255 255 255 / 0.1)` | `border-white/10` |
| `--glass-border-dim` | `rgb(255 255 255 / 0.06)` | o mesmo, apagado |
| `--glass-divider` | `rgb(255 255 255 / 0.2)` | `h-px bg-white/20` |
| `--glass-hover` | `rgb(255 255 255 / 0.2)` | `hover:bg-white/20` (dias, setas, horários, chips) |
| `--glass-hover-soft` | `rgb(255 255 255 / 0.1)` | o mesmo, para linhas largas (procedimentos) |
| `--glass-icon` | `rgb(255 255 255 / 0.7)` | `text-white/70` (ícones das setas) |
| `--glass-label` | `rgb(255 255 255 / 0.6)` | `text-white/50` do dia da semana, **subido para 0,6** por contraste (0,5 dá cerca de 4,4 : 1 sobre a mancha âmbar; 0,6 dá cerca de 5,9 : 1) |
| `--glass-blur` | `24px` (`16px` abaixo de 48 rem) | `backdrop-blur-xl`; no celular 16 px, por custo (ver 9.3) |
| `--glass-shadow` | `0 25px 50px -12px rgb(0 0 0 / 0.25)` | `shadow-2xl` |
| `--radius-glass` | `1.5rem` | `rounded-3xl` |
| `--gradient-day` | `linear-gradient(to bottom right, var(--color-amber), var(--color-champagne))` | `from-pink-500 to-orange-400`, **trocado pela paleta da marca** (CLAUDE.md, seção 2) |
| `--shadow-day` | `0 10px 15px -3px color-mix(in srgb, var(--color-amber) 40%, transparent), 0 4px 6px -4px color-mix(in srgb, var(--color-amber) 40%, transparent)` | `shadow-lg`, tingida de âmbar |

Diferenças deliberadas em relação ao prompt (e por quê):

- **Texto marfim (`--text`), não branco puro:** é o branco da marca.
- **Padding:** `p-5` (1,25 rem) vira o padrão (`--panel-pad: 1.25rem`), mas em alturas de
  até 47 rem (os notebooks de 657 e 730 px) volta a **1 rem**, para o passo 3 e a ação caberem sem
  rolar; abaixo de 30 rem, 0,75 rem.
- **Blur de 16 px no celular:** o raio do desfoque pesa na GPU de celulares modestos; sobre um
  fundo liso a diferença visual é pequena.
- **Sem `saturate`** (o login usa `saturate(1.5)`): o prompt só tem `blur`.

**Classes (em `frontend/src/styles/glass.css`, `@layer components`, ao lado do `.glass` canelado
da landing, que não muda):**

- `.glow-card.glass-card`: o cartão de vidro da área. Especificidade de 2 classes, como o
  `.glow-card.auth-card` do login, para vencer o `.glow-card` sem depender da ordem.

  ```css
  .glow-card.glass-card {
    --glow-radius: var(--radius-glass);
    --border-size: 1.5px;                 /* como o login; o halo continua fino e visível */
    border-color: var(--glass-border);
    background-color: var(--glass-fill);  /* o holofote (background-image) do GlowCard fica */
    box-shadow: var(--glass-shadow);
    -webkit-backdrop-filter: blur(var(--glass-blur));
    backdrop-filter: blur(var(--glass-blur));
  }
  ```

- `.glass-inset`: vidro **interno**, sem desfoque (fill `--glass-fill`, borda 1 px
  `--glass-border`, `--radius-md`). É o card da profissional dentro do passo 3.
- `.patient-panel` **perde** `border`, `border-radius`, `background-*` e `box-shadow` (e o reflexo
  champanhe): fica só com o layout (`display: grid`, `padding`, `gap`). A aparência vem do
  `glass-card`. (Se os dois competirem, o `.patient-panel` ganha por ordem e quebra o vidro.)

Fallbacks (todos em `glass.css`):

| Condição | Comportamento |
| --- | --- |
| Sem `backdrop-filter` (`@supports not`) | `background-color: color-mix(in srgb, var(--color-espresso-800) 92%, transparent)`. |
| `prefers-reduced-transparency: reduce` ou `prefers-contrast: more` | Fundo `var(--color-espresso-800)` opaco, sem desfoque, borda `--border-strong`. |
| `forced-colors: active` | Borda `CanvasText`, fundo `Canvas`, sem sombra e sem desfoque; o passo atual usa `Highlight` (já existe). |

### 9.3 Todos os cartões são `GlowCard` (brilho igual ao de "A clínica")

O `GlowCard` já traz a borda e o halo dourados que seguem o ponteiro, sem `backdrop-filter`
próprio; a combinação com vidro já existe no `auth-card` do login. Quem vira
`<GlowCard as="…" className="glass-card …">`:

| Cartão | Elemento | Observação |
| --- | --- | --- |
| Passos 1, 2 e 3 (`StepPanel`) | `section` | **Não passar `ref`** ao `GlowCard`: ele espalha `...rest` depois de `ref={cardRef}`, e no React 19 o `ref` é uma prop comum. Passar um `ref` apagaria o `cardRef` e o brilho deixaria de seguir o ponteiro. Para foco e rolagem, usar o `titleRef` do `<h2>` e `titleRef.current.closest('.step')`. |
| Área de confirmação (`.scheduling__action`) | `div` | Em 80 rem ou mais é um cartão na coluna 3 (padding `--space-3`); abaixo, a barra flutuante (9.4.9). |
| `BookingSuccess` | `section` | Já é `GlowCard`: acrescentar `glass-card` e tirar o `background-color` próprio. Mantém `--glow-radius: var(--radius-xl)` e padding `--space-6` (hierarquia: o pico da jornada é maior). |
| `AppointmentCard` | `article` | Passa a `GlowCard`. Ativos (solicitado, confirmado): vidro completo. Cancelado e realizado: **apagados** (`--glass-fill-dim`, borda `--glass-border-dim`, sem sombra e sem desfoque). No **Histórico** (prop `flat`) todos os cartões ficam **sem desfoque**, mantendo fundo translúcido e borda: o backend nunca grava COMPLETED, então consultas passadas continuam solicitadas ou confirmadas e a lista pode ter dezenas de cartões. |
| Vazio de Minha agenda e do Histórico | `div` | `GlowCard` + `glass-card`. |
| Perfil: formulário e painel de sessão | `form` e `div` | `GlowCard as="form"` (repassa `onSubmit` e `noValidate`). O painel de sessão perde a borda tracejada. |
| "A clínica" (3 cartões) | `section` | Já são `GlowCard`: acrescentar `glass-card`; remover `background-color: var(--surface-panel)` de `.clinic-info__card.glow-card`. |
| **Não** viram `GlowCard` | | Card da profissional (vidro interno `glass-inset`), grade de horários, resumo de duração e valor, chips, faixa de abas e barra lateral (continuam como estão). Vidro dentro de vidro, com desfoque, fica turvo e custa caro. |

**Desempenho** (regra do design system: o vidro só é aceitável sobre fundo estático, e poucos
elementos por tela):

- Teto: **no máximo 6 elementos com `backdrop-filter` ao mesmo tempo na janela.** Agendar tem 4 (3
  passos + a ação); Minha agenda, até 5 (há limite de agendamentos ativos); Histórico quase nenhum
  (cartões realizados e cancelados são apagados e sem desfoque); A clínica, 3.
- O `GlowCard` só grava as variáveis do ponteiro nos cartões que estão na tela
  (IntersectionObserver), então o custo do brilho não cresce com a lista.
- O holofote usa `background-attachment: fixed` (como hoje em "A clínica"). Não aplicar
  `transform` em ancestrais do cartão depois da entrada (a entrada da página, `patient-enter`, já
  termina sem deixar `transform`).
- Medir como nos itens 17 e 20 de `docs/decisoes-tecnicas.md` (notebook com GPU integrada, mexendo
  o ponteiro sobre os três passos). Se passar do orçamento, escada de recuo: (1) `--glass-blur`
  em 16 px também no desktop; (2) tirar o desfoque do passo 2 e do 3, mantendo fill e borda;
  (3) manter só o `GlowCard`.

### 9.4 Componente a componente

#### 9.4.1 Calendário (`Calendar.jsx` e `.css`)

**JSX (pequeno):** o título passa a ter duas partes, sem mudar o nome acessível (o teste procura
o heading de nível 3 "Dezembro de 2026"):

```jsx
<h3 id={titleId} className="calendar__title" aria-live="polite">
  <span className="calendar__month">{monthName}</span>
  <span className="visually-hidden"> de </span>
  <span className="calendar__year">{year}</span>
</h3>
```

| Parte | Especificação |
| --- | --- |
| Cabeçalho | Setas à esquerda e à direita, título no meio. Embaixo, `border-bottom: 1px solid var(--glass-divider)` e `padding-bottom: var(--space-2)` (o `h-px bg-white/20` do prompt). |
| Título do mês | O prompt usa `text-4xl font-bold`. Na marca: **Bodoni Moda 600**, `font-size: clamp(1.75rem, 1.4rem + 1vw, 2.25rem)` (28 a 36 px: o `text-4xl` no desktop), `line-height: 1.05`, só o nome do mês, centralizado, uma linha. Em notebook baixo (`min-width: 80rem` e `max-height: 47rem`): `1.75rem`. Bodoni 600 é o peso "forte" que o hero já usa. O ano vai embaixo, em Montserrat `--text-xs`, caixa alta, `--tracking-label`, `--glass-label`. |
| Setas de mês | Redondas (`--radius-pill`), 2,75 rem (2,5 rem com mouse em tela larga, como hoje), **sem borda**, `background-color: var(--glass-fill)`, ícone de 18 px em `--glass-icon`. Hover (`hover: hover`): `--glass-hover` e ícone em `--text`. Desabilitada: `opacity: 0.4`. Foco: anel global. |
| Dia da semana (`th`) | `--text-xs`, **700**, `--glass-label`, caixa alta, `letter-spacing: 0.08em`. |
| Dia (`.calendar__day`) | **Redondo:** `width: min(var(--day-size), 100%)`, `aspect-ratio: 1`, `height: auto`, `margin-inline: auto`, `border-radius: var(--radius-pill)`. `--day-size: 2.75rem` (44 px de toque); com mouse em tela larga, `2.5rem`. Em 320 px a célula tem 35 px e o círculo acompanha (aceito: acima do mínimo de 24 px do WCAG 2.5.8). Fundo transparente (como no prompt), texto `--text`, `--text-sm`. |
| Hover | `background-color: var(--glass-hover)` (só dias selecionáveis, `hover: hover`). |
| **Selecionado** (`aria-pressed="true"`) | `background-image: var(--gradient-day)`, `box-shadow: var(--shadow-day)`, texto `--button-ink` (espresso), `font-weight: 700`. Contraste da tinta sobre o âmbar: cerca de 5,4 : 1 (calculado aqui); sobre o champanhe, cerca de 13 : 1. Substitui o preenchimento liso e o anel de 3 px de hoje. Não depende só da cor: forma preenchida, peso e o nome acessível "selecionado". |
| Hoje (`aria-current="date"`) | O ponto de 4 px embaixo do número (já existe). |
| Sem horário | Como hoje: `--text-muted`, `opacity: 0.6`, riscado. Sem preenchimento. |
| Fora da janela | Como hoje: `opacity: 0.28`, sem risco. |
| Carregando | Como hoje (pulso de 30 quadros por segundo, só sem movimento reduzido). |

Os dias disponíveis ficam **sem preenchimento** (fiel ao prompt: dia transparente que ganha
`white/20` no hover). O que os distingue dos sem horário é o texto claro contra o riscado e
apagado. Se, na conferência com o usuário, isso parecer pouco, a alternativa é um preenchimento
de `--glass-hover-soft` nos disponíveis (decisão em 9.9).

#### 9.4.2 Procedimentos (`ServicePicker.css`)

Linhas continuam. Mudanças: linha em repouso transparente; hover `--glass-hover-soft`; **escolhida**
com `background-color: var(--glass-hover-soft)`, borda `color-mix(in srgb, var(--accent) 55%,
transparent)`, `font-weight: 500` e a marca com o ponto preenchido pelo **mesmo degradê**
(`--gradient-day`) no lugar do champanhe liso. Filete da categoria em `--glass-divider`.
Esqueleto e foco como estão.

#### 9.4.3 Horários (`TimeSlots.css`)

Livre: `background-color: var(--glass-fill)`, borda 1 px `--glass-divider`, hover `--glass-hover`
com borda `--accent`. **Escolhido: verde esmeralda `#2ecc71`** com tinta escura, check no canto e
`--ring-slot-selected` (não muda; é a regra do CLAUDE.md). Ocupado: cinza `#808080` e o texto
"ocupado" (não muda; o cinza só vale em controle desabilitado).

#### 9.4.4 Card da profissional (`ProfessionalCard.css`)

Vidro **interno** (`glass-inset`: preenchimento `--glass-fill`, borda `--glass-border`, sem
desfoque). Dois ajustes por causa da transparência:

- O recorte da foto (anel de 3 px) deixa de usar `--surface-inset` (o fundo agora é translúcido):
  `border: 3px solid var(--color-espresso-900)`.
- O degradê do pé do banner termina em `--glass-fill-strong` (e não em `--surface-inset`).

#### 9.4.5 Resumo de duração e valor (`ServiceSummary.css`)

Continua **sem caixa**: o filete passa a `--glass-divider` (o `h-px bg-white/20`). Valor em Bodoni
quando há `priceCents`; senão "a confirmar com a clínica" em `--text-muted`. Nenhuma etiqueta ao
lado do valor (9.6).

#### 9.4.6 Chips de sugestão (`SlotsSection.css`)

Pílula com `--glass-fill`, borda `--glass-divider`, hover `--glass-hover`. Nome acessível e
`onClick` como hoje. **Ajuste de foco:** o `focus()` de `pickSuggestedDate` passa a
`focus({ preventScroll: true })`, para o usuário não ser levado de volta ao topo (no celular, o
calendário está acima).

#### 9.4.7 `StepPanel`

Ver 9.5.2 (`locked`, `inert`, corpo e `titleRef`). Estados de aparência: o anel do passo atual
(`--ring-step-current` e borda champanhe a 38%) **soma** à sombra do vidro:
`box-shadow: var(--glass-shadow), var(--ring-step-current)`. Passo feito: vidro normal.

#### 9.4.8 Cartões de Minha agenda e Histórico

`AppointmentCard` vira `GlowCard` + `glass-card`; o que ele já tem por dentro não muda. Troque
as bordas internas (`border-inline-end` do bloco de data, `border-top` das ações) por
`--glass-divider`. A etiqueta de estado ganha `background-color: var(--glass-fill)`; a cor da
borda por estado continua (âmbar solicitado, esmeralda confirmado, cinza cancelado,
`--border-strong` realizado). Cancelado e realizado: o vidro apagado de 9.3 e a data em
`--text-muted`.

#### 9.4.9 Ação e botão Agendar (`SchedulingPage.css`)

- **≥ 80 rem:** cartão na coluna 3 (`GlowCard` + `glass-card`, `padding: var(--space-3)`,
  `gap: var(--space-3)`), no pé da coluna, ainda `position: sticky; bottom: var(--space-3)`.
  Custo de altura: cerca de +26 px na coluna 3 (padding de 12 px em cima e embaixo, mais a
  borda) em relação ao bloco sem moldura de hoje.
- **< 80 rem:** barra flutuante. Mesma receita, mas com `--glass-fill-strong` (cobre conteúdo
  que rola e precisa de legibilidade), `--spotlight-size: 14rem` (menos área pintada pelo
  holofote) e `--glass-blur` do token. Já existe a posição, o `z-index`, o `:has(.pwa-notice)`, o
  fallback opaco e o `forced-colors`; manter e trocar só a receita do vidro.

#### 9.4.10 O que não muda

Barra lateral e faixa de abas (não são cartões), botões (`Button`, o "shiny"), `FormNotice`,
`TextField` (já é campo de vidro), `ConfirmDialog`, regras de esmeralda e cinza.

### 9.5 Revelação dos passos

#### 9.5.1 Máquina de estados

```
[inicial] passo 1 ativo · 2 e 3 travados (fantasmas)
   ── escolhe o dia ─────────▶ passo 1 feito · 2 revelado e ativo · 3 travado
   ── escolhe o procedimento ▶ passo 2 feito · 3 revelado e ativo
   ── escolhe o horário ─────▶ 3 feito · ação habilitada
trocar o dia ou o procedimento depois disso: nada trava de novo; o horário é limpo (já é assim)
```

`locked` do passo 2 = `!date`. `locked` do passo 3 = `!(date && serviceId)`. O passo 1 **nunca**
trava (nem durante o carregamento: mostra o esqueleto do calendário). O passo 2 abre com o dia
mesmo que o catálogo ainda não tenha chegado (o `ServicePicker` mostra o esqueleto com `services`
nulo): travá-lo até o catálogo chegar faria o passo abrir, mover foco e rolar sozinho, sem ação
do usuário (WCAG 3.2.2). Como o dia e o procedimento não podem ser desmarcados, o que foi revelado fica
revelado. `data-step-state` (feito, atual, por fazer) continua como está; `locked` é outra
coisa: o passo 2 com o dia escolhido já é "atual" e está destravado.

#### 9.5.2 `StepPanel`: estrutura nova

- Props novas: `locked` (boolean) e `titleRef`. Atributos: `data-locked="true"` enquanto
  travado e `data-locked="false"` depois; o passo 1 **não** recebe o atributo (para a animação de
  revelação não rodar nele).
- Travado: `inert` no `<section>` (o leitor de tela e o Tab o ignoram). O cabeçalho (emblema
  `todo` e título) fica visível: é o mapa do caminho. O `<h2>` ganha `tabIndex={-1}` e
  `ref={titleRef}`.
- O conteúdo vai num `<div className="step__body">` (o `children` fica dentro dele).

**Aparência travada (fantasma):**

```css
.step[data-locked='true'] {
  --glass-fill: var(--glass-fill-dim);
  --glass-border: var(--glass-border-dim);
  box-shadow: none;
}
.step[data-locked='true'] .step__title { color: var(--text-muted); }
```

**Corpo travado, por largura (a grade não pode pular):**

| Largura | Corpo travado | Por quê |
| --- | --- | --- |
| < 80 rem (celular, tablet e notebook estreito) | `display: none`. O painel fica só com o cabeçalho (cerca de 64 px). Quando revela, o corpo aparece e empurra o que está **abaixo**; nada acima se mexe. | Um painel fantasma alto, vazio, empilhado, seria a "tela vazia" que o usuário rejeitou. |
| ≥ 80 rem (3 colunas) | `display: block; visibility: hidden; opacity: 0`. O corpo continua ocupando o espaço: a grade **já está no tamanho final** e nada pula. O painel 3 ganha `min-height` (token `--time-panel-min`): o valor medido do painel 3 completo (8 horários, card da profissional e resumo), arredondado para cima. Se o dia vier sem horário e com os 3 chips, o painel pode crescer um pouco; é um estado excepcional e o conteúdo muda de qualquer jeito. | As três colunas terminam juntas e reservam o espaço desde o início. |

Resumo da decisão: **as colunas reservam espaço no desktop; a grade cresce para baixo no celular
e no tablet**. A ação (resumo e botão) fica visível desde o início em todos os tamanhos (ela
explica o que falta).

#### 9.5.3 Como cada passo entra

| Parte | Animação (só com `prefers-reduced-motion: no-preference`) | Sem movimento |
| --- | --- | --- |
| Moldura | `border-color`, `background-color` e `box-shadow`: de fantasma a cheia em **320 ms**, `--ease-standard`. | Troca instantânea. |
| Corpo | `@keyframes step-reveal`: `opacity` 0 a 1 e `translateY(8px)` a 0, **360 ms**, `--ease-out`, aplicada em `.step[data-locked='false'] .step__body`. | Sem animação; o corpo já aparece inteiro. |
| Emblema | O existente: de `todo` a `current` em 200 ms. | Instantâneo. |

É a linguagem do resto da área: mesma curva, distância curta (8 px). Nada se repete em loop e
nada anima na rolagem. `inert` sai no mesmo quadro em que o estado muda.

#### 9.5.4 Rolagem automática (celular e PWA)

A decisão anterior (cortar a rolagem automática) está **revogada**: o usuário pediu. A melhor
versão:

- **Gatilho:** só quando um passo é revelado **pela primeira vez** (a contagem de passos
  revelados sobe). Trocar de dia ou de procedimento depois não rola nada.
- **Alvo:** o topo do **painel** do passo novo. `.step { scroll-margin-top: calc(var(--header-height) + var(--space-3)); }`
  mantém o painel abaixo do cabeçalho fixo (48 px) e à vista. `scrollIntoView({ block: 'start' })`.
- **Só se precisar:** não rola se o topo do painel já está na metade de cima da janela e abaixo do
  cabeçalho (`top >= header + 8 && top <= innerHeight * 0.5`). No desktop de 3 colunas o passo
  novo está ao lado e o teste dá "não rolar" sozinho; no celular quase sempre rola.
- **Suave só sem `prefers-reduced-motion`:** `behavior: 'smooth'`; com movimento reduzido,
  `behavior: 'auto'` (salto imediato). O gesto do usuário interrompe a rolagem suave (é o
  comportamento nativo).
- **O que fica à vista:** o novo passo cabe na tela em 390×844 (o mais alto, o do procedimento,
  tem cerca de 460 px) e a barra de ação flutuante continua embaixo mostrando o que falta.
- **Não corta nada:** o passo anterior continua inteiro, só que acima da dobra; o usuário rola
  de volta quando quiser.

#### 9.5.5 Foco (leitor de tela e teclado)

- Depois da revelação, o foco vai para o **`<h2>` do passo novo** com
  `focus({ preventScroll: true })` (a rolagem é só a de 9.5.4, sem rolar duas vezes). O leitor de
  tela lê "Procedimento, passo 2 de 3" (o texto oculto já existe no título) e o Tab seguinte cai no
  primeiro controle do passo. Shift+Tab volta para o calendário.
- **Exceção que importa:** se a escolha foi feita com **setas** num grupo de rádios (procedimentos),
  o foco **não** se move. Nos rádios nativos a seta já escolhe, e tirar o foco do grupo no meio
  da navegação quebra a escolha (também fere o WCAG 3.2.2, mudança de contexto na entrada).
  Quem escolhe com seta é avisado pela região viva existente (`<output>` do resumo da ação:
  "Falta escolher: horário.").
- Como saber: um `ref` guarda a última tecla do formulário (`onKeyDown` do `<form>` grava
  `event.key`; `onPointerDown` zera). Se for uma seta, pula o foco.
- O dia escolhido por Enter ou Espaço (botão) move o foco normalmente: é uma ativação, não uma
  mudança de valor.
- Painel travado está `inert`: o Tab e o leitor de tela não o alcançam. O botão Agendar
  desabilitado também não recebe Tab. Quando o painel destrava, entra na ordem natural do DOM
  (calendário, procedimento, horário, ação).
- O anel de foco do título aparece só com teclado (`:focus-visible` global). Não remover.

#### 9.5.6 Hook

Novo `frontend/src/hooks/useStepReveal.js` (a lógica fica fora do JSX), usado por `SchedulingPage`:

```js
// Roda quando a quantidade de passos revelados SOBE (nunca na montagem).
export function useStepReveal(revealedCount, { titleRefs, lastKeyRef }) {
  const previous = useRef(revealedCount)
  useEffect(() => {
    const grew = revealedCount > previous.current
    previous.current = revealedCount
    if (!grew) return
    const title = titleRefs[revealedCount - 1]?.current
    if (!title) return
    if (!ARROW_KEYS.has(lastKeyRef.current)) title.focus({ preventScroll: true })
    const panel = title.closest('.step')
    const { top } = panel.getBoundingClientRect()
    const header = headerHeightPx()               // lê --header-height
    if (top < header + 8 || top > window.innerHeight * 0.5) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      panel.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
    }
  }, [revealedCount])
}
```

`revealedCount = 1 + Boolean(date) + Boolean(date && serviceId)`. O passo 3 pode abrir sem mover o
foco (seta), mas a rolagem acontece igual.

#### 9.5.7 Voltar atrás

| Ação | Resultado |
| --- | --- |
| Trocar o dia com os passos 2 e 3 abertos | Nada se esconde nem trava. O horário é limpo; o passo 3 recarrega (esqueleto) e o `meta` do cabeçalho mostra o dia novo. Sem rolagem e sem foco movido. |
| Trocar o procedimento | O horário é limpo (como hoje); o passo 3 recarrega; sem rolagem. |
| Escolher um dia sugerido (chip) | Muda o dia; o foco segue para o dia no calendário **sem rolar** (9.4.6). |
| Mudar de mês no calendário | Não mexe nos passos. |
| "Agendar outra consulta" depois do sucesso | Os passos que já estavam abertos continuam abertos (o dia e o procedimento seguem escolhidos). |
| Erro de horário tomado | O horário é limpo e a lista recarrega; nada trava. |

### 9.6 Nenhum texto de "fictício", "provisório" ou "demonstrativo"

A decisão com o usuário: sem `priceCents`, a tela mostra "a confirmar com a clínica" (já
implementado; o frontend termina a limpeza de testes, `placeholderPrices.js`, `PlaceholderNote`
sem uso, `.env.example` e `.env.local`, e docs). Para esta área valem as regras:

- Nenhuma etiqueta ao lado do valor. Os rótulos "Duração média" e "Valor" ficam como estão.
- Nenhum texto da área (rótulo, `alt`, `aria-label`, `title`, mensagem) usa as palavras
  "fictício", "provisório", "demonstrativo", "exemplo" ou "não real". Conferir com
  `grep -rniE "fict|provis|demonstr|exemplo|n[aã]o real" frontend/src` (excluindo testes e
  comentários internos que expliquem a decisão).
- O `alt` do banner e a foto decorativa (`alt=""`) já seguem isso (seção 6).
- No card da profissional não há `PlaceholderNote`.

### 9.7 Orçamento de altura e contraste (estimativas; medir)

O gabarito: em **1366×657** e **1536×730**, com o passo 3 aberto e o horário escolhido, o botão
Agendar (e o resumo) ficam visíveis **sem rolar a página**.

| Item | Efeito estimado |
| --- | --- |
| `--panel-pad` de 1,25 rem acima de 47 rem de altura; 1 rem em notebook baixo | 0 px nos notebooks do usuário (continuam em 1 rem) |
| Cartão da ação em 80 rem ou mais (padding 12 px) | +26 px na coluna 3 (a coluna que manda) |
| Título do mês forte, divisor e ano embaixo | cerca de +18 px na coluna 1 (que tem folga: a coluna 3 é a mais alta) |
| Borda de 1,5 px do `GlowCard` | +1 px por painel |

Teto: **+30 px** na coluna 3 sobre a linha de base. Se não couber, alavancas em ordem: (1) o
resumo de duração e valor com linhas de 28 px; (2) o banner do card em 7:1 em alturas de até
47 rem; (3) o padding do cartão da ação em 10 px; (4) tirar o filete do cabeçalho do calendário.
O botão continua visível por ser `sticky`, mas o aceite é **sem rolar**.

Contrastes a **medir** na captura (não só calcular), sobre a mancha âmbar mais forte (a pior):

- Texto marfim e `--text-muted` sobre o vidro: esperado cerca de 12 : 1 e 8 : 1.
- `--glass-label` (dia da semana): ≥ 4,5 : 1 (esperado cerca de 5,9 : 1).
- Tinta espresso sobre o degradê do dia: ≥ 4,5 : 1 (cerca de 5,4 : 1 no extremo âmbar).
- Tinta sobre esmeralda (8,8 : 1) e cinza do ocupado (cerca de 4,1 : 1, só controle
  desabilitado; não mudar).

### 9.8 Checklist de implementação (Frontend Developer)

1. **Linha de base:** medir hoje (1366×657 e 1536×730) a altura do painel 3 completo e a posição
   inferior do botão. Isso fixa `--time-panel-min` e confirma o teto de +30 px.
2. **Tokens** de 9.2 em `tokens.css` (e `--panel-pad: 1.25rem`, com 1 rem em notebook baixo e
   0,75 rem abaixo de 30 rem; `--time-panel-min`).
3. **`styles/glass.css`:** `.glow-card.glass-card`, `.glass-inset` e os fallbacks (9.2).
   `.patient-panel` perde a aparência (fica o layout).
4. **`PatientLayout.css`:** o fundo de 9.1.
5. **`StepPanel`** (`.jsx` e `.css`): `GlowCard as="section"` (sem `ref`), `locked`, `inert`,
   `data-locked`, corpo, `titleRef`, `tabIndex={-1}` no título, aparência fantasma e a animação
   `step-reveal`.
6. **`hooks/useStepReveal.js`** e a ligação em `SchedulingPage.jsx`: `locked` dos passos 2 e 3,
   `lastKeyRef` (`onKeyDown` e `onPointerDown` no `<form>`), `revealedCount`, `--time-panel-min`
   no passo 3 em 80 rem ou mais, `focus({ preventScroll: true })` no `pickSuggestedDate`.
7. **`Calendar`:** título em duas partes (nome acessível igual) e todo o CSS de 9.4.1.
8. **`ServicePicker`, `TimeSlots`, chips (`SlotsSection.css`):** 9.4.2, 9.4.3 e 9.4.6.
9. **`ProfessionalCard.css`** e **`ServiceSummary.css`:** 9.4.4 e 9.4.5.
10. **Ação:** `GlowCard` + `glass-card` e as duas peles (9.4.9).
11. **`BookingSuccess`**, **`AppointmentCard`**, vazios de Agenda e Histórico, **Perfil**,
    **A clínica:** 9.3 e 9.4.8.
12. **Textos:** conferir 9.6; nenhuma string nova é necessária.
13. **Testes:** o fluxo agora é dia, depois procedimento, depois horário (os testes que escolhem
    o procedimento antes do dia precisam ser reordenados); novos casos em 9.8.1.
14. **`docs/design-system.md`:** registrar o cartão de vidro, os tokens, o fundo de luzes, os
    passos que se revelam e a rolagem.
15. **Verificação:** `npm run lint`, `npm run build`, `npm test` e as capturas de 9.8.2.

#### 9.8.1 Testes novos ou alterados

- `StepPanel.test.jsx`: travado tem `inert` e `data-locked="true"`; destravado, `data-locked="false"`;
  o passo 1 não tem `data-locked`; o `<h2>` tem `tabindex="-1"`.
- `SchedulingPage` (em `patient.routes.test.jsx`): ao montar, só o passo 1 não é `inert`; depois
  do dia, o 2; depois do procedimento, o 3; trocar o dia depois não torna nenhum `inert`; com Enter
  no dia, `document.activeElement` é o título do passo 2; com `ArrowDown` num rádio, o foco
  continua no rádio. No jsdom, simular `scrollIntoView` (não existe) e `matchMedia`.
- Heading do calendário: o nome acessível continua "Dezembro de 2026" (nível 3).

#### 9.8.2 Critérios de aceitação verificáveis

Com `agent-browser`:

- **Estado inicial (1366×657):** `document.querySelectorAll('.step:not([inert])').length === 1`;
  os painéis 2 e 3 aparecem como molduras fantasmas com título e o corpo invisível; o resumo da
  ação diz "Falta escolher: dia, procedimento e horário.".
- **Grade estável (≥ 80 rem):** as caixas (`getBoundingClientRect`) dos três painéis têm o mesmo
  `top` e `bottom` (±1 px) antes e depois de cada revelação (com 8 horários no dia).
- **Cabe sem rolar:** com o passo 3 aberto e um horário escolhido, em 1366×657 e 1536×730, o
  `bottom` do botão Agendar é ≤ `innerHeight - 8` e `document.documentElement.scrollHeight <=
  innerHeight + altura do rodapé`.
- **Celular 390×844:** depois de escolher o dia, `step2.getBoundingClientRect().top` fica entre
  `header + 8` e `header + 40` (entra logo abaixo do cabeçalho de 48 px, sem ficar sob ele); o
  mesmo para o passo 3 depois do procedimento. Trocar o dia depois não altera `scrollY`.
- **Movimento reduzido** (`prefers-reduced-motion: reduce`): a revelação é instantânea, a rolagem é
  um salto (sem `smooth`) e nenhum `animation` roda nos passos.
- **Foco:** Enter num dia leva o foco ao título do passo 2 sem rolar além do alvo; seta num
  rádio mantém o foco no rádio; o painel travado não recebe Tab.
- **Vidro:** `.step` (≥ 48 rem) tem `backdrop-filter: blur(24px)`, borda
  `rgb(255 255 255 / 0.1)`, fundo `rgb(0 0 0 / 0.2)`, raio de 24 px e a sombra `--glass-shadow`;
  abaixo de 48 rem o desfoque é 16 px. Nenhum cartão aninhado (card da profissional, horários,
  resumo) tem `backdrop-filter`. **No máximo 6** elementos com `backdrop-filter` na janela, em
  qualquer tela da área.
- **Brilho:** mover o ponteiro sobre qualquer cartão acende a borda e o halo (como em "A clínica");
  Perfil, Minha agenda, Histórico (cartões ativos), BookingSuccess e A clínica usam o mesmo cartão.
- **Calendário:** dia selecionado com o degradê âmbar para champanhe e a sombra; dias redondos
  de 44 px (celular) e 40 px (mouse em tela larga); mês em Bodoni 600; dia da semana em 700.
- **Fallbacks:** com `prefers-reduced-transparency: reduce`, `prefers-contrast: more` e
  `forced-colors: active`, os cartões ficam opacos e legíveis, sem desfoque.
- **Contraste:** os números de 9.7, medidos na captura.
- **Textos:** o `grep` de 9.6 não acha nada na interface.
- **Regras de sempre:** esmeralda só no horário escolhido, cinza só no ocupado, estado nunca só por
  cor, foco visível, alvos de 44 px no celular, nenhum valor solto fora de token (os brutos estão
  só em `tokens.css`), CSS em `@layer`, sem Tailwind, sem TypeScript, sem dependência nova.

### 9.9 Riscos e decisões

**Decisões do usuário (curtas):**

1. **Dias disponíveis sem preenchimento.** Fiel ao prompt (dia transparente, `white/20` no hover).
   Se parecer pouco, passar para um preenchimento suave (`--glass-hover-soft`) nos disponíveis.
2. **Fantasmas no desktop.** No notebook, as colunas 2 e 3 aparecem como molduras vazias até
   serem reveladas. A alternativa (nada no lugar) deixa o lado direito em branco, o "buraco" que
   o usuário reclamou antes; escolhi a moldura.

**Riscos técnicos:**

- **Vidro com muitas camadas** é o item de maior custo; o teto, a medição e a escada de recuo
  estão em 9.3.
- **`ref` no `GlowCard`** apaga o rastreador do brilho (9.3): não passar `ref`.
- **`inert`** exige React 19 (o projeto já usa `ref` como prop); conferir no navegador do celular
  mais antigo suportado. Sem suporte, o painel travado ficaria focável; o `display: none` do
  corpo (abaixo de 80 rem) já tira os controles do Tab, e em 80 rem ou mais o
  `visibility: hidden` também.
- **`position: sticky` com `backdrop-filter`** na barra de ação: testar no Safari/iOS.
- **Rolagem automática** é o ponto mais sensível em celular: testar com teclado virtual aberto
  (o viewport encolhe) e com o PWA instalado.
- **Não verificado por mim:** nenhum dos números de 9.7 foi medido (a conta de teste foi
  recusada); Safari e iOS; leitor de tela real.

### 9.10 Como ficou na implementação (2026-11-24)

Medido com `agent-browser`; os desvios do plano e o porquê:

- **A linha de base não tinha folga para +30 px.** Em 1366×657 o botão terminava em y=640 (de 657,
  para o aceite de `innerHeight - 8`, só +9 px de folga). O cartão da ação custou +26 px, então o
  modo compacto (80 rem ou mais de largura e até 47 rem de altura) ganhou, além do que 3.2 já
  previa: banner em 7:1 (`object-position` 50% 25%), horários de 36 px com mouse
  (`--size-control-compact`), padding vertical de 8 px no cartão da ação e o título da página na
  mesma linha do texto de apoio (25 px). Resultado: as três colunas terminam em y=646 nos
  dois tamanhos de notebook, antes e depois de cada revelação.
- **O resumo da ação ocupa sempre duas linhas com três colunas** (`min-height: 2.625rem`): com uma
  linha escolhida e duas linhas de "Falta escolher...", o cartão mudava de altura (19 px) a cada
  escolha e a grade pulava. Escolhido, o resumo são dois blocos (data e hora; procedimento).
- **`--time-panel-min`** vale 30,25 rem (passo 3 completo medido em 480 px, com 20 px de padding) e,
  no modo compacto, 25,75 rem (410 px).
- **O meta do passo 3 usa o dia curto** ("Sex., 27 de nov."): com o padding de 1,25 rem o dia por
  extenso era cortado com reticências.
- **`scroll-margin-top` do passo é `--space-3`** (não `header + space-3`): o `scroll-padding-top` do
  `<html>` já reserva o cabeçalho; somar os dois parava o painel 48 px abaixo do esperado.
- **Frases "Escolha o dia e o procedimento para ver os horários" saíram.** Com o passo 3 travado até
  haver dia e procedimento, o `SlotsSection` só é montado depois deles; as frases (e o ícone
  `CalendarClock`) ficaram sem uso.
- **`--surface-panel` e `--surface-inset` foram apagados** (sem uso depois do vidro).
