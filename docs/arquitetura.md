# Arquitetura

O projeto é uma aplicação full stack com frontend, backend e banco separados (CLAUDE.md,
seção 5). Este documento cresce junto com o projeto.

## Frontend

React 19 com Vite 8, em JavaScript. Rotas com React Router 8, ícones do Lucide, CSS puro em
arquivos separados do JSX. Sem Tailwind e sem TypeScript.

```text
frontend/src/
├── main.jsx          Ponto de entrada: fontes, estilos globais e roteador
├── routes/           Definição das rotas e tela de erro de rota
├── layouts/          SiteLayout (cabeçalho, conteúdo, rodapé, luz do mouse; fornece a sessão) e
│                     PatientLayout (barra lateral e abas da área do paciente)
├── pages/            Uma pasta por página; seções exclusivas ficam dentro dela
│   ├── Landing/
│   │   └── sections/ Hero, About (com o comparador), Procedures, Contact
│   ├── Login/        Entrar (/entrar)
│   ├── Register/     Criar conta (/cadastro)
│   ├── Scheduling/   Agendar (/agendar)
│   ├── Agenda/       Minha agenda (/minha-conta)
│   ├── History/      Histórico (/minha-conta/historico)
│   ├── Profile/      Perfil (/minha-conta/perfil)
│   ├── ClinicInfo/   A clínica (/minha-conta/clinica)
│   └── NotFound/
├── components/       Componentes usados por mais de uma página (inclui os de formulário:
│                     TextField, PasswordField, FormNotice, AuthShell, e o RequireAuth)
├── contexts/         AuthContext (provedor da sessão), authContext (o contexto) e useAuth
├── services/         Acesso à API: apiClient (fetch), authApi (autenticação e perfil) e
│                     schedulingApi (procedimentos, disponibilidade e agendamentos), que
│                     validam o formato de cada resposta
├── content/          Textos e dados da clínica, em um só lugar para revisão
├── hooks/            Hooks reutilizáveis (inclui useReveal: revelação ao rolar)
├── utils/            Funções puras (links de WhatsApp e de mapa, ciclo e animador das
│                     formas do recorte, revelação ao rolar, esquemas Zod dos formulários,
│                     mensagens de erro de autenticação e caminho de retorno seguro)
├── styles/           Tokens, base, layout e vidro canelado; editorial.css (apelidos dos
│                     tokens editoriais) e reveal.css (revelação ao rolar)
└── assets/           Arquivos importados pelo código (emblema da logo, imagem do hero e
                      máscara do cabelo)
```

A pasta `content/` não está na estrutura sugerida pelo CLAUDE.md. Ela foi criada para que a
clínica revise textos, contatos e procedimentos sem procurar dentro dos componentes.

### Convenções

- Cada componente tem sua pasta, com o `.jsx` e o `.css` de mesmo nome.
- Componentes usam exportação nomeada (`export function Hero`).
- Classes CSS seguem o padrão `bloco__elemento--variação`, com um seletor de classe só. Três
  exceções são aceitas, sempre com especificidade baixa:
  - a variação de estado do bloco aplicada aos seus elementos (`.hero--motion-paused .hero__rays-layer`);
  - combinações estruturais simples (`.hero__fact + .hero__fact`, `:first-child`);
  - tags dentro de um elemento de conteúdo, como o `dt` e o `dd` de uma lista de definição.
- Testes ficam ao lado do arquivo testado, com o sufixo `.test.js` ou `.test.jsx`.
- Dados da clínica nunca são escritos direto no componente: vêm de `content/`.

### Rotas

| Caminho    | Página                             | Carregamento             |
| ---------- | ---------------------------------- | ------------------------ |
| `/`        | Landing page                       | Junto do pacote inicial  |
| `/agendar` | Agendar consulta (protegida)       | Sob demanda, dentro de `RequireAuth` |
| `/entrar`  | Login                              | Sob demanda              |
| `/cadastro`| Cadastro de paciente               | Sob demanda              |
| `/minha-conta` | Minha agenda (protegida)       | Sob demanda, dentro de `RequireAuth` |
| `/minha-conta/historico` | Histórico (protegida) | Sob demanda, dentro de `RequireAuth` |
| `/minha-conta/perfil` | Perfil (protegida)       | Sob demanda, dentro de `RequireAuth` |
| `/minha-conta/clinica` | A clínica (protegida)   | Sob demanda, dentro de `RequireAuth` |
| `*`        | Página não encontrada              | Sob demanda              |

As rotas estão em `routes/routeConfig.jsx`. A página inicial entra no pacote principal por ser
a porta de entrada; as outras são carregadas só quando abertas. As áreas do paciente e do
administrador devem seguir o mesmo padrão sob demanda.

Rotas privadas ficam como filhas da rota de `RequireAuth` em `routeConfig.jsx`. Ele mostra um
estado de carregamento enquanto a sessão é verificada e, sem sessão, leva a
`/entrar?retorno=<caminho>`. As páginas do paciente ficam em `RequireAuth` > `PatientLayout`.
O guarda é só conveniência de navegação; a proteção dos dados é da API.

O `retorno` atravessa o cadastro: "Criar conta" no login leva o `retorno`, o cadastro o mantém
no link "Entrar" e, como não faz login automático, volta ao login com ele
(`utils/returnLink.js`). Todo valor passa por `safeReturnPath`.

Dados da área do paciente: `hooks/useApiResource` faz cada requisição com uma chave, cancela a
anterior ao trocar de chave ou desmontar, e um 401 no meio do uso encerra a sessão local
(`expireSession` do `AuthContext`), o que leva ao login com o retorno. Depois de editar o
perfil, `updateUser` atualiza o usuário da sessão.

Links de âncora usam `<Link to="/#contato">`. O `<ScrollRestoration>` do roteador rola até a
seção e o `SiteLayout` leva o foco do teclado para ela.

### Autenticação (fase 2)

Segue o desenho de [seguranca-e-privacidade.md](seguranca-e-privacidade.md) e o contrato da API
(seção "Backend").

- **Proxy.** Em `vite.config.js`, `server.proxy` e `preview.proxy` levam `/api` para
  `http://localhost:3000`, sem `changeOrigin`: o `Origin` do navegador chega intacto à API, que só
  aceita `POST` com `Origin` igual a `APP_ORIGIN`. A API fica na mesma origem do site (sem CORS)
  e o cookie `sid` vai sozinho (`credentials: 'same-origin'`).
- **Cliente HTTP** (`services/apiClient.js`). `apiRequest` lê `{ data }` e, em falha, lança
  `ApiError` com `status`, `code`, `message`, `details` (422) e `retryAfter` (segundos do
  `Retry-After` do 429). Cada chamada tem limite de 10 s; estourado, vira `NETWORK_ERROR` com
  mensagem de demora (o cancelamento de quem chamou continua sendo `AbortError`). `authApi.js`
  confere o formato da resposta: um 200 sem `data.user` (ou sem `data.message` no cadastro)
  vira `UNEXPECTED_ERROR`, nunca uma sessão com usuário indefinido. Todo `POST` leva `Content-Type: application/json` e corpo JSON (`{}`
  no logout). Falha de rede vira `NETWORK_ERROR`; resposta sem o formato da API com status 5xx
  vira `SERVER_UNAVAILABLE`. Nada vai para `localStorage` ou `sessionStorage`.
- **Sessão** (`contexts/`). `AuthProvider`, montado no `SiteLayout`, chama `GET /api/auth/me`
  ao abrir o app. Expõe, por `useAuth()`, `user`, `status` (`loading`, `authenticated` ou
  `anonymous`), `login` e `logout`. O cadastro não passa pelo contexto: a `RegisterPage` chama
  `registerRequest` direto, porque não muda a sessão. O resultado do `/me` inicial só vale
  enquanto o estado ainda é `loading`; `login` e `logout` abortam o `/me` pendente, então um `/me`
  tardio não desfaz um login nem refaz uma sessão encerrada. O usuário vive só em memória. Se o `/me` falhar
  por rede, a pessoa segue como anônima. O logout só limpa a sessão local depois de o servidor
  confirmar; `logout({ afterConfirm })` deixa a página navegar antes da limpeza, para que a rota
  protegida não redirecione ao login (a navegação usa `flushSync`, porque o roteador atualiza o
  estado numa transição e a limpeza passaria na frente).
- **Cadastro neutro.** O sucesso do `register` não autentica: a página leva a `/entrar` com o
  e-mail preenchido e a mensagem da API (passados no `state` do roteador, não na URL). A
  `LoginPage` guarda os dois no estado do componente e troca a entrada do histórico por uma sem
  `state`, para que não reapareçam ao recarregar.
- **Foco ao navegar.** O `SiteLayout` leva o foco ao `<main id="conteudo">` (sem rolar) quando o
  caminho muda e não há âncora; com âncora, o foco vai à seção. Não age na primeira carga nem
  quando só a consulta (`?...`) muda. Sem isso, o botão que tinha o foco some e o foco cai no
  `body`.
- **Retorno seguro.** `utils/safeReturnPath.js` só aceita caminho interno em `retorno`
  (começa com `/`, sem `//`, barra invertida, caractere de controle ou esquema); o padrão é
  `/minha-conta`. Protege contra redirecionamento aberto.
- **Erros.** `utils/authErrors.js` traduz 401 (mensagem genérica), 429 (mensagem e tempo do
  `Retry-After`), 422 (erros por campo) e falhas de rede.
- **Formulários.** React Hook Form com Zod (`utils/authSchemas.js`). A senha é medida em
  bytes com `TextEncoder` (10 caracteres a 72 bytes). A validação é só de usabilidade; vale a do
  servidor. Sem conexão (`useOnlineStatus`), o botão de envio fica desabilitado, com aviso. O
  foco vai ao primeiro campo inválido e o erro do servidor aparece num `role="alert"`.
- **Pendência da fase 3.** Qualquer 401 `UNAUTHENTICATED` numa chamada de rota privada deve
  zerar a sessão local (voltar a `anonymous`). Hoje a sessão vencida só é percebida ao recarregar
  a página, quando o `/me` responde 401.
- **Cache.** O service worker trata `/api` como `NetworkOnly` e o exclui do fallback de
  navegação; nada de `/api` entra em cache.

### Dependências do frontend

Instaladas na fase 2, além das já existentes:

| Pacote | Para quê | Alternativa considerada |
| --- | --- | --- |
| `zod` 4 | Esquemas de validação dos formulários; mesma versão maior do backend, e as regras de senha e telefone ficam escritas do mesmo jeito | Validar à mão: repetiria o que o Zod já faz e dificultaria manter igual ao servidor |
| `react-hook-form` 7 | Formulários sem re-renderizar a cada tecla, com foco automático no primeiro campo inválido (CLAUDE.md, seção 4) | Estado manual com `useState`: mais código e mais renderizações |
| `@hookform/resolvers` 7 | Liga o Zod ao React Hook Form (`zodResolver`). Suporta `zod` `^3.25 \|\| ^4` e `react-hook-form` `^7.55`, compatível com as versões acima | Escrever o resolvedor: sem ganho |

### Camadas de CSS

Todo arquivo CSS declara suas regras dentro de uma camada (`@layer`). A ordem é definida em
`styles/index.css` e repetida num `<style>` no início do `index.html`, e a última camada vence:

```text
reset → tokens → base → layout → components → pages → utilities
```

Com isso, uma regra de página sempre vence a de um componente, qualquer que seja a ordem em
que os arquivos são importados. A cópia no `index.html` é obrigatória: a primeira menção a uma
camada fixa a posição dela, e no build o CSS de um componente compartilhado (o do `Button`)
carrega antes do CSS principal. Sem ela, os componentes perdiam para o reset, e o texto do
botão dourado ficava claro sobre dourado (achado e corrigido em 2026-11-18; o teste
`styles/layers.test.js` guarda as duas listas iguais).

### Testes

Vitest. Testes de lógica rodam em Node. Testes de componente declaram
`// @vitest-environment jsdom` na primeira linha e usam a Testing Library.

O que o jsdom não cobre (layout, rolagem, foco visível, arraste real, movimento reduzido) é
conferido no navegador. Na fase 1 isso foi feito à mão, com capturas em 320, 390, 768, 1024,
1440 e 1920 px de largura.

## Backend

Node.js 22.12 ou superior (24 em desenvolvimento; ESM, JavaScript) com Express 5, monólito modular, MySQL/MariaDB e Prisma. A
especificação de segurança está em [seguranca-e-privacidade.md](seguranca-e-privacidade.md); o
modelo de dados, em `backend/prisma/schema.prisma`. A fase 2 cobre cadastro, login, sessão e
logout. A fase 3 acrescenta os módulos `services`, `professionals`, `availability` e
`appointments` (agendamento e área do paciente) e `PATCH /api/auth/me`. Os demais
(notifications, painel da clínica) entram nas próximas fases.

```text
backend/
├── prisma/                 Schema e migrations (fonte da verdade do banco)
├── test/                   setup.js (aponta para o banco de testes) e helpers.js
├── vitest.config.js
└── src/
    ├── app.js              createApp(): monta o Express sem listen (usado pelo Supertest)
    ├── server.js           listen + rotina de limpeza ao iniciar e a cada hora
    ├── config/env.js       Variáveis de ambiente validadas com Zod
    ├── database/           prisma.js (PrismaClient com o adaptador MariaDB) e connection.js
    │                       (monta a conexão a partir do ambiente, inclusive TLS)
    ├── middlewares/        requestId, requestLogger, noStore, verifyOrigin, requireJson,
    │                       rateLimiters, errorHandler (+ 404)
    ├── routes/index.js     Agrega as rotas dos módulos sob /api
    ├── utils/              errors (AppError), response, validate (Zod), crypto, logger, phone
    └── modules/auth/       routes, controller, service, repository, validator, middleware
                            (requireAuth), cookie e policy (parâmetros de sessão e bloqueio)
```

Regra de negócio fica no service; o controller só valida a entrada, chama o service e monta a
resposta; só o repository acessa o Prisma. Testes ficam ao lado do código (`*.test.js`).

### Como rodar

Dentro de `backend/`, com o `.env` preenchido a partir do `.env.example`:

| Comando | O que faz |
| --- | --- |
| `npm install` | Instala as dependências |
| `npm run db:generate` | Gera o Prisma Client (necessário depois de `npm install` ou de mudar o schema) |
| `npm run dev` | Servidor com `node --watch` e `--env-file-if-exists=.env`, em `http://localhost:3000` |
| `npm start` | Servidor sem `--watch` |
| `npm test` | Vitest + Supertest, **somente** no banco de testes |
| `npm run test:watch` | Vitest em modo observação |
| `npm run lint` | oxlint |

Os testes copiam `TEST_DATABASE_URL` para `DATABASE_URL` antes de importar o Prisma e abortam se
o nome do banco não terminar em `_test`. Rodam em série (um único banco) e com `BCRYPT_COST=4`.

O frontend (`http://localhost:5173`) deve chamar a API em `/api` na mesma origem, por meio do
proxy do Vite para `http://localhost:3000`. Não há CORS.

### Testar a instalação do PWA no celular

O PWA só instala por HTTPS (fora o `localhost` do próprio computador), e o service worker só
existe no build de produção. Dentro de `frontend/`:

1. `npm run build` e `npx vite preview --port 4173 --strictPort --host 127.0.0.1`.
2. Em outro terminal: `ngrok http http://127.0.0.1:4173 --host-header=rewrite` (o
   `--host-header` é preciso porque o Vite recusa endereços desconhecidos).
3. No celular, abrir o endereço `https://…ngrok-free.dev` e tocar em "Visit Site" no aviso do
   ngrok grátis. O aviso grava um cookie; o `<link rel="manifest">` tem
   `crossorigin="use-credentials"` para o navegador mandar esse cookie também ao buscar o
   manifesto (sem isso, viria a página de aviso no lugar dele).
4. Android (Chrome): menu ⋮ → "Instalar app". iPhone (Safari): Compartilhar → "Adicionar à
   Tela de Início". No iPhone o app instalado tem cookies próprios e pode mostrar o aviso do
   ngrok uma vez.

Enquanto o túnel estiver aberto, qualquer pessoa com o endereço chega ao site e, pelo `/api`,
ao backend local. Feche o ngrok depois do teste.

### Variáveis de ambiente

Só os nomes; valores em `backend/.env.example` (nunca versionar o `.env`).

| Variável | Observação |
| --- | --- |
| `DATABASE_URL` | Banco de desenvolvimento |
| `SHADOW_DATABASE_URL` | Usada só pelo `prisma migrate dev` |
| `TEST_DATABASE_URL` | Banco dos testes (nome termina em `_test`) |
| `NODE_ENV` | **Obrigatória, sem padrão**: `development`, `test` ou `production` |
| `PORT` | Padrão 3000 |
| `APP_ORIGIN` | Padrão `http://localhost:5173` fora de produção; origem aceita na checagem de `Origin` |
| `AUTH_HMAC_KEY` | Obrigatória; base64url de 32 bytes ou mais |
| `BCRYPT_COST` | Padrão 12; mínimo 4 (usado nos testes) |
| `TRUST_PROXY_HOPS` | Número exato de proxies na frente da API; `0` = sem proxy |
| `DATABASE_SSL` | Opcional: `true` liga TLS (com verificação do certificado) na conexão com o banco. Desligado por padrão (desenvolvimento local) |
| `DATABASE_SSL_CA_FILE` | Opcional: caminho de um arquivo PEM com a CA do banco; exige `DATABASE_SSL=true` |

**Em produção** (`NODE_ENV=production`) a API não inicia sem: `BCRYPT_COST` 12 ou mais, `APP_ORIGIN`
explícita e com `https://`, e `TRUST_PROXY_HOPS` definido. O placeholder de `AUTH_HMAC_KEY` do
`.env.example` é inválido de propósito.

### Contrato da API

Base: `/api`. Sempre JSON. Sucesso: `{ "data": ... }`. Erro:
`{ "error": { "code", "message", "details"? } }`, com `details` (lista de `{ field, message }`,
sem o valor enviado) só em erro de validação. Todas as respostas têm `Cache-Control: no-store`
e `X-Request-Id`. Requisições `POST` precisam de `Origin` igual a `APP_ORIGIN` (o navegador
envia sozinho) e, se tiverem corpo, `Content-Type: application/json` (até 10 kB). O frontend
deve enviar `fetch(..., { credentials: "include" })` quando a API estiver em outra origem; com
o proxy do Vite (mesma origem) o cookie vai por padrão.

Usuário público: `{ id, name, email, phone }` (telefone em E.164, ex.: `+5583988081231`).

| Método e rota | Corpo | Sucesso | Erros |
| --- | --- | --- | --- |
| `GET /api/health` | — | 200 `{ data: { status: "ok" } }` | |
| `POST /api/auth/register` | `{ name, email, phone, password }` | **202** `{ data: { message: "Cadastro recebido. Entre com seu e-mail e senha." } }`, sem cookie; idêntico para e-mail novo e existente | 422 validação; 429 |
| `POST /api/auth/login` | `{ email, password }` | 200 `{ data: { user } }` e cookie de sessão | 401 "E-mail ou senha incorretos."; 422; 429 "Muitas tentativas. Tente novamente mais tarde." com `Retry-After` (segundos) |
| `POST /api/auth/logout` | — | 204, apaga a sessão e limpa o cookie; idempotente | |
| `GET /api/auth/me` | — | 200 `{ data: { user } }` | 401 `UNAUTHENTICATED` |
| `PATCH /api/auth/me` | `{ name?, phone? }` (ao menos um) | 200 `{ data: { user } }` | 401; 422 (inclui e-mail, senha ou qualquer outro campo) |

Códigos de erro: `VALIDATION_ERROR` (422), `INVALID_JSON` (400), `FORBIDDEN_ORIGIN` (403),
`NOT_FOUND` (404), `PAYLOAD_TOO_LARGE` (413), `UNSUPPORTED_MEDIA_TYPE` (415),
`INVALID_CREDENTIALS` (401), `UNAUTHENTICATED` (401), `TOO_MANY_ATTEMPTS` (429, bloqueio do
identificador), `TOO_MANY_REQUESTS` (429, limite por IP), `BAD_REQUEST` (outros 4xx de biblioteca, ex.: 415 para
`charset` que não seja utf-8, com mensagem genérica) e `INTERNAL_ERROR` (500).

Entradas:

- `name`: 1 a 100 caracteres (após `trim`).
- `email`: `trim` e minúsculas, até 254 caracteres.
- `phone`: aceita `(83) 98808-1231`, `83988081231`, `+55 83 98808-1231` etc.; guardado em E.164.
- `password` (cadastro): 10 caracteres a 72 **bytes** em UTF-8, sem byte NUL, diferente do nome,
  do e-mail e do telefone. Sem regra de composição.
- Campos além dos listados são rejeitados (422).

Sessão: cookie `sid` (em produção `__Host-sid`), `HttpOnly`, `SameSite=Lax`, `Path=/`,
`Max-Age=18000` (5 h), `Secure` em produção. O token é opaco; no banco fica só o SHA-256.
Expira em 5 h absolutas ou 1 h sem uso. O login apaga a sessão do cookie anterior e mantém no
máximo 5 sessões válidas por usuário (a linha do usuário é travada com `SELECT ... FOR UPDATE`
na criação, para que logins simultâneos da mesma conta não passem de 5). Em rotas protegidas das próximas fases, usar o middleware
`requireAuth` (`modules/auth/auth.middleware.js`), que preenche `req.auth.user`.

E-mail no login: se não tiver o formato aceito no cadastro (ASCII), ou se o e-mail guardado não for
exatamente igual ao informado, a resposta é a mesma de uma senha errada (401 genérico, a falha é
contada e roda o bcrypt fictício). Isso impede que variações como `josé@x.com` (que a colação
`utf8mb4_unicode_ci` do banco casaria com `jose@x.com`) autentiquem ou driblem o bloqueio. Quando o
custo do bcrypt guardado difere do `BCRYPT_COST`, o hash é refeito no login.

Limites: 5 falhas em 15 min bloqueiam o e-mail (exista a conta ou não) por 15 min, e a senha
correta também é recusada nesse período. Por IP: login 20 falhas por 15 min, cadastro 10 por
hora, `/api` em geral 300 por 15 min (em memória, zeram ao reiniciar).

Rotina de limpeza (`cleanupExpired`): ao iniciar o servidor e a cada hora, apaga sessões
vencidas (absoluta ou por inatividade) e contadores de login sem atividade há mais de 1 hora.

### Agendamento (fase 3)

Todas as rotas abaixo exigem sessão (401 `UNAUTHENTICATED` sem ela). Sucesso `{ data }`; erro
`{ error: { code, message } }`.

| Método e rota | Entrada | Sucesso | Erros |
| --- | --- | --- | --- |
| `GET /api/services` | — | `{ services: [{ id, slug, name, category, durationMinutes, priceCents }] }`, ativos, odontologia antes de harmonização, depois `sortOrder`. `durationMinutes`: inteiro positivo (duração média, em minutos). `priceCents`: inteiro em centavos ou `null` enquanto a clínica não informar o preço (o frontend não deve tratar `null` como gratuito). Duração e preço são públicos desde 2026-11-19 (decisão do usuário) | |
| `GET /api/professionals` | — | `{ professionals: [{ id, name }] }`, só ativas | |
| `GET /api/availability/days` | `from`, `to` (`AAAA-MM-DD`), `serviceId?` | `{ timeZone, days: [{ date, available }] }`. O intervalo é cortado pela janela de agendamento; `available` = há ao menos um horário livre e reservável. Sem `serviceId`, vale o procedimento de menor duração | 422 (data inválida, `from > to`, mais de 62 dias); 404 (procedimento inexistente ou inativo) |
| `GET /api/availability` | `date`, `serviceId` (obrigatórios) | `{ date, timeZone, slots: [{ startsAt, endsAt, time, professionalId, available }] }`. `available: false` para ocupado ou bloqueado. Omite horários passados ou com menos de 2 h de antecedência. Dia fechado ou fora da janela: `slots: []` | 422; 404 |
| `POST /api/appointments` | `{ serviceId, professionalId, startsAt }` (ISO com `Z` ou deslocamento; campos extras são 422) | 201 `{ appointment }`, estado `REQUESTED` | 409 `SLOT_UNAVAILABLE` (ocupado, bloqueado, fora do expediente, da grade, da janela ou da antecedência); 409 `APPOINTMENT_LIMIT`; 404 (procedimento ou profissional inexistente, inativo ou que não se ligam); 422; 429 |
| `GET /api/appointments` | `scope=upcoming` ou `history`; `cursor?` | `{ appointments, nextCursor }`. `upcoming`: ativos futuros, do mais próximo, sem paginação. `history`: o resto, do mais recente, 20 por página; `nextCursor` é opaco (`null` na última) | 422 (escopo ausente, cursor inválido) |
| `POST /api/appointments/:id/cancel` | sem corpo | 200 `{ appointment }` | 404 (inexistente **ou de outra pessoa**); 409 `CANCEL_WINDOW_CLOSED` (menos de 24 h); 409 `NOT_CANCELLABLE` (já cancelado, realizado ou passado); 422 (id malformado); 429 |

`appointment`: `{ id, status, startsAt, endsAt, service: { id, name }, professional: { id, name },
canCancel, cancelDeadline }`. Datas em ISO UTC. `canCancel` = estado ativo e agora <=
`startsAt - 24 h`. Estados: `REQUESTED`, `CONFIRMED`, `CANCELLED`, `COMPLETED` (ver
[banco-de-dados.md](banco-de-dados.md), seção 4A).

**Parâmetros** (todos em `backend/src/config/scheduling.policy.js`, um só lugar):

| Constante | Valor |
| --- | --- |
| `CLINIC_TIME_ZONE` | `America/Fortaleza` |
| `BOOKING_WINDOW_DAYS` | 60 (último dia agendável = hoje na clínica + 60) |
| `MIN_LEAD_MS` | 2 h |
| `SLOT_STEP_MINUTES` | 60 |
| `MAX_ACTIVE_FUTURE_APPOINTMENTS` | 2 por paciente |
| `CANCEL_DEADLINE_MS` | 24 h |
| `MAX_DAYS_RANGE` | 62 dias (`/availability/days`) |
| `HISTORY_PAGE_SIZE` | 20 |

**Como a disponibilidade é calculada** (`availability.calculator.js`, funções puras que recebem
os dados e o relógio). Para cada período do horário semanal da profissional naquele dia da
semana, geram-se inícios de hora em hora enquanto o procedimento terminar dentro do período (o
almoço é o espaço entre dois períodos). Um horário fica `available: false` se se sobrepõe a um
bloqueio ou a um agendamento ativo (`início < fim do outro` e `fim > início do outro`), usando o
`endsAt` gravado (a duração real de cada um). Datas e horas locais usam `Intl` em
`utils/clinicTime.js`, sem dependência e sem fixar o deslocamento do fuso. O relógio é injetado
em `createApp({ now })`; os testes usam um relógio fixo.

**Como o pedido é criado.** O serviço chama a mesma função de cálculo dentro da transação de
reserva (ver [banco-de-dados.md](banco-de-dados.md), seção 4A.4): o `startsAt` precisa ser
exatamente um dos horários oferecidos e estar `available`, então janela, antecedência,
expediente, almoço, bloqueio e conflito são conferidos de novo no momento de gravar.

**Limites de taxa.** Criar e cancelar passam por dois limitadores próprios, 10 por hora cada: por
IP (antes da sessão) e por usuário (depois). Em memória, zeram ao reiniciar. Os GET usam só o
limite geral de `/api`.

**Escolhas além do contrato**: 404 `NOT_FOUND` quando o procedimento ou a profissional do pedido
não existem, estão inativos ou não se ligam; `serviceId` é obrigatório em `GET /api/availability`;
`NOT_CANCELLABLE` tem precedência sobre `CANCEL_WINDOW_CLOSED` (um agendamento já passado está
sempre dentro das 24 h).

### Dependências do backend

Fase 2. Nada além disto foi instalado.

| Pacote | Para quê | Alternativa considerada |
| --- | --- | --- |
| `express` 5 | Servidor HTTP e roteamento; o Express 5 propaga erros de handlers assíncronos ao tratador central | — (definido no CLAUDE.md) |
| `zod` | Validação de variáveis de ambiente e de toda entrada da API | — (definido no CLAUDE.md) |
| `bcrypt` | Hash de senha. O módulo nativo instalou no Windows/Node 24 (usa binário pré-compilado), então não foi preciso `bcryptjs` | `bcryptjs` (puro JS, mais lento) |
| `helmet` | Cabeçalhos de segurança (CSP restrita, `nosniff`, etc.) | Configurar à mão: mais fácil errar |
| `express-rate-limit` | Limite por IP em login, cadastro e `/api` | Contador próprio: reinventaria a roda |
| `cookie-parser` | Leitura do cookie de sessão; pequeno, mantido e muito usado | Ler o cabeçalho `Cookie` à mão |
| `vitest` (dev) | Testes, o mesmo runner do frontend | — |
| `supertest` (dev) | Testes HTTP sem abrir porta | — |
| `oxlint` (dev) | Lint, o mesmo do frontend | — |

Não usados de propósito: `dotenv` (o Node lê o `.env` com `--env-file-if-exists` e
`process.loadEnvFile`), `cors` (CORS desligado, API e frontend na mesma origem), TypeScript e
qualquer ORM ou driver além do Prisma com o adaptador MariaDB.

`npm audit` (todas as dependências) aponta 5 avisos altos de `picomatch` (ReDoS), vindos só de
`vitest`/`vite` (ferramenta de teste, fora do caminho de execução da API). Em produção
(`npm audit --omit=dev`) não há vulnerabilidades. Não aplicar `npm audit fix --force`: ele
rebaixaria o vitest.

### Banco de dados

MySQL/MariaDB com Prisma e migrations versionadas (`backend/prisma/`). Datas em UTC. O modelo
completo planejado está em [banco-de-dados.md](banco-de-dados.md).
