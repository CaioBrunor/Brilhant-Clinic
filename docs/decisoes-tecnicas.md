# Decisões técnicas

Registro das decisões tomadas, com o motivo de cada uma. Decisões novas entram no fim.

## 1. Versões e ferramentas do frontend (2026-11-16)

| Pacote                 | Versão | Para quê                                       |
| ---------------------- | ------ | ---------------------------------------------- |
| react, react-dom       | 19.3   | Interface                                      |
| vite                   | 8.3    | Servidor de desenvolvimento e build            |
| react-router           | 8.5    | Rotas                                          |
| lucide-react           | 1.73   | Ícones                                         |
| vitest                 | 5.1    | Testes                                         |
| oxlint                 | 1.94   | Lint                                           |

O `react-router-dom` parou na versão 7; a partir da 8 o pacote é só `react-router`.

O lint é o oxlint porque é o que o modelo oficial do Vite para React usa hoje. Ele cobre as
regras de React e de acessibilidade em JSX com uma dependência só.

O React Hook Form e o plugin de PWA do Vite fazem parte da stack, mas só serão instalados
quando houver formulários e service worker, para não carregar dependência sem uso.

## 2. Dependências além da stack do CLAUDE.md (2026-11-16)

| Pacote                                          | Motivo                                              |
| ----------------------------------------------- | --------------------------------------------------- |
| `@fontsource/marcellus`                         | Fonte dos títulos, servida pelo próprio site        |
| `@fontsource-variable/jost`                     | Fonte do texto, servida pelo próprio site           |
| `jsdom`                                         | Ambiente de navegador para testar componentes       |
| `@testing-library/react`, `@testing-library/dom`| Testar componentes pelo que o usuário vê e usa      |
| `@types/react`, `@types/react-dom`              | Autocompletar no editor; vêm no modelo do Vite      |

Fontes servidas pelo site evitam enviar o endereço IP do visitante a terceiros (como o Google
Fonts), o que simplifica a adequação à LGPD, e funcionam offline na PWA.

## 3. CSS em camadas, sem Tailwind e sem CSS Modules (2026-11-16)

CSS puro em arquivos separados, como pede o CLAUDE.md. As camadas (`@layer`) resolvem o
problema de ordem entre arquivos sem acrescentar ferramenta. Detalhes em
[arquitetura.md](arquitetura.md).

## 4. Imagens provisórias são ilustração original (2026-11-16)

A figura dourada do hero ainda não foi fornecida. No lugar dela entrou uma ilustração vetorial
original, sem rosto, vista através de um painel de vidro canelado, com etiqueta de provisória.

Alternativas descartadas:

- Usar as imagens de `inspiracao/`: são de terceiros e uma delas é um quadro de filme.
- Gerar a imagem com IA sem pedir: é uma decisão da clínica (estilo, custo, aprovação).
- Deixar um retângulo vazio: impediria avaliar a composição do hero.

O comparador de antes e depois usa a mesma figura em cinza ("antes") e dourado ("depois"). É
visivelmente uma ilustração, para não sugerir um resultado clínico.

**Atualização (2026-11-16):** no hero, a ilustração foi substituída por uma imagem gerada por IA,
a pedido do usuário (item 11). No comparador, a ilustração continua.

## 5. Botão "Agendar Consulta" leva a uma página provisória (2026-11-16)

O agendamento online depende do backend e de decisões pendentes. Até lá, `/agendar` explica a
situação e encaminha ao WhatsApp. A rota já é a definitiva; só o conteúdo será trocado.

## 6. Logo: emblema no cabeçalho e nos ícones (2026-11-16)

A clínica forneceu a logo completa (emblema, "BRILHANT" e "CLINIC" empilhados). Na altura de um
cabeçalho, o nome ficaria ilegível. Por isso:

- o cabeçalho mostra o emblema recortado da logo, com o nome ao lado em texto;
- os ícones da PWA usam o emblema sobre o fundo creme da própria logo;
- o favicon usa só a letra "B".

A versão com fundo transparente fornecida (`image-1.png`) tem um contorno claro nas bordas, que
apareceria sobre fundo escuro. Os dois arquivos enviados pela clínica ficam em
`frontend/assets-source/logo/`, fora de `public/`, para não serem publicados no site
(mudança de 2026-11-17, recomendada nas revisões de código e de segurança). O emblema é recortado da versão com fundo creme, e o fundo é
trocado por transparência no script. A logo não entra no rodapé, por pedido do usuário.

Histórico: em 2026-11-17 a logo saiu do cabeçalho (para seguir o `exemplo1`) e foi para o
rodapé. No mesmo dia o usuário decidiu o contrário: **a logo fica no cabeçalho e sai do
rodapé**. Ela entra na ponta esquerda, na variante compacta da `Brand`, sem mudar a altura da
barra. Desde 2026-11-30 a `Brand` só tem o emblema: o menu de tela cheia também perdeu o nome, e a
variante com nome saiu do código.

## 7. Manifesto da PWA antes do service worker (2026-11-16)

O manifesto e os ícones já existem, então o site pode ser instalado. O service worker, o aviso
de offline e a atualização controlada ficam para a fase de PWA, com o plugin do Vite. Até lá, o
site instalado não abre sem conexão.

## 8. Skill taste-skill usada só como referência (2026-11-16)

A skill `design-taste-frontend` foi consultada, mas a verificação automática dela (o "gate")
não foi ativada, porque as regras fixas da skill contrariam o CLAUDE.md:

| A skill exige                                         | O CLAUDE.md pede                               |
| ----------------------------------------------------- | ---------------------------------------------- |
| Endereço sem número e sem CEP; telefone fictício      | Endereço completo e WhatsApp reais             |
| Nenhuma etiqueta ou aviso de imagem provisória        | Placeholders claramente identificados          |
| Clínica com fundo liso, sem degradê nem hero escuro   | Hero escuro com feixes de luz                  |
| Paleta sorteada pela skill                            | Paleta definida (mocha, âmbar, champagne)      |
| Título que nomeia a categoria do negócio              | Título fixo fornecido pela clínica             |

O CLAUDE.md prevalece. Foram aproveitadas as regras compatíveis: margens laterais iguais, uma
única animação de entrada, resposta dos botões ao ponteiro, alvos de toque de 44 px, nada de
depoimentos ou números inventados.

Atualização (2026-11-17): o usuário pediu animações de rolagem, então a regra de uma única
animação de entrada deixou de valer. As animações seguem uma linguagem só e respeitam
`prefers-reduced-motion`.

## 9. Referências visuais fora do Git (2026-11-16)

A pasta `inspiracao/` está no `.gitignore`. As imagens são de terceiros e servem só como
direção visual; não devem ir para um repositório nem para o site.

## 10. Projeto fora do OneDrive (resolvido em 2026-11-17)

A pasta do projeto ficava em `OneDrive\Desktop`. O OneDrive tentava sincronizar a pasta
`node_modules` (dezenas de milhares de arquivos), o que consumia espaço na nuvem e podia travar
arquivos durante `npm install`.

A pedido do usuário, o projeto foi movido em 2026-11-17 para
`C:\Users\Caio Bruno\Downloads\Brilhant-clinic`, que fica fora do OneDrive. Foram movidos 10.605
arquivos, sem falhas. Os testes e o build passaram no lugar novo. A pasta antiga ficou vazia no
OneDrive e pode ser apagada depois que o VS Code for reaberto na pasta nova.

## 11. Imagem do hero gerada por IA (2026-11-16)

O usuário autorizou gerar uma imagem original para o hero, no lugar da ilustração provisória.

| Item               | Registro                                                                  |
| ------------------ | ------------------------------------------------------------------------- |
| Ferramenta         | Geração de imagem do Figma (servidor MCP), num arquivo "Hero image" da conta do usuário |
| Modelo informado   | `gpt-image-2.5-flare`                                                     |
| Data               | 2026-11-16, 23h59 (horário de Brasília)                                   |
| Original           | `frontend/assets-source/hero-figura-dourada.png`, 1024 x 1024             |
| Versões do site    | `frontend/src/assets/hero/`, geradas por `frontend/scripts/generate-hero-image.py` |

Prompt usado:

> Cinematic waist-up side-profile portrait of an original woman whose skin, hair and dress are
> all shades of gold, as if covered in fine gold: radiant golden skin, very long, perfectly
> straight golden hair flowing down her back, wearing a simple, elegant long golden satin gown
> with thin straps. She faces left, leaning slightly forward with her chest lifted and both arms
> stretched straight back behind her, like someone embracing freedom, her face tilted up toward
> the light with a huge, joyful, open smile showing her teeth. Soft dramatic beams of light fall
> on her diagonally from above. Background: plain, very dark warm espresso brown (hex #1a120b),
> no objects, no scenery, no floor. Rich monochrome palette of gold, champagne and deep brown.
> Luxurious, serene, high-end beauty campaign look, soft golden rim light, sharp detail on the
> face. The figure fills the frame, placed slightly right of center, cropped at the waist. No
> text, no logo, no watermark, no jewelry, no crown, no collar.

As referências de `inspiracao/` orientaram o pedido só em linhas gerais: a pose de braços para
trás (`inspiracaomulher.jpg`), o visual todo dourado (`ayeshainspiracao.webp`) e a composição
com a figura à direita (`exemplo1.png`). Nenhuma imagem de referência foi enviada à ferramenta,
e o prompt não cita pessoa nem personagem.

Antes da publicação:

- a clínica precisa aprovar a imagem;
- os termos de uso da ferramenta, quanto a uso comercial, precisam de revisão jurídica;
- é preciso confirmar que a figura não se parece com uma pessoa real;
- a clínica precisa decidir se vai informar que a imagem foi gerada por IA.

## 12. Banco de desenvolvimento: MariaDB do XAMPP (2026-11-17)

O CLAUDE.md pede MySQL. A máquina de desenvolvimento não tem servidor MySQL, só o MySQL
Workbench, que é o programa cliente. O usuário escolheu usar o MariaDB 10.4 que já vem no XAMPP.
O Prisma conecta ao MariaDB pelo mesmo provedor `mysql`.

Cuidados:

- **Só para desenvolvimento.** O MariaDB 10.4 não recebe correções desde junho de 2024. O banco
  de produção ainda será definido, junto com a hospedagem.
- **Schema portável.** Usar no schema apenas o que MySQL e MariaDB tratam da mesma forma, para
  que a troca do banco de produção não exija reescrever as migrations.
- **Versões a confirmar.** No início da fase 2, conferir na documentação oficial se a versão do
  Prisma escolhida ainda é compatível com o MariaDB 10.4.
- **Versão do Prisma (conferida em 2026-11-17).** Usar o Prisma **7.10.1**, a última estável. A
  documentação do Prisma 7 lista MariaDB 10.0+ como suportado, pelo adaptador
  `@prisma/adapter-mariadb`. O Prisma 8 ainda é candidato (`8.0.0-rc.34` na tag `latest` do
  npm), e a documentação dele diz que o MariaDB só tem migrations, sem cliente, e manda usar o 7.
- **Root com senha.** Ao contrário do padrão do XAMPP, o `root` desta máquina tem senha. Ele foi
  usado uma única vez, com a senha fornecida pelo usuário, para rodar
  `backend/prisma/setup-dev-db.sql` (bancos e usuário da aplicação). A senha não foi gravada em
  nenhum arquivo. Recomendação: trocar a senha do root, porque ela passou pela conversa.
- **Usuário próprio.** A aplicação deve usar um banco e
  um usuário próprios, com senha e acesso só pela máquina local. As credenciais ficam em
  `backend/.env`, fora do Git.

## 13. Movimento da figura do hero em WebGL (2026-11-17)

O usuário pediu movimento fluido na mulher e no cabelo, junto dos raios de luz. A figura é
animada por um `<canvas>` WebGL 1 por cima da `<img>`, sem biblioteca nova:

- o cabelo balança, guiado por uma máscara;
- a figura "respira";
- a luz sobre ela acompanha a intensidade dos raios.

Detalhes e parâmetros em [design-system.md](design-system.md), seção Movimento.

Alternativas descartadas:

| Alternativa                          | Por que não                                                      |
| ------------------------------------ | ---------------------------------------------------------------- |
| Vídeo gerado por IA (cinemagraph)    | Megabytes a mais na primeira dobra; gasta créditos; pode deformar o rosto; emenda visível no fim do vídeo |
| Filtros SVG (`feDisplacementMap`)    | Calculados pela CPU a cada quadro; desempenho ruim, sobretudo no Safari |
| Biblioteca 3D (three.js, PixiJS)     | Dependência grande para um único efeito                          |

Garantias:

- **A `<img>` continua sempre.** Ela é o plano B (sem WebGL ou com falha), o elemento de LCP e o
  que leitores de tela leem.
- **Respeita o movimento reduzido.** Nada se move com movimento reduzido. O botão de pausa foi
  removido em 2026-11-17, a pedido do usuário ([requisitos.md](requisitos.md), decisões
  tomadas); sem ele, o critério 2.2.2 da WCAG deixa de ser atendido.
- **Para quando ninguém vê.** O desenho para com o hero fora da tela ou com a aba oculta.
- **Custo limitado.** No máximo ~30 quadros por segundo, e o código adiciona cerca de 7 kB
  (gzip) ao pacote.

A luz na figura acompanha a opacidade das camadas de raios. Até 2026-11-17 ela era lida do CSS a
cada quadro; desde 2026-11-18 raios e figura andam no mesmo laço, e a opacidade é calculada no
próprio quadro (item 17).

## 14. Imagens dos procedimentos geradas por IA (2026-11-17)

O usuário pediu imagens dos procedimentos no card que alterna. Como a clínica ainda não forneceu
fotos, foram geradas nove imagens ilustrativas, uma por procedimento.

| Item               | Registro                                                                  |
| ------------------ | ------------------------------------------------------------------------- |
| Ferramenta         | Geração de imagem do Figma (servidor MCP), no mesmo arquivo "Hero image" da conta do usuário |
| Modelo informado   | `gpt-image-2.5-flare`                                                     |
| Data               | 2026-11-17, por volta das 9h45 (horário de Brasília)                      |
| Originais          | `frontend/assets-source/procedimentos/<slug>.png`, 1024 x 1024            |
| Versões do site    | `frontend/public/images/procedimentos/<slug>.webp`, 800 x 800, geradas por `frontend/scripts/generate-procedure-images.py` |

Direção comum a todos os prompts:

> Square luxury editorial still-life photograph. [...] Warm golden light beams entering
> diagonally from the upper right through soft volumetric haze. Deep warm mocha-brown background
> (around #3d2b1d to #5b4632), champagne-gold highlights (#f4d9a0) and burnt amber accents
> (#c8792c). Shallow depth of field, rich film-like texture, high-end beauty brand campaign, calm
> and elegant, centered composition with generous breathing room. No people, no hands, no written
> words, no letters, no logos, no watermark.

Assunto de cada imagem:

| Procedimento               | Assunto                                                                 |
| -------------------------- | ----------------------------------------------------------------------- |
| Design de sorriso          | Compasso de proporção dourado sobre o desenho a lápis de um sorriso      |
| Facetas                    | Facetas de porcelana expostas como joias numa bandeja de veludo         |
| Facetas em resina          | Seringas de resina composta e espátula de escultura dourada sobre couro  |
| Clareamento dental         | Escala de cores dentárias aberta em leque sobre seda champanhe          |
| ~~Periodontia~~            | Removida em 2026-11-18 com o procedimento (a profissional não realiza); cópia da imagem fora do projeto |
| Botox                      | Escultura dourada de rosto feminino sereno, de olhos fechados           |
| Bioestimulador de colágeno | Malha abstrata de fibras douradas entrelaçadas                          |
| Rinomodelação              | Escultura dourada de perfil feminino, com a linha do nariz iluminada    |
| Tratamento do bigode chinês | Detalhe de escultura dourada sorrindo, entre o nariz e o canto da boca |

Escolhas deliberadas:

- **Sem pessoas reais.** A harmonização facial aparece como escultura dourada e a odontologia
  como natureza-morta, para que nenhuma imagem pareça resultado de tratamento (CLAUDE.md, seção 2,
  e normas do CFO sobre publicidade).
- **Mesma luz do hero.** Todas têm os feixes vindo do alto à direita e a paleta da marca.

Antes da publicação valem as mesmas pendências do item 11: aprovação da clínica, revisão
jurídica dos termos de uso da ferramenta e a decisão de informar ou não o uso de IA.

## 15. Componentes do 21st.dev adaptados ao projeto (2026-11-17)

O usuário enviou dois componentes do 21st.dev: "connoisseur-stack-interactor" (lista numerada com
imagem recortada por formas animadas) e "spotlight-card" (card com brilho que segue o ponteiro).
As instruções que vieram com eles pedem shadcn, Tailwind, TypeScript e GSAP.

| Pedido nas instruções   | O que foi feito                                                       |
| ----------------------- | --------------------------------------------------------------------- |
| shadcn, Tailwind e TypeScript | Não instalados: o CLAUDE.md proíbe Tailwind e TypeScript. Os componentes foram portados para JSX e CSS puro. |
| GSAP                    | Não instalado. A animação do recorte usa um animador próprio com `requestAnimationFrame`, que tem a mesma linha do tempo e as mesmas curvas. |
| Fotos do Unsplash       | Não usadas. A clínica não tem fotos próprias, e foto de terceiros com sorriso poderia parecer resultado. As imagens são as do item 14. |
| `touch-action: none` no card | Removido: travaria a rolagem da página no celular.              |
| Troca de item só ao passar o mouse | Os itens viraram botões que funcionam com teclado e toque.    |

Comportamento do card de procedimentos:

- **Sem interação,** o card troca de procedimento sozinho no fim de cada ciclo (entrada,
  respiro, saída e pausa de 1 s, cerca de 6,3 s no total).
- **Ao primeiro gesto do usuário** sobre a lista (passar o mouse, focar, clicar ou tocar), a
  troca automática para de vez. O item escolhido entra uma vez e a imagem fica inteira e parada
  enquanto a pessoa lê. Esse gesto é o mecanismo de parada exigido pelo critério 2.2.2 da WCAG.
- **Com "reduzir movimento",** não há recorte animado nem troca automática.

Antes da publicação: conferir a licença de cada componente no 21st.dev e registrar a origem.

## 16. PWA: service worker, cache e atualização (2026-11-17)

**Dependência nova:** `vite-plugin-pwa` 2.0.0 (devDependency), que traz o Workbox (`workbox-build`
e `workbox-window` entram como dependências do plugin). Ele gera o service worker no build a
partir de uma configuração, calcula a lista de pré-cache e oferece o módulo virtual de registro
para React. Escrever o service worker à mão repetiria o que o Workbox já faz e aumentaria o risco
de erro em cache e versionamento. Não existia alternativa já instalada. O manifesto continua
sendo o de `public/manifest.webmanifest` (`manifest: false`), sem duplicação.

A configuração fica em `frontend/pwa.config.js`, com teste em `frontend/pwa.config.test.js`.

| Recurso                              | Estratégia                                                              |
| ------------------------------------ | ----------------------------------------------------------------------- |
| JS, CSS, HTML, fontes, ícones e imagens do build | Pré-cache (18 arquivos, cerca de 716 KiB), versionado pelo build |
| `/api/*`                             | `NetworkOnly`: sempre a rede, nada é gravado em cache                   |
| Navegação (rotas do React)           | Fallback para `/index.html` pré-guardado, exceto `/api` (`navigateFallbackDenylist`) |
| `public/images/*` (procedimentos)    | Fora do pré-cache. `CacheFirst` com expiração (40 itens, 30 dias)       |

**O que nunca entra em cache:** respostas de `/api`, cookies, tokens e qualquer conteúdo
autenticado. O `index.html` guardado é a casca pública do app; os dados do paciente chegam só
pela API, que responde com `Cache-Control: no-store`. Páginas privadas futuras não podem trazer
dados dentro do HTML ou do JavaScript.

**Atualização controlada:** `registerType: 'prompt'`. Quando há versão nova, o aviso "Nova versão
disponível" oferece "Atualizar" e "Agora não". A página nunca recarrega sozinha. `skipWaiting` só
ocorre depois do clique. `clientsClaim` está ligado para que, no primeiro acesso, o service worker
já controle a página. Limite conhecido: se a pessoa clicar em "Atualizar" na mesma sessão do
primeiro acesso (sem nunca ter recarregado), a versão nova assume mas a página só recarrega na
próxima abertura.

**Offline:** o aviso de conexão (`ConnectionNotice`) informa a perda e o restabelecimento e diz
que agendar exige conexão. Sem rede, as rotas abrem a partir do pré-cache, mas o site funciona
prioritariamente online: criar, confirmar, cancelar ou alterar agendamento não é permitido sem
servidor. `/agendar` e a tela de erro de rota repetem essa informação.

**Desenvolvimento:** o service worker não é gerado nem registrado em `npm run dev`
(`devOptions` desligado, que é o padrão), para não servir arquivos antigos durante o trabalho.

**Como testar:**

1. `npm test` cobre a configuração (regras de `/api`, fallback, expiração), o hook de conexão e os
   avisos de conexão e de atualização (com o módulo virtual simulado).
2. `npm run build` e conferir `dist/sw.js`: a lista `precacheAndRoute`, `NavigationRoute` com
   `denylist` de `/api` e a rota `NetworkOnly` de `/api`.
3. `npm run preview` (porta 4173): aguardar o service worker ativar, recarregar, simular offline
   nas ferramentas do navegador (Application > Service Workers > Offline) e recarregar.
4. Para ver o aviso de atualização, mude o `dist/sw.js` (acrescente um comentário) com o
   preview aberto e use "Update" em Application > Service Workers.

Pendências: Web Push e permissão de notificação ficam fora desta fase. Quando existir página
autenticada, repetir o teste de que nenhuma resposta privada aparece em Cache Storage.

## 17. Desempenho do hero e dos procedimentos (2026-11-18)

O usuário relatou que o hero travava bastante e que o card animado dos procedimentos dava uma
leve travada. Antes de mudar o código, a página foi medida no próprio notebook do usuário, nas
condições do navegador dele (Brave, que usa a GPU integrada Intel UHD, tela de 165 Hz e escala
de 125%).

**Como foi medido.** Edge 157 (o mesmo motor do Brave) sem janela, com a GPU real, viewport de
1536 x 770 e densidade 1,25. Um roteiro passa por sete fases: carga, hero parado, rolagem do hero,
procedimentos parados, mouse sobre a lista, rolagem dos procedimentos e mouse sobre os cards de
contato. Em cada fase são registrados o ritmo dos quadros, os quadros longos, a CPU por processo
e o uso da GPU (contador do Windows). A versão original e a nova foram servidas lado a lado e
medidas alternadamente, duas rodadas cada, em visita nova (sem cache de shaders da GPU) e em
visita repetida. Os roteiros ficaram fora do repositório.

**Causas encontradas (pelos traces do navegador):**

- Os raios do hero eram animações CSS infinitas. A tela redesenhava o hero inteiro 165 vezes por
  segundo, com seis passos de composição por quadro por causa das três misturas de cor
  (`mix-blend-mode`) e da máscara dos raios: GPU a 74–87% só com o hero parado. As animações
  continuavam rodando com o hero fora da tela e pesavam também nas outras seções.
- A figura lia o estilo computado das camadas de raios a cada quadro, e o laço pedia quadros à
  tela 165 vezes por segundo para desenhar só 30.
- Preparar o WebGL (contexto, shaders e texturas) travava a página por cerca de 350 ms durante a
  abertura do hero.
- No card de procedimentos, cada quadro da animação redesenhava o card inteiro: imagem
  recortada, sombra (`drop-shadow`), bordas e halo do brilho. O desfoque de fundo do card
  (`backdrop-filter`) era refeito a cada quadro.

**O que mudou:**

| Mudança | Onde |
| ------- | ---- |
| Balanço dos raios calculado em JS, no mesmo laço da figura, a ~30 quadros por segundo; camadas com `will-change` | `Hero/heroRays.js`, `HeroFigure.jsx`, `Hero.css` |
| Laço único que dorme num timer entre os quadros; a luz da figura usa a opacidade calculada no quadro | `Hero/heroMotion.js` (`createFrameLoop`) |
| WebGL preparado 3 s depois da montagem, com a página ociosa, e compilação do shader em segundo plano (`KHR_parallel_shader_compile`) | `HeroFigure.jsx`, `heroMotion.js` |
| Imagem recortada numa camada própria da GPU e sem `drop-shadow` | `MaskedImageReveal.css` |
| Valor de recorte igual não é regravado; o respiro anda em degraus de 1/30 s | `MaskedImageReveal.jsx`, `utils/shapeCycle.js` |
| Card de brilho sem `backdrop-filter` | `GlowCard.css` |

**Resultado (média de duas rodadas; original → novo):**

| Fase | Visita | GPU | CPU da página | CPU do processo de GPU | Quadros perdidos |
| ---- | ------ | --- | ------------- | ---------------------- | ---------------- |
| Hero parado | repetida | 74% → 24% | 55% → 15% | 113% → 16% | 0,1% → 0% |
| Procedimentos parados | repetida | 55% → 9% | 70% → 29% | 125% → 26% | 2,3% → 0,1% |
| Mouse sobre a lista | repetida | 68% → 39% | 92% → 78% | 149% → 78% | 2,5% → 0,6% |
| Rolagem dos procedimentos | repetida | 59% → 32% | 61% → 56% | 100% → 56% | 0,6% → 0% |
| Carga | repetida | 77% → 56% | 83% → 73% | 134% → 110% | 4,3% → 2,5% (pior quadro: 100 → 54 ms) |
| Carga | nova | 85% → 56% | 77% → 65% | 134% → 112% | 8,6% → 5,5% |

CPU acima de 100% significa mais de um núcleo ocupado. Sem janela, o navegador não entrega os
quadros ao monitor; no navegador do usuário, com a tela de 165 Hz, a folga a mais na GPU é o que
evita os quadros perdidos.

**Mudanças visíveis:**

- **Movimento da figura.** O cabelo, a respiração e a luz sobre a figura começam cerca de 3 a 4 s
  depois de a página abrir, quando a abertura do hero já terminou, e não mais logo de início.
  Continuam crescendo aos poucos, nos mesmos 4 s de antes.
- **Balanço dos raios.** Repete os mesmos ângulos, opacidades e durações. A curva de suavização
  agora é um cosseno: fica a no máximo 0,06 grau e 0,01 de opacidade do `ease-in-out` do CSS.
- **Sombra sob a imagem do card de procedimentos.** Saiu. Sobre o card escuro ela mudava, em
  média, menos de 1 nível de cor em 255 (no máximo 43, logo abaixo da imagem), e custava metade
  da GPU gasta na animação.
- **Desfoque de fundo dos cards de brilho.** Saiu, sem diferença visível: atrás deles só há
  degradês lisos.

**Tentativas medidas antes de mudar o código** (só CSS injetado, visita repetida, GPU com o card
animando):

| Ideia | GPU | Decisão |
| ----- | --- | ------- |
| Nenhuma mudança (controle) | 60% | — |
| Imagem recortada em camada própria | 54% | mantida |
| Mais: card sem `backdrop-filter` | 34% | mantida |
| Mais: imagem sem `drop-shadow` | 17% | mantida |
| Mais: sem o halo desfocado do brilho | 34% (sem ganho com o card animando) | descartada |
| Mais: sem nenhum brilho | 34% (sem ganho com o card animando) | descartada |

**Ficou para depois:**

- **Primeira visita.** Na primeira visita há uma travada de até ~200 ms na carga e de ~100 ms ao
  rolar até a seção Sobre. É a GPU compilando os shaders dos efeitos da página pela primeira vez;
  nas visitas seguintes o navegador reaproveita o cache. Reduzir isso exigiria menos efeitos
  visuais diferentes no hero.
- **Mouse sobre a lista de procedimentos.** Ainda ocupa bem a thread principal: cada troca de
  item recomeça o recorte em SVG, redesenhado a cada quadro. O próximo passo seria refazer o
  recorte com camadas da GPU (sem redesenho), o que muda a estrutura do componente.
- **Brilho dos cards de contato.** Com o mouse passando sobre eles, o brilho usa cerca de 30% da
  GPU. Não foi alterado.

## 18. Hero menos ofuscado e mais leve, segunda rodada (2026-11-18)

O usuário achou que os feixes ainda ofuscavam a figura, que o antebraço aparecia cortado e que
o hero ainda dava travadas. A medição seguiu o método do item 17.

**Por que a figura parecia "lavada".** A figura entra com `mix-blend-mode: lighten`, que some
com o fundo escuro da imagem. Onde um feixe claro passa atrás dela, porém, as sombras do cabelo
e do vestido são trocadas pela luz do feixe. Desligando uma camada de cada vez, ficou claro que
os feixes de trás e a luz por cima da figura eram os responsáveis.

**O que mudou:**

| Mudança | Efeito |
| ------- | ------ |
| Feixes mais fracos (cerca de 28% em todas as faixas) e realce do shader de 6% para 4% | Menos luz geral sobre a figura |
| Máscara fixa que enfraquece os feixes (até 25%) atrás da cabeça e do tronco, no desktop | A figura fica na frente da luz; sem custo por quadro |
| Saiu a luz por cima da figura (`.hero__glare`) | Menos luz sobre ela e uma passada a menos da GPU |
| Feixes com mistura normal em vez de `screen` | Mesmo visual sobre o fundo escuro; uma passada a menos da GPU |
| Degradê do braço de 210 para 70 px (`scripts/generate-hero-image.py`) | O antebraço aparece quase inteiro; a imagem de origem termina no punho |
| `canAnimateFigure` e `createFrameHealth` | Com "economia de dados" a figura fica parada; passada a abertura, em aparelho lento (menos de ~18 quadros por segundo), a figura vira imagem parada e, se preciso, os feixes param. Memória e núcleos não entram: o Brave informa valores sorteados (achado da revisão de código) |

Custo de cada efeito medido isolando-o (GPU com o hero parado / rolando a página): mistura da
figura 13 / 26 pontos, mistura dos feixes 15 / 29, luz por cima 14 / 22, máscara 11 / 25.

**Resultado (versão de produção, visita repetida, duas rodadas):**

| Situação | Antes | Depois |
| -------- | ----- | ------ |
| Carga: pior quadro | até 85 ms, com quadros longos de até 250 ms | 42–49 ms, nenhum acima de 50 ms |
| Hero parado: CPU da página / do processo de GPU | 15% / 16% | 11% / 12% |
| Rolando o hero: quadros perdidos | 0,4–5,7% | 0,1–0,2% |
| Rolando o hero: CPU do processo de GPU | 68–80% | 42–61% |

**Também nesta rodada:** o vidro do botão "Agendar Consulta" desfoca uma área pequena e não
mudou a medida; a luz que segue o mouse (item 19) não aparece sobre o hero. (Mudou no mesmo
dia, a pedido do usuário: a luz passou a valer no hero, mais forte; ver item 19.)

## 19. Componentes "sign-in" e "spotlight-cursor" adaptados (2026-11-18)

O usuário enviou mais dois componentes do 21st.dev, com instruções para shadcn, Tailwind,
TypeScript e imagens do Unsplash. Valem as mesmas regras do item 15.

| Pedido nas instruções | O que foi feito |
| --------------------- | --------------- |
| shadcn, Tailwind, TypeScript, `tw-animate-css` | Não instalados (CLAUDE.md). Portados para JSX e CSS em `@layer` |
| Fotos do Unsplash e depoimentos com avatar | Não usados: a imagem é a figura dourada da marca, e o CLAUDE.md proíbe depoimentos inventados |
| Entrar com Google | Fora: não decidido, exige provedor e avaliação de privacidade |
| "Manter conectado" | Fora na época. **Entrou em 2026-11-20 como "Lembre de mim" (item 24)** |
| "Reset password" | Fora na época. **Entrou em 2026-11-20, com código por e-mail (item 24)** |
| Cor violeta | Trocada pelo dourado e âmbar da marca |
| Spotlight: canvas do tamanho da tela redesenhado a cada quadro | Círculo numa camada da GPU movido por `transform`, só quando o mouse se mexe |
| Spotlight acima de tudo (`z-index: 9999`) | Acima do conteúdo e abaixo do cabeçalho e dos avisos; desligado em toque, em "reduzir movimento" e em alto contraste. No hero, mais forte (26% em vez de 13%), desde 2026-11-18 |

Antes da publicação: conferir a licença dos componentes no 21st.dev e registrar a origem.

## 20. Botões no estilo "shiny-cta" (2026-11-18)

O usuário enviou o componente "shiny-cta" do 21st.dev (fundo preto, brilho azul) e pediu que
todos os botões ficassem assim, com o dourado do site. Valem as regras do item 15.

| No original | O que foi feito |
| ----------- | --------------- |
| Brilho da borda girando por uma propriedade registrada (`@property --gradient-angle`) dentro do degradê | Quadrado com o arco de brilho atrás do recheio, girando só por `transform`: o original repinta o botão a cada quadro |
| Pontinhos com máscara girando (também repinta) | Pontinhos estáticos no recheio |
| Reflexo interno e brilho de baixo que "respira" | Mantidos, girando e escalando por `transform`; o reflexo a 22% para o texto manter o contraste |
| Fonte Inter, botão grande | Fontes e medidas dos botões do site (caixa alta de 11 px, 44 px de altura) |
| Preto e azul | Espresso, dourado (`--color-gold`) e marfim |
| Animação sempre ligada | 30 passos por segundo, só com o botão na tela; parada com "reduzir movimento" e em botão desabilitado |

**Medição** (Edge headless na GPU real, `perf.mjs`, hero parado por 6 s; a máquina estava com
outros programas abertos, então os números variam bastante entre rodadas e a comparação é sempre
na mesma build, ligando e desligando o giro por CSS injetado):

| Hero parado | CPU da página | CPU do processo de GPU | GPU 3D |
| ----------- | ------------- | ---------------------- | ------ |
| Brilho parado (referência, 2 rodadas) | ~33% | ~55% | ~16% |
| Giro liso, como no original (3 rodadas) | ~50% | ~80% | ~29% |
| Giro em 30 passos por segundo (2 rodadas) | ~42% | ~60% | ~24% |
| **Final**: passos, só na tela e, no hero, no laço do hero (2 rodadas) | 34% / 25% | 48% / 35% | 29% / 26% |
| Brilho parado na mesma rodada do final | 32% / 27% | 48% / 39% | 31% / 29% |

O giro liso fazia a tela ser refeita a 165 quadros por segundo (a mesma lição do item 17). Na
versão final, o botão do hero muda no mesmo quadro dos raios, e os botões fora da tela não giram:
o custo ficou igual ao do botão parado. Em Contato, com o mouse passando pelos cards, a diferença
ficou dentro do ruído.

**Também nesta rodada:** a luz que segue o mouse passou a valer no hero, mais forte (item 19); o
cabeçalho mostra só o emblema; o ícone da aba virou o emblema com fundo transparente
(`scripts/generate-brand-assets.py`); a Periodontia saiu do site e do banco.

## 21. A mão da figura do hero e a miniatura nova (2026-11-19)

> A miniatura saiu do site no mesmo dia, a pedido do usuário, e deu lugar a uma frase (ver
> docs/requisitos.md). Os arquivos dela foram guardados fora do projeto; o gerador não a produz mais.

O usuário pediu a mesma mulher com a mão, sem mudar posição, aparência nem roupa, e uma
imagem nova ao lado de "A essência e a naturalidade de cada rosto" (era a do Botox). O trabalho
foi feito por um agente de design.

| Pedido | O que foi feito |
| ------ | --------------- |
| Não mudar a mulher | A imagem original (1024 x 1024) entra inteira, sem um pixel alterado (diferença máxima zero, conferida), numa imagem de 1456 x 1024. A mão fica só na faixa nova de 432 px, do lado do braço |
| Gerar a mão | Na hora, nenhuma ferramenta de expandir imagem estava disponível (o Adobe recusava o login). O Figma `generate_image` (modelo `gpt-image-2.5-flare`) gerou a mesma figura com o braço até a mão; o antebraço e a mão foram recortados e compostos na faixa nova, com cor e brilho ajustados aos do braço original. 3 chamadas pagas no total (1 mão descartada, 1 usada, 1 miniatura) |
| Manter o lugar na página | A caixa `.hero__figure` continua quadrada; a imagem e o canvas sobram só para o lado do braço. Máscara do cabelo refeita na nova proporção (364 x 256) e `uAspect` no shader |
| Miniatura | Rosto de escultura dourada, de frente, olhos fechados, sobre fundo mocha. Original, sem pessoa real, sem agulha nem "antes e depois". `miniatura-rosto-240.webp` |

Arquivos: `frontend/assets-source/hero-figura-dourada-mao.png` e `hero-miniatura-rosto.png`
(origens), `scripts/generate-hero-image.py` (gera as duas figuras e a miniatura),
`scripts/generate-hero-hair-mask.py`. A seção Sobre passou a usar a mesma imagem larga do hero,
para não baixar outra. O painel de Entrar e Criar conta continua com a figura quadrada.

**Medição** (Edge headless na GPU real, `perf.mjs`, três rodadas de cada, alternadas): o canvas
desenha ~42% mais pixels, mas a diferença ficou dentro do ruído.

| Fase | CPU da página | CPU do processo de GPU | GPU 3D | Quadros perdidos |
| ---- | ------------- | ---------------------- | ------ | ---------------- |
| Hero parado | 32,7% → 32,1% | 49,7% → 49,7% | 23,7% → 25,7% | 10,3% → 9,4% |
| Rolando o hero | 52,1% → 52,7% | 71,4% → 73,9% | 28,8% → 29,3% | 10,1% → 10,9% |

(Os quadros perdidos altos nas duas versões vêm da máquina ocupada durante a medição.)

**Pendente:** na tela grande, a mão fica sob o degradê que protege o texto à esquerda e aparece
mais apagada que o antebraço. Clarear ali pede nova medição de contraste e de GPU.

## 22. Fotos reais no antes e depois e no login (2026-11-19)

O usuário enviou duas fotos pelo Drive (baixadas por ele, porque a ferramenta do Drive devolve
o arquivo como texto e uma foto desse tamanho passa do limite):

| Foto | O que foi feito |
| ---- | --------------- |
| `IMG_0378` (antes em cima, depois embaixo) | Cortada na emenda (linha 1173, com 2 px de folga de cada lado), sem retoque nem ajuste de cor; WebP 720 e 1320 sem metadados. As pupilas das duas metades ficaram a menos de 1% de distância, então nenhuma foi deslocada nem ampliada |
| Profissional, para o login | Recortada no Adobe: "remover fundo" deixou a cadeira de fora; a seleção por texto "a poltrona em que ela está sentada" foi unida ao recorte (a cor da cadeira vem da foto original). WebP com transparência, 560 e 900 |
| As duas | Fora do pré-cache do PWA. O pré-cache foi de 1.022 para 933 KiB, porque a figura quadrada do login também saiu |

Autorizações: o usuário confirmou a autorização escrita da paciente e a concordância da
profissional (ver docs/requisitos.md e docs/seguranca-e-privacidade.md, 6.1).

## 23. Duração e valor no agendamento (2026-11-19)

Ao escolher o procedimento em `/agendar`, o paciente vê a duração média e o valor
(`components/ServiceSummary`). `GET /api/services` passou a devolver `durationMinutes` e
`priceCents`. A agenda já usava a duração de cada procedimento para oferecer horários e
bloquear as horas ocupadas; faltavam os dados e a exibição.

| Ponto | Decisão |
| ----- | ------- |
| Duração | 1 hora para todos, por decisão do usuário ("1 hora cada, por enquanto"; Facetas e Botox informados pela profissional). O clareamento mostra "a confirmar com a clínica" (deve levar cerca de 3 h, a confirmar) |
| Valor | Só o preço real do banco (`priceCents`). Sem ele, "a confirmar com a clínica". Em 2026-11-24 o usuário decidiu tirar os valores fictícios (e a etiqueta "Valor fictício") que haviam entrado em 2026-11-19: `placeholderPrices.js`, `PlaceholderNote` e `VITE_PLACEHOLDER_PRICES` foram apagados |
| CLAUDE.md | Sem conflito: a tela não inventa preço |
| Pagamento | A linha "O pagamento é feito direto com a clínica, presencialmente ou pelo WhatsApp." (seção 3.6: agendar não é pagar) |

Também nesta rodada, pela revisão de código: no acordeão dos procedimentos, a correção que
mantém o item tocado no lugar passou a ser feita sem animação (a página tem
`scroll-behavior: smooth`, e a correção animada era atropelada pela rolagem seguinte); e a
validação da API recusa preço negativo.

## 24. "Lembre de mim" e recuperação de senha por e-mail (2026-11-20)

O usuário aprovou as duas coisas, que o item 19 tinha deixado de fora. Desenho e riscos em
[seguranca-e-privacidade.md](seguranca-e-privacidade.md) (seções 2, 3 e 5) e colunas em
[banco-de-dados.md](banco-de-dados.md) (seção 4B).

**"Lembre de mim".** O login aceita `remember` (booleano, padrão falso).

| | Sem "lembre de mim" | Com "lembre de mim" |
| --- | --- | --- |
| Cookie | de sessão, sem `Max-Age` nem `Expires` | `Max-Age` de 30 dias |
| Expiração absoluta | 5 h | 30 dias |
| Corte por 1 h sem uso | sim | não |

Decisões que valem por conta própria:

- **Cookie de sessão sem `Max-Age`.** Antes o cookie durava 5 h mesmo fechando o navegador. Agora some ao fechar; o servidor continua impondo as 5 h.
- **Sem renovação.** A sessão lembrada tem 30 dias fixos desde o login. Renovar a cada uso viraria sessão eterna.
- **Coluna `remember` na sessão**, e não um prazo maior só no cookie: quem decide é o servidor, que também precisa saber quais sessões podem ficar sem uso por mais de 1 h na limpeza e na poda do login.

**Recuperação de senha.** Código de 6 dígitos por e-mail. A dependência nova é o **`nodemailer`**
(10.6.0, dependência de produção, sem dependências próprias; instalado com `--ignore-scripts`).

| Alternativa | Por que não |
| --- | --- |
| SDK de um provedor (SES, SendGrid, Resend...) | Prende a clínica a um fornecedor, exige conta e chave de API dele, e o provedor ainda não foi escolhido |
| Falar SMTP "na mão" com `net` e `tls` | Protocolo, TLS, autenticação e codificação são fáceis de errar; é código de segurança que não vale a pena manter |
| Link com token longo em vez de código | Não foi o pedido do usuário; fica como melhoria se o risco de adivinhar o código preocupar (seção 5 do documento de segurança) |
| Mandar o código por WhatsApp | Sem a API oficial aprovada; nada de envio simulado |

O Nodemailer fala SMTP com qualquer provedor, inclusive a caixa de e-mail do domínio da própria
clínica, e traz tempos limite, STARTTLS obrigatório (`requireTLS`) e TLS implícito. É a
biblioteca padrão de e-mail em Node.js, de licença MIT-0.

- **Versão.** A 10.6.1 saiu menos de 1 dia antes da instalação; foi escolhida a 10.6.0 (5 dias, com atestado de procedência SLSA). A `npm audit signatures` verificou as assinaturas. O `npm audit` acusa 3 vulnerabilidades altas em `effect`, que vem do CLI do `prisma` (só ferramenta de desenvolvimento); não vêm do Nodemailer e já existiam.
- **Sem SMTP, sem simulação.** Sem nenhuma variável `SMTP_*`/`MAIL_FROM`, o pedido de código responde 503 `MAIL_UNAVAILABLE`, inclusive em produção. Definir só algumas é erro de configuração.
- **Resposta antes do trabalho.** Gerar, gravar e enviar o código roda depois de a resposta sair (`utils/background.js`), para o tempo de resposta não revelar se a conta existe. O servidor espera essas tarefas ao encerrar.
- **Contador reaproveitado.** O limite de pedidos por e-mail usa a tabela `login_attempts`, com identificador de chave derivada, em vez de uma tabela nova. A única tabela nova guarda o código.
- **Testes sem SMTP real.** `createApp({ mailer })` aceita um remetente falso; `test/setup.js` apaga as variáveis `SMTP_*` do ambiente dos testes, mesmo que o `.env` as tenha.
- **Prisma 7 não roda o `generate` sozinho** no `migrate dev`: depois de cada migration, rodar `npm run db:generate`.

## 25. Quedas nativas na suíte do backend no Windows (2026-11-24)

**Sintoma.** Em rodadas completas do `npm test` em `backend/`, um processo de teste às vezes
termina com o código 0xC0000409 (3221226505), sem mensagem. Com `pool: "threads"` a rodada
inteira morre (o Git Bash mostra a saída 127); com `pool: "forks"` só o arquivo daquele processo
se perde, e o Vitest diz qual foi ("Worker exited unexpectedly ... while running test file").
Já acontecia antes da fase 4 e piorou com o dobro de arquivos.

**O que foi investigado e descartado.**

| Hipótese | Experimento | Resultado |
| --- | --- | --- |
| `bcrypt` (único addon nativo dos testes) | Suíte com o `bcrypt` trocado por uma imitação em JS puro, 4 rodadas | Quedas continuaram (2 a 3 por rodada) |
| Prisma 7 (compilador em WebAssembly) | 30 processos seguidos carregando o Prisma, consultando e saindo | 0 quedas |
| Falta de memória | Relatório de erro fatal do Node e memória virtual da máquina | Nenhum relatório; 6,5 GB de memória virtual livres |
| Um arquivo específico | O menor arquivo que caiu, sozinho, 10 vezes | 0 quedas |
| Criar e encerrar um worker ou processo por arquivo | Suíte sem isolamento (`--no-isolate`), 3 rodadas | 0 quedas (mas há testes que dependem do isolamento, então não serve) |

**O que foi corrigido.** Um caso real e reproduzido: encerrar um worker com um `bcrypt.hash` em
andamento derruba o processo. Os serviços de login geravam o hash fictício na importação, sem
ninguém esperar. Agora ele é gerado no primeiro uso (`src/utils/dummyHash.js`, com teste), e o
servidor o prepara antes de aceitar conexões, para o tempo do primeiro login de um e-mail
inexistente não mudar.

**Causa provável (achada depois, em 2026-11-26).** Um script comum do projeto (fora do Vitest)
abortou ao encerrar com `Assertion failed: !(handle->flags & UV_HANDLE_CLOSING), file
src\win\async.c, line 76`, a asserção do libuv que no Windows sai como 0xC0000409. É um defeito
conhecido do Node no Windows ([nodejs/node#56645](https://github.com/nodejs/node/issues/56645)): ao
encerrar um processo ou worker, uma tarefa atrasada do V8 chama `uv_async_send()` num handle já
fechado. A correção é a nodejs/node#61999, que o Electron já trouxe
([electron#52956](https://releases.electronjs.org/pr/52956)). Não foi confirmado em qual versão do
Node 24 ela entrou (aqui: 24.15.0). Isso explica por que a queda só acontece ao encerrar processos
ou workers e piora com mais arquivos. Não é defeito do código do projeto.

**Decisão.** `pool: "forks"` em `backend/vitest.config.js`. Se um arquivo cair com 0xC0000409, rode
esse arquivo sozinho (`npx vitest run <arquivo>`): um defeito real se repete isolado. Para resolver
de vez: atualizar o Node para uma versão com a nodejs/node#61999 ou usar o Node 22 LTS, e repetir as
rodadas completas (decisão do usuário, porque muda a instalação da máquina).

**Rodar a suíte do backend (2026-11-26).** `npm test` passou a executar
`backend/scripts/run-tests.js`, que chama `vitest run` com os mesmos argumentos e trata essa queda
(código 3221226505; o Vitest nomeia o arquivo). Se a única falha da rodada foi a queda, o script
repete só os arquivos que caíram, um por vez, uma vez cada; se todos passam, sai 0 e imprime o
resumo. Se houve qualquer falha real (teste falhando, erro de carga, erro não tratado além das
quedas) ou se um arquivo cai de novo ou falha ao rodar sozinho, sai com erro e nunca esconde a
falha. `npm run test:raw` roda o `vitest run` puro.

## 26. Máscara nos campos de telefone e de código (2026-11-27)

**Pedido do usuário.** A pessoa digita só os números e o campo põe parênteses, espaço e hífen
sozinho. Telefone "(83) 98808-1231" no Cadastro e no Perfil do site e em Nova consulta do painel;
código do app "123 456" e código de recuperação "ABCDE-FGHJK" em todo `CodeField` do painel (Entrar,
Primeiro acesso, reautenticação e formulários de conta). Colar com ou sem pontuação funciona.

**Decisão.** Máscara própria, sem biblioteca (`utils/inputMask.js`, uma cópia em cada app; a do
painel é a do site mais as duas máscaras de código, e a parte comum é idêntica). Uma máscara diz
quais caracteres são úteis e como formatá-los; o cursor é reposto contando os úteis antes dele, não
pela posição no texto. Backspace ou Delete que tira só um separador apaga o caractere útil vizinho
(senão a tecla parece travada); uma seleção apagada não leva nada além do que foi selecionado. Para
saber quantos caracteres saíram, a máscara guarda o último valor que deixou em cada campo; se o
valor mudou por fora dela (reset do formulário), conta como 1.

**Por que sem biblioteca.** As de máscara (react-input-mask, imask) resolvem o mesmo com mais peso e
uma dependência a manter (CLAUDE.md, seção 4); o caso aqui são três formatos fixos.

**Sem `maxLength` nem `pattern` no `CodeField`.** O valor mostrado tem espaço ou hífen: `pattern`
recusaria "123 456" e `maxLength` cortaria um código colado com pontuação. A máscara já limita o
tamanho, e a validação do envio (Zod) tira os separadores: o painel manda só os 6 dígitos do app; o
código de recuperação vai como "ABCDE-FGHJK", que o servidor normaliza. O backend não mudou: ele já
aceitava o telefone com pontuação.

**Limites conhecidos.** Não testado em celular de verdade (Android com teclado de composição e
Safari do iOS). Em teclados que não informam o tipo da exclusão, o Backspace sobre um separador só
anda o cursor um passo antes de apagar.

## 27. MCP do Supabase configurado; migração do banco adiada (2026-11-29)

**Pedido do usuário.** "Baixe e integre a MCP do Supabase, vamos começar a usá-lo."

**Decisão do usuário (2026-11-29).** Só o MCP agora. O banco continua MySQL com Prisma (CLAUDE.md,
seção 4) e a migração para o Postgres do Supabase vira uma etapa planejada à parte, com o
database-engineer. O dashboard de vendas da mesma data foi feito sobre o Prisma e não depende do
banco escolhido.

**Como ficou.** O servidor MCP oficial (`https://mcp.supabase.com/mcp`, HTTP, login por OAuth) está
em `.mcp.json` com escopo de projeto, adicionado com `claude mcp add`, o comando nativo do Claude
Code. Ele faz o mesmo que o `npx add-mcp` sugerido, sem rodar um pacote de terceiros. O arquivo não
tem segredo: o acesso é autorizado no navegador, pela conta do Supabase de quem usa.

**Cuidados antes de usar com dados reais.** O MCP dá ao agente acesso direto ao projeto do
Supabase:
- Ligar a um projeto de desenvolvimento, nunca ao de produção com dados de pacientes.
- Preferir `?project_ref=<id>` (limita a um projeto) e `&read_only=true` (sem escrita) na URL
  enquanto o uso for consulta.
- Conteúdo lido do banco é dado, não instrução (risco de injeção de prompt por texto gravado por
  pacientes).

**Pendente para a migração.**
- Região do projeto (de preferência `sa-east-1`, São Paulo).
- Contrato do Supabase como operador de dados pessoais (LGPD, CLAUDE.md, seção 9).
- Revisão das consultas cruas (`$queryRaw`) e das travas de agenda (`SELECT ... FOR UPDATE` em
  `READ COMMITTED`) no Postgres.
- Migrations novas, já que as atuais são SQL de MySQL.
- Comparações de texto que hoje dependem da collation `unicode_ci`, que ignora maiúsculas e
  acentos. No Postgres elas passam a distinguir:
  - o nome único do item de estoque;
  - o agrupamento de gastos por categoria do dashboard de vendas ("Material" e "material" viram
    dois grupos).
  
  Decidir entre `citext`, uma coluna normalizada ou normalizar na gravação.

## 28. QA do painel: limite geral maior, recarga sem esqueleto e foco preservado (2026-12-07)

**Origem.** Etapa 5 (QA) do painel ([painel-administrativo.md](painel-administrativo.md), seção
13). O QA manual no navegador achou três problemas que os testes em jsdom não pegavam.

**Limite geral do painel: de 300 para 1000 requisições por 15 min por IP**
(`backend/src/middlewares/rateLimiters.js`). A proprietária e a recepção saem pelo mesmo IP da
clínica e somam no mesmo contador. Cada tela faz de 4 a 5 chamadas e o contador de pedidos consulta
a cada 60 s, então duas pessoas num horário de pico passavam de 300, e o painel inteiro caía com 429
por até 15 min. O `adminApi` só corta enxurrada (cerca de 1 requisição por segundo). Quem segura o
abuso continua igual: falhas de login por IP, primeiro acesso, 120 escritas por hora por pessoa,
registros por fora e os bloqueios no banco (e-mail, códigos errados, reautenticação). Para voltar
atrás basta mudar o número; o teste `staff.limits.test.js` confere o valor padrão. No 429, a tela
agora diz quanto esperar, e o contador de pedidos espera o `Retry-After`. A seção 11.3 da
especificação lista o `adminApi` entre as defesas contra a varredura de contatos pela recepção. A
defesa que conta ali é a janela de 60 dias para trás e 180 para a frente, sem e-mail e sem busca de
pacientes: a janela inteira cabe em poucas chamadas mesmo com 300, então subir para 1000 enfraquece
pouco. A Etapa 6 (security-engineer) confere.

**Recarga sem esqueleto** (`admin/src/hooks/useApiResource.js`). O `reload()` do mesmo pedido
mantém o dado na tela, com `refreshing: true`, até a resposta. Antes, a lista virava esqueleto e o
botão que a pessoa usou sumia do documento, e o foco caía no `<body>`. A troca de pedido (outro
dia, mês ou filtro) continua descartando o dado na mesma renderização: a tela nunca mostra dado de
outro pedido.

**Resgate do foco** (`admin/src/hooks/useRescueFocus.js`). Chamado só depois de uma ação da
pessoa, e só quando a recarga termina. Se o foco se perdeu, vai ao botão que agiu (se ainda existe
e está habilitado) ou ao título da página. Recargas sem ação, como a do contador, não movem o
foco.

**Dock flutuante.** Acima de 700 px, `html` reserva embaixo a altura do dock mais o afastamento
(`--dock-clearance`, em `admin/src/styles/layout.css`). Sem isso, o navegador rolava o controle
focado só até a borda da janela, atrás do dock (WCAG 2.2, 2.4.11).

## 29. Ampliação do painel: permissões, gasto fixo, regiões e anamnese (2026-12-07, planejado)

Especificação em `docs/painel-administrativo.md`, seção 17. Ainda não implementado.

**Permissões por pessoa em lista de permissão, relidas a cada requisição.** Tabela
`staff_permission_grants`, lida na mesma consulta da sessão (`findStaffSession`). O que não está na
tabela está negado, e uma linha fora da lista de liberáveis é ignorada. A proprietária tem conjunto
fixo no código. Alternativas descartadas: guardar a lista na sessão (não valeria na hora) e colunas
booleanas por permissão (cada permissão nova exigiria migration). Salvar pede o código TOTP, como as
outras ações de Equipe, porque liberar cria acesso duradouro, inclusive a dado de saúde.

**Gasto fixo materializado, não calculado na consulta.** Cada mês vira um lançamento comum,
gerado sob demanda pelas leituras do Financeiro e sem duplicar (chave única `(fixed_expense_id,
fixed_month)`; violação tratada como "já existe", sem `INSERT IGNORE`). Calcular na hora exigiria
histórico de valores e mudança em todas as somas e na paginação. A rotina de hora em hora não serve
(não roda nos testes; a virada do mês atrasaria). É a única leitura do painel que grava, e o
resultado é o mesmo quem quer que chame.

**Anamnese cifrada com chave própria e identificador de chave.** AES-256-GCM pelas funções que já
cifram o TOTP (`utils/secretBox.js`), formato `<kid>.v1.<iv>.<cifra>.<tag>`, AAD com os ids da
ficha, da consulta e do modelo e a versão da ficha, `ANAMNESIS_KEY` diferente das outras chaves,
chaveiro por `kid` (chaves antigas só para leitura, guardadas enquanto houver backup cifrado com
elas), verificação na subida (uma ficha de amostra por `kid`; falhando, as rotas da anamnese dão
503) e um script que recifra (`--check` só confere). A ficha inteira (com a cópia das perguntas) fica num `MEDIUMTEXT`,
única exceção nova à lista de tipos portáveis. Cada leitura do conteúdo grava auditoria na mesma
transação; por isso os `GET` da anamnese recusam `Sec-Fetch-Site` diferente de `same-origin`.

**Corpo maior só na anamnese, lido depois da permissão.** As rotas de anamnese aceitam 128 kB
(um modelo de 40 perguntas passa de 10 kB); o `express.json` de 10 kB do painel deixa de valer nesse
prefixo, e o de 128 kB roda depois de `requireStaff` e `requirePermission`.

## 30. Imagem do rosto do agendamento gerada por IA (2026-12-08)

O usuário achou feio o rosto desenhado em traço (item 4.12 de `design-area-do-paciente.md`, versão de
2026-12-07) e mostrou, como referência, uma ilustração semirrealista de banco de imagens. A
referência **não** foi usada como arte nem enviada à ferramenta: só orientou o estilo. O usuário
autorizou gerar uma imagem original no lugar.

| Item               | Registro                                                                  |
| ------------------ | ------------------------------------------------------------------------- |
| Ferramenta         | Geração de imagem do Figma (servidor MCP), num arquivo "Rosto do agendamento" da conta do usuário |
| Modelo informado   | `gpt-image-2.5-flare`                                                     |
| Data               | 2026-12-08                                                                |
| Original           | `frontend/assets-source/rosto/rosto-agendamento.png`, 1024 x 1280, fundo marfim liso `#F7EEDF` |
| Versões do site    | `frontend/src/assets/rosto/rosto-agendamento-{800,560,400}.{avif,webp}`, recorte de 800 x 1040 (cabeça, pescoço e início dos ombros, rosto no eixo), geradas por `frontend/scripts/generate-face-image.py` (de 9 a 38 kB cada) |
| Regiões clicáveis  | `frontend/src/components/FaceMap/faceMapArt.js`, desenhadas à mão sobre o recorte (coordenadas de 800 x 1040) |

Prompt usado:

> Semi-realistic digital illustration, medical-aesthetic chart style, of an original adult woman
> (not resembling any real person) seen perfectly from the front, head and shoulders, face centered
> and fully symmetrical, looking straight at the viewer. Dark brown hair pulled back smoothly with a
> center part, forehead fully visible, both ears partly visible. Calm relaxed expression with a soft
> closed-mouth smile, natural lips, light natural makeup, smooth even warm skin tone, defined
> eyebrows. Bare neck and shoulders down to the collarbones. Soft even studio lighting, gentle
> shading that shows the facial anatomy (forehead, brow area, eye area, cheeks, nose, nasolabial
> folds, lips, chin, jawline, neck). Plain solid warm ivory background (#F7EEDF), nothing else. No
> text, no labels, no lines, no markings, no arrows, no jewelry, no accessories. Clean, elegant,
> polished illustration.

Decisões de implementação:

- **Imagem em vez de traço, regiões em SVG por cima.** A imagem só decora (`alt=""`); o controle é
  a lista de caixas de seleção. As regiões continuam sendo caminhos SVG (clique, estado, rótulo),
  nunca partes da imagem. Se a imagem ou o recorte mudarem, as coordenadas precisam ser refeitas.
- **Recorte de 800 x 1040 e três larguras** (800, 560, 400) em AVIF e WebP, para o rosto de 17 rem
  (até 15 rem em tela larga) em telas de 1x e 2x. A imagem fica abaixo da dobra: `loading="lazy"`,
  `decoding="async"` e `width`/`height` no `<img>`.
- **Qualidade conferida a olho** (AVIF 58, WebP 80): a pele lisa mostra faixas com qualidade menor.
  Não medi o carregamento no site.
- A imagem **não** é de uma pessoa real e o prompt pede isso; a semelhança com alguém não foi
  verificada além de olhar a imagem.

Antes da publicação:

- a clínica precisa aprovar a imagem;
- os termos de uso da ferramenta, quanto a uso comercial, precisam de revisão jurídica;
- é preciso confirmar que a figura não se parece com uma pessoa real;
- a clínica precisa decidir se vai informar que a imagem foi gerada por IA.

## 31. Estoque com quantidade: valor nas rotas do estoque e consumo na conclusão (2026-12-13, planejado)

Especificação em `docs/painel-administrativo.md`, seção 18. Ainda não implementado.

**Valor unitário nas rotas do estoque, só para quem vê dinheiro.** Até aqui, campo de valor só
existia em `/finance/*` e `/settings/services`. O estoque passa a trazer `unitPriceCents`, porque a
tela é uma só (design 7.9.2). Para não abrir brecha, a chave é montada por um mapeador que recebe
a pessoa e só existe para quem tem `finance.view`. Só quem tem `finance.manage` envia valor (os
outros recebem 403). Um canário próprio confere as respostas da recepção. A alternativa, rotas de
valor separadas em `/finance`, exigiria duas chamadas para adicionar um produto, sem atomicidade.

**Consumo dentro da transação que conclui a consulta.** O desconto roda nas duas rotas que levam a
consulta a `COMPLETED`, depois do `UPDATE` condicional do estado, com os produtos travados em
ordem de id. Fica em 0, sem nunca ir para negativo, e registra o que faltou. A chave única
(consulta, produto) impede consumir duas vezes. Reabrir devolve o que cada consumo tirou e apaga o
movimento. Não há fila nem tarefa à parte: a consulta e o estoque mudam juntos, ou nenhum muda.
