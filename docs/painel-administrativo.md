# Painel administrativo (fase 4) — especificação V1

Situação: **revisado pela segurança (etapa 1); aguardando o ajuste final do usuário, que deixou
seguir** (2026-11-24). Nada desta fase foi implementado. Todos os achados da revisão de segurança
do plano foram aceitos pelo agente principal e estão incorporados nas seções afetadas; a seção
11.7 diz onde está cada um.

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
| D19 | Estoque: quem registra e o que conta como giro | Proprietária e recepção cadastram itens e registram "Acabou" e "Reposto", sem valores. Giro = reposições registradas no mês. Os nomes dos itens são digitados pela clínica. | Manter. |
| D20 | Como marcar o gasto de divulgação (base do CAC) | Caixa "Gasto com divulgação" no lançamento de gasto. | Manter: categoria livre (D4) não é confiável para cálculo. |
| D21 | Gravar o IP nos eventos de entrada da equipe (login aceito, recusas, bloqueio, primeiro acesso, redefinição)? | **Sim**, numa coluna própria da auditoria, só nesses eventos, apagado junto com a auditoria (D10). Nenhum outro log ou tabela guarda IP. | Gravar, mas validar com profissional qualificado (Marco Civil, art. 15, e LGPD) antes da publicação. |
| D22 | Validade do link de primeiro acesso | 12 horas. | Manter: a proprietária gera outro em segundos. |
| D23 | Limites da recepção | Agenda consultável de 60 dias atrás até 180 dias à frente (a proprietária vê tudo); no máximo 20 registros por fora aguardando aprovação por pessoa e 10 registros por hora. | Manter; ampliar só se atrapalhar o trabalho. |

Continuam pendentes, sem mudança: domínio (15), SMTP (16), banco de produção (19), expiração
automática de pedidos (21) e exclusão de dados (22), de [requisitos.md](requisitos.md).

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
2. O mapa permissão → perfis fica num arquivo só, `backend/src/modules/staff/staff.permissions.js`.
   O `GET /api/admin/auth/me` devolve a lista do perfil, e o painel a usa só para esconder botões.
   Esconder um botão nunca é o controle.
3. Regras que dependem do perfil dentro da mesma rota (a consulta por fora nasce confirmada ou
   pendente; `outsideHours` só da proprietária) ficam no service e têm teste próprio.
4. Falta de permissão: **403 `FORBIDDEN`**, sem nenhum dado no corpo.

### 3.3 Matriz

| Ação | Permissão | P | R |
| --- | --- | --- | --- |
| Entrar, sair, trocar a própria senha, gerar novos códigos de recuperação, encerrar as outras sessões | `account.self` | sim | sim |
| Ver a agenda (consultas e bloqueios) com nome e telefone do paciente | `agenda.view` | sim, sem limite de datas | sim, de 60 dias atrás a 180 dias à frente (D23) |
| Ver pendências: pedidos do site, aguardando aprovação, consultas sem resultado | `agenda.view` | sim | sim (mesma janela) |
| Confirmar pedido do site | `requests.review` | sim | sim |
| Recusar pedido do site | `requests.review` | sim | sim |
| Registrar consulta feita por fora | `offsite.create` | sim (nasce confirmada) | sim (nasce aguardando aprovação; no máximo 20 pendentes e 10 por hora, D23) |
| Registrar fora do horário de atendimento | `offsite.outsideHours` | sim | não |
| Aprovar ou reprovar registro da recepção | `offsite.review` | sim | não |
| Retirar registro que ela mesma enviou e ainda está pendente | `offsite.withdraw` | não (reprova) | sim, só o próprio (`created_by_staff_id` = a pessoa da sessão, conferido no service) |
| Marcar "compareceu" (realizada, sem valor) | `outcome.mark` | sim | sim |
| Marcar falta | `outcome.mark` | sim | sim |
| Desfazer compareceu ou falta (corrigir) | `outcome.reopen` | sim | não (D2) |
| Cancelar consulta confirmada, pela clínica | `appointments.cancel` | sim | não (D1) |
| Criar e apagar bloqueios de dia ou de período | `blocks.manage` | sim | sim (apagar um bloqueio criado pela proprietária fica marcado na Auditoria) |
| Informar o valor recebido de uma consulta | `finance.manage` | sim | não |
| Lançar, editar e apagar ganhos e gastos | `finance.manage` | sim | não |
| Ver os indicadores financeiros (receita, gastos, lucro, ROI, CAC) e os lançamentos | `finance.view` | sim | não |
| Ver os indicadores sem dinheiro (operacionais e comerciais, menos o CAC) | `indicators.view` | sim | sim (D14) |
| Cadastrar itens de estoque e registrar "Acabou" e "Reposto" (sem valores) | `stock.manage` | sim | sim (D19) |
| Convidar recepção, redefinir o acesso, desativar | `staff.manage` | sim | não |
| Ver a auditoria | `audit.view` | sim | não |
| Editar duração, preço e ativo dos procedimentos; editar o horário de atendimento | `settings.manage` | sim | não |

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
| `marketing` | Só em gasto: caixa "Gasto com divulgação (entra no custo por paciente novo)". Padrão desmarcado. Base do CAC (D20). |

**Valor da consulta.** `PUT /api/admin/finance/appointments/:id/income` com `{ amountCents,
occurredOn? }`:

- consulta `CONFIRMED` após o início: conclui (`COMPLETED`) e grava o ganho, **numa transação**;
- consulta `COMPLETED`: cria ou atualiza o ganho (idempotente: repetir dá o mesmo resultado);
- outro estado ou antes do início: 409 `INVALID_TRANSITION`.

O valor sugerido vem do `GET` da mesma rota (`suggestedAmountCents` = `priceCents` do
procedimento, ou `null`). Com `null`, o campo vem vazio, sem texto de valor provisório.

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
| Giro de estoque | Reposições ("Reposto") registradas no mês, no total e por item (D19) | "Quantas vezes os itens do estoque foram repostos no mês." Abaixo, só os itens repostos: "<item>: 2 vezes". |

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

Só o necessário para o giro, sem quantidade, validade, lote, fornecedor ou valor (D19).

| Regra | Valor |
| --- | --- |
| Itens | Nome de 1 a 80 caracteres, único, digitado pela clínica (o plano não sugere itens). Ativo ou inativo (o inativo some da lista e dos registros novos). |
| Registros | Dois botões por item: **"Acabou"** e **"Reposto"**, com a data e a hora do servidor. "Acabou" com o item já em falta: 409. "Reposto" é aceito a qualquer momento (repor antes de acabar também conta). |
| Situação mostrada | "Em falta desde 12/11", "Reposto em 05/11" ou "Sem registro". |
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
nenhum perfil, traz esses campos, nem `GET /indicators`. Como isso é garantido:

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
de uma redefinição de acesso. A tela explica isso e, quando o código acabou de ser usado no login,
pede: "Aguarde o próximo código do app" (o passo já foi consumido).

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
| `POST /stock/items/:id/events` | `stock.manage` | `{ kind: "RAN_OUT" \| "RESTOCKED" }` | 201 `{ item }` | 409 `STOCK_ALREADY_OUT`; 409 `STOCK_ITEM_INACTIVE`; 404 |
| `DELETE /stock/events/:id` | `stock.manage` | — | 200 `{ item }` | 409 `NOT_LAST_EVENT` (só o último registro do item pode ser desfeito); 404 |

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
| `adminApi` (geral do painel) | IP | 300 por 15 min |
| `adminLogin` (só falhas) | IP | 10 por 15 min |
| `adminSetup` | IP | 10 por 15 min |
| `adminWrite` (toda rota que altera estado, depois da sessão) | pessoa da equipe | 120 por hora |
| `offsiteCreate` (só recepção) | pessoa da equipe | 10 registros por fora por hora |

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

**"Sair" sempre visível**: no rodapé da barra lateral (desktop) e no cabeçalho do celular, nunca
escondido dentro de "Mais" (o computador da recepção pode ser compartilhado).

### 9.2 Telas e estados

Estados comuns a todas as telas com dados: **carregando** (esqueleto), **vazio** (texto que diz o
que fazer), **erro** (mensagem + "Tentar novamente"), **sem conexão** (aviso fixo, ações
desabilitadas; nada é enfileirado), **sem permissão** (403 ou rota de outro perfil) e **sessão
encerrada** (401 no meio do uso: o app limpa os dados da memória e desmonta a tela antes de voltar
ao login com "Sua sessão terminou. Entre de novo."; seção 2.7).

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
| Estoque (P, R) | Lista de itens com a situação ("Em falta desde 12/11"); botões "Acabou" e "Reposto"; "Desfazer" no último registro; incluir item; desativar | Nenhum item cadastrado (convida a cadastrar o primeiro); item em falta destacado com ícone + texto |
| Financeiro (P) | Seletor de mês; "Consultas sem valor informado" com "Informar valor"; lançamentos com filtro e incluir/editar/apagar; caixa "Gasto com divulgação" no gasto; rótulo fixo "Registro interno. Não é cobrança." Os totais ficam em Indicadores | Mês sem lançamentos |
| Equipe (P) | Lista com estado, "Primeiro acesso concluído em <data e hora>" (com "Confirme com a pessoa que foi ela"), último acesso, entradas recusadas desde então e "Bloqueada por códigos errados" quando for o caso; convidar; redefinir acesso (também desbloqueia); desativar; cada ação pede o código do autenticador | Link de convite mostrado uma vez, com "Copiar" |
| Configurações (P) | Procedimentos: duração, preço (aviso "aparece no site para os pacientes"), ativo. Horário: editor semanal | Consultas fora do novo horário listadas |
| Auditoria (P) | Lista por período, com ações em texto ("Confirmou pedido", "Marcou falta", "A recepção apagou um bloqueio da proprietária"); recusas de entrada agregadas (uma linha por período entre entradas aceitas) e o bloqueio quando acontece | Período vazio |
| Minha conta | Trocar senha, gerar novos códigos de recuperação, encerrar outras sessões (todas pedem o código do app) | Códigos novos mostrados uma vez; código recusado logo após o login: "Aguarde o próximo código do app"; sem o app: "Peça à proprietária para redefinir seu acesso" |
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
- **Conferência do código**: o texto precisa casar com `/^\d{6}$/` antes de qualquer comparação.
  Os **três** candidatos (passo atual, anterior e seguinte) são sempre calculados e comparados com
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
| TOTP e cifragem (unidade) | Vetores da RFC 6238 (SHA-1; 6 dígitos = 6 últimos do valor de 8: T=59 → 287082, T=1111111109 → 081804, T=1111111111 → 050471, T=1234567890 → 005924, T=2000000000 → 279037, T=20000000000 → 353130); base32; tolerância ±1 e recusa de ±2; os três candidatos sempre calculados (inclusive para conta inexistente, com segredo fictício); código fora de `/^\d{6}$/` (5 ou 7 dígitos, espaço, dígitos de largura total) recusado antes da comparação; AES-GCM ida e volta; cifra adulterada, AAD de outra conta, chave errada, IV que não tem 12 bytes e tag que não tem 16 falham |
| Ambiente | `ADMIN_ORIGIN` igual a `APP_ORIGIN` recusado **em todos os ambientes**; produção exige `https://`; `ADMIN_TOTP_KEY` com tamanho errado, igual à `AUTH_HMAC_KEY` ou igual ao valor do `.env.example` recusada |
| Login | Sucesso só com os três fatores; 401 idêntico para cada fator errado, conta inexistente, desativada e sem primeiro acesso; reuso do mesmo código recusado; dois logins paralelos com o mesmo código: um passa; `totp_last_step` não avança com senha errada e grava o passo que casou; código de recuperação serve uma vez; 5 falhas bloqueiam o e-mail (inclusive sem conta) e a senha certa é recusada no bloqueio; **10 falhas de segundo fator com a senha certa em 24 h bloqueiam a conta** (429 mesmo com tudo certo; falha com senha errada não conta; não zera no sucesso; redefinição desbloqueia); limite por IP; a resposta traz `previousLoginAt` e `failedLoginsSinceLastLogin`, que zera depois |
| Limpeza de tentativas | `deleteStaleLoginAttempts` não apaga linha com `locked_until` no futuro; um contador `STAFF_CODE_FAILURES` com 23 h sobrevive e o bloqueio de 24 h continua valendo depois da rotina de hora em hora; os contadores do site continuam saindo depois de 1 h |
| Cookie e sessão | `admin_sid`/`__Host-admin_sid` (modo produção simulado), `HttpOnly`, `SameSite=Strict`, `Path=/`, sem `Max-Age`; `Secure` quando `ADMIN_ORIGIN` é `https://`; em produção, um `admin_sid` sem prefixo dá 401; 30 min sem uso e 4 h absolutas (relógio falso); o contador não renova; 4ª sessão apaga a 1ª; logout invalida; desativar e redefinir apagam as sessões; conta desativada direto no banco → a próxima requisição dá 401; perfil trocado no banco → a próxima requisição usa o perfil novo; `remember` dá 422 |
| Separação site × painel | Cookie de paciente não autentica no painel e o da equipe não autentica no site; **toda** rota do painel que altera estado (inclusive as sem corpo) testada com `Origin` do site, sem `Origin`, com `Origin: null` e com `Sec-Fetch-Site: cross-site` (mesmo com o `Origin` certo) → 403; `POST /api/*` do paciente com `Origin` do painel → 403; `/api/Admin`, `/API/ADMIN` e `/api/%61dmin` pela cadeia do site → 404 sem executar código do painel; rota inexistente em `/api/admin` → 404 JSON sem cair nas rotas do paciente; nenhuma rota `GET` altera o banco |
| Matriz de permissões | Tabela rota × perfil (anônimo → 401, perfil sem permissão → 403 sem corpo de dados, permitido → 2xx), para **todas** as rotas da seção 8. Validação não roda antes da permissão (corpo inválido de R numa rota de P → 403, não 422) |
| Dinheiro | Varredura recursiva das chaves de **todas** as respostas de rotas fora de `/finance` e `/settings/services` (inclusive `GET /indicators` e as rotas de estoque), para os dois perfis: nenhuma chave com `price`, `amount`, `cents`, `revenue`, `expense`, `profit`, `income`, `roi`, `cac`. **Teste canário**: um lançamento de 987654 centavos ligado a uma consulta; todas as rotas percorridas com sessão da recepção (e as fora de `/finance` e `/settings/services` com a da proprietária): `987654` (e `9876,54`, `9.876,54`) não aparece em nenhum corpo. `allowedActions` da recepção nunca traz `reportIncome`; `complete` e `no-show` dão a mesma resposta com e sem lançamento; `outsideHours` e campos de valor enviados pela recepção → 422 |
| Estados | Cada transição permitida da seção 4.2; cada combinação proibida → 409; resultado antes do início → `OUTCOME_TOO_EARLY`; duas confirmações paralelas → uma 200 e uma 409; paciente cancelando enquanto a clínica confirma → um vence; `reopen` apaga o ganho ligado; cada transição grava uma linha de auditoria |
| Consulta por fora | R → `PENDING_APPROVAL` e o horário some da disponibilidade do site; `POST /api/appointments` do paciente no mesmo horário → 409; criação por fora e pedido do site simultâneos no mesmo horário → um vence; P com `outsideHours`; bloqueio respeitado pelos dois; janela de 60 dias para trás e 180 à frente; sobreposição com `COMPLETED` passada recusada e com `NO_SHOW` aceita; telefone normalizado; nome com caractere de controle → 422; hora fora do passo de 15 min → 422; 21º pendente da mesma pessoa da recepção → 409 `PENDING_LIMIT`; 11º registro na hora → 429; `withdraw` de registro de outra pessoa da recepção → 403 (conferido no service); recepção pedindo agenda, pendências ou detalhe fora da janela de 60/180 dias → 403, proprietária → 200; `adminWrite` (121ª mutação na hora → 429) |
| Bloqueios | Dia inteiro, intervalo de dias, período; `conflicts` listados; a disponibilidade do site respeita; apagar devolve o horário; recepção apagando bloqueio da proprietária grava `blockCreatedByRole: "OWNER"` na auditoria |
| Financeiro | CRUD; `PUT` do valor conclui e é idempotente; um ganho por consulta (dois `PUT` paralelos → uma linha); `DELETE` e `PATCH` de ganho de consulta → 409; `marketing` só em gasto (em ganho → 422); sugestão de valor `null` |
| Indicadores | Funções puras com dados fixos e as rotas: virada do mês no fuso (consulta às 22:00 de 30/11 local = 01:00 de 01/12 UTC conta em novembro); absenteísmo ignora canceladas, recusadas, pendentes e confirmadas sem resultado e informa `withoutOutcome`, e dá `null` sem base; atendimentos com duas profissionais; NPS de mês encerrado (10 respostas, 6 de 9–10 e 2 de 0–6 → 40), `null` e sem contagens com 4 respostas, sem a nota de consulta reaberta; **mês aberto: só `responses`, com nota, promotores e detratores `null`** (relógio falso no meio e depois do fim do mês); retorno e novos pela chave de telefone, juntando conta e consulta de fora com o mesmo número, e quem voltou no mesmo mês conta só como novo; ROI (lucro R$ 6.000, gastos R$ 4.000 → 150; prejuízo → negativo; sem gastos → `null`); CAC só com gastos de divulgação e `null` sem paciente novo; giro só com reposições; mês anterior pelo mesmo cálculo; R → 403 em `/finance/indicators` |
| Nota do paciente | Só a própria consulta (de outra pessoa → 404); só `COMPLETED` e até 30 dias (→ 409); inteiro de 0 a 10, campo extra → 422; duas respostas paralelas → uma 201 e uma 409; `pending` devolve a mais recente elegível e `null` depois da resposta; nenhuma rota do painel devolve nota individual |
| Estoque | Criar, renomear e desativar; nome repetido → 409; "Acabou" com o item em falta → 409; item inativo → 409; desfazer um registro que não é o último → 409; R faz tudo do estoque; nenhum campo de valor |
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
| Acesso | Formulário de login (rótulos, mensagens genéricas, 429 com tempo, foco no primeiro erro, sem conexão desabilita); aviso de último acesso e de recusas depois de entrar; primeiro acesso (lê o token do fragmento e o apaga da barra; passos; QR num `<img>` com `data:`; endereço que não começa com `otpauth://totp/` não vira QR nem link; códigos mostrados uma vez); 401 no meio do uso e "Sair" limpam o estado e desmontam a tela antes de ir ao login; `pageshow` com `persisted` esvazia a interface antes de reconferir a sessão; mensagem "Aguarde o próximo código do app" na reautenticação |
| Perfis | Navegação da recepção sem Financeiro, Equipe, Configurações e Auditoria; rota da proprietária aberta pela recepção mostra "Sem permissão" e não chama a API |
| Agenda e pedidos | Carregando, vazio, erro com repetir, sem conexão; botões conforme `allowedActions`; diálogo de confirmação; 409 recarrega com aviso |
| Contador | Consulta a cada 60 s só com a aba visível; anúncio só quando aumenta; título da aba |
| Dinheiro | `money.js`: "1.234,56" → 123456, "1234" → 123400, rejeita negativo e texto; exibição em BRL |
| Indicadores | Cada cartão com título, número, frase e mês anterior; "—" com o motivo quando o valor é `null`; NPS do mês aberto mostra "N respostas até agora"; troca de mês; R não renderiza o grupo Financeiros nem o CAC **e não chama** `/finance/indicators` |
| Estoque | Situação em texto; "Acabou" desabilitado com o item em falta; "Desfazer" só no último registro; estado vazio |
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
- Cadastro de outros profissionais e permissões por profissional (decisão 5: só a Brunna).
- Expiração automática de pedidos (pendência 21) e regras automáticas para faltas (D11).
- Exportação (CSV, PDF), gráficos, metas e comparação além do mês anterior.
- Tempo médio de espera (o usuário desistiu em 2026-11-24).
- Estoque completo: quantidades, validade, lote, fornecedor, custo por item, alertas.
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
