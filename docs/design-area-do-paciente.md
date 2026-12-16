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

> **2026-12-13:** a coluna 3 deixou de levar a ação; os três cartões têm a mesma altura e a ação é
> uma barra (3.5). O resto desta seção (colunas, medidas, modo compacto) continua valendo.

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

> **2026-12-13:** com regiões, a faixa de região entra entre o Horário e a barra (3.5).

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

> **2026-12-13:** com regiões, o painel de região vem **depois do Horário** (3.5).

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

### 3.5 Revisão de 2026-12-13: alturas iguais, faixa de região e barra de ação

O usuário viu o agendamento com a região na tela real e achou feio: ao escolher Botox, a coluna da
direita virava a região e os três cartões mudavam de altura. Pedido, em resumo: (1) Dia,
Procedimento e Horário com a **mesma altura sempre**, mesmo sobrando espaço, e sem mudar ao escolher
um procedimento com região; (2) a região numa **faixa deitada, em largura total, embaixo** deles,
com o rosto à esquerda e as regiões à direita em colunas; (3) no rosto, a região escolhida só
marrom, **sem o check por cima**; (4) decidir o que fazer com a ordem do horário; (5) decidir onde
fica a barra de ação; (6) corrigir o "DURAÇÃO MÉDIA" que quebra em duas linhas.

Skills usadas: `frontend-design`, `ui-taste` e `anti-ui-slop` (a crítica de cada decisão),
`design-skills:interaction-design` (ordem, revelação e foco) e `agent-browser` (as capturas da
prévia estática). Esta seção substitui 3.2 a 3.4 e 4.7, 4.8 e 4.12 onde divergir.

#### 3.5.1 Decisão por item

| # | Item | Decisão | Por quê |
| --- | --- | --- | --- |
| 1 | Alturas | Os três cartões de cima ficam **numa linha só da grade**, com `align-items: stretch`, e a linha tem altura mínima comum (`--time-panel-min`, 30,25 rem; 25,75 rem no notebook baixo). A ação **sai** da coluna 3: sem ela, o Horário deixa de ser mais baixo que os vizinhos. Escolher um procedimento com região só acrescenta uma linha **abaixo**; a linha de cima não muda. | É o pedido literal; antes o cartão de ação roubava a segunda linha da coluna 3 e a região substituía o Horário. |
| 2 | Região | Painel de **largura total** (`grid-column: 1 / -1`) numa linha própria entre os cartões e a barra; rosto à esquerda e a lista de regiões em grade de caixinhas à direita (4 colunas em 1440, 2 em 1024 e 768, 1 no celular). Montado só quando o procedimento tem regiões. | Desenho do usuário; deixa os três cartões intactos e dá ao rosto o espaço que ele pede. |
| 3 | Check no rosto | **Sai.** A região escolhida fica âmbar a 44% com contorno âmbar-700 de 2,6 px; o estado "escolhida" continua dito na lista (caixa marcada com check, borda e peso). | O rosto é decorativo e `aria-hidden`; a lista é o controle (CLAUDE.md, seção 10). O desenho continua distinguindo escolhida (preenchimento + contorno grosso) de ativa (1,8 px) e de repouso (fio fino marfim): não é só cor. |
| 4 | Ordem do horário | O **Horário abre direto** (dia + procedimento), como em procedimento sem região. A região **não** trava o horário: trava só o botão Agendar ("Falta escolher: região e horário."). | A faixa fica **abaixo** do Horário, então "horário só depois da região" mandaria o paciente descer, escolher e subir; e o fluxo de quem não tem região (a maioria dos procedimentos) fica idêntico ao de hoje. O risco (o paciente não achar a faixa) é coberto pela barra, pelo anel de "passo atual" do painel de região e pela entrada animada (4.12.4). |
| 5 | Barra de ação | **Uma barra só, em todas as larguras:** vidro flutuante, `position: sticky` no pé. Em 80 rem ou mais ela é compacta e alinhada à direita (`width: min(100%, 44rem)`, `justify-self: end`), embaixo do Horário, com o resumo numa linha só. **Exceção:** em 80 rem ou mais **com a faixa de região**, a barra fica **estática**, logo depois da faixa. | Sem região ela continua sempre à vista (o botão cabe sem rolar em 1366 x 657). Com a faixa (cerca de 430 px a mais), a barra sticky cobriria a primeira fileira de regiões ao abrir a tela (visto na prévia em 1440 x 900); estática, ela fecha a faixa e ninguém a vê "boiando" sobre o conteúdo. Abaixo de 80 rem ela segue sticky como hoje. |
| 6 | "DURAÇÃO MÉDIA" | Rótulo e valor **empilhados**, rótulo em linha única (`white-space: nowrap`). Detalhes em 4.7. | A causa é o rótulo encolher ao lado de "a confirmar com a clínica" em 309 px. |
| 7 | Ordem no DOM e no celular | `date`, `service`, `time`, **`region`**, `action`, em **todas** as larguras. No celular, a região vem **depois do Horário**. | Uma só ordem: no desktop a leitura em linhas (esquerda para a direita, de cima para baixo) dá a mesma sequência do Tab, sem reordenar por CSS (WCAG 2.4.3 e 1.3.2); no celular ela fica logo abaixo do Horário, que abre junto. Custo: no celular o rosto aparece depois da lista de horários, não logo depois da lista de procedimentos; a barra "Falta escolher: região e horário." avisa. |

#### 3.5.2 Grade por largura

Marcação: `<form class="scheduling" data-regions>`; `data-regions` só quando o procedimento escolhido
tem regiões ligadas. Os filhos diretos do `<form>`, na ordem: `.scheduling__date`,
`.scheduling__service`, `.scheduling__time`, `.scheduling__region` (opcional), `.scheduling__action`.

| Largura | Colunas e áreas | Notas |
| --- | --- | --- |
| **>= 80 rem** (1440, 1366, 1920) | 3 colunas iguais, vão `--area-gap`. Sem região: `'date service time' / 'action action action'`. Com: `'date service time' / 'region region region' / 'action action action'`. `grid-template-rows: minmax(var(--time-panel-min), auto)` (só a primeira linha; as outras são `auto`). `align-items: stretch`. | Os três cartões têm a mesma altura (a da linha); o espaço que sobra fica vazio dentro do cartão. A barra: `grid-column: 1 / -1; justify-self: end; width: min(100%, 44rem)`. Sem região: sticky, `bottom: var(--space-3)`. Com região: `position: static`. |
| **48 a 79,99 rem** (1024 com barra lateral, 768) | 2 colunas. Sem região: `'date service' / 'time time' / 'action action'`. Com: `'date service' / 'time time' / 'region region' / 'action action'`. | `date` e `service` na mesma linha, com a mesma altura (`stretch`). O Horário é uma faixa larga própria (como já era). Barra sticky e de largura total. |
| **< 48 rem** (390, 320) | 1 coluna, na ordem do DOM: dia, procedimento, horário, **região**, ação. | Sem alturas iguais (empilhados). Barra sticky e flutuante, como hoje. |

Regras comuns:

- `.step` (o painel) ganha `align-content: start`: o conteúdo fica no topo do cartão esticado e o
  espaço vazio fica embaixo, em vez de os blocos do cartão se espalharem.
- `--time-panel-min` agora vale para **a linha inteira**, não só para o Horário (30,25 rem = 484 px
  cobre o calendário de seis semanas, cerca de 470 px, e a lista de procedimentos, cerca de 462 px;
  **medir**). A regra antiga `.scheduling__time { min-height: var(--time-panel-min) }` sai.
- Saem também as regras do desktop antigo: `grid-template-areas: 'date service time' / 'date
  service action'`, `grid-template-rows: 1fr auto`, o `align-self: end` e o `min-height` de duas
  linhas do resumo (`.scheduling__summary { min-height: 2.625rem }`).
- O Horário travado (fantasma) já reserva o espaço: a linha já nasce na altura final e **nada se
  mexe** quando o dia ou o procedimento são escolhidos, com ou sem região.
- Exceção aceita: se o dia vier sem horários e com os 3 chips de sugestão, o Horário pode passar da
  altura mínima e a linha cresce (estado excepcional, já aceito em 9.5.2).

```
>= 80 rem, com região                                   (prévia: captura-1440-com-regiao.png)
┌ ① Dia ───────────────┐ ┌ ② Procedimento ──────┐ ┌ ③ Horário ──────────┐
│ calendário           │ │ lista                 │ │ banner, horários    │   três cartões,
│                      │ │                       │ │ DURAÇÃO MÉDIA       │   MESMA altura
│                      │ │                       │ │ a confirmar com ...  │
└──────────────────────┘ └───────────────────────┘ └─────────────────────┘
┌ (o) Região ───────────────────────────────────────────────  3 escolhidas ┐
│ ╭────────╮  REGIÕES DESTE PROCEDIMENTO                                   │
│ │ rosto  │  [x Testa R$] [ Entre as sobr. ] [ Pés de galinha ] [ Olheiras ]│  faixa deitada,
│ │        │  [x Maçãs   ] [x Boca e lábios ] [ Queixo ........ ] [ Mandíb.  ]│  largura total
│ ╰────────╯  [ ] Prefiro decidir na consulta                                │
│ legenda     TOTAL DAS REGIÕES ......................... R$ 1.850,00         │
└───────────────────────────────────────────────────────────────────────────┘
                         ╭ sex., 18 de dez. · 14:00 · Botox · Testa, Boca ...  [ AGENDAR ] ╮  barra (estática)
```

#### 3.5.3 Barra de ação (`.scheduling__action`), por largura

- **Em todas as larguras:** o mesmo vidro flutuante de 4.8 (abaixo de 80 rem, como está). Em 80 rem
  ou mais deixa de ser "o cartão da coluna 3": passa a `grid-column: 1 / -1; justify-self: end;
  width: min(100%, 44rem); grid-template-columns: minmax(0, 1fr) auto; align-items: center;
  column-gap: var(--space-5)`.
- **Resumo numa linha em 48 rem ou mais:** `.scheduling__summary-chosen` vira linha com quebra
  (`display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px var(--space-3)`):
  "sex., 18 de dez. · 14:00" em peso 500 e, ao lado, o procedimento (com as regiões) em `--text-xs`
  muted. Abaixo de 48 rem continua em duas linhas.
- **Botão:** `min-width: 7,5 rem` abaixo de 48 rem, `12 rem` de 48 rem em diante.
- **Sticky:** abaixo de 80 rem, sempre. Em 80 rem ou mais, só **sem** região (`bottom:
  var(--space-3)`); com `[data-regions]`: `position: static` (a barra fecha a faixa). Com aviso da
  PWA visível, estática em qualquer largura (regra atual).
- **Notebook baixo** (80 rem ou mais e `max-height: 47rem`): `padding-block: var(--space-2)`, como
  hoje. Com a barra sticky e a linha de cima de 412 px, a barra pode cobrir até cerca de 17 px do
  fim da linha dos cartões (só o padding); **medir** em 1366 x 657 e 1536 x 730.
- Avisos (`FormNotice` de erro e de conexão) continuam ocupando a linha inteira acima do resumo.
- **Texto do que falta** (4.12.10): "Falta escolher: dia, procedimento, região e horário." (só o que
  falta). Quando só falta a região, "Falta escolher: região."

#### 3.5.4 Ordem, revelação e foco (o Horário não espera a região)

- `timeLocked = !(date && serviceId)` (como era antes da região). A região **não** entra na conta do
  Horário. Some a ideia de `regionsOpenedFor`.
- A faixa de região é **montada** no mesmo instante em que o procedimento é escolhido e tem
  regiões; não há versão travada dela (ela só existe para quem precisa). O **Horário abre no
  mesmo momento**. O `useStepReveal` conta o Horário como passo revelado; a faixa **não** conta.
- **Foco e rolagem na revelação:** vão para o **Horário** (9.5.4 e 9.5.5, sem mudança). A faixa
  entra com a animação de revelação (9.5.3), **sem** mover o foco e **sem** rolar: em 80 rem ou mais
  ela está logo abaixo da linha de cima e a barra avisa; em tablet e celular ela é o painel
  seguinte ao Horário, e rolar para ela esconderia o horário que acabou de abrir.
- **O que diz ao paciente que falta escolher a região:** (a) a barra: "Falta escolher: região e
  horário."; (b) o painel de região fica no estado de **passo atual** (anel champanhe de 4.3/9.5)
  até haver uma decisão, e vira check ao decidir; (c) a meta do cabeçalho ("2 escolhidas",
  "Na consulta").
- **Tab:** lista de procedimentos, horários (e o card da profissional não é focável), caixas de
  região, "Prefiro decidir na consulta", Agendar. Igual à ordem visual em todas as larguras.
- Trocar de procedimento: limpa as regiões e o horário (como já era); se o novo procedimento não
  tem regiões, a faixa sai e **a linha de cima não muda**; se o dia ou o horário já estavam
  escolhidos, continuam.
- Desmarcar todas as regiões depois de escolher o horário: nada trava; só o botão Agendar volta a
  esperar.

#### 3.5.5 O que foi e o que não foi verificado

Prévia estática (HTML temporário, não o site; `scratchpad/layout-regiao/`), com capturas em 1440,
1024, 768, 390 e 320 px com região e em 1440 sem região. Nela confirmei que (a) os três cartões ficam com a mesma altura nos dois casos, (b) a faixa tem o
rosto à esquerda e 4 colunas de caixinhas em 1440, 2 em 1024 e 768 e 1 em 390 e 320, (c) a barra
sticky cobre a primeira fileira de regiões em 1440 x 900 (por isso a exceção do item 5) e (d) o
rótulo "DURAÇÃO MÉDIA" não quebra com o valor empilhado. **Não** medi o site real (exige login), a
altura exata dos cartões, 1366 x 657 e 1536 x 730, toque em aparelho nem leitor de tela.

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

**Correção de 2026-12-13: "DURAÇÃO MÉDIA" não quebra mais.** Causa: `.service-summary__item` é uma
linha `flex` (rótulo à esquerda, valor à direita) e o rótulo, que pode encolher, perdia espaço para
"a confirmar com a clínica" (`--text-sm`, cerca de 170 px) no conteúdo de 309 px do desktop: o
rótulo (cerca de 140 px com o espaçamento largo) quebrava em "DURAÇÃO / MÉDIA". Correção, em todas as
larguras:

- `.service-summary__term { flex: none; white-space: nowrap }`: o rótulo **nunca** quebra.
- `.service-summary__item` vira **empilhado**: `display: grid; row-gap: 2px; justify-content: start;
  min-height: 0` (rótulo em cima, valor embaixo, os dois alinhados à esquerda). Valor:
  `text-align: start; justify-content: flex-start`. Em faixa larga (a lista em duas colunas, 40 rem ou
  mais) cada item continua empilhado, um ao lado do outro (`column-gap: var(--space-6)`).
- Microcopy inalterada ("a confirmar com a clínica", "Duração média", "Valor").
- Custo: cerca de 30 px a mais de altura no Horário; no desktop o cartão tem altura comum com os
  vizinhos (3.5), então não muda a grade; no celular o painel cresce esses 30 px.

### 4.8 Área de confirmação e botão Agendar (`.scheduling__action`)

> **2026-12-13:** a barra é a mesma em todas as larguras e deixou de ser o cartão da coluna 3; ver 3.5.3.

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

### 4.12 Rosto com regiões (FaceMap), 2026-12-07 (revisada em 2026-12-08)

> **Revisão de 2026-12-08.** O usuário achou feio o desenho em traço e pediu uma imagem
> semirrealista, "sem demonstrar as partes inicialmente, um leve destaque, e quando a pessoa passar
> o mouse a região fica colorida e mostra o nome". As seções 4.12.1 a 4.12.3 e 4.12.6 foram
> reescritas para isso; o que o `FaceMap.jsx` e o `FaceMap.css` já feitos precisam mudar está na
> 4.12.13. O resto (fluxo, lista, resumo, microcopy, teclado) continua valendo.
>
> **Revisão de 2026-12-13.** O usuário viu o painel na tela real: a região deixa a grade de cima e
> vira uma **faixa deitada, em largura total, abaixo** dos três cartões (3.5); o **Horário não espera
> mais a região**; o rosto **perde o check** por cima da região escolhida. 4.12.4, 4.12.5, 4.12.9 e
> 4.12.13 foram reescritas e o resto ajustado; onde algo desta seção disser "painel de região na
> coluna 3", "horário só depois da região" ou "marca de check na face", vale 3.5.

Pedido do usuário, nas palavras dele: "A Bruna falou que tem como aplicar Botox em vários lugares.
Então eu quero que você faça uma anatomia da cara humana desenhada, podendo clicar nos lugares da
cara específicos, que ao clicar vai ter um preço específico daquela parte do rosto. Tipo, depois de
escolher o procedimento, aparece uma cara humana desenhada... Porque o Botox, dependendo da
região, tem preços diferentes."

Skills usadas: `frontend-design`, `design-taste-frontend` (só como referência, sem o gate),
`anthropic-skills:canvas-design` (composição da arte), `design-skills:interaction-design`
(estados, gatilho e retorno), `design-skills:accessibility-audit` (contraste e teclado) e
`agent-browser` (as capturas). Contraste calculado à mão; **não medido na tela do site**, porque o
componente ainda não existe.

#### 4.12.1 O que foi entregue e o que falta

| Item | Situação |
| --- | --- |
| `frontend/assets-source/rosto/rosto-agendamento.png` | Imagem original gerada por IA (1024 x 1280), registrada em `decisoes-tecnicas.md`, item 30. |
| `frontend/scripts/generate-face-image.py` e `frontend/src/assets/rosto/` | **Pronto.** Recorte de 800 x 1040 em AVIF e WebP, nas larguras 800, 560 e 400 (de 9 a 38 kB cada). |
| `frontend/src/components/FaceMap/faceMapArt.js` | **Pronto.** Só dados: `viewBox` 800 x 1040 e as 11 regiões sobre a imagem. |
| `FaceMap.jsx`, `FaceMap.css`, tokens | **Do frontend**: ver 4.12.13. |

Prévias e capturas (temporárias, fora do repositório): `scratchpad/rosto-v2/`.

#### 4.12.2 A imagem e as regiões (`faceMapArt.js`)

**Imagem.** Ilustração semirrealista, original, de uma mulher de frente (cabelo preso e repartido ao
meio, rosto simétrico, pescoço e ombros), gerada por IA com autorização do usuário (decisão 30). A
referência que o usuário mostrou, de banco de imagens, **não** foi usada como arte; só orientou o
estilo ("inspire-se, sem copiar"). Fundo liso marfim `#F7EEDF`: a imagem não precisa de placa, ela
**é** a prancha. Recorte para cabeça, pescoço e início dos ombros (800 x 1040, rosto no eixo x = 400),
com os cantos arredondados do próprio quadro (`--radius-lg`, `overflow: hidden`). Peso: 31 kB (AVIF)
e 38 kB (WebP) na maior; 9 e 12 kB na menor. Fica abaixo da dobra: `loading="lazy"`,
`decoding="async"`, `width`/`height` no `<img>`, `alt=""` (decorativa: a lista descreve tudo).

| Export | O que é | Como o componente usa |
| --- | --- | --- |
| `FACE_MAP_VIEW_BOX` / `FACE_MAP_SIZE` | `'0 0 800 1040'` e `{ width: 800, height: 1040 }` | `<svg viewBox>` por cima da imagem, mesma proporção (1 : 1,3). |
| `FACE_MAP_IMAGE` | `{ width, height, widths: [800, 560, 400], prefix, sizes }` | Monta o `<picture>`: `<source type="image/avif" srcSet=...>`, `<source type="image/webp" srcSet=...>` e `<img>` WebP de 560. Arquivos em `src/assets/rosto/{prefix}-{largura}.{avif,webp}` (importar com `import.meta.glob` ou os imports diretos do Vite). |
| `FACE_MAP_REGIONS` | Objeto por **chave do catálogo** (`testa`, `glabela`, `pes-de-galinha`, `olheiras`, `nariz`, `macas-do-rosto`, `bigode-chines`, `boca`, `queixo`, `mandibula`, `pescoco`) | Ver abaixo. |
| `FACE_MAP_MARK` | `{ radius: 30, check: '...' }` | **Sai (2026-12-13):** o rosto não tem mais check por cima; o frontend apaga o import e o export. |
| `FACE_MAP_PAINT_ORDER` | As 11 chaves, das grandes para as pequenas | Desenhar as regiões **nesta ordem**: a pequena fica por cima e vence o clique. |
| `FACE_MAP_FILLS`, `FACE_MAP_LINES`, `FACE_MAP_DOTS` | **Transitório:** listas vazias | Só mantêm o componente antigo compilando. **Remover** junto com a troca do `FaceMap.jsx` (4.12.13); o desenho em traço saiu. |

Cada região: `{ name, paths: string[], anchor: {x, y}, placement, hitStroke }`.

- `name`: o nome em pt-BR do catálogo (vale o catálogo do servidor se divergir).
- `paths`: um caminho por lado (as regiões de dois lados têm dois caminhos; **uma região só**, uma
  escolha só, uma marca só).
- `anchor`: onde desenhar a marca de escolhida e de onde sai o rótulo com o nome. Em regiões de dois
  lados é o lado esquerdo de quem olha.
- `placement`: `'above'` ou `'below'`, de que lado da âncora o rótulo abre (acima para testa,
  glabela, pés de galinha e pescoço; abaixo para as demais), para não cobrir a própria região.
- `hitStroke`: largura em **pixels de tela** de um contorno invisível somado ao clique
  (glabela 28, pés de galinha 24, bigode chinês 24, olheiras, queixo e mandíbula 12, as demais 0).
  Só nas regiões ligadas ao procedimento.

Anatomia (conferida sobre a imagem, sem sobreposição entre vizinhas): testa em oval do alto da
testa até acima das sobrancelhas; glabela entre as pontas internas das sobrancelhas; pés de galinha
no canto externo de cada olho, fora dos cílios; olheiras em meia-lua logo abaixo da pálpebra; nariz da
ponte às asas; maçãs do rosto ovais sobre o rubor; bigode chinês em faixa curva da asa do nariz ao
canto da boca; boca e lábios pelo contorno dos lábios; queixo abaixo do lábio inferior; mandíbula em
faixa de cada lado, do lóbulo da orelha ao queixo, seguindo o contorno do rosto; pescoço abaixo do
queixo até o início dos ombros.

Desenho no SVG, por cima da imagem (mesma caixa, `position: absolute; inset: 0`):

```jsx
<g className="face-map__region" data-region={key} data-state={state}>
  {paths.map((d) => <path key={d} className="face-map__shape" d={d} />)}
  {usable && hitStroke > 0 && paths.map((d) => (
    <path key={`hit-${d}`} className="face-map__hit" data-hit={hitStroke} d={d} />
  ))}
</g>
```

Limite honesto: a imagem é gerada por IA e as regiões são desenhadas **à mão** sobre ela; servem à
escolha, não a uma indicação clínica. Se a imagem ou o recorte mudarem, as coordenadas precisam ser
refeitas.

#### 4.12.3 Estados, cor e rótulo (o rosto só revela a região quando o usuário se aproxima)

Princípio do usuário: **de início as regiões não aparecem coloridas**; só um leve destaque nas
disponíveis. Ao passar o mouse (ou focar a caixa da lista), a região **fica colorida** e aparece o
**nome**. A imagem fica sempre visível por baixo (cor translúcida sobre a pele).

| Estado | `data-state` | Visual na imagem | Além da cor |
| --- | --- | --- | --- |
| Indisponível (não ligada ao procedimento) | `off` | **Nada**: sem destaque, sem contorno, sem cursor, sem hover, sem clique | Só some da lista |
| Disponível, em repouso | `available` | "Leve destaque": véu `--face-veil` (marfim a 10%) e fio de 1,2 px `--face-veil-stroke` (marfim a 70%). Nenhuma cor de marca. | Fio sólido; cursor `pointer` |
| Ativa (mouse sobre a região, mouse sobre a linha da lista ou foco na caixa) | `data-active="true"` | Preenchimento `--face-region-hover` (âmbar a 32%), contorno `--face-region-stroke` (`--color-amber-700`) de 1,8 px e o **rótulo com o nome** | Contorno mais grosso e rótulo (texto) |
| Escolhida | `selected` | Preenchimento `--face-region-selected` (âmbar a 44%) e contorno `--face-region-stroke` de 2,6 px. **Sem símbolo de check por cima** (pedido do usuário, 2026-12-13): fica só o marrom/âmbar. | Preenchimento + contorno grosso no rosto; a lista diz "marcada" com check, borda e peso |
| Escolhida e ativa | | A de escolhida + o rótulo com o nome | |

- **Verde `#2ecc71` não entra** (CLAUDE.md, seção 2: verde é de horário escolhido/confirmado; região
  não é horário e verde sugeriria pedido aceito). Âmbar e champanhe, como o dia escolhido.
- **Rótulo com o nome** (`.face-map__label`, `<span aria-hidden="true">` dentro de
  `.face-map__stage`, o bloco que junta o quadro da imagem e o rótulo, **fora** do `<svg>`;
  não fica direto no `<figure>`), posicionado por porcentagem da âncora:
  `left: calc(x / 800 * 100%)`, `top: calc(y / 1040 * 100%)`, `transform: translate(-50%, ...)`):
  - Pílula: `background-color: var(--face-label-bg)` (espresso 900 a 90%), `border: 1px solid
    var(--face-label-border)` (champanhe a 45%), texto `--face-label-ink` (marfim), `--text-xs`,
    `--weight-medium`, `padding: 5px 11px`, `border-radius: var(--radius-pill)`,
    `box-shadow: var(--shadow-md)`, `white-space: nowrap`, `pointer-events: none`, `z-index` acima
    das marcas.
  - Posição: `placement: 'above'` leva a pílula 16 px **acima** da âncora (`translate(-50%, calc(-100%
    - 16px))`); `'below'`, 16 px abaixo. Só um rótulo por vez (o da região ativa).
  - Não é cortado: o quadro da imagem tem `overflow: hidden`, mas o rótulo fica no `.face-map__stage`
    (`position: relative`, sem `overflow`), então pode passar alguns pixels da borda (os "Pés de
    galinha", em 320 px, saem uns 3 px) sem sumir.
  - `left` e `top` em `style` são o **único estilo inline admitido** no componente (o valor vem do
    dado da âncora e não existe como classe); o resto fica no `FaceMap.css`.
  - Contraste: marfim sobre espresso 900 a 90%, cerca de 15 : 1 (AA e AAA), sobre qualquer pele.
- **Contorno das ativas e escolhidas sobre a pele:** `--color-amber-700` sobre a pele clara dá cerca
  de 3,4 a 4 : 1 (calculado, não medido na tela); o critério para componente gráfico é 3 : 1. O
  marfim do repouso é decorativo (a lista é o controle).
- **Toque (sem `hover`):** tocar numa região disponível alterna a escolha **e mostra o rótulo por
  1,8 s** (ou até tocar em outra); a legenda sob a imagem continua dizendo "Nome · preço". Tocar numa
  região indisponível não faz nada na imagem (a legenda explica, como na 4.12.5).
- **Movimento:** com `prefers-reduced-motion: no-preference`, `fill`, `stroke` e `stroke-width` 140 ms
  e o rótulo com `opacity` 0 a 1 e `translateY` de 4 px a 0 em 140 ms (`--ease-out`); com movimento
  reduzido, tudo instantâneo.
- **Alto contraste e `forced-colors`:** o preenchimento é anulado pelo sistema; contornos em
  `Highlight` para a ativa e a escolhida, `CanvasText` para o repouso, rótulo com `Canvas`/`CanvasText`
  e borda `CanvasText`. A espessura do contorno e o rótulo dizem o estado no rosto; a lista (com check) é a fonte. `prefers-contrast: more`:
  contornos de 2,2 px (ativa) e 3 px (escolhida).

#### 4.12.4 Onde entra e o que muda no fluxo (revisado em 2026-12-13)

O rosto é um **painel novo, "Região"**, numa **faixa deitada de largura total abaixo** dos cartões
Dia, Procedimento e Horário (3.5), **só** quando o procedimento escolhido tem regiões ligadas pela
proprietária. Procedimento sem regiões: nada novo, nada reservado, a página fica como hoje.

- **Não é um quarto passo numerado.** É um complemento do passo 2: o emblema usa o ícone `ScanFace`
  (Lucide) em vez de número e vira check quando decidido; o texto oculto do título é ", complemento
  do passo 2 de 3". A promessa do cabeçalho ("Escolha o dia, o procedimento e o horário") não muda.
  O painel usa `StepPanel` com uma prop `icon` (alternativa ao `number`) e sem `position` numérico.
- **Ordem no DOM e na tela é a mesma, em todas as larguras:** dia, procedimento, horário, **região**,
  ação (3.5.1, item 7). No celular a região vem logo depois do Horário.
- **O Horário abre junto com o procedimento e não espera a região** (3.5.1, item 4). Quem escolhe o
  horário e ainda não decidiu a região vê o botão Agendar esperando: "Falta escolher: região.". A
  decisão de região é: uma ou mais regiões, ou "Prefiro decidir na consulta". Desmarcar tudo depois
  de escolher o horário não trava nada (regra de 9.5.7): só o botão volta a esperar. Trocar de
  procedimento limpa as regiões e o horário.
- **Revelação, foco e rolagem:** a faixa é montada no mesmo instante em que o procedimento é
  escolhido, com a animação de revelação (9.5.3). **Foco e rolagem vão para o Horário** (9.5.4 e
  9.5.5), nunca para a faixa. O `useStepReveal` conta o Horário, não a região.
- **Sem a lista de regiões do procedimento (catálogo ainda carregando):** a faixa não existe; ela
  aparece quando o servidor informa as regiões (4.12.9).

Layout por largura: ver **3.5.2** (grade, alturas iguais, barra de ação). Resumo do painel de região:

| Largura | Painel de região por dentro |
| --- | --- |
| **>= 80 rem** (1440) | Faixa de largura total. Dois blocos lado a lado: **rosto** à esquerda (`--face-width` 15 rem; 12,5 rem no notebook baixo) e **controles** à direita (`minmax(0, 1fr)`, vão `--space-6`, alinhados ao centro vertical do rosto). Regiões em **4 colunas** (`repeat(auto-fill, minmax(10.5rem, 1fr))`: 744 px de largura dão 4). Altura estimada: cerca de 430 px (**medir**). |
| **48 a 79,99 rem** (1024 com barra lateral, 768) | Igual, com o rosto de 17 rem; as regiões em **2 colunas** (a lista tem cerca de 380 a 400 px). |
| **< 48 rem** (390, 320) | **Empilhado**: rosto (até 17 rem, centralizado; em 320 px, 100% da coluna, cerca de 240 px), legenda, lista em **1 coluna**, "Prefiro decidir na consulta", total. A glabela fica com cerca de 48 px de toque pelo `hitStroke`. Altura estimada em 390: cerca de 1.150 px por causa das 8 caixinhas de 56 px (**medir**); a barra flutuante continua embaixo mostrando o que falta. |

A faixa usa `container-type: inline-size` (já usa): o corte entre empilhado e lado a lado é
**36 rem de largura do painel** (o que dá o corte em 48 rem de tela), não a largura da tela.

#### 4.12.5 Composição da faixa (rosto à esquerda e controles à direita; empilhada só no celular)

```
┌ (rosto) Região ──────────────────────────────────────────────── 2 escolhidas ┐
│ ╭ imagem ────────╮   REGIÕES DESTE PROCEDIMENTO                              │
│ │ rótulo com o   │   ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌──────┐ │
│ │ nome sobre a   │   │[x] Testa    │ │[ ] Entre as │ │[ ] Pés de   │ │[ ] Ol│ │   caixinhas de
│ │ região ativa   │   │ R$ 600,00   │ │ sobrancelhas│ │ galinha     │ │ a con│ │   56 px de altura,
│ ╰────────────────╯   └─────────────┘ └─────────────┘ └─────────────┘ └──────┘ │   4 colunas
│ Testa · R$ 600,00    (mais uma fileira de 4)                                  │
│ (legenda)            ┌───────────────────────────────────────────────────────┐ │
│                      │[ ] Prefiro decidir na consulta                         │ │   largura toda
│                      └───────────────────────────────────────────────────────┘ │
│                      TOTAL DAS REGIÕES ............................ R$ 1.850,00 │
│                      Mais 1 região a confirmar com a clínica.                  │
└──────────────────────────────────────────────────────────────────────────────┘
```

(Os valores do desenho são só para mostrar a composição; os reais vêm do servidor e podem estar
ausentes.)

Marcação:

```jsx
<StepPanel icon={ScanFace} title="Região" meta="2 escolhidas" className="scheduling__region ...">
  <div className="face-map">
    <figure className="face-map__figure">               {/* atalho visual; o FaceMap.jsx desenha daqui */}
      <div className="face-map__stage">             {/* imagem + rótulo; position: relative, sem overflow */}
        <div className="face-map__frame">           {/* quadro da imagem: raio e overflow hidden */}
          <picture>… <img src alt="" width="800" height="1040" loading="lazy" decoding="async" /></picture>
          <svg className="face-map__svg" viewBox="0 0 800 1040" aria-hidden="true" focusable="false">…</svg>
        </div>
        <span className="face-map__label" aria-hidden="true" style={{ left, top }}>{nome da região ativa}</span>
      </div>
      <figcaption className="face-map__caption">{legenda da região ativa ou a instrução}</figcaption>
    </figure>
    <div className="face-map__controls">
      <fieldset className="face-map__list">             {/* controle principal acessível */}
        <legend className="face-map__legend">Regiões deste procedimento</legend>
        <ul className="face-map__options">            {/* grade de caixinhas */}
          {regiões ligadas.map(… <li><label className="face-map__option"><input type="checkbox" …/> <span mark/> nome <span price/></label></li>)}
        </ul>
        <label className="face-map__option face-map__option--later"><input type="checkbox" …/> Prefiro decidir na consulta <span>A clínica define as regiões e o valor com você.</span></label>
      </fieldset>
      <output className="face-map__status">…</output>   {/* região viva, polida */}
      <dl className="face-map__total">…</dl>
    </div>
  </div>
</StepPanel>
```

**Lista (o controle principal), em caixinhas (2026-12-13).** Padrão da lista de procedimentos (4.5)
com caixa de seleção em vez de rádio, mas cada região é uma **caixinha** com borda, não uma linha
solta, e as caixinhas formam uma **grade**: `.face-map__options { display: grid;
grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr)); gap: var(--space-2); margin: 0;
padding: 0; list-style: none }` (4 colunas em 1440, 2 em 1024 e 768, 1 em 390 e 320; as regiões
entram em fileiras, da esquerda para a direita).

| Parte | Especificação |
| --- | --- |
| Caixinha (`.face-map__option`) | `display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-areas: 'mark name' '. price'; column-gap: var(--space-3); row-gap: 2px; align-items: center; height: 100%; min-height: 3.5rem` (56 px, acima dos 44 px; 48 px só com `hover: hover` e `pointer: fine` em notebook baixo); `padding: var(--space-2) var(--space-3); border: 1px solid var(--glass-border); border-radius: var(--radius-md); background-color: var(--glass-hover-soft); font-size: var(--text-sm); line-height: 1.25`. A `<input type="checkbox">` nativa fica invisível cobrindo a caixinha (`position: absolute; inset: 0; opacity: 0; margin: 0`): a caixinha toda é o alvo. O nome fica ao lado da marca e o **preço embaixo do nome** (alinhado ao nome, não à direita: a caixinha é estreita, 168 px). |
| Marca (`__mark`) | Quadrado de 1,25 rem, raio 6 px, borda 1,5 px `--border-strong`. Escolhida: fundo `--gradient-day`, ícone `Check` (Lucide, 0,875 rem, traço 2,5, cor `--color-espresso-950`) no meio. |
| Nome | Peso 400; escolhida, `--weight-medium`. |
| Preço | Coluna à direita, `--text-sm`, `tabular-nums`, `text-align: end`. Sem preço: "a confirmar com a clínica" em `--text-xs`, `--text-muted`, até duas linhas (`max-width: 7rem`). |
| Hover (`hover: hover`) | Fundo `--glass-hover-soft`; **acende a região correspondente na face** (`data-active`). |
| Foco (`:has(:focus-visible)`) | Anel global `2px solid var(--focus-ring)`, `outline-offset: 2px`; também acende a região na face. |
| Escolhida (`:has(:checked)`) | Borda `color-mix(in srgb, var(--accent) 55%, transparent)`, fundo `--glass-hover` (mais claro que o de repouso), peso 500, marca preenchida com o check. Estado = marca + borda + peso, nunca só cor. **É aqui, e só aqui, que o check aparece** (o rosto não tem mais). |
| "Prefiro decidir na consulta" | Uma caixinha de **largura toda** da grade, **abaixo** dela (`margin-top: var(--space-2)`), com o mesmo visual das outras; no lugar do preço, `--text-xs` muted: "A clínica define as regiões e o valor com você.". **Exclui** as regiões: marcar uma limpa a outra (o `<output>` avisa). Não tem preço. |

**Face (atalho visual).** Clique ou toque numa região `available` ou `selected` alterna a mesma
caixa da lista (o estado vive num só lugar). Hover e foco das duas partes se espelham. Na faixa
larga o rosto fica à esquerda e a legenda fica **embaixo dele**, na mesma coluna.

**Legenda sob a imagem** (`figcaption`, `--text-sm`, altura mínima de duas linhas para não pular):

- Nenhuma região ativa: a instrução "Escolha as regiões no rosto ou na lista."
- Região ativa (passar o mouse, focar a linha ou tocar/clicar na região): "Testa · R$ 600,00" ou
  "Testa · a confirmar com a clínica" (nome em `--weight-medium`).
- Toque numa região neutra: "Nariz não está disponível para Botox." (some em 4 s ou ao tocar outra).

A legenda é `aria-hidden` (a lista e o `<output>` já dizem tudo ao leitor de tela).

**Resumo e total** (`.face-map__total`, `<dl>`, sem caixa, no fim da coluna de controles;
`border-top: 1px solid var(--glass-divider)`, `padding-top: var(--space-3)`). Em 36 rem ou mais de
painel, o `dt` ("Total das regiões") fica à esquerda e o `dd` (o valor) à direita **na mesma linha**
(`display: flex; justify-content: space-between; align-items: baseline`), e a nota "Mais n região(ões)
a confirmar..." ocupa a linha de baixo; empilhado no celular:

| Situação | Conteúdo |
| --- | --- |
| Nenhuma escolhida | Texto muted: "Nenhuma região escolhida." Sem total. |
| Escolhidas, todas com preço | `dt` "Total das regiões" (`--text-xs`, caixa alta, `--tracking-label`, muted); `dd` valor em Bodoni `--text-lg`, `tabular-nums`, `--heading` (como o "Valor" de 4.7). |
| Escolhidas, algumas sem preço | O total soma **só as que têm preço**; embaixo, `--text-xs` muted: "Mais 1 região a confirmar com a clínica." / "Mais 2 regiões a confirmar com a clínica." |
| Escolhidas, nenhuma com preço | `dd` "a confirmar com a clínica" (Montserrat `--text-sm`, muted; classe `--pending`, como 4.7). |
| "Prefiro decidir na consulta" | `dd` "a definir na consulta" no lugar do total. |

A frase do pagamento **não se repete** aqui (continua só em `ServiceSummary`, 4.7). Nada neste
painel usa "pagar", "pagamento" ou "cobrança": preço é informação, não transação.

`ServiceSummary` (no painel do horário): a linha "Valor" mostra o mesmo total das regiões (ou "a
confirmar com a clínica" / "a definir na consulta") quando o procedimento tem regiões; sem regiões,
como hoje.

#### 4.12.6 Tokens

Usados, existentes: `--glass-*` (painel, divisores, hover), `--accent`, `--border-strong`,
`--focus-ring`, `--text`, `--text-muted`, `--heading`, `--gradient-day`, `--size-touch`,
`--size-control-fine`, `--radius-md`, `--radius-lg`, `--radius-pill`, `--space-*`, `--text-xs/sm/lg`,
`--weight-medium`, `--tracking-label`, `--shadow-md`, `--ease-out`, `--ease-standard`,
`--duration-fast`, `--color-ivory`, `--color-champagne`, `--color-amber-700`, `--color-espresso-900`.

**Tokens do rosto (revisão de 2026-12-08)**, em `tokens.css`, bloco "Rosto com regiões":

| Token | Valor | Uso |
| --- | --- | --- |
| `--face-veil` | `color-mix(in srgb, var(--color-ivory) 10%, transparent)` | Véu da região disponível em repouso |
| `--face-veil-stroke` | `color-mix(in srgb, var(--color-ivory) 70%, transparent)` | Fio da região disponível em repouso |
| `--face-region-hover` | `color-mix(in srgb, var(--color-amber) 32%, transparent)` | Região ativa (era 40%) |
| `--face-region-selected` | `color-mix(in srgb, var(--color-amber) 44%, transparent)` | Região escolhida (era 62%: a pele precisa continuar visível) |
| `--face-region-stroke` | `var(--color-amber-700)` | Contorno da ativa e da escolhida (já existe) |
| ~~`--face-mark` / `--face-mark-ring` / `--face-mark-ink`~~ | | **Saem (2026-12-13):** sem check no rosto. |
| `--face-label-bg` / `--face-label-border` / `--face-label-ink` | `color-mix(in srgb, var(--color-espresso-900) 90%, transparent)` / `color-mix(in srgb, var(--color-champagne) 45%, transparent)` / `var(--color-ivory)` | Rótulo com o nome |
| `--face-width` | `17rem` (15 rem em 80 rem ou mais; 12,5 rem em 80 rem com altura até 47 rem) | Largura do rosto (já existe; agora é a coluna esquerda da faixa) |

**Saem** (a imagem substituiu o desenho em traço): `--face-plate-top`, `--face-plate-bottom`,
`--face-ink`, `--face-hair`, `--face-region` (o realce de repouso), `--face-region-stroke-selected`
e `--face-region-off` (a indisponível não tem mais nenhum desenho). Também saem as classes
`.face-map__hair`, `.face-map__line*`, `.face-map__dot` e `.face-map__plate`.

#### 4.12.7 Teclado, leitor de tela e toque

- **A lista é o controle.** Tab chega a cada caixa (e a "Prefiro decidir na consulta"); Espaço
  alterna. Sem setas e sem `tabindex` rodante (são caixas de seleção independentes, não um grupo
  de rádios). Ordem de Tab: lista de procedimentos, lista de regiões, horários, Agendar.
- **O rosto não entra no Tab nem na árvore de acessibilidade** (`aria-hidden="true"` no `<figure>`,
  que cobre a imagem com `alt=""`, o `<svg>`, o rótulo e a legenda; regiões sem `tabindex`). É um atalho para mouse e toque que mexe nas mesmas caixas.
  Nada que o rosto faz é impossível pela lista.
- **Rótulos falados:** a caixa tem o nome da região como rótulo e o preço em `aria-describedby`:
  "Testa, caixa de seleção, não marcada, R$ 600,00" / "Boca e lábios, caixa de seleção, marcada, a
  confirmar com a clínica". O `<fieldset>` tem `<legend>` "Regiões deste procedimento".
- **Região viva** (`<output class="face-map__status">`, visualmente oculto, `aria-live="polite"`):
  "Testa escolhida. 2 regiões, total R$ 1.200,00." / "Testa removida. 1 região, total R$ 600,00." /
  "Decisão na consulta escolhida. Regiões desmarcadas." / "Regiões limpas ao trocar de
  procedimento." Texto novo a cada mudança; sem repetir a lista inteira.
- **Foco:** ao escolher pelo rosto, o foco **não** se move (o leitor de tela não está no rosto). Ao
  revelar o painel, o foco vai para o `<h2>` (9.5.5).
- **Toque:** linhas de 44 px; no rosto, `hitStroke` amplia as regiões pequenas (cerca de 48 px no
  celular de 390 px). A glabela é a mais difícil; **a lista continua sendo o caminho garantido** no
  celular, e o rosto é conforto. `touch-action: manipulation` no `<svg>` (sem atraso de toque
  duplo); `-webkit-tap-highlight-color: transparent` (o estado já é visível).
- **Cor e estado:** no rosto, escolhida = preenchimento + contorno grosso (sem check); na lista, escolhida = check + borda + peso; ativa = rótulo com o nome;
  indisponível = sem desenho e fora da lista. Nada só por cor.
- **`prefers-reduced-motion`:** as transições abaixo ficam instantâneas.
- `prefers-reduced-transparency` / `prefers-contrast: more`: a imagem já é opaca; contornos da
  região ativa e da escolhida sobem para 2,2 e 3 px (4.12.3).

#### 4.12.8 Movimento (a linguagem de 4.10)

Mesma curva (`--ease-out`), distâncias curtas, só em `prefers-reduced-motion: no-preference`:

| O quê | Como |
| --- | --- |
| Painel entra | A revelação de 9.5.3 (360 ms, 8 px). |
| Região muda de estado | `fill`, `stroke` e `stroke-width` em `--duration-fast` (140 ms). O rótulo entra com `opacity` e `translateY(4px)` em 140 ms. |
| ~~Marca de check na face~~ | Saiu com o check (2026-12-13). |
| Linha da lista | Fundo e borda 140 ms; marca com `scale` 0,4 a 1 em 160 ms (igual a 4.5). |
| Total | Troca de texto com fade de 160 ms (igual ao resumo da ação, 4.8). Sem contagem animada de número. |

Nada em loop e nada na rolagem.

#### 4.12.9 Estados do painel

| Estado | O que aparece |
| --- | --- |
| Procedimento sem regiões | O painel **não existe**; nada reservado. |
| Carregando as regiões (o servidor ainda não respondeu) | Cabeçalho + esqueleto na faixa: bloco vazio com a proporção 1 : 1,3 à esquerda (`.skeleton`, 4.9) e 8 caixinhas de 56 px à direita + `<output class="visually-hidden">Carregando as regiões</output>`. O esqueleto só aparece depois de 150 ms. |
| Erro ao carregar | `FormNotice` de erro "Não foi possível carregar as regiões." e o botão "Tentar novamente" (`patient-page__retry`) dentro da faixa. O Horário **continua aberto** (não depende da região); o botão Agendar fica desabilitado e a barra diz "Falta escolher: região." |
| Nenhuma escolhida | Imagem com o leve destaque nas regiões ligadas (`available`) e nada nas demais (`off`); legenda com a instrução; resumo "Nenhuma região escolhida."; meta do cabeçalho vazia; emblema com o ícone. |
| Uma ou mais escolhidas | Regiões preenchidas no rosto (sem check) e caixinhas marcadas na lista; total; meta "1 escolhida" / "2 escolhidas"; emblema vira check; o botão Agendar passa a depender só do horário. |
| Decidir na consulta | Regiões desmarcadas (`available` em repouso); caixinha "Prefiro decidir..." marcada; total "a definir na consulta"; meta "Na consulta"; o botão Agendar passa a depender só do horário. |
| Procedimento trocado | Regiões e "decidir" limpos; se o novo procedimento também tem regiões, o painel mostra as dele (a face redesenha os estados, sem animação de entrada); se não tem, o painel sai. |
| Sem conexão | Nenhuma ação extra: a escolha de região é local; o envio já fica desabilitado (4.8). |

#### 4.12.10 Microcopy (pt-BR, sentença-caso)

| Onde | Texto |
| --- | --- |
| Título do painel | "Região" |
| Texto oculto do título | ", complemento do passo 2 de 3" (e ", concluído") |
| Meta do cabeçalho | "1 escolhida", "2 escolhidas", "Na consulta" |
| Legenda da lista | "Regiões deste procedimento" |
| Instrução sob a imagem | "Escolha as regiões no rosto ou na lista." |
| Região ativa | "{Nome} · {R$ 0,00 ou a confirmar com a clínica}" |
| Região neutra tocada | "{Nome} não está disponível para {procedimento}." |
| Opção | "Prefiro decidir na consulta" / apoio: "A clínica define as regiões e o valor com você." |
| Sem escolha | "Nenhuma região escolhida." |
| Total | "Total das regiões"; sem preço: "a confirmar com a clínica"; consulta: "a definir na consulta" |
| Parte sem preço | "Mais 1 região a confirmar com a clínica." / "Mais {n} regiões a confirmar com a clínica." |
| Carregando | "Carregando as regiões" |
| Erro | "Não foi possível carregar as regiões." + "Tentar novamente" |
| Resumo da ação (falta) | "Falta escolher: dia, região e horário." (ordem: dia, procedimento, região, horário) |
| Resumo da ação (escolhido) | Linha 2: "Botox · Testa e Boca e lábios" até duas regiões; com três ou mais: "Botox · 3 regiões"; na consulta: "Botox · regiões na consulta" |
| `<output>` | "{Nome} escolhida. {n} região(ões), total {R$}." etc. (4.12.7) |

Palavras proibidas aqui, além das de 9.6: "pagar", "pagamento" (fora do `ServiceSummary`),
"desconto", "promoção", "a partir de". Preço é o do catálogo, sem adjetivo.

#### 4.12.11 Passo final (`BookingSuccess`) e Minha agenda

- **`BookingSuccess`**: dentro do resumo (lista de definição, 4.11), depois do procedimento, uma
  linha `dt` "Regiões" (visualmente oculto como os outros rótulos) e `dd` com os **nomes** das
  regiões escolhidas ("Testa, Boca e lábios") ou "A definir na consulta", em `--text-sm`. **Sem
  preço e sem total** (alinhado em 2026-12-13 com `painel-administrativo.md` 17.4: depois do
  pedido, a API não devolve preço ao paciente; o preço aparece só na escolha, que é o preço
  público). Os textos de estado ("Solicitado: aguardando confirmação da clínica." etc.) não mudam e
  nenhuma palavra de pagamento entra.
- **`AppointmentCard`** (Minha agenda e Histórico): uma linha `--text-xs` muted abaixo do
  procedimento: "Regiões: Testa, Boca e lábios" (ou "Regiões: a definir na consulta"). Sem preço no
  cartão. Pedidos antigos, sem regiões, não mostram a linha.
- Os nomes mostrados vêm **da resposta do servidor** (o pedido guardado), nunca do que a tela
  guardou: a clínica é a fonte. O total da tela de escolha é conferido pelo servidor no pedido
  (`displayedTotalCents`; diferente, 409 `FACE_REGIONS_CHANGED`, 17.4).

#### 4.12.12 Critérios de aceitação (design) e riscos

Verificáveis pelo frontend/QA:

1. Um procedimento sem regiões: nenhum painel novo, grade idêntica à atual (menos a ação, que agora é a barra de 3.5), testes atuais intactos.
2. Com regiões ligadas (ex.: 4 das 11): na face, 4 `available` e 7 `off`; a lista tem 4 linhas;
   as 7 não aparecem na lista nem reagem ao clique.
3. Clicar na região na face marca a caixa da lista e vice-versa; as duas ficam sempre iguais.
4. Total: soma só as regiões com preço; sem preço mostra "a confirmar com a clínica"; mistura mostra
   o total e "Mais n região(ões) a confirmar com a clínica."
5. "Prefiro decidir na consulta" e regiões se excluem; o `<output>` anuncia.
6. Tab percorre só a lista e "decidir"; nada da face recebe foco; foco visível em todas as linhas.
7. Em 320, 390, 768, 1024 e 1440 px: sem rolagem horizontal; linhas de 44 px; o rosto não corta; a
   glabela (a menor) acerta com o dedo (testar em aparelho ou emulação de toque).
8. Com `prefers-reduced-motion: reduce` nada anima; com `forced-colors: active` a escolhida se
   distingue no rosto (contorno grosso) e na lista (check).
9. Contraste: texto da lista e do resumo sobre o vidro >= 4,5 : 1 (mesmos tokens do resto da área);
   contornos da região ativa e da escolhida >= 3 : 1 sobre a pele (calculado: cerca de 3,4 a 4 : 1) e rótulo cerca de 15 : 1.
10. **Alturas (3.5):** em 1440, 1366 e 1536, os três cartões de cima têm a mesma altura **antes e depois**
    de escolher o procedimento, com e sem região, e **nenhum se move** ao escolher Botox; em 1024 e 768
    `date` e `service` têm a mesma altura; **nenhum check** aparece sobre o rosto.
11. **Barra (3.5):** com região em 1440, a barra fica depois da faixa e não cobre a primeira fileira de
    regiões; sem região em 1366 x 657, o botão Agendar aparece sem rolar. "DURAÇÃO MÉDIA" em uma linha
    em 1440, 390 e 320.
12. O texto da tela não contém as palavras de 4.12.10 nem as de 9.6
    (`grep -rniE "fict|provis|demonstr|pagar|desconto|a partir de" frontend/src`).

Riscos e decisões que ficam com o agente principal / usuário:

- **Horário abre sem esperar a região (decisão de 2026-12-13, 3.5.1 item 4):** o paciente pode
  escolher o horário e só então ver que falta a região. Cobertura: barra ("Falta escolher: região."),
  anel de passo atual e meta do painel de região; sem rolagem automática até a faixa (ela esconderia
  o horário). Se o teste de uso mostrar gente chegando ao botão sem ver a faixa, a saída é rolar até
  a faixa **quando o paciente escolhe o horário** e ainda falta a região.
- **Barra estática com a faixa em 80 rem ou mais (3.5.1 item 5):** o "Falta escolher" só aparece ao
  rolar até o fim; a faixa e o anel de passo atual cobrem isso. A alternativa (sticky) cobre a
  primeira fileira de regiões em 1440 x 900.
- **Ordem do DOM (3.5.1 item 7):** no celular o rosto aparece depois do Horário, não logo depois do
  Procedimento. A alternativa (região antes do Horário no DOM) exigiria reordenar por CSS no
  desktop e quebraria a ordem do Tab.
- **"Prefiro decidir na consulta":** confirmado pelo planejador (`painel-administrativo.md` 17.4,
  T7: com regiões ligadas, o paciente escolhe ao menos uma região ou essa opção); o texto de apoio
  ("A clínica define as regiões e o valor com você.") **afirma uma regra da clínica** e precisa da
  confirmação da proprietária antes de ir ao ar.
- **Preços por região:** nenhum foi inventado em lugar nenhum; sem preço no banco, "a confirmar
  com a clínica" (decisão de 2026-11-24).
- **Rosto único e feminino** para todos os pacientes e procedimentos; um rosto masculino ou
  neutro é outro desenho. Pedir a opinião do usuário.
- **A imagem tem fundo marfim claro (o único bloco claro da área):** se na tela atrair o olhar mais
  que a ação (o teste de 5 segundos, 1.4), a saída é escurecer a moldura com um degradê nas bordas
  (`::after`) ou recortar mais justo. Não medido ao vivo.
- **Imagem gerada por IA:** a clínica precisa aprovar e os termos de uso precisam de revisão
  (`decisoes-tecnicas.md`, item 30). A foto de referência do usuário (banco de imagens) não foi usada.
- **Não medido:** alturas do painel (estimadas), toque em aparelho real, leitor de tela real,
  Safari e iOS.

#### 4.12.13 O que muda no `FaceMap.jsx`, no `FaceMap.css` e no `FaceRegionPicker` (para o frontend, 2026-12-08)

O `FaceMap.jsx` e o `FaceMap.css` atuais desenham o rosto em traço; isto é o que troca. A
`faceMapArt.js` nova **já está no repositório** e, até a troca, o componente antigo compila (as três
listas vazias do item 3). Divisão (como implementado em 2026-12-08): o `FaceRegionPicker` é o
painel (lista, "Prefiro decidir na consulta", total) e desenha o `FaceMap.jsx` dentro dele; o
`FaceMap.jsx` desenha só o `<figure>` (estágio, imagem, regiões, rótulo e legenda).

1. **Imagem por baixo.** Dentro de `.face-map__frame` (novo, no lugar de `.face-map__plate`):
   `<picture>` com `<source type="image/avif">` e `<source type="image/webp">` e `<img alt=""
   width={800} height={1040} loading="lazy" decoding="async">` (dados em `FACE_MAP_IMAGE`; os
   arquivos em `src/assets/rosto/`). O `<svg>` fica por cima (`position: absolute; inset: 0; width:
   100%; height: 100%`). `.face-map__frame`: `position: relative; overflow: hidden;
   border-radius: var(--radius-lg); line-height: 0`, sem `data-surface="light"`, sem padding, sem
   gradiente (o fundo marfim vem da imagem; enquanto ela carrega, `background-color: var(--color-ivory)`
   e `aspect-ratio: 800 / 1040`).
2. **Só as regiões no `<svg>`.** Apagar o desenho de `FACE_MAP_FILLS`, `FACE_MAP_LINES` (`Strokes`) e
   `FACE_MAP_DOTS`, e os imports; apagar `.face-map__hair`, `.face-map__line*` e `.face-map__dot` do
   CSS. Manter o `viewBox` (`FACE_MAP_VIEW_BOX`) e o `width`/`height` (`FACE_MAP_SIZE`). Remover as
   três listas transitórias da `faceMapArt.js` depois.
3. **Estados (4.12.3).** `off`: sem `stroke`, sem `fill`, **sem** `pointer-events` e sem `cursor`;
   renderizar a região indisponível só se o clique em região indisponível ainda precisar de
   `onBlocked` (a legenda "Nariz não está disponível para Botox."): nesse caso, `fill: transparent;
   pointer-events: all` e nenhum contorno. `available`: `fill: var(--face-veil); stroke:
   var(--face-veil-stroke); stroke-width: 1.2px`. `data-active='true'`: `fill:
   var(--face-region-hover); stroke: var(--face-region-stroke); stroke-width: 1.8px`. `selected`:
   `fill: var(--face-region-selected); stroke: var(--face-region-stroke); stroke-width: 2.6px`.
   Trocar os tokens (4.12.6) e apagar os que saem de `tokens.css`.
4. **Sem marca de escolhida (2026-12-13).** Apagar o `<g>` do check (`face-map__mark`, o disco e o
   `path`) e o `.face-map__mark*` do CSS, e o `FACE_MAP_MARK` da `faceMapArt.js`; a região escolhida
   fica só com o preenchimento e o contorno de 3. O check continua **na lista**
   (`.face-map__mark-icon`, que é outra coisa). Apagar `--face-mark*` de `tokens.css`.
5. **Rótulo com o nome (novo).** `<span className="face-map__label" aria-hidden="true">` dentro de
   `.face-map__stage` (que junta o quadro da imagem e o rótulo; não direto no `<figure>`), depois
   do quadro da imagem, renderizado **só quando há região ativa**
   (`activeKey` com estado `available` ou `selected`). Texto `FACE_MAP_REGIONS[activeKey].name`.
   Posição pela âncora em porcentagem: `style={{ left: `${(x / 800) * 100}%`, top: `${(y / 1040) * 100}%` }}`
   (exceção a "sem estilo inline": o valor vem do dado e não existe como classe) e
   `data-placement={placement}` para o CSS escolher o `transform` (4.12.3).
6. **Quem acende a região.** `activeKey` já existe; ele passa a ser alimentado por: mouse sobre a
   região (`onMouseEnter`/`onMouseLeave`, como hoje), **mouse sobre a linha da lista**
   (`onMouseEnter`/`onMouseLeave` do `<label>`), **foco na caixa da lista** (`onFocus` e `onBlur` do
   `<input>`; só `:focus-visible` quando possível) e, no toque, o próprio toque (item 7). A
   `FaceRegionPicker` já tem `onActivate`; ligue os três eventos da linha a ele.
7. **Toque.** Quando `window.matchMedia('(hover: none)').matches`, tocar numa região disponível chama
   `onToggle` e mostra o rótulo por 1,8 s (um `setTimeout` limpo ao desmontar e ao tocar outra região);
   o rótulo some sozinho. Com `hover: hover`, o rótulo acompanha o mouse e o foco, sem tempo.
8. **A legenda sob a imagem continua** ("Nome · preço", instrução, aviso de região indisponível), e
   continua `aria-hidden`. O rótulo mostra **só o nome**; o preço fica na legenda e na lista.
9. **Acessibilidade, inalterada:** o `<figure>` inteiro `aria-hidden="true"`; nada focável nele;
   `alt=""`; a lista de caixas é o controle principal; o `<output>` polido fica como está.
10. **Movimento.** Transições de `fill`, `stroke` e `stroke-width` e a entrada do rótulo só em
    `prefers-reduced-motion: no-preference`; o rótulo com `opacity` e `translateY(4px)` em
    `--duration-fast`. Sem animação de entrada do check com movimento reduzido (já é assim).
11. **Testes** (`FaceMap.test.jsx` e do picker): a região indisponível não tem estilo visível nem
    `cursor`; o rótulo aparece com o nome ao `mouseenter` na região e na linha da lista e ao focar a
    caixa, e some ao sair; **a região selecionada não tem check no SVG** (o check está só na lista); `<img alt="">` presente com `loading="lazy"`;
    nenhum elemento do rosto recebe Tab. Conferir em 320, 390, 768, 1024 e 1440 px e com
    `prefers-reduced-motion: reduce`.

**Layout novo, 2026-12-13 (a spec completa está em 3.5; aqui o que muda em cada arquivo):**

12. **`SchedulingPage.jsx`:** a ordem dos filhos do `<form>` passa a ser `date`, `service`, `time`,
    `region`, `action`. `timeLocked = !(date && serviceId)` (apagar `regionsOpenedFor` e o que o
    mantém). A faixa de região é montada quando o procedimento tem regiões, **sem** `locked`, e
    **não** conta no `useStepReveal` (o foco e a rolagem da revelação vão para o Horário).
    `canSubmit` continua exigindo região decidida. `data-regions` continua no `<form>`.
13. **`SchedulingPage.css`:** o grid de 3 colunas passa a `grid-template-rows: minmax(var(--time-panel-min), auto)` e
    `grid-template-areas: 'date service time' / 'action action action'`, com `'region region region'`
    entre as duas quando `[data-regions]`; em 48 rem, `'date service' / 'time time' / 'region region' /
    'action action'`. Sair: as áreas e linhas antigas, o `min-height` do `.scheduling__time`, o
    `align-self: start` de `date` e `service`, o `[data-regions]` de 3 colunas com `region` na coluna
    3, o `min-height` do `.scheduling__summary`. Entrar: `.step { align-content: start }`.
14. **Barra (`.scheduling__action`):** as regras de 3.5.3 (largura `min(100%, 44rem)` e
    `justify-self: end` a partir de 80 rem, resumo numa linha a partir de 48 rem, estática com
    `[data-regions]` em 80 rem ou mais).
15. **`FaceRegionPicker.css`:** `.face-map__options` em grade `repeat(auto-fill, minmax(10.5rem, 1fr))`
    (4.12.5), caixinha com borda e `min-height: 3.5rem`, preço embaixo do nome, "decidir na consulta"
    de largura toda, total em linha (`dt` à esquerda e `dd` à direita) a partir de 36 rem; o `.face-map`
    com `align-items: center` e `column-gap: var(--space-6)` no lado a lado.
16. **`ServiceSummary.css`:** o item empilhado e `white-space: nowrap` no rótulo (4.7).
17. **Testes:** a ordem do DOM (`time` antes de `region`); o Horário abre sem região escolhida e o
    botão Agendar fica desabilitado até a região (ou "decidir na consulta") ser escolhida; "Falta
    escolher: região e horário." / "Falta escolher: região."; o rótulo "Duração média" em um só
    elemento sem quebra (classe/estilo, não testável em jsdom: conferir na tela).

Pendente de aprovação (do usuário e da clínica): a imagem é gerada por IA; os termos de uso da
ferramenta para uso comercial e a aprovação da clínica seguem a lista de `decisoes-tecnicas.md`, item
30. Não medi o desempenho de carregamento no site (só os tamanhos dos arquivos) nem testei em
aparelho de toque.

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
