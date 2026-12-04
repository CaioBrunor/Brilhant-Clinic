# Desempenho do painel administrativo (`admin/`)

Este documento guarda as medições de velocidade do painel, sempre com o mesmo roteiro, para
comparar antes e depois de uma mudança visual. Cada medição é uma seção própria.

- [Linha de base (antes da pele vidro, 2026-11-29)](#linha-de-base-antes-da-pele-vidro-2026-11-29)
- [Depois da pele vidro](#depois-da-pele-vidro) (2026-11-30)

Convenções: "mediana" é a mediana de 3 execuções, com a faixa mínimo-máximo entre parênteses
quando útil; KB são KiB (1024 bytes); "gzip" é nível 9; "pronto" é o instante em que o conteúdo
da página (não o esqueleto) está no DOM e já foi pintado (dois quadros depois). Tudo que está
em tabela foi **medido**. O que é **inferência** vem marcado assim, na seção "Gargalos".

---

## Linha de base (antes da pele vidro, 2026-11-29)

### 1. Ambiente

| Item | Valor |
|---|---|
| Máquina | Intel Core i5-13420H (12 threads lógicas), 15,7 GB de RAM, Windows 11 Home 10.0.26200 |
| Navegador | Microsoft Edge 158.0.4370.45, headless (`--headless=new`), perfil novo e temporário a cada medição, sem extensões. Renderização de GPU do modo headless (não é a de um celular real) |
| Ferramentas | Node 24.15.0; protocolo DevTools (CDP) dirigido por scripts próprios; Lighthouse 13.6.0 via `npx` (cache do npm, nada entrou no `package.json`) |
| Código medido | `admin/` (Vite 8.3.8, React 19.3.1, react-router 8.5.3, zod 4.6.7, react-hook-form 7.92.0). `admin/` ainda não está no git (aparece como não rastreado), então o build se identifica pelos nomes: `index-CzlCQ6ck.js` e `index-BNX8hpTr.css` |
| Build | `npm run build` em `admin/` (1,0 s), 95 arquivos em `dist/assets` |
| Servidor do painel | `vite preview --port 5174 --strictPort --host localhost` servindo `admin/dist`. O preview faz o proxy de `/api/admin` e `/api/health` para a API como o servidor de desenvolvimento (conferido: `GET http://localhost:5174/api/health` devolveu 200). Não foi preciso mudar o `vite.config.js` |
| API | `node --env-file-if-exists=.env src/server.js` (NODE_ENV=development, porta 3000) com `DATABASE_URL` = `TEST_DATABASE_URL`, ou seja, o banco `brilhant_clinic_test` (MariaDB do XAMPP). Origin aceito: `http://localhost:5174` |
| Características do preview que a hospedagem final pode não ter | HTTP/1.1 (no máximo 6 conexões por origem), gzip e sem brotli, `Cache-Control: no-cache` nos arquivos. Cada execução começa com o cache HTTP do navegador vazio (carga fria) |

**Perfis**

| Perfil | Viewport | CPU | Rede |
|---|---|---|---|
| Desktop | 1440x900, DPR 1, mouse | sem estrangulamento | sem estrangulamento (localhost) |
| Celular | 390x844, DPR 3, toque, `mobile: true` | 4x mais lenta | "Fast 3G" do DevTools: latência 562,5 ms, 1,6 Mbit/s x 0,9 para baixo (184 320 B/s), 750 kbit/s x 0,9 para cima |

**Cenário de dados (fictício, banco de testes).** Semente determinística (PRNG fixo): 1
profissional (Brunna Emanuelly), 8 procedimentos com preço fictício, horário de atendimento da
clínica, 2 contas da equipe (proprietária e recepção), 14 pacientes com conta (`@example.com`),
68 consultas (27 na semana de 2026-11-30 a 12-05, 7 delas na terça 2026-12-01; o resto em jun-nov),
34 consultas concluídas com ganho ligado, 48 lançamentos avulsos (36 gastos, 12 ganhos por fora)
em jun-nov, 82 lançamentos no total, 1 bloqueio de agenda. As páginas usam datas absolutas, para
repetir em outro dia: `/agenda?dia=2026-12-01`, `/vendas?mes=2026-11`, `/financeiro?mes=2026-11`.
A medição usa a conta da **proprietária**; a recepção não foi medida.

**Estado do código nesta linha de base (para quem for comparar).** `admin/src/styles/glass.css`
já existe (cartões com preenchimento, borda e sombra de vidro, sem desfoque). `backdrop-filter:
blur` existe só em 3 arquivos: `AuthShell.css` (cartão do login), `TabBar.css` (barra de abas do
celular) e `AgendaPage.css` (barra do dia). Há animações em `AuthShell.css` (entrada do cartão do
login, 600 ms, com `filter: blur`), `Button.css` (brilho giratório infinito nos botões primários
com `data-shine='on'`), `Skeleton.css`, `Sheet.css` e `ModalDialog.css`. Não há `<link
rel="preload">` no `index.html`. As fontes são Bodoni Moda Variable (títulos) e Montserrat
Variable (resto), pacotes `@fontsource-variable`, 2 arquivos woff2.

### 2. Roteiro para repetir

Os scripts ficam em
`C:\Users\Caio Bruno\AppData\Local\Temp\claude\e93ad0c54d5994bf\dc2455e0-44f6-42d3-8918-c2704b3db0a6\scratchpad\perf\`
(pasta do scratchpad: pode ser apagada por limpeza de sistema; se for importante guardá-los, copie
para um lugar durável). Os arquivos citados abaixo estão nessa pasta.

1. Pare a API e o `vite dev` que estiverem abertos (portas 3000 e 5174). Confirme que o MariaDB do
   XAMPP está rodando. **Não rode `npm test` do backend** (ele apaga o banco de testes semeado).
2. Semente: `node seed-perf.mjs`. Recusa rodar se o banco não terminar em `_test`; apaga e recria
   os dados de teste; grava `creds.json` (contas fictícias e segredo TOTP, só nesta pasta).
3. API: `bash start-api-test.sh` (o `.env` do backend, com `DATABASE_URL` trocada pela de testes).
4. Build e pesos: em `admin/`, `npm run build`; depois `node bundle-report.mjs` (bruto, gzip e
   brotli; carga inicial; extras de cada rota).
5. Servidor: em `admin/`, `npx vite preview --port 5174 --strictPort --host localhost`.
6. Carga, rolagem e troca de rota (cerca de 15 min): `node measure.mjs --profiles mobile,desktop
   --runs 3 --out <arquivo>.json`. Entrar é medida anonimamente primeiro; depois a conta da
   proprietária entra uma vez (senha e código TOTP gerado por HMAC-SHA1, RFC 6238, 30 s, 6 dígitos;
   o script espera o próximo passo para o código não ser reutilizado) e mede Agenda, Vendas e
   Financeiro. Por execução: aba nova, cache do navegador apagado, perfil aplicado, navegação,
   espera do conteúdo pronto + 5,6 s, coleta; nas páginas logadas, rola ida e volta (toque real no
   celular, roda do mouse no desktop) e repete a rolagem com trace do DevTools. A troca de rota
   carrega a Agenda a frio, espera 3 s e clica nos itens Vendas e Financeiro do menu (no celular, o
   menu "Mais" é aberto antes e não entra na medição).
7. Resumo em tabelas: `node summarize.mjs <arquivo>.json --waterfall agenda mobile`.
8. Repouso (4 s com a página pronta): `node idle.mjs --runs 3 --out <arquivo>.json`.
9. Lighthouse (modo navegação, 3 execuções por página e perfil): `node lh.mjs --runs 3 --out
   <arquivo>.json` (usa `npx lighthouse@13.6.0`, com o Edge em `CHROME_PATH`; cookie de sessão
   enviado por `--extra-headers`).
10. Experimentos de apoio (movimento reduzido, capturas de tela): `node extra.mjs`.
11. Ao terminar, pare o preview e a API de teste e suba de novo a API normal (`npm start` em
    `backend/`) e o painel (`npm run dev` em `admin/`).

Se a segunda medição for depois de 2026-11-30, o mês 2026-11 deixa de ser "em andamento" (some o
aviso "Mês em andamento" da Vendas): é uma diferença pequena de texto, não de volume de dados.

Arquivos de resultado desta linha de base (mesma pasta): `baseline-2026-11-29.json` (carga,
rolagem, troca de rota, com a cascata de rede de cada execução), `baseline-summary.md` (as
tabelas), `bundle-baseline.txt`, `idle-baseline-2026-11-29.json`, `idle-reduced-motion.json`,
`lighthouse-baseline-2026-11-29.json` (os relatórios completos em `lh-raw\`), `extra-baseline.json`
e as capturas de tela em `shots\`.

### 3. Peso do build

**Carga inicial** (o que `index.html` pede antes de qualquer rota; é igual para todas as páginas):

| Arquivo | Bruto KB | Gzip KB | Brotli KB |
|---|---|---|---|
| `index.html` | 1,81 | 0,84 | 0,67 |
| `index-CzlCQ6ck.js` (React, DOM e o app) | 251,68 | 79,12 | 68,60 |
| `useDocumentTitle-BjnmlOdG.js` (compartilhado: react-router e ícones) | 108,14 | 35,85 | 31,82 |
| `Notice-V2_eqPw-.js` | 1,78 | 0,90 | 0,82 |
| **JS inicial** | **361,60** | **115,87** | **101,24** |
| `index-BNX8hpTr.css` | 20,42 | 4,90 | 4,30 |
| `useDocumentTitle-CP1dykhu.css` | 5,56 | 1,61 | 1,40 |
| `Notice-RgZXjtf8.css` | 0,87 | 0,39 | 0,32 |
| **CSS inicial** | **26,85** | **6,91** | **6,02** |

**Fontes** (woff2 já comprimidas, gzip e brotli não reduzem): `bodoni-moda-latin-opsz-normal`
45,18 KB; `montserrat-latin-wght-normal` 37,07 KB; **soma 82,24 KB**. Também carregam na primeira
visita: `emblem-CPg57kMp.webp` 18,11 KB, `icon-192.png` 11,58 KB e `favicon-32.png` 2,07 KB.

**Primeira carga da página Entrar** = HTML + JS e CSS iniciais + pacote da rota Entrar (13 arquivos
extras, 127,33 KB de JS e 4,55 KB de CSS) + 2 fontes:

| Composição | Bruto KB | Gzip KB |
|---|---|---|
| HTML + JS inicial + CSS inicial | 390,26 | 123,62 |
| + rota Entrar (JS e CSS) | 522,14 (JS+CSS da rota com a inicial: 520,33 + HTML 1,81) | 166,13 |
| + 2 fontes | 604,38 | 248,44 |
| + emblema, ícone e favicon (imagens) | 636,14 | 280,22 (aprox.) |
| **Medido na rede (CDP), Entrar no celular: 27 requisições** | | **291,3 KB transferidos** (inclui cabeçalhos HTTP, manifesto e uma resposta 401 de `/api/admin/auth/me`) |

**Cada rota** (carregamento sob demanda). "Extras" é o que a rota pede além da carga inicial,
em uma carga fria; "total" é JS+CSS da rota com a carga inicial, sem fontes nem imagens:

| Rota | Chunk da página, JS bruto / gzip KB | Extras JS bruto / gzip KB | Extras CSS bruto / gzip KB | Arquivos extras | Total JS+CSS bruto / gzip KB |
|---|---|---|---|---|---|
| Entrar | 2,64 / 1,33 | 127,33 / 40,69 | 4,55 / 1,82 | 13 | 520,33 / 165,29 |
| Primeiro acesso | 18,03 / 6,69 | 144,79 / 47,36 | 8,15 / 3,25 | 20 | 541,39 / 173,39 |
| Minha conta | 4,42 / 1,43 | 130,36 / 41,60 | 3,08 / 1,44 | 15 | 521,89 / 165,82 |
| **Agenda** | 11,52 / 3,81 | 152,24 / 50,86 | 11,17 / 4,28 | 32 | **551,86 / 177,91** |
| Pedidos | 4,32 / 1,71 | 143,71 / 47,97 | 5,88 / 2,92 | 29 | 538,04 / 173,66 |
| Nova consulta | 6,60 / 2,60 | 139,83 / 45,88 | 6,30 / 2,70 | 22 | 534,58 / 171,36 |
| Bloqueios | 6,31 / 2,39 | 139,99 / 46,02 | 7,12 / 3,14 | 26 | 535,57 / 171,94 |
| Indicadores | 8,05 / 2,57 | 18,44 / 7,26 | 3,15 / 1,33 | 12 | 410,04 / 131,37 |
| Estoque | 10,89 / 4,10 | 131,68 / 42,01 | 4,61 / 2,03 | 16 | 524,75 / 166,83 |
| **Vendas** | 25,90 / 8,73 | 40,18 / 14,93 | 10,89 / 3,04 | 14 | **439,53 / 140,74** |
| **Financeiro** | 13,63 / 4,32 | 149,77 / 49,25 | 8,89 / 3,60 | 32 | **547,11 / 175,63** |
| Equipe | 13,78 / 5,21 | 140,08 / 45,75 | 4,99 / 1,99 | 17 | 533,52 / 170,52 |
| Configurações | 16,64 / 5,82 | 138,79 / 44,39 | 6,01 / 2,25 | 19 | 533,26 / 169,42 |
| Auditoria | 11,77 / 4,36 | 129,45 / 40,35 | 2,77 / 1,17 | 8 | 520,68 / 164,30 |
| Não encontrada | 0,64 / 0,42 | 0,64 / 0,42 | 0 | 1 | 389,09 / 123,20 |

Chunk compartilhado que pesa nas rotas com formulário: `TextField-C0Aear_3.js` 116,67 KB bruto /
35,25 KB gzip (contém o zod e o `@hookform/resolvers`). Build inteiro: JS 682,37 KB bruto /
230,21 KB gzip; CSS 78,08 KB bruto / 23,90 KB gzip.

### 4. Carregamento no navegador (build de produção)

Carga fria, 3 execuções por caso, mediana (faixa). FCP e LCP são do navegador; "TBT" vai do FCP
ao TTI e "TTI" segue a definição do Lighthouse (primeira janela de 5 s sem long task e com no
máximo 2 requisições em andamento), ambos calculados sobre as long tasks e o resource timing
coletados na página. "Pronto" é o conteúdo da página pintado. Requisições e bytes vêm do CDP
(bytes transferidos, com cabeçalhos).

**Celular (390x844, CPU 4x, Fast 3G)**

| Página | FCP ms | LCP ms | CLS | TBT ms | Soma das long tasks ms | TTI ms | Pronto ms | Req. | KB transferidos |
|---|---|---|---|---|---|---|---|---|---|
| Entrar | 5296 (5192-5664) | 6192 (5968-6288) | 0,0002 | 0 (0-0) | 1116 (932-1171) | 5244 (5192-5296) | 4942 (4747-4956) | 27 | 291,3 |
| Agenda | 6652 (6304-7068) | 7688 (7608-7732) | 0,0054 | 76 (69-220) | 1046 (693-1137) | 7671 (7598-7722) | 7672 (7608-7729) | 49 | 318,9 |
| Vendas | 4908 (4368-5056) | 6264 (6148-6496) | 0,0004 | 641 (457-812) | 1333 (1071-1672) | 6250 (6224-6881) | 6267 (6174-6513) | 30 | 272,2 |
| Financeiro | 6268 (6220-7184) | 7776 (7384-7792) | 0,0086 | 182 (163-250) | 1093 (928-1120) | 7811 (7663-8113) | 7762 (7671-8115) | 50 | 319,3 |

Em Entrar, "pronto" (4942) vem antes do FCP (5296): o formulário já está no DOM, mas só é
pintado mais tarde, o que combina com a animação de entrada do cartão (ver gargalo 7). O TTI da Entrar não pôde ser
calculado numa das 3 execuções (janela de observação curta); a mediana é de 2.

**Desktop (1440x900, sem estrangulamento)**

| Página | FCP ms | LCP ms | CLS | TBT ms | Soma das long tasks ms | TTI ms | Pronto ms | Req. | KB transferidos |
|---|---|---|---|---|---|---|---|---|---|
| Entrar | 632 (628-680) | 1272 (1244-1296) | 0,0000 | 0 (0-0) | 167 (149-176) | 632 (628-680) | 522 (501-561) | 27 | 291,3 |
| Agenda | 456 (288-468) | 784 (580-796) | 0,0007 | 7 (0-14) | 149 (128-153) | 761 (506-767) | 764 (508-770) | 49 | 329,6 |
| Vendas | 408 (404-432) | 804 (784-832) | 0,0008 | 7 (4-10) | 149 (148-150) | 759 (744-806) | 767 (751-814) | 30 | 272,2 |
| Financeiro | 612 (588-620) | 936 (860-940) | 0,0052 | 2 (0-4) | 157 (95-172) | 937 (612-1003) | 988 (940-1004) | 50 | 319,3 |

**Mais detalhes (mediana)**

| Perfil | Página | TTFB ms | DOMContentLoaded ms | load ms | Long tasks (qtd) | Maior long task ms | Bloqueio por LoAF ms | Elemento do LCP |
|---|---|---|---|---|---|---|---|---|
| Celular | Entrar | 570 | 2585 | 3815 | 5 | 562 | 946 | `p.auth-shell__footnote` |
| Celular | Agenda | 573 | 2535 | 4317 | 5 | 567 | 1261 | `span.appointment-row__meta` |
| Celular | Vendas | 574 | 2483 | 3654 | 6 | 514 | 1751 | `p.indicator-card__value` |
| Celular | Financeiro | 572 | 2541 | 4254 | 6 | 533 | 1213 | `p.finance-page__empty` |
| Desktop | Entrar | 14 | 245 | 352 | 2 | 98 | 77 | `h1.auth-shell__title` |
| Desktop | Agenda | 10 | 208 | 323 | 2 | 96 | 104 | `h2` |
| Desktop | Vendas | 14 | 271 | 354 | 2 | 93 | 116 | `p.sales-chart__subtitle` |
| Desktop | Financeiro | 14 | 267 | 397 | 2 | 105 | 105 | `p.finance-page__empty` |

**Cadeia de carregamento no celular (mediana das 3 execuções; ms desde o início da navegação)**

| Marco | Entrar | Agenda | Vendas | Financeiro |
|---|---|---|---|---|
| HTML termina | ~600 | ~600 | ~600 | ~600 |
| `index-*.js` (81,6 KB) termina | 1982 | 1940 | 1947 | 2032 |
| Pedido do pacote da rota começa | 2530 | 2478 | 2405 | 2444 |
| Último arquivo da rota termina | 4356 | 6036 | 4211 | 6002 |
| Arquivos da rota (JS+CSS) e KB transferidos | 13 / 49,4 | 32 / 71,1 | 14 / 24,2 | 32 / 68,7 |
| `GET /api/admin/auth/me` termina (duração) | 4355 (1596) | 6041 (3436) | 4203 (1668) | 6043 (3433) |
| Primeira chamada de dados começa | - | 6830 | 4908 | 6715 |
| Última chamada de dados termina | - | 7468 | 5553 | 7716 |
| FCP | 5296 | 6652 | 4908 | 6268 |
| LCP | 6192 | 7688 | 6264 | 7776 |

### 5. Fluidez

**Rolagem no celular simulado** (CPU 4x, na página já carregada; ida até o fim e volta, com toque
real; mediana). O Edge headless desta máquina entrega quadros a cerca de 165 Hz (mediana de
6,1 ms entre quadros em repouso). "Perdidos a 60 Hz" soma `floor(intervalo/16,67 ms) - 1` por
intervalo; "quadros > 17 ms" são os que não cumpririam 60 Hz.

| Perfil | Página | Rolado px (ida+volta) | fps médio | Quadros > 17 ms | > 33 ms | > 50 ms | Perdidos a 60 Hz | p95 ms | Máx. ms | LoAF (qtd / máx. ms) | Estilo+layout ms | Script ms | Tarefas ms |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Celular | Agenda (1 dia, 300 px de rolagem) | 600 | 139,4 | 2 | 0 | 0 | 0 | 12,2 | 18,2 | 0 / 0 | 14,6 | 103 | 796 |
| Celular | **Vendas** | 4956 | 129,4 | 8 | 2 | 2 | 4 | 12,2 | 54,6 | 1 / 54 | 50,1 | 283 | 2841 |
| Celular | Financeiro | 4610 | 131,7 | 10 | 2 | 1 | 3 | 12,2 | 60,3 | 0 / 0 | 325,1 | 239 | 2953 |
| Desktop (extra) | Agenda (semana) | 3254 | 163,5 | 0 | 0 | 0 | 0 | 6,2 | 12,1 | 0 / 0 | 1,3 | 27 | 188 |
| Desktop (extra) | Vendas | 1266 | 165,0 | 0 | 0 | 0 | 0 | 6,2 | 6,5 | 0 / 0 | 0,5 | 11 | 82 |
| Desktop (extra) | Financeiro | 1888 | 162,1 | 1 | 0 | 0 | 0 | 6,3 | 18,2 | 0 / 0 | 25,8 | 19 | 191 |

**Tempo de renderização durante a rolagem** (trace do DevTools, segunda passada de rolagem, soma
das durações em ms, mediana; "thread principal ocupada" é a soma dos `RunTask` do renderizador):

| Perfil | Página | UpdateLayoutTree | PrePaint | Paint | Layerize | RasterTask | GPUTask | HitTest | FunctionCall | Thread principal ocupada |
|---|---|---|---|---|---|---|---|---|---|---|
| Celular | Agenda | 6,6 | 35,2 | 0,0 | 3,8 | 0,0 | 0,0 | 22,0 | 35,3 | 656,9 |
| Celular | Vendas | 4,4 | 165,2 | 0,0 | 19,2 | 0,0 | 0,2 | 128,4 | 112,4 | 2954,2 |
| Celular | Financeiro | 242,2 | 232,0 | 14,6 | 26,6 | 4,6 | 80,6 | 194,0 | 145,1 | 3398,9 |
| Desktop | Agenda | 0,7 | 23,6 | 3,6 | 2,1 | 1,8 | 6,7 | 0,8 | 29,7 | 231,0 |
| Desktop | Vendas | 0,5 | 7,9 | 0,0 | 0,3 | 0,0 | 0,3 | 0,4 | 12,9 | 83,6 |
| Desktop | Financeiro | 16,9 | 13,7 | 5,3 | 4,0 | 0,8 | 7,8 | 1,1 | 17,9 | 176,9 |

**Atividade em repouso** (página pronta, sem mexer, 4 s de trace; mediana de 3 execuções):

| Perfil | Página | Tarefas ms em 4 s | Thread principal ocupada ms | PrePaint / Layerize / Commit | Recálculos de estilo |
|---|---|---|---|---|---|
| Celular | Entrar | 103 | 100 | 13 / 13 / 13 | 22 |
| Celular | Agenda | 4 | 1 | 0 / 0 / 0 | 0 |
| Celular | Vendas | 4 | 3 | 0 / 0 / 0 | 0 |
| Desktop | Entrar | 37 | 33 | 16 / 16 / 17 | 32 |
| Desktop | Agenda | 1 | 1 | 0 / 0 / 1 | 0 |
| Desktop | Vendas | 1 | 1 | 0 / 0 / 1 | 0 |
| Controle: Entrar, celular, movimento reduzido | | 15 | 13 | 4 / 4 / 4 | 0 |
| Controle: Entrar, desktop, movimento reduzido | | 11 | 16 | 9 / 9 / 10 | 0 |

### 6. Troca de rota (Agenda → Vendas → Financeiro, clique no item do menu)

A Agenda é aberta a frio, espera 3 s, e cada clique troca de rota com o pacote da rota ainda não
baixado (é a primeira visita àquela rota na sessão). Mediana de 3 execuções.

| Perfil | Destino | Clique até pronto, ms | Soma das long tasks ms | Maior long task ms | Bloqueio por LoAF ms | CLS | Req. | KB transferidos |
|---|---|---|---|---|---|---|---|---|
| Celular | Vendas | 2285 (2055-2637) | 280 | 167 | 320 | 0,0000 | 8 | 20,0 |
| Celular | Financeiro | 2108 (2105-2671) | 61 | 61 | 104 | 0,0031 | 13 | 18,0 |
| Desktop | Vendas | 248 (234-263) | 0 | 0 | 22 | 0,0005 | 8 | 20,0 |
| Desktop | Financeiro | 237 (218-256) | 0 | 0 | 0 | 0,0048 | 13 | 18,0 |

Nas trocas, as requisições são: o pacote da rota e as dependências (JS e CSS) e, só depois, as
chamadas de dados (Vendas: `/finance/dashboard`; Financeiro: `/finance/appointments/missing-income`,
`/finance/entries`, `/finance/categories`).

### 7. Lighthouse (13.6.0, modo navegação, Edge headless, 3 execuções, mediana e faixa)

O Lighthouse usa o modelo próprio de estrangulamento simulado (celular: RTT 150 ms, 1,6 Mbit/s,
CPU 4x, `requestLatencyMs` 562,5 ms; desktop: RTT 40 ms, 10 Mbit/s, CPU 1x), por isso os tempos
não são comparáveis com os da seção 4 (que aplicam a rede Fast 3G diretamente). Servem para
comparar antes e depois no mesmo modelo. Páginas logadas com o cookie da proprietária.

| Página | Perfil | Performance | Acessibilidade | Boas práticas | FCP ms | LCP ms | TBT ms | CLS | Speed Index ms |
|---|---|---|---|---|---|---|---|---|---|
| Entrar | Celular | 90 (81-95) | 100 | 96 | 953 | 953 | 409 | 0,0000 | 1812 |
| Entrar | Desktop | 100 (99-100) | 100 | 96 | 312 | 312 | 49 | 0,0000 | 596 |
| Agenda | Celular | 63 (61-70) | 100 | 100 | 974 | 4160 | 1160 | 0,0005 | 2341 |
| Agenda | Desktop | 98 (97-98) | 100 | 100 | 301 | 1105 | 17 | 0,0015 | 771 |
| Vendas | Celular | 79 (77-79) | 100 | 100 | 968 | 3568 | 485 | 0,0005 | 1912 |
| Vendas | Desktop | 99 (98-99) | 100 | 100 | 305 | 907 | 19 | 0,0014 | 810 |
| Financeiro | Celular | 61 (61-66) | 100 | 100 | 974 | 4195 | 1310 | 0,0282 | 2386 |
| Financeiro | Desktop | 97 (95-98) | 100 | 100 | 313 | 1127 | 43 | 0,0193 | 926 |

A nota de Performance varia bastante entre execuções no celular (TBT de 269 a 809 ms só na
Entrar), então compare por mediana e olhe também a faixa. Auditorias reprovadas:

- Entrar (Boas práticas 96): `errors-in-console`. O navegador registra como erro de console a
  resposta 401 de `GET /api/admin/auth/me`, que a página de Entrar faz sem sessão.
- Agenda e Financeiro: `label-content-name-mismatch` (peso 0, não afeta a nota), nos botões
  `appointment-row__button`: o `aria-label` ("Ana Alves Teste, 09:00 a 10:00, aguardando
  confirmação") não contém o texto visível ("09:00–10:00"), o que atrapalha quem comanda a tela
  por voz. Arquivo: `admin/src/components/AppointmentRow/AppointmentRow.jsx:30`.

### 8. Gargalos que já se enxergam

Cada item diz o que foi **medido** (evidência) e o que é **inferência** (hipótese ainda não
testada). A ordem é pelo impacto no tempo percebido no celular lento.

**1. Tela em branco por 5 a 7 s no celular lento.**
- Medido: FCP no celular de 4,9 s (Vendas) a 6,7 s (Agenda). Capturas de tela da Agenda em 3 s e
  em 6 s mostram só o fundo escuro (`shots\agenda-3000ms.jpg`, `shots\agenda-6000ms.jpg`). O
  roteador não pinta nada até o pacote da rota e todas as suas dependências estáticas chegarem
  (`HydrateFallback` devolve `null` em `admin/src/routes/routeConfig.jsx`); na Agenda são 32
  arquivos, o último termina em 6,0 s (mediana) e o FCP vem logo depois.
- Medido: o pedido do pacote da rota só começa 0,5 s depois de o `index-*.js` terminar de baixar
  (1,9 s → 2,4-2,5 s): é a execução de 360 KB de JS com CPU 4x.
- Inferência: um esqueleto estático no `index.html` ou um `HydrateFallback` com o casco (cabeçalho
  e fundo) já faria o FCP cair para perto de 2 s.

**2. Cadeia em série: HTML → JS → pacote da rota → sessão → dados.**
- Medido: `GET /api/admin/auth/me` (resposta de 1,4 KB) leva 3,4 s na Agenda e no Financeiro e
  termina junto com o último arquivo da rota (6,04 s contra 6,04 s). As chamadas de dados só
  começam 0,67 a 0,98 s depois de `me` terminar (Agenda 6,83 s; Financeiro 6,72 s) e terminam em
  7,5 a 7,7 s, que é o LCP.
- Inferência: a espera longa de `me` vem da fila de 6 conexões do HTTP/1.1 do `vite preview`
  (os 38 arquivos pequenos da rota ocupam as conexões); com HTTP/2 deve diminuir. Já a espera
  entre `me` e os dados é do código (dados só pedidos depois da sessão e da renderização); poderia
  ser em paralelo.

**3. Fontes descobertas tarde, sem `preload`.**
- Medido: no celular, os pedidos das duas fontes só começam depois da primeira renderização do
  conteúdo (4,3 a 6,6 s) e terminam em 5,2 a 8,2 s; `index.html` não tem `<link rel="preload">`.
  Na Entrar o LCP acompanha o fim da Montserrat (LCP 5,97-6,29 s; fim da fonte 5,79-5,98 s) e a
  captura de tela mostra o título ainda na fonte substituta (`shots\entrar-4500ms.jpg`).
- Medido: as duas fontes somam 82,2 KB; a Bodoni (45,2 KB) só é usada nos títulos.
- Inferência: `preload` da Montserrat (e da Bodoni) no `index.html` iniciaria o download perto de
  0,7 s, em paralelo ao JS.

**4. Zod e React Hook Form dentro da Agenda e do Financeiro.**
- Medido: a Agenda baixa `TextField-*.js` (116,7 KB bruto / 35,3 KB gzip: zod e resolvers) mais
  `IncomeDialog`, `MoneyField`, `ConfirmDialog`, `ModalDialog`, `finance`, `financeApi` e CSS
  associados: 15 arquivos, 51,5 KB transferidos de 71,1 KB das dependências da rota (72%). O
  caminho é `AppointmentActions.jsx` → `IncomeDialog.jsx` (import estático, em
  `admin/src/components/AppointmentActions/AppointmentActions.jsx:7`).
- Inferência: carregar o diálogo só ao abrir (import dinâmico) tiraria cerca de 45 KB gzip da
  primeira carga da Agenda; o conteúdo não é visível na primeira tela.

**5. Muitos arquivos minúsculos.**
- Medido: a Agenda faz 49 requisições; 38 são JS/CSS e 33 delas têm menos de 2 KB (somam 34,8 KB).
  Ícones do lucide viram um arquivo cada (por exemplo `chevron-left` 491 B).
- Inferência: com latência de 562 ms e 6 conexões, cada "onda" custa cerca de 0,6 s; juntar
  arquivos pequenos ou usar HTTP/2 reduz isso.

**6. Vendas é a página mais pesada na CPU.**
- Medido (celular): TBT 641 ms (457-812), long tasks somando 1,33 s (a maior com 514 ms), bloqueio
  por LoAF de 1,75 s; Lighthouse TBT 485 ms. Na rolagem: 4 quadros perdidos a 60 Hz, 2 quadros
  acima de 50 ms (máximo 54,6 ms), PrePaint 165 ms e HitTest 128 ms. A página tem 21 SVGs e 51
  linhas de tabela.
- Medido: o Financeiro, na rolagem, gasta 325 ms em estilo+layout (`UpdateLayoutTree` 242 ms) e
  80 ms de `GPUTask`, contra quase zero na Vendas. A causa não foi isolada.

**7. Animação de entrada e efeitos que já pesam na Entrar.**
- Medido: com `prefers-reduced-motion: reduce`, no celular simulado, o FCP da Entrar cai de 4,96
  para 4,52 s (-0,44 s) e o LCP de 5,80 para 4,52 s (-1,28 s) (3 execuções cada, mediana).
  `extra-baseline.json` tem as 6 execuções.
- Medido: em repouso, só a Entrar não fica parada: 103 ms de tarefas em 4 s no celular (22
  recálculos de estilo, 13 PrePaint) contra 4 ms nas outras páginas; com movimento reduzido cai
  para 15 ms e 0 recálculos. A origem provável é a animação do botão (brilho giratório em
  `Button.css`) e o fundo do `AuthShell` (inferência: o controle só prova que são animações).
- Para a segunda medição: uma animação de entrada nos painéis tende a atrasar o FCP e o LCP da
  mesma forma; vale conferir FCP, LCP e a atividade em repouso.

**8. `/api/admin/auth/me` na página de Entrar.**
- Medido: sem sessão a página chama `me`, recebe 401 (817 B, 1,6 s no celular) e o navegador
  registra isso como erro de console (Boas práticas 96, em vez de 100).

**O que está bom (para não piorar).**
- Medido: JS inicial de 115,9 KB gzip, CSS inicial de 6,9 KB gzip; no desktop a Entrar, a Agenda, a
  Vendas e o Financeiro chegam a LCP de 0,8 a 1,3 s; desktop sem quadros perdidos na rolagem
  (um intervalo de 18 ms no Financeiro); CLS abaixo de 0,01 em todas as páginas na medição própria
  (Financeiro: 0,03 no Lighthouse celular); Agenda e Vendas sem atividade em repouso.
- Medido: o `backdrop-filter` que já existe (barra de abas, barra do dia, cartão do login) não
  produziu quadros perdidos relevantes nas páginas medidas no celular a 4x, exceto os já listados
  na Vendas e no Financeiro. Ao espalhar o vidro por mais cartões, acompanhe `PrePaint`, `Paint`,
  `GPUTask` e os quadros acima de 33 ms da seção 5.

### 9. Limitações e ruído

- Edge headless num PC de mesa, com GPU de renderização própria do modo headless. Os números de
  pintura e de quadros por segundo não valem para um celular real; valem para comparar antes e
  depois no mesmo roteiro. A cadência de quadros do headless (cerca de 165 Hz) não é a de um
  aparelho de 60 Hz.
- O estrangulamento do navegador (CPU 4x e Fast 3G) é simulado; o Lighthouse usa outro modelo.
- O preview serve HTTP/1.1 com gzip e sem cache de longa duração; a hospedagem final pode ser
  diferente (HTTP/2, brotli, cache). Não foram medidas visitas com cache quente.
- Só a conta da proprietária foi medida; a recepção (menos telas e dados) não. Banco e API
  locais: o tempo das chamadas de dados é de milissegundos, então o atraso delas vem do
  estrangulamento da rede e da fila de conexões.
- 3 execuções por caso: a faixa mínimo-máximo mostra a dispersão; TBT e as notas do Lighthouse no
  celular oscilam mais que os tempos de rede.
- Não foi medido: INP e interações reais (abrir uma consulta, diálogos), Safari e Firefox,
  dispositivo real, produção.

---

## Depois da pele vidro

Medição de 2026-11-30, repetida com o mesmo roteiro, o mesmo cenário de dados e os mesmos
scripts da linha de base (seção 2 acima). Tudo que está em tabela foi **medido**; o que é
hipótese vem marcado como **inferência**.

### 1. O que mudou no código e como esta medição difere da anterior

- Código sob medição: `admin/` com a pele vidro e as otimizações. Build: `index-DOBnLaRF.js` e
  `index-BlMkSg4c.css` (93 arquivos em `dist/assets`). Mudanças que devem aparecer nos números:
  casca com esqueleto enquanto a rota carrega (`HydrateFallback`: `AuthSkeleton` no Entrar e
  `AdminLayout` com `ShellSkeleton` nas rotas privadas, em `admin/src/routes/routeConfig.jsx`);
  `IncomeDialog` baixado sob demanda (`AppointmentActions.jsx`); fontes `@fontsource` removidas (o
  painel agora usa as fontes do sistema); entrada animada dos painéis em CSS (`gw-reveal`,
  `opacity` + `transform` + `filter: blur`, só com `prefers-reduced-motion: no-preference`, em
  `admin/src/styles/layout.css`); `backdrop-filter` só no dock e na barra do dia da Agenda.
- Mesmos passos: `npm run build`; semente `seed-perf.mjs` reexecutada no banco `_test` (mesmas
  contagens: 68 consultas, 82 lançamentos); API de teste e `vite preview` na 5174; Edge
  158.0.4370.45 headless; desktop 1440x900 e celular 390x844 com CPU 4x e Fast 3G; 3 execuções
  por caso, mediana; Entrar, Agenda, Vendas e Financeiro; rolagem e troca de rota; repouso;
  Lighthouse 13.6.0 via `npx`.
- Diferenças: (a) a data era 2026-11-30 (o mês 2026-11 da Vendas ainda "em andamento"; as páginas
  usam datas absolutas); (b) o `measure.mjs` ganhou duas chaves opcionais que não mudam o roteiro
  padrão (`--reduced-motion` e `--no-scroll`) e há scripts novos: `dialog.mjs` (diálogo "Informar
  valor"), `compare.mjs` (antes × depois) e `doc-tables.mjs`; (c) os relatórios completos do
  Lighthouse desta rodada estão em `lh-raw\`, e os da linha de base foram movidos para
  `lh-raw-baseline\`; (d) os resultados desta rodada estão em `after-2026-11-30.json`,
  `after-reduced-motion-2026-11-30.json`, `idle-after-2026-11-30.json`,
  `lighthouse-after-2026-11-30.json`, `dialog-after-desktop.json` e `dialog-mobile.log` (os tempos
  do celular do diálogo vieram do log: o script caiu no desktop antes de gravar o JSON do celular,
  e só o desktop foi refeito).
- **Cuidado ao comparar o FCP.** Antes, a tela ficava em branco até a rota inteira chegar; agora o
  FCP é a pintura da casca com esqueleto. Para "conteúdo na tela", compare o **LCP** e o **pronto**
  (conteúdo da página já pintado), não o FCP.
- **TTI e TBT (FCP→TTI) desta rodada não são confiáveis.** Em 3 das 4 páginas do desktop e em 2 de
  3 execuções do Financeiro no celular, a conta devolveu TTI = FCP embora a rede mostrasse até 34
  requisições em andamento (as colunas marcadas com `*`). Isso não acontecia na linha de base
  (TTI próximo do "pronto" no celular) e a causa não foi isolada (hipótese: a casca pintada muda o
  que a conta entende como "janela calma"). Para comparar CPU, esta rodada usa a **soma das long
  tasks** e o **TBT de todas as long tasks** (soma de duração − 50 ms de cada long task, calculada
  igual para as duas rodadas), que não dependem do TTI.

### 2. Resumo (medido)

- Celular, carga fria: FCP caiu de 4,9-6,7 s para 2,2-2,4 s (-54% a -65%); LCP caiu de 6,2-7,8 s para
  3,7-5,8 s (-26% a -41%); o "pronto" caiu 16% a 26%; as long tasks caíram 60% a 86%.
- Bytes transferidos caíram 25% a 39% (as fontes saíram; a Agenda deixou de baixar o zod).
- Rolagem no celular: de 3 a 4 quadros perdidos (Financeiro e Vendas) para 0; maior intervalo entre
  quadros de 54-60 ms para 12-15 ms.
- Lighthouse celular: Performance de 61-90 para 91-96; TBT de 409-1310 ms para 18-52 ms.
- Repouso: a Entrar deixou de ter atividade contínua (103 ms de tarefas em 4 s no celular para 11 ms).
- Pioraram: troca Agenda → Financeiro no celular (+33%), abertura do diálogo "Informar valor" na
  primeira vez (agora depende de download), CSS inicial (+17% gzip), CLS medido no desktop (ainda
  abaixo de 0,01) e, no Lighthouse, o LCP simulado da Entrar. Detalhes na seção 10.

### 3. Peso do build

**Carga inicial** (o que `index.html` pede; igual para todas as páginas):

| Arquivo | Bruto KB | Gzip KB | Brotli KB |
|---|---|---|---|
| `index.html` | 1,90 | 0,87 | 0,69 |
| `index-DOBnLaRF.js` | 254,52 | 80,00 | 69,33 |
| `Button-qZV4lEBY.js` (compartilhado: react-router e ícones; antes `useDocumentTitle-*.js`) | 107,52 | 35,63 | 31,56 |
| `Notice-_oWQodb6.js` | 1,77 | 0,89 | 0,82 |
| `useDocumentTitle-PwyvCiqT.js` | 0,35 | 0,26 | 0,23 |
| **JS inicial** (antes 361,60 / 115,87 / 101,24) | **364,16** | **116,77** | **101,93** |
| `index-BlMkSg4c.css` | 31,99 | 6,90 | 6,10 |
| `Button-CH06Sllw.css` | 2,11 | 0,78 | 0,63 |
| `Notice-PMleu0fH.css` | 1,00 | 0,42 | 0,35 |
| **CSS inicial** (antes 26,85 / 6,91 / 6,02) | **35,10** | **8,10** | **7,08** |

**Fontes:** nenhuma (antes 82,24 KB em 2 arquivos woff2). `emblem-CPg57kMp.webp` continua com
18,11 KB, mais `icon-192.png` (11,58 KB) e `favicon-32.png` (2,07 KB).

**Primeira carga da página Entrar:** HTML + JS e CSS iniciais = 401,16 KB bruto / 125,74 KB gzip;
com a rota Entrar (12 arquivos extras: JS 127,38 / 40,70 KB gzip, CSS 1,52 / 0,85 KB gzip) =
530,06 KB bruto / 167,29 KB gzip (antes, com as fontes: 604,38 KB bruto / 248,44 KB gzip); com
emblema, ícone e favicon, cerca de 561,8 KB bruto / 199,1 KB gzip. **Medido na rede (celular, 25
requisições): 209,7 KB transferidos** (antes 291,3 KB em 27 requisições).

**Cada rota** (extras em carga fria; total = JS+CSS com a carga inicial, sem imagens):

| Rota | Extras JS bruto / gzip KB (depois) | Extras CSS bruto / gzip KB (depois) | Arquivos extras antes → depois | Total JS+CSS gzip KB antes → depois | Variação |
|---|---|---|---|---|---|
| Entrar | 127,38 / 40,70 | 1,52 / 0,85 | 13 → 12 | 165,29 → 166,43 | +1% |
| Primeiro acesso | 144,80 / 47,35 | 5,13 / 2,28 | 20 → 19 | 173,39 → 174,51 | +1% |
| Minha conta | 130,30 / 41,57 | 2,84 / 1,41 | 15 → 15 | 165,82 → 167,85 | +1% |
| **Agenda** | 29,05 / 12,56 | 10,13 / 3,67 | 32 → 23 | 177,91 → 141,11 | -21% |
| Pedidos | 20,65 / 9,78 | 5,01 / 2,34 | 29 → 20 | 173,66 → 137,00 | -21% |
| Nova consulta | 139,73 / 45,83 | 6,32 / 2,71 | 22 → 22 | 171,36 → 173,42 | +1% |
| Bloqueios | 139,90 / 45,96 | 7,52 / 3,29 | 26 → 26 | 171,94 → 174,12 | +1% |
| Indicadores | 18,50 / 7,27 | 3,09 / 1,32 | 12 → 12 | 131,37 → 133,46 | +2% |
| Estoque | 131,63 / 41,98 | 5,07 / 2,20 | 16 → 16 | 166,83 → 169,05 | +1% |
| **Vendas** | 40,61 / 15,01 | 11,39 / 3,19 | 14 → 14 | 140,74 → 143,08 | +2% |
| **Financeiro** | 149,78 / 49,22 | 9,50 / 3,81 | 32 → 32 | 175,63 → 177,90 | +1% |
| Equipe | 140,02 / 45,71 | 5,54 / 2,18 | 17 → 17 | 170,52 → 172,77 | +1% |
| Configurações | 138,69 / 44,33 | 6,11 / 2,28 | 19 → 19 | 169,42 → 171,49 | +1% |
| Auditoria | 129,42 / 40,34 | 2,89 / 1,20 | 8 → 8 | 164,30 → 166,42 | +1% |
| Não encontrada | 0,63 / 0,42 | 0,00 / 0,00 | 1 → 1 | 123,20 → 125,30 | +2% |

`TextField-DzMbpD9M.js` (zod e resolvers) continua com 116,66 KB bruto / 35,25 KB gzip e agora só
entra nas rotas que têm formulário ou diálogo de valor (Pedidos e Agenda saíram da lista).
`IncomeDialog-BjmWxiAW.js` tem 3,22 KB bruto / 1,46 KB gzip. Build inteiro: JS 686,80 KB bruto /
231,68 KB gzip; CSS 84,72 KB bruto / 24,59 KB gzip.

### 4. Carregamento no navegador

Mesmas definições da seção 4 da linha de base. As colunas marcadas com `*` não são confiáveis (ver
a seção 1 desta rodada); use "TBT de todas as long tasks".

**Celular (390x844, CPU 4x, Fast 3G)**

| Página | FCP ms | LCP ms | CLS | Soma das long tasks ms | TBT de todas as long tasks ms | Pronto ms | Req. | KB transferidos | TTI ms (*) | TBT FCP→TTI ms (*) |
|---|---|---|---|---|---|---|---|---|---|---|
| Entrar | 2228 (2124-2300) | 3676 (3624-3776) | 0,0000 | 250 (213-307) | 150 | 3670 (3625-3770) | 25 | 209,7 | 3617 (3575-3663) | 18 (14-25) |
| Agenda | 2372 (2372-2388) | 5660 (5464-6020) | 0,0000 | 419 (412-519) | 262 | 5657 (5460-6017) | 39 | 196,0 | 5654 (5457-6015) | 50 (19-70) |
| Vendas | 2240 (2176-2488) | 4024 (4016-4492) | 0,0000 | 458 (364-848) | 214 | 4841 (4830-5447) | 29 | 192,3 | 4829 (4817-5430) | 104 (67-260) |
| Financeiro | 2172 (2148-2172) | 5792 (5732-5812) | 0,0092 | 153 (139-209) | 103 | 6513 (6470-6558) | 49 | 239,1 | 2172 (2172-5742) | 0 (0-10) |

**Desktop (1440x900)**

| Página | FCP ms | LCP ms | CLS | Soma das long tasks ms | TBT de todas as long tasks ms | Pronto ms | Req. | KB transferidos | TTI ms (*) | TBT FCP→TTI ms (*) |
|---|---|---|---|---|---|---|---|---|---|---|
| Entrar | 112 (92-144) | 156 (132-156) | 0,0000 | 0 (0-0) | 0 | 146 (122-147) | 25 | 209,7 | 112 (92-144) | 0 (0-0) |
| Agenda | 140 (128-284) | 296 (256-388) | 0,0052 | 0 (0-56) | 0 | 249 (247-370) | 39 | 206,7 | 140 (128-284) | 0 (0-0) |
| Vendas | 120 (108-120) | 236 (212-272) | 0,0053 | 0 (0-0) | 0 | 202 (198-216) | 29 | 192,3 | 120 (108-120) | 0 (0-0) |
| Financeiro | 116 (116-140) | 188 (188-236) | 0,0099 | 0 (0-0) | 0 | 199 (195-238) | 49 | 239,1 | 116 (116-140) | 0 (0-0) |

**Antes × depois, carga (mediana de 3; variação = (depois − antes) / antes)**

| Perfil | Página | FCP ms | LCP ms | Pronto ms | Long tasks, soma ms | TBT de todas as long tasks ms | Req. | KB transferidos |
|---|---|---|---|---|---|---|---|---|
| Celular | Entrar | 5296 → 2228 (-58%) | 6192 → 3676 (-41%) | 4942 → 3670 (-26%) | 1116 → 250 (-78%) | 816 → 150 (-82%) | 27 → 25 (-7%) | 291,3 → 209,7 (-28%) |
| Celular | Agenda | 6652 → 2372 (-64%) | 7688 → 5660 (-26%) | 7672 → 5657 (-26%) | 1046 → 419 (-60%) | 837 → 262 (-69%) | 49 → 39 (-20%) | 318,9 → 196,0 (-39%) |
| Celular | Vendas | 4908 → 2240 (-54%) | 6264 → 4024 (-36%) | 6267 → 4841 (-23%) | 1333 → 458 (-66%) | 1033 → 214 (-79%) | 30 → 29 (-3%) | 272,2 → 192,3 (-29%) |
| Celular | Financeiro | 6268 → 2172 (-65%) | 7776 → 5792 (-26%) | 7762 → 6513 (-16%) | 1093 → 153 (-86%) | 793 → 103 (-87%) | 50 → 49 (-2%) | 319,3 → 239,1 (-25%) |
| Desktop | Entrar | 632 → 112 (-82%) | 1272 → 156 (-88%) | 522 → 146 (-72%) | 167 → 0 (-100%) | 67 → 0 (-100%) | 27 → 25 (-7%) | 291,3 → 209,7 (-28%) |
| Desktop | Agenda | 456 → 140 (-69%) | 784 → 296 (-62%) | 764 → 249 (-67%) | 149 → 0 (-100%) | 49 → 0 (-100%) | 49 → 39 (-20%) | 329,6 → 206,7 (-37%) |
| Desktop | Vendas | 408 → 120 (-71%) | 804 → 236 (-71%) | 767 → 202 (-74%) | 149 → 0 (-100%) | 49 → 0 (-100%) | 30 → 29 (-3%) | 272,2 → 192,3 (-29%) |
| Desktop | Financeiro | 612 → 116 (-81%) | 936 → 188 (-80%) | 988 → 199 (-80%) | 157 → 0 (-100%) | 57 → 0 (-100%) | 50 → 49 (-2%) | 319,3 → 239,1 (-25%) |

**Cadeia de carregamento no celular (mediana; ms desde o início da navegação; antes → depois)**

| Marco | Entrar | Agenda | Vendas | Financeiro |
|---|---|---|---|---|
| `index-*.js` termina | 1982 → 1911 | 1940 → 1961 | 1947 → 1934 | 2032 → 1914 |
| Pedido do pacote da rota começa | 2530 → 2088 | 2478 → 2150 | 2405 → 2115 | 2444 → 2045 |
| Último arquivo da rota termina | 4356 → 3500 | 6036 → 4570 | 4211 → 3903 | 6002 → 5605 |
| Arquivos da rota / KB transferidos | 13 / 49,4 → 12 / 46,7 | 32 / 71,1 → 23 / 26,7 | 14 / 24,2 → 14 / 23,9 | 32 / 68,7 → 32 / 67,0 |
| `GET /api/admin/auth/me` termina (duração) | 4355 (1596) → 3860 (1643) | 6041 (3436) → 4570 (2274) | 4203 (1668) → 3918 (1654) | 6043 (3433) → 5620 (3464) |
| Primeira chamada de dados começa | - | 6830 → 4708 | 4908 → 4024 | 6715 → 5766 |
| Espera entre `me` terminar e os dados começarem | - | 730 → 138 | 713 → 191 | 672 → 135 |
| Última chamada de dados termina | - | 7468 → 5492 | 5553 → 4624 | 7716 → 6441 |
| FCP | 5296 → 2228 | 6652 → 2372 | 4908 → 2240 | 6268 → 2172 |
| LCP | 6192 → 3676 | 7688 → 5660 | 6264 → 4024 | 7776 → 5792 |

### 5. Fluidez

**Rolagem no celular simulado** (CPU 4x, toque real, página já carregada, ida e volta). Mesma
observação da linha de base sobre os quadros do Edge headless (cerca de 165 Hz).

**Rolagem, depois (mediana)**

| Perfil | Página | Rolado px | fps médio | Quadros > 17 ms | > 33 ms | > 50 ms | Perdidos a 60 Hz | p95 ms | Máx. ms | LoAF (qtd / máx. ms) | Estilo+layout ms | Script ms | Tarefas ms |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Celular | Agenda | 652 | 150,5 | 0 | 0 | 0 | 0 | 12,1 | 16,4 | 0 / 0 | 0,0 | 36 | 295 |
| Celular | Vendas | 4812 | 150,8 | 0 | 0 | 0 | 0 | 12,1 | 12,4 | 0 / 0 | 3,5 | 81 | 815 |
| Celular | Financeiro | 4450 | 149,4 | 0 | 0 | 0 | 0 | 12,1 | 14,8 | 0 / 0 | 0,0 | 78 | 715 |
| Desktop | Agenda | 3960 | 164,6 | 0 | 0 | 0 | 0 | 6,2 | 12,0 | 0 / 0 | 0,0 | 22 | 130 |
| Desktop | Vendas | 1552 | 164,2 | 0 | 0 | 0 | 0 | 6,2 | 12,2 | 0 / 0 | 0,0 | 16 | 103 |
| Desktop | Financeiro | 1770 | 162,9 | 0 | 0 | 0 | 0 | 6,2 | 16,3 | 0 / 0 | 0,0 | 14 | 87 |

**Rolagem, trace do DevTools, depois (soma em ms, mediana)**

| Perfil | Página | UpdateLayoutTree | PrePaint | Paint | Layerize | RasterTask | GPUTask | HitTest | FunctionCall | mainThreadBusyMs |
|---|---|---|---|---|---|---|---|---|---|---|
| Celular | Agenda | 0,0 | 31,2 | 0,0 | 2,7 | 0,0 | 0,0 | 8,4 | 15,4 | 327,3 |
| Celular | Vendas | 0,0 | 78,6 | 0,0 | 8,3 | 0,0 | 0,1 | 54,9 | 55,0 | 1064,3 |
| Celular | Financeiro | 0,0 | 55,9 | 0,0 | 6,2 | 0,0 | 0,0 | 35,7 | 46,4 | 836,9 |
| Desktop | Agenda | 0,0 | 20,7 | 1,3 | 1,3 | 0,4 | 4,0 | 0,6 | 14,2 | 137,1 |
| Desktop | Vendas | 0,0 | 12,2 | 1,3 | 1,0 | 0,4 | 4,2 | 0,4 | 10,6 | 86,6 |
| Desktop | Financeiro | 0,0 | 16,3 | 1,2 | 1,5 | 0,9 | 5,1 | 0,7 | 11,5 | 110,9 |

**Rolagem, antes × depois (mediana)**

| Perfil | Página | Quadros > 17 ms | Perdidos a 60 Hz | Maior intervalo ms | Thread principal ocupada ms | PrePaint ms | Estilo+layout ms | GPUTask ms |
|---|---|---|---|---|---|---|---|---|
| Celular | Agenda | 2 → 0 (-100%) | 0 → 0 (0%) | 18,2 → 16,4 (-10%) | 657 → 327 (-50%) | 35 → 31 (-11%) | 14,6 → 0,0 (-100%) | 0,0 → 0,0 (0%) |
| Celular | Vendas | 8 → 0 (-100%) | 4 → 0 (-100%) | 54,6 → 12,4 (-77%) | 2954 → 1064 (-64%) | 165 → 79 (-52%) | 50,1 → 3,5 (-93%) | 0,2 → 0,1 (-50%) |
| Celular | Financeiro | 10 → 0 (-100%) | 3 → 0 (-100%) | 60,3 → 14,8 (-75%) | 3399 → 837 (-75%) | 232 → 56 (-76%) | 325,1 → 0,0 (-100%) | 80,6 → 0,0 (-100%) |
| Desktop | Agenda | 0 → 0 (0%) | 0 → 0 (0%) | 12,1 → 12,0 (-1%) | 231 → 137 (-41%) | 24 → 21 (-12%) | 1,3 → 0,0 (-100%) | 6,7 → 4,0 (-40%) |
| Desktop | Vendas | 0 → 0 (0%) | 0 → 0 (0%) | 6,5 → 12,2 (+88%) | 84 → 87 (+4%) | 8 → 12 (+54%) | 0,5 → 0,0 (-100%) | 0,3 → 4,2 (+1300%) |
| Desktop | Financeiro | 1 → 0 (-100%) | 0 → 0 (0%) | 18,2 → 16,3 (-10%) | 177 → 111 (-37%) | 14 → 16 (+19%) | 25,8 → 0,0 (-100%) | 7,8 → 5,1 (-35%) |

**Atividade em repouso** (página pronta, 4 s de trace; mediana de 3; antes → depois):

| Perfil | Página | Tarefas ms em 4 s | Thread principal ocupada ms | PrePaint / Layerize / Commit | Recálculos de estilo |
|---|---|---|---|---|---|
| Celular | Entrar | 103 → 11 | 100 → 6 | 13 / 13 / 13 → 4 / 4 / 4 | 22 → 0 |
| Celular | Agenda | 4 → 4 | 1 → 2 | 0 / 0 / 0 → 0 / 0 / 0 | 0 → 0 |
| Celular | Vendas | 4 → 3 | 3 → 3 | 0 / 0 / 0 → 0 / 0 / 0 | 0 → 0 |
| Desktop | Entrar | 37 → 9 | 33 → 13 | 16 / 16 / 17 → 8 / 8 / 9 | 32 → 0 |
| Desktop | Agenda | 1 → 1 | 1 → 1 | 0 / 0 / 1 → 0 / 0 / 1 | 0 → 0 |
| Desktop | Vendas | 1 → 1 | 1 → 1 | 0 / 0 / 1 → 0 / 0 / 1 | 0 → 0 |

O que sobra na Entrar (4 PrePaint em 4 s no celular, 8 no desktop) é o mesmo nível do controle com
movimento reduzido da linha de base (4 e 9): compatível com o cursor piscando do campo em foco
(inferência).

### 6. Troca de rota (Agenda → Vendas → Financeiro)

Mesmo procedimento da seção 6 da linha de base (primeira visita a cada rota na sessão, clique no
item do menu; no celular o menu "Mais" é aberto antes e não entra na medição).

**Troca de rota, antes × depois (clique até pronto; mediana)**

| Perfil | Destino | Clique→pronto ms | Long tasks, soma ms | Req. | KB transferidos |
|---|---|---|---|---|---|
| Celular | Vendas | 2285 → 2002 (-12%) (faixa depois 1995-2012) | 280 → 80 (-71%) | 8 → 10 (+25%) | 20,0 → 22,7 (+14%) |
| Celular | Financeiro | 2108 → 2797 (+33%) (faixa depois 2763-2809) | 61 → 0 (-100%) | 13 → 20 (+54%) | 18,0 → 58,9 (+227%) |
| Desktop | Vendas | 248 → 98 (-61%) (faixa depois 71-104) | 0 → 0 (0%) | 8 → 10 (+25%) | 20,0 → 22,7 (+14%) |
| Desktop | Financeiro | 237 → 106 (-55%) (faixa depois 81-131) | 0 → 0 (0%) | 13 → 20 (+54%) | 18,0 → 58,9 (+227%) |

### 7. Diálogo "Informar valor" na Agenda (pacote sob demanda)

Medido com a conta da proprietária, na Agenda da consulta já realizada de 2026-11-27 (botão
"Informar valor", modo de correção, que só existe para consulta concluída). Fluxo de cada execução:
carga fria da Agenda, espera de 3 s, abre a ficha da consulta, espera de 3 s, e então o clique no
botão. Tempo = do evento de clique até o botão "Salvar valor" estar no DOM e pintado (2 quadros).
Três variantes, 3 execuções cada, mediana (faixa):

- **Sem pré-carga:** clique programático (sem ponteiro nem foco antes). O pacote só começa a baixar
  no clique.
- **Toque ou clique real:** o ponteiro entra no botão cerca de 100 ms antes do clique (no celular,
  `touchStart` e, 100 ms depois, `touchEnd`; no desktop, o mouse chega ao botão e 100 ms depois
  clica). É o que um usuário faz de verdade.
- **Pré-carga concluída:** ponteiro sobre o botão (desktop) ou foco (celular) e 6 s de espera para o
  download terminar, depois o clique.

| Perfil | Sem pré-carga | Toque ou clique real | Pré-carga concluída |
|---|---|---|---|
| Celular (CPU 4x, Fast 3G) | 1881 ms (1876-1883) | 1755 ms (1745-1784) | 668 ms (666-670) |
| Desktop | 67 ms (61-68) | 31 ms (27-36) | 29 ms (25-32) |

Requisições depois do clique: sem pré-carga e toque real, 10 (os 9 arquivos do diálogo, 45,2 KB no
celular, mais `GET /finance/appointments/<id>/income`); com a pré-carga concluída, só a chamada
`income` (807 B). Antes do clique, a ficha aberta não baixa o diálogo (0 arquivos): o foco inicial
cai no título da ficha, não no botão, então só o ponteiro ou o foco no botão disparam a pré-carga.

- Medido: no celular lento, a pré-carga pelo toque quase não ajuda (-126 ms de 1881, porque o toque
  só antecede o clique em ~100 ms); o ganho grande só vem com a pré-carga concluída (-1,2 s). No
  desktop, o hover dá tempo de sobra: 29-31 ms.
- Medido: o piso de 668 ms no celular é a chamada `income` (1 ida e volta de 562 ms) mais a
  pintura; ela existe com ou sem pré-carga.
- Inferência: na linha de base o diálogo já estava no pacote da Agenda, então a abertura deveria
  custar só esse piso (~0,67 s no celular); não medi o diálogo antes. Se for assim, a primeira
  abertura no celular lento ficou cerca de 1,1 s mais lenta, em troca de ~45 KB gzip a menos na
  Agenda.

### 8. Entrada animada: atrasa o FCP ou o LCP?

Comparação do mesmo build com movimento normal e com `prefers-reduced-motion: reduce` (carga fria,
mediana de 3):

**Entrada animada: movimento normal × `prefers-reduced-motion: reduce` (depois da pele; mediana de 3)**

| Perfil | Página | FCP normal / reduzido ms | LCP normal / reduzido ms | Pronto normal / reduzido ms |
|---|---|---|---|---|
| Celular | Entrar | 2228 / 3760 | 3676 / 3760 | 3670 / 3777 |
| Celular | Agenda | 2372 / 2192 | 5660 / 5796 | 5657 / 5787 |
| Celular | Vendas | 2240 / 2208 | 4024 / 4840 | 4841 / 4854 |
| Celular | Financeiro | 2172 / 2188 | 5792 / 6360 | 6513 / 6518 |
| Desktop | Entrar | 112 / 132 | 156 / 132 | 146 / 124 |
| Desktop | Agenda | 140 / 112 | 296 / 156 | 249 / 194 |
| Desktop | Vendas | 120 / 116 | 236 / 212 | 202 / 210 |
| Desktop | Financeiro | 116 / 128 | 188 / 180 | 199 / 211 |

- Medido, celular: não. FCP igual dentro de ±0,2 s nas três páginas privadas (2372 / 2192,
  2240 / 2208, 2172 / 2188); LCP com animação é igual ou menor que sem ela (3676 / 3760,
  5660 / 5796, 4024 / 4840, 5792 / 6360); "pronto" igual dentro de 0,13 s.
- Medido, desktop: diferença só na Agenda: LCP 296 ms com animação contra 156 ms sem (+140 ms) e
  "pronto" 249 contra 194 ms (+55 ms). Entrar, Vendas e Financeiro ficam dentro de ±24 ms.
- Medido, Entrar no celular: o FCP é menor com animação (2228 ms) que sem (3760 ms). Na Entrar a
  casca (`AuthSkeleton`) é o que conta como primeiro conteúdo pintado com movimento normal; com
  movimento reduzido o primeiro conteúdo pintado é o próprio título (3760 ms, igual ao LCP). A
  causa exata não foi isolada.
- Inferência: parte das diferenças de LCP no celular vem de qual elemento o navegador elege como
  maior (por exemplo, na Vendas o LCP é o cumprimento do cabeçalho com animação e o valor do cartão
  sem animação), não de a animação atrasar a pintura.
- Na linha de base, a animação de entrada da Entrar (antiga) atrasava o FCP em 0,44 s e o LCP em
  1,28 s (seção 8 da linha de base); a nova não repete isso.

### 9. Lighthouse (13.6.0, modo navegação, 3 execuções, mediana; antes → depois)

Mesmo modelo de estrangulamento simulado da linha de base. Acessibilidade 100 em todas as páginas
nas duas rodadas.

| Página | Perfil | Performance | Boas práticas | FCP ms | LCP ms (simulado) | TBT ms | CLS | Speed Index ms |
|---|---|---|---|---|---|---|---|---|
| Entrar | Celular | 90 (81-95) → 95 (95-95) | 96 → 96 | 953 → 911 | 953 → **2886** | 409 → 18 | 0,0000 → 0,0000 | 1812 → 1640 |
| Entrar | Desktop | 100 → 100 | 96 → 96 | 312 → 250 | 312 → **660** | 49 → 0 | 0,0000 → 0,0000 | 596 → 306 |
| Agenda | Celular | 63 (61-70) → 94 (94-94) | 100 → 100 | 974 → 912 | 4160 → 3035 | 1160 → 51 | 0,0005 → 0,0000 | 2341 → 1161 |
| Agenda | Desktop | 98 → 100 | 100 → 100 | 301 → 252 | 1105 → 731 | 17 → 0 | 0,0015 → 0,0000 | 771 → 456 |
| Vendas | Celular | 79 (77-79) → 96 (96-96) | 100 → 100 | 968 → 910 | 3568 → 2760 | 485 → 52 | 0,0005 → 0,0000 | 1912 → 1405 |
| Vendas | Desktop | 99 → 100 | 100 → 100 | 305 → 252 | 907 → 664 | 19 → 0 | 0,0014 → 0,0000 | 810 → 571 |
| Financeiro | Celular | 61 (61-66) → 91 (91-91) | 100 → 100 | 974 → 911 | 4195 → 3484 | 1310 → 39 | 0,0282 → 0,0000 | 2386 → 1194 |
| Financeiro | Desktop | 97 → 99 | 100 → 100 | 313 → 253 | 1127 → 838 | 43 → 0 | 0,0193 → 0,0000 | 926 → 479 |

- Medido: o LCP simulado da Entrar piorou (celular 0,95 → 2,89 s; desktop 0,31 → 0,66 s), embora o
  Performance suba por causa do TBT. Os relatórios completos mostram o contrário no LCP **observado**
  (sem simulação) da mesma execução: celular 958 → 265 ms, desktop 930 → 281 ms. As duas leituras
  discordam e a medição própria (seção 4: Entrar LCP 6192 → 3676 ms no celular) acompanha a
  observada. Hipótese (inferência): o modelo simulado encadeia mais requisições até o LCP da Entrar
  agora que a rota é carregada atrás da casca.
- Medido: Boas práticas 96 na Entrar continua pelo mesmo motivo (`errors-in-console`: a resposta 401
  de `GET /api/admin/auth/me` sem sessão).
- Medido: a auditoria `label-content-name-mismatch` (peso 0) saiu da Agenda e continua no Financeiro,
  nos botões ghost "Corrigir o valor da consulta de ..." (`aria-label` diferente do texto
  visível). Arquivo: `admin/src/components/EntriesList/EntriesList.jsx:40`.

### 10. Gargalos que sobraram e o que piorou

**Gargalos que sobraram (medido; hipóteses marcadas como inferência).**

1. **O conteúdo ainda chega depois da cadeia sessão → dados.** No celular, LCP de 3,7 s (Entrar) a
   5,8 s (Financeiro) e "pronto" de 3,7 a 6,5 s, com FCP de 2,2 s: entre a casca e o conteúdo ficam
   1,5 a 4,3 s de esqueleto. `GET /api/admin/auth/me` (resposta de 1,4 KB) ainda leva 2,3 s na
   Agenda e 3,5 s no Financeiro e termina junto com o último arquivo da rota (Agenda 4570 e 4570 ms;
   Financeiro 5620 e 5605 ms). Inferência: fila de 6 conexões do HTTP/1.1 do `vite preview` e
   disputa de banda; a hospedagem com HTTP/2 deve reduzir. A espera entre `me` e os dados caiu de
   0,67-0,73 s para 0,14-0,19 s, mas ainda existe (os dados só são pedidos depois da sessão).
2. **O Financeiro ainda é a página mais pesada e a mais lenta.** 32 arquivos de rota, 67,0 KB
   transferidos (41,7 KB deles do zod e do diálogo de valor: `TextField`, `IncomeDialog`,
   `MoneyField`, `EntryForm`), último arquivo em 5,6 s, LCP 5,8 s e "pronto" 6,5 s; 39 arquivos de
   JS/CSS, 34 com menos de 2 KB. Causa no código: `FinancePage.jsx:8` e `:9` importam `EntryForm` e
   `IncomeDialog` de forma estática. Inferência: carregar os dois sob demanda (como na Agenda)
   reduziria a primeira carga do Financeiro em perto de 40 KB e o número de arquivos.
3. **Muitos arquivos minúsculos.** A Agenda faz 39 requisições (antes 49); 30 são JS/CSS e 25
   delas têm menos de 2 KB (25,3 KB no total). Inferência: com 562 ms de latência e 6 conexões, cada
   "onda" custa perto de 0,6 s.
4. **Entrar: o título só aparece quando a rota chega.** LCP de 3,7 s (elemento:
   `h1.auth-shell__title`); a rota Entrar termina em 3,5 s (12 arquivos, 46,7 KB, dos quais 35 KB de
   zod e resolvers para o formulário), e o emblema só começa a baixar aos 3,5-3,7 s (nas outras
   páginas, aos 2,1-2,4 s, dentro da casca).
5. **A casca está em 2,2-2,4 s, depois de 0,6 s de rede e 1,3 s para baixar o `index-*.js`
   (82,5 KB).** Inferência: a casca só pinta depois de o JS inicial executar (364 KB bruto, 117 KB
   gzip); um esqueleto no `index.html` (HTML e CSS puros) pintaria antes, perto de 1,2 s.
6. **Abertura do diálogo "Informar valor" na primeira vez:** 1,76-1,88 s no celular lento (seção 7).
7. **Erro de console da Entrar (401 de `me`)** e `label-content-name-mismatch` no Financeiro
   (seção 9).

**O que piorou (medido).**

- **Troca Agenda → Financeiro no celular: 2108 → 2797 ms (+33%)**, com 13 → 20 requisições e
  18,0 → 58,9 KB. O zod saía junto com a Agenda; agora a Agenda não o baixa, e o Financeiro o baixa
  na troca. No desktop a mesma troca ficou mais rápida (237 → 106 ms). É a mesma economia vista de
  outro ângulo: o custo saiu da Agenda e foi para o Financeiro (gargalo 2).
- **Diálogo "Informar valor": primeira abertura no celular lento passa a esperar o download**
  (1,76-1,88 s; ver a inferência da seção 7 sobre o antes).
- **CSS inicial: 26,85 → 35,10 KB bruto (+31%) e 6,91 → 8,10 KB gzip (+17%)**; JS inicial
  361,60 → 364,16 KB bruto (+0,7%) e 115,87 → 116,77 KB gzip (+0,8%). Cada rota ficou 1% a 2% maior
  em gzip (exceto Agenda e Pedidos, que encolheram 21%).
- **LCP simulado da Entrar no Lighthouse** (seção 9), em desacordo com o LCP observado.
- **CLS medido nas páginas do desktop**: Agenda 0,0007 → 0,0052, Vendas 0,0008 → 0,0053, Financeiro
  0,0052 → 0,0099; na troca para o Financeiro no desktop, 0,0048 → 0,0275. Todos abaixo de 0,1 (o
  limite de "bom") e o CLS do Lighthouse foi a 0,0000 em todas as páginas. Inferência: a troca da
  casca pelo conteúdo move elementos.
- **Rolagem no desktop, Vendas:** maior intervalo entre quadros 6,5 → 12,2 ms, PrePaint 8 → 12 ms,
  GPUTask 0,3 → 4,2 ms. Em valores absolutos é irrelevante (nenhum quadro acima de 17 ms nem
  perdido); o `backdrop-filter` do dock é a explicação provável (inferência).
- Nada mais piorou nas tabelas. Em compensação, rolagem no celular (Vendas e Financeiro: de 3 a 4
  quadros perdidos para 0; maior intervalo de 54-60 ms para 12-15 ms; trabalho da thread principal
  -64% e -75%) e repouso da Entrar melhoraram muito. Hipótese (inferência): a maior parte desse
  ganho vem de a rolagem não ter mais troca de fonte nem recálculo de estilo; não foi isolada de
  cada mudança.

### 11. Limitações desta rodada

As da linha de base (seção 9 acima) valem aqui: Edge headless com GPU própria do headless,
estrangulamento simulado, preview HTTP/1.1 com gzip e sem cache de longa duração, só a conta da
proprietária, 3 execuções por caso. Além disso: o diálogo do celular teve os tempos lidos do log; o
diálogo do desktop abre a primeira consulta que ofereça "Informar valor" na semana de 2026-11-27; o
TTI desta rodada não é confiável (seção 1); o "antes" do diálogo não foi medido.

## Correção das regressões (2026-11-30)

A seção 10 apontou dois pontos que pioraram, e os dois foram corrigidos:

- **Troca para o Financeiro mais lenta.** `FinancePage.jsx` importava `EntryForm` e `IncomeDialog`
  de forma estática. Agora os dois carregam sob demanda, com o mesmo hook da Agenda
  (`hooks/useLazyDialog.js`).
- **Primeira abertura de "Informar valor" mais lenta no celular.** O pacote do diálogo passou a ser
  baixado em tempo ocioso (`hooks/usePreloadWhenIdle.js`), com quatro condições:
  - só depois que a tela está pronta;
  - uma vez por visita;
  - só com `finance.view` (a recepção nunca baixa);
  - nunca com `saveData`.

Também saiu a divergência de `aria-label` em `EntriesList`.

Medido pelo frontend-developer com os scripts do QA: mesmo cenário, celular com CPU 4x e Fast 3G,
build de produção, 3 execuções e mediana. No "toque real" do diálogo, a espera pela folha subiu
para 8 s numa cópia do script (`dialog-fix2.mjs`). O script original não mudou.

| Caso | Linha de base | Depois da pele | Depois da correção |
| --- | --- | --- | --- |
| Troca Agenda → Financeiro | 2,11 s, 18 KB | 2,80 s, 59 KB | **1,96 s**, 21,8 KB |
| Troca Agenda → Vendas | 2,29 s | — | **1,98 s** |
| "Informar valor", sem pré-carga | ~0,67 s (estimado) | 1,88 s | **0,68 s** |
| "Informar valor", toque real | — | 1,76 s | **0,67 s** |

Em todas as execuções do diálogo, o pacote já estava baixado antes do clique. A Pedidos também abre
o diálogo de valor, mas não tem pré-carga ociosa: não foi medida.
