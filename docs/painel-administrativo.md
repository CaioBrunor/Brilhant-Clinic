# Painel administrativo (fase 4) — especificação V1

Situação: **revisado pela segurança (etapa 1); aguardando o ajuste final do usuário, que deixou
seguir** (2026-11-24). Nada desta fase foi implementado. Todos os achados da revisão de segurança
do plano foram aceitos pelo agente principal e estão incorporados nas seções afetadas; a seção
11.7 diz onde está cada um.

**Ampliação de 2026-12-07** (permissões por pessoa da recepção, gastos fixos e variáveis, rosto com
preço por região, anamnese e estoque revisado): **seção 17**, implementada em 2026-12-08 (as
pendências estão no começo dela). As seções 1.1, 3.2, 3.3, 6.1, 6.4 e 15 foram ajustadas a ela.

Autor: agente `admin-panel-planner`. Base: `.claude/CLAUDE.md` (seções 3.4 a 3.6, 5, 6, 8, 9,
10 e 17), [requisitos.md](requisitos.md), [arquitetura.md](arquitetura.md),
[banco-de-dados.md](banco-de-dados.md), [seguranca-e-privacidade.md](seguranca-e-privacidade.md) e o
código real de `backend/` e `frontend/` em 2026-11-24.

Convenções deste documento: **P** = proprietária, **R** = recepção. "Ajustável" marca um padrão
escolhido pelo critério mais seguro, que o usuário pode trocar sem refazer o desenho.

---

## 1. Decisões e dúvidas

### 1.1 Decisões do usuário que o plano segue

| Data | Decisão |
| --- | --- |
| 2026-11-16 | Login obrigatório para agendar pelo site. |
| 2026-11-18 | Só existe uma profissional, Brunna Emanuelly, em todos os procedimentos; seg a sex 09–12 e 14–19, sáb 09–13. |
| 2026-11-18 | O pedido do site nasce "solicitado" e a clínica confirma depois. O paciente cancela pelo site até 24 h antes. |
| 2026-11-24 | Preço não é inventado: sem `priceCents`, a tela mostra "a confirmar com a clínica". |
| 2026-11-24 | **Painel fora do site**: app separado, só para a equipe, com endereço e login próprios. O site não tem opção de entrar como administrador nem link para o painel. Aparência profissional. |
| 2026-11-24 | **Dois perfis**: proprietária (Brunna, tudo) e recepção (opções limitadas). Contas da equipe não são contas de paciente. |
| 2026-11-24 | **Recepção pode**: ver agenda e contatos dos pacientes; confirmar ou recusar pedidos do site; marcar compareceu ou faltou (sem valores); bloquear dias e horários; registrar agendamentos feitos por fora, que ficam pendentes até a aprovação da proprietária. Nunca vê dinheiro. |
| 2026-11-24 | **Login do painel**: senha + código TOTP de app autenticador, para os dois perfis. |
| 2026-11-24 | **Ao marcar uma consulta como bem-sucedida**, a proprietária informa o valor recebido; o campo vem preenchido com o `priceCents` do procedimento, se houver (hoje nenhum tem). Pagamento continua fora do sistema. |
| 2026-11-24 | **Só a proprietária vê dinheiro**: receita, gastos, ganhos por fora, lucro, ROI e CAC. A recepção não recebe esses dados nem pela API; vê só os indicadores sem dinheiro (D14, resolvida pelo agente principal a partir do pedido dos indicadores, "intuitivo para quem é da recepção ou para a proprietária"). |
| 2026-11-24 | **Dashboard e financeiro**: consultas que deram certo contam; faltas e cancelamentos saem da contagem. Ganhos e gastos lançados por fora entram no mês. É registro interno, não cobrança. |
| 2026-11-24 | **Indicadores** em três grupos (financeiros, operacionais e comerciais): NPS do paciente, absenteísmo, taxa de retorno, atendimentos por profissional, ROI, giro de estoque e CAC. Cada um é um número grande com uma frase curta em português simples, por mês, com troca de mês e, no máximo, o valor do mês anterior. Sem gráfico nem tela que não foi pedida. "Não deixe complicado; bota só o necessário." Seção 6.2. |
| 2026-11-24 | **Tempo médio de espera**: o usuário desistiu do indicador. Não entra. |
| 2026-12-07 | **Permissões por pessoa**: a proprietária liga e desliga, para cada pessoa da recepção, o que a recepção já faz e a anamnese; dinheiro, equipe, auditoria e configurações nunca. Seção 17.2. |
| 2026-12-07 | **Gastos fixos e variáveis**: o fixo é cadastrado uma vez e entra sozinho todo mês até ser encerrado; totais separados. Seção 17.3. |
| 2026-12-07 | **Rosto com preço por região** no agendamento do site, configurado por procedimento; valor sugerido = soma das regiões. Seção 17.4. |
| 2026-12-07 | **Anamnese** no painel, a partir da consulta, com modelos prontos e personalizados, respostas cifradas e impressão. Seção 17.5. |
| 2026-12-07 | **Estoque revisado** (design 7.9.1): "produto", "Adicionar", "Remover" e "Restaurar", em falta primeiro. Seção 17.6. |
| 2026-12-13 | **Estoque com quantidade** (substitui o estoque mínimo e a D19): nome, valor e quantidade ao adicionar; "Reposto" com a quantidade; desconto automático ao concluir a consulta, pelo que cada procedimento usa; "Acabou" sai. Seção 18. |

### 1.2 Recomendações do agente principal: o que foi adotado

| Recomendação | Situação | Justificativa |
| --- | --- | --- |
| App em `admin/` (Vite, React, React Router, React Hook Form, Lucide, CSS separado) | **Adotada** | Mesma stack do `frontend/`, sem dependência nova além da do QR (seção 2.6). |
| Tokens de marca copiados ou compartilhados | **Cópia do núcleo + teste de igualdade** | Seção 2.5. Compartilhar o arquivo inteiro traria dezenas de tokens do hero e acoplaria os dois builds. |
| Porta 5174 no desenvolvimento, subdomínio em produção, `noindex` | **Adotada** | Seção 2.2. O domínio depende da pendência 15. |
| Instalável? | **Adotada sem service worker** | Manifesto para instalar no celular; nenhum service worker, logo nada autenticado em cache (seção 2.7). |
| Contas da equipe em tabela própria, sem cadastro público; primeira conta por script | **Adotada** | Seção 7. A proprietária convida e desativa a recepção pelo painel; quem define a senha é a própria recepcionista, pelo convite (seção 5.5). |
| Mesmo monólito, rotas `/api/admin/*`, cookie próprio, `ADMIN_ORIGIN`, sessão mais curta | **Adotada, com ajuste no caminho do cookie** | O nome muda (`admin_sid` / `__Host-admin_sid`), mas o caminho fica `/`: o prefixo `__Host-` exige `Path=/` e protege mais (sem `Domain`, nenhum outro subdomínio consegue gravar ou sobrescrever o cookie). A separação entre site e painel em produção vem do host (seção 2.3). |
| TOTP com `node:crypto` (RFC 6238), segredo cifrado (AES-256-GCM), códigos de recuperação só como hash | **Adotada** | Seção 11.2. Viável em ~80 linhas, testável com os vetores da RFC. |
| QR code com biblioteca, mais a chave para digitar | **Adotada, no `admin/`** | Seção 2.6. Também um link `otpauth://`, porque no celular não dá para escanear a própria tela. |
| Estados de falta e de aguardando aprovação; pendente segura o horário | **Adotada, mais o estado `DECLINED`** | Seção 4. Recusar um pedido não é um cancelamento de consulta e não deve inflar a contagem de cancelamentos. |
| Paciente de fora sem conta: só nome e telefone; horário passado | **Adotada** | Seção 5.2. Passado até 60 dias (ajustável). |
| "Compareceu" da recepção vira concluída sem valor | **Adotada** | Aparece para a proprietária em "Consultas sem valor informado". |
| Financeiro com vínculo opcional à consulta; rotas só da proprietária (os indicadores de dinheiro também) | **Adotada, com uma regra mais forte** | **Dinheiro só existe sob `/api/admin/finance/*` e `/api/admin/settings/services`**, para os dois perfis. A agenda não traz valor nem para a proprietária; a tela dela busca o financeiro à parte. Um erro numa resposta da agenda não vaza valor para a recepção. |
| Auditoria das ações da equipe | **Adotada** | Seção 11.4. |
| Paciente vê o novo estado no site | **Adotada** | Seção 10. |
| Notificação de pedido novo no painel; e-mail e WhatsApp depois | **Adotada** | Contador com consulta a cada 60 s, só com a aba visível (seção 9.4). Nada é enviado nem simulado. |
| Painel responsivo e acessível | **Adotada** | Seções 9 e 12.3. |

### 1.3 Dúvidas que dependem do usuário

O plano segue com o padrão indicado; trocar qualquer um deles não muda a estrutura.

| # | Dúvida | Padrão adotado (ajustável) | Recomendação |
| --- | --- | --- | --- |
| D1 | A recepção pode cancelar uma consulta confirmada (paciente desmarcou pelo WhatsApp a menos de 24 h)? | Não: só a proprietária. | Permitir: não envolve dinheiro e evita que a Brunna vire gargalo. |
| D2 | A recepção pode corrigir um "compareceu" ou "faltou" marcado errado? | Não: só a proprietária desfaz. | Manter. A correção pode apagar um valor que a recepção não vê. |
| D3 | Duração da sessão do painel | 4 h no máximo e 30 min sem uso, sem "lembre de mim". | Manter; reavaliar depois de uma semana de uso. |
| D4 | Categorias de ganhos e gastos | Texto livre curto, com sugestão das já usadas. | Manter até a Brunna pedir uma lista fixa. |
| D5 | Agendamento feito por fora pode ser ligado à conta de um paciente do site? | Não: sempre nome e telefone avulsos. | Deixar para a V2. Ligar exige buscar pacientes por nome, o que amplia o acesso da recepção. |
| D6 | Até quando se registra uma consulta que já aconteceu? E até quando à frente? | 60 dias para trás; 180 dias à frente. | Manter. |
| D7 | A proprietária pode registrar consulta fora do horário de atendimento? | Sim, só ela, sem sobrepor outra consulta e respeitando bloqueios. | Manter. |
| D8 | Configurações (duração, preço e ativo dos procedimentos; horário de atendimento) entram agora? | Sim, como última fatia (4C), só da proprietária. | Entrar: o preço real precisa de um lugar para ser cadastrado (pendência 4). O preço cadastrado é **público** no site (decisão de 2026-11-19). |
| D9 | Nome do app instalável e texto da tela de login | "Painel Brilhant Clinic". | Confirmar. |
| D10 | Por quanto tempo guardar o registro de auditoria? | 12 meses, apagados por um script próprio (seção 11.4). | Revisão jurídica (Marco Civil e LGPD, seção 11.6). |
| D11 | O que fazer com quem falta (política de falta, pendência 9)? | Só registrar. O paciente vê "Não compareceu". Nada é bloqueado. | Decidir com a Brunna antes de qualquer regra automática. |
| D12 | Texto ao paciente quando o pedido é recusado | "Não confirmado pela clínica", com orientação para falar pelo WhatsApp. | Confirmar o texto. |
| D13 | A recepção vê o e-mail dos pacientes? | Não: nome e telefone bastam para o atendimento. | Manter (coleta e acesso mínimos). |
| D14 | ~~A recepção vê os indicadores sem dinheiro?~~ | **Resolvida em 2026-11-24** (seção 1.1): a recepção vê só os indicadores sem dinheiro; o grupo Financeiros e o CAC nunca chegam a ela. | — |
| D15 | Pergunta do NPS: onde, até quando e quantas respostas mínimas | Em "Minha agenda", até 30 dias depois de uma consulta realizada, opcional, sem texto livre. A nota do mês só aparece **depois que o mês fecha** e com 5 respostas ou mais; no mês aberto, só "N respostas até agora" (seção 6.2). | Manter. Mostrar o mês aberto permitiria deduzir uma nota pela diferença entre duas consultas à tela. |
| D16 | Critério da taxa de retorno | Dos pacientes atendidos no mês, quantos já tinham sido atendidos antes do mês. | Manter: é o mais simples de explicar e não depende de esperar N dias. |
| D17 | Como reconhecer o mesmo paciente entre consultas (inclusive os de fora, sem conta) | Pelo telefone em E.164. Família que divide o número conta como uma pessoa; quem troca de número conta como novo. | Manter. A alternativa (pedir CPF) coleta dado a mais (LGPD). |
| D18 | Fórmula do ROI | Lucro ÷ gastos do mês, com todos os gastos. | Manter. Separar "investimento" por categoria complica sem ganho para uma clínica deste tamanho. |
| D19 | ~~Estoque: quem registra e o que conta como giro~~ | **Substituída em 2026-12-13** pelo estoque com quantidade (seção 18). O giro continua sendo as reposições do mês. | — |
| D20 | Como marcar o gasto de divulgação (base do CAC) | Caixa "Gasto com divulgação" no lançamento de gasto. | Manter: categoria livre (D4) não é confiável para cálculo. |
| D21 | Gravar o IP nos eventos de entrada da equipe (login aceito, recusas, bloqueio, primeiro acesso, redefinição)? | **Sim**, numa coluna própria da auditoria, só nesses eventos, apagado junto com a auditoria (D10). Nenhum outro log ou tabela guarda IP. | Gravar, mas validar com profissional qualificado (Marco Civil, art. 15, e LGPD) antes da publicação. |
| D22 | Validade do link de primeiro acesso | 12 horas. | Manter: a proprietária gera outro em segundos. |
| D23 | Limites da recepção | Agenda consultável de 60 dias atrás até 180 dias à frente (a proprietária vê tudo); no máximo 20 registros por fora aguardando aprovação por pessoa e 10 registros por hora. | Manter; ampliar só se atrapalhar o trabalho. |

Continuam pendentes, sem mudança: domínio (15), SMTP (16), banco de produção (19), expiração
automática de pedidos (21) e exclusão de dados (22), de [requisitos.md](requisitos.md).

Dúvidas novas da ampliação de 2026-12-07 (anamnese: base legal e prazo, eliminação, cabeçalho da
impressão, retenção das leituras, menores, relatório de impacto, encarregado e incidente, local
dos dados e backups, região do rosto como dado de saúde, papel e PDF, confidencialidade da
recepção e a condição de não usar com paciente real no XAMPP com ngrok) e a aprovação do limite
geral do painel em 1000 requisições por 15 min: D24 a D36, na seção 17.14.

Dúvidas do estoque com quantidade (2026-12-13: reposição como gasto, consumo por região do rosto,
quantidade em fração): D37 a D39, na seção 18.9.

---

## 2. Arquitetura

### 2.1 Visão geral

```text
navegador (site)    https://<domínio>         → frontend/ (estático) + /api/*        → Express
navegador (painel)  https://painel.<domínio>  → admin/   (estático) + /api/admin/* → mesmo Express
                                                                                      → MySQL
```

- **Um backend só** (monólito modular, CLAUDE.md seção 5). As rotas do painel ficam sob
  `/api/admin`, com cadeia de middlewares própria.
- **Sem CORS.** Cada origem chama a API no próprio host, por proxy reverso (produção) ou pelo
  proxy do Vite (desenvolvimento), como o site já faz.
- **Isolamento em dois sentidos**: o proxy do site não encaminha `/api/admin`; o proxy do painel
  só encaminha `/api/admin` (e `/api/health`). A API recusa escrita no painel com `Origin` do site e
  escrita no site com `Origin` do painel.

### 2.2 Origens

| Ambiente | Site | Painel |
| --- | --- | --- |
| Desenvolvimento | `http://localhost:5173` (`APP_ORIGIN`) | `http://localhost:5174` (`ADMIN_ORIGIN`, `strictPort`) |
| Produção | `https://<domínio>` | `https://painel.<domínio>` (sugestão; depende da pendência 15) |

Variáveis novas em `backend/src/config/env.js` e `backend/.env.example`:

| Variável | Regra |
| --- | --- |
| `ADMIN_ORIGIN` | Padrão `http://localhost:5174` fora de produção. **Diferente de `APP_ORIGIN` em todos os ambientes** (a API não inicia se forem iguais). Em produção: obrigatória e com `https://`. O esquema dela decide o `Secure` do cookie (seção 2.3). |
| `ADMIN_TOTP_KEY` | Obrigatória em todos os ambientes. base64url de **exatamente 32 bytes** (AES-256). Precisa ser diferente da `AUTH_HMAC_KEY` (igual, a API não inicia), e trocar uma não invalida a outra. O `.env.example` traz um valor inválido de propósito (a API não inicia até alguém gerar a chave). Os testes usam uma chave fixa definida em `backend/test/setup.js`. Cópia de segurança da chave **separada** da cópia do banco: quem tiver as duas juntas lê os segredos TOTP. Trocar a chave = `admin:reset-access` de todas as contas. |

### 2.3 Cookie e CSRF do painel

| Item | Valor | Por quê |
| --- | --- | --- |
| Nome | `admin_sid` (desenvolvimento), `__Host-admin_sid` (produção) | Nome diferente do `sid` do paciente: em `localhost` os cookies não separam portas. Em produção a API lê **só** `__Host-admin_sid`; um `admin_sid` enviado é ignorado (401). |
| Atributos | `HttpOnly`, `SameSite=Strict`, `Path=/`, sem `Domain`, sem `Max-Age`; `Secure` sempre que `ADMIN_ORIGIN` usa `https://` (produção e teste por túnel) | `Strict` não atrapalha uma SPA: a página abre sem cookie e o `fetch` seguinte, do mesmo site, leva o cookie. Sem `Max-Age`, acaba ao fechar o navegador. |
| CSRF | `Origin` **obrigatório e igual a `ADMIN_ORIGIN`** em `POST`, `PUT`, `PATCH` e `DELETE`: sem `Origin`, com `Origin: null` ou de outra origem, 403 (sem a exceção de `Sec-Fetch-Site` que o site aceita). Reforço: se `Sec-Fetch-Site` vier e for diferente de `same-origin`, 403. Corpo, quando houver, só `application/json` | Site e painel são subdomínios do mesmo domínio, portanto "mesmo site": o `SameSite` **não** separa um do outro. Quem separa é o `Origin` e o cookie `__Host-` preso ao host. **As ações sem corpo** (`confirm`, `decline`, `approve`, `reject`, `withdraw`, `cancel`, `complete`, `no-show`, `reopen`, `logout` e os `DELETE`) **são requisições simples**: não há preflight, e o `requireJson` só barra quando há corpo. Para elas, o `Origin` estrito é a barreira. Sem token anti-CSRF: aprovado pela revisão de segurança com as condições abaixo. |

Condições da revisão para dispensar o token anti-CSRF:

1. Nenhum `GET` altera estado (o contador nem renova a sessão).
2. Teste automatizado de **todas** as rotas que alteram estado com `Origin` do site, sem `Origin`
   e com `Origin: null` (seção 12.1).
3. O proxy do painel repassa o `Origin` sem alterar (sem `changeOrigin` no Vite; na produção,
   conferido na configuração do proxy).
4. Conferido em navegador real (Chrome, Firefox e Safari) que o `fetch` do painel envia `Origin`
   mesmo com `Referrer-Policy: no-referrer` (seção 12.3).

O `verifyOrigin` atual vira uma fábrica: `createVerifyOrigin({ allowedOrigin, allowMissingOrigin,
rejectCrossSiteFetch })`. Site: `APP_ORIGIN`, `allowMissingOrigin: true` (comportamento de hoje).
Painel: `ADMIN_ORIGIN`, `allowMissingOrigin: false`, `rejectCrossSiteFetch: true`.

### 2.4 Montagem no Express

Em `backend/src/app.js`, **antes** da cadeia `/api` atual:

```text
/api/admin → limiters.adminApi → verifyOrigin(ADMIN_ORIGIN, estrito) → requireJson
           → express.json(10kb) → cookieParser → adminRouter → 404 JSON próprio
```

O roteador do painel termina no próprio 404: uma rota inexistente em `/api/admin` nunca cai na
cadeia do paciente. Os cabeçalhos (`helmet`, `no-store`, `X-Request-Id`) continuam globais.

- **Rotas sensíveis a maiúsculas**: `app.set("case sensitive routing", true)` e
  `Router({ caseSensitive: true })` nos roteadores do painel. `/api/Admin`, `/API/ADMIN` e
  `/api/%61dmin` pedidos pelo site dão 404 e nunca chegam ao código do painel (teste na seção
  12.1). As rotas atuais já são minúsculas; nada muda para o site.
- **Produção**: o proxy do painel só encaminha quando o `Host` é o do painel, e só `/api/admin` e
  `/api/health`.
- **`requireStaff`** relê a pessoa no banco **a cada requisição** (junto com a sessão) e recusa
  conta desativada ou sem primeiro acesso concluído. Perfil e estado nunca vêm da sessão nem do
  corpo.

### 2.5 App `admin/` e tokens

```text
admin/
├── index.html          <meta name="robots" content="noindex, nofollow">, camadas @layer, manifesto
├── public/             robots.txt (Disallow: /), manifest.webmanifest, ícones do emblema
├── vite.config.js      porta 5174 (strictPort); proxy só de /api/admin e /api/health, sem changeOrigin
├── package.json        mesmos scripts do frontend: dev, build, preview, lint, test
└── src/
    ├── main.jsx
    ├── routes/         routeConfig.jsx (páginas sob demanda), RequireStaff, RequirePermission
    ├── layouts/        AdminLayout (barra lateral no desktop, barra de abas no celular)
    ├── pages/          uma pasta por tela (seção 9.2)
    ├── components/     componentes do painel (.jsx + .css de mesmo nome)
    ├── contexts/       StaffAuthContext (sessão em memória)
    ├── services/       apiClient.js, adminApi.js (valida o formato de cada resposta)
    ├── hooks/          useApiResource, useOnlineStatus, usePendingCount
    ├── content/        todos os textos do painel
    ├── styles/         tokens.css, base.css, layout.css, index.css
    └── utils/          money.js (centavos ↔ "R$ 1.234,56"), clinicDate.js, permissions.js
```

**Tokens.** `admin/src/styles/tokens.css` traz só o núcleo da marca: as cinco cores do CLAUDE.md,
os tons derivados usados no painel, tipografia, espaçamento, raios, sombras e breakpoints. Os
tokens do hero, do vidro e das animações ficam de fora. Um teste
(`admin/src/styles/tokens.test.js`) lê `frontend/src/styles/tokens.css` e falha se qualquer valor
copiado divergir, para a marca não se separar em silêncio. Alternativas descartadas: importar o
arquivo do `frontend/` por caminho relativo (acopla os builds e traz tudo); pacote compartilhado
ou *workspaces* (muda a estrutura do repositório sem ganho para um arquivo).

O `apiClient` e as funções de data do fuso da clínica são **copiados e adaptados** do `frontend/`
pelo mesmo motivo. São pequenos e têm testes nos dois lados.

### 2.6 Dependências

O painel usa as mesmas versões maiores do `frontend/`: `react`, `react-dom`, `react-router`,
`react-hook-form`, `@hookform/resolvers`, `zod`, `lucide-react`, as fontes `@fontsource-variable/*`
(servidas pelo próprio painel, sem Google Fonts) e, em desenvolvimento, `vite`,
`@vitejs/plugin-react`, `vitest`, `jsdom`, `@testing-library/*` e `oxlint`.

**Única dependência nova: gerador de QR code, só no `admin/`.**

| Item | Conteúdo |
| --- | --- |
| Finalidade | Desenhar o QR do endereço `otpauth://` no primeiro acesso, para configurar o autenticador escaneando a tela do computador. |
| Alternativas | Escrever o codificador de QR (Reed-Solomon, máscaras): sujeito a erro, rejeitado. Só a chave digitada: funciona, mas é a etapa em que mais se erra; ela continua oferecida. Gerar no backend: mesma exposição do segredo e mais uma dependência na API. |
| Escolha | **Preferir um gerador sem dependências transitivas**; `qrcode` só se nenhum servir. O frontend-developer confere licença, data da última versão, tamanho no build e `npm audit`, e registra a escolha em `docs/arquitetura.md`. **Nunca um serviço online** (o segredo sairia do navegador). O QR é exibido como imagem `data:` num `<img>`, sem `dangerouslySetInnerHTML`. Antes de gerar o QR ou o link, o painel confere que o endereço começa com `otpauth://totp/`. |

Nenhuma dependência nova no backend: TOTP, base32 e AES-GCM saem de `node:crypto`.

### 2.7 Instalação, cache e indexação

- **Instalável sem service worker.** `manifest.webmanifest` com `name` "Painel Brilhant Clinic"
  (D9), `display: standalone`, `start_url: /agenda`, ícones do emblema. Android e iOS instalam só
  com o manifesto. Sem service worker: nada fica em cache, e o painel não funciona offline (avisa
  e desabilita as ações).
- **Cache.**
  - **API:** `no-store`, que já existe. Exceção: a foto da equipe
    (`GET /api/admin/staff-photos/:id?v=`) vai com cache `private`, imutável só com a versão certa.
  - **Host do painel:** `index.html`, `tema.js` e `camadas.css` com `no-cache`. Os dois últimos ficam
    em `public/` e não têm hash no nome; com cache longo, uma troca de tema ficaria velha no aparelho.
    Os arquivos com hash vão com cache longo.
  - **Armazenamento no navegador:** nada em `localStorage`, `sessionStorage` ou IndexedDB. A única
    exceção é a preferência de tema, na chave `brilhant-painel-tema` (`light` ou `dark`), que não é
    dado pessoal nem credencial (decisão de 2026-11-30).
- **Cache de voltar e avançar (bfcache).** Ao sair ou ao receber 401, o app limpa o estado em
  memória e **desmonta as telas** antes do `location.replace('/entrar')`, para que o botão
  "voltar" não mostre dados. No `pageshow` com `persisted`, o app esvazia a interface e só então
  reconfere a sessão. O botão "Sair" fica sempre visível (seção 9.1).
- **Indexação.** `noindex` na página, `X-Robots-Tag: noindex` e `robots.txt` com `Disallow: /` no
  host do painel. Nenhum link do site para o painel.
- **Cabeçalhos do host do painel (produção)**: CSP `default-src 'self'; script-src 'self';
  style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none';
  frame-ancestors 'none'; base-uri 'none'; form-action 'self'`, `Referrer-Policy: no-referrer`,
  HSTS, `X-Content-Type-Options: nosniff`, `Permissions-Policy` restritiva (câmera, microfone,
  localização, pagamento e USB desligados), `Cross-Origin-Opener-Policy: same-origin` e
  `Cross-Origin-Resource-Policy: same-origin`.
- **Requisito de hospedagem** (ainda não escolhida): o host do painel precisa enviar esses
  cabeçalhos. Se ele não permitir cabeçalhos personalizados, o próprio Express serve os arquivos
  estáticos do painel com eles. O security-tester confere os cabeçalhos antes de publicar.

---

## 3. Perfis e permissões

### 3.1 Perfis

| Perfil | Quem | Como a conta nasce |
| --- | --- | --- |
| `OWNER` (proprietária) | Brunna Emanuelly. Uma só conta. | Script de linha de comando no servidor (seção 5.5). Não existe rota da API que crie ou promova proprietária. |
| `RECEPTION` (recepção) | Uma ou mais pessoas, nomes informados pela clínica. | Convite feito pela proprietária no painel. |

### 3.2 Regra de verificação

1. Cada rota de `/api/admin` declara **uma permissão** (`requirePermission('<id>')`), conferida
   no servidor **antes** de validar a entrada, para que a recepção não sonde regras de rotas que
   não pode usar.
2. O mapa de permissões fica num arquivo só, `backend/src/modules/staff/staff.permissions.js`.
   Desde 2026-12-07 (seção 17.2), a proprietária tem um conjunto fixo e cada pessoa da recepção
   tem as permissões "sempre" mais as liberadas para ela, relidas do banco a cada requisição. O
   `GET /api/admin/auth/me` devolve a lista **efetiva** da pessoa, e o painel a usa só para
   esconder telas e botões. Esconder um botão nunca é o controle.
3. Regras que dependem do perfil dentro da mesma rota (a consulta por fora nasce confirmada ou
   pendente; `outsideHours` só da proprietária) ficam no service e têm teste próprio.
4. Falta de permissão: **403 `FORBIDDEN`**, sem nenhum dado no corpo.

### 3.3 Matriz

Desde 2026-12-07 (seção 17.2), a coluna R diz se a permissão é **sempre** ligada, **liberável**
por pessoa (com o padrão de quem já existe e de quem for convidado) ou **nunca** liberável. A
proprietária liga e desliga as liberáveis em Equipe → Permissões, com o código do app.

| Ação | Permissão | P | R |
| --- | --- | --- | --- |
| Entrar, sair, trocar a própria senha, gerar novos códigos de recuperação, encerrar as outras sessões | `account.self` | sim | sempre |
| Ver a agenda (consultas e bloqueios) com nome e telefone do paciente | `agenda.view` | sim, sem limite de datas | sempre, de 60 dias atrás a 180 dias à frente (D23) |
| Ver pendências: pedidos do site, aguardando aprovação, consultas sem resultado | `agenda.view` | sim | sempre (mesma janela) |
| Confirmar pedido do site | `requests.review` | sim | liberável (padrão: ligada) |
| Recusar pedido do site | `requests.review` | sim | liberável (padrão: ligada) |
| Registrar consulta feita por fora | `offsite.create` | sim (nasce confirmada) | liberável (padrão: ligada); nasce aguardando aprovação; no máximo 20 pendentes e 10 por hora, D23 |
| Registrar fora do horário de atendimento | `offsite.outsideHours` | sim | nunca |
| Aprovar ou reprovar registro da recepção | `offsite.review` | sim | nunca |
| Retirar registro que ela mesma enviou e ainda está pendente | `offsite.withdraw` | não (reprova) | junto com `offsite.create`; só o próprio (`created_by_staff_id` = a pessoa da sessão, conferido no service) |
| Marcar "compareceu" (realizada, sem valor) | `outcome.mark` | sim | liberável (padrão: ligada) |
| Marcar falta | `outcome.mark` | sim | liberável (padrão: ligada) |
| Desfazer compareceu ou falta (corrigir) | `outcome.reopen` | sim | nunca (D2) |
| Cancelar consulta confirmada, pela clínica | `appointments.cancel` | sim | nunca (D1) |
| Criar e apagar bloqueios de dia ou de período | `blocks.manage` | sim | liberável (padrão: ligada; apagar um bloqueio criado pela proprietária fica marcado na Auditoria) |
| Informar o valor recebido de uma consulta | `finance.manage` | sim | nunca |
| Lançar, editar e apagar ganhos e gastos; cadastrar, editar, encerrar e apagar gastos fixos (17.3) | `finance.manage` | sim | nunca |
| Ver os indicadores financeiros (receita, gastos fixos e variáveis, lucro, ROI, CAC) e os lançamentos | `finance.view` | sim | nunca |
| Ver os indicadores sem dinheiro (operacionais e comerciais, menos o CAC) | `indicators.view` | sim | liberável (padrão: ligada; D14) |
| Adicionar, editar, remover e restaurar produtos do estoque; repor e corrigir a quantidade; ligar produtos aos procedimentos (seção 18; sem valores) | `stock.manage` | sim | liberável (padrão: ligada) |
| Ver e informar o valor unitário dos produtos e o valor do estoque (seção 18) | `finance.view` / `finance.manage` | sim | nunca |
| Ver e imprimir anamneses preenchidas; imprimir modelos em branco (17.5) | `anamnesis.view` | sim | liberável (padrão: desligada) |
| Preencher e editar anamneses (17.5) | `anamnesis.fill` | sim | liberável (padrão: desligada); só com `anamnesis.view` |
| Criar, editar, ocultar e revisar modelos de anamnese (17.5) | `anamnesis.templates` | sim | nunca |
| Convidar recepção, redefinir o acesso, desativar; ligar e desligar as permissões de cada pessoa da recepção (17.2) | `staff.manage` | sim | nunca |
| Ver a auditoria | `audit.view` | sim | nunca |
| Editar duração, preço, regiões do rosto com seus preços (17.4) e ativo dos procedimentos; editar o horário de atendimento | `settings.manage` | sim | nunca |

---

## 4. Estados do agendamento

### 4.1 Estados

Hoje: `REQUESTED`, `CONFIRMED`, `CANCELLED`, `COMPLETED`. Entram **três valores** (migration
aditiva no enum): `PENDING_APPROVAL`, `NO_SHOW` e `DECLINED`.

| Estado | Significado | Segura o horário? | O paciente vê | Indicadores |
| --- | --- | --- | --- | --- |
| `REQUESTED` | Pedido do site, aguardando a clínica | sim | "Solicitado: aguardando confirmação da clínica" | — |
| `PENDING_APPROVAL` | Registrado por fora pela recepção, aguardando a proprietária | **sim** | nunca (não tem paciente com conta) | — |
| `CONFIRMED` | Confirmado | sim | "Confirmado" | depois do horário, "ainda sem resultado" (fora do absenteísmo) |
| `COMPLETED` | Realizada, deu certo | não | "Realizado" | atendimento; base do retorno, dos pacientes novos e do NPS |
| `NO_SHOW` | O paciente não compareceu | não | "Não compareceu" | falta (absenteísmo) |
| `CANCELLED` | Cancelado pelo paciente ou pela clínica (`cancelled_by`) | não | "Cancelado" | cancelamento |
| `DECLINED` | Não aceito: pedido do site recusado ou registro da recepção reprovado | não | "Não confirmado pela clínica" (D12) | não conta em nada: nunca virou consulta |

Confirmar nunca significa pagamento (CLAUDE.md, seção 3.6).

**Duas listas de estados no código**, em vez da `ACTIVE_STATUSES` única de hoje:

- `SLOT_HOLDING_STATUSES = [REQUESTED, PENDING_APPROVAL, CONFIRMED]`: disponibilidade e conflito
  (`availability.repository.loadSchedule` e a transação de reserva).
- `PATIENT_ACTIVE_STATUSES = [REQUESTED, CONFIRMED]`: "próximas" do paciente, limite de 2 ativos,
  `canCancel` e cancelamento pelo paciente.

### 4.2 Transições

"Após o início" = agora ≥ `startsAt`.

| De | Para | Ação | Quem | Condições |
| --- | --- | --- | --- | --- |
| — | `REQUESTED` | `POST /api/appointments` | paciente | Regras da fase 3 (sem mudança) |
| — | `PENDING_APPROVAL` | `POST /api/admin/appointments` | R | Seção 5.2 |
| — | `CONFIRMED` | `POST /api/admin/appointments` | P | Seção 5.2 |
| `REQUESTED` | `CONFIRMED` | `confirm` | P, R | A qualquer momento, inclusive depois do horário (para regularizar quem veio sem confirmação) |
| `REQUESTED` | `DECLINED` | `decline` | P, R | — |
| `REQUESTED` | `CANCELLED` (`PATIENT`) | site | paciente | Até 24 h antes (fase 3) |
| `PENDING_APPROVAL` | `CONFIRMED` | `approve` | P | — |
| `PENDING_APPROVAL` | `DECLINED` | `reject` | P | — |
| `PENDING_APPROVAL` | `CANCELLED` (`CLINIC`) | `withdraw` | R | Só quem registrou (`created_by_staff_id` = a pessoa da sessão; outra pessoa da recepção → 403). Erro de digitação |
| `CONFIRMED` | `CANCELLED` (`PATIENT`) | site | paciente | Até 24 h antes (fase 3) |
| `CONFIRMED` | `CANCELLED` (`CLINIC`) | `cancel` | P (D1) | Antes do início |
| `CONFIRMED` | `COMPLETED` | `complete` | P, R | Após o início. Fica sem valor |
| `CONFIRMED` | `COMPLETED` + valor | `PUT /finance/appointments/:id/income` | P | Após o início. Uma transação |
| `CONFIRMED` | `NO_SHOW` | `no-show` | P, R | Após o início |
| `COMPLETED` | `COMPLETED` | `PUT /finance/appointments/:id/income` | P | Informa ou corrige o valor |
| `COMPLETED`, `NO_SHOW` | `CONFIRMED` | `reopen` | P (D2) | Apaga o lançamento de ganho ligado, na mesma transação |

`CANCELLED` e `DECLINED` são finais. Qualquer outra combinação: **409 `INVALID_TRANSITION`**.

`complete` e `no-show` respondem do mesmo jeito (mesmo código, mesmo corpo) haja ou não um valor
ligado à consulta: nada do que a recepção recebe depende da existência de um lançamento.

**Como corrigir marcação errada**

| Erro | Correção |
| --- | --- |
| Marcou falta, mas o paciente veio (ou o contrário) | P: `reopen` e marca de novo. |
| Valor errado | P: `PUT` do valor de novo. |
| Confirmou um pedido por engano | P: `cancel` (antes do início). |
| Recusou um pedido por engano | Não volta. P registra uma consulta por fora no mesmo horário, se ainda estiver livre. |
| Recepção registrou por fora com dado errado | R: `withdraw` enquanto pendente; P: `reject`. Depois, um registro novo. |

### 4.3 Concorrência das transições

Toda transição é uma atualização condicional: `updateMany({ where: { id, status: <estado
esperado> } })`. Se nenhuma linha mudar, outra pessoa (ou o paciente) mudou antes: **409
`INVALID_TRANSITION`**, e o painel recarrega o item com o aviso "Esta consulta foi atualizada por
outra pessoa." A transição e o registro de auditoria ficam na mesma transação. Repetir uma ação
que já deu certo também dá 409 (não há efeito duplicado).

---

## 5. Regras do painel

### 5.1 Agenda

- Datas no fuso `America/Fortaleza`. A API recebe datas locais `AAAA-MM-DD` e devolve instantes
  ISO em UTC, como na fase 3.
- O painel mostra consultas em **todos** os estados do intervalo e os bloqueios. O paciente é
  `{ type: "ACCOUNT" | "GUEST", name, phone }`. Sem e-mail (D13).
- **Janela da recepção** (D23, contra varredura de contatos): a recepção consulta de 60 dias atrás
  até 180 dias à frente; fora disso, 403. A proprietária não tem limite. Vale para a agenda, as
  pendências e o detalhe.
- O telefone vira link `tel:` e um link de conversa no WhatsApp (`wa.me`), **sem mensagem
  pronta**, montados só a partir do número normalizado em E.164 (nunca do texto digitado). Abrir a
  conversa é ação da pessoa; o sistema não envia nada (CLAUDE.md, seção 3.7).

### 5.2 Consulta registrada por fora

| Regra | Valor |
| --- | --- |
| Paciente | Sempre avulso: `guestName` (1 a 100, sem caracteres de controle) e `guestPhone` (mesma normalização E.164 do cadastro). Nenhum campo clínico, nenhum campo livre (D5). O formulário lembra: "Avise o paciente de que o nome e o telefone ficam registrados para o agendamento" (a clínica informa a finalidade na hora, LGPD art. 9º). |
| Limites da recepção | No máximo **20** registros em `PENDING_APPROVAL` ao mesmo tempo por pessoa (409 `PENDING_LIMIT`) e **10** registros por hora por pessoa (429). Ajustáveis (D23). Contra o abuso de segurar a agenda. |
| Procedimento e profissional | Ativos e ligados entre si. A profissional aparece já escolhida (só existe uma). |
| Horário | Data local + hora local (`HH:MM`, múltiplo de 15 min). O backend converte com `clinicLocalToUtc`: o fuso errado de um aparelho não muda o horário. A duração é a do procedimento. |
| Janela | De 60 dias atrás até 180 dias à frente (D6). Sem a antecedência mínima de 2 h do site. |
| Expediente | Precisa caber num período de atendimento. P pode marcar `outsideHours: true` (D7). R que enviar `outsideHours` recebe 422. |
| Bloqueios | Sempre respeitados, para os dois perfis. Para atender num horário bloqueado, P apaga o bloqueio antes. |
| Conflito | Não pode sobrepor consulta da profissional em `REQUESTED`, `PENDING_APPROVAL`, `CONFIRMED` ou `COMPLETED` (este último importa só no registro de algo passado). `NO_SHOW` não impede: ela pode ter atendido outra pessoa no horário de uma falta. |
| Estado inicial | R: `PENDING_APPROVAL`. P: `CONFIRMED`. |
| Gravação | Mesmo protocolo da fase 3 ([banco-de-dados.md](banco-de-dados.md), 4A.4): transação `READ COMMITTED`, `SELECT ... FOR UPDATE` na linha da profissional, releitura de expediente, bloqueios e consultas, e só então o `INSERT`. Sem paciente com conta, não há trava de paciente. A lógica de sobreposição é a mesma função pura da disponibilidade, sem cópia. |
| Repetição | Se a rede cair depois da gravação, repetir o envio dá 409 `SLOT_UNAVAILABLE` (o horário já é dela). O painel avisa e recarrega a agenda. |
| Consulta que já aconteceu | P registra (nasce `CONFIRMED`) e informa o valor em seguida (`PUT` do valor, que conclui). O painel faz as duas chamadas no mesmo formulário; se a segunda falhar, a consulta aparece em "Consultas sem resultado", e nada se perde. R registra pendente; depois da aprovação, marca o resultado. |

### 5.3 Bloqueios

- Usa a tabela `schedule_blocks` que já existe, com uma coluna nova e nula, `created_by_staff_id`
  (seção 7.1), para a auditoria saber quem criou.
- Entrada: `{ professionalId, fromDate, toDate, startTime?, endTime?, reason? }`. Sem horas: dias
  inteiros de `fromDate` 00:00 até o dia seguinte a `toDate`, 00:00 (no máximo 31 dias). Com horas:
  `fromDate` igual a `toDate` e `startTime < endTime`, múltiplos de 15 min.
- **Bloquear não cancela consultas.** Se houver consultas em estado que segura o horário dentro
  do bloqueio, o bloqueio é criado assim mesmo e a resposta lista essas consultas (`conflicts`),
  para o painel avisar: "Há 2 consultas neste período. Fale com os pacientes." O cancelamento é
  decisão separada (P; D1).
- `reason`: até 200 caracteres, interno, nunca vai ao paciente. O campo avisa: "Uso interno. Não
  escreva dados de saúde."
- Apagar: `DELETE`, P e R, com auditoria. Quando a recepção apaga um bloqueio criado pela
  proprietária, a linha da auditoria traz `blockCreatedByRole: "OWNER"` e aparece assim na tela de
  Auditoria ("A recepção apagou um bloqueio da proprietária"). Editar = apagar e criar.

### 5.4 Pendências e aviso de pedido novo

- `GET /api/admin/appointments/pending-count` devolve `{ requested, pendingApproval,
  awaitingOutcome }`. `awaitingOutcome` = `CONFIRMED` que já terminou e ainda não tem resultado.
- O painel consulta a cada 60 s **só com a aba visível** (Page Visibility API), mostra o número na
  navegação e no título da aba (`(3) Painel Brilhant Clinic`) e anuncia num `aria-live="polite"`
  só quando o número **aumenta**.
- Essa rota **não renova** a sessão (`requireStaff({ touch: false })`), senão a consulta
  automática manteria a sessão viva para sempre e o corte por inatividade não valeria.
- E-mail, WhatsApp e Web Push ficam de fora (fase 6). Nada é simulado.

### 5.5 Contas da equipe

**Primeira conta (proprietária)**, no servidor, uma vez:

```bash
cd backend
npm run admin:create-owner -- --name "Brunna Emanuelly" --email <e-mail-da-proprietaria>
```

- Recusa se já existir proprietária; o banco também garante uma só (coluna `is_owner`, seção 7.2).
  Cria a conta sem senha e sem segundo fator e imprime **uma vez** o link de primeiro acesso:
  `<ADMIN_ORIGIN>/primeiro-acesso#convite=<token>`. O link só é impresso em terminal interativo
  ou com o parâmetro explícito `--print-link` (nunca em log de CI ou de agendador por acidente). O
  token fica no fragmento (`#`), que o navegador não envia ao servidor nem no `Referer`.
- O token tem 32 bytes aleatórios, vale **12 h** (D22) e é de uso único. No banco fica só o
  SHA-256.
- Risco aceito: quem roda o script poderia concluir a conta antes da proprietária. Quem roda já tem
  acesso ao servidor e à chave; por isso, a tela de Equipe e o aviso de entrada mostram quando o
  primeiro acesso foi concluído (abaixo).

**Perda de acesso da proprietária** (celular e códigos de recuperação perdidos):
`npm run admin:reset-access -- --email <e-mail>` mostra o nome e o perfil da conta e pede
confirmação; depois apaga senha, segredo TOTP, códigos de recuperação, sessões e o bloqueio por
códigos errados (seção 11.2) e imprime um novo link de primeiro acesso (mesmas regras de
impressão). Exige acesso ao servidor, que é o nível de confiança certo para isso.

**Recepção**, pelo painel (P, permissão `staff.manage`):

| Ação | Efeito |
| --- | --- |
| Convidar | Nome + e-mail. Cria a conta `RECEPTION` e mostra o link de primeiro acesso **uma vez**, para a proprietária repassar por um canal privado. Ela nunca vê nem escolhe a senha. |
| Redefinir acesso | Apaga senha, TOTP, códigos, sessões e o bloqueio por códigos errados e gera um link novo. Também reativa uma conta desativada. |
| Desativar | Apaga as sessões na hora. A conta fica (a auditoria aponta para ela). |

Essas três ações pedem **reautenticação**: o código TOTP atual da proprietária no corpo
(`reauthCode`). Não há criação de proprietária, troca de perfil nem exclusão de conta pela API.
O `setupUrl` é montado **sempre** a partir de `ADMIN_ORIGIN`, nunca de `Host` ou
`X-Forwarded-Host` (um cabeçalho forjado não desvia o link).

**Convite sequestrado.** Em Equipe, cada conta mostra "Primeiro acesso concluído em <data e
hora>" (registrado na auditoria), com a orientação: "Confirme com a pessoa que foi ela." Se não
foi, a proprietária redefine o acesso.

**Primeiro acesso** (`/primeiro-acesso`, sem sessão):

1. O painel lê o token do fragmento, apaga-o da barra com `history.replaceState` e chama
   `setup/start`, que gera um segredo TOTP **pendente** (cifrado na linha do convite) e devolve
   nome, e-mail, a chave em base32 e o endereço `otpauth://`.
2. A pessoa cria a senha (regras do cadastro de paciente: 10 caracteres a 72 bytes, sem NUL,
   diferente do nome e do e-mail).
3. Configura o autenticador: QR (computador), chave para copiar ou digitar e link "Abrir no app
   autenticador" (`otpauth://`, que nem todo app atende; a chave continua lá).
4. Digita o código de 6 dígitos. `setup/complete` confere contra o segredo pendente e, numa
   transação: grava a senha (bcrypt), ativa o TOTP, **grava em `totp_last_step` o passo que
   casou** (o mesmo código não serve no login logo em seguida), apaga o convite e devolve **10
   códigos de recuperação, mostrados uma vez**. Para seguir, a pessoa marca "Guardei os códigos".
5. Não cria sessão: ela entra pelo login normal. A tela avisa: "Aguarde o próximo código do app
   para entrar."

**Perda de senha ou de celular**: recepção, a proprietária redefine o acesso; proprietária, o
script. Não há recuperação por e-mail no painel (não depende de SMTP e não abre outro caminho de
entrada).

---

## 6. Financeiro, indicadores, nota do paciente e estoque

O financeiro é registro interno da proprietária. Não é cobrança, não fala em "pago", e o paciente
não vê nada disso (CLAUDE.md, seção 3.6).

### 6.1 Lançamentos

| Campo | Regra |
| --- | --- |
| `kind` | `INCOME` (ganho) ou `EXPENSE` (gasto) |
| `amountCents` | Inteiro em centavos, sempre positivo (o tipo dá o sinal). Lançamento manual: 1 a 100.000.000 (R$ 1 milhão). Ganho de consulta: aceita 0 ("sem cobrança", por exemplo um retorno), para diferenciar de "valor ainda não informado". |
| `occurredOn` | Data local `AAAA-MM-DD`. Ganho de consulta: padrão = dia da consulta. |
| `category` | Texto de 1 a 40 caracteres, obrigatório no lançamento manual (D4). O formulário sugere as categorias já usadas (`<datalist>`). Ganho de consulta: sem categoria; o painel mostra "Consulta: <procedimento>". |
| `description` | Opcional, até 140 caracteres. Aviso no campo: "Não escreva dados de saúde nem dados de pacientes." |
| `appointmentId` | Opcional e **único**: no máximo um ganho por consulta. |
| `marketing` | Só em gasto: caixa "Gasto com divulgação (entra no custo por paciente novo)". Padrão desmarcado. Base do CAC (D20). Vale também para o gasto fixo e passa ao lançamento gerado (17.3). |
| `fixedExpense` | Desde 2026-12-07 (17.3): `{ id, dayOfMonth }` no lançamento gerado por um gasto fixo; `null` nos outros. O gerado **não se corrige nem se apaga** (409 `FIXED_EXPENSE_ENTRY`): muda-se o gasto fixo, que vale do mês atual em diante. |

**Gasto fixo e gasto variável (2026-12-07, seção 17.3).** O gasto fixo (aluguel, por exemplo) é
cadastrado uma vez, com valor e dia do mês, e vira um lançamento de gasto em cada mês, do mês de
início até ser encerrado, gerado sem duplicar quando a proprietária abre o Financeiro, Vendas ou
Indicadores. Dia 31 em mês curto cai no último dia. Gasto variável = os lançamentos de gasto de
sempre. Totais, lucro, ROI e CAC incluem os dois e mostram "Gastos fixos" e "Gastos variáveis"
separados.

**Valor da consulta.** `PUT /api/admin/finance/appointments/:id/income` com `{ amountCents,
occurredOn? }`:

- consulta `CONFIRMED` após o início: conclui (`COMPLETED`) e grava o ganho, **numa transação**;
- consulta `COMPLETED`: cria ou atualiza o ganho (idempotente: repetir dá o mesmo resultado);
- outro estado ou antes do início: 409 `INVALID_TRANSITION`.

O valor sugerido vem do `GET` da mesma rota. Desde 2026-12-07 (17.4): `suggestedAmountCents` = a
soma dos preços **copiados no pedido** das regiões do rosto escolhidas que tinham preço; sem região
com preço, o `priceCents` do procedimento; senão `null`. Com `null`, o campo vem vazio, sem texto de
valor provisório.

### 6.2 Indicadores do mês

Uma tela só, **Indicadores** (`/indicadores`), no lugar do "dashboard do mês". Regras de
apresentação, pedidas pelo usuário:

- Período mensal no fuso da clínica, com troca de mês (‹ novembro de 2026 ›). Abre no mês atual.
- Cada indicador é um cartão com **título, número grande e uma frase curta** que diz o que o
  número significa e de onde veio, com os números da conta ("3 faltas em 40 consultas"). Sigla só
  entre parênteses, depois do nome em português.
- Comparação só com o mês anterior, como valor simples ("Em outubro: 38"). Sem seta, sem cor de
  "bom" ou "ruim", sem gráfico.
- Três grupos curtos: **Financeiros** (só a proprietária; para a recepção o grupo não existe na
  tela nem na resposta da API), **Operacionais** e **Comerciais**.
- Quando a conta não dá para fazer (divisão por zero, poucas respostas), o número vira "—" e a
  frase diz por quê. Nunca um zero inventado.
- Uma nota fixa no grupo Comerciais: "Contam só as consultas registradas no sistema." Nos
  primeiros meses todo paciente parece novo, porque o sistema não conhece as consultas de antes
  dele.

Limites do mês: de 00:00 do dia 1 até 00:00 do dia 1 seguinte, no fuso da clínica, convertidos com
`clinicLocalToUtc`. Consultas contam pelo `startsAt`; lançamentos, pelo `occurredOn`; notas do
paciente, pela data da resposta; estoque, pela data do registro. Porcentagens e NPS arredondados
para inteiro; dinheiro em centavos.

**Financeiros** (só a proprietária, `finance.view`)

| Indicador | Cálculo | Frase na tela (exemplo) |
| --- | --- | --- |
| Receita | Soma dos ganhos (`INCOME`) do mês: valores das consultas + ganhos lançados | "Tudo o que entrou no mês: consultas e outros ganhos lançados." Se houver consultas realizadas sem valor: "3 consultas realizadas ainda sem valor: a receita pode estar incompleta." |
| Gastos | Soma dos gastos (`EXPENSE`) do mês | "Tudo o que saiu no mês, pelos gastos lançados." |
| Lucro | Receita − gastos | "Receita menos gastos." Negativo: o número leva o sinal e a frase diz "prejuízo". |
| Retorno sobre os gastos (ROI) | Lucro ÷ gastos, mostrado em reais por R$ 1 (D18) | "Para cada R$ 1 gasto no mês, sobraram R$ 1,50 de lucro (lucro ÷ gastos)." Sem gastos: "—", "Sem gastos lançados no mês." |

**Operacionais** (proprietária e recepção, `indicators.view`, D14)

| Indicador | Cálculo | Frase na tela (exemplo) |
| --- | --- | --- |
| Atendimentos realizados | Consultas `COMPLETED` no mês; total e uma linha por profissional (serve para mais de uma) | "Consultas marcadas como realizadas no mês." Abaixo: "Brunna Emanuelly: 42". |
| Faltas (absenteísmo) | `NO_SHOW` ÷ (`COMPLETED` + `NO_SHOW`) do mês. O denominador são as consultas que deveriam ter acontecido e já têm resultado; ficam fora as canceladas, as recusadas, as pendentes e as confirmadas ainda sem resultado | "3 faltas em 40 consultas que deveriam ter acontecido." Se houver consultas sem resultado: "2 consultas ainda sem resultado não entram na conta." Sem base: "—", "Nenhuma consulta com resultado no mês." |
| Cancelamentos | `CANCELLED` do mês, separados por quem cancelou | "Consultas canceladas no mês: 4 pelo paciente, 1 pela clínica." |
| Giro de estoque | Reposições ("Repor") registradas no mês, no total e por produto, inclusive de produtos removidos depois (guardados) e as antigas, sem quantidade. O consumo automático das consultas não entra (seção 18.4) | "Quantas vezes os produtos do estoque foram repostos no mês." Abaixo, só os produtos repostos: "<produto>: 2 vezes". |

**Comerciais**

| Indicador | Quem vê | Cálculo | Frase na tela (exemplo) |
| --- | --- | --- | --- |
| Recomendação dos pacientes (NPS) | P e R | % de notas 9–10 menos % de notas 0–6, entre as respostas do mês cuja consulta está `COMPLETED`. Vai de −100 a 100. Nota, promotores e detratores **só de meses encerrados** e com **5 respostas ou mais** (D15) | Mês encerrado: "De 12 respostas, 7 dariam nota 9 ou 10 e 2 dariam de 0 a 6. O número é a porcentagem do primeiro grupo menos a do segundo." Mês aberto: "—", "8 respostas até agora. A nota aparece quando o mês terminar." Mês encerrado com menos de 5: "—", "Poucas respostas no mês (3). A nota aparece a partir de 5." |
| Taxa de retorno | P e R | Pacientes que voltaram ÷ pacientes atendidos no mês. "Atendido no mês" = ao menos uma consulta `COMPLETED` no mês; "voltou" = já tinha uma consulta `COMPLETED` antes do dia 1 do mês (D16). Paciente = telefone (seção 6.5) | "14 dos 40 pacientes atendidos no mês já tinham sido atendidos antes." |
| Custo por paciente novo (CAC) | só P (`finance.view`) | Gastos marcados como divulgação no mês ÷ pacientes novos do mês. "Paciente novo" = primeira consulta `COMPLETED` na clínica dentro do mês (atendidos − voltaram) | "R$ 850,00 em divulgação ÷ 10 pacientes novos." Sem paciente novo: "—", "Sem pacientes novos no mês." Sem gasto de divulgação: "Nenhum gasto com divulgação lançado no mês." |

Para a recepção, a tela mostra 6 cartões (Operacionais + NPS e retorno); para a proprietária, 11.
Consultas de um paciente que volta no mesmo mês da primeira vez contam só como "novo" naquele mês:
é a escolha mais simples, e o retorno aparece no mês seguinte em que ele for atendido.

**Por que o NPS só sai com o mês fechado.** Se a nota do mês aberto aparecesse, quem olhasse a
tela antes e depois da consulta de um paciente deduziria a nota dele pela diferença. Com o mês
fechado, o número não muda mais. Risco residual aceito: se as 5 (ou mais) respostas de um mês
caírem na mesma faixa, a faixa de cada uma fica conhecida; e a proprietária, ao reabrir uma
consulta (que tira a nota da conta), poderia comparar os números. Os dois estão na seção 11.3.

**Isolamento do dinheiro nos indicadores.** `GET /indicators` não traz nenhum campo que dependa da
existência de lançamento (nem "consultas sem valor"); isso só existe em `GET /finance/indicators`.
O `priceCents` do procedimento já é público no site; o protegido é o valor recebido, a receita,
os gastos e o que deriva deles.

### 6.3 Nota do paciente (coleta do NPS)

| Regra | Valor |
| --- | --- |
| Onde | Site do paciente, no topo de "Minha agenda" (`/minha-conta`), num cartão só. Nada no painel coleta nota. |
| Quando | Há uma consulta do próprio paciente em `COMPLETED`, realizada nos últimos 30 dias e ainda sem resposta. Aparece a mais recente. |
| Pergunta | "De 0 a 10, quanto você recomendaria a Brilhant Clinic a um amigo ou familiar?", com a referência da consulta ("Consulta de 12/11, <procedimento>"). Texto final revisável pelo content-writer. |
| Resposta | 11 opções (0 a 10) num grupo de rádio, com as pontas escritas: "0 — Não recomendaria" e "10 — Recomendaria com certeza". **Sem campo de texto livre.** |
| Opcional | Botão "Agora não" esconde o cartão até a próxima vez que a página abrir (só em memória; nada em `localStorage`). Aviso: "Resposta opcional. A equipe vê só o resultado geral do mês." (A nota não é anônima no banco: fica ligada à consulta. O aviso não promete anonimato.) |
| Uma por consulta | Não dá para mudar depois. Depois de enviar: "Obrigado pela resposta." |
| Sem conexão | Botão de envio desabilitado, com o aviso de conexão que o site já usa. |
| Pacientes de fora (sem conta) | Não respondem e **não recebem nota inventada**. O NPS conta só respostas reais, e a frase do cartão diz quantas foram. |
| Consulta reaberta pela proprietária | A nota continua guardada, mas só conta no NPS enquanto a consulta estiver `COMPLETED`. |
| Na equipe | Ninguém vê a nota de um paciente: a API do painel só devolve o NPS agregado de **meses encerrados**, e só a partir de 5 respostas; no mês aberto, só a quantidade de respostas. |

### 6.4 Estoque mínimo

> **Substituído em 2026-12-13 pelo estoque com quantidade (seção 18).** O que muda: cada produto
> tem quantidade, unidade e valor unitário (só a proprietária vê e informa); "Reposto" vira
> "Repor" com a quantidade que chegou; "Acabou" e "Desfazer" saem; a quantidade cai sozinha quando
> a consulta de um procedimento que usa o produto é concluída; "Em falta" = quantidade 0. Ficam
> como estão: nome único, "Remover" (apaga ou guarda) e "Restaurar", "Produtos removidos", quem
> usa (`stock.manage`) e o giro (reposições do mês). A tabela abaixo é o histórico da V1.

Só o necessário para o giro, sem quantidade, validade, lote, fornecedor ou valor (D19).

| Regra | Valor |
| --- | --- |
| Itens | Nome de 1 a 80 caracteres, único, digitado pela clínica (o plano não sugere itens). Removido (guardado como inativo: some da lista e dos registros novos, o nome continua reservado e dá para restaurar) ou apagado (só o que nunca teve registro; o nome fica livre). **"Remover"** (`DELETE /stock/items/:id`, com auditoria `stock.item_removed`) decide no servidor entre apagar e guardar. |
| Registros | Dois botões por item: **"Acabou"** e **"Reposto"**, com a data e a hora do servidor. "Acabou" com o item já em falta: 409. "Reposto" é aceito a qualquer momento (repor antes de acabar também conta). |
| Situação mostrada | "Em falta desde 12/11", "Reposto em 05/11" ou "Ainda sem registro" (design 7.9.1). |
| Lista no painel | Vocabulário "produto" em toda a tela. Os produtos em falta primeiro, depois os demais, cada grupo por nome; os removidos numa seção própria, "Produtos removidos", com "Restaurar" (17.6). A API continua devolvendo por nome; a ordem é do painel. |
| Desfazer | "Desfazer" apaga só o **último** registro do item (engano de toque), com auditoria. |
| Quem | Proprietária e recepção (`stock.manage`). |
| Custo | Não fica no estoque. A compra é um gasto lançado pela proprietária no Financeiro. |
| Giro | Reposições registradas no mês (seção 6.2). |

### 6.5 Como o mesmo paciente é reconhecido

Taxa de retorno, pacientes novos e CAC precisam saber se duas consultas são da mesma pessoa,
inclusive as feitas por fora, sem conta (D17).

- **Chave = telefone em E.164**: `users.phone` (o atual) para quem tem conta e `guest_phone`
  para quem não tem. Os dois já são normalizados do mesmo jeito (`utils/phone.js`), então o
  paciente com conta que um dia marcou pelo WhatsApp é reconhecido como a mesma pessoa.
- **Sem coluna nova**: a chave é calculada na consulta, com `COALESCE(users.phone,
  appointments.guest_phone)` sobre as consultas `COMPLETED` até o fim do mês (índice
  `(status, starts_at)`). Uma consulta agregada só, parametrizada, sem N+1. Para o volume de uma
  clínica, basta; se crescer, avalia-se uma coluna calculada.
- **Limites aceitos**: família que divide o telefone conta como uma pessoa (o segundo membro
  parece "retorno"); quem troca de telefone parece novo; consultas de antes do sistema não
  existem. Alternativas descartadas: pedir CPF (dado a mais, LGPD) e nome + telefone (nomes
  digitados de jeitos diferentes separariam a mesma pessoa).
- Nenhuma tela mostra a chave nem lista pacientes por indicador: só os totais.

---

## 7. Modelo de dados

Tudo **aditivo**, numa migration nova em `backend/prisma/migrations/` (nome sugerido
`<data>_fase4_painel`). Nada é apagado nem renomeado. Antes, conferir com `prisma migrate diff`
que o SQL gerado só tem `CREATE TABLE`, `ADD COLUMN` (nula ou com padrão), `ADD INDEX`,
`ADD CONSTRAINT`, o `MODIFY` do enum com os valores novos e o `MODIFY` de `patient_id` para nulo.

### 7.1 Mudanças em `appointments`

| Mudança | Detalhe |
| --- | --- |
| `patient_id` passa a aceitar nulo | A chave estrangeira continua `RESTRICT`. Os 4 estados e as linhas atuais não mudam. |
| `guest_name VARCHAR(100) NULL`, `guest_phone VARCHAR(16) NULL` | Paciente avulso. **Exatamente um** entre `patient_id` e (`guest_name` + `guest_phone`) **na criação**, garantido no service e por teste. **Sem `CHECK` no banco**: ela impediria anonimizar (apagar nome e telefone) no futuro. |
| `anonymized_at DATETIME(3) NULL` | Prevista para a pendência 22 (exclusão e anonimização, com orientação jurídica). Anonimizar uma consulta avulsa apagará `guest_name` e `guest_phone` e gravará esta data; o procedimento em si fica para depois. Os lançamentos continuam apontando para a consulta (`RESTRICT`): a retenção fiscal pode exigir manter o registro, sem dado pessoal. |
| `source ENUM('SITE','OFFSITE') NOT NULL DEFAULT 'SITE'` | As linhas atuais ficam `SITE`. |
| `created_by_staff_id CHAR(36) NULL` | Chave para `staff_users` (`RESTRICT`). Quem registrou por fora. |
| `status`: + `PENDING_APPROVAL`, `NO_SHOW`, `DECLINED` | Valores acrescentados ao fim do enum. |
| Índice `(status, starts_at)` | Atende a lista de pendências e as contas dos indicadores. |
| Índice `(created_by_staff_id, status)` | Conta os registros pendentes de cada pessoa da recepção (limite de 20, seção 5.2). |

**Mudanças em tabelas que já existem (todas aditivas)**

| Tabela | Mudança | Para quê |
| --- | --- | --- |
| `schedule_blocks` | `created_by_staff_id CHAR(36) NULL` (FK `RESTRICT`; nulo nos bloqueios antigos) | Auditoria de quem apagou bloqueio de quem (seção 5.3) |
| `login_attempts` | `scope` (enum `LOGIN`, `RESET_REQUEST`, `STAFF_LOGIN`, `STAFF_REAUTH`, `STAFF_CODE_FAILURES`; padrão `LOGIN`, que as linhas atuais recebem) | Retenção por tipo de contador na limpeza (seção 11.2) |

### 7.2 Tabelas novas

**`staff_users`**

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | `CHAR(36)` PK | UUID |
| `name` | `VARCHAR(100)` | |
| `email` | `VARCHAR(254)` único | Normalizado como o do paciente. Independente de `users`: o mesmo e-mail pode existir nas duas tabelas, com credenciais separadas. |
| `role` | enum `OWNER` / `RECEPTION` | Nunca vem do corpo de uma requisição. |
| `is_owner` | `BOOLEAN` nulo, **único** | `true` só na proprietária, nulo nas demais: o índice único deixa existir uma só (o banco aceita vários nulos). Garante no banco o que o script já confere. |
| `failed_logins_since_last_login` | `INT NOT NULL DEFAULT 0` | Entradas recusadas desta conta desde o último login aceito (seção 11.4). Zera no login aceito, depois de mostrar o número. |
| `password_hash` | `CHAR(60)` nulo | Nulo até o primeiro acesso. |
| `totp_secret_enc` | `VARCHAR(255)` nulo | `v1.<iv>.<cifra>.<tag>` em base64url (AES-256-GCM, AAD = `id`). |
| `totp_enabled_at` | `DATETIME(3)` nulo | |
| `totp_last_step` | `INT` nulo | Último passo de 30 s aceito (contra reuso do código). Cabe em `INT` até muito além do ano 3000. |
| `last_login_at` | `DATETIME(3)` nulo | Mostrado à proprietária em Equipe. |
| `disabled_at` | `DATETIME(3)` nulo | |
| `created_at`, `updated_at` | `DATETIME(3)` | |

Estado derivado: desativada (`disabled_at`), aguardando primeiro acesso (sem senha ou sem TOTP) ou
ativa. "Primeiro acesso concluído em" = `totp_enabled_at`. Só uma proprietária: garantido pelo
script e pelo índice único de `is_owner` (não há rota que crie).

**`staff_sessions`**: igual a `sessions`, sem `remember`: `id`, `staff_user_id` (FK `CASCADE`),
`token_hash CHAR(64)` único, `created_at`, `last_seen_at`, `expires_at`. Índices
`(staff_user_id, created_at)` e `(expires_at)`.

**`staff_setup_tokens`** (convite de primeiro acesso): `staff_user_id` PK e FK (`CASCADE`; um
convite ativo por pessoa), `token_hash CHAR(64)` único (SHA-256), `pending_totp_secret_enc
VARCHAR(255)` nulo, `expires_at`, `created_at`, `created_by_staff_id` nulo (nulo = script).
Índice `(expires_at)`.

**`staff_recovery_codes`**: `id`, `staff_user_id` (FK `CASCADE`), `code_hash CHAR(64)`
(HMAC-SHA256 com chave derivada da `AUTH_HMAC_KEY`), `used_at` nulo, `created_at`. Único
`(staff_user_id, code_hash)`.

**`finance_entries`**: `id`, `kind` (enum `INCOME` / `EXPENSE`), `amount_cents INT`, `occurred_on`
(data local; recomendado `DATE` com `@db.Date`, sempre lido e escrito como `AAAA-MM-DD`, sem fuso;
o database-engineer confirma nos dois servidores e acrescenta `DATE` à lista de tipos portáveis de
[banco-de-dados.md](banco-de-dados.md)), `category VARCHAR(40)` nulo, `description VARCHAR(140)`
nulo, `appointment_id CHAR(36)` nulo e **único** (FK `RESTRICT`), `marketing BOOLEAN NOT NULL
DEFAULT false` (gasto com divulgação; só faz sentido em `EXPENSE`, conferido no service),
`created_by_staff_id` (FK `RESTRICT`), `created_at`, `updated_at`. Índice `(occurred_on)`. Apagar é
exclusão de verdade, registrada na auditoria.

**`appointment_ratings`** (nota do paciente, seção 6.3): `appointment_id CHAR(36)` **PK** e FK
(`RESTRICT`; a PK garante uma nota por consulta), `score TINYINT` (0 a 10, conferido no service e
por teste; `CHECK` só se testado nos dois servidores, como em 7.1), `created_at`. Índice
`(created_at)`. Sem texto livre. O paciente é o da consulta: a nota não repete o `patient_id`.

**`stock_items`**: `id`, `name VARCHAR(80)` único, `active BOOLEAN DEFAULT true`,
`created_by_staff_id` (FK `RESTRICT`), `created_at`, `updated_at`.

**`stock_events`**: `id`, `stock_item_id` (FK `RESTRICT`), `kind` (enum `RAN_OUT` / `RESTOCKED`),
`occurred_at DATETIME(3)` (hora do servidor), `created_by_staff_id` (FK `RESTRICT`). Índices
`(stock_item_id, occurred_at)` (situação e último registro do item) e `(kind, occurred_at)` (giro do
mês).

**`audit_logs`**: `id`, `actor_staff_id` nulo (FK; nulo = script ou tentativa sem autor
identificado), `action VARCHAR(48)` (lista fechada no código), `entity_type VARCHAR(32)`,
`entity_id CHAR(36)` nulo, `details VARCHAR(500)` nulo (JSON validado por um esquema Zod
`.strict()` por ação, seção 11.4), `ip VARCHAR(45)` nulo (só nos eventos de entrada da equipe,
D21), `created_at`. Índices `(created_at)` e `(entity_type, entity_id)`. Sem rota de edição nem de
exclusão. **Permissões no banco de produção**: o usuário da aplicação tem só `INSERT` e `SELECT`
nesta tabela; a limpeza por prazo (D10) roda num script separado, agendado, com usuário de banco
próprio (seção 11.4). No desenvolvimento local, pode ser o mesmo usuário (`brilhant_app`); o
database-engineer documenta os dois casos em [banco-de-dados.md](banco-de-dados.md).

Os limites de tentativas do painel usam a tabela `login_attempts` que já existe, com
identificadores por chave derivada própria e a coluna nova `scope` (seção 11.2). Sem tabela nova
para isso. A limpeza dessa tabela muda (seção 11.2): nunca apaga linha com `locked_until` no
futuro, e a retenção passa a ser por `scope` (24 h ou mais para `STAFF_CODE_FAILURES`).

### 7.3 Consultas e índices

| Consulta | Índice |
| --- | --- |
| Agenda de um intervalo | `appointments (professional_id, starts_at)` (existe) |
| Pendências (`REQUESTED`, `PENDING_APPROVAL`, `CONFIRMED` vencidos) | `appointments (status, starts_at)` (novo) |
| Contagens do mês por estado e por profissional | `appointments (status, starts_at)` |
| Retorno, pacientes novos e CAC (chave por telefone) | `appointments (status, starts_at)` para as `COMPLETED` até o fim do mês + PK de `users` no `LEFT JOIN` |
| Sem valor informado | `COMPLETED` do mês com `LEFT JOIN finance_entries` pelo único `appointment_id` |
| Lançamentos, somas do mês e gastos de divulgação | `finance_entries (occurred_on)` |
| Pendentes de cada pessoa da recepção | `appointments (created_by_staff_id, status)` (novo) |
| NPS do mês | `appointment_ratings (created_at)` + PK de `appointments` (estado) |
| Nota pendente do paciente | `appointments (patient_id, starts_at)` (existe) + PK de `appointment_ratings` |
| Situação do item e giro do mês | `stock_events (stock_item_id, occurred_at)` / `(kind, occurred_at)` |
| Sessão da equipe pelo token | `staff_sessions.token_hash` (único) |
| Auditoria por período / por consulta | `audit_logs (created_at)` / `(entity_type, entity_id)` |

---

## 8. Contrato da API do painel

Base `/api/admin`. Formato igual ao da fase 3: sucesso `{ data }`, erro `{ error: { code,
message, details? } }`, `no-store`, `X-Request-Id`, corpo JSON de até 10 kB, campos extras dão 422
(`.strict()`). Toda rota exige sessão da equipe (401 `UNAUTHENTICATED`), salvo as marcadas
"pública". IDs malformados: 422. Recurso inexistente: 404 `NOT_FOUND`.

**Invariante de dinheiro**: só as rotas de `/finance/*` e de `/settings/services` têm campos de
valor (`amountCents`, `priceCents`, `suggestedAmountCents`, `revenueCents`, `expenseCents`,
`profitCents`, `marketingCents`, `cacCents`, `roiCentsPerReal`). Nenhuma outra resposta, para
nenhum perfil, traz esses campos, nem `GET /indicators`. **Exceção desde 2026-12-13 (seção
18.4)**: `unitPriceCents` aparece nas rotas de `/stock/items*` só para quem tem `finance.view`;
para os demais a chave não existe, e um canário próprio confere. Como isso é garantido:

- Toda resposta sai de um **mapeador explícito** (lista do que entra, em `*.dto.js`), nunca do
  objeto do Prisma espalhado.
- O `select` do Prisma das rotas de agenda e de indicadores **nunca** inclui a relação com
  `finance_entries`.
- Nenhum campo que a recepção recebe depende da existência de um lançamento (não existe
  `hasIncome`, nem "concluída sem valor" para ela); o `allowedActions` da recepção nunca traz
  `reportIncome`.
- Dois testes (seção 12.1): a varredura de chaves e o **teste canário** (um lançamento com um
  valor que não aparece em mais nada, por exemplo 987654 centavos, e todas as rotas percorridas com
  sessão da recepção: o número não pode aparecer em nenhum corpo de resposta).

### 8.1 Formatos

```text
Staff        { id, name, email, role: "OWNER"|"RECEPTION", status: "PENDING_SETUP"|"ACTIVE"|"DISABLED",
               firstAccessCompletedAt, lastLoginAt, failedLoginsSinceLastLogin, codeLocked, createdAt }
Appointment  { id, status, source: "SITE"|"OFFSITE", startsAt, endsAt,
               service: { id, name }, professional: { id, name },
               patient: { type: "ACCOUNT"|"GUEST", name, phone },
               createdAt, createdBy: { id, name } | null,
               allowedActions: [ "confirm"|"decline"|"approve"|"reject"|"withdraw"|"cancel"|
                                 "complete"|"noShow"|"reopen"|"reportIncome" ] }
Block        { id, professionalId, startsAt, endsAt, allDay, reason, createdAt }
FinanceEntry { id, kind, amountCents, occurredOn, category, description, marketing,
               appointment: { id, startsAt, serviceName, patientName } | null, createdAt, updatedAt }
StockItem    { id, name, active, status: "OUT"|"IN_STOCK"|"NO_RECORD",
               lastEvent: { id, kind: "RAN_OUT"|"RESTOCKED", occurredAt } | null }
```

`allowedActions` é calculado no servidor (perfil + estado + relógio) para o painel decidir que
botões mostrar. A rota de cada ação confere tudo de novo. `reportIncome` só existe para a
proprietária, e para ela depende só do estado e do relógio, não de haver lançamento.

### 8.2 Autenticação e conta

| Método e rota | Perfil | Entrada | Sucesso | Erros |
| --- | --- | --- | --- | --- |
| `POST /auth/login` | pública | `{ email, password, code }` (`code`: 6 dígitos ou código de recuperação `XXXXX-XXXXX`) | 200 `{ staff, previousLoginAt, failedLoginsSinceLastLogin, usedRecoveryCode, recoveryCodesRemaining? }` + cookie | 401 `INVALID_CREDENTIALS` "E-mail, senha ou código incorretos." (igual para qualquer fator errado, conta inexistente, desativada ou sem primeiro acesso); 422; 429 `TOO_MANY_ATTEMPTS` + `Retry-After` (bloqueio por e-mail, 5 em 15 min, ou bloqueio da conta por códigos errados, 10 em 24 h; mesma mensagem) / `TOO_MANY_REQUESTS` (IP) |
| `POST /auth/logout` | pública | — | 204, apaga a sessão e limpa o cookie; idempotente | |
| `GET /auth/me` | P, R | — | `{ staff, permissions: [...] }`; `staff.photoVersion` é `string \| null` (nulo = sem foto) | 401 |
| `POST /auth/password` | P, R | `{ currentPassword, newPassword, code }` | 204; apaga as outras sessões | 401 `REAUTH_FAILED`; 422; 429 |
| `POST /auth/recovery-codes` | P, R | `{ code }` | 200 `{ recoveryCodes: [10] }`; os antigos deixam de valer | 401 `REAUTH_FAILED`; 429 |
| `POST /auth/sessions/revoke-others` | P, R | `{ code }` | 204 | 401 `REAUTH_FAILED`; 429 |
| `PUT /auth/photo` | P, R | corpo **binário cru**, `Content-Type` `image/webp` ou `image/jpeg`, até 100 KB (102400 bytes), 256 x 256 | 200 `{ photoVersion }`; a troca substitui a anterior | 401; 403 `FORBIDDEN_ORIGIN`; 413 `PAYLOAD_TOO_LARGE`; 415 `UNSUPPORTED_MEDIA_TYPE`; 422 `INVALID_IMAGE`; 429 |
| `DELETE /auth/photo` | P, R | — | 200 `{ photoVersion: null }`; idempotente | 401; 403 `FORBIDDEN_ORIGIN`; 429 |
| `GET /staff-photos/:staffId` | P, R (ver abaixo) | `?v=<photoVersion>` opcional | 200 com o binário da foto; 304 se o `If-None-Match` bate | 401; 404 |
| `POST /setup/start` | pública | `{ token }` | 200 `{ staff: { name, email }, totp: { secret, otpauthUri } }` (chamar de novo gera outro segredo) | 400 `INVALID_SETUP_TOKEN` (igual para errado, vencido ou usado); 429 |
| `POST /setup/complete` | pública | `{ token, password, code }` | 200 `{ recoveryCodes: [10] }`; sem cookie; grava `totp_last_step` | 400 `INVALID_SETUP_TOKEN`; 400 `INVALID_TOTP_CODE`; 422 (senha); 429 |

`reauthCode` e o `code` das rotas de conta aceitam **só** código do app (TOTP), nunca código de
recuperação. Quem entrou com um código de recuperação não consegue fazer as ações que pedem
reautenticação (Equipe, troca de senha, novos códigos, encerrar outras sessões): precisa do app ou
de uma redefinição de acesso. A tela explica isso.

Código recém-usado (no login ou numa reautenticação anterior) é recusado, porque o passo já foi
consumido. A API devolve o **mesmo** 401 `REAUTH_FAILED` para código errado e para código repetido,
de propósito (`backend/src/modules/staff/staff.service.js`, `withReauthStep`): a resposta não diz se
o código estava certo. Por isso a tela não distingue os dois casos. Junto ao campo fica uma dica
fixa: "Se acabou de entrar, aguarde o próximo código." (`admin/src/content/account.js` e
`admin/src/content/team.js`). Na recusa, o campo mostra "Código incorreto. Tente de novo." (decisão
do agente principal, 2026-12-07, depois do QA).

**Foto de perfil da equipe (2026-11-30).** Cada pessoa envia, troca e remove só a **própria** foto
(o id vem da sessão, nunca do pedido), em "Minha conta"; ela aparece no avatar da barra de topo. O
navegador corta o quadrado central e reduz para **256 x 256** em WebP (ou JPEG, se o navegador não
gerar WebP) com canvas, o que já tira os metadados; o backend **não confia no cliente** e confere o
binário (`backend/src/utils/profileImage.js`, sem biblioteca de imagem):

- a assinatura real bate com o `Content-Type` (JPEG `FF D8 FF`; WebP `RIFF....WEBP`);
- dimensões **exatamente 256 x 256**, lidas do cabeçalho (SOF0/SOF2 no JPEG; `VP8 `, `VP8L` ou
  `VP8X` no WebP), arquivo inteiro e sem bytes depois do fim;
- recusa JPEG com segmento APP1 (Exif ou XMP) ou APP13 (IPTC), em qualquer posição, e WebP com as
  flags de EXIF, XMP ou animação no `VP8X` ou com chunks `EXIF`, `XMP `, `ANIM` e `ANMF`; chunk
  desconhecido também é recusado. Assim nenhuma foto guarda o local onde foi tirada.

Erros, no formato padrão `{ error: { code, message } }`: tipo diferente de WebP ou JPEG, ou sem
tipo, **415** `UNSUPPORTED_MEDIA_TYPE`; corpo acima de 100 KB, **413** `PAYLOAD_TOO_LARGE`; binário
inválido, tamanho diferente de 256 ou metadados, **422** `INVALID_IMAGE`. A ordem é sessão, permissão
e limite de escrita, depois o tipo, depois o corpo. O corpo cru é lido por `express.raw` **só nesta
rota**; o filtro "corpo só JSON" do painel tem esta única exceção (`PUT /auth/photo`).

`GET /staff-photos/:staffId` serve a imagem a quem pode vê-la: a própria pessoa, ou quem tem
`staff.manage` (a proprietária, que a vê na tela Equipe). Para os demais (a recepção pedindo a foto
de outra pessoa), para quem não tem foto e para `staffId` mal formado a resposta é a mesma **404**,
para não revelar contas. Cabeçalhos: `Content-Type` do tipo guardado, `Content-Length`,
`X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; sandbox`,
`Cross-Origin-Resource-Policy: same-origin`, `Content-Disposition: inline`. Cache (só no sucesso,
no lugar do `no-store` global): com `?v=` igual à versão atual,
`private, max-age=31536000, immutable`; sem `v` ou com outra, `private, no-cache` com `ETag` e 304
no `If-None-Match`. Nunca `public`. `photoVersion` são os milissegundos de `staff_photos.updated_at`,
em texto; cada troca grava um valor **maior** que o anterior, mesmo com o relógio parado.

`photoVersion` aparece na pessoa devolvida por `/auth/me`, na lista `GET /staff` e nas respostas de
`POST /staff`, `reset-access` e `disable`. O `/auth/login` **não** a traz (o painel lê a pessoa de
`/auth/me` logo depois). Na lista, as versões vêm
de **uma consulta só** (`where staff_id in`), sem ler a coluna `data`. Desativar a conta apaga a foto
na mesma transação (retenção mínima, `banco-de-dados.md`, 4D.4); redefinir o acesso **não** apaga.
Auditoria: `staff.photo_updated` (`details`: só `mimeType` e `byteSize`) e `staff.photo_removed`
(sem detalhes, só quando havia foto), com a própria pessoa como autora; nunca o conteúdo.

### 8.3 Agenda e consultas

| Método e rota | Permissão | Entrada | Sucesso | Erros |
| --- | --- | --- | --- | --- |
| `GET /appointments` | `agenda.view` | `from`, `to` (`AAAA-MM-DD`, até 31 dias), `status?` (lista separada por vírgula) | `{ timeZone, appointments: [Appointment] }`, por `startsAt` | 422; 403 (R fora da janela de 60 dias atrás a 180 à frente) |
| `GET /appointments/pending` | `agenda.view` | `cursor?` | `{ requested: [...], pendingApproval: [...], awaitingOutcome: [...], nextCursor }`, até 100 por grupo (para R, só dentro da janela) | 422 |
| `GET /appointments/pending-count` | `agenda.view` | — | `{ requested, pendingApproval, awaitingOutcome }`; **não renova a sessão** | |
| `GET /appointments/:id` | `agenda.view` | — | `{ appointment }` | 404; 403 (R fora da janela) |
| `POST /appointments` | `offsite.create` | `{ serviceId, professionalId, date, time, guestName, guestPhone, outsideHours? }` | 201 `{ appointment }` (`PENDING_APPROVAL` para R, `CONFIRMED` para P) | 409 `SLOT_UNAVAILABLE` (sobreposição, bloqueio, fora do expediente); 409 `PENDING_LIMIT` (R com 20 pendentes); 422 (inclui janela, nome com caractere de controle e `outsideHours` enviado pela recepção); 404; 429 (R: 10 por hora) |
| `POST /appointments/:id/confirm` | `requests.review` | — | 200 `{ appointment }` | 409 `INVALID_TRANSITION`; 404 |
| `POST /appointments/:id/decline` | `requests.review` | — | 200 | 409; 404 |
| `POST /appointments/:id/approve` | `offsite.review` | — | 200 | 409; 404 |
| `POST /appointments/:id/reject` | `offsite.review` | — | 200 | 409; 404 |
| `POST /appointments/:id/withdraw` | `offsite.withdraw` | — | 200 | 403 (registro de outra pessoa); 409; 404 |
| `POST /appointments/:id/cancel` | `appointments.cancel` | — | 200 (`cancelledBy: CLINIC`) | 409 `INVALID_TRANSITION` (inclui já começada); 404 |
| `POST /appointments/:id/complete` | `outcome.mark` | — (nunca recebe valor) | 200 (igual com ou sem lançamento ligado) | 409 `OUTCOME_TOO_EARLY`; 409 `INVALID_TRANSITION`; 404 |
| `POST /appointments/:id/no-show` | `outcome.mark` | — | 200 (igual com ou sem lançamento ligado) | 409 `OUTCOME_TOO_EARLY`; 409; 404 |
| `POST /appointments/:id/reopen` | `outcome.reopen` | — | 200 (`CONFIRMED`); o ganho ligado é apagado | 409; 404 |
| `GET /services` | `agenda.view` | — | `{ services: [{ id, name, category, durationMinutes, active }] }` (**sem preço**) | |
| `GET /professionals` | `agenda.view` | — | `{ professionals: [{ id, name }] }` | |

### 8.4 Bloqueios

| Método e rota | Permissão | Entrada | Sucesso | Erros |
| --- | --- | --- | --- | --- |
| `GET /blocks` | `agenda.view` | `from`, `to` (até 62 dias) | `{ blocks: [Block] }` | 422 |
| `POST /blocks` | `blocks.manage` | `{ professionalId, fromDate, toDate, startTime?, endTime?, reason? }` | 201 `{ block, conflicts: [Appointment] }` | 422; 404 |
| `DELETE /blocks/:id` | `blocks.manage` | — | 204 | 404 |

### 8.5 Financeiro (só a proprietária)

| Método e rota | Permissão | Entrada | Sucesso | Erros |
| --- | --- | --- | --- | --- |
| `GET /finance/indicators` | `finance.view` | `month=AAAA-MM` | `{ month, previousMonth, timeZone, current: F, previous: F }`, com `F = { revenueCents, missingIncomeCount, expenseCents, profitCents, roiCentsPerReal \| null, marketingCents, newPatients, cacCents \| null }`. `roiCentsPerReal` = lucro × 100 ÷ gastos, arredondado (150 = "R$ 1,50 por R$ 1"); `null` sem gastos. `cacCents` = divulgação ÷ pacientes novos; `null` sem paciente novo | 422 |
| `GET /finance/dashboard` | `finance.view` | `month=AAAA-MM?` (sem ele, o mês atual da clínica; mês inválido ou futuro: 422) | `{ month, throughDate, totals: { revenueCents, expenseCents, profitCents }, daily: [{ date, revenueCents, expenseCents }], revenueByService: [{ serviceId, name, revenueCents, count }], otherRevenue: { revenueCents, count }, expenseByCategory: [{ category \| null, marketing, expenseCents, count }], months: [{ month, revenueCents, expenseCents, profitCents }], missingIncomeCount }` (regras abaixo) | 422 |
| `GET /finance/entries` | `finance.view` | `month`, `kind?`, `cursor?` | `{ entries: [FinanceEntry], nextCursor }`, 50 por página | 422 |
| `GET /finance/categories` | `finance.view` | — | `{ categories: [texto] }` (para as sugestões) | |
| `POST /finance/entries` | `finance.manage` | `{ kind, amountCents, occurredOn, category, description?, marketing? }` (`marketing: true` só com `EXPENSE`) | 201 `{ entry }` | 422 |
| `PATCH /finance/entries/:id` | `finance.manage` | parcial dos campos acima | 200 `{ entry }` | 422; 404; 409 (ganho de consulta: use a rota abaixo) |
| `DELETE /finance/entries/:id` | `finance.manage` | — | 204 | 404; 409 (ganho de consulta: use `reopen` ou corrija o valor) |
| `GET /finance/appointments/missing-income` | `finance.view` | `month` | `{ appointments: [Appointment] }` | 422 |
| `GET /finance/appointments/:id/income` | `finance.view` | — | `{ appointmentId, entry: FinanceEntry \| null, suggestedAmountCents }` | 404 |
| `PUT /finance/appointments/:id/income` | `finance.manage` | `{ amountCents, occurredOn? }` | 200 `{ appointment, entry }` (conclui se estava `CONFIRMED`) | 409 `INVALID_TRANSITION` / `OUTCOME_TOO_EARLY`; 422; 404 |

**Regras do `GET /finance/dashboard`** (página "Vendas"; só a proprietária, a recepção recebe 403 sem dado, e sem sessão a resposta é 401). Tudo sai dos lançamentos (`finance_entries`) pela data local do lançamento (`occurredOn`), agregado no banco; não há dado de paciente na resposta (nem nome, telefone, e-mail ou id de consulta).

- `totals`: soma dos lançamentos com `occurredOn` no mês; bate com receita, gastos e lucro de `GET /finance/indicators` no mesmo mês. Lucro = receita − gastos e pode ser negativo.
- `throughDate`: hoje (data local da clínica) se `month` é o mês atual; senão, o último dia do mês.
- `daily`: todos os dias do dia 1 até `throughDate`, em ordem crescente, com zeros nos dias sem lançamento. No mês atual, lançamentos datados depois de hoje entram em `totals`, nas listas abaixo e em `months`, mas **não aparecem em `daily`**.
- `revenueByService`: ganhos ligados a uma consulta, agrupados pelo procedimento dela; só valor > 0 (consulta "sem cobrança", valor 0, fica de fora); do maior para o menor (empate: nome em pt-BR). `count` = número de lançamentos.
- `otherRevenue`: ganhos sem consulta ligada ("ganhos por fora"). `revenueByService` + `otherRevenue` = `totals.revenueCents`.
- `expenseByCategory`: gastos agrupados por (`category`, `marketing`), do maior para o menor; `category` nula continua nula (a tela escreve "Sem categoria"). `marketing` é o "Gasto com divulgação", independente da categoria.
- `months`: os 6 meses terminando em `month` (inclusive), em ordem crescente, com zeros nos meses sem lançamento; atravessa a virada de ano.
- `missingIncomeCount`: consultas realizadas (`COMPLETED`) do mês sem valor informado (mesma conta de `/finance/indicators`).
- `month` ausente = mês atual da clínica (America/Fortaleza). Mês fora do formato, parâmetro desconhecido ou mês depois do atual: 422 `VALIDATION_ERROR`.

### 8.6 Indicadores sem dinheiro e estoque (proprietária e recepção)

| Método e rota | Permissão | Entrada | Sucesso | Erros |
| --- | --- | --- | --- | --- |
| `GET /indicators` | `indicators.view` | `month=AAAA-MM` | `{ month, previousMonth, timeZone, current: O, previous: O }` (formato abaixo) | 422 |
| `GET /stock/items` | `stock.manage` | `includeInactive?` | `{ items: [StockItem] }`, por nome | |
| `POST /stock/items` | `stock.manage` | `{ name }` | 201 `{ item }` | 409 `STOCK_ITEM_EXISTS`; 422 |
| `PATCH /stock/items/:id` | `stock.manage` | `{ name?, active? }` | 200 `{ item }` | 409 `STOCK_ITEM_EXISTS`; 422; 404 |
| `DELETE /stock/items/:id` | `stock.manage` | — | 200 `{ outcome: "DELETED", id }` (nunca teve registro: apagado) ou 200 `{ outcome: "ARCHIVED", item }` (tem registro: `active=false`; repetir não muda nada nem audita de novo) | 404 `NOT_FOUND`; 422 |
| `POST /stock/items/:id/events` | `stock.manage` | `{ kind: "RAN_OUT" \| "RESTOCKED" }` | 201 `{ item }` | 409 `STOCK_ALREADY_OUT`; 409 `STOCK_ITEM_INACTIVE`; 404 |
| `DELETE /stock/events/:id` | `stock.manage` | — | 200 `{ item }` | 409 `NOT_LAST_EVENT` (só o último registro do item pode ser desfeito); 404 |

**Estoque a partir de 2026-12-13**: as rotas de estoque desta tabela mudam conforme a seção 18.4.
`POST /stock/items/:id/events` e `DELETE /stock/events/:id` saem; entram `restocks`,
`corrections` e `movements`; o produto ganha quantidade, unidade, usos e, só para quem tem
`finance.view`, o valor unitário.

```text
O = {
  attendances:   { total, byProfessional: [{ professionalId, name, count }] },
  absenteeism:   { noShow, expected, percent | null, withoutOutcome },   // expected = COMPLETED + NO_SHOW
  cancellations: { byPatient, byClinic },
  stockTurnover: { restocks, byItem: [{ itemId, name, restocks }] },
  nps:           { responses, score | null, promoters | null, detractors | null },  // null com menos de 5
  returnRate:    { attendedPatients, returningPatients, percent | null }
}
```

A proprietária chama `GET /indicators` e `GET /finance/indicators` em paralelo; a recepção só o
primeiro. Os dois usam as mesmas funções de cálculo, puras e testadas
(`backend/src/modules/indicators/indicators.calculator.js`), com o mês e o relógio como entrada.

### 8.7 Nota do paciente (API do site, sessão do paciente)

Fica sob `/api`, na cadeia do site (`APP_ORIGIN`), com `requireAuth`. Não existe no painel.

| Método e rota | Entrada | Sucesso | Erros |
| --- | --- | --- | --- |
| `GET /api/ratings/pending` | — | `{ appointment: { id, startsAt, service: { name } } \| null }`: a consulta `COMPLETED` mais recente do paciente, dos últimos 30 dias, sem nota | 401 |
| `POST /api/appointments/:id/rating` | `{ score }` (inteiro de 0 a 10; campos extras dão 422) | 201 `{ rating: { score, createdAt } }` | 404 (inexistente **ou de outra pessoa**); 409 `RATING_NOT_ALLOWED` (não realizada ou fora dos 30 dias); 409 `ALREADY_RATED`; 422; 429 |

Limites: os mesmos dois limitadores de criar e cancelar agendamento (por IP e por paciente). Duas
respostas simultâneas para a mesma consulta: a PK decide, uma recebe 201 e a outra 409.

### 8.8 Equipe, auditoria e configurações (só a proprietária)

| Método e rota | Permissão | Entrada | Sucesso | Erros |
| --- | --- | --- | --- | --- |
| `GET /staff` | `staff.manage` | — | `{ staff: [Staff] }`, com primeiro acesso concluído, último acesso, entradas recusadas desde então, se a conta está bloqueada por códigos errados e `photoVersion` | |
| `POST /staff` | `staff.manage` | `{ name, email, reauthCode }` (sempre `RECEPTION`) | 201 `{ staff, setupUrl, expiresAt }` (o link aparece só nesta resposta) | 401 `REAUTH_FAILED`; 409 `EMAIL_IN_USE`; 422; 429 |
| `POST /staff/:id/reset-access` | `staff.manage` | `{ reauthCode }` | 200 `{ staff, setupUrl, expiresAt }` | 401; 403 (a própria conta ou a proprietária); 404 |
| `POST /staff/:id/disable` | `staff.manage` | `{ reauthCode }` | 200 `{ staff }` | 401; 403; 404 |
| `GET /audit` | `audit.view` | `from`, `to`, `cursor?` | `{ events: [{ id, action, actor: { id, name } \| null, entityType, entityId, details, createdAt }], nextCursor }`, 50 por página | 422 |
| `GET /settings/services` | `settings.manage` | — | `{ services: [{ id, name, category, durationMinutes, priceCents, active }] }` | |
| `PATCH /settings/services/:id` | `settings.manage` | `{ durationMinutes?, priceCents?, active? }` (`priceCents` nulo = a confirmar) | 200 `{ service }` | 422; 404 |
| `GET /settings/working-hours` | `settings.manage` | `professionalId` | `{ periods: [{ weekday, start: "HH:MM", end: "HH:MM" }] }` | 404 |
| `PUT /settings/working-hours` | `settings.manage` | `{ professionalId, periods: [...] }` (troca a semana inteira; sem sobreposição; múltiplos de 15 min) | 200 `{ periods, appointmentsOutsideHours: [Appointment] }` | 422; 404 |

Mudar duração ou horário vale só para os pedidos novos: as consultas gravadas mantêm o `endsAt`
(fase 3). O nome e o `slug` do procedimento não são editáveis no painel: estão ligados aos textos
do site (`frontend/src/content/procedures.js`).

### 8.9 Códigos de erro novos

`FORBIDDEN` (403), `INVALID_TRANSITION` (409), `OUTCOME_TOO_EARLY` (409), `REAUTH_FAILED` (401),
`INVALID_SETUP_TOKEN` (400), `INVALID_TOTP_CODE` (400), `EMAIL_IN_USE` (409, só para a
proprietária em Equipe; nunca em rota pública), `STOCK_ITEM_EXISTS`, `STOCK_ALREADY_OUT`,
`STOCK_ITEM_INACTIVE`, `NOT_LAST_EVENT`, `RATING_NOT_ALLOWED`, `ALREADY_RATED` e `PENDING_LIMIT`
(todos 409). Os demais são os de [arquitetura.md](arquitetura.md).

### 8.10 Limites de taxa

Em memória (zeram ao reiniciar, como os do site):

| Limitador | Chave | Valor |
| --- | --- | --- |
| `adminApi` (geral do painel) | IP | 1000 por 15 min (era 300 até 2026-12-04) |
| `adminLogin` (só falhas) | IP | 10 por 15 min |
| `adminSetup` | IP | 10 por 15 min |
| `adminWrite` (toda rota que altera estado, depois da sessão) | pessoa da equipe | 120 por hora |
| `offsiteCreate` (só recepção) | pessoa da equipe | 10 registros por fora por hora |

**Por que 1000 (2026-12-04, depois do QA manual).** A equipe divide o IP da clínica. Cada tela faz
4 a 5 chamadas e o contador de pedidos consulta a cada 60 s; com 300, duas pessoas em horário de
pico passavam do limite e o painel inteiro caía com 429. Os limites específicos (`adminLogin`,
`adminSetup`, `adminWrite`, `offsiteCreate` e os bloqueios no banco) não mudaram
(`backend/src/middlewares/rateLimiters.js`).

**429 na tela.** Na carga das telas e na conferência de sessão, o painel mostra "Muitos pedidos em
pouco tempo. Tente de novo em N minutos.", com o tempo do `Retry-After` (sem ele, "Tente de novo
mais tarde."). O contador de pedidos espera o `Retry-After` antes de consultar de novo.

No banco (`login_attempts`, sobrevivem ao reinício):

| Contador | Chave | Regra |
| --- | --- | --- |
| Login do painel | HMAC do e-mail (`staff-login`) | 5 falhas em 15 min bloqueiam o e-mail por 15 min, exista a conta ou não (mesmo risco já aceito no site) |
| Códigos errados por conta | HMAC do id da pessoa (`staff-code-failures`) | 10 falhas de segundo fator com a senha certa em 24 h bloqueiam a conta por 24 h; não zera no sucesso; só a redefinição de acesso desbloqueia (seção 11.2) |
| Reautenticação | HMAC do id da pessoa (`staff-reauth`) | 5 falhas em 15 min bloqueiam as ações que pedem `reauthCode` por 15 min |

Fora disso: no máximo 20 registros por fora pendentes por pessoa da recepção (409
`PENDING_LIMIT`, seção 5.2).

---

## 9. App do painel: telas

### 9.1 Navegação

| Destino | Rota | P | R |
| --- | --- | --- | --- |
| Agenda (início) | `/agenda` | sim | sim |
| Pedidos (com contador) | `/pedidos` | sim | sim |
| Nova consulta | `/consultas/nova` | sim | sim |
| Bloqueios | `/bloqueios` | sim | sim |
| Indicadores | `/indicadores` | sim (3 grupos) | sim (sem o grupo Financeiros e sem o CAC) |
| Estoque | `/estoque` | sim | sim |
| Financeiro (lançamentos e consultas sem valor) | `/financeiro` | sim | — |
| Equipe | `/equipe` | sim | — |
| Configurações (procedimentos e horário) | `/configuracoes` | sim | — |
| Auditoria | `/auditoria` | sim | — |
| Minha conta | `/conta` | sim | sim |
| Entrar / Primeiro acesso | `/entrar`, `/primeiro-acesso` | pública | pública |

Desktop (1024 px ou mais): barra lateral. Celular: barra de abas embaixo com 5 itens (Agenda,
Pedidos, Nova, Indicadores, Mais); o resto fica em "Mais". As rotas da proprietária não aparecem para a
recepção; se abertas pelo endereço, mostram "Sem permissão" sem buscar nada na API.

**"Sair" sempre visível**: fica na barra de topo, à vista em todas as telas e larguras, e não no
rodapé da barra lateral (decisão do design, `docs/design-painel-administrativo.md`, navegação). Nunca
fica só dentro de "Mais" (o computador da recepção pode ser compartilhado).

### 9.2 Telas e estados

Estados comuns a todas as telas com dados: **carregando** (esqueleto), **vazio** (texto que diz o
que fazer), **erro** (mensagem + "Tentar novamente"), **sem conexão** (aviso fixo, ações
desabilitadas; nada é enfileirado), **sem permissão** (403 ou rota de outro perfil) e **sessão
encerrada** (401 no meio do uso: o app limpa os dados da memória e desmonta a tela antes de voltar
ao login com "Sua sessão terminou. Entre de novo."; seção 2.7).

**Recarga, foco e dock (correções do QA, 2026-12-07)**, valem para todas as telas:

- **Recarga depois de uma ação**: a lista continua montada durante a recarga, com `aria-busy`. O
  esqueleto aparece só na primeira carga e na troca de dia, mês ou filtro.
- **Foco depois da ação**: se o botão que agiu sumiu (cartão confirmado ou recusado em Pedidos) ou
  ficou desabilitado ("Acabou" no Estoque), o foco vai para o título da página (o `h1` com
  `tabIndex={-1}`). Nunca cai no `<body>`.
- **Folha de formulário**: abre com o foco no campo inicial; num grupo de opções, na opção marcada.
- **Dock flutuante**: acima de 700 px, a página reserva embaixo o espaço do dock, para que nenhum
  controle focado fique escondido atrás dele (WCAG 2.2, critério 2.4.11).
- **Limite de pedidos (429)**: a carga da tela mostra "Muitos pedidos em pouco tempo. Tente de novo
  em N minutos." (seção 8.10).

| Tela | Conteúdo | Estados próprios |
| --- | --- | --- |
| Entrar | E-mail (`autocomplete="username"`), senha (`current-password`), código (`inputmode="numeric"`, `autocomplete="one-time-code"`), link "Usar código de recuperação", texto "Perdeu o acesso? Fale com a proprietária." Logo depois de entrar, um aviso no topo da primeira tela: "Último acesso: <data e hora>." e, se houver, "Desde então, N tentativas de entrada recusadas nesta conta." | 401 genérico; 429 com o tempo de espera; aviso de poucos códigos de recuperação depois de usar um |
| Primeiro acesso | Passos da seção 5.5, com indicador "passo 2 de 4" | Link inválido ou vencido (orienta a pedir outro); códigos mostrados uma vez |
| Agenda | Dia (celular) ou semana (desktop), "Hoje", setas; cada item: hora, paciente, telefone, procedimento, estado (ícone + texto), selo "Por fora"; bloqueios como faixas | Dia fechado; dia sem consultas |
| Detalhe da consulta (folha lateral ou diálogo) | Dados, contato, origem, quem registrou, ações de `allowedActions` com confirmação; P: "Marcar como realizada" pede o valor (sugestão pré-preenchida) | 409 (atualizada por outra pessoa: recarrega); "Marcou errado? Peça à proprietária." para R |
| Pedidos | Três grupos: pedidos do site; aguardando aprovação (P: aprovar/reprovar; R: "Enviados para aprovação", retirar); consultas sem resultado | Cada grupo vazio com texto próprio |
| Nova consulta | Nome, telefone, procedimento, data, hora (passo de 15 min); P: "Fora do horário de atendimento"; R: aviso "Vai para a aprovação da proprietária"; ao lado, a agenda do dia escolhido (mesma rota da agenda) | 409 com o motivo; sucesso leva ao detalhe |
| Bloqueios | Próximos bloqueios; criar dia inteiro (com intervalo de datas) ou período; apagar com confirmação | Aviso de consultas no período (`conflicts`) |
| Indicadores (P, R) | Troca de mês; três grupos com os cartões da seção 6.2 (título, número grande, uma frase, "Em <mês anterior>: X"). R não recebe nem vê o grupo Financeiros nem o CAC | Indicador sem base: "—" com a frase do motivo; NPS com menos de 5 respostas; mês futuro não oferecido |
| Estoque (P, R) | Revisão de 2026-12-07 (design 7.9.1, seção 17.6): frase de uso; "Adicionar produto"; lista com os produtos em falta primeiro, depois os demais, por nome; em cada produto a situação ("Em falta desde 12/11", "Reposto em 05/11", "Ainda sem registro"), "Acabou", "Reposto", "Desfazer" (só o último registro), "Editar nome" e "Remover" (diálogo; apaga o produto sem registro e guarda o que tem); seção "Produtos removidos (N)" com "Restaurar"; busca a partir de 8 produtos | Vazio que ensina o uso (sem nenhum produto) e vazio com só removidos; produto em falta com ícone + texto; aviso final conforme o `outcome` da API |
| Financeiro (P) | Seletor de mês; "Consultas sem valor informado" com "Informar valor"; lançamentos com filtro e incluir/editar/apagar; caixa "Gasto com divulgação" no gasto; rótulo fixo "Registro interno. Não é cobrança." Os totais ficam em Indicadores | Mês sem lançamentos |
| Equipe (P) | Lista com estado, "Primeiro acesso concluído em <data e hora>" (com "Confirme com a pessoa que foi ela"), último acesso, entradas recusadas desde então e "Bloqueada por códigos errados" quando for o caso; convidar; redefinir acesso (também desbloqueia); desativar; cada ação pede o código do autenticador | Link de convite mostrado uma vez, com "Copiar" |
| Configurações (P) | Procedimentos: duração, preço (aviso "aparece no site para os pacientes"), ativo. Horário: editor semanal | Consultas fora do novo horário listadas |
| Auditoria (P) | Lista por período, com ações em texto ("Confirmou pedido", "Marcou falta", "A recepção apagou um bloqueio da proprietária"); recusas de entrada agregadas (uma linha por período entre entradas aceitas) e o bloqueio quando acontece | Período vazio |
| Minha conta | Trocar senha, gerar novos códigos de recuperação, encerrar outras sessões (todas pedem o código do app) | Códigos novos mostrados uma vez; dica fixa junto ao campo do código: "Se acabou de entrar, aguarde o próximo código." (a API não diferencia código errado de repetido, seção 8.2); código recusado: "Código incorreto. Tente de novo."; sem o app: "Peça à proprietária para redefinir seu acesso" |

Dinheiro: entrada aceita "1.234,56", "1234,56" e "1234" (`utils/money.js`, com testes); exibição
com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.

### 9.3 Design

O documento `docs/design-painel-administrativo.md` (ui-ux-designer) define a aparência a partir
dos tokens da marca, com estes requisitos:

- Aparência de ferramenta de trabalho profissional: densidade controlada, hierarquia clara,
  tabelas no desktop e listas de cartões no celular. Nada de herdar o hero, os feixes de luz ou o
  vidro do site; vidro, se houver, só no login.
- O marrom mocha sustenta a identidade; âmbar e champagne como acentos; verde esmeralda para
  confirmado e cinza para indisponível, como no CLAUDE.md. Superfície escolhida pela legibilidade
  em uso longo e na luz do dia (o designer decide e mede o contraste).
- Estado sempre com ícone + texto; contraste AA; foco visível; alvos de 44 px; `prefers-reduced-motion`.
- Componentes: chip de estado, linha/cartão de consulta, faixa de bloqueio, cartão de indicador
  (título, número grande com algarismos tabulares, frase, valor do mês anterior; sem gráfico),
  linha de item de estoque, campo de dinheiro, campo de código de 6 dígitos, diálogo de
  confirmação, folha de detalhe, barra de abas, barra lateral, esqueletos e os estados da seção 9.2.
- No site do paciente: o cartão da pergunta de 0 a 10 (seção 6.3), no mesmo estilo dos cartões de
  "Minha agenda", com as 11 opções que cabem em 320 px (duas linhas, se preciso) e alvos de 44 px.
- Larguras conferidas: 320, 390, 768, 1024 e 1440 px.

---

## 10. Mudanças no site do paciente (`frontend/`)

| Arquivo | Mudança |
| --- | --- |
| `src/content/scheduling.js` | `statusLabels`: `NO_SHOW` "Não compareceu", `DECLINED` "Não confirmado pela clínica" (D12), `PENDING_APPROVAL` "Em análise pela clínica" (só defesa: não chega a paciente). Orientação para `DECLINED`: falar com a clínica pelo WhatsApp para escolher outro horário. O `intro` deixa de dizer que a confirmação é pelo WhatsApp: "A clínica confirma o seu pedido; acompanhe em Minha agenda." |
| `src/components/AppointmentCard/AppointmentCard.jsx` | Ícones para `NO_SHOW` (`UserX`) e `DECLINED` (`CircleSlash`), estado sempre em texto. |
| `src/components/AppointmentCard/AppointmentCard.css` | Estilo dos dois estados (ui-ux-designer). |
| `vite.config.js` | O proxy do site deixa de encaminhar `/api/admin` (chave em expressão regular, por exemplo `'^/api/(?!admin(/\|$))'`): no desenvolvimento os cookies não separam portas, e o site não deve alcançar o painel. |
| `src/components/RatingPrompt/` (novo, `.jsx` e `.css`) | Cartão da pergunta de 0 a 10 (seção 6.3): `fieldset` com `legend`, 11 rádios, "Enviar" e "Agora não", aviso de resposta opcional, agradecimento, erro com `role="alert"`, envio desabilitado sem conexão. Sem campo de texto. |
| `src/pages/Agenda/AgendaPage.jsx` | Mostra o `RatingPrompt` no topo quando `GET /api/ratings/pending` devolve uma consulta. Falha nessa chamada não atrapalha a agenda (o cartão simplesmente não aparece). |
| `src/services/schedulingApi.js` | `fetchPendingRating` e `sendRating`, conferindo o formato da resposta como as outras chamadas. |
| `src/content/scheduling.js` | Textos da pergunta, das pontas da escala, do aviso e do agradecimento. |

O contrato do paciente ganha só as duas rotas da nota (seção 8.7). O `appointment` dele continua
sem valor e sem situação de pagamento (teste no backend). Agendamentos avulsos (`patient_id` nulo) nunca aparecem para
nenhum paciente. Nenhum link, texto ou rota do site menciona o painel.

---

## 11. Segurança e privacidade

### 11.1 Sessão da equipe

| Item | Valor |
| --- | --- |
| Token | 32 bytes aleatórios; no banco, SHA-256 |
| Expiração | 4 h absolutas e 30 min sem uso (D3); sem "lembre de mim" (o campo `remember` é rejeitado com 422) |
| Renovação de `last_seen_at` | No máximo a cada 5 min; nunca pela rota do contador |
| Sessões por pessoa | No máximo 3; a quarta apaga a mais antiga (linha da pessoa travada com `FOR UPDATE`) |
| Login | Token novo e apaga a sessão anterior do cookie (contra fixação) |
| A cada requisição | `requireStaff` relê a pessoa no banco: conta desativada ou sem primeiro acesso concluído → 401 na hora, mesmo com sessão válida. Perfil e estado vêm do banco, nunca da sessão |
| Invalidação | Logout; troca de senha (as outras); desativar e redefinir acesso (todas); script de redefinição (todas) |
| Relógio | Injetado (`now`), como na agenda, para testar as expirações |
| Limpeza | A rotina de hora em hora também apaga sessões da equipe vencidas e convites vencidos. A auditoria **não** é limpa por ela (o usuário da aplicação não tem `DELETE` nessa tabela; seção 11.4) |

### 11.2 Segundo fator (TOTP)

- RFC 6238 sobre RFC 4226: HMAC-SHA1, 6 dígitos, passo de 30 s, tolerância de ±1 passo.
  Segredo de 20 bytes (`randomBytes`), entregue em base32 (RFC 4648, sem preenchimento).
- **Conferência do código**: espaços, tabulação e quebra de linha **nas pontas** são removidos
  antes da conferência (`.trim()` nos validadores do login, da reautenticação e do primeiro
  acesso), para que colar o código funcione. Depois disso o texto precisa casar com `/^\d{6}$/`
  antes de qualquer comparação: espaço no meio, 5 ou 7 dígitos e dígitos de largura total
  continuam recusados. Não muda a segurança: é o mesmo código, no mesmo passo, com o mesmo limite
  de tentativas. Os **três** candidatos (passo atual, anterior e seguinte) são sempre calculados e comparados com
  `timingSafeEqual`, sem sair na primeira correspondência; para conta inexistente ou sem segundo
  fator, o mesmo cálculo roda sobre um segredo fictício. Assim o tempo não revela nada.
- **Sem reuso**: aceita só passo maior que `totp_last_step`, com atualização condicional
  (`UPDATE ... WHERE totp_last_step IS NULL OR totp_last_step < ?`); de dois logins paralelos com o
  mesmo código, só um passa. `totp_last_step` **só avança quando senha e código estão certos**, e
  o valor gravado é o passo que casou (não o atual). O primeiro acesso também grava o passo.
- **Segredo cifrado**: AES-256-GCM com `ADMIN_TOTP_KEY`, IV de 12 bytes aleatório por cifragem, AAD
  = id da pessoa (o segredo cifrado de uma conta não funciona se copiado para outra). Na leitura,
  `createDecipheriv` com `authTagLength: 16`, e o formato é recusado se o IV não tiver 12 bytes ou
  a tag não tiver 16. Formato com versão (`v1.`). O segredo só aparece em claro no primeiro
  acesso. **Trocar a chave** = `admin:reset-access` de todas as contas; a cópia de segurança da
  chave fica separada da do banco (seção 2.2).
- **Bloqueio por códigos errados (força bruta lenta)**: contador por conta em `login_attempts`
  (`scope` `STAFF_CODE_FAILURES`), identificador = HMAC do id da pessoa com a chave derivada
  `brilhant-clinic:staff-code-failures:v1`. O login **consulta** o bloqueio antes de conferir a
  senha (bloqueada → 429, mesma mensagem dos outros bloqueios) e **incrementa** só quando a senha
  está certa e o segundo fator (TOTP ou código de recuperação) está errado. 10 falhas em 24 h
  bloqueiam a conta por 24 h. **Não zera no sucesso.** Só a redefinição de acesso desbloqueia
  (painel para a recepção, script para a proprietária). O bloqueio por e-mail (5 em 15 min)
  continua.
- **Limpeza de `login_attempts`** (correção em `deleteStaleLoginAttempts`,
  `backend/src/modules/auth/auth.repository.js`): nunca apaga linha com `locked_until` no futuro, e
  a retenção é por `scope`: 1 h depois da última atividade para os contadores de hoje (site, login
  e reautenticação do painel) e 25 h para `STAFF_CODE_FAILURES`. Sem essa correção, a limpeza de
  hora em hora apagaria o bloqueio de 24 h. As outras regras de [seguranca-e-privacidade.md](seguranca-e-privacidade.md)
  continuam valendo para o site.
- **Códigos de recuperação**: 10 por pessoa, 10 caracteres de um alfabeto sem símbolos ambíguos
  (~50 bits), mostrados como `XXXXX-XXXXX`, normalizados antes do hash. No banco, HMAC-SHA256 com
  chave derivada da `AUTH_HMAC_KEY` (`brilhant-clinic:staff-recovery-code:v1`). Uso único por
  atualização condicional (`used_at IS NULL`). Gerar novos apaga os antigos.
- **Login**: conta a tentativa antes de conferir (identificador = HMAC do e-mail com a chave
  derivada `brilhant-clinic:staff-login:v1`, separada da do paciente), bcrypt contra hash fictício
  quando a conta não serve, confere senha e código, e responde o mesmo 401 para qualquer falha.
  Nunca diz qual fator errou.
- **Reautenticação** (`reauthCode`) nas ações de Equipe, troca de senha, novos códigos e "encerrar
  outras sessões": **só** código TOTP atual (nunca código de recuperação), com a mesma regra de
  reuso e limite próprio. Quem entrou com código de recuperação não reautentica (seção 8.2).
- **Comparações** em tempo constante (`timingSafeEqual`).
- **Implementação**: `backend/src/utils/totp.js` e `backend/src/utils/secretBox.js`, funções puras
  testadas com os vetores do apêndice B da RFC 6238 (SHA-1).

### 11.3 Ameaças que o desenho trata

| Ameaça | Controle |
| --- | --- |
| Senha da recepção vazada | Segundo fator; sessão curta; proprietária desativa na hora; auditoria de logins; aviso de recusas ao entrar |
| Força bruta da senha ou do código | Limite por e-mail no banco e por IP; resposta única; o código só serve com a senha |
| Força bruta lenta do código, com a senha já conhecida | Bloqueio da conta: 10 falhas de segundo fator em 24 h → 24 h, sem zerar no sucesso, desbloqueio só por redefinição de acesso (decisão A) |
| Sessão roubada usada para ações graves | Reautenticação com TOTP nas ações de conta e equipe |
| Página do site forjando ação no painel | `Origin` estrito em toda rota que altera estado (inclusive as sem corpo, que são requisições simples); `Sec-Fetch-Site` diferente de `same-origin` recusado; cookie `__Host-` e `SameSite=Strict`; proxy do site sem `/api/admin`; rotas sensíveis a maiúsculas |
| Subdomínio irmão gravando cookie | Prefixo `__Host-` (sem `Domain`) |
| Recepção chegando ao dinheiro | Permissão por rota antes da validação; dinheiro só em rotas da proprietária; mapeadores explícitos; nenhum campo que dependa de haver lançamento; varredura de chaves e teste canário |
| Abuso da agenda pela recepção (segurar horários com registros falsos) | 20 pendentes e 10 registros por hora por pessoa; `adminWrite`; retirar só o próprio registro; auditoria de tudo, inclusive bloqueio da proprietária apagado |
| Varredura de contatos pela recepção | Janela de 60 dias atrás a 180 à frente; sem e-mail; sem busca de pacientes; `adminApi` por IP |
| Atribuição em massa (`role`, `status`, valor) | Esquemas `.strict()` por rota; perfil e estado nunca vêm do corpo |
| Corrida entre pessoas | Atualizações condicionais; trava da profissional na gravação |
| Convite interceptado ou sequestrado | Token no fragmento; uso único; 12 h; `no-referrer`; link montado só com `ADMIN_ORIGIN`; "Primeiro acesso concluído em" na Equipe, para a proprietária confirmar com a pessoa; a proprietária gera outro |
| XSS por campos livres (nome avulso, motivo, descrição, categoria) | React escapa; sem `dangerouslySetInnerHTML`; CSP do host do painel |
| Clickjacking | `frame-ancestors 'none'` |
| Cabeçalhos de segurança ausentes por limitação da hospedagem | Requisito de hospedagem (seção 2.7); se o host não permitir, o Express serve os estáticos; o security-tester confere antes de publicar |
| Dados na tela depois de sair (cache de voltar e avançar) | Estado limpo e telas desmontadas antes de ir ao login; `pageshow` esvazia a interface antes de reconferir; "Sair" sempre visível |
| Nota de um paciente deduzida pela equipe | API do painel só com NPS agregado de meses encerrados; nada com menos de 5 respostas; nenhuma lista de notas |
| Nota deduzida pela diferença entre duas consultas à tela | Só meses encerrados. **Risco residual aceito**: 5 respostas na mesma faixa revelam a faixa; a proprietária, ao reabrir uma consulta, pode comparar o número |
| Oráculo de tempo pela gravação da auditoria (conta existe ou não) | Recusas gravadas depois da resposta (`createBackgroundTasks`); uma linha agregada, não uma por tentativa |
| Paciente avaliando consulta de outra pessoa ou várias vezes | Nota só da própria consulta (404 para a dos outros); PK por consulta; limite por paciente |
| Dado autenticado em cache | Sem service worker; `no-store`; nada no armazenamento do navegador |

Pontos que estavam em aberto, decididos na revisão de segurança (2026-11-24):

- **Decisão A, força bruta lenta do código**: bloqueio da conta descrito na seção 11.2. Quem
  consegue disparar esse bloqueio já sabe a senha; o efeito colateral (a pessoa fica fora até a
  redefinição) é aceito, porque o próprio bloqueio é o sinal de que a senha vazou.
- **Decisão B, aviso de tentativas**: ao entrar, a pessoa vê "Último acesso: <data e hora>" e
  "Desde então, N tentativas de entrada recusadas nesta conta"; a proprietária vê o estado da
  recepção em Equipe (seção 9.2). O bloqueio por e-mail de 5 falhas em 15 min continua (mesmo risco
  já aceito no site: terceiros podem bloquear um e-mail por 15 min).

### 11.4 Auditoria

- Uma linha por ação da equipe, **na mesma transação** da ação. Ações: login aceito, recusas de
  entrada (agregadas, abaixo), bloqueio por tentativas (por e-mail ou por códigos errados), código
  de recuperação usado,
  primeiro acesso concluído, convite, redefinição, desativação, troca de senha, novos códigos,
  sessões encerradas, foto de perfil trocada ou removida (só tipo e tamanho), conta criada ou redefinida pelo script; confirmar, recusar, aprovar,
  reprovar, retirar, cancelar, concluir, falta, reabrir, consulta por fora criada; bloqueio criado
  e apagado; lançamento criado, editado e apagado; valor de consulta informado; procedimento e
  horário alterados; item de estoque criado ou alterado; registro de estoque feito e desfeito. A
  nota do paciente não entra na auditoria: não é ação da equipe, e registrá-la ali ligaria a nota
  à pessoa numa tela da proprietária.
- **Recusas de entrada** (só quando o e-mail é de uma conta da equipe): gravadas **depois da
  resposta**, por `createBackgroundTasks` (`backend/src/utils/background.js`), para que o tempo
  de resposta não revele se a conta existe. Não há uma linha por tentativa: cada recusa só soma 1
  em `staff_users.failed_logins_since_last_login`; a auditoria recebe **a linha da transição para
  bloqueio** e, no login aceito seguinte, **uma linha agregada** com a quantidade de recusas desde
  a entrada anterior (o mesmo número que a pessoa vê ao entrar). A contagem fica numa coluna, e não
  em linhas de auditoria somadas, porque a tabela só aceita `INSERT`: a linha agregada é escrita uma
  vez, já com o total.
- `details` validado por um **esquema Zod `.strict()` por ação** (uma chave fora da lista faz a
  gravação falhar no teste): estados `from`/`to`, `source`, `kind`, `amountCents`, `occurredOn`,
  `blockCreatedByRole`, `count`, campos alterados (nomes, não valores pessoais). **Nunca** nome,
  telefone, e-mail, motivo, descrição, senha, código ou token.
- **IP** (D21): só na coluna `ip`, só nos eventos de entrada da equipe (login aceito, recusas
  agregadas, bloqueio, primeiro acesso, redefinição), apagado junto com a auditoria. Nunca em
  `details` nem nos logs.
- Só a proprietária lê. Sem rota de edição ou exclusão.
- **Imutabilidade e retenção**: no banco de produção, o usuário da aplicação tem só `INSERT` e
  `SELECT` em `audit_logs`. A retenção (D10) roda num script separado
  (`backend/scripts/audit-retention.js`, `npm run admin:audit-retention`), agendado na hospedagem
  (cron ou equivalente), com usuário de banco próprio que pode apagar linhas vencidas
  (`AUDIT_RETENTION_DATABASE_URL`). No desenvolvimento local, pode ser o mesmo usuário
  (`brilhant_app`) e a mesma URL; isso fica documentado em `docs/banco-de-dados.md` e no
  `.env.example`.

### 11.5 Logs

- O `requestLogger` registra o id opaco da pessoa da equipe (`staffId`), como faz com `userId`.
- Nunca entram em log: corpo, cookie, nome, telefone, e-mail, valores, categoria, descrição,
  segredo TOTP, código, convite ou IP (o IP só existe na coluna da auditoria, D21). O script imprime
  o link de convite só em terminal interativo ou com `--print-link` (é a finalidade dele), e não o
  grava em arquivo.

### 11.6 LGPD

- **Acesso por função**: a recepção vê só nome e telefone de quem tem consulta, nunca e-mail nem
  dinheiro, e só de 60 dias atrás a 180 dias à frente (D23); o histórico financeiro e a auditoria
  são da proprietária.
- **Coleta mínima do paciente avulso**: nome e telefone, sem campo clínico. Nome sem caracteres de
  controle; `tel:` e `wa.me` montados só do número normalizado. A clínica informa a finalidade na
  hora do contato (art. 9º), e o formulário lembra disso (seção 5.2). Os campos livres (motivo do
  bloqueio, descrição e categoria) avisam para não escrever dado de saúde nem de paciente.
- **Retenção** (rascunho, para revisão jurídica): dados avulsos seguem a retenção das consultas
  (pendência 22), com `anonymized_at` previsto e sem `CHECK` que impeça anonimizar; lançamentos
  financeiros, pelo prazo fiscal que o contador da clínica indicar (não inventado aqui), podendo
  ficar sem dado pessoal depois que a consulta for anonimizada (a referência é `RESTRICT`);
  auditoria, IP dos eventos de entrada e sessões da equipe, 12 meses e até o vencimento (D10, D21;
  o Marco Civil, art. 15, pode exigir guarda de registros de acesso).
- **Equipe**: a recepção trata dados de pacientes em nome da clínica. O termo de confidencialidade
  e o procedimento de desligamento (desativar a conta no mesmo dia) ficam com a clínica, fora do
  sistema. As contas da equipe guardam nome, e-mail e dados técnicos de acesso.
- **Nota do paciente (NPS)**: opcional, sem texto livre, ligada à consulta (para valer uma por
  consulta), portanto **não anônima no banco**; o aviso ao paciente diz só "a equipe vê só o
  resultado geral do mês". A equipe vê o agregado de meses encerrados, com 5 respostas ou mais.
  Base provável: legítimo interesse na melhoria do serviço (a validar). Satisfação não é dado de
  saúde, mas fica junto da consulta e segue a retenção dela (pendência 22).
- **Telefone como chave de paciente**: usado só dentro da conta dos indicadores, sem gravar coluna
  nova, sem lista de pacientes e sem mostrar a chave. Nenhum indicador expõe uma pessoa.
- **Estoque**: só nomes de materiais; nenhum dado pessoal.
- **Política de Privacidade** (fase 6): citar o uso do painel, os perfis, o registro de ações, o
  IP dos acessos da equipe e a pergunta de recomendação.
- **Validar com profissional qualificado** antes da publicação: base legal do NPS, retenção da
  auditoria e do IP (D10, D21) e retenção financeira.

### 11.7 Revisão de segurança do plano (etapa 1, 2026-11-24)

Feita pelo security-engineer; todos os achados aceitos pelo agente principal.

| Achado | Onde está no plano |
| --- | --- |
| CSRF sem token, com condições (ações sem corpo, `Origin: null`, `Sec-Fetch-Site`, proxy, navegadores) | 2.3, 12.1, 12.3 |
| 1. Força bruta lenta do código (decisão A) e limpeza de `login_attempts` | 8.10, 11.2, 7.1 (`scope`), 12.1 |
| 2. Abuso da agenda pela recepção (limites, `adminWrite`, retirar só o próprio, bloqueio da proprietária apagado) | 3.3, 4.2, 5.2, 5.3, 8.10 |
| 3. NPS por diferença (só meses encerrados; aviso reescrito; risco residual) | 6.2, 6.3, 11.3 |
| 4. Isolamento do dinheiro (canário, mapeadores, `select`, nada que dependa de lançamento) | 4.2, 6.2, 8, 12.1 |
| 5. Convite (primeiro acesso visível, 12 h, passo gravado, `ADMIN_ORIGIN`, risco do script) | 5.5, 8.2, 12.1 |
| 6. Auditoria (depois da resposta, agregada, `INSERT`/`SELECT`, Zod por ação, IP) | 7.2, 11.4, D21 |
| 7. TOTP e cifra (tag e IV, passo que casou, três candidatos, `/^\d{6}$/`, reautenticação) | 5.5, 8.2, 11.2 |
| 8. Proxy e rotas (maiúsculas, `Host`) | 2.4, 12.1 |
| 9. Cabeçalhos do host do painel | 2.6, 2.7, etapa 6 |
| 10. Ambiente e cookie (`ADMIN_ORIGIN` ≠ `APP_ORIGIN` sempre, chaves diferentes, `Secure` pelo esquema, só `__Host-` em produção, túnel) | 2.2, 2.3, 16 |
| 11. Sessão (`requireStaff` relê a pessoa, bfcache, "Sair") | 2.4, 2.7, 9.1, 11.1 |
| 12. LGPD (janela da recepção, sem `CHECK`, `anonymized_at`, art. 9º, controle no nome, desligamento) | 5.1, 5.2, 7.1, 11.6 |
| 13. Dependências e scripts (auditoria do `npm`, QR, confirmação, impressão do link, uma proprietária no banco) | 2.6, 5.5, 7.2, 11.7, 16 |
| Decisão B (último acesso e recusas ao entrar) | 9.2, 11.3, 11.4 |

**Dependência com aviso, adiada**: `npm audit --omit=dev` no backend aponta 3 avisos altos na
cadeia `prisma` → `@prisma/config` → `effect` (GHSA-7589-6fvf-x4pw, ReDoS no CLI do Prisma, fora
do caminho das requisições). Fica adiado, **sem `npm audit fix --force`**, com revisão marcada para
2026-12-24 ou antes da publicação, o que vier primeiro (atualizar o Prisma quando houver versão
corrigida).

---

## 12. Plano de testes

Testes automatizados com Vitest (+ Supertest no backend), sempre no banco `*_test`. Nenhum teste
usa dado real nem envia mensagem. Cada critério diz o que precisa falhar se o comportamento for
removido.

### 12.1 Backend

| Grupo | Casos obrigatórios |
| --- | --- |
| TOTP e cifragem (unidade) | Vetores da RFC 6238 (SHA-1; 6 dígitos = 6 últimos do valor de 8: T=59 → 287082, T=1111111109 → 081804, T=1111111111 → 050471, T=1234567890 → 005924, T=2000000000 → 279037, T=20000000000 → 353130); base32; tolerância ±1 e recusa de ±2; os três candidatos sempre calculados (inclusive para conta inexistente, com segredo fictício); código fora de `/^\d{6}$/` (5 ou 7 dígitos, espaço no meio, dígitos de largura total) recusado antes da comparação; espaço, tabulação e quebra de linha nas pontas removidos pelos validadores antes da conferência (o código certo colado com eles passa); AES-GCM ida e volta; cifra adulterada, AAD de outra conta, chave errada, IV que não tem 12 bytes e tag que não tem 16 falham |
| Ambiente | `ADMIN_ORIGIN` igual a `APP_ORIGIN` recusado **em todos os ambientes**; produção exige `https://`; `ADMIN_TOTP_KEY` com tamanho errado, igual à `AUTH_HMAC_KEY` ou igual ao valor do `.env.example` recusada |
| Login | Sucesso só com os três fatores; 401 idêntico para cada fator errado, conta inexistente, desativada e sem primeiro acesso; reuso do mesmo código recusado; dois logins paralelos com o mesmo código: um passa; `totp_last_step` não avança com senha errada e grava o passo que casou; código de recuperação serve uma vez; 5 falhas bloqueiam o e-mail (inclusive sem conta) e a senha certa é recusada no bloqueio; **10 falhas de segundo fator com a senha certa em 24 h bloqueiam a conta** (429 mesmo com tudo certo; falha com senha errada não conta; não zera no sucesso; redefinição desbloqueia); limite por IP; a resposta traz `previousLoginAt` e `failedLoginsSinceLastLogin`, que zera depois |
| Limpeza de tentativas | `deleteStaleLoginAttempts` não apaga linha com `locked_until` no futuro; um contador `STAFF_CODE_FAILURES` com 23 h sobrevive e o bloqueio de 24 h continua valendo depois da rotina de hora em hora; os contadores do site continuam saindo depois de 1 h |
| Cookie e sessão | `admin_sid`/`__Host-admin_sid` (modo produção simulado), `HttpOnly`, `SameSite=Strict`, `Path=/`, sem `Max-Age`; `Secure` quando `ADMIN_ORIGIN` é `https://`; em produção, um `admin_sid` sem prefixo dá 401; 30 min sem uso e 4 h absolutas (relógio falso); o contador não renova; 4ª sessão apaga a 1ª; logout invalida; desativar e redefinir apagam as sessões; conta desativada direto no banco → a próxima requisição dá 401; perfil trocado no banco → a próxima requisição usa o perfil novo; `remember` dá 422 |
| Separação site × painel | Cookie de paciente não autentica no painel e o da equipe não autentica no site; **toda** rota do painel que altera estado (inclusive as sem corpo) testada com `Origin` do site, sem `Origin`, com `Origin: null` e com `Sec-Fetch-Site: cross-site` (mesmo com o `Origin` certo) → 403; `POST /api/*` do paciente com `Origin` do painel → 403; `/api/Admin`, `/API/ADMIN` e `/api/%61dmin` pela cadeia do site → 404 sem executar código do painel; rota inexistente em `/api/admin` → 404 JSON sem cair nas rotas do paciente; nenhuma rota `GET` altera o banco |
| Matriz de permissões | Tabela rota × perfil (anônimo → 401, perfil sem permissão → 403 sem corpo de dados, permitido → 2xx), para **todas** as rotas da seção 8. Validação não roda antes da permissão (corpo inválido de R numa rota de P → 403, não 422) |
| Dinheiro | Varredura recursiva das chaves de **todas** as respostas de rotas fora de `/finance` e `/settings/services` (inclusive `GET /indicators` e as rotas de estoque), para os dois perfis: nenhuma chave com `price`, `amount`, `cents`, `revenue`, `expense`, `profit`, `income`, `roi`, `cac`. **Teste canário**: um lançamento de 987654 centavos ligado a uma consulta; todas as rotas percorridas com sessão da recepção (e as fora de `/finance` e `/settings/services` com a da proprietária): `987654` (e `9876,54`, `9.876,54`) não aparece em nenhum corpo. `allowedActions` da recepção nunca traz `reportIncome`; `complete` e `no-show` dão a mesma resposta com e sem lançamento; `outsideHours` e campos de valor enviados pela recepção → 422 |
| Estados | Cada transição permitida da seção 4.2; cada combinação proibida → 409; resultado antes do início → `OUTCOME_TOO_EARLY`; duas confirmações paralelas → uma 200 e uma 409; paciente cancelando enquanto a clínica confirma → um vence; `reopen` apaga o ganho ligado; cada transição grava uma linha de auditoria |
| Consulta por fora | R → `PENDING_APPROVAL` e o horário some da disponibilidade do site; `POST /api/appointments` do paciente no mesmo horário → 409; criação por fora e pedido do site simultâneos no mesmo horário → um vence; P com `outsideHours`; bloqueio respeitado pelos dois; janela de 60 dias para trás e 180 à frente; sobreposição com `COMPLETED` passada recusada e com `NO_SHOW` aceita; telefone normalizado; nome com caractere de controle → 422; hora fora do passo de 15 min → 422; 21º pendente da mesma pessoa da recepção → 409 `PENDING_LIMIT`; 11º registro na hora → 429; `withdraw` de registro de outra pessoa da recepção → 403 (conferido no service); recepção pedindo agenda ou detalhe fora da janela de 60/180 dias → 403, proprietária → 200; pendências da recepção (a lista não tem período) → 200 só com o que está dentro da janela (seções 3.3 e 8.3); `adminWrite` (121ª mutação na hora → 429) |
| Bloqueios | Dia inteiro, intervalo de dias, período; `conflicts` listados; a disponibilidade do site respeita; apagar devolve o horário; recepção apagando bloqueio da proprietária grava `blockCreatedByRole: "OWNER"` na auditoria |
| Financeiro | CRUD; `PUT` do valor conclui e é idempotente; um ganho por consulta (dois `PUT` paralelos → uma linha); `DELETE` e `PATCH` de ganho de consulta → 409; `marketing` só em gasto (em ganho → 422); sugestão de valor `null` |
| Indicadores | Funções puras com dados fixos e as rotas: virada do mês no fuso (consulta às 22:00 de 30/11 local = 01:00 de 01/12 UTC conta em novembro); absenteísmo ignora canceladas, recusadas, pendentes e confirmadas sem resultado e informa `withoutOutcome`, e dá `null` sem base; atendimentos com duas profissionais; NPS de mês encerrado (10 respostas, 6 de 9–10 e 2 de 0–6 → 40), `null` e sem contagens com 4 respostas, sem a nota de consulta reaberta; **mês aberto: só `responses`, com nota, promotores e detratores `null`** (relógio falso no meio e depois do fim do mês); retorno e novos pela chave de telefone, juntando conta e consulta de fora com o mesmo número, e quem voltou no mesmo mês conta só como novo; ROI (lucro R$ 6.000, gastos R$ 4.000 → 150; prejuízo → negativo; sem gastos → `null`); CAC só com gastos de divulgação e `null` sem paciente novo; giro só com reposições; mês anterior pelo mesmo cálculo; R → 403 em `/finance/indicators` |
| Nota do paciente | Só a própria consulta (de outra pessoa → 404); só `COMPLETED` e até 30 dias (→ 409); inteiro de 0 a 10, campo extra → 422; duas respostas paralelas → uma 201 e uma 409; `pending` devolve a mais recente elegível e `null` depois da resposta; nenhuma rota do painel devolve nota individual |
| Estoque | Criar, renomear e restaurar (`PATCH { active: true }`); nome repetido → 409 (também contra um produto guardado); "Acabou" com o produto em falta → 409; produto guardado → 409 `STOCK_ITEM_INACTIVE`; desfazer um registro que não é o último → 409; **remover** (`DELETE /stock/items/:id`): sem registro apaga (`DELETED`) e libera o nome; com registro guarda (`ARCHIVED`); repetir num guardado devolve `ARCHIVED` sem nova auditoria (idempotente); inexistente → 404; corrida com um registro novo ("Acabou" junto com a remoção) → um espera a trava e o outro recebe 404 ou 409 `STOCK_ITEM_INACTIVE`; o produto guardado continua no giro do mês; auditoria `stock.item_removed` só com `outcome`; R faz tudo do estoque; nenhum campo de valor |
| Equipe e convite | Script recusa segunda proprietária, e o índice único de `is_owner` recusa a segunda mesmo por inserção direta; o script só imprime o link em terminal interativo ou com `--print-link`; `admin:reset-access` não age sem confirmação; convite de uso único, vencido (12 h) e errado → 400 igual; segredo só ativa depois do código certo; o primeiro acesso grava `totp_last_step` (o mesmo código no login logo depois → 401); `setupUrl` usa `ADMIN_ORIGIN` mesmo com `Host` e `X-Forwarded-Host` forjados; senha com as regras do cadastro; no banco não aparece o segredo em base32; reautenticação errada → 401 e conta no limite; código de recuperação como `reauthCode` → 401; proprietária não se desativa nem é redefinida pela API; `GET /staff` traz primeiro acesso, último acesso, recusas e bloqueio |
| Paciente | Paciente vê `NO_SHOW` e `DECLINED` no histórico; a resposta dele não tem valor; consultas avulsas não aparecem para nenhum paciente; o limite de 2 ativos e o cancelamento não mudam |
| Auditoria e logs | `details` com chave fora do esquema Zod da ação → a gravação falha; recusas de entrada gravadas depois da resposta (a resposta sai antes; o teste espera `background.idle()`), sem uma linha por tentativa: só a transição para bloqueio e a linha agregada no login aceito; IP só nos eventos de entrada; o script de retenção apaga só o vencido; log capturado sem nome, telefone, e-mail, valores, código, token ou IP; R → 403 em `/audit` |

**Linha de base em 2026-11-24**: backend **326/326** (o `backend/vitest.config.js` usa
`pool: "threads"`, porque o pool `forks` derrubava um processo com 0xC0000409 no Windows em toda
rodada completa) e frontend **589/589**. Esses testes continuam passando sem alteração de
expectativa, exceto onde a mudança de estado for intencional e documentada.

### 12.2 Frontend (`admin/` e `frontend/`)

| Grupo | Casos |
| --- | --- |
| Acesso | Formulário de login (rótulos, mensagens genéricas, 429 com tempo, foco no primeiro erro, sem conexão desabilita); aviso de último acesso e de recusas depois de entrar; primeiro acesso (lê o token do fragmento e o apaga da barra; passos; QR num `<img>` com `data:`; endereço que não começa com `otpauth://totp/` não vira QR nem link; códigos mostrados uma vez); 401 no meio do uso e "Sair" limpam o estado e desmontam a tela antes de ir ao login; `pageshow` com `persisted` esvazia a interface antes de reconferir a sessão; na reautenticação (Minha conta e Equipe), dica fixa "Se acabou de entrar, aguarde o próximo código." junto ao campo e "Código incorreto. Tente de novo." no 401 `REAUTH_FAILED`, igual para código errado e repetido |
| Perfis | Navegação da recepção sem Financeiro, Equipe, Configurações e Auditoria; rota da proprietária aberta pela recepção mostra "Sem permissão" e não chama a API |
| Agenda e pedidos | Carregando, vazio, erro com repetir, sem conexão; botões conforme `allowedActions`; diálogo de confirmação; 409 recarrega com aviso |
| Contador | Consulta a cada 60 s só com a aba visível; anúncio só quando aumenta; título da aba |
| Dinheiro | `money.js`: "1.234,56" → 123456, "1234" → 123400, rejeita negativo e texto; exibição em BRL |
| Indicadores | Cada cartão com título, número, frase e mês anterior; "—" com o motivo quando o valor é `null`; NPS do mês aberto mostra "N respostas até agora"; troca de mês; R não renderiza o grupo Financeiros nem o CAC **e não chama** `/finance/indicators` |
| Estoque | Situação em texto; "Acabou" desabilitado com o produto em falta; "Desfazer" só no último registro; os dois estados vazios; em falta primeiro na lista; remover sem registro (aviso "apagado") e com registro (aviso que aponta "Produtos removidos"); restaurar; seção de removidos aberta e fechada (`aria-expanded`); busca só com 8 produtos ou mais, sem acento e sem maiúsculas, com o resultado anunciado; nome repetido de um removido oferece "Restaurar"; foco depois de remover; rótulos falados com o nome do produto |
| Nota do paciente (site) | 11 opções com rótulos nas pontas, navegação por setas no grupo de rádio, envio, erro, sem conexão desabilita, "Agora não" esconde, nada aparece quando a API devolve `null`, nenhum campo de texto, aviso "A equipe vê só o resultado geral do mês" (sem prometer anonimato) |
| Tokens | `tokens.test.js` falha se um valor copiado divergir do `frontend/` |
| Site do paciente | Rótulos e ícones de `NO_SHOW` e `DECLINED`; nenhum link, rota ou texto do site aponta para o painel; o proxy do site não encaminha `/api/admin` |

### 12.3 Acessibilidade e responsividade (manual, no navegador)

Só teclado: entrar, confirmar um pedido, registrar consulta por fora, marcar falta, bloquear um
dia, informar valor, lançar gasto, convidar recepção, trocar o mês dos indicadores, registrar
"Acabou" e "Reposto", responder a nota no site. Leitor de tela (NVDA no Windows) nos mesmos
fluxos: rótulos, estados, diálogos (foco preso e devolvido), anúncios do contador. Zoom de 200%,
larguras de 320 a 1440 px, movimento reduzido, contraste medido dos chips de estado e dos números.
Celular real (Android e iPhone) na agenda e na instalação pelo manifesto.

Também à mão, em navegador real: no Chrome, no Firefox e no Safari, o `fetch` do painel envia o
cabeçalho `Origin` em `POST` com e sem corpo, mesmo com `Referrer-Policy: no-referrer` (condição
da seção 2.3); depois de sair, o botão "voltar" não mostra dados.

### 12.4 Abuso (security-tester, só em ambiente local, com autorização escrita)

Força bruta de senha e de código (inclusive lenta, com a senha conhecida); reuso de código TOTP e
de código de recuperação; código de recuperação usado como reautenticação; fixação de sessão; CSRF
a partir de `http://localhost:5173`, de uma origem qualquer, sem `Origin` e com `Origin: null`,
nas rotas com e sem corpo; variações de maiúsculas e de codificação de `/api/admin` pelo site;
`Host` e `X-Forwarded-Host` forjados no convite; abuso da agenda pela recepção (limites de
pendentes e por hora); dedução do NPS pela diferença entre consultas à tela; acesso da recepção às
rotas da proprietária (IDOR e navegação forçada); atribuição em massa (`role`, `status`,
`amountCents`, `outsideHours`, `createdByStaffId`); corridas (dupla aprovação, duplo valor, reserva
simultânea); XSS nos campos livres exibidos no painel (inclusive nomes de itens de estoque); nota
para consulta de outro paciente ou repetida; recepção pedindo `/finance/indicators`; enumeração de contas pelo login e pelo
convite; vazamento do convite (logs, `Referer`); cabeçalhos de cache e de segurança, inclusive os
do host do painel (CSP com `object-src 'none'`, `nosniff`, `Permissions-Policy`, COOP e CORP), que
precisam ser conferidos antes de publicar; conteúdo dos
logs. Nunca contra produção, sem negação de serviço, só com dados fictícios.

---

## 13. Divisão do trabalho

Regra: em cada etapa, um arquivo tem um dono só. Etapas paralelas têm conjuntos de arquivos
disjuntos. O agente principal coordena, integra e atualiza os documentos gerais.

### Etapa 1 — Revisão de segurança do plano (security-engineer)

- **Arquivos**: nenhum (só lê e relata).
- **Entrega**: modelagem de ameaças deste documento: sessão, TOTP e recuperação, convite e
  script, CSRF entre subdomínios, isolamento do dinheiro (inclusive nos indicadores), nota do
  paciente e chave por telefone, auditoria, logs, cache e LGPD; achados do mais grave ao menos
  grave, com correção recomendada.
- **Aceite**: cada item da seção 11 avaliado (aprovado ou com mudança pedida); os pontos em
  aberto da seção 11.3 decididos; nenhuma mudança pendente de severidade alta.
- **Situação: concluída em 2026-11-24.** Todos os achados foram aceitos pelo agente principal e
  incorporados (seção 11.7). Falta o ajuste final do usuário nas dúvidas em aberto (D1 a D13 e D15
  a D23; a D14 foi resolvida); ele deixou seguir, então as etapas abaixo usam os padrões
  indicados.

### Etapa 2 — em paralelo

**2A. database-engineer**

- **Arquivos**: `backend/prisma/schema.prisma`, `backend/prisma/migrations/<data>_fase4_painel/`,
  `docs/banco-de-dados.md`.
- **Entrega**: seção 7 no schema e na migration, inclusive as mudanças em tabelas que já existem
  (`schedule_blocks.created_by_staff_id`, `login_attempts.scope`, `appointments.anonymized_at`),
  `is_owner` único, `failed_logins_since_last_login` e `audit_logs.ip`; documentação das tabelas,
  índices, consultas e retenção; os usuários de banco de produção (aplicação só com `INSERT` e
  `SELECT` em `audit_logs`; usuário próprio para o script de retenção) e o caso do
  desenvolvimento local (mesmo usuário).
- **Aceite**: `npm run db:validate` sem erro; o SQL da migration só tem operações aditivas (lista
  da seção 7, conferida no arquivo) e **nenhuma** `CHECK` entre paciente e convidado; `npm run
  db:migrate` aplica no banco de desenvolvimento e `PRISMA_DB=test npm run db:deploy` no de
  testes; `npm run db:generate`; `npm test` do backend continua **326/326** sem mudar nenhum teste;
  decisão sobre `DATE` documentada; teste no MySQL 8 registrado como feito ou pendente.

**2B. ui-ux-designer**

- **Arquivos**: `docs/design-painel-administrativo.md`.
- **Entrega**: o design da seção 9.3: superfícies, tokens do núcleo (lista exata do que entra em
  `admin/src/styles/tokens.css`), tipografia, grade, componentes e seus estados, as telas da seção
  9.2 em celular e desktop, chips de estado (incluindo `NO_SHOW` e `DECLINED` no site), o cartão
  de indicador, a linha de item de estoque, o cartão da nota no site e a tabela de contraste
  medido.
- **Aceite**: cada tela e cada estado da seção 9.2 especificados; contraste AA medido para cada
  par de cor usado; nenhuma cor, espaço ou raio fora de token; nada de elemento não pedido.

### Etapa 3 — em paralelo, em fatias verticais

O contrato da seção 8 é a fronteira: o frontend usa respostas simuladas nos testes até o backend
da mesma fatia estar pronto. Ao fim de cada fatia, o agente principal faz a integração (seção 14)
e roda as verificações antes da próxima.

**3A. backend-developer**

- **Arquivos**: `backend/src/**` (inclui a correção de `deleteStaleLoginAttempts` em
  `modules/auth/auth.repository.js`), `backend/test/**` (inclui `resetDb` e o `setup.js`),
  `backend/scripts/**`, `backend/package.json` (scripts `admin:*`), `backend/.env.example`. Não
  toca `backend/prisma/` nem `backend/vitest.config.js` (o `pool: "threads"` fica como está).

| Fatia | Conteúdo | Aceite |
| --- | --- | --- |
| B1 Acesso | `env` (`ADMIN_ORIGIN`, `ADMIN_TOTP_KEY`, `AUDIT_RETENTION_DATABASE_URL` só no script); `utils/totp.js`, `utils/secretBox.js`; `createVerifyOrigin`; rotas sensíveis a maiúsculas; cadeia `/api/admin` com 404 próprio; módulo `staff` (cookie, política, permissões, `requireStaff` que relê a pessoa, `requirePermission`, login com os dois bloqueios, logout, me, conta, convite); módulo `audit` (gravação com Zod por ação, recusas depois da resposta); limitadores `adminApi`, `adminLogin`, `adminSetup`, `adminWrite`; scripts `admin:create-owner`, `admin:reset-access` e `admin:audit-retention`; limpeza (correção de `deleteStaleLoginAttempts`) | Testes de 12.1 dos grupos TOTP, ambiente, login, limpeza de tentativas, cookie e sessão, separação, equipe e convite, auditoria; `npm test` (os 326 de base + os novos) e `npm run lint` sem erro |
| B2 Agenda | Constantes `SLOT_HOLDING_STATUSES` e `PATIENT_ACTIVE_STATUSES`; máquina de estados (`appointmentStatus.js`, pura); rotas de 8.3 e 8.4 com mapeadores explícitos; janela da recepção; limites de pendentes e por hora; `withdraw` só do próprio registro; consulta por fora com o protocolo de trava; contador sem renovar a sessão | Grupos estados, consulta por fora, bloqueios e paciente de 12.1; matriz de permissões dessas rotas |
| B3 Financeiro | Módulo `finance` (8.5, menos `/finance/indicators`), com `marketing` | Grupo financeiro; varredura de dinheiro e **teste canário** em todas as rotas existentes |
| B4 Indicadores, estoque e nota | Módulo `indicators` (calculadora pura, `GET /indicators` e `GET /finance/indicators`); módulo `stock` (8.6); rotas da nota do paciente no site (8.7) | Grupos indicadores, nota do paciente e estoque de 12.1; varredura de dinheiro |
| B5 Equipe e auditoria | Rotas de equipe e `GET /audit` (8.8) | Matriz completa; reautenticação |
| B6 Configurações (4C, depende de D8) | Rotas `settings` | Mudança de duração e horário não altera consultas gravadas; preço aparece em `GET /api/services` do site |

**3B. frontend-developer**

- **Arquivos**: `admin/**` (inclusive o CSS inicial, seguindo o documento de design) e, no
  `frontend/`, só os arquivos da seção 10 (`content/scheduling.js`,
  `components/AppointmentCard/`, `components/RatingPrompt/`, `pages/Agenda/AgendaPage.jsx`,
  `services/schedulingApi.js`, `vite.config.js`) e seus testes.

| Fatia | Conteúdo | Aceite |
| --- | --- | --- |
| F0 Site | Seção 10 | Testes da linha "Site do paciente" de 12.2; `npm run lint`, `npm test` (os 589 de base + os novos) e `npm run build` em `frontend/` |
| F1 Base e acesso | Projeto `admin/` (Vite 5174, proxy restrito, manifesto, `noindex`, `robots.txt`), tokens com teste, `apiClient`, contexto de sessão, layout, guardas, Entrar, Primeiro acesso (QR, chave, link), Minha conta | Grupos acesso, perfis e tokens de 12.2; dependência do QR justificada em `docs/arquitetura.md` (pelo agente principal, a partir do relato) |
| F2 Agenda | Agenda, detalhe, Pedidos, Nova consulta, Bloqueios, contador | Grupos agenda e pedidos e contador |
| F3 Financeiro | Financeiro (sem valor, lançamentos com "Gasto com divulgação"), diálogo de valor na conclusão | Grupo dinheiro; nenhum valor renderizado para a recepção (teste com sessão de R) |
| F4 Indicadores e estoque | Indicadores (três grupos), Estoque | Grupos indicadores e estoque de 12.2 |
| F5 Equipe e auditoria | Equipe, Auditoria | Fluxo de convite com link mostrado uma vez |
| F6 Configurações | Procedimentos e horário | Aviso de preço público no site |
| F7 Site: nota do paciente (depois de B4) | `RatingPrompt`, `AgendaPage`, `schedulingApi`, textos (seção 10) | Linha "Nota do paciente (site)" de 12.2; `npm run lint`, `npm test`, `npm run build` em `frontend/` |

Em cada fatia: `npm run lint`, `npm test` e `npm run build` em `admin/`.

### Etapa 4 — Passe visual (ui-ux-designer)

- **Arquivos**: `admin/src/styles/**`, os `.css` do `admin/`,
  `frontend/src/components/AppointmentCard/AppointmentCard.css` e
  `frontend/src/components/RatingPrompt/RatingPrompt.css`. O frontend-developer não edita esses
  arquivos durante a etapa.
- **Aceite**: telas conferidas em 320, 390, 768, 1024 e 1440 px, com teclado e movimento reduzido;
  `npm run lint` e `npm run build` em `admin/` e `frontend/`; ajustes de `.jsx` necessários
  devolvidos ao agente principal.
- **Situação: concluída em 2026-11-27, com a direção trocada a pedido do usuário** ("deixe mais
  bonito e condizente com o design do site normal"). O painel passou a usar a pele da área do
  paciente do site: fundo escuro, vidro, Bodoni e o botão em pílula. Especificação em
  `design-painel-administrativo.md` (topo, 12.2 e 13). O designer especificou, o
  frontend-developer implementou e o code-reviewer revisou sem bloqueios.
  - Na mesma rodada saíram duas correções de defeito anterior: a tela Bloqueios pedia 63 dias e
    a API respondia 422; e a linha de bloqueio do `DayTable` abria uma coluna fantasma de 1024 a
    1279 px.
  - Resultado em `admin/`: lint limpo, 1216 testes passando e build ok. O `frontend/` não foi
    alterado nesta etapa.

### Etapa 5 — QA (qa-tester)

- **Arquivos**: só `*.test.js` e `*.test.jsx` em `backend/`, `admin/` e `frontend/`.
- **Entrega**: testes que faltarem da seção 12; seção 12.3 executada à mão; relatório separando
  automatizado, manual e análise estática; defeitos com passos e `arquivo:linha`, devolvidos ao
  dono do arquivo.
- **Aceite**: todos os casos da seção 12.1 e 12.2 existem e passam, sobre a base de 326 (backend)
  e 589 (frontend); pelo menos oito mutações fazem testes falharem: remover a checagem de
  permissão de uma rota, devolver `priceCents` na agenda, incluir o valor do lançamento ligado no
  detalhe da consulta (canário), aceitar código TOTP repetido, aceitar `Origin: null`, apagar
  bloqueio ativo na limpeza de tentativas, contar canceladas no denominador do absenteísmo e
  mostrar o NPS do mês aberto.
- **Situação: concluída em 2026-12-07.**
  - **Automatizado**: backend de 1225 para 1268 testes (40 novos do QA e 3 do limite), sem falha
    de asserção; `admin/` de 1675 para 1808; `frontend/` de 854 para 894; lint e build limpos.
    Destaques novos: matriz rota × perfil das 55 rotas, com `Origin` estrito nas 34 de escrita
    (`staff.routes.matrix.test.js`); varredura de dinheiro nas rotas de estoque; logs sem dado
    pessoal em todos os fluxos.
  - **Mutações**: as 8 obrigatórias derrubaram testes. A do absenteísmo sobrevivia na calculadora
    pura, e a lacuna foi fechada. Mais 11 mutações extras no backend e 15 no `admin/` e no
    `frontend/`, nenhuma sobrevivente.
  - **Manual (12.3)**, no Chrome headless: os 12 fluxos só com teclado, larguras de 320 a 1440 px,
    zoom de 200%, movimento reduzido, contraste (menor razão 5,47:1), `Origin` em `POST` com e sem
    corpo, "Voltar" depois de sair e anúncio do contador.
  - **Defeitos achados e corrigidos**: foco no `<body>` depois de ações que recarregam a lista;
    dock cobrindo o elemento focado; foco inicial num rádio não marcado; 429 sem explicação na tela
    (com o limite de 300). Todos retestados no navegador em 2026-12-07 (comportamento na seção 9.2;
    limite na 8.10).
  - **Ajustes de texto** (a especificação dizia uma coisa e o código faz outra; o agente principal
    manteve o código): reautenticação com código recém-usado (8.2, 9.2 e 12.2); "Sair" na barra de
    topo (9.1); pendências da recepção fora da janela (12.1); espaços nas pontas do código (11.2 e
    12.1); limite geral do painel (8.10).
  - **Pendente para o usuário** (não dá para fazer por agente): NVDA ou outro leitor de tela real;
    celular real (Android e iPhone), inclusive a instalação; Firefox e Safari (`Origin` em `POST` e
    cache de página depois de sair); o anel de foco do campo E-mail ao abrir o Entrar; o link do
    convite impresso em terminal interativo (`npm run admin:create-owner` num terminal real);
    espaçamento de texto (1.4.12), conteúdo em foco ou hover (1.4.13) e colar nos campos de senha e
    de código; Vendas, Auditoria e Configurações nas larguras; contraste dos chips "Recusada" e
    "Desativada".
  - **Pendências baixas** que ficaram: o 429 ainda sem a mensagem de espera no detalhe da consulta
    e no diálogo de valor; o foco cai no `<body>` por cerca de 0,35 s enquanto o botão "Entrar" fica
    desabilitado durante o envio.

### Etapa 6 — Revisões

| Agente | Arquivos | Aceite |
| --- | --- | --- |
| security-engineer | nenhum | Revisão do código contra a seção 11 e as condições da seção 2.3; `npm audit --omit=dev` em `backend/` e `admin/` (o aviso adiado de `effect`, seção 11.7, reavaliado na data marcada); achados resolvidos ou aceitos pelo usuário |
| security-tester | nenhum | **Só com autorização escrita do usuário**, alvo `http://localhost:3000`, `:5173` e `:5174`, escopo da seção 12.4. Relatório com evidência sem dado pessoal. Antes de qualquer publicação, confere também os cabeçalhos do host do painel (seção 2.7) no ambiente de homologação indicado pelo usuário |
| code-reviewer | nenhum | Revisão de todo o diff da fase; lint, testes e build rodados por ele; nada que impeça a entrega |

### Etapa 7 — Fechamento (agente principal e admin-panel-planner)

- Agente principal: `docs/arquitetura.md` (app `admin/`, contrato, dependências, como rodar),
  `docs/seguranca-e-privacidade.md` (seção do painel), `docs/requisitos.md` (fase 4 concluída),
  `docs/decisoes-tecnicas.md`, `README.md`.
- admin-panel-planner: este documento passa a "implementado", com o que mudou.
- Teste de ponta a ponta com o usuário: criar a proprietária pelo script, primeiro acesso no
  celular, convidar uma recepção fictícia, pedido do site confirmado, consulta por fora aprovada,
  falta, valor informado, nota respondida no site, item de estoque reposto e os indicadores do mês
  vistos pelos dois perfis.

---

## 14. Riscos

| Risco | Impacto | Mitigação |
| --- | --- | --- |
| Dinheiro vazar para a recepção por um campo novo numa resposta | Alto | Dinheiro só em rotas da proprietária; teste de varredura de chaves em todas as outras |
| Proprietária perder o celular e os códigos | Alto (fica sem painel) | Script de redefinição no servidor; aviso quando restarem 2 códigos; orientação de guardar os códigos fora do celular |
| Mudança de estados quebrar a agenda do paciente | Alto | Duas listas de estados; os 326 testes de base do backend e os 589 do frontend; testes de paciente novos |
| Ação do painel forjada a partir do site (mesmo site, subdomínios) | Alto | `Origin` estrito em toda rota que altera estado, inclusive sem corpo; `Sec-Fetch-Site`; testes de todas as rotas; conferência em três navegadores (seção 2.3) |
| Bloqueio de 24 h usado contra a própria pessoa | Médio | Só dispara com a senha certa (que então vazou); a proprietária redefine o acesso da recepção; a proprietária usa o script |
| Bloqueio de 24 h apagado pela limpeza de hora em hora | Alto (anularia a proteção) | Correção de `deleteStaleLoginAttempts` e retenção por `scope`, com teste |
| Hospedagem sem cabeçalhos personalizados | Médio | Express serve os estáticos do painel; conferência do security-tester antes de publicar |
| Aviso alto do `npm audit` na cadeia do Prisma (`effect`, ReDoS no CLI) | Baixo (fora do caminho das requisições) | Adiado com data de revisão (seção 11.7); sem `--force` |
| Dedução de nota do NPS | Baixo | Só meses encerrados e mínimo de 5; risco residual aceito (seção 11.3) |
| Pendente de aprovação esquecido segurar horário | Médio | Contador e grupo "Aguardando aprovação"; expiração automática fica para a pendência 21 |
| Sessão de 30 min sem uso incomodar a recepção | Médio | D3 ajustável; a mensagem explica e o login é rápido com o autenticador |
| Relógio do servidor errado invalidar códigos TOTP | Médio | Tolerância de ±1 passo; NTP no servidor (hospedagem) |
| Perda da `ADMIN_TOTP_KEY` | Alto (todos os segundos fatores param) | Guardar a chave no gerenciador de segredos da hospedagem, com cópia segura **separada da cópia do banco**; sem ela, redefinir o acesso de todos |
| Divergência visual entre site e painel | Baixo | Teste de igualdade dos tokens copiados |
| Indicadores comerciais distorcidos nos primeiros meses (todo paciente parece novo; CAC baixo, retorno baixo) | Médio | Nota fixa na tela; a distorção some com o tempo |
| Família com o mesmo telefone contada como uma pessoa | Baixo | Limite aceito e escrito (D17) |
| Poucas respostas de NPS (só quem tem conta responde) | Médio | Mínimo de 5 respostas; a frase mostra quantas foram; nada é estimado para quem não tem conta |
| Estoque esquecido (ninguém registra) | Baixo | Dois botões por item; o giro mostra só o que foi registrado |
| Biblioteca de QR com problema | Baixo | Só no `admin/`, só no primeiro acesso; a chave digitável continua funcionando |
| Hospedagem e domínio ainda indefinidos | Médio | Desenho independente do provedor; cabeçalhos e proxy descritos para quem configurar |

---

## 15. Fora do escopo (adiado)

- Envio de e-mail, WhatsApp ou Web Push sobre pedidos e mudanças de estado (fase 6).
- Ligar consulta por fora a uma conta de paciente; busca de pacientes (D5).
- Cadastro de outros profissionais e permissões por profissional da saúde (decisão 5: só a Brunna).
  As permissões **por pessoa da recepção** entraram em 2026-12-07 (17.2); perfis além de
  proprietária e recepção continuam fora.
- Permissões: liberar para a recepção qualquer coisa da lista "nunca" (dinheiro, equipe,
  auditoria, configurações, aprovar, cancelar, reabrir, modelos de anamnese); liberação com prazo
  de validade.
- Gastos fixos: periodicidade diferente de mensal (semanal, anual); corrigir ou apagar um mês
  isolado (decisão de 2026-12-07: encerra-se e cadastra-se outro); reabrir um gasto encerrado.
- Regiões do rosto: trocar as regiões de uma consulta já gravada; duração por região; regiões por
  profissional; ligação entre o catálogo de regiões e a pergunta 15 da anamnese de Harmonização.
- Anamnese: tela com todas as fichas e busca de pacientes; apagar ficha ou modelo pelo painel
  (D25); condição sobre outra pergunta que não a anterior; assinatura digital e PDF gerado no
  servidor; preenchimento pelo próprio paciente no site; exclusão automática por prazo (D24).
- Expiração automática de pedidos (pendência 21) e regras automáticas para faltas (D11).
- Exportação (CSV, PDF), gráficos, metas e comparação além do mês anterior.
- Tempo médio de espera (o usuário desistiu em 2026-11-24).
- Estoque: quantidade e valor unitário entraram em 2026-12-13 (seção 18). Continuam fora:
  validade, lote, fornecedor, aviso de "Acabando" (limite por produto), quantidade em fração,
  consumo por região do rosto (D38), reposição lançada como gasto no Financeiro (D37) e relatório
  de consumo.
- Comentário em texto na nota do paciente; nota para consulta feita por fora.
- Indicadores por procedimento ou por categoria de gasto.
- Passkeys (WebAuthn) como segundo fator alternativo.
- Recuperação de senha da equipe por e-mail.
- Remarcação como operação única (hoje: cancelar e registrar de novo).
- Qualquer cobrança, gateway ou dado de cartão (nunca, CLAUDE.md seção 3.6).

---

## 16. Comandos

Backend (`backend/`), além dos de [arquitetura.md](arquitetura.md):

| Comando | O que faz |
| --- | --- |
| `npm run admin:create-owner -- --name "Brunna Emanuelly" --email <e-mail>` | Cria a proprietária e imprime o link de primeiro acesso (uma vez, válido por 12 h). Fora de terminal interativo, só imprime com `--print-link` |
| `npm run admin:reset-access -- --email <e-mail>` | Mostra nome e perfil da conta e pede confirmação; redefine senha, segundo fator, códigos, sessões e o bloqueio por códigos errados e imprime um link novo (mesma regra de impressão). Também é o procedimento de troca da `ADMIN_TOTP_KEY` (rodar para todas as contas) |
| `npm run admin:audit-retention` | Apaga a auditoria (e o IP) além do prazo (D10). Em produção, agendado na hospedagem, com o usuário de banco de `AUDIT_RETENTION_DATABASE_URL`; no desenvolvimento local, pode usar a mesma URL da aplicação |

Painel (`admin/`):

| Comando | O que faz |
| --- | --- |
| `npm install` | Instala as dependências |
| `npm run dev` | Painel em `http://localhost:5174`, com `/api/admin` levado a `http://localhost:3000` |
| `npm run build` / `npm run preview` | Build de produção e pré-visualização |
| `npm run lint` | oxlint |
| `npm test` | Vitest |

Teste no celular: túnel próprio para a porta do painel e `ADMIN_ORIGIN` igual ao endereço do túnel
(como o `APP_ORIGIN` no teste da PWA). Como o endereço é `https://`, o cookie sai com `Secure`.
**Só com contas fictícias e a chave `ADMIN_TOTP_KEY` de desenvolvimento**, nunca com a conta real
da proprietária. Enquanto o túnel estiver aberto, o login do painel fica exposto na internet;
feche depois do teste.

Testes do backend: `npm test` em `backend/`. O `backend/vitest.config.js` usa `pool: "threads"`
(o `forks` derrubava o processo com 0xC0000409 no Windows). Base em 2026-11-24: 326/326 no backend
e 589/589 no frontend.

---

## 17. Ampliação de 2026-12-07

Situação: **implementada em 2026-12-08**: estoque, permissões por pessoa, gasto fixo, regiões do
rosto e anamnese (especificada em 2026-12-07; documentação fechada em 2026-12-13). O texto abaixo
descreve o que foi feito, com os ajustes da implementação. **Pendências**:

- Dúvidas D24 a D36 (17.14), que dependem do usuário e da clínica; a D35 é condição para usar a
  anamnese com paciente real.
- `backend/src/modules/anamnesis/anamnesis.routes.matrix.test.js` é longo (63 testes, cerca de
  110 s) e cai com frequência pela queda nativa do processo no Windows (`decisoes-tecnicas.md`,
  item 25). Vale dividi-lo em arquivos menores (por exemplo modelos, fichas e leitura auditada),
  sem mudar nenhuma expectativa.
- Não registrados aqui como feitos: as verificações manuais de 17.11 (leitor de tela, aparelhos
  reais, impressão no Firefox e no Safari) e o security-tester (etapa 7, só com autorização
  escrita do usuário).

Autor: `admin-panel-planner`. Base: decisões do usuário de 2026-12-07 (CLAUDE.md 3.4, 3.5 e
9), respostas do agente principal no mesmo dia, `docs/anamnese-modelos.md` (rascunho do redator),
`docs/design-painel-administrativo.md` 7.9.1 e 19 (telas) e o código de `backend/` em 2026-12-07.
As seções 1 a 16 continuam valendo; aqui está só o que muda. A aparência é a da seção 19 do
design; este documento decide dados, API, regras e segurança.

### 17.1 Decisões

**Do usuário (2026-12-07)**

| Id | Decisão |
| --- | --- |
| A | Permissões por pessoa da recepção: a proprietária liga e desliga o que a recepção já pode fazer, mais a anamnese. Dinheiro, equipe, auditoria e configurações nunca são liberáveis. Vale na hora. |
| B | Gasto fixo (cadastrado uma vez, entra sozinho todo mês até ser encerrado) e gasto variável (os lançamentos de hoje), com totais separados. |
| C | Rosto com preço por região no agendamento do site; catálogo fixo de 11 regiões; a proprietária liga as regiões e dá preço por procedimento; o valor sugerido na conclusão passa a ser a soma das regiões. |
| D | Anamnese no painel: modelos prontos e personalizados, ficha preenchida a partir da consulta com o paciente presente, respostas cifradas, impressão em branco e preenchida. |
| E | Estoque revisado (design 7.9.1): "produto", "Adicionar produto", "Remover" (apaga ou guarda) com "Restaurar", produtos em falta primeiro. |

**Do agente principal (2026-12-07, dentro do que o usuário decidiu)**: "usar" um modelo pronto =
deixá-lo **em uso**; os prontos chegam **provisórios** e a proprietária marca "Revisei"; gasto
fixo: valor novo vale do mês atual em diante, dia 31 cai no último dia dos meses curtos, nenhum mês
isolado se corrige ou se apaga, mês de início até 12 meses atrás; a soma das regiões usa o preço
copiado no pedido; a pergunta 15 da Harmonização e o catálogo de regiões não se ligam; nenhuma tela
com todas as fichas nem busca nesta versão; o modelo de dados tem pergunta condicional, opção
exclusiva e revisão; mudar permissões pede o código do autenticador.

**Deste plano** (ajustáveis sem refazer o desenho; a justificativa está na subseção indicada)

| Id | Escolha | Onde |
| --- | --- | --- |
| T1 | Permissões em **lista de permissão** por pessoa (tabela), relidas do banco a cada requisição junto com a sessão; a proprietária tem um conjunto fixo no código | 17.2 |
| T2 | Salvar permissões pede o código do app da proprietária, uma vez por salvamento | 17.2 |
| T3 | `offsite.withdraw` vem junto com `offsite.create`; `anamnesis.fill` exige `anamnesis.view` (regra da API, não só da tela) | 17.2 |
| T4 | Gasto fixo **materializado**: cada mês vira um lançamento comum, criado sob demanda, sem duplicar (chave única por gasto e mês) | 17.3 |
| T5 | "Apagar gasto fixo" inteiro (com todos os meses gerados) existe só para cadastro feito por engano | 17.3 |
| T6 | A marca "Gasto com divulgação" vale também para o gasto fixo (entra no CAC) | 17.3 |
| T7 | "Prefiro decidir na consulta" existe; com regiões ligadas, o paciente escolhe ao menos uma região **ou** essa opção | 17.4 |
| T8 | Procedimento com regiões ligadas não tem preço único (a API recusa os dois juntos) | 17.4 |
| T9 | Preço da região copiado no pedido; o paciente (depois do pedido) e a agenda do painel nunca recebem preço | 17.4 |
| T10 | Consulta por fora pode marcar regiões (opcional), só pelo nome | 17.4 |
| T11 | Uma ficha por modelo em cada consulta; fichas anteriores só do mesmo paciente com conta ou do mesmo telefone **e** mesmo nome | 17.5 |
| T12 | Pergunta condicional e opção exclusiva no dado do modelo, com regras conferidas no servidor | 17.5 |
| T13 | Ficha cifrada inteira (perguntas copiadas e respostas), AES-256-GCM, chave própria e identificador da chave no prefixo | 17.5 |
| T14 | O título do PDF **não** leva o nome do paciente (histórico do navegador em computador compartilhado) | 17.5 |

### 17.2 Permissões por pessoa (A)

**Conjuntos** (`backend/src/modules/staff/staff.permissions.js`, um arquivo só, como hoje)

| Conjunto | Permissões |
| --- | --- |
| Proprietária | Fixo no código: todas as da seção 3.3, mais `anamnesis.view`, `anamnesis.fill` e `anamnesis.templates`. Como hoje, sem `offsite.withdraw` (o registro dela já nasce confirmado). Nunca lê a tabela de liberações |
| Recepção, sempre | `account.self`, `agenda.view` |
| Recepção, liberáveis (8) | `requests.review`, `offsite.create` (traz `offsite.withdraw`), `outcome.mark`, `blocks.manage`, `stock.manage`, `indicators.view`, `anamnesis.view`, `anamnesis.fill` |
| Recepção, padrão | As seis primeiras liberáveis (o que a recepção faz hoje); as duas de anamnese desligadas |
| Nunca liberáveis | `finance.view`, `finance.manage`, `staff.manage`, `audit.view`, `settings.manage`, `offsite.review`, `offsite.outsideHours`, `outcome.reopen`, `appointments.cancel`, `anamnesis.templates` (e `offsite.withdraw` sozinha) |

Funções: `effectivePermissions({ role, grants })` (pura) e `hasPermission(staff, permission)`, que lê
`staff.permissions` (um `Set` montado por `requireStaff`). A assinatura antiga, por perfil, sai; os
quatro pontos que a usam mudam junto: `staff.middleware.js`, `staff.controller.js` (`/auth/me`),
`agenda/agenda.actions.js` e `staff.photo.service.js`. Continuam por **perfil** (não por permissão):
a consulta por fora da recepção nascer pendente, a janela de 60/180 dias e o limitador
`offsiteCreate`.

**Regras**

- **Lista de permissão**: o que não está na tabela está negado. Linha com permissão fora das
  liberáveis (inserida à mão no banco, por exemplo `finance.view`) é **ignorada**, e
  `anamnesis.fill` sem `anamnesis.view` também é descartada na leitura (`effectivePermissions`),
  mesmo que a linha exista. A conta da proprietária ignora a tabela.
- **Vale na hora**: `requireStaff` já relê a pessoa a cada requisição (seção 2.4); a mesma consulta
  (`findStaffSession`) passa a trazer as liberações. Nada fica na sessão nem vem do cliente. Uma
  requisição que já passou pela checagem termina (janela de milissegundos, aceita). Mudar
  permissões não encerra sessões: não é preciso.
- `GET /auth/me` devolve a lista **efetiva**. O painel a usa só para esconder telas e botões e a
  relê (a) ao receber 403 `FORBIDDEN` em qualquer chamada e (b) quando a aba volta a ficar visível
  (`visibilitychange`), para o menu acompanhar a mudança sem novo login (design 19.2).
- **Convite**: a conta nova recebe as seis liberações padrão na mesma transação. **Migration**: as
  contas de recepção que já existem recebem as mesmas seis (nada muda para ninguém).
- **Desativar e redefinir acesso removem `anamnesis.view` e `anamnesis.fill`** na mesma transação,
  com `staff.permissions_changed` (só `revoked`); as outras liberações ficam. Quem volta (reativada
  ou com acesso novo) volta sem anamnese até a proprietária ligar de novo: acesso a dado de saúde
  não sobrevive à troca de credenciais.
- **Alvo**: só conta `RECEPTION` de outra pessoa (a própria ou a da proprietária: 403, como em
  `reset-access`). Conta desativada pode ser alterada.
- **Gravação**: transação com a linha da pessoa travada (`FOR UPDATE`); apaga as revogadas, insere
  as novas e grava `staff.permissions_changed` com as duas listas. Dois salvamentos ao mesmo tempo
  viram um depois do outro, cada um com a própria diferença. Sem diferença: 200 sem auditoria (a
  tela diz "Nada foi alterado.").

**Reautenticação: sim** (`reauthCode`, TOTP atual, nunca código de recuperação), como convidar,
redefinir e desativar. Liberar é criar acesso **duradouro**, inclusive a dado de saúde: sem o
código, quem roubasse a sessão da proprietária (até 4 h) poderia dar acesso permanente à anamnese a
uma conta que controla. Custo: um código por salvamento (a folha junta as oito chaves). Igual às
outras ações de Equipe, quem entrou com código de recuperação não altera permissões.

**Efeito no painel** (a API decide; a tela só acompanha): sem `requests.review`, Pedidos continua
(é agenda), sem "Confirmar" e "Recusar"; sem `offsite.create`, some "Nova consulta" e o "Retirar"
dos próprios registros; sem `outcome.mark`, somem "Compareceu" e "Faltou"; sem `blocks.manage`,
some "Bloqueios" (as faixas continuam na agenda); sem `stock.manage`, some "Estoque"; sem
`indicators.view`, some "Indicadores"; sem `anamnesis.view`, a folha da consulta não mostra o bloco
Anamnese (nem se existe ficha); sem `anamnesis.fill`, somem "Preencher" e "Editar".

### 17.3 Gastos fixos e variáveis (B)

**Por que materializar** (e não calcular na consulta). Calcular o fixo de cada mês na hora exigiria
guardar o histórico de valores ("meses passados guardam o valor antigo") e somar lançamentos
"virtuais" em todas as contas que já existem: dashboard, diário, seis meses, gastos por categoria,
indicadores, CAC, lista paginada por cursor e sugestões de categoria. Materializado, cada mês vira
um lançamento comum em `finance_entries`: essas contas já o incluem, e o valor antigo fica no
lançamento do mês antigo. A rotina de hora em hora do `server.js` não é usada: não roda nos testes,
e a virada do mês esperaria até uma hora.

**Gasto fixo** (`fixed_expenses`): categoria (1 a 40, obrigatória, com as sugestões dos
lançamentos), descrição opcional (até 140; mesmo aviso sobre dado de saúde e de paciente), valor (1
a R$ 1 milhão, em centavos), dia do mês (1 a 31), mês de início, mês de fim opcional (o último mês
que conta) e "Gasto com divulgação".

**Geração dos meses** (`ensureFixedExpenses(now)`, no módulo `finance`)

1. "Mês atual" = mês de `clinicDateOf(now)`, no fuso `America/Fortaleza`. Mês futuro nunca é
   gerado: o mês entra quando chega.
2. Para cada gasto fixo, os meses de `startMonth` até o menor entre `endMonth` e o mês atual. Os
   meses que já têm lançamento (uma consulta só, pelos pares gasto–mês) são pulados.
3. Mês faltando: numa transação curta, trava o gasto fixo (`FOR UPDATE`), confere de novo e insere
   o lançamento com os valores **atuais** do gasto: `kind = EXPENSE`, `occurredOn` = o dia do mês
   limitado ao último dia (31 em fevereiro → 28 ou 29; 31 em abril → 30), `fixedExpenseId`,
   `fixedMonth` (dia 1), categoria, descrição, valor, divulgação e `createdByStaffId` de quem
   cadastrou o gasto fixo. Com vários gastos fixos a gerar, as travas vão **em ordem crescente de
   id** (duas abas nunca se travam em ordem inversa).
4. Sem duplicar: a chave única `(fixed_expense_id, fixed_month)` decide. Duas abas ao mesmo tempo:
   uma insere; a outra recebe a violação de chave única (`P2002`), **capturada fora do
   `$transaction`** (dentro, ela já invalidou a transação) e tratada como "já existe". **Não** usar
   `createMany({ skipDuplicates })`: no MySQL vira `INSERT IGNORE`, que engole outros erros.
   Conflito de transação ou impasse (`P2034`): repete **uma** vez; falhando de novo, 503
   `SERVICE_BUSY` com `Retry-After` (o tratamento que já existe em `errorHandler.js`; a tela
   mostra o erro com "Tentar novamente").
5. Quem chama: as rotas da proprietária que leem dinheiro por mês (`GET /finance/dashboard`,
   `/finance/entries`, `/finance/indicators`, `/finance/categories` e `/finance/fixed-expenses`),
   antes de ler; e a criação e a edição de um gasto fixo, na própria transação. `GET /indicators`
   (sem dinheiro) não chama.

**Exceção à condição "nenhum `GET` altera estado"** (seção 2.3), aprovada pela revisão de
segurança com uma condição: essas leituras podem inserir os meses devidos, por isso **todo `GET`
de `/api/admin/finance/*` recusa `Sec-Fetch-Site` diferente de `same-origin`** (403
`FORBIDDEN_ORIGIN`), como os da anamnese. O resultado é determinístico (o mesmo estado, quem quer
que chame e quando), as rotas são só da proprietária e uma requisição forjada não escolhe nada. A
geração não entra na auditoria (é efeito do cadastro, que é auditado).

**Entradas e limites**: Zod `.strict()` em tudo; dia do mês inteiro de 1 a 31; valor inteiro de 1 a
100.000.000 centavos; no máximo **50 gastos fixos vigentes** (sem fim ou com fim a partir do mês
atual): o 51º dá 409 `FIXED_EXPENSE_LIMIT`. Os esquemas de `POST` e `PATCH /finance/entries`
continuam `.strict()` e recusam `fixedExpenseId` e `fixedMonth` (422): um lançamento manual nunca se
passa por gerado.

**No mês atual, o fixo entra no total desde o dia 1**, mesmo antes do dia de vencimento: é a regra
que já vale para lançamento com data futura no mês atual (seção 8.5: entra em `totals`, nas listas
e em `months`; em `daily`, só a partir do dia).

**Edição e fim**

| Ação | Regra |
| --- | --- |
| Cadastrar | `startMonth` de 12 meses atrás até 12 meses à frente; padrão, o mês atual. Retroativo gera os meses passados na hora (a Brunna está começando a usar o sistema e pode querer o histórico do ano). `endMonth`, se vier, ≥ `startMonth` |
| Editar (categoria, descrição, valor, dia, divulgação) | Vale **do mês atual em diante**: atualiza o gasto e o lançamento do mês atual (gerado na hora, se faltar). Os meses anteriores não mudam. `startMonth` não se edita (422) |
| Encerrar | O botão "Encerrar" grava `endMonth` = mês atual ("entra pela última vez em {mês}", design 19.3). Pelo "Editar", o mês de fim pode ir de `max(startMonth, mês anterior)` em diante, ou voltar a vazio enquanto o gasto não terminou; fim = mês anterior apaga, na mesma transação, o lançamento do mês atual. Meses passados nunca são apagados por encerrar |
| Gasto encerrado | `endMonth` antes do mês atual: só leitura (409 `FIXED_EXPENSE_ENDED`). Para voltar a lançar, cadastra-se outro |
| Mês isolado | Lançamento gerado **não se corrige nem se apaga** (`PATCH` e `DELETE`: 409 `FIXED_EXPENSE_ENTRY`); na lista ele leva a "Editar gasto fixo" (design 19.3). A geração nunca sobrescreve um mês que já existe |
| Apagar gasto fixo (T5) | Para cadastro por engano: apaga o gasto e **todos** os lançamentos gerados por ele, inclusive de meses passados, numa transação, com auditoria. Sem isso, um valor errado num cadastro retroativo ficaria em até 12 meses sem conserto pelo painel (o valor novo só vale do mês atual em diante). **Acréscimo ao design**: um link "Cadastrou por engano? Apagar este gasto fixo" na folha de edição, com diálogo `hard` que diz quantos meses saem e lembra que "Encerrar" é o caminho para só parar |

**Totais.** `expenseCents` continua sendo **todos** os gastos; entram ao lado `fixedExpenseCents`
(gerados) e `variableExpenseCents` (os demais), com soma igual a `expenseCents`, em
`GET /finance/dashboard` (`totals` e cada grupo de `expenseByCategory`, para as colunas "Fixo" e
"Variável" da tabela do gráfico 4) e em `GET /finance/indicators` (`F`). Lucro, ROI (D18) e CAC
continuam usando `expenseCents` e `marketingCents`, que já incluem o fixo. **Divulgação no fixo:
sim** (T6): a mensalidade de uma agência ou um anúncio que se repete é divulgação; a caixa vem
desmarcada e o lançamento gerado herda a marca.

### 17.4 Rosto com preço por região (C)

**Catálogo fixo** (`backend/src/modules/faceRegions/faceRegions.catalog.js`, na ordem abaixo). As
chaves nunca são renomeadas nem removidas, porque ficam gravadas nas consultas. Os nomes saem da API
(`label`); o desenho do site conhece só as chaves.

| Chave | Nome |
| --- | --- |
| `testa` | Testa |
| `glabela` | Entre as sobrancelhas |
| `pes-de-galinha` | Pés de galinha (os dois lados juntos, um preço só) |
| `olheiras` | Olheiras |
| `nariz` | Nariz |
| `macas-do-rosto` | Maçãs do rosto |
| `bigode-chines` | Bigode chinês |
| `boca` | Boca e lábios |
| `queixo` | Queixo |
| `mandibula` | Mandíbula |
| `pescoco` | Pescoço |

O `label` de `pes-de-galinha` é "Pés de galinha"; a observação "os dois lados juntos" fica no texto
do site e do painel (conteúdo), não no nome.

**Regras**

- **Configuração** (proprietária, `settings.manage`, na folha "Editar procedimento", design 19.4):
  nenhuma região vem ligada; o sistema não sugere região por procedimento (não decide indicação
  clínica) nem inventa preço. Preço opcional por região (R$ 0,01 a R$ 1 milhão; vazio = "a
  confirmar com a clínica"). Procedimento sem região ligada não mostra o rosto.
- **Sem preço duplo (T8)**: procedimento com região ligada tem `priceCents` nulo. A folha manda,
  num `PATCH` só, as regiões e `priceCents: null`; a API recusa (422) um procedimento que ficaria
  com as duas coisas. A duração continua a do procedimento.
- O preço da região é **público** (aparece no site), como o `priceCents` (decisão de 2026-11-19).
- **Pedido do site** (`POST /api/appointments`): com regiões ligadas, o pedido traz **uma ou mais
  regiões ou** `faceRegionsDeferred: true` ("Prefiro decidir na consulta"), nunca os dois (422) e
  nunca nenhum. Sem repetição e só chaves ligadas para aquele procedimento **naquele momento**,
  conferidas dentro da transação de reserva (depois das travas). Região desligada, procedimento que
  passou a ter regiões ou deixou de ter, ou nenhuma escolha com regiões ligadas: 409
  `FACE_REGIONS_CHANGED`, e o site recarrega os procedimentos.
- **Total conferido pelo servidor**: com regiões escolhidas, o pedido leva `displayedTotalCents`,
  o total que a tela mostrou (inteiro ≥ 0, ou `null` quando nenhuma região escolhida tinha preço).
  O servidor recalcula com os preços daquele momento; diferente, 409 `FACE_REGIONS_CHANGED` (o
  paciente nunca fica com um pedido feito sobre um preço que não viu). O campo só serve para essa
  conferência: não é gravado, e o preço copiado vem sempre do banco. Qualquer outro campo de preço
  no pedido dá 422.
- **Cópia do preço (T9)**: cada região escolhida é gravada com o preço daquele momento
  (`appointment_face_regions.price_cents`, nulo se estava a confirmar). Mudar o preço ou desligar a
  região depois não muda pedido feito.
- **O paciente não recebe preço depois do pedido.** O preço aparece só na escolha (é o preço
  público). No resultado do pedido, em Minha agenda e no Histórico, só os nomes ou "Regiões: a
  definir na consulta" (texto implementado em `frontend/src/content/scheduling.js`; a opção da
  escolha continua "Prefiro decidir na consulta"). A regra da seção 10 continua: o agendamento do paciente não tem valor nem
  situação de pagamento. Nenhum texto fala em "pago", "pagar" ou "cobrança"; o site pode dizer que
  o pagamento é tratado com a clínica (CLAUDE.md 3.6).
- **Painel**: a agenda, o detalhe e a lista de serviços mostram só os nomes (`faceRegions: [{ key,
  label }]`, `faceRegionsDeferred`), para os dois perfis. O `select` da agenda e do paciente nunca
  lê `appointment_face_regions.price_cents`: o invariante de dinheiro da seção 8 não muda.
- **Consulta por fora**: pode marcar regiões (opcional; vazio é vazio, sem "decidir na consulta"),
  pelos dois perfis, só pelo nome; mesma conferência e mesma cópia. **Acréscimo ao design**: "Nova
  consulta" ganha "Regiões (opcional)" depois do procedimento (a seção 19.4 não cobre essa tela).
- **Valor sugerido** (`GET /finance/appointments/:id/income`, só a proprietária): soma dos preços
  **copiados** das regiões que tinham preço, se ao menos uma tinha; senão, o `priceCents` atual do
  procedimento, como hoje (com regiões ligadas, ele é nulo); senão `null`. Soma acima de R$ 1
  milhão (100.000.000 centavos, o teto do valor recebido) vira `null`: o campo vem vazio, nunca
  com um valor que a API recusaria. A resposta traz cada região com o preço copiado e quantas
  ficaram sem preço (o bloco "Regiões escolhidas" e a "Soma" do diálogo, design 19.4).
- Trocar as regiões de uma consulta já gravada fica fora (seção 15).

### 17.5 Anamnese (D)

Dado de saúde (dado pessoal sensível, LGPD art. 5º, II, e art. 11). Exceção decidida pelo usuário
(CLAUDE.md 9): coletado só no painel e só para o atendimento.

**Modelos**

| Regra | Valor |
| --- | --- |
| Prontos | "Odontologia" (`odontologia`, 20 perguntas) e "Harmonização facial" (`harmonizacao-facial`, 18), do JSON de `docs/anamnese-modelos.md`, mais as marcas desta seção (condição e opções exclusivas). Gravados pelo `prisma/seed.js` (idempotente pela `builtin_key`). Chegam **em uso** e **provisórios**. Não se editam nem se apagam; só se ocultam e se mostram. Para mudar, a proprietária duplica |
| Provisório e revisão | Pronto sem `reviewed_at` = provisório: pode ser usado, com o selo "Provisório" **só no painel** (nunca no papel). A proprietária marca "Revisei" (`POST /templates/:id/review`), que grava quem e quando. Se o seed mudar o texto de um pronto, a versão sobe e a revisão volta a nula (texto novo, revisão nova). Personalizado nunca é provisório |
| Personalizados | A proprietária cria do zero ou duplica (o painel carrega o modelo e envia um novo com o título "Cópia de …", design 19.5), escreve, ordena, edita, desativa e ativa. Sem exclusão (as fichas apontam para o modelo) |
| Em uso | Flag `active`: em uso aparece na escolha da ficha; oculto (pronto) ou desativado (personalizado) não aparece para preencher nem para imprimir em branco, e quem não tem `anamnesis.templates` recebe 404. Fichas já feitas não mudam |
| Versão | Cada edição soma 1. Quem preenche envia a versão que viu; diferente da atual: 409 `ANAMNESIS_TEMPLATE_CHANGED` |
| Permissões | Criar, editar, ocultar, revisar: `anamnesis.templates` (só a proprietária). Ler os em uso (para preencher e imprimir em branco): `anamnesis.view` |

**Perguntas** (tipos do redator; nomes na tela no design 19.5)

| Tipo | Resposta guardada (por posição, na ordem das perguntas) |
| --- | --- |
| `SIM_NAO` | `{ "value": true \| false }` |
| `SIM_NAO_DETALHE` | `{ "value": true \| false, "detail": texto \| null }`: detalhe (até 200) só com "Sim" e opcional; o rótulo vem de `detailLabel` |
| `TEXTO_CURTO` | texto de uma linha, 1 a 200 |
| `TEXTO_LONGO` | texto de 1 a 1.000, com quebras de linha (`\r\n` vira `\n`) |
| `ESCOLHA_UNICA` | índice da opção |
| `MULTIPLA_ESCOLHA` | lista de índices, sem repetição |

Sem resposta = `null`. Textos sem caractere de controle (fora a quebra no texto longo), pontas
aparadas, vazio vira `null`. Obrigatória (e visível) sem resposta, ou lista vazia: 422 com as
**posições** das perguntas em `details`, nunca o texto digitado.

**Formato da pergunta no modelo** (entrada e saída):

```text
{ label, type, detailLabel: texto | null, required,
  options: [{ label, exclusive }],                     // só nas de escolha; [] nas outras
  showWhen: null | { optionIndex } | { answer: true } } // condição sobre a pergunta ANTERIOR
```

- **Pergunta condicional (T12)**: `showWhen` só da segunda pergunta em diante e só sobre a pergunta
  **imediatamente anterior** (design 19.5): `{ optionIndex }` quando a anterior é de escolha (a
  opção existe), `{ answer: true }` quando é `SIM_NAO` ou `SIM_NAO_DETALHE` ("só se a anterior for
  Sim"). Na ficha, a pergunta escondida nunca é obrigatória e precisa vir com resposta `null` (422
  se vier preenchida); a tela não a envia (design 19.6). Na impressão em branco ela sai sempre; na
  preenchida, só se a condição foi cumprida.
- **Opção exclusiva (T12)**: `exclusive` só em `MULTIPLA_ESCOLHA`. Na ficha, uma opção exclusiva
  marcada tem de ser a única (422 se vier com outras); a tela desmarca as outras (design 19.6).
- **Prontos, marcas acrescentadas** (lógica de formulário que já está escrita no texto do redator,
  não regra clínica): pergunta 3 dos dois modelos com `showWhen: { optionIndex: <"Outra"> }` da
  pergunta 2; "Nenhuma" (pergunta 2 dos dois), "Não se aplica" (pergunta 8 dos dois) e "Ainda não
  sei" (pergunta 15 da Harmonização) exclusivas. O backend B as grava em
  `anamnesis.builtin.js` a partir do JSON; se o redator passar a incluí-las no JSON do documento,
  o arquivo do backend acompanha.
- **Limites** (os do design 19.5): título 1 a 80; 1 a 40 perguntas; enunciado 1 a 200;
  `detailLabel` 1 a 60, obrigatório só em `SIM_NAO_DETALHE` e nulo nos outros; nas de escolha, 2 a
  15 opções de 1 a 80, sem repetir (sem diferenciar maiúsculas e acentos); uma pergunta pode ter
  mais de uma opção exclusiva; o modelo inteiro em JSON até 60.000 bytes (cabe em `TEXT`). Os prontos cabem com folga (maior enunciado com 98 caracteres, maior
  opção com 52).

**Fichas**

| Regra | Valor |
| --- | --- |
| Onde nasce | Bloco Anamnese da folha da consulta (Agenda e Pedidos), com o paciente presente; página própria de preencher (design 19.6). Vale para consulta do site e por fora. Não há tela com todas as fichas nem busca |
| Estado da consulta | O bloco aparece em consulta confirmada, realizada ou com falta (design 19.6). **Criar**: só `CONFIRMED` ou `COMPLETED` (falta = o paciente não veio; outro estado: 409 `ANAMNESIS_NOT_ALLOWED`); o botão "Preencher anamnese" só aparece nesses dois estados, e com falta o bloco mostra só as fichas. **Editar**: em qualquer estado |
| Quantas | Uma por modelo em cada consulta (chave única consulta–modelo). Duas pessoas criando a mesma ao mesmo tempo: uma 201, a outra 409 `ANAMNESIS_EXISTS`, e o painel abre a que existe |
| Cópia | A ficha guarda título, versão e **cópia das perguntas** (com condição e exclusivas) junto com as respostas. Editar ou ocultar o modelo depois não muda ficha feita; editar a ficha usa as perguntas copiadas |
| Edição | `anamnesis.fill`. Grava quem e quando (`edited_by_staff_id`, `edited_at`) e soma 1 à versão da ficha; versão diferente da enviada: 409 `ANAMNESIS_CHANGED` |
| Exclusão | Não existe pelo painel. Por decisão jurídica (D25), só pelo script `npm run admin:anamnesis-delete -- --record <id>` no servidor: mostra a data da consulta e o título, pede confirmação, apaga a ficha e grava `anamnesis.record_deleted` (só ids; autor nulo = script) |
| Janela da recepção | A da agenda (D23): ficha de consulta fora de 60 dias atrás a 180 à frente dá 403 para a recepção, inclusive na lista de anteriores |
| Sessão durante o preenchimento | 20 perguntas podem passar dos 30 min sem chamada à API, e a sessão cairia com as respostas (que só ficam na memória). Enquanto a pessoa digita, a página chama `GET /auth/me` no máximo a cada 5 min, o que renova a sessão; sem digitação, nada é chamado e o corte por inatividade vale. Digitar é presença, que é o que o corte protege. O limite de 4 h e o "Sair" continuam apagando o que não foi salvo |

**Fichas anteriores do mesmo paciente (T11)**, listadas junto com as da consulta no bloco
Anamnese (design 19.6). A regra da seção 6.5 (só o telefone) serve a contagens, em que juntar duas
pessoas por engano custa pouco. Para dado de saúde, juntar pessoas erradas (família que divide o
número) poria a ficha de uma pessoa no atendimento de outra. Entram fichas de outras consultas com
**o mesmo paciente com conta** (`patient_id`) **ou** o mesmo telefone E.164 **e** o mesmo nome
normalizado (sem acento, sem diferença de maiúsculas, espaços únicos). Um nome digitado diferente
só esconde histórico, que é o erro seguro. Consultas anonimizadas nunca entram. Até 20, da mais
nova para a mais antiga, com data, procedimento, título e **o nome do paciente registrado naquela
consulta** (para quem atende conferir que é a mesma pessoa); abrir é leitura auditada.

**Segurança**

- **Cifra (T13)**: o conteúdo inteiro (título, versão, perguntas copiadas e respostas) é um JSON
  cifrado com AES-256-GCM pelas funções de `backend/src/utils/secretBox.js` (as do TOTP, sem
  mudança). Gravado como `<kid>.v1.<iv>.<cifra>.<tag>` (`kid` = identificador da chave, como `k1`;
  o resto é o formato do `secretBox`). AAD = `anamnesis-record:<id da ficha>:<id da
  consulta>:<id do modelo>:<versão da ficha>`: copiado para outra ficha, consulta ou modelo, ou
  devolvido a uma versão anterior, não decifra. Cada edição recifra com a versão nova. O id da
  ficha é gerado no backend antes de cifrar.
- **Chaveiro** (`backend/src/config/env.js` e o módulo de cifra da anamnese): `ANAMNESIS_KEY`
  (base64url de exatamente 32 bytes) e `ANAMNESIS_KEY_ID` (casa com `^k\d{1,3}$`), obrigatórias
  em todos os ambientes; `ANAMNESIS_PREVIOUS_KEYS` opcional (`k1:<chave>,k2:<chave>`), só para
  ler. Tudo vira um `Map` `kid → chave`; o `kid` gravado escolhe a chave, e `kid` fora do mapa é
  erro. A API não inicia se uma chave não tiver 32 bytes, se um `kid` não casar com o padrão ou
  repetir, ou se uma chave for igual à `ADMIN_TOTP_KEY`, à `AUTH_HMAC_KEY` ou a outra do chaveiro.
  **Em produção**, também não inicia com a chave do `.env.example`, a de `backend/test/setup.js`
  ou uma chave de baixa entropia (menos de 16 valores de byte distintos entre os 32). Os testes
  usam a chave fixa de `backend/test/setup.js`.
- **Verificação na subida**: ao iniciar, a API decifra **uma ficha de amostra por `kid`** presente
  no banco. Se alguma falhar (chave errada ou ausente do ambiente), as rotas da anamnese respondem
  **503 `ANAMNESIS_UNAVAILABLE`** até a correção, e o resto do painel funciona. O log diz só o `kid`
  e o nome do erro.
- **Troca de chave**: novo `kid` e nova chave; a antiga vai para `ANAMNESIS_PREVIOUS_KEYS`; tudo o
  que se grava ou edita usa a nova. `npm run admin:anamnesis-rekey -- --check` só confere (quantas
  fichas há por `kid` e se cada uma decifra; não grava). Sem `--check`, recifra as fichas de outro
  `kid` (atualização condicional pela versão; não muda versão nem `edited_at`; imprime só
  contagens; uma linha de auditoria com o total). A chave antiga **só sai do ambiente quando não
  houver mais cópia de segurança do banco cifrada com ela**: o prazo de guarda das chaves antigas
  segue o dos backups, que é pendência da clínica (D31). As cópias das chaves ficam **separadas**
  das cópias do banco.
- **Leitura: ler, auditar, confirmar, decifrar.** `GET /records/:id` lê a linha cifrada e grava
  `anamnesis.record_viewed` na mesma transação, confirma a transação e só então decifra. Se a
  auditoria falhar, nada é decifrado nem sai (500). Se a decifração falhar depois, a tentativa já
  está registrada (500, sem conteúdo).
- **Edição com versão atômica**: um só `UPDATE ... WHERE id = ? AND version = ?` grava o conteúdo
  novo, `version + 1`, `edited_by_staff_id` e `edited_at`; nenhuma linha mudou → 409
  `ANAMNESIS_CHANGED`. A auditoria vai na mesma transação.
- **Consulta anonimizada** (`anonymized_at` preenchido): criar ou editar ficha → 409
  `ANAMNESIS_NOT_ALLOWED`.
- **Texto normalizado**: em título, enunciado, rótulos, opções e respostas, o backend normaliza para
  NFC e **remove** os caracteres de controle de direção (U+202A a U+202E, U+2066 a U+2069) e os de
  largura zero (U+200B a U+200D, U+2060, U+FEFF) antes de conferir os limites e de cifrar. O texto
  mostrado e impresso nunca muda de direção nem esconde caracteres.
- **Em claro** ficam ids, datas, quem criou e editou, versão e o **título do modelo** (para listar
  sem decifrar). O editor avisa: "O título aparece nas listas e fica ligado a cada ficha. Use nome
  genérico, sem doença nem condição, e sem dados de pacientes."
- **Auditoria**: criar, editar e **cada leitura** do conteúdo (inclusive a da impressão) gravam uma
  linha na mesma transação. Só ids e números nos detalhes (17.9). Listas (metadados) não são
  auditadas.
- **`GET` com efeito**: como a leitura grava auditoria, todo `GET` de `/api/admin/anamnesis/*`
  recusa `Sec-Fetch-Site` diferente de `same-origin` (403 `FORBIDDEN_ORIGIN`): uma página do site
  (mesmo site, outro subdomínio) não dispara leituras em nome da equipe. Navegador sem o cabeçalho:
  o `SameSite=Strict` ainda barra outros sites e a resposta nunca é legível por outra origem (sem
  CORS). Risco residual aceito: uma linha falsa de "viu a ficha".
- **Montagem e corpo maior (só aqui, só depois da sessão)**: o roteador da anamnese é montado no
  `app.js` **antes** da cadeia geral `/api/admin`, com cadeia própria: `/api/admin/anamnesis` →
  `adminApi` → `verifyAdminOrigin` → `requireJson` → `cookieParser` → roteador (`requireStaff` →
  `requirePermission` → limitador (`anamnesisRead` nas leituras de ficha, `adminWrite` nas
  escritas) → `express.json({ limit: "128kb" })` → rota) → 404 próprio. O `express.json` de 10 kB
  da cadeia geral nunca roda nesse prefixo; sem sessão, permissão ou cota, o corpo nem é lido. Um
  modelo cheio passa de 10 kB; o resto do painel continua com 10 kB.
- **Limite de leitura**: `anamnesisRead`, 60 leituras de ficha por hora **por pessoa** (chave = id
  da pessoa da equipe), contra cópia em massa por uma conta comprometida; 429 com `Retry-After`.
- **Sem conteúdo em log**: nenhum log com corpo, resposta, enunciado, detalhe ou título; erro de
  cifra registra só o nome do erro; o 422 aponta posições, nunca repete texto.
- **Na tela do painel**: campos do formulário da ficha e do editor de modelo com
  `autocomplete="off"` e `spellcheck="false"` (o corretor do navegador não guarda nem envia texto de
  saúde); nada renderizado com `dangerouslySetInnerHTML`, inclusive na impressão; a ficha aberta
  (ver, editar, imprimir) e o formulário de preencher são **desmontados depois de 10 min sem
  interação** (teclado, ponteiro ou toque), com aviso aos 8 min ("A ficha será fechada em 2 minutos
  sem uso." e "Continuar"). No preenchimento, o que não foi salvo se perde, como no 401. Reabrir é
  uma leitura nova, auditada.
- **Cache e navegador**: `Cache-Control: no-store` (global, seção 2.7). O painel **não tem service
  worker**; se um dia tiver, `/api/admin/anamnesis/*` e as rotas de impressão ficam fora de
  qualquer cache. Nada em `localStorage`, `sessionStorage` ou IndexedDB; as respostas ficam na
  memória da página e saem ao sair, no 401 e no `pageshow` (seção 2.7).
- **Título do PDF sem o nome do paciente (T14), critério bloqueante**: o navegador guarda o título
  no histórico, e o computador da recepção pode ser compartilhado; o histórico passaria a dizer
  quem fez anamnese, mesmo depois da saída. O `<title>` das rotas de impressão é "Anamnese ·
  <modelo> · <data>" (em branco: "Anamnese em branco · <modelo>") e **nunca** contém o nome do
  paciente; um teste confere, e a entrega não é aceita sem ele. O nome continua no cabeçalho do
  papel; quem salva o PDF renomeia o arquivo, se quiser. O design (19.7 e 19.9) foi alinhado.
- **Papel e PDF** saem do sistema; a guarda deles é da clínica (D33). Perto do botão "Imprimir",
  o aviso: "A folha e o PDF têm dados de saúde. Guarde em local protegido e descarte quando não
  precisar mais." (o content-writer pode revisar o texto).

**LGPD.** Base legal e prazo de guarda da ficha ficam **pendentes de orientação da clínica**
(D24); até lá, nada se apaga automaticamente. **Pedido de eliminação**: a anonimização prevista
(seção 7.1: apagar nome e telefone da consulta e gravar `anonymized_at`) **não** anonimiza a ficha,
porque as respostas são texto livre e podem identificar a pessoa. Proposta: a ficha não sai por
pedido automático; a clínica decide caso a caso com orientação jurídica (a LGPD, art. 16, admite
guardar para cumprir obrigação legal ou regulatória; o prazo do prontuário depende dessa
orientação); se decidir apagar, a linha da ficha é apagada inteira e a auditoria fica só com ids
(D25). A Política de Privacidade (fase 6) passa a citar a anamnese, quem acessa, a cifra e o
registro de leituras. O aviso do formulário é o do redator: "Estas respostas são informações de
saúde. Ficam guardadas com acesso restrito e são usadas só para o atendimento."

**Impressão** (design 19.7: rota própria sem a casca, pré-visualização igual ao papel, botão
"Imprimir" com `window.print()`, A4, cabeçalho e rodapé repetidos, sem biblioteca de PDF). Regras
que são deste plano: em branco com `anamnesis.view` (quem preenche também vê; o papel em branco não
tem dado pessoal, salvo o nome quando sai da consulta); preenchida com `anamnesis.view`, e cada
impressão é uma leitura auditada; cabeçalho só com emblema
(`admin/src/assets/brand/emblem.webp`), "Brilhant Clinic", título, paciente e data; registro
profissional, endereço e termo de ciência só com a D26; o selo "Provisório" nunca sai no papel.
A regra de página é **nomeada** (`@page anamnese`, em
`admin/src/components/AnamnesisPaper/print.css`), e só a folha da anamnese a usa: um `@page` sem
nome valeria para qualquer impressão do painel depois que esse CSS fosse carregado.

### 17.6 Estoque (E)

**Feito (backend, 2026-12-07)**: `DELETE /api/admin/stock/items/:id` (apaga o produto sem
registros, `outcome: "DELETED"`; guarda o que tem registro, `outcome: "ARCHIVED"`, com "Restaurar"
pelo `PATCH { active: true }`), auditoria `stock.item_removed` e mensagens com "produto"; seções
6.4, 8.6, 6.2 (giro), 9.2, 12.1 e 12.2 atualizadas.

**Falta (painel)**: as telas de 7.9.1 do design e a ordem **em falta primeiro**, depois os demais,
cada grupo por nome (`Intl.Collator('pt-BR')`), feita no painel (`admin/src/utils/stock.js`); a
API continua devolvendo por nome. Sem quantidade, validade ou valor (D19).

### 17.7 Modelo de dados (uma migration)

Tudo aditivo, numa migration só (`<data>_ampliacao_painel_2026_12_07`). Antes de aplicar, conferir
com `prisma migrate diff` que o SQL tem só `CREATE TABLE`, `ADD COLUMN` nula ou com padrão,
índices, chaves estrangeiras e o `INSERT` de preenchimento abaixo. Nenhum dado existente é apagado
ou alterado.

```prisma
// A. Liberações de cada pessoa da recepção (lista de permissão: o que não está aqui está negado).
// `permission` é texto de uma lista fechada no código (como audit_logs.action), não ENUM.
model StaffPermissionGrant {
  staffUserId String   @map("staff_user_id") @db.Char(36)
  permission  String   @db.VarChar(40)
  createdAt   DateTime @default(now()) @map("created_at") @db.DateTime(3)

  staffUser StaffUser @relation(fields: [staffUserId], references: [id], onDelete: Cascade)

  @@id([staffUserId, permission])
  @@map("staff_permission_grants")
}

// B. Gasto fixo. Meses como DATE no dia 1 (data local, sem fuso, como finance_entries.occurred_on).
model FixedExpense {
  id               String    @id @default(uuid()) @db.Char(36)
  category         String    @db.VarChar(40)
  description      String?   @db.VarChar(140)
  amountCents      Int       @map("amount_cents")
  dayOfMonth       Int       @map("day_of_month") @db.UnsignedTinyInt // 1 a 31, conferido no service
  startMonth       DateTime  @map("start_month") @db.Date
  endMonth         DateTime? @map("end_month") @db.Date // último mês que conta
  marketing        Boolean   @default(false)
  createdByStaffId String    @map("created_by_staff_id") @db.Char(36)
  createdAt        DateTime  @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt        DateTime  @updatedAt @map("updated_at") @db.DateTime(3)

  createdByStaff StaffUser      @relation(fields: [createdByStaffId], references: [id], onDelete: Restrict)
  entries        FinanceEntry[]

  @@map("fixed_expenses")
}

// FinanceEntry ganha (nulos nos lançamentos manuais e nos ganhos):
//   fixedExpenseId String?       @map("fixed_expense_id") @db.Char(36)
//   fixedMonth     DateTime?     @map("fixed_month") @db.Date
//   fixedExpense   FixedExpense? @relation(fields: [fixedExpenseId], references: [id], onDelete: Restrict)
//   @@unique([fixedExpenseId, fixedMonth])  // um lançamento por gasto e mês; os nulos não colidem

// C. Regiões ligadas por procedimento (a linha existe = região ligada).
model ServiceFaceRegion {
  serviceId  String   @map("service_id") @db.Char(36)
  regionKey  String   @map("region_key") @db.VarChar(32) // catálogo no código
  priceCents Int?     @map("price_cents") // nulo = "a confirmar com a clínica"
  createdAt  DateTime @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt  DateTime @updatedAt @map("updated_at") @db.DateTime(3)

  service Service @relation(fields: [serviceId], references: [id], onDelete: Cascade)

  @@id([serviceId, regionKey])
  @@map("service_face_regions")
}

// C. Regiões escolhidas na consulta, com a cópia do preço do momento do pedido.
model AppointmentFaceRegion {
  appointmentId String @map("appointment_id") @db.Char(36)
  regionKey     String @map("region_key") @db.VarChar(32)
  priceCents    Int?   @map("price_cents")

  appointment Appointment @relation(fields: [appointmentId], references: [id], onDelete: Cascade)

  @@id([appointmentId, regionKey])
  @@map("appointment_face_regions")
}
// Appointment ganha: faceRegionsDeferred Boolean @default(false) @map("face_regions_deferred")

// D. Modelo de anamnese. `questions` é JSON em TEXT, validado por Zod na escrita e na leitura.
model AnamnesisTemplate {
  id                String    @id @default(uuid()) @db.Char(36)
  builtinKey        String?   @unique @map("builtin_key") @db.VarChar(40) // nulo = personalizado
  title             String    @db.VarChar(80)
  questions         String    @db.Text // até 60.000 bytes
  version           Int       @default(1)
  active            Boolean   @default(true) // em uso; false = oculto (pronto) ou desativado (personalizado)
  reviewedAt        DateTime? @map("reviewed_at") @db.DateTime(3) // pronto sem revisão = provisório
  reviewedByStaffId String?   @map("reviewed_by_staff_id") @db.Char(36)
  createdByStaffId  String?   @map("created_by_staff_id") @db.Char(36) // nulo = seed
  createdAt         DateTime  @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt         DateTime  @updatedAt @map("updated_at") @db.DateTime(3)

  reviewedByStaff StaffUser?        @relation("AnamnesisTemplateReviewedBy", fields: [reviewedByStaffId], references: [id], onDelete: Restrict)
  createdByStaff  StaffUser?        @relation("AnamnesisTemplateCreatedBy", fields: [createdByStaffId], references: [id], onDelete: Restrict)
  records         AnamnesisRecord[]

  @@map("anamnesis_templates")
}

// D. Ficha preenchida. Conteúdo só cifrado; o id é gerado no backend antes de cifrar (entra no AAD).
model AnamnesisRecord {
  id               String    @id @db.Char(36)
  appointmentId    String    @map("appointment_id") @db.Char(36)
  templateId       String    @map("template_id") @db.Char(36)
  templateTitle    String    @map("template_title") @db.VarChar(80)
  contentEnc       String    @map("content_enc") @db.MediumText // <kid>.v1.<iv>.<cifra>.<tag>
  version          Int       @default(1)
  createdByStaffId String    @map("created_by_staff_id") @db.Char(36)
  createdAt        DateTime  @default(now()) @map("created_at") @db.DateTime(3)
  editedByStaffId  String?   @map("edited_by_staff_id") @db.Char(36)
  editedAt         DateTime? @map("edited_at") @db.DateTime(3)

  appointment    Appointment       @relation(fields: [appointmentId], references: [id], onDelete: Restrict)
  template       AnamnesisTemplate @relation(fields: [templateId], references: [id], onDelete: Restrict)
  createdByStaff StaffUser         @relation("AnamnesisRecordCreatedBy", fields: [createdByStaffId], references: [id], onDelete: Restrict)
  editedByStaff  StaffUser?        @relation("AnamnesisRecordEditedBy", fields: [editedByStaffId], references: [id], onDelete: Restrict)

  @@unique([appointmentId, templateId]) // uma ficha por modelo em cada consulta
  @@index([templateId])
  @@map("anamnesis_records")
}
```

Relações de volta: `StaffUser` (`permissionGrants`, `fixedExpenses`, `anamnesisTemplatesCreated`,
`anamnesisTemplatesReviewed`, `anamnesisRecordsCreated`, `anamnesisRecordsEdited`),
`Service.faceRegions`, `Appointment.faceRegions`, `Appointment.anamnesisRecords` e
`FixedExpense.entries`.

**Preenchimento na migration** (SQL padrão, igual no MySQL, no MariaDB e no Postgres): para cada
uma das seis liberações padrão, `INSERT INTO staff_permission_grants (staff_user_id, permission,
created_at) SELECT id, '<permissão>', CURRENT_TIMESTAMP(3) FROM staff_users WHERE role =
'RECEPTION'`. Os modelos prontos **não** entram pela migration, e sim pelo seed (o texto ainda será
revisado pela Brunna).

**`onDelete`**: liberações e regiões do procedimento saem com a conta ou o procedimento (`Cascade`;
são parte deles); regiões da consulta, idem (`Cascade`; consultas não se apagam, só se anonimizam);
lançamento gerado aponta para o gasto fixo com `Restrict` (o service apaga os lançamentos antes do
gasto); ficha aponta para consulta e modelo com `Restrict` (dado de saúde nunca some por efeito
colateral); as referências à equipe, `Restrict`, como as demais.

**Consultas e índices**

| Consulta | Índice |
| --- | --- |
| Liberações da pessoa, a cada requisição (junto com a sessão) | PK `(staff_user_id, permission)` |
| Meses já gerados dos gastos fixos | único `(fixed_expense_id, fixed_month)` |
| Fixo × variável nos totais do mês | `finance_entries (occurred_on)` (existe) |
| Regiões ligadas (site e painel; tabela pequena) | PK `(service_id, region_key)` |
| Regiões das consultas de uma lista (agenda, histórico), numa consulta só por lista (sem N+1) | PK `(appointment_id, region_key)` |
| Fichas de uma consulta | único `(appointment_id, template_id)` |
| Fichas anteriores (parte das fichas, tabela pequena, e filtra pelo telefone) | PKs de `appointments` e `users`; reavaliar com volume |

**O que muda em `docs/banco-de-dados.md`** (database-engineer): seção nova com as seis tabelas e as
colunas novas; a lista de tipos portáveis ganha `MEDIUMTEXT` (só `anamnesis_records.content_enc`,
como o `MEDIUMBLOB` da foto) e o uso de `DATE` passa a incluir `fixed_expenses.start_month`,
`end_month` e `finance_entries.fixed_month`; JSON guardado em `TEXT` (sem tipo `JSON`, regra que já
existe); o preenchimento das liberações; a retenção (anamnese sem exclusão automática até D24 e
D25); a ordem de limpeza nos testes; a nota para o Postgres (4D.6).

### 17.8 Contrato da API

Formato, sessão, `Origin`, `.strict()`, 401, 403 sem dado, 404 e 422 como na seção 8. Datas locais
`AAAA-MM-DD`, meses `AAAA-MM`, dinheiro em centavos.

**Equipe** (`staff.manage`; prefixo `/api/admin`)

| Método e rota | Entrada | Sucesso | Erros |
| --- | --- | --- | --- |
| `GET /staff` (muda) | — | cada `Staff` ganha `permissions`: `null` na proprietária; na recepção, as liberáveis ligadas, em ordem alfabética (base do "5 de 8") | |
| `GET /staff/:id/permissions` (nova) | — | `{ staffId, permissions }` (o estado de agora, para abrir a folha) | 403 (própria conta ou proprietária); 404 |
| `PUT /staff/:id/permissions` (nova) | `{ permissions: [liberável], reauthCode }`: o conjunto **inteiro**; sem repetição; `anamnesis.fill` só com `anamnesis.view` | 200 `{ staff }` | 401 `REAUTH_FAILED`; 403; 404; 422 (fora das liberáveis, inclusive `offsite.withdraw` e as nunca liberáveis; repetição; `fill` sem `view`); 429 |
| `GET /auth/me` (muda; `account.self`) | — | `permissions` = lista efetiva | |

**Financeiro** (`finance.view` para ler, `finance.manage` para escrever; todo `GET` de
`/finance/*` recusa `Sec-Fetch-Site` diferente de `same-origin` com 403 `FORBIDDEN_ORIGIN`; as rotas
que geram meses podem dar 503 `SERVICE_BUSY`, 17.3)

| Método e rota | Entrada | Sucesso | Erros |
| --- | --- | --- | --- |
| `GET /finance/fixed-expenses` | — | `{ currentMonth, fixedExpenses: [FixedExpense] }`, os em vigor primeiro (por categoria), depois os encerrados | |
| `POST /finance/fixed-expenses` | `{ category, description?, amountCents, dayOfMonth, startMonth, endMonth?, marketing? }` | 201 `{ fixedExpense }` (meses devidos já gerados) | 409 `FIXED_EXPENSE_LIMIT` (50 vigentes); 422 |
| `PATCH /finance/fixed-expenses/:id` | parcial de `{ category, description, amountCents, dayOfMonth, marketing, endMonth \| null }`; `startMonth` dá 422 | 200 `{ fixedExpense }` | 404; 409 `FIXED_EXPENSE_ENDED`; 422 |
| `POST /finance/fixed-expenses/:id/end` | — | 200 `{ fixedExpense }` (`endMonth` = mês atual; repetir não muda nada) | 404; 409 `FIXED_EXPENSE_ENDED` |
| `DELETE /finance/fixed-expenses/:id` | — | 200 `{ removedEntries }` | 404 |
| `GET /finance/entries` (muda) | + `expenseType?` = `FIXED` \| `VARIABLE` (sem `kind` ou com `EXPENSE`; com `INCOME`: 422) | cada `FinanceEntry` ganha `fixedExpense: { id, dayOfMonth } \| null` | |
| `PATCH` e `DELETE /finance/entries/:id` (mudam) | — | | lançamento gerado: 409 `FIXED_EXPENSE_ENTRY` |
| `GET /finance/dashboard` (muda) | — | `totals` e cada grupo de `expenseByCategory` ganham `fixedExpenseCents` e `variableExpenseCents` | |
| `GET /finance/indicators` (muda) | — | `F` ganha `fixedExpenseCents` e `variableExpenseCents` | |
| `GET /finance/appointments/:id/income` (muda) | — | + `suggestion: { source: "REGIONS" \| "SERVICE" \| null, regions: [{ key, label, priceCents \| null }], regionsWithoutPrice }`; `suggestedAmountCents` pela regra de 17.4 | |

`FixedExpense = { id, category, description, amountCents, dayOfMonth, startMonth, endMonth | null,
marketing, ended, generatedMonths, createdAt, updatedAt }` (`ended` = `endMonth` antes do mês
atual). A tela de Financeiro lista só os em vigor (design 19.3).

**Configurações e agenda**

| Método e rota | Permissão | Entrada | Sucesso | Erros |
| --- | --- | --- | --- | --- |
| `GET /settings/services` (muda) | `settings.manage` | — | cada procedimento ganha `faceRegions: [{ key, label, enabled, priceCents \| null }]`, as 11 do catálogo, na ordem | |
| `PATCH /settings/services/:id` (muda) | `settings.manage` | + `faceRegions?: [{ key, priceCents \| null }]`: o conjunto **inteiro** ligado (0 a 11; vazio = sem rosto); chave do catálogo, sem repetição; preço 1 a 100.000.000 ou nulo. Numa transação com os outros campos | 200 `{ service }` | 404; 422 (inclui procedimento que ficaria com regiões e `priceCents` juntos) |
| `GET /services` (muda) | `agenda.view` | — | cada procedimento ganha `faceRegions: [{ key, label }]` (só as ligadas, **sem preço**) | |
| `GET /appointments`, `/appointments/pending`, `/appointments/:id` e as respostas das ações (mudam) | `agenda.view` | — | `Appointment` ganha `faceRegions: [{ key, label }]` e `faceRegionsDeferred` (**sem preço**) | |
| `POST /appointments` (muda) | `offsite.create` | + `faceRegions?: [chave]` (0 a 11, sem repetição) | 201 | 409 `FACE_REGIONS_CHANGED`; 422 |

**Site do paciente** (cadeia `/api`, sessão do paciente)

| Método e rota | Entrada | Sucesso | Erros |
| --- | --- | --- | --- |
| `GET /api/services` (muda) | — | cada procedimento ganha `faceRegions: [{ key, label, priceCents \| null }]` (só as ligadas, na ordem do catálogo; `[]` = sem rosto) | |
| `POST /api/appointments` (muda) | + `faceRegions?: [chave]` (1 a 11, sem repetição), `displayedTotalCents?: inteiro \| null` (obrigatório quando há regiões; só para conferir), `faceRegionsDeferred?: boolean` | 201; o agendamento ganha `faceRegions: [{ key, label }]` e `faceRegionsDeferred` | 409 `FACE_REGIONS_CHANGED` (inclui total diferente do recalculado); 422 (os dois juntos, chave fora do catálogo, repetição, total sem regiões, campo a mais, inclusive outro campo de preço) |
| `GET /api/appointments` (muda) | — | cada agendamento ganha `faceRegions: [{ key, label }]` e `faceRegionsDeferred`; **nenhum preço** | |

**Anamnese** (prefixo `/api/admin/anamnesis`, cadeia própria montada antes da geral; todo `GET` com
`Sec-Fetch-Site` estrito; corpo de até 128 kB lido depois de sessão, permissão e limitador; se a
verificação das chaves na subida falhou, todas as rotas dão 503 `ANAMNESIS_UNAVAILABLE`)

| Método e rota | Permissão | Entrada | Sucesso | Erros |
| --- | --- | --- | --- | --- |
| `GET /templates` | `anamnesis.view` | — | `{ templates: [{ id, title, builtin, active, provisional, version, questionCount, updatedAt }] }`: os em uso; com `anamnesis.templates`, todos. Prontos primeiro, depois por título | |
| `GET /templates/:id` | `anamnesis.view` | — | `{ template: { id, title, builtin, active, provisional, reviewedAt, version, questions } }` | 404 (inexistente, ou fora de uso para quem não tem `anamnesis.templates`) |
| `POST /templates` | `anamnesis.templates` | `{ title, questions }` | 201 `{ template }` | 422 |
| `PUT /templates/:id` | `anamnesis.templates` | `{ title, questions, version }` | 200 `{ template }` (versão + 1) | 404; 409 `ANAMNESIS_TEMPLATE_BUILTIN`; 409 `ANAMNESIS_TEMPLATE_CHANGED`; 422 |
| `PATCH /templates/:id` | `anamnesis.templates` | `{ active }` | 200 `{ template }` | 404; 422 |
| `POST /templates/:id/review` | `anamnesis.templates` | — | 200 `{ template }` (grava quem e quando; repetir não muda) | 404; 422 (modelo personalizado, que não tem revisão) |
| `GET /appointments/:appointmentId/records` | `anamnesis.view` | — | `{ records: [RecordSummary], previous: [PreviousRecord] }` | 404; 403 (recepção fora da janela) |
| `GET /records/:id` | `anamnesis.view` | — | `{ record: Record }` + auditoria `anamnesis.record_viewed` na mesma transação | 404; 403 (janela); 429 (`anamnesisRead`) |
| `POST /records` | `anamnesis.fill` | `{ appointmentId, templateId, templateVersion, answers }` | 201 `{ record: Record }` | 404 (consulta, ou modelo fora de uso); 403 (janela); 409 `ANAMNESIS_NOT_ALLOWED` (estado ou consulta anonimizada); 409 `ANAMNESIS_EXISTS`; 409 `ANAMNESIS_TEMPLATE_CHANGED`; 422 |
| `PUT /records/:id` | `anamnesis.fill` | `{ version, answers }` | 200 `{ record: Record }` | 404; 403 (janela); 409 `ANAMNESIS_CHANGED`; 409 `ANAMNESIS_NOT_ALLOWED` (consulta anonimizada); 422 |

```text
Question       { label, type: "SIM_NAO"|"SIM_NAO_DETALHE"|"TEXTO_CURTO"|"TEXTO_LONGO"|"ESCOLHA_UNICA"|"MULTIPLA_ESCOLHA",
                 detailLabel | null, required, options: [{ label, exclusive }],
                 showWhen: null | { optionIndex } | { answer: true } }
RecordSummary  { id, appointmentId, templateId, templateTitle, version, createdAt, createdBy: { id, name },
                 editedAt | null, editedBy: { id, name } | null }
PreviousRecord { id, appointmentId, startsAt, serviceName, patientName, templateTitle, createdAt }
Record         { ...RecordSummary, appointment: { id, startsAt, service: { name }, professional: { name },
                 patient: { name } }, templateVersion, questions: [Question], answers: [resposta | null] }
```

`answers` tem o tamanho e a ordem de `questions` (formato de cada resposta em 17.5). O `Record` não
traz telefone nem e-mail.

**Códigos de erro novos**: 409 `FIXED_EXPENSE_ENTRY`, `FIXED_EXPENSE_ENDED`, `FIXED_EXPENSE_LIMIT`,
`FACE_REGIONS_CHANGED`, `ANAMNESIS_TEMPLATE_BUILTIN`, `ANAMNESIS_TEMPLATE_CHANGED`,
`ANAMNESIS_NOT_ALLOWED`, `ANAMNESIS_EXISTS` e `ANAMNESIS_CHANGED`; 503 `ANAMNESIS_UNAVAILABLE`. Já
existem e passam a valer aqui: 413 `PAYLOAD_TOO_LARGE`, 503 `SERVICE_BUSY` e 403
`FORBIDDEN_ORIGIN`.

**Limitador novo**: `anamnesisRead`, 60 por hora por pessoa da equipe (chave = id da pessoa), só em
`GET /records/:id`.

### 17.9 Auditoria

Ações novas em `backend/src/modules/audit/audit.actions.js` (esquema Zod `.strict()` por ação;
nenhuma grava IP).

| Ação | `entity_type` | `details` |
| --- | --- | --- |
| `staff.permissions_changed` | `staff_user` (a pessoa alterada) | `{ granted: [liberável], revoked: [liberável] }` (ao menos uma mudança) |
| `finance.fixed_expense_created` | `fixed_expense` | `{ marketing, generatedMonths }` |
| `finance.fixed_expense_updated` | `fixed_expense` | `{ fields: [category \| description \| amountCents \| dayOfMonth \| marketing \| endMonth] }` |
| `finance.fixed_expense_ended` | `fixed_expense` | sem detalhes (o campo `removedCurrentMonth` saiu na implementação) |
| `finance.fixed_expense_deleted` | `fixed_expense` | `{ removedEntries }` |
| `settings.service_updated` (muda) | `service` | `fields` passa a aceitar `faceRegions` |
| `anamnesis.template_created` | `anamnesis_template` | `{ questions }` |
| `anamnesis.template_updated` | `anamnesis_template` | `{ version, questions }` |
| `anamnesis.template_visibility_changed` | `anamnesis_template` | `{ active }` |
| `anamnesis.template_reviewed` | `anamnesis_template` | sem detalhes |
| `anamnesis.record_created` | `anamnesis_record` | `{ appointmentId, builtinTemplate }` |
| `anamnesis.record_updated` | `anamnesis_record` | `{ appointmentId, version }` |
| `anamnesis.record_viewed` | `anamnesis_record` | `{ appointmentId }` |
| `anamnesis.records_rekeyed` | `anamnesis_record` (sem `entity_id`; autor nulo = script) | `{ count }` |
| `anamnesis.record_deleted` | `anamnesis_record` (autor nulo = script, por decisão jurídica) | `{ appointmentId }` |

`staff.permissions_changed` também é gravada por "Desativar" e "Redefinir acesso" quando a pessoa
tinha `anamnesis.view` ou `anamnesis.fill` (só `revoked`), na mesma transação (17.2).
| `stock.item_removed` (feita) | `stock_item` | `{ outcome }` |

Valores, categorias, descrições, títulos, enunciados e respostas **nunca** entram. "Encerrar" pelo
`PATCH` com `endMonth` grava `finance.fixed_expense_updated`; pelo botão, `finance.fixed_expense_ended`.
A tela de Auditoria ganha os textos ("Mudou as permissões de <pessoa>: ligou …, desligou …", "Viu
uma anamnese"; imprimir é ver). Retenção: 12 meses (D10), salvo decisão diferente para as leituras
da anamnese (D27).

### 17.10 Telas

A aparência, os textos e os estados de cada tela estão na seção 19 do design (permissões 19.2;
gastos fixos e Vendas 19.3; regiões no painel 19.4; modelos 19.5; ficha 19.6; impressão 19.7;
navegação 19.8) e, no site, em `docs/design-area-do-paciente.md` (o rosto). Valem também os estados
comuns da seção 9.2. O que este plano fixa:

| Tela | Regra |
| --- | --- |
| Equipe → "Permissões" | Abre com `GET /staff/:id/permissions`; salva com `PUT` e o código; "Preencher anamnese" só com "Ver" (a API também recusa) |
| Financeiro → "Gastos fixos" | Lista os em vigor; "Encerrar" = `POST /end`; o lançamento gerado não tem "Corrigir" nem "Apagar", só "Editar gasto fixo"; acréscimo de "Apagar gasto fixo" na folha (17.3) |
| Configurações → procedimento | Interruptor "Cobrar por região do rosto": ligado, a folha envia `faceRegions` e `priceCents: null` no mesmo `PATCH`; desligado, `faceRegions: []` |
| Folha da consulta | "Regiões escolhidas" com os nomes, "A decidir na consulta" (`faceRegionsDeferred`) ou "Nenhuma região escolhida"; sem preço; bloco Anamnese com as fichas desta consulta e as anteriores (17.5) |
| Nova consulta | "Regiões (opcional)" depois do procedimento (acréscimo ao design) |
| Diálogo de valor | Bloco "Regiões escolhidas" com o preço copiado de cada uma e a "Soma" (`suggestion`) |
| Anamneses (`/anamneses`) | Menu e lista com `anamnesis.templates` (design 19.8): a recepção usa a anamnese pela folha da consulta. "Revisei" nos prontos provisórios |
| Rotas | `/anamneses`, `/anamneses/modelos/novo`, `/anamneses/modelos/:id` (`anamnesis.templates`); `/anamneses/modelos/:id/imprimir` (`anamnesis.view`); `/anamneses/ficha/nova?consulta=<id>` e `/anamneses/ficha/:id/editar` (`anamnesis.fill`); `/anamneses/ficha/:id` e `/anamneses/ficha/:id/imprimir` (`anamnesis.view`). As duas de impressão fora do `AdminLayout` |
| Preencher, ver e editar | Renova a sessão ao digitar (17.5); a pergunta escondida não é enviada; exclusiva desmarca as outras; 409 de cada tipo com o texto do design; `autocomplete="off"` e `spellcheck="false"`; fecha depois de 10 min sem interação, com aviso aos 8 min |
| Impressão | Título do documento sem o nome do paciente (T14, bloqueante); aviso de PDF perto de "Imprimir" |
| Site → Agendar | Rosto e a mesma escolha numa lista de caixas de marcar (o controle acessível); preço por região ou "a confirmar com a clínica"; total só das que têm preço; "Prefiro decidir na consulta" exclusivo; "Agendar" só com a escolha feita; 409 `FACE_REGIONS_CHANGED` recarrega, mantém a data e limpa as regiões; procedimento sem regiões segue o fluxo de hoje |
| Site → resultado, Minha agenda e Histórico | Só os nomes das regiões ou "Regiões: a definir na consulta"; sem preço, sem "pago" |

### 17.11 Plano de testes

Regras da seção 12: banco `*_test`, dados fictícios, relógio injetado, nada enviado. **Um banco de
testes só**: os dois agentes de backend nunca rodam a suíte ao mesmo tempo (o agente principal dá a
vez).

**Backend (Vitest + Supertest)**

| Grupo | Casos obrigatórios |
| --- | --- |
| Permissões | `effectivePermissions` (proprietária fixa e indiferente à tabela; recepção = sempre + liberadas; `offsite.withdraw` só com `offsite.create`; linha `finance.view` inserida à mão é ignorada); liberação revogada no banco → a **próxima** requisição dá 403, sem novo login; liberada → 200; `/auth/me` com a lista efetiva; convite com as seis padrão e sem anamnese; `PUT` sem código ou com código errado → 401 e nada muda; cada nunca liberável, `offsite.withdraw` sozinha, repetição e `fill` sem `view` → 422; alvo proprietária ou a própria conta → 403; recepção chamando → 403; diferença auditada e "sem mudança" sem auditoria; dois `PUT` paralelos → as duas linhas com as diferenças reais; para cada liberável desligada, as rotas dela dão 403 e `allowedActions` não traz a ação; linha `anamnesis.fill` sem `anamnesis.view` na tabela → `fill` descartada na leitura; desativar e redefinir acesso removem as duas de anamnese (e só elas), com `staff.permissions_changed` |
| Gasto fixo | Cadastro gera do início ao mês atual; retroativo de 12 meses aceito e de 13 recusado; início futuro só gera quando o mês chega (relógio avançado); dia 31 em fevereiro (comum e bissexto) e em abril; virada de mês no fuso (23:00 de 30/11 local = 02:00 de 01/12 UTC é novembro); duas leituras paralelas → um lançamento por mês; edição muda o mês atual e não o anterior; "Encerrar" grava o mês atual; fim = mês anterior apaga só o mês atual; fim antes do mês anterior → 422; gasto encerrado → 409; lançamento gerado: `PATCH` e `DELETE` → 409; apagar remove todos os gerados; totais e grupos por categoria com fixo + variável = gastos; ROI e CAC com fixo marcado como divulgação; filtro `expenseType`; recepção → 403 em todas as rotas novas; varredura de dinheiro com as chaves novas; 51º gasto fixo vigente → 409 `FIXED_EXPENSE_LIMIT`; dia 0, 32, fracionado e valor 0 → 422; `POST` e `PATCH /finance/entries` com `fixedExpenseId` ou `fixedMonth` → 422; `GET` de `/finance/*` com `Sec-Fetch-Site: same-site` → 403 e nada gerado; violação de chave única numa geração paralela tratada fora da transação; `P2034` simulado repete uma vez e, de novo, dá 503 `SERVICE_BUSY` |
| Regiões | `PATCH` com `faceRegions` (chave fora do catálogo, repetição, preço 0, negativo, acima do máximo → 422; nulo aceito; regiões com `priceCents` → 422; auditoria com `faceRegions` nos campos e sem valor); `GET /api/services` só com as ligadas, na ordem; pedido com regiões copia os preços; mudar o preço ou desligar depois não muda a consulta; "decidir na consulta"; os dois juntos → 422; nenhum com regiões ligadas → 409; região desligada → 409; procedimento sem regiões com regiões → 409; preço enviado pelo paciente (fora `displayedTotalCents`) → 422; `displayedTotalCents` diferente do recalculado (preço mudou entre a tela e o pedido) → 409 e nada gravado; total sem regiões → 422; duração igual; respostas do paciente sem chave de preço; **canário de região** (preço 987655 numa região: nenhuma rota da agenda, dos indicadores, do estoque ou do paciente o traz, nos dois perfis); consulta por fora com e sem regiões e com região desligada → 409; sugestão de valor (todas com preço, parte, nenhuma → preço do procedimento, nada → `null`; sempre o preço copiado) |
| Anamnese: cifra e ambiente | Ida e volta; AAD de outra ficha, consulta, modelo ou versão falha; chave errada; `kid` desconhecido; leitura com chave anterior pelo chaveiro; formato adulterado; a API não inicia com chave ausente, de tamanho errado, `kid` fora de `^k\d{1,3}$` ou repetido, chave igual à `ADMIN_TOTP_KEY`, à `AUTH_HMAC_KEY` ou a outra do chaveiro; em produção simulada, também com a chave do `.env.example`, a de `test/setup.js` e uma de baixa entropia; verificação na subida: amostra de um `kid` sem chave no ambiente → rotas da anamnese 503 `ANAMNESIS_UNAVAILABLE` e o resto do painel 200; `admin:anamnesis-rekey -- --check` conta e confere sem gravar |
| Anamnese: modelos | Cada tipo e cada limite; `detailLabel` só em `SIM_NAO_DETALHE`; opções só nas de escolha, sem repetir; `exclusive` só em `MULTIPLA_ESCOLHA`; `showWhen` só da 2ª em diante, só sobre a anterior, com opção existente ou "Sim"; teto de 60.000 bytes; pronto → 409 no `PUT`; versão diferente → 409; fora de uso: 404 para a recepção com `view`, visível para a proprietária; revisão grava quem e quando e personalizado dá 422; seed duas vezes não duplica nem muda versão nem revisão; texto mudado soma 1 à versão e zera a revisão sem mexer em "em uso"; os prontos saem com a condição da pergunta 3 e as três exclusivas |
| Anamnese: fichas | Matriz (sem `view` → 403 em tudo; `view` sem `fill` → 403 em `POST` e `PUT`); janela da recepção; estados (falta e pedido → 409); uma por modelo e consulta (paralelo → 201 e 409); versão do modelo diferente → 409; obrigatória visível sem resposta → 422 com posições e **sem** o texto enviado; escondida não é obrigatória e preenchida → 422; exclusiva com outra → 422; quebra de linha só em texto longo; detalhe só com "Sim"; índice fora do intervalo → 422; **canário de saúde** ("CANARIO-SAUDE-7319" não aparece em claro no banco, em nenhum log capturado no sucesso, no 422 e no 500, na auditoria nem no corpo do 422); cada `GET` da ficha grava uma linha de auditoria, e com a gravação falhando a resposta é 500 sem conteúdo e sem decifrar (espião na função de decifrar); decifração que falha depois do registro → 500 com a linha de auditoria gravada; `Sec-Fetch-Site: same-site` num `GET` → 403; `no-store`; corpo de 100 kB chega à validação na anamnese (422, não 413) e dá 413 no resto do painel; corpo grande sem sessão, sem permissão ou sem cota → 401, 403 ou 429 sem ler o corpo; edição com versão velha → 409, e duas edições paralelas com a mesma versão → uma 200 e uma 409; consulta anonimizada → 409 ao criar e ao editar; caracteres de direção e de largura zero removidos antes dos limites e da cifra; anteriores trazem o nome do paciente daquela consulta; `admin:anamnesis-delete` pede confirmação, apaga só a ficha indicada e grava `anamnesis.record_deleted`; editar o modelo depois não muda a ficha; anteriores (mesmo `patient_id`; mesmo telefone e nome com acento e maiúsculas diferentes; mesmo telefone e outro nome fica fora; anonimizada fica fora; janela da recepção); 61ª leitura na hora → 429; `admin:anamnesis-rekey` recifra, não muda versão nem `edited_at`, é idempotente e imprime só contagens |
| Auditoria | Cada ação nova com chave fora do esquema → a gravação falha; nenhum detalhe com texto livre |

**Painel (`admin/`, Vitest)**

| Grupo | Casos |
| --- | --- |
| Permissões | Os estados de 19.2; "Preencher" desabilitada sem "Ver" e desligada junto; o envio leva o conjunto inteiro e o código; "Nada foi alterado."; 401 do código; 403 em qualquer chamada e a volta à aba relêem `/auth/me` e escondem tela e botão |
| Financeiro | Formulário e estados de 19.3; "Encerrar"; "Apagar gasto fixo" com a contagem; chip "Gasto fixo" e "Gasto variável"; lançamento gerado só com "Editar gasto fixo"; filtro de quatro opções; totais e colunas de Vendas; sugestão do diálogo de valor com a soma; a recepção não chama rota nova de `/finance` |
| Regiões | Interruptor mestre e 11 regiões (19.4); envio de `faceRegions` com `priceCents: null`; nomes na folha da consulta, sem preço; "A decidir na consulta"; Nova consulta envia as regiões marcadas; 409 recarrega |
| Anamnese | Lista por permissão e chips (Provisório, Em uso, Oculto, Desativado), "Revisei"; editor (adicionar, subir e descer com o foco, excluir, tipos, opções, exclusiva, "Mostrar esta pergunta" que volta a "Sempre", limites, saída sem salvar); preenchimento (cada tipo, detalhe com "Sim", condicional que aparece e não é enviada escondida, exclusiva, obrigatórias com foco no primeiro erro, cada 409, renovação da sessão no máximo a cada 5 min e só com digitação); ficha e edição; impressão (emblema, cabeçalho, em branco × preenchida, condicional, assinaturas, selo provisório fora do papel, aviso de PDF perto de "Imprimir"); **título das rotas de impressão sem o nome do paciente (bloqueante)**; campos da ficha e do editor com `autocomplete="off"` e `spellcheck="false"`; ficha desmontada depois de 10 min sem interação, com aviso aos 8 min (relógio falso); nenhum `dangerouslySetInnerHTML` (texto com marcação aparece como texto); anteriores com o nome do paciente; aviso novo do título do modelo; nada em `localStorage` ou `sessionStorage` (espião); 401 e "Sair" desmontam a ficha; as 8 rotas na matriz de permissões |
| Estoque | 7.9.1 e a ordem "em falta" primeiro (linha "Estoque" da seção 12.2) |

**Site (`frontend/`, Vitest)**: escolha por teclado na lista; desenho e lista sincronizados;
"decidir na consulta" exclusivo; total só com as que têm preço; "a confirmar com a clínica"; nenhuma
com preço; "Agendar" só com escolha; o pedido leva `faceRegions` com o `displayedTotalCents` que a tela mostrou, ou `faceRegionsDeferred`; 409
recarrega e limpa; procedimento sem regiões igual a hoje; cartões e resultado só com os nomes;
`schedulingApi` confere o formato novo; nenhum texto com "pago" ou "cobrança".

**Manual (navegador)**: só teclado e NVDA na folha de permissões, no rosto do site, no editor de
modelo e no preenchimento; impressão preenchida e em branco no Chrome e no Firefox (A4, quebra de
página, emblema, tema escuro imprime claro); 320 a 1440 px; movimento reduzido; contraste dos
chips novos.

**Abuso (security-tester, só local, com autorização escrita)**: recepção liberando permissão para
si ou enviando nunca liberáveis; lista antiga de `/auth/me` usada contra rota revogada; ficha de
consulta fora da janela e de outra consulta (IDOR); `GET` forjado a partir do site; corpo grande sem
sessão; XSS em título, enunciado, opção, resposta e na página de impressão; preço enviado pelo
paciente; região de outro procedimento; regiões e "decidir" juntos; leitura em massa de fichas
(limite e auditoria); logs sem dado de saúde.

### 17.12 Divisão do trabalho

Regra da seção 13: cada arquivo tem um dono por etapa; etapas paralelas têm arquivos disjuntos. A
contagem de testes de base é a do início de cada etapa, anotada pelo agente principal.

**Etapa 0 — feita**: backend do estoque (17.6).

**Etapa 1 — security-engineer** (nenhum arquivo): revisão de 17.2 (lista de permissão,
reautenticação), 17.3 (o `GET` que gera meses), 17.4 (preço fora da agenda e do paciente) e 17.5
inteira. Aceite: cada ponto aprovado ou com mudança; nada alto pendente.

**Etapa 2 — em paralelo**

| Agente | Arquivos | Aceite |
| --- | --- | --- |
| database-engineer | `backend/prisma/schema.prisma`, `backend/prisma/migrations/<data>_ampliacao_painel_2026_12_07/`, `docs/banco-de-dados.md`, `backend/test/helpers.js` (`resetDb` com as tabelas novas, na ordem das chaves) | `npm run db:validate`; SQL só aditivo mais o `INSERT` de preenchimento (conferido no arquivo); `npm run db:migrate` no banco de desenvolvimento e `PRISMA_DB=test npm run db:deploy` no de testes; `npm run db:generate`; suíte do backend com a mesma contagem de antes, sem mudar teste; seis liberações por recepção existente conferidas por consulta |
| ui-ux-designer (site) | `docs/design-area-do-paciente.md` (rosto) | Desenho com as 11 chaves; lista acessível; 320 px |
| ui-ux-designer (painel) | `docs/design-painel-administrativo.md` | Ajustes da seção 19 a este plano: "Apagar gasto fixo", "Regiões (opcional)" na Nova consulta, "Revisei", "A decidir na consulta", menu da anamnese só da proprietária com impressão em branco por `anamnesis.view`, título do PDF sem nome |

**Etapa 3 — backend, dois agentes em paralelo** (depois da etapa 2; a suíte roda um de cada vez)

| Agente | Dono exclusivo de | Tarefas, em ordem |
| --- | --- | --- |
| backend A | `backend/src/modules/staff/**` (inclui `staff.permissions.js`, `staff.middleware.js` e `staff.routes.matrix.test.js`), `backend/src/modules/agenda/agenda.actions.js`, `backend/src/modules/finance/**`, `backend/src/modules/indicators/**`, `backend/src/modules/audit/audit.actions.js`, `backend/test/staff.js` | **A1** núcleo das permissões (`effectivePermissions`, `hasPermission(staff, …)`, `findStaffSession` com as liberações, `/auth/me`, ids `anamnesis.*`) e **todas** as ações de auditoria de 17.9, inclusive as do B (B não toca o arquivo). **A2** `GET`/`PUT /staff/:id/permissions`, `permissions` no `Staff`, padrão no convite, desativar e redefinir acesso removendo as duas de anamnese. **A3** gasto fixo (teto de 50, travas em ordem de id, `P2002` fora da transação, `P2034` com uma repetição, `Sec-Fetch-Site` estrito nos `GET` de `/finance/*`). **A4** fixo × variável nos totais e indicadores; sugestão pelas regiões (lê `appointment_face_regions`; não depende do código do B) |
| backend B | `backend/src/modules/faceRegions/**` (novo), `backend/src/modules/anamnesis/**` (novo), `backend/src/modules/settings/**`, `backend/src/modules/services/**`, `backend/src/modules/appointments/**`, `backend/src/modules/agenda/**` **menos** `agenda.actions.js`, `backend/src/app.js`, `backend/src/routes/admin.js`, `backend/src/config/env.js`, `backend/.env.example`, `backend/test/setup.js`, `backend/prisma/seed.js`, `backend/scripts/anamnesis-rekey.js`, `backend/scripts/anamnesis-delete.js`, `backend/package.json` | **B1** regiões: catálogo, `PATCH` de configurações, `/api/services`, pedido do paciente (com `displayedTotalCents`), agenda e consulta por fora. **B2** (depois da A1) anamnese base: chaveiro e verificação na subida (503), cifra com o AAD completo, texto normalizado, modelos (com condição, exclusivas e revisão), seed dos prontos, cadeia própria da anamnese no `app.js` antes da geral (`express.json` de 128 kB só depois de sessão, permissão e limitador). **B3** fichas: criar, editar com versão atômica, ler na ordem ler-auditar-confirmar-decifrar, consulta anonimizada, anteriores com o nome, `Sec-Fetch-Site`, matriz própria (`anamnesis.routes.matrix.test.js`). **B4** `admin:anamnesis-rekey` (com `--check`), `admin:anamnesis-delete` e o limitador `anamnesisRead` em `backend/src/middlewares/rateLimiters.js`, **só depois que a outra sessão liberar esse arquivo** (o agente principal avisa) |

Aceite de cada tarefa: os casos dela em 17.11 existem e passam; `npm test` e `npm run lint` em
`backend/` sem erro; nenhuma resposta fora de `/finance` e `/settings/services` com chave de
dinheiro.

**Etapa 4 — frontend, três agentes em paralelo** (cada tarefa depois da fatia de backend dela; antes
disso, com respostas simuladas). Os componentes de base do design 19.11 (`SwitchField`,
`OptionListField`, máscaras `dayOfMonthMask` e `monthMask` em `utils/inputMask.js`) são do **admin
A**, na primeira tarefa; o admin B os usa depois.

| Agente | Dono exclusivo de | Tarefas |
| --- | --- | --- |
| admin A | `admin/src/pages/{Team,Finance,Sales,Indicators,Stock}/**`; `admin/src/components/{StaffCard,EntriesList,EntryForm,KindChip,IncomeDialog,IndicatorCard,CategoryExpenseChart,StockRow,StockItemForm,ChoiceField}/**`; novos `SwitchField`, `OptionListField`, `PermissionsSheet`, `FixedExpenseForm`, `FixedExpensesList`; `admin/src/services/{teamApi,financeApi,indicatorsApi,stockApi}.js`; `admin/src/utils/{inputMask,permissionsSchema,teamSchemas,financeSchemas,salesSummary,indicators,stock,stockSchemas,audit,auditSchemas,apiErrors}.js`; `admin/src/content/{permissions,team,finance,sales,indicators,stock,audit,errors}.js`; `admin/src/contexts/StaffAuthContext.jsx` (**só depois que a outra sessão liberar**) | **AF1** base (`SwitchField`, `OptionListField`, máscaras), todos os códigos de erro de 17.8 e todos os textos de auditoria de 17.9 (B não toca esses arquivos), releitura de `/auth/me` no 403 e na volta à aba. **AF2** folha de permissões. **AF3** gastos fixos, Vendas e diálogo de valor (o bloco de regiões dele também). **AF4** estoque (7.9.1 e em falta primeiro) |
| admin B | `admin/src/pages/{Settings,Agenda,Requests,NewAppointment}/**`; `admin/src/pages/Anamnesis/**` (novo); `admin/src/components/{AppointmentSheet,ServiceForm,ServicesList}/**`; novos `TemplateCard`, `TemplateStateChip`, `QuestionBlock`, `AnamnesisForm`, `AnamnesisAnswers`, `AnamnesisPaper`; `admin/src/services/{appointmentsApi,settingsApi,anamnesisApi}.js`; `admin/src/utils/{schedulingSchemas,settingsSchemas,settings,anamnesisSchemas}.js`; `admin/src/content/{agenda,newAppointment,settings,anamnesis,navigation}.js`; `admin/src/layouts/navigationIcons.js`; `admin/src/routes/**` | **BF1** regiões (Configurações, folha da consulta, Nova consulta). **BF2** Anamneses, editor, rotas e menu. **BF3** preencher, ver e editar (com `autocomplete="off"`, `spellcheck="false"` e o fechamento após 10 min sem interação). **BF4** impressão; **aceite bloqueante**: o `<title>` das rotas de impressão nunca contém o nome do paciente |
| frontend-developer (site) | `frontend/src/pages/Scheduling/**`; `frontend/src/components/{FaceRegionPicker (novo),ServiceSummary,AppointmentCard,BookingSuccess}/**`; `frontend/src/services/schedulingApi.js`; `frontend/src/utils/schedulingSummary.js`; `frontend/src/content/scheduling.js` | **S1** rosto no agendamento. **S2** regiões no resultado e nos cartões |

Ninguém desta etapa edita `admin/src/components/Sheet/Sheet.jsx` nem
`admin/src/hooks/useApiResource.js` (outra sessão); só usam. CSS: cada agente edita o `.css` dos
próprios componentes, seguindo o design; `admin/src/styles/**` (os tokens novos de 19.11) só o
admin A, na AF1. Aceite de cada tarefa: casos de 17.11; `npm run lint`, `npm test` e `npm run build`
na pasta do app.

**Etapa 5 — passe visual** (designers; donos de `admin/src/styles/**` e dos `.css` novos e
alterados; os desenvolvedores não editam CSS). Aceite: 320 a 1440 px, teclado, movimento reduzido,
impressão conferida, lint e build.

**Etapa 6 — QA** (só arquivos de teste): casos que faltarem de 17.11, a parte manual e estas
mutações, que precisam derrubar testes: aceitar liberação nunca liberável; ler as liberações da
sessão em vez do banco; gerar o mesmo mês duas vezes; mudar meses passados ao editar o fixo;
devolver preço de região na agenda; devolver preço no agendamento do paciente; gravar a ficha sem
cifra; tirar a auditoria da leitura da ficha; aceitar `GET` da anamnese com `Sec-Fetch-Site:
same-site`; aceitar `fill` sem `view`; aceitar resposta em pergunta escondida; pôr o nome do
paciente no título da impressão; decifrar antes de gravar a auditoria; aceitar `fixedExpenseId`
num lançamento manual; manter a anamnese depois de desativar a pessoa. Junta a matriz da anamnese à
matriz geral.

**Etapa 7 — revisões**: security-engineer (código contra 17.2 e 17.5), security-tester (abuso de
17.11, só com autorização escrita) e code-reviewer (diff inteiro; lint, testes e build rodados por
ele).

**Etapa 8 — fechamento**: agente principal em `docs/arquitetura.md`,
`docs/seguranca-e-privacidade.md` (anamnese, chave, permissões), `docs/requisitos.md` e
`docs/decisoes-tecnicas.md`; o `admin-panel-planner` marca esta seção como implementada. Ponta a
ponta com o usuário: liberar a anamnese para uma recepção fictícia, preencher e imprimir uma ficha,
cadastrar o aluguel como fixo, ligar duas regiões num procedimento e pedir pelo site, conferir o
valor sugerido.

### 17.13 Riscos

| Risco | Impacto | Mitigação |
| --- | --- | --- |
| Perda da `ANAMNESIS_KEY` | Alto (todas as fichas ilegíveis) | Gerenciador de segredos da hospedagem; cópia separada da do banco; teste de restauração antes de publicar |
| Chave e banco vazados juntos | Alto | Cópias separadas; troca de chave com o script; acesso ao servidor restrito |
| Fichas de pessoas diferentes juntadas por telefone | Alto (dado de saúde no atendimento errado) | Telefone **e** nome, ou a mesma conta (17.5) |
| Liberação esquecida ligada | Médio | Em Equipe, "N de 8" por pessoa; auditoria das leituras |
| Preço de região vazar para a recepção ou para o paciente depois do pedido | Médio | Agenda e paciente só com nomes; canário de região |
| Modelos prontos usados sem revisão clínica | Médio | Selo "Provisório" e "Revisei"; aviso fixo na lista (design 19.5) |
| Sessão cair no meio do preenchimento | Médio | Renovação só com digitação (17.5) |
| Gasto fixo retroativo com valor errado | Baixo | "Apagar gasto fixo" e cadastrar de novo |

### 17.14 Dúvidas que dependem do usuário

| # | Dúvida | Padrão adotado (ajustável) | Recomendação |
| --- | --- | --- | --- |
| D24 | Base legal e prazo de guarda da anamnese (prontuário) | Nada é apagado automaticamente | Definir com profissional qualificado antes de usar com pacientes; registrar na Política de Privacidade |
| D25 | Pedido de eliminação de dados: a ficha é apagada ou guardada pelo prazo do prontuário? | Guardada; decisão caso a caso | Mesma orientação jurídica da D24 |
| D26 | Cabeçalho da impressão: entram registro profissional, endereço ou termo de ciência antes da assinatura? | Só emblema, "Brilhant Clinic", título, paciente, data e assinaturas | A Brunna dizer o que o protocolo dela exige |
| D27 | Por quanto tempo guardar o registro de quem viu cada ficha? | 12 meses, como a auditoria (D10) | Alinhar ao prazo da ficha (D24) |
| D28 | Paciente menor de idade: quem responde a anamnese e quem assina (responsável legal)? | Nada específico: a ficha não pergunta idade nem responsável, e a folha tem só "Assinatura do paciente" | Definir com orientação jurídica; se preciso, uma linha "Responsável legal" na impressão e uma pergunta no modelo, escritas pela clínica |
| D29 | Relatório de impacto à proteção de dados (LGPD, art. 38) para a anamnese | Não feito | Fazer antes de usar com pacientes, com profissional qualificado |
| D30 | Encarregado (LGPD, art. 41) e plano de resposta a incidente (art. 48) | Não definidos | A clínica nomear e escrever o plano antes de usar com pacientes |
| D31 | Onde ficam os dados e os backups, por quanto tempo os backups ficam e como são cifrados | Pendente (hospedagem não escolhida, pendência 19) | Definir junto com a hospedagem; o prazo de guarda das chaves antigas da anamnese segue o dos backups (17.5) |
| D32 | A região do rosto escolhida no agendamento é dado de saúde? | Tratada como dado da consulta: sem preço para a recepção e o paciente depois do pedido, sem log | Validar com profissional qualificado; se for, a Política de Privacidade e a base legal precisam citar |
| D33 | Política para a folha impressa e o PDF salvo (onde guardar, quem pode, quando descartar) | Só o aviso perto de "Imprimir" | A clínica escrever a regra e treinar a equipe |
| D34 | Termo de confidencialidade da recepção que receber `anamnesis.view` | Fora do sistema (como na seção 11.6) | Assinar antes de liberar a anamnese para qualquer pessoa da recepção |
| D35 | **Condição**: não usar anamnese com paciente real enquanto o sistema rodar no ambiente local (XAMPP) exposto por ngrok | Só dados fictícios até a hospedagem definitiva com HTTPS próprio, backups e chave guardada | Manter; liberar o uso real só depois de D24, D29, D30 e D31 |
| D36 | O limite geral do painel (`adminApi`) subiu de 300 para 1000 requisições por 15 min por IP, numa mudança feita em outra sessão (motivo no comentário de `backend/src/middlewares/rateLimiters.js` e na seção 8.10: a equipe divide o IP da clínica e o painel caía com 429) | 1000, em uso | **Pendente de aprovação do usuário.** Aprovar: os limites específicos (login, primeiro acesso, escrita por pessoa, leitura de ficha) não mudaram |

---

## 18. Estoque com quantidade (2026-12-13)

Situação: **especificada, a implementar** (2026-12-14). Substitui o estoque mínimo (6.4 e D19).
Autor: `admin-panel-planner`. Base: decisão do usuário (CLAUDE.md 3.5), respostas do agente
principal de 2026-12-14, a tela em `docs/design-painel-administrativo.md` 7.9.2 e o código de
`backend/src/modules/stock/`, `agenda.service.js` (`transition`) e `finance.service.js`
(`putIncome`) em 2026-12-13.

### 18.1 Decisão e escolhas

Palavras do usuário: "Na hora de adicionar o produto, eu quero que tenha como pôr o nome do
produto e a quantidade. Quando clicasse em reposto, colocasse a quantidade que foi reposta.
Dependendo do procedimento que a Bruna fizer, o produto seja descontado do estoque
automaticamente: ela fez preenchimento labial e tem 50 frascos de ácido hialurônico; quando
terminar o procedimento, vai ter 49. O botão Acabou não precisa, vai acabar sozinho. Ao adicionar
produto: nome, valor e a quantidade que ainda resta."

| Id | Escolha | Por quê |
| --- | --- | --- |
| Q1 | Quantidade inteira de 0 a 99.999, com **unidade numa lista fixa de 8** (unidade, frasco, ampola, seringa, caixa, pacote, tubo, par), cada uma com singular e plural no conteúdo do painel; padrão "unidade" | "1 frasco" e "49 frascos" saem certos sem adivinhar plural (design 7.9.2). Fração fica fora (D39): conta-se na menor unidade usada |
| Q2 | **Valor unitário** (o que a clínica paga por unidade) nas rotas do estoque, mas **só para quem tem `finance.view`** (a chave `unitPriceCents` nem existe na resposta dos outros); só quem tem `finance.manage` informa. O valor total do estoque é somado no painel (quantidade × valor) | Uma tela só, como a 7.9.2 desenhou. É uma exceção nova ao invariante de dinheiro da seção 8, coberta por um canário próprio (18.7) |
| Q3 | **"Usado nos procedimentos"** (procedimento e quantidade por atendimento) fica na folha do produto e é editado por quem tem `stock.manage` | Quem usa pensa "este produto vai no preenchimento labial", e é no Estoque que o número desce; não é dinheiro (resposta 3 do agente principal) |
| Q4 | O desconto acontece quando a consulta vira `COMPLETED`, nas duas rotas que concluem, na mesma transação, uma vez por consulta; reabrir (`outcome.reopen`) devolve **exatamente** o que foi descontado | Pedido do usuário e resposta 2 |
| Q5 | Estoque insuficiente **não trava** a conclusão: a quantidade para em 0 (nunca negativa), o que faltou fica no movimento de consumo e a tela da consulta avisa | Resposta 2. Travar a consulta por causa do estoque atrapalharia o atendimento |
| Q6 | "Acabou" e "Desfazer" saem (design 7.9.2: um engano se acerta com "Corrigir quantidade", que fica no histórico). As rotas `POST /stock/items/:id/events` e `DELETE /stock/events/:id` saem da API (passam a dar 404, como qualquer rota inexistente do painel) e no lugar entram `restocks` e `corrections` | Rotas com o nome do que fazem; nada fica aceitando um corpo antigo |
| Q7 | Valor informado na reposição (só a proprietária) passa a ser o valor unitário do produto; o histórico não guarda valor | Resposta 4 |
| Q8 | Reposição **não** gera gasto no Financeiro | O usuário não pediu; D37 |
| Q9 | Sem "Acabando" | Não foi pedido (resposta 1); seção 15 |

### 18.2 Modelo de dados (uma migration, aditiva)

Migration `<data>_estoque_com_quantidade`. Só `ADD COLUMN` (nula ou com padrão), o `MODIFY` do enum
com valores novos no fim, `CREATE TABLE`, índices e chaves. Nenhum dado é apagado nem alterado.

```prisma
// StockItem ganha:
//   quantity       Int     @default(0)                               // 0 a 99.999, conferido no service
//   unit           String  @default("unidade") @db.VarChar(16)       // código da lista fixa (Q1), não ENUM
//   unitPriceCents Int?    @map("unit_price_cents")                  // dinheiro: só finance.view vê
//   quantityKnown  Boolean @default(false) @map("quantity_known")    // false = veio do estoque antigo
//   usages         ServiceStockUsage[]

// StockEventKind ganha, no fim: INITIAL, CONSUMPTION, CORRECTION.
// RAN_OUT e RESTOCKED continuam (RESTOCKED passa a ter quantidade; os antigos ficam sem).

// StockEvent ganha (todos nulos nos registros antigos):
//   quantityDelta Int?    @map("quantity_delta")                 // +N reposição, -N consumo, ±N correção
//   balanceAfter  Int?    @map("balance_after")                  // quantidade logo depois
//   shortfall     Int?                                           // consumo: quanto faltou (nulo = nada)
//   reason        String? @db.VarChar(16)                        // correção: COUNT, LOSS, DISCARD, OTHER
//   appointmentId String? @map("appointment_id") @db.Char(36)    // consumo: a consulta
//   serviceId     String? @map("service_id") @db.Char(36)        // consumo: o procedimento (o histórico
//                                                               // mostra o nome sem ler a consulta)
//   appointment Appointment? @relation(fields: [appointmentId], references: [id], onDelete: Restrict)
//   service     Service?     @relation(fields: [serviceId], references: [id], onDelete: Restrict)
//   @@unique([appointmentId, stockItemId])   // no máximo um consumo do produto por consulta

model ServiceStockUsage {
  serviceId      String   @map("service_id") @db.Char(36)
  stockItemId    String   @map("stock_item_id") @db.Char(36)
  perAppointment Int      @map("per_appointment") // 1 a 999
  createdAt      DateTime @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt      DateTime @updatedAt @map("updated_at") @db.DateTime(3)

  service   Service   @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  stockItem StockItem @relation(fields: [stockItemId], references: [id], onDelete: Cascade)

  @@id([serviceId, stockItemId]) // consumo da consulta: usos do procedimento
  @@index([stockItemId])         // "Usado em" do produto
  @@map("service_stock_usages")
}
```

- **Produtos que já existem** ficam com quantidade 0, unidade "unidade", sem valor e
  `quantityKnown = false`: a tela mostra "Conferir quantidade" (no lugar de "Em falta") e um aviso
  no alto ("N produtos vieram do estoque antigo. Informe quanto há de cada um em Corrigir."). A
  primeira reposição ou correção marca `quantityKnown = true`. Produto novo já nasce com `true`.
  **Para o designer**: o chip e o aviso não estão na 7.9.2.
- Os registros antigos (`RAN_OUT`, `RESTOCKED` sem quantidade) ficam no banco e continuam no giro
  dos meses passados; não aparecem no histórico de movimentos (não têm quantidade).
- `onDelete`: os usos saem com o procedimento ou com o produto apagado (`Cascade`, são parte
  deles); consumo aponta para consulta e procedimento com `Restrict`, como as demais referências.
- `docs/banco-de-dados.md` (database-engineer): colunas, tabela, enum, o significado de
  `quantityKnown`, a chave única do consumo e a ordem de limpeza nos testes
  (`service_stock_usages` antes de `stock_items` e `services`).

### 18.3 Regras

| Assunto | Regra |
| --- | --- |
| Adicionar | Nome (1 a 80, único como hoje), unidade (padrão "unidade"), quantidade (0 a 99.999, obrigatória), valor unitário (opcional, só `finance.manage`) e usos. Grava um movimento `INITIAL` com a quantidade. Recepção: igual, sem valor |
| Editar | Nome, unidade, valor (só `finance.manage`; vazio limpa) e usos (o conjunto inteiro). **A quantidade não se edita aqui** (422): só por Repor ou Corrigir, para tudo ficar no histórico |
| Repor | Quantidade que chegou (1 a 99.999; o total não passa de 99.999). Soma à atual. Quem tem `finance.manage` pode mandar o novo valor unitário, que passa a valer (Q7). Produto removido: 409 `STOCK_ITEM_INACTIVE` |
| Corrigir | Quantidade certa agora (0 a 99.999), a quantidade que a pessoa viu (`expectedQuantity`) e o motivo da lista: `COUNT` (Contagem), `LOSS` (Perda ou quebra), `DISCARD` (Descarte), `OTHER` (Outro motivo). Sem texto livre. Igual à atual: 422. A quantidade mudou desde que a folha abriu (outro registro ou um consumo): 409 `STOCK_QUANTITY_CHANGED`, e a lista recarrega |
| Usos | Até 30 procedimentos por produto, sem repetir, cada um ativo, com 1 a 999 por atendimento. Procedimento inexistente ou inativo: 422 |
| Em falta | Quantidade 0 com `quantityKnown`. Sem "Acabando" (Q9) |
| Remover | Como hoje (17.6), com "movimento" = qualquer registro **fora o `INITIAL`** (`hasMovements`). Produto só com o `INITIAL` é apagado junto com ele e com os usos. Produto guardado não é consumido; restaurado, volta a ser |
| Ordem da lista | Conferir quantidade, depois em falta, depois os demais, cada grupo por nome (feita no painel, como em 17.6) |

**Consumo automático** (`stock.consumption.js`, no módulo `stock`, chamado pelas duas rotas que
concluem):

1. Rotas: `POST /appointments/:id/complete` (`agenda.service.transition`, ação `complete`) e
   `PUT /finance/appointments/:id/income` quando a consulta está `CONFIRMED` (`putIncome`). A
   correção de valor de uma consulta já `COMPLETED` não consome de novo.
2. Na **mesma transação**, depois do `UPDATE` condicional do estado: lê os usos do procedimento da
   consulta só de produtos ativos; trava esses produtos com `SELECT ... FOR UPDATE` **em ordem
   crescente de id**; para cada um, usado = menor entre a quantidade e o "por atendimento",
   faltou = o resto; grava a quantidade nova e um movimento `CONSUMPTION` (`quantityDelta` = −usado,
   `balanceAfter`, `shortfall` se faltou, `appointmentId`, `serviceId`). Usado 0 (produto já em
   falta) também grava o movimento, para registrar o que faltou.
3. **Uma vez por consulta**: o `UPDATE` condicional deixa passar uma só conclusão, e a chave única
   `(appointment_id, stock_item_id)` impede dois consumos do mesmo produto pela mesma consulta.
4. **Reabrir** (`outcome.reopen`, de `COMPLETED`): na mesma transação, trava os produtos dos
   consumos da consulta (ordem de id), soma de volta exatamente o que cada consumo tirou e apaga
   esses movimentos. De `NO_SHOW` não há nada a devolver. Produto removido depois recebe a
   devolução assim mesmo.
5. **Ordem das travas**: consulta, depois produtos por id, em concluir, informar valor e reabrir;
   repor e corrigir travam só o produto. Sem ciclo. Impasse (`P2034`): 503 `SERVICE_BUSY`, que já
   existe.
6. **Aviso**: a resposta de quem concluiu traz `stockAlerts`, os produtos consumidos que ficaram em
   0, com o que faltou. A folha da consulta e o diálogo de valor mostram: "Ácido hialurônico acabou
   com esta consulta." ou "Ácido hialurônico acabou: faltou 1 frasco para esta consulta." (o
   content-writer pode revisar). O alerta não tem dinheiro e é igual para os dois perfis.

### 18.4 API

**Estoque** (`stock.manage`, salvo indicação; prefixo `/api/admin`)

| Método e rota | Entrada | Sucesso | Erros |
| --- | --- | --- | --- |
| `GET /stock/items` | `includeInactive?` | `{ items: [StockItem] }`, por nome | |
| `POST /stock/items` | `{ name, unit, quantity, unitPriceCents?, usage? }` | 201 `{ item }` | 403 (`unitPriceCents` sem `finance.manage`); 409 `STOCK_ITEM_EXISTS`; 422 |
| `PATCH /stock/items/:id` | `{ name?, unit?, unitPriceCents? \| null, usage?, active? }` (`quantity` dá 422) | 200 `{ item }` | 403 (valor sem `finance.manage`); 404; 409 `STOCK_ITEM_EXISTS`; 422 |
| `DELETE /stock/items/:id` | — | como hoje (`DELETED` ou `ARCHIVED`), com `hasMovements` de 18.3 | 404 |
| `POST /stock/items/:id/restocks` | `{ quantity, unitPriceCents? }` | 201 `{ item }` | 403 (valor sem `finance.manage`); 404; 409 `STOCK_ITEM_INACTIVE`; 422 |
| `POST /stock/items/:id/corrections` | `{ quantity, expectedQuantity, reason }` | 201 `{ item }` | 404; 409 `STOCK_ITEM_INACTIVE`; 409 `STOCK_QUANTITY_CHANGED`; 422 |
| `GET /stock/items/:id/movements` | — | `{ movements: [Movement] }`, os 30 mais recentes, mais novos primeiro | 404 |
| ~~`POST /stock/items/:id/events`~~, ~~`DELETE /stock/events/:id`~~ | — | **saem** (404) | |

A lista de procedimentos para "Usado nos procedimentos" vem de `GET /services` (`agenda.view`, que
toda a equipe tem): sem rota nova.

```text
StockItem { id, name, unit, quantity, quantityKnown, active, hasMovements,
            status: "OUT" | "IN_STOCK" | "CHECK",            // CHECK = quantityKnown false
            usage: [{ serviceId, serviceName, perAppointment }],
            unitPriceCents | null }                            // a chave só existe para finance.view
Movement  { id, kind: "INITIAL" | "RESTOCK" | "CONSUMPTION" | "CORRECTION",
            delta, balanceAfter, shortfall | null, occurredAt,
            serviceName | null,                                // só no consumo
            reason: "COUNT" | "LOSS" | "DISCARD" | "OTHER" | null }  // só na correção
```

O `kind` da API traduz o do banco (`RESTOCKED` → `RESTOCK`). O movimento **nunca** traz nome, id
ou telefone de paciente, nem o id da consulta, nem valor.

**Agenda e financeiro**

| Rota | Mudança |
| --- | --- |
| `POST /appointments/:id/complete` | 200 `{ appointment, stockAlerts }` |
| `PUT /finance/appointments/:id/income` | quando conclui: `{ appointment, entry, stockAlerts }` |
| `POST /appointments/:id/reopen` | resposta igual; devolve o consumo (18.3) |

`stockAlerts = [{ itemId, name, unit, quantity, shortfall }]` (`quantity` = 0; `shortfall` = 0 se
só acabou).

**Invariante de dinheiro (seção 8)**: passa a ter uma exceção. `unitPriceCents` aparece nas rotas
de `/stock/items*` **só** para quem tem `finance.view`, montado por um mapeador que recebe a pessoa;
para os demais a chave não existe. Nenhuma outra rota de estoque, nem `stockAlerts`, nem os
movimentos, nem os indicadores têm valor.

**Códigos de erro**: novo 409 `STOCK_QUANTITY_CHANGED`. Saem de uso `STOCK_ALREADY_OUT` e
`NOT_LAST_EVENT`.

**Indicadores**: o giro (6.2) continua contando as reposições do mês (`RESTOCKED`, antigas e
novas); o consumo não entra no giro. Sem mudança na rota.

### 18.5 Auditoria

| Ação | `details` |
| --- | --- |
| `stock.item_created` (muda) | `{ quantity, unit, usage, priced }` (`usage` = quantos procedimentos; `priced` = veio valor; nunca o valor) |
| `stock.item_updated` (muda) | `fields` passa a aceitar `unit`, `unitPriceCents` e `usage` |
| `stock.restocked` (nova) | `{ quantity, priceChanged }` |
| `stock.corrected` (nova) | `{ delta, reason }` |
| `appointment.completed` e `finance.income_reported` (mudam) | + `{ stockItems, stockShortfall }` opcionais (quantos produtos consumiu; se faltou algum) |
| `appointment.reopened` (muda) | + `{ stockReturned }` opcional |

`stock.event_recorded` e `stock.event_undone` deixam de ser gravadas e continuam na lista para os
registros antigos aparecerem na tela de Auditoria. O consumo não tem linha própria: é parte da
conclusão.

### 18.6 Telas

A tela é a de `docs/design-painel-administrativo.md` 7.9.2 (resumo no alto com o valor do estoque
só para a proprietária; cartão com quantidade e unidade; folhas de adicionar, editar, repor,
corrigir e histórico; "Em falta" primeiro). O que este plano acrescenta:

- **Estoque antigo**: chip "Conferir quantidade" e aviso no alto para os produtos com
  `quantityKnown = false` (para o designer incluir).
- **Folha da consulta e diálogo de valor**: aviso com os `stockAlerts` depois de "Compareceu" ou
  de informar o valor (para o designer incluir; texto em 18.3).
- **Máscara de valor** (`moneyMask`, design 7.9.2): vale para **todo** `MoneyField` do painel
  (resposta 5): digitar "120" é R$ 120,00.
- **Recepção**: nenhum campo, linha, texto ou espaço de valor (o painel decide pela presença de
  `finance.view` em `/auth/me`; a API já não manda a chave).

### 18.7 Testes

**Backend (Vitest + Supertest)**: criar com quantidade, unidade, usos e valor (proprietária) e
com valor pela recepção (403); quantidade fora de 0 a 99.999, unidade fora da lista e `quantity`
no `PATCH` → 422; repor soma e passa a 99.999 → 422; repor com novo valor muda o valor unitário;
corrigir com motivo, sem motivo (422), igual (422) e com `expectedQuantity` velho (409); consumo
ao concluir pelas duas rotas, com os usos do procedimento, só de produtos ativos, um movimento por
produto; correção de valor de consulta já concluída não consome de novo; estoque insuficiente
fica em 0 com `shortfall` e `stockAlerts`; duas consultas concluídas ao mesmo tempo consumindo o
mesmo produto → as duas descontam, sem valor negativo nem perda (travas); reabrir devolve
exatamente o consumido (inclusive depois de uma reposição no meio) e apaga os movimentos;
concluir de novo consome outra vez; `NO_SHOW` não consome; histórico com os 30 mais recentes e
sem nenhum dado de paciente (varredura de chaves: `patient`, `name` de pessoa, `phone`,
`appointmentId`); `hasMovements` ignora o `INITIAL`; as rotas antigas dão 404; **canário de
valor do estoque**: valor 987653 num produto, e nenhuma resposta da recepção (lista, criar,
editar, repor, corrigir, movimentos, concluir, indicadores) traz o número nem a chave
`unitPriceCents`, enquanto a da proprietária traz; produtos migrados com `quantityKnown = false`
e a primeira reposição ou correção que o liga.

**Painel (`admin/`, Vitest)**: os casos do mapa de 7.9.2 (recepção sem nada de valor no DOM,
máscaras, plural, repor e corrigir com prévia, histórico sem paciente, ordem); "Conferir
quantidade"; aviso de `stockAlerts` na folha da consulta e no diálogo de valor; `moneyMask` em
todos os `MoneyField` (Financeiro, valor recebido, Configurações, regiões).

**Mutações que precisam derrubar testes (QA)**: consumir duas vezes a mesma consulta; deixar a
quantidade ficar negativa; reabrir sem devolver; mandar `unitPriceCents` para a recepção; aceitar
valor enviado pela recepção; mostrar o paciente no histórico.

### 18.8 Divisão do trabalho

| Etapa | Agente | Dono exclusivo de | Aceite |
| --- | --- | --- | --- |
| 1 | database-engineer | `backend/prisma/schema.prisma`, `backend/prisma/migrations/<data>_estoque_com_quantidade/`, `docs/banco-de-dados.md`, `backend/test/helpers.js` | `npm run db:validate`; SQL só aditivo; migra no banco de desenvolvimento e no de testes; suíte do backend com a mesma contagem de antes |
| 1 (em paralelo) | ui-ux-designer (painel) | `docs/design-painel-administrativo.md` (7.9.2) | Inclui "Conferir quantidade", o aviso de `stockAlerts` e a máscara em todo `MoneyField` |
| 2 | backend-developer | `backend/src/modules/stock/**` (inclui `stock.consumption.js`), `backend/src/modules/agenda/agenda.service.js`, `backend/src/modules/finance/finance.service.js`, `backend/src/modules/audit/audit.actions.js`, `backend/src/modules/staff/staff.routes.matrix.test.js` e os testes desses módulos | Casos de 18.7; `npm test` e `npm run lint` em `backend/` |
| 3 | frontend-developer (admin) | os arquivos do mapa de 7.9.2 (`admin/src/content/stock.js`, `utils/inputMask.js`, `utils/stock.js`, `utils/stockSchemas.js`, `services/stockApi.js`, `pages/Stock/**`, `components/StockRow/`, `components/StockItemForm/` e os novos `StockRestockForm/`, `StockCorrectForm/`, `StockHistory/`, `StockUsageFields/`, `StockSummary/`), mais `components/MoneyField/`, `components/AppointmentSheet/`, `components/IncomeDialog/`, `services/appointmentsApi.js`, `services/financeApi.js`, `content/audit.js`, `content/errors.js`, `utils/apiErrors.js` e `routes/*.test.jsx` | Casos de 18.7; `npm run lint`, `npm test` e `npm run build` em `admin/` |
| 4 | qa-tester | só arquivos de teste | Casos que faltarem e as mutações de 18.7 |
| 5 | security-engineer e code-reviewer | nenhum | Exceção do invariante de dinheiro (18.4) e o canário; diff inteiro |

Os desenvolvedores começam depois da migration; o frontend pode começar com respostas simuladas
pelo contrato de 18.4. Um banco de testes só: a suíte do backend roda uma de cada vez.

### 18.9 Dúvidas que dependem do usuário

| # | Dúvida | Padrão adotado (ajustável) | Recomendação |
| --- | --- | --- | --- |
| D37 | A reposição com valor deve lançar um gasto no Financeiro? | Não: o valor só atualiza o valor unitário; a compra continua sendo lançada à mão como gasto | Manter: lançar sozinho duplicaria gastos já lançados à mão e mexeria no lucro sem a Brunna ver |
| D38 | O consumo depende da região do rosto (por exemplo, Botox na testa usa mais que nos pés de galinha)? | Um número fixo por procedimento | Manter até a Brunna dizer quanto cada região usa; aí entra "por região" |
| D39 | Algum produto é usado em fração (meio frasco, 0,5 ml)? | Só números inteiros | Contar na menor unidade usada (por exemplo, "seringa" ou "ampola"); se não servir, fração entra depois |
