# Banco de dados

Este documento descreve o modelo de dados da Brilhant Clinic. O modelo completo é planejado aqui
antes das funcionalidades que dependem dele. **As tabelas das fases 2 e 3 existem no
`schema.prisma`**, mais a coluna `sessions.remember` e a tabela `password_reset_codes` (seção
4B, 2026-11-20); o restante está planejado e marcado com o que ainda depende da clínica.

Arquivos: `backend/prisma/schema.prisma`, `backend/prisma/migrations/`,
`backend/prisma.config.js`, `backend/src/database/prisma.js`.

## 1. Stack e versões

| Item           | Escolha                                                                          |
| -------------- | -------------------------------------------------------------------------------- |
| Servidor (dev) | MariaDB 10.4 do XAMPP ([decisoes-tecnicas.md](decisoes-tecnicas.md), item 12)    |
| Produção       | Ainda não definida (MySQL 8 ou MariaDB). O schema é portável entre os dois       |
| ORM            | Prisma 7.10.1 (`prisma`, `@prisma/client`, `@prisma/adapter-mariadb`) + `mariadb` 3 |
| Gerador        | `prisma-client-js` (cliente em `node_modules`, JavaScript puro, sem compilação)  |

O Prisma 8 não é usado: no momento da escolha a tag `latest` era uma candidata (`8.0.0-rc`) e a
documentação dele trata o MariaDB como "early preview, só migrations".

## 2. Convenções

- **Datas em UTC**, tipo `DATETIME(3)` (milissegundos). Nunca `TIMESTAMP` (limite do ano 2038 e
  conversão pelo fuso da sessão). A conexão do backend força `time_zone = '+00:00'` e o driver usa
  `timezone: "Z"`, então até o `DEFAULT CURRENT_TIMESTAMP(3)` fica em UTC. A apresentação e as
  regras da clínica (dia útil, horário de atendimento) usam `America/Fortaleza` (UTC-3, sem
  horário de verão) e a conversão acontece no backend, nunca no banco. Horário de atendimento
  recorrente (ex.: "08:00") será guardado como hora local da clínica (`TIME`), pois não é um
  instante.
- **IDs**: UUID v4 em `CHAR(36)`, gerado pelo Prisma (`@default(uuid())`). IDs que aparecem em URL
  não podem ser sequenciais, para não permitir enumeração. Isso **não substitui a autorização**:
  toda rota confere se o recurso pertence a quem pede (proteção contra IDOR). `CHAR(36)` funciona
  igual no MySQL 8 e no MariaDB 10.4, que não tem tipo `UUID` nativo. Tabelas auxiliares cuja chave
  é um valor natural (hash) usam essa chave.
- **Nomes**: tabelas no plural e colunas em `snake_case`, via `@@map`/`@map`; modelos e campos em
  PascalCase/camelCase no Prisma.
- **E-mail**: normalizado antes de gravar e de buscar: `trim()` e minúsculas. Coluna única. A
  validação do formato é do Zod no backend.
- **Telefone**: formato E.164 (`+` e código do país, ex.: `+5583988081231`), no máximo 16
  caracteres. O backend converte a entrada do formulário (com ou sem máscara, com ou sem `+55`)
  para esse formato antes de gravar. Não é único (familiares podem dividir o número) e não é
  credencial de login. Ver [seguranca-e-privacidade.md](seguranca-e-privacidade.md).
- **Portabilidade MySQL 8 / MariaDB 10.4**: só `CHAR`, `VARCHAR`, `INT`, `DATETIME(3)`, `TIME`,
  `BOOLEAN` (tinyint), `TEXT`. Evitar `JSON` nativo (no MariaDB é alias de `LONGTEXT`), `UUID`,
  colunas geradas com sintaxe específica, índices funcionais e restrições `CHECK` sem teste nos
  dois servidores. Charset `utf8mb4` com collation `utf8mb4_unicode_ci` (gerada pelo Prisma),
  existente nos dois. Comparações de texto são insensíveis a maiúsculas.
- **Segredos**: senha só como hash bcrypt (60 caracteres). Token de sessão só como SHA-256 em hex
  (64 caracteres). Identificador do limite de tentativas e código de recuperação de senha como
  HMAC-SHA256 em hex (64 caracteres). Nada disso é registrado em log.
- **Migrations**: toda mudança de schema passa por `prisma migrate dev` (desenvolvimento) e
  `prisma migrate deploy` (demais ambientes). Nunca editar migration já aplicada. Mudanças
  destrutivas (remover ou renomear coluna) usam expand/contract, em deploys separados, e exigem
  confirmação explícita.

## 3. Modelo conceitual completo

Legenda: **F2** = implementado na fase 2. **Planejado** = não existe no schema ainda.
"Depende" aponta a decisão pendente em [requisitos.md](requisitos.md).

| Entidade                      | Situação   | Finalidade e principais campos                                                                                         | Depende                                 |
| ----------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `users`                       | F2         | Paciente com credenciais: nome, e-mail único, telefone (E.164), hash da senha, datas de verificação (nulas por ora)    | Decisão 3 (perfil/papel, depois)        |
| `sessions`                    | F2         | Sessão no servidor: hash do token, usuário, expiração absoluta e por inatividade, `remember` ("lembre de mim", 2026-11-20) |                                         |
| `login_attempts`              | F2         | Estado do limite de tentativas por identificador (login e pedidos de código de recuperação)                            |                                         |
| `password_reset_codes`        | 2026-11-20 | Código de recuperação de senha: hash, validade, tentativas erradas; um por usuário                                     |                                         |
| Papel/permissão administrativa | Planejado | Coluna `role` em `users` ou tabela própria, conforme o resultado da decisão 3. Migration aditiva (coluna com padrão `PATIENT`) | **3**                                   |
| `professionals`               | F3         | Nome, registro profissional (só se a clínica fornecer), foto, ativo. Pode se ligar a `users` se o profissional tiver login | **5**, **3**                          |
| `services`                    | F3         | Nome, categoria (odontologia / harmonização), descrição, `duration_minutes`, `price_cents` (nulos até a clínica aprovar), ativo | **4**                           |
| `professional_services`       | F3         | N:N: quais profissionais fazem quais serviços; PK composta                                                             | **5**                                   |
| `working_hours`               | F3         | Horário semanal por profissional: dia da semana, `start_time`, `end_time` (hora local), intervalos como linhas separadas | **5**                                   |
| `schedule_blocks`             | F3         | Bloqueio de dia inteiro ou período: profissional (nulo = clínica toda), `starts_at`/`ends_at` em UTC, motivo curto      | **5**                                   |
| `appointments`                | F3         | Paciente, profissional, serviço, `starts_at`, `ends_at` (UTC), `status`, `slot_key` (ver 3.1), criado/atualizado, cancelamento (quem, quando) | **4**, **5**, **9** |
| Histórico de estados          | Planejado  | `appointment_status_history`: agendamento, estado anterior e novo, quem mudou, quando                                  | **9**                                   |
| `consents`                    | Planejado  | Titular, finalidade (ex.: `WHATSAPP_NOTIFICATIONS`, `MARKETING`), versão do texto, concedido/revogado em, origem. Marketing separado das comunicações do serviço | **6**, **7**  |
| `notification_log`            | Planejado  | Canal, tipo, agendamento, resultado (ok/falha, código), sem corpo da mensagem nem telefone                             | **6**                                   |
| `audit_log`                   | Planejado  | Ator, ação, entidade, id da entidade, instante, IP truncado ou hash. Sem dados de saúde e sem dados pessoais desnecessários | **3**, **7**                      |

Dados de saúde não são coletados. Se algum dia um campo de observação clínica for pedido, ele é
dado sensível e exige decisão e revisão antes de existir.

### 3.1 Como o banco impedirá a reserva dupla (plano original, substituído)

> **Substituído na fase 3.** O que foi implementado está na seção 4A.4: travamento da linha da
> profissional com `SELECT ... FOR UPDATE` dentro da transação, sem a tabela `appointment_slots`.
> O texto abaixo fica como registro da alternativa considerada. As colunas da tabela acima
> (`slot_key`, `start_time`/`end_time`) não foram usadas como descritas (ver 4A.1).

Só a lógica de negócio não basta: duas requisições simultâneas podem passar pela checagem. O banco
precisa recusar a segunda. O MySQL 8 e o MariaDB 10.4 não têm restrição de exclusão por intervalo
(que o PostgreSQL tem), então o plano, ainda sujeito à decisão 4 (durações), é:

1. Os horários oferecidos são **slots de tamanho fixo** (por exemplo, 15 ou 30 minutos, valor a
   definir com a clínica). Um agendamento ocupa N slots consecutivos, conforme a duração do serviço.
2. Tabela `appointment_slots` (`professional_id`, `slot_start` UTC, `appointment_id`) com
   `UNIQUE (professional_id, slot_start)`. O agendamento insere seus N slots **na mesma transação**
   que cria a linha em `appointments`. Se qualquer slot já existir, o `INSERT` falha por violação
   de chave única, a transação é desfeita e o backend responde 409.
3. Cancelar apaga as linhas de slots, liberando o horário; o agendamento permanece com o estado
   `CANCELED` para histórico.
4. Dentro da transação, o backend também valida horário de atendimento, bloqueios e profissional
   ativo, e pode usar `SELECT ... FOR UPDATE` no profissional para serializar a checagem. A
   restrição única é a garantia final.

A tabela de slots só será desenhada de fato na fase 3, com a granularidade aprovada. Alternativa
descartada: trigger de verificação de sobreposição, por ser mais frágil sob concorrência e
difícil de testar.

### 3.2 Estados do agendamento (proposta original; os da fase 3 estão na seção 4A.2)

`REQUESTED` (solicitado) → `CONFIRMED` (confirmado) → `COMPLETED` (concluído), com `CANCELED` e
`NO_SHOW` (falta) como saídas. Confirmar agendamento não significa pagamento confirmado. O fluxo
final (se há confirmação manual ou automática, prazos de cancelamento e reagendamento) só é fixado
após a clínica responder a decisão 9. Em Prisma será um `enum`, que no MySQL vira `ENUM`; acrescentar
valores depois é uma migration aditiva.

## 4. Fase 2: tabelas implementadas

Migration: `backend/prisma/migrations/20261117214517_fase2_auth`, aplicada nos bancos de
desenvolvimento e de testes. As regras de sessão e de limite de tentativas vêm da revisão em
[seguranca-e-privacidade.md](seguranca-e-privacidade.md).

### 4.1 `users`

| Coluna              | Tipo               | Observação                                                              |
| ------------------- | ------------------ | ----------------------------------------------------------------------- |
| `id`                | `CHAR(36)` PK      | UUID v4                                                                 |
| `name`              | `VARCHAR(100)`     | Nome informado no cadastro                                              |
| `email`             | `VARCHAR(254)`     | Único. 254 é o máximo prático de um e-mail. Normalizado                 |
| `phone`             | `VARCHAR(16)`      | E.164 (`+55...`). Não único                                             |
| `password_hash`     | `CHAR(60)`         | bcrypt                                                                  |
| `email_verified_at` | `DATETIME(3)` nulo | Nulo até existir verificação de e-mail (fase 6)                         |
| `phone_verified_at` | `DATETIME(3)` nulo | Nulo até existir verificação do telefone (opt-in no WhatsApp oficial)   |
| `created_at`        | `DATETIME(3)`      | UTC                                                                     |
| `updated_at`        | `DATETIME(3)`      | UTC, atualizado pelo Prisma                                             |

Índices: PK e `users_email_key` (único). Não há índice em `phone`: nada na fase 2 consulta por
ele. Se o painel administrativo passar a buscar por telefone, cria-se o índice nessa fase.

As colunas de verificação existem para que o sistema nunca trate e-mail ou telefone como
confirmados sem que isso tenha acontecido: nenhuma mensagem automática deve sair para um telefone
com `phone_verified_at` nulo.

### 4.2 `sessions`

| Coluna         | Tipo              | Observação                                                                    |
| -------------- | ----------------- | ----------------------------------------------------------------------------- |
| `id`           | `CHAR(36)` PK     | UUID v4                                                                       |
| `user_id`      | `CHAR(36)` FK     | `users.id`, `ON DELETE CASCADE`: excluir o usuário apaga as sessões           |
| `token_hash`   | `CHAR(64)` único  | SHA-256 em hex do token do cookie. O token nunca é gravado                    |
| `created_at`   | `DATETIME(3)`     | UTC                                                                           |
| `last_seen_at` | `DATETIME(3)`     | UTC, padrão: agora. Base da expiração por inatividade (1 h)                   |
| `expires_at`   | `DATETIME(3)`     | UTC. Expiração absoluta: 5 horas após `created_at` (30 dias se `remember`)    |
| `remember`     | `BOOLEAN` (padrão falso) | "Lembre de mim" (2026-11-20). Verdadeiro: 30 dias e sem corte por inatividade |

Índices: PK, `sessions_token_hash_key` (único), `sessions_user_id_created_at_idx`
(`user_id`, `created_at`) e `sessions_expires_at_idx` (`expires_at`). `remember` não tem índice:
só entra no filtro da limpeza, que já varre uma tabela pequena.

A sessão vale enquanto `expires_at > agora` **e**, se `remember` for falso, `last_seen_at > agora
- 1 h`. O backend atualiza `last_seen_at` no máximo a cada 5 minutos, para não gravar a cada
requisição.

### 4.3 `login_attempts`

| Coluna              | Tipo               | Observação                                                      |
| ------------------- | ------------------ | --------------------------------------------------------------- |
| `identifier_hash`   | `CHAR(64)` PK      | HMAC-SHA256 em hex do e-mail normalizado, com a chave `AUTH_HMAC_KEY`. Existe a conta ou não |
| `failures`          | `INT` (padrão 0)   | Falhas dentro da janela atual                                   |
| `window_started_at` | `DATETIME(3)`      | Início da janela de contagem                                    |
| `locked_until`      | `DATETIME(3)` nulo | Bloqueado até este instante; nulo = sem bloqueio                |
| `updated_at`        | `DATETIME(3)`      | Última atividade; usado na limpeza                              |

Índices: PK e `login_attempts_updated_at_idx` (`updated_at`).

O número de tentativas, a janela e o tempo de bloqueio ficam no código, não no schema (hoje: 5
falhas em 15 min bloqueiam por 15 min). A mesma tabela guarda o limite de pedidos de código de
recuperação de senha (3 por hora, bloqueio de 1 h), com outro identificador: HMAC-SHA256 com uma
chave **derivada** da `AUTH_HMAC_KEY` (o identificador do login usa a chave direta), para os
dois contadores nunca caírem na mesma linha. Usa-se HMAC com chave secreta, e não SHA-256 puro, porque
e-mails têm pouca entropia e um hash simples seria revertido por dicionário se a tabela vazasse.
Mesmo assim, trate a tabela como dado pessoal e apague rápido. Trocar `AUTH_HMAC_KEY` zera todos
os contadores e bloqueios (as chaves antigas deixam de casar), o que é aceitável, mas deve ser
feito sabendo disso.

### 4.4 Consultas reais e índices

| Consulta                                                          | Como o banco atende                                                                                   |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Buscar usuário por e-mail (login, duplicidade no cadastro)        | `users_email_key` (único). A unicidade também fecha a corrida de dois cadastros simultâneos com o mesmo e-mail: o segundo recebe erro `P2002`, que o backend traduz para resposta genérica |
| Buscar sessão pelo hash do token, checando as duas expirações     | `findFirst({ where: { tokenHash, expiresAt: { gt: agora }, lastSeenAt: { gt: limiteInatividade } }, include: { user } })`. O índice único de `token_hash` localiza uma linha; `expires_at` e `last_seen_at` só filtram essa linha |
| Renovar `last_seen_at`                                            | `update` pela PK, no máximo a cada 5 min por sessão                                                   |
| Apagar a sessão no logout                                         | `deleteMany({ where: { tokenHash } })` (idempotente: não falha se já não existir)                     |
| Limite de 5 sessões por usuário                                   | Ao criar a sessão: ler as do usuário ordenadas por `created_at` e apagar as mais antigas além do limite, na mesma transação. Atendido por `sessions_user_id_created_at_idx` (`user_id` igualdade, `created_at` ordenação, sem ordenação extra) |
| Revogar sessões do usuário (troca de senha, "sair de todos")      | `deleteMany({ where: { userId } })`, via o mesmo índice (prefixo `user_id`). A chave estrangeira usa esse índice, então não há índice extra só para ela |
| Limpar sessões vencidas                                           | `deleteMany({ where: { OR: [{ expiresAt: { lte: agora } }, { remember: false, lastSeenAt: { lte: limiteInatividade } }] } })`: sessão lembrada só vence pela expiração absoluta. A parte `expires_at` usa `sessions_expires_at_idx`; a parte `last_seen_at` varre a tabela, que é pequena e limpa com frequência. Se a tabela crescer e a medição mostrar custo, avalia-se um índice em `last_seen_at` |
| Ler o estado de tentativas por identificador                      | Busca pela PK `identifier_hash`                                                                       |
| Registrar falha / zerar após sucesso                              | `upsert` pela PK; zerar é `deleteMany` pela PK                                                        |
| Limpar bloqueios e contadores vencidos                            | `deleteMany({ where: { updatedAt: { lt: limite } } })` via `login_attempts_updated_at_idx`. O limite deve ser maior que a janela e o bloqueio juntos, para não apagar um bloqueio ativo |

Concorrência no limite de tentativas: duas falhas simultâneas para o mesmo identificador podem
ler o mesmo contador. O backend deve incrementar de forma atômica (`failures: { increment: 1 }`
dentro do `upsert`) em vez de ler, somar e gravar.

Cada índice acima corresponde a uma consulta descrita. Se a consulta deixar de existir, o índice
sai.

### 4.5 Retenção (rascunho para a política de retenção)

| Dado                | Retenção sugerida                                                              |
| ------------------- | ------------------------------------------------------------------------------ |
| `sessions`          | Até `expires_at` ou o fim da inatividade (esta só para `remember = false`); a limpeza periódica apaga as vencidas (de hora em hora) |
| `login_attempts`    | Algumas horas após o fim do bloqueio ou da janela (em até 2 h na prática)      |
| `password_reset_codes` | Até `expires_at` (15 min), ou até o uso, ou até a 5ª tentativa errada; a limpeza apaga os vencidos (de hora em hora) |
| `users`             | Enquanto a conta existir; eliminação a pedido do titular (ver LGPD), sujeita ao que a clínica precisa guardar por obrigação legal. Prazos finais dependem da clínica |

Quem executa a limpeza (tarefa agendada no próprio Node ou rotina externa) é decisão do backend.

## 4A. Fase 3: agendamento

Migration: `backend/prisma/migrations/20261118191224_fase3_agendamento` (só cria tabelas, sem
alterar as da fase 2). Seed: `npm run db:seed` (`backend/prisma/seed.js`), idempotente: cria a
profissional Brunna Emanuelly, os 8 procedimentos (slugs e nomes de
`frontend/src/content/procedures.js`), a ligação entre eles e o horário de trabalho; nunca
sobrescreve duração, preço ou `active` já ajustados. Procedimentos retirados (`RETIRED_SLUGS`,
hoje só `periodontia`, desde 2026-11-18) saem do banco; se já tiverem consulta marcada, ficam
só desativados, para o histórico continuar válido. Os testes não usam o seed: criam e apagam os
próprios dados no banco `*_test`.

### 4A.1 Modelos

| Tabela | Colunas principais | Observações |
| --- | --- | --- |
| `professionals` | `id`, `name` (100), `active` | |
| `services` | `id`, `slug` (80, único), `name` (120), `category` (enum `DENTISTRY` / `FACIAL_HARMONIZATION`), `duration_minutes` (padrão 60), `price_cents` (nulo), `active`, `sort_order` | Duração provisória; preço nulo (a clínica não informou) |
| `professional_services` | PK composta (`professional_id`, `service_id`) | `ON DELETE CASCADE` nos dois lados |
| `working_hours` | `id`, `professional_id`, `weekday` (0 = domingo ... 6 = sábado), `start_minute`, `end_minute` | Minutos desde 00:00 no fuso da clínica (540 = 09:00), não `TIME`: simplifica a conta. Várias linhas por dia; o almoço é o intervalo entre duas linhas. Único em (`professional_id`, `weekday`, `start_minute`) |
| `schedule_blocks` | `id`, `professional_id`, `starts_at`, `ends_at` (UTC), `reason` (200, nulo) | `reason` é interno: nunca vai ao paciente. O painel que cria bloqueios é da fase 4; a disponibilidade já os respeita. Sempre de uma profissional (bloqueio da clínica inteira ficou para a fase 4) |
| `appointments` | `id`, `patient_id` (para `users`), `professional_id`, `service_id`, `starts_at`, `ends_at` (UTC), `status` (enum), `cancelled_at`, `cancelled_by` (enum `PATIENT` / `CLINIC`), `created_at`, `updated_at` | Sem campo livre do paciente (LGPD: nenhum dado de saúde). Chaves estrangeiras `ON DELETE RESTRICT`: apagar um paciente exige decidir antes o que fazer com o histórico (política de retenção) |

### 4A.2 Estados do agendamento

| Estado | Ocupa o horário? | Quem muda |
| --- | --- | --- |
| `REQUESTED` (solicitado) | sim | criado pelo paciente |
| `CONFIRMED` (confirmado) | sim | clínica (fase 4) |
| `CANCELLED` | não | paciente, até 24 h antes (`cancelled_by = PATIENT`), ou clínica (fase 4) |
| `COMPLETED` (realizado) | não | clínica (fase 4) |

Nada muda de estado sozinho nesta fase. "Próximas" = `starts_at >= agora` e estado `REQUESTED`
ou `CONFIRMED`; "histórico" = todo o resto. Confirmar não significa pagamento. O estado
`NO_SHOW` da proposta original não foi criado (acrescentar valor a um enum é migration aditiva).

### 4A.3 Índices e consultas

| Índice | Consulta que atende |
| --- | --- |
| `appointments (professional_id, starts_at)` | Conflito e disponibilidade: agendamentos da profissional que tocam um intervalo |
| `appointments (patient_id, starts_at)` | Minha agenda, histórico paginado por cursor (`starts_at`, `id`) e contagem do limite de 2 ativos futuros |
| `appointments (service_id)` | Exigido pela chave estrangeira (apagar ou atualizar procedimento) |
| `schedule_blocks (professional_id, starts_at)` | Bloqueios que tocam um intervalo |
| `working_hours` único (`professional_id`, `weekday`, `start_minute`) | Horário da profissional por dia; impede períodos duplicados e torna o seed idempotente |
| `services (category, sort_order)` | Listagem do catálogo |
| `professional_services (service_id)` | Profissionais que fazem um procedimento |

### 4A.4 Concorrência (nunca dois ativos sobrepostos da mesma profissional)

O MySQL 8 e o MariaDB 10.4 não têm restrição de exclusão por intervalo. Como a duração varia por
procedimento (um agendamento pode sobrepor outros que começam em horários diferentes), uma chave
única por horário não basta; a garantia é o **travamento da profissional**:

1. `POST /api/appointments` abre uma transação em `READ COMMITTED`.
2. `SELECT ... FOR UPDATE` na linha do **paciente** e, depois, na da **profissional**, sempre
   nessa ordem (evita deadlock). O primeiro serializa os pedidos da mesma pessoa (limite de 2); o
   segundo, quem disputa a agenda dela. Quem chega depois espera o commit do primeiro.
3. Já com o lock, relê horário de trabalho, bloqueios e agendamentos ativos, confere limite do
   paciente, janela, antecedência e sobreposição (considerando a duração) e só então insere.
4. Qualquer falha desfaz a transação (409). Teste: dois pedidos simultâneos ao mesmo horário
   resultam em um 201 e um 409; sem o `FOR UPDATE`, o teste falha.

Limitação: o travamento vale para quem usa a API. Uma escrita direta no banco (script, painel
futuro) precisa seguir o mesmo protocolo (lock da profissional e conferência) ou usar o mesmo
código.

## 4B. "Lembre de mim" e recuperação de senha (2026-11-20)

Migration: `backend/prisma/migrations/20261121005559_lembrar_de_mim_e_recuperacao_de_senha`.
**Só aditiva**: uma coluna com padrão (`sessions.remember`, falso para as sessões que já existem)
e uma tabela nova. Nada é apagado nem reescrito. Depois dela, rode `npm run db:generate`: o
Prisma 7 não gera o cliente sozinho no `migrate dev`.

### 4B.1 `sessions.remember`

| Coluna     | Tipo                     | Observação                                              |
| ---------- | ------------------------ | ------------------------------------------------------- |
| `remember` | `BOOLEAN NOT NULL DEFAULT false` | Verdadeiro: `expires_at` 30 dias após o login e sem corte por inatividade |

### 4B.2 `password_reset_codes`

| Coluna            | Tipo                | Observação                                                                  |
| ----------------- | ------------------- | --------------------------------------------------------------------------- |
| `user_id`         | `CHAR(36)` PK e FK  | `users.id`, `ON DELETE CASCADE`. A PK garante **um código ativo por usuário** |
| `code_hash`       | `CHAR(64)`          | `HMAC-SHA256(AUTH_HMAC_KEY, "<user_id>:<código>")` em hex. O código nunca é gravado |
| `failed_attempts` | `INT` (padrão 0)    | Tentativas gastas no código atual; ao chegar a 5, a linha é apagada         |
| `expires_at`      | `DATETIME(3)`       | UTC. 15 minutos após o pedido                                               |
| `created_at`      | `DATETIME(3)`       | UTC                                                                         |

Índices: PK (`user_id`) e `password_reset_codes_expires_at_idx` (`expires_at`).

| Consulta                                   | Como o banco atende                                                                                   |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Gravar o código (pedido novo)              | `INSERT ... ON DUPLICATE KEY UPDATE` pela PK: substitui o anterior e zera as tentativas. SQL direto porque o `upsert` do Prisma no MySQL lê e depois grava, e dois pedidos simultâneos estourariam a chave |
| Gastar uma tentativa (confirmação)         | `UPDATE ... SET failed_attempts = failed_attempts + 1 WHERE user_id = ? AND expires_at > agora AND failed_attempts < 5` e, na mesma transação, `SELECT` do hash. É atômico: com palpites paralelos, só 5 conseguem a atualização |
| Apagar ao esgotar as tentativas            | `DELETE ... WHERE user_id = ? AND failed_attempts >= 5`                                               |
| Concluir a recuperação                     | Uma transação: `DELETE` do código com o hash certo (`count` 1 = quem consumiu; 0 = outra requisição já usou, desfaz tudo), `UPDATE` da senha, `DELETE` de todas as sessões do usuário (índice `sessions_user_id_created_at_idx`) e do contador de login |
| Limpar os vencidos                         | `DELETE ... WHERE expires_at <= agora`, via `password_reset_codes_expires_at_idx`                      |

O código vale 15 minutos e o contador de pedidos (em `login_attempts`) no máximo 1 hora, então a
tabela fica pequena. Trate as duas como dado pessoal: um hash simples de e-mail ou de código de 6
dígitos seria revertido por dicionário, e o HMAC só protege enquanto a `AUTH_HMAC_KEY` ficar fora
do banco. Apague rápido.
Trocar a `AUTH_HMAC_KEY` invalida os códigos pendentes e os contadores, o que é aceitável.

## 5. Como usar no backend

```js
import { prisma } from "./database/prisma.js";

const user = await prisma.user.findUnique({ where: { email } });
```

- `src/database/prisma.js` exporta **um único** `PrismaClient`, com o adaptador MariaDB e um pool de
  até 10 conexões. Não crie outros clientes.
- A URL vem de `DATABASE_URL`. O módulo lança erro se ela faltar. Em testes, defina `DATABASE_URL`
  com o valor de `TEST_DATABASE_URL` antes de importar o módulo.
- Carregue o `.env` no processo (por exemplo, `node --env-file=.env`) antes de importar o módulo.
- Ao encerrar o processo (e nos testes), chame `await prisma.$disconnect()`.
- Acesso ao Prisma fica nos `*.repository.js`, não nos controllers.
- Escreva sempre pelo Prisma (ou por SQL que informe as datas em UTC): a conexão já fixa o fuso
  da sessão em UTC, mas um cliente externo gravando com o fuso local do servidor misturaria horários.

## 6. Variáveis de ambiente

| Variável              | Uso                                                                 |
| --------------------- | ------------------------------------------------------------------- |
| `DATABASE_URL`        | Banco de desenvolvimento (aplicação e `migrate dev`)                |
| `SHADOW_DATABASE_URL` | Banco de sombra do `migrate dev`. O Prisma apaga o conteúdo dele    |
| `TEST_DATABASE_URL`   | Banco dos testes automatizados                                      |

`backend/.env` não é versionado; `backend/.env.example` traz valores fictícios. A chave
`AUTH_HMAC_KEY` (identificador do limite de tentativas) é lida pelo backend, não pelo Prisma;
quem a define é o backend-developer.

## 7. Preparar e operar o banco local

O MariaDB do XAMPP tem senha no `root`. O `root` só serve para a preparação inicial, feita **uma
vez por um administrador**; a aplicação nunca o usa.

1. Com o MariaDB ligado, o administrador executa `backend/prisma/setup-dev-db.sql` depois de
   trocar `__SENHA__` pela senha de `DATABASE_URL` (num arquivo temporário, apagado em seguida;
   a senha não vai para o Git). O script cria os bancos `brilhant_clinic`, `brilhant_clinic_test`
   e `brilhant_clinic_shadow` e o usuário `brilhant_app`@`localhost` com `ALL` apenas nesses três
   bancos. Não é uma migration e não apaga nada. Exemplo:
   `mysql -u root -p < arquivo-temporario.sql`.
2. Copiar `backend/.env.example` para `backend/.env` e preencher as URLs.
3. Dentro de `backend/`:

| Comando                                  | O que faz                                                           |
| ---------------------------------------- | ------------------------------------------------------------------- |
| `npm run db:validate`                    | Valida o `schema.prisma`                                            |
| `npm run db:migrate -- --name descricao` | Cria e aplica migration no banco de desenvolvimento                 |
| `npm run db:deploy`                      | Aplica migrations pendentes sem criar novas                         |
| `npm run db:status`                      | Mostra o estado das migrations                                      |
| `npm run db:generate`                    | Regenera o cliente. **No Prisma 7 o `migrate dev` não roda isto sozinho**: rode depois de cada migration |
| `PRISMA_DB=test npm run db:deploy`       | Aplica as migrations no banco de testes (bash). No PowerShell: `$env:PRISMA_DB="test"; npm run db:deploy` |

`PRISMA_DB=test` faz o `prisma.config.js` usar `TEST_DATABASE_URL` no lugar de `DATABASE_URL`.
Não use `migrate dev` com `PRISMA_DB=test`; no banco de testes só se aplica (`deploy`).

Riscos conhecidos do ambiente local:

- O `root` do XAMPP é um administrador total. Mantenha o MariaDB escutando só em `127.0.0.1` e
  use sempre `brilhant_app` na aplicação. Não use o XAMPP em produção.
- `brilhant_app` tem `ALL` nos três bancos porque também roda as migrations. Em produção,
  separar um usuário de migration (DDL) de um usuário de runtime (só `SELECT`, `INSERT`,
  `UPDATE`, `DELETE`).
- O MariaDB 10.4 não recebe correções de segurança desde junho de 2024; testar as migrations em
  MySQL 8 antes de adotá-lo em produção, e vice-versa.
- Já ocorreu uma conexão presa em "Creating table" no banco de testes, resolvida reiniciando o
  MariaDB. Se a migration travar de novo, não force: confira `SHOW PROCESSLIST` e reinicie o
  serviço pelo XAMPP.
