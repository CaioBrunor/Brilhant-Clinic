# Banco de dados

Este documento descreve o modelo de dados da Brilhant Clinic. O modelo completo é planejado aqui
antes das funcionalidades que dependem dele. **As tabelas das fases 2, 3 e 4 existem no
`schema.prisma`**, mais a coluna `sessions.remember` e a tabela `password_reset_codes` (seção
4B, 2026-11-20), o modelo do painel administrativo (seção 4C, 2026-11-24), a foto de perfil da
equipe (seção 4D, 2026-11-30) e a ampliação de 2026-12-07 (seção 4E: permissões por pessoa, gasto
fixo, regiões do rosto e anamnese), mais o estoque com quantidade (seção 4F, 2026-12-13); o restante está
planejado e marcado com o que ainda depende da clínica.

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
- **Portabilidade MySQL 8 / MariaDB 10.4**: só `CHAR`, `VARCHAR`, `INT`, `TINYINT` (inclusive
  `UNSIGNED`), `DATETIME(3)`, `DATE`, `TIME`, `BOOLEAN` (tinyint), `ENUM`, `TEXT`, `MEDIUMBLOB` (só
`staff_photos.data`, seção 4D) e `MEDIUMTEXT` (só `anamnesis_records.content_enc`, seção 4E). JSON
  guardado como texto vai em `TEXT` (`anamnesis_templates.questions`, até 60.000 bytes, validado
  pelo Zod; `audit_logs.details` em `VARCHAR`), nunca no tipo `JSON`. Evitar `JSON`
  nativo (no MariaDB é alias de `LONGTEXT`), `UUID`, colunas geradas com sintaxe específica,
  índices funcionais e restrições `CHECK` sem teste nos dois servidores. Charset `utf8mb4` com
  collation `utf8mb4_unicode_ci` (gerada pelo Prisma), existente nos dois. Comparações de texto
  são insensíveis a maiúsculas **e a acentos** (vale para colunas `UNIQUE`, como o nome do estoque).
- **`DATE` (decidido em 2026-11-24; ampliado em 2026-12-07)**: usado em `finance_entries.occurred_on`,
  a data local da clínica de um lançamento, que não é um instante, e, desde a seção 4E, nos meses
  do gasto fixo (`fixed_expenses.start_month` e `end_month`, `finance_entries.fixed_month`, sempre
  o dia 1 do mês). Sem hora e sem fuso, o dia de um ganho não
  muda se o servidor mudar de fuso. O Prisma lê e grava `DATE` como `Date` à 00:00 UTC e o backend
  usa sempre `AAAA-MM-DD` (grava `new Date("2026-11-30T00:00:00.000Z")`, lê `toISOString().slice(0, 10)`).
  Verificado no MariaDB 10.4: gravou `2026-11-30` e leu `2026-11-30T00:00:00.000Z`. `DATE` tem o
  mesmo comportamento no MySQL 8; o teste lá continua **pendente** (não há MySQL 8 neste
  ambiente). Os limites do mês continuam por `clinicLocalToUtc` para os `DATETIME(3)`.
- **`CHECK` (decidido em 2026-11-24): nenhuma nesta fase.** O MariaDB 10.4 e o MySQL 8.0.16+ as
  aplicam, mas não há MySQL 8 aqui para testar, e a do paciente/convidado impediria anonimizar
  (apagar `guest_name` e `guest_phone` depois). As regras que seriam `CHECK` ficam no Zod e no
  service, com teste: paciente **ou** convidado na criação, `score` de 0 a 10, `amount_cents`
  positivo, `marketing` só em gasto. `score` é `TINYINT UNSIGNED` (0 a 255) e `is_owner` tem
  índice único, que já fecha os casos mais perigosos.
- **Modo SQL do servidor de desenvolvimento**: o MariaDB do XAMPP está **sem modo estrito**
  (`sql_mode` global sem `STRICT_TRANS_TABLES`). Lá, valor fora da faixa vira o limite da coluna
  (`score = -1` foi gravado como `0`) e texto longo demais é cortado em silêncio; no MySQL 8 de
  produção, o mesmo `INSERT` dá erro. A validação do backend (Zod) é, portanto, obrigatória e
  nunca pode contar com o banco para recusar. Recomenda-se ligar o modo estrito no desenvolvimento
  (`sql_mode` com `STRICT_TRANS_TABLES` no `my.ini` do XAMPP) para os testes se parecerem com a
  produção; não foi alterado aqui (é configuração do servidor, fora do escopo).
- **Segredos**: senha só como hash bcrypt (60 caracteres). Token de sessão e de convite só como
  SHA-256 em hex (64 caracteres). Identificador do limite de tentativas, código de recuperação de
  senha e código de recuperação da equipe como HMAC-SHA256 em hex (64 caracteres). O segredo TOTP
  da equipe só cifrado (AES-256-GCM). Nada disso é registrado em log.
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
| Papel/permissão administrativa | F4 (2026-11-24) | Tabela própria `staff_users` com `role` `OWNER` / `RECEPTION` (seção 4C), independente de `users`. A coluna `role` em `users` foi descartada | Decisão 3 (resolvida no plano do painel) |
| `professionals`               | F3         | Nome, registro profissional (só se a clínica fornecer), foto, ativo. Pode se ligar a `users` se o profissional tiver login | **5**, **3**                          |
| `services`                    | F3         | Nome, categoria (odontologia / harmonização), descrição, `duration_minutes`, `price_cents` (nulos até a clínica aprovar), ativo | **4**                           |
| `professional_services`       | F3         | N:N: quais profissionais fazem quais serviços; PK composta                                                             | **5**                                   |
| `working_hours`               | F3         | Horário semanal por profissional: dia da semana, `start_time`, `end_time` (hora local), intervalos como linhas separadas | **5**                                   |
| `schedule_blocks`             | F3         | Bloqueio de dia inteiro ou período: profissional (nulo = clínica toda), `starts_at`/`ends_at` em UTC, motivo curto      | **5**                                   |
| `appointments`                | F3         | Paciente, profissional, serviço, `starts_at`, `ends_at` (UTC), `status`, `slot_key` (ver 3.1), criado/atualizado, cancelamento (quem, quando) | **4**, **5**, **9** |
| Histórico de estados          | Planejado  | `appointment_status_history`: agendamento, estado anterior e novo, quem mudou, quando                                  | **9**                                   |
| `consents`                    | Planejado  | Titular, finalidade (ex.: `WHATSAPP_NOTIFICATIONS`, `MARKETING`), versão do texto, concedido/revogado em, origem. Marketing separado das comunicações do serviço | **6**, **7**  |
| `notification_log`            | Planejado  | Canal, tipo, agendamento, resultado (ok/falha, código), sem corpo da mensagem nem telefone                             | **6**                                   |
| `staff_permission_grants`, `fixed_expenses`, `service_face_regions`, `appointment_face_regions`, `anamnesis_templates`, `anamnesis_records` | 2026-12-07 | Permissões por pessoa da recepção, gasto fixo, regiões do rosto por procedimento e por consulta, modelos e fichas de anamnese (seção 4E) | Decisões D24 a D27 (retenção da anamnese) |
| `audit_logs`                  | F4 (2026-11-24) | Auditoria da equipe: ator, ação, entidade, `details` validado, IP só nos eventos de entrada (seção 4C). A proposta de IP truncado foi trocada pela decisão D21 do plano do painel | **7** (revisão jurídica) |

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
| `login_attempts`    | Algumas horas após o fim do bloqueio ou da janela (em até 2 h na prática). Na fase 4 a retenção passa a ser por `scope` e nunca apaga bloqueio ativo (seção 4C.5) |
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
ou `CONFIRMED`; "histórico" = todo o resto. Confirmar não significa pagamento. Na fase 4 entraram
`PENDING_APPROVAL`, `NO_SHOW` e `DECLINED` (seção 4C.2), por migration aditiva no enum.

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

## 4C. Fase 4: painel administrativo (2026-11-24)

Especificação: [painel-administrativo.md](painel-administrativo.md), seções 4, 5, 6, 7 e 11.
Migration: `backend/prisma/migrations/20261124184016_fase4_painel`, aplicada nos bancos de
desenvolvimento e de testes. **Só aditiva** (conferida linha a linha): `ADD COLUMN` nulo ou com
padrão, `CREATE TABLE`, `CREATE INDEX`, `ADD CONSTRAINT` de chaves estrangeiras novas e dois
`MODIFY` (`appointments.patient_id` passa a aceitar nulo; `appointments.status` ganha três valores
no **fim** do `ENUM`, o que não reescreve nem converte as linhas existentes). Nenhum `DROP`,
nenhuma coluna removida ou renomeada, nenhum `UPDATE`/`DELETE`, nenhuma `CHECK`, nenhum trigger,
view ou procedure. A chave estrangeira `appointments.patient_id` → `users.id` (`RESTRICT`) não
foi tocada. Rode `npm run db:generate` depois de aplicar (o Prisma 7 não gera o cliente no
`migrate dev`).

Compatibilidade com o código da fase 3, no mesmo deploy: o código antigo continua válido. Ele não
conhece as colunas novas (todas nulas ou com padrão), e as linhas atuais ficaram com
`source = 'SITE'` e `scope = 'LOGIN'`. O único ponto de atenção é de tipo: `patientId` passa a
poder ser `null` na leitura. O código que o usa (minha agenda, cancelamento pelo paciente) filtra
por `patientId` do paciente da sessão, então nunca encontra uma consulta avulsa.

### 4C.1 Mudanças em tabelas existentes

| Tabela | Mudança | Para quê |
| --- | --- | --- |
| `appointments` | `patient_id` aceita nulo (FK continua `RESTRICT`) | Consulta registrada por fora, de paciente sem conta |
| `appointments` | `guest_name VARCHAR(100)`, `guest_phone VARCHAR(16)` (E.164), nulos | Paciente avulso: só nome e telefone, sem campo clínico |
| `appointments` | `anonymized_at DATETIME(3)` nulo | Pendência 22 (anonimização, com orientação jurídica). O procedimento em si fica para depois |
| `appointments` | `source ENUM('SITE','OFFSITE') NOT NULL DEFAULT 'SITE'` | Origem da consulta |
| `appointments` | `created_by_staff_id CHAR(36)` nulo, FK `staff_users` `RESTRICT` | Quem registrou por fora (limite de 20 pendentes por pessoa; retirar só o próprio) |
| `appointments` | `status` + `PENDING_APPROVAL`, `NO_SHOW`, `DECLINED` | Seção 4C.2 |
| `schedule_blocks` | `created_by_staff_id CHAR(36)` nulo, FK `staff_users` `RESTRICT` | Auditoria de quem apagou bloqueio de quem. Nulo nos bloqueios antigos |
| `login_attempts` | `scope ENUM('LOGIN','RESET_REQUEST','STAFF_LOGIN','STAFF_REAUTH','STAFF_CODE_FAILURES') NOT NULL DEFAULT 'LOGIN'` | Retenção por tipo de contador na limpeza |

**Paciente ou convidado: sem `CHECK` (decisão de segurança, achado 12 da revisão).** "Exatamente um
entre `patient_id` e (`guest_name` + `guest_phone`)" vale **na criação** e é garantido no service e
por teste. Uma `CHECK` impediria anonimizar depois (apagar nome e telefone de uma consulta avulsa,
ou de qualquer consulta, e gravar `anonymized_at`). Consequência aceita: uma escrita direta no
banco pode criar uma consulta sem paciente nem convidado; só a API é o caminho oficial.

**`login_attempts.scope`**: as linhas que já existiam recebem `LOGIN`, inclusive as de
`RESET_REQUEST` (pedidos de código de senha). Isso é inofensivo: as duas têm a mesma retenção
curta (1 h), e as linhas desaparecem sozinhas. O backend grava o `scope` certo nas linhas novas. A
chave primária continua sendo `identifier_hash`: o `scope` não faz parte da identidade, só da
retenção (os identificadores de tipos diferentes já usam chaves HMAC derivadas diferentes e nunca
coincidem). Não há índice em `scope`: a limpeza roda de hora em hora sobre uma tabela de dezenas de
linhas e o índice `(updated_at)` existente basta; se a tabela crescer e a medição mostrar custo,
avalia-se `(scope, updated_at)`.

### 4C.2 Estados e transições

Os estados são um `ENUM` na coluna `status`. Valores novos ficam no fim da lista; **nunca**
reordenar nem remover (isso reescreveria a coluna).

| Estado | Segura o horário? | Final? | Quem chega nele |
| --- | --- | --- | --- |
| `REQUESTED` | sim | não | paciente, no site |
| `PENDING_APPROVAL` | sim | não | recepção, registro por fora |
| `CONFIRMED` | sim | não | proprietária (nasce assim por fora) ou confirmação de pedido do site ou aprovação |
| `COMPLETED` | não | não (a proprietária pode reabrir) | equipe, depois do início |
| `NO_SHOW` | não | não (a proprietária pode reabrir) | equipe, depois do início |
| `CANCELLED` | não | sim | paciente (até 24 h antes), proprietária ou recepção que retira o próprio registro pendente |
| `DECLINED` | não | sim | recusa de pedido do site ou reprovação de registro por fora |

```
REQUESTED ----confirm----> CONFIRMED ----complete----> COMPLETED
    |  \----decline---> DECLINED   |  \----no-show-----> NO_SHOW
    |                              |  \----cancel------> CANCELLED
    \--cancel (paciente)--> CANCELLED                    COMPLETED/NO_SHOW --reopen--> CONFIRMED
PENDING_APPROVAL --approve--> CONFIRMED | --reject--> DECLINED | --withdraw--> CANCELLED
```

Qualquer outra combinação é recusada pelo backend (409 `INVALID_TRANSITION`). **O banco não impõe
a máquina de estados**: ela fica no service, com atualização condicional
(`UPDATE ... WHERE id = ? AND status = <esperado>`), na mesma transação do registro de auditoria.
Duas listas no código: `SLOT_HOLDING_STATUSES = [REQUESTED, PENDING_APPROVAL, CONFIRMED]`
(disponibilidade e conflito) e `PATIENT_ACTIVE_STATUSES = [REQUESTED, CONFIRMED]` (próximas do
paciente, limite de 2, cancelamento). O conflito de uma consulta registrada por fora considera
também `COMPLETED` (já aconteceu) e ignora `NO_SHOW`. A reserva simultânea continua impedida pelo
protocolo da seção 4A.4 (transação `READ COMMITTED` e `SELECT ... FOR UPDATE` na linha da
profissional), agora usado também pela criação por fora, sem trava de paciente.

### 4C.3 Tabelas novas

| Tabela | Chave e colunas | Restrições e observações |
| --- | --- | --- |
| `staff_users` | `id` PK; `name` (100), `email` (254), `role` `ENUM('OWNER','RECEPTION')` sem padrão, `is_owner BOOLEAN` nulo, `failed_logins_since_last_login INT` (0), `password_hash CHAR(60)` nulo, `totp_secret_enc VARCHAR(255)` nulo, `totp_enabled_at`, `totp_last_step INT` nulo, `last_login_at`, `disabled_at`, `created_at`, `updated_at` | `email` único. **`is_owner` único**: `true` só na proprietária e **nulo** nas demais; o índice aceita vários nulos e um só `true`, então o banco recusa uma segunda proprietária. Nunca gravar `false` (duas recepções com `false` colidiriam). `role` não tem padrão: quem insere precisa decidir. Contas nunca são apagadas (as FKs são `RESTRICT`) |
| `staff_sessions` | `id` PK; `staff_user_id` FK `CASCADE`; `token_hash CHAR(64)`; `created_at`, `last_seen_at`, `expires_at` | `token_hash` único. Como `sessions`, sem `remember` |
| `staff_setup_tokens` | `staff_user_id` PK e FK `CASCADE`; `token_hash CHAR(64)`; `pending_totp_secret_enc` nulo; `expires_at`; `created_at`; `created_by_staff_id` nulo (FK `RESTRICT`; nulo = script) | Um convite ativo por pessoa (a PK). `token_hash` único |
| `staff_recovery_codes` | `id` PK; `staff_user_id` FK `CASCADE`; `code_hash CHAR(64)`; `used_at` nulo; `created_at` | Único `(staff_user_id, code_hash)` |
| `finance_entries` | `id` PK; `kind ENUM('INCOME','EXPENSE')`; `amount_cents INT`; `occurred_on DATE`; `category` (40) nulo; `description` (140) nulo; `appointment_id` nulo; `marketing BOOLEAN` (false); `created_by_staff_id` FK `RESTRICT`; `created_at`; `updated_at` | `appointment_id` **único** (um ganho por consulta; nulos não colidem) e FK `RESTRICT`. Valor sempre positivo (conferido no service). Apagar é exclusão de verdade, registrada na auditoria |
| `appointment_ratings` | `appointment_id` PK e FK `RESTRICT`; `score TINYINT UNSIGNED`; `created_at` | A PK garante uma nota por consulta. 0 a 10 conferido no service. Sem texto livre. O paciente é o da consulta |
| `stock_items` | `id` PK; `name` (80); `active`; `created_by_staff_id` FK `RESTRICT`; `created_at`; `updated_at` | `name` único (sem diferenciar maiúsculas nem acentos). Desde 2026-12-13 tem também quantidade, unidade, valor unitário e `quantity_known`: **ver 4F** |
| `stock_events` | `id` PK; `stock_item_id` FK `RESTRICT`; `kind ENUM('RAN_OUT','RESTOCKED')`; `occurred_at DATETIME(3)` (padrão: agora, UTC); `created_by_staff_id` FK `RESTRICT` | Este é o desenho antigo (só `RAN_OUT` e `RESTOCKED`). O `kind` ganhou `INITIAL`, `CONSUMPTION` e `CORRECTION`, e a tabela ganhou `quantity_delta`, `balance_after`, `shortfall`, `reason`, `appointment_id` e `service_id`: **ver 4F**. "Acabou" e "Desfazer" não existem mais |
| `audit_logs` | `id` PK; `actor_staff_id` nulo FK `RESTRICT`; `action` (48); `entity_type` (32); `entity_id CHAR(36)` nulo; `details VARCHAR(500)` nulo; `ip VARCHAR(45)` nulo; `created_at` | `ip` cabe um IPv6 completo e só é preenchido nos eventos de entrada da equipe (D21). `details` é texto JSON validado no backend por um esquema Zod `.strict()` por ação: nunca nome, telefone, e-mail, motivo, descrição, senha, código ou token. `action` e `entity_type` são listas fechadas no código, não `ENUM` do banco (acrescentar ação não exige migration). Sem rota de edição nem de exclusão |

Chaves estrangeiras: `CASCADE` só onde a linha filha não tem sentido sem a mãe e não é dado de
registro (sessões, convite e códigos de recuperação da equipe). Tudo que é registro (consulta,
lançamento, nota, estoque, auditoria, autoria) é `RESTRICT`: nada se perde por apagar uma conta
ou uma consulta; o histórico é preservado e, se for preciso, **anonimizado**, não apagado.

### 4C.4 Consultas reais e índices

Cada índice vem de uma consulta da especificação (seção 7.3 do plano). Não houve medição com
`EXPLAIN` ainda: as tabelas estão praticamente vazias e o otimizador faria varredura de qualquer
jeito; a medição fica para quando houver volume (mesma regra da seção 4.4).

| Consulta | Índice |
| --- | --- |
| Agenda de um intervalo | `appointments (professional_id, starts_at)` (existe) |
| Pendências (`REQUESTED`, `PENDING_APPROVAL`, `CONFIRMED` já terminadas) e contagens do mês por estado | `appointments (status, starts_at)` **(novo)** |
| Retorno, pacientes novos e CAC: `COMPLETED` até o fim do mês, chave `COALESCE(users.phone, appointments.guest_phone)` | o mesmo `(status, starts_at)` + PK de `users` no `LEFT JOIN` |
| Registros pendentes de cada pessoa da recepção (limite de 20) | `appointments (created_by_staff_id, status)` **(novo; também serve à FK)** |
| Consultas `COMPLETED` do mês sem valor informado | `(status, starts_at)` + `LEFT JOIN finance_entries` pelo único `appointment_id` |
| Nota pendente do paciente | `appointments (patient_id, starts_at)` (existe) + PK de `appointment_ratings` |
| Lançamentos, somas do mês e gastos de divulgação | `finance_entries (occurred_on)` |
| Ganho de uma consulta | `finance_entries.appointment_id` (único) |
| NPS do mês | `appointment_ratings (created_at)` + PK de `appointments` (estado) |
| Situação e último registro de um item; histórico do item | `stock_events (stock_item_id, occurred_at)` |
| Giro do mês | `stock_events (kind, occurred_at)` |
| Sessão da equipe pelo token | `staff_sessions.token_hash` (único) |
| Sessões da pessoa (limite de 3, revogação em massa) | `staff_sessions (staff_user_id, created_at)` (serve também à FK) |
| Limpeza de sessões e convites vencidos | `staff_sessions (expires_at)`, `staff_setup_tokens (expires_at)` |
| Conferir código de recuperação da pessoa | único `staff_recovery_codes (staff_user_id, code_hash)` |
| Convite pelo token | `staff_setup_tokens.token_hash` (único) |
| Auditoria por período (cursor por `created_at`, `id`) e retenção | `audit_logs (created_at)` (o InnoDB acrescenta a PK ao índice, então a ordem por `id` sai dele) |
| Auditoria de uma consulta ou entidade | `audit_logs (entity_type, entity_id)` |
| Login da equipe por e-mail | `staff_users.email` (único) |
| Segunda proprietária | `staff_users.is_owner` (único) |

Chaves estrangeiras sem consulta própria ficam apenas com o índice **implícito** que o InnoDB cria
para elas (nos dois servidores): `schedule_blocks.created_by_staff_id`,
`finance_entries.created_by_staff_id`, `stock_items.created_by_staff_id`,
`stock_events.created_by_staff_id`, `staff_setup_tokens.created_by_staff_id` e
`audit_logs.actor_staff_id`. Nenhuma consulta filtra por elas e as contas nunca são apagadas, então
um índice declarado só aumentaria o custo de escrita. O `prisma migrate diff` não aponta diferença
por causa deles.

A consulta de indicadores (retorno, novos, CAC) calcula a chave de paciente na hora, com **uma**
consulta agregada parametrizada, sem N+1 e sem coluna nova (plano, seção 6.5). Se o volume crescer,
a alternativa é uma coluna calculada de telefone normalizado; não é necessária agora.

### 4C.5 Retenção (rascunho para a política de retenção; revisão jurídica pendente)

| Dado | Retenção | Quem apaga |
| --- | --- | --- |
| `audit_logs` (inclui `ip`) | 12 meses (D10, D21); validar com profissional qualificado (Marco Civil, art. 15, e LGPD) | **Só** o script `backend/scripts/audit-retention.js` (`npm run admin:audit-retention`), com usuário de banco próprio. A aplicação não apaga |
| `staff_sessions` | Até `expires_at` (4 h) ou 30 min sem uso | Limpeza de hora em hora da aplicação |
| `staff_setup_tokens` | Até `expires_at` (12 h) ou o uso | Limpeza de hora em hora; apagado ao concluir o primeiro acesso |
| `staff_recovery_codes` | Até o uso ou até serem substituídos por novos | Aplicação (gerar novos apaga os antigos) |
| `login_attempts` | 1 h depois da última atividade para `LOGIN`, `RESET_REQUEST`, `STAFF_LOGIN` e `STAFF_REAUTH`; **25 h** para `STAFF_CODE_FAILURES`; **nunca** apagar linha com `locked_until` no futuro | Limpeza de hora em hora. A correção em `deleteStaleLoginAttempts` é do backend-developer; sem ela o bloqueio de 24 h seria apagado (achado 1 da revisão) |
| `appointments` avulsas (`guest_name`, `guest_phone`) | Segue a retenção das consultas (pendência 22). Anonimizar = apagar os dois campos e gravar `anonymized_at`, mantendo a linha | A definir (procedimento adiado) |
| `finance_entries` | Prazo fiscal que o contador da clínica indicar (não inventado aqui). Sem dado pessoal próprio; depois de anonimizar a consulta, o lançamento fica sem pessoa | A definir |
| `appointment_ratings` | Segue a consulta (pendência 22) | A definir |
| `stock_items`, `stock_events` | Sem dado pessoal. Nenhum prazo | — |
| `staff_users` | Enquanto a conta existir. Desligamento = desativar (`disabled_at`), não apagar: a auditoria aponta para ela | — |

### 4C.6 Usuários de banco

**Desenvolvimento local (XAMPP):** o mesmo usuário `brilhant_app` (com `ALL` nos três bancos) faz
tudo: aplicação, migrations e retenção da auditoria. `AUDIT_RETENTION_DATABASE_URL` pode ser igual
a `DATABASE_URL`. Por isso o `audit_logs` **não é imutável no desenvolvimento**: a garantia abaixo
só existe em produção. O `setup-dev-db.sql` não mudou.

**Produção (MySQL 8 ou MariaDB; ainda não definida):** três usuários, para que a aplicação não
consiga alterar nem apagar a auditoria.

| Usuário | Privilégios | Uso |
| --- | --- | --- |
| `brilhant_migrate` | `ALL` no banco da aplicação (DDL, `_prisma_migrations`) | Só `prisma migrate deploy`, no deploy. Nunca na aplicação em execução |
| `brilhant_app` | `SELECT, INSERT, UPDATE, DELETE` em cada tabela, **exceto** `audit_logs`: só `SELECT, INSERT` | Aplicação (`DATABASE_URL`) |
| `brilhant_audit_retention` | `SELECT, DELETE` em `audit_logs` e nada mais | `npm run admin:audit-retention` (`AUDIT_RETENTION_DATABASE_URL`) |

O MySQL não permite um `GRANT` no banco inteiro com exceção de uma tabela (`REVOKE` parcial de
tabela contra um `GRANT` de banco não funciona), então os privilégios da aplicação são concedidos
**tabela por tabela**. Modelo (ajuste o nome do banco e o host; a senha vem do gerenciador de
segredos, nunca do Git):

```sql
-- aplicacao: todas as tabelas, menos audit_logs
GRANT SELECT, INSERT, UPDATE, DELETE ON brilhant_clinic.users                TO 'brilhant_app'@'<host>';
-- ... repetir para: sessions, password_reset_codes, login_attempts, professionals, services,
-- professional_services, working_hours, schedule_blocks, appointments, staff_users,
-- staff_sessions, staff_setup_tokens, staff_recovery_codes, finance_entries,
-- appointment_ratings, stock_items, stock_events, staff_photos
GRANT SELECT, INSERT ON brilhant_clinic.audit_logs TO 'brilhant_app'@'<host>';

-- retencao
GRANT SELECT, DELETE ON brilhant_clinic.audit_logs TO 'brilhant_audit_retention'@'<host>';
```

**Toda migration que cria tabela precisa de um `GRANT` novo** para `brilhant_app`; entra no
checklist de deploy (sem ele, a aplicação falha com "command denied"). `staff_users`,
`appointments` e `finance_entries` podem perder o `DELETE` se o backend-developer confirmar que o
código nunca apaga nelas (consultas e contas não são apagadas; lançamento é apagado de verdade, por
isso `finance_entries` precisa de `DELETE`). Este plano **não foi aplicado em nenhum servidor**: é
orientação para quem for configurar a produção.

### 4C.7 Reverter (se for preciso)

O Prisma não gera migration de volta. A reversão manual é o inverso exato, e **só é segura se
nenhuma linha usar o que será removido**: nenhum `appointments.patient_id` nulo e nenhum `status`
novo (senão o `MODIFY` falha ou converte), e as tabelas novas sem dados que se queira guardar.
Ordem: apagar as chaves estrangeiras e as tabelas novas (`audit_logs`, `stock_events`,
`stock_items`, `appointment_ratings`, `finance_entries`, `staff_recovery_codes`,
`staff_setup_tokens`, `staff_sessions`, `staff_users`), os índices e colunas novos de
`appointments`, `schedule_blocks` e `login_attempts`, e restaurar o `ENUM` e o `NOT NULL`. Como é
destrutivo para o que a fase 4 gravou, exige confirmação explícita; a alternativa preferida é
corrigir para a frente com uma migration nova. Não foi testada (não houve necessidade).

### 4C.8 Verificações feitas em 2026-11-24

- **Feitas, no MariaDB 10.4.32**: `prisma validate`; `migrate dev` (sem drift); `migrate deploy` no
  banco de testes; `migrate diff` entre o banco e o schema sem diferença; linhas do banco de
  desenvolvimento antes e depois iguais (usuários, consultas, profissionais e procedimentos
  intactos; consultas existentes ficaram `source = SITE`).
- **Feitas, numa transação descartada no banco de testes**: duas recepções com `is_owner` nulo
  passam e uma segunda proprietária (`is_owner = true`) é recusada; consulta com `patient_id` nulo
  e convidado em `PENDING_APPROVAL`, depois `NO_SHOW` e `DECLINED`; apagar nome e telefone e gravar
  `anonymized_at` funciona (sem `CHECK`); `DATE` volta como gravado; um ganho por consulta e várias
  linhas sem consulta; uma nota por consulta; `RESTRICT` ao apagar consulta com ganho e conta com
  vínculo; `scope` padrão `LOGIN`; nome de estoque repetido (sem diferenciar maiúsculas) recusado.
- **Pendentes**: aplicar e testar no **MySQL 8** (não há servidor aqui); `EXPLAIN` das consultas
  com volume real; teste de concorrência das transições (é do backend); `GRANT`s de produção.

## 4D. Foto de perfil da equipe (2026-11-30)

Só para as contas do painel (`staff_users`): a proprietária e a recepção. Paciente não tem foto.
Decisão do usuário: guardar **no banco atual** (não em disco, não no Supabase).
Migration: `backend/prisma/migrations/20261130123432_staff_photos`, aplicada nos bancos de
desenvolvimento e de testes. **Só aditiva** (conferida): um `CREATE TABLE` e um `ADD CONSTRAINT`
de chave estrangeira nova. Nenhum `ALTER` em tabela existente, `DROP`, `UPDATE` ou `DELETE`. O
código anterior continua válido (nem conhece a tabela). Rode `npm run db:generate` depois de aplicar.

### 4D.1 Tabela `staff_photos`

| Coluna | Tipo | Observações |
| --- | --- | --- |
| `staff_id` | `CHAR(36)` PK | Também é FK para `staff_users.id`, `ON DELETE CASCADE`. Uma foto por pessoa: a PK garante, e trocar a foto é `upsert` |
| `data` | `MEDIUMBLOB` NOT NULL | A imagem. `MEDIUMBLOB` (até 16 MB) porque o `BLOB` comum para em 64 KB e o limite do backend é 100 KB |
| `mime_type` | `VARCHAR(20)` NOT NULL | `image/webp` ou `image/jpeg` (ver abaixo) |
| `byte_size` | `INT` NOT NULL | Tamanho em bytes, conferido pelo backend (até 102400). Permite checar o tamanho e montar o `Content-Length` sem ler o binário |
| `updated_at` | `DATETIME(3)` NOT NULL | UTC, atualizado pelo Prisma a cada troca. O backend usa como **versão da URL** (por exemplo, `?v=<updated_at em ms>`), então o navegador guarda a foto em cache e busca outra só quando ela muda |

**`mime_type` é texto, não `ENUM`.** Segue o que já se fez em `audit_logs.action`: lista fechada
no código (o Zod do backend só aceita `image/webp` e `image/jpeg`), porque aceitar outro formato
depois (AVIF, por exemplo) seria só mudar o código, sem migration. Com `ENUM` do banco, o valor
teria `@map("image/webp")` e, no Postgres, viraria um tipo `enum` a alterar com `ALTER TYPE`.
Nada no banco depende desse valor além de o backend devolvê-lo em `Content-Type`.

Sem `created_at`: ninguém consulta quando a foto foi enviada pela primeira vez, e a retenção
(abaixo) apaga a linha. Sem `CHECK` (regra da seção 2): tamanho máximo e tipos ficam no backend.

### 4D.2 Por que uma tabela separada

`staff_users` é lida em todo login, em toda checagem de sessão, na lista da tela Equipe e nos
relatórios de auditoria. Com o binário na mesma linha, qualquer `findUnique`/`findMany` sem
`select` explícito traria até 100 KB por pessoa à toa, e um `include` descuidado vazaria bytes
numa resposta JSON. Na tabela própria, **só a rota da foto** lê `staff_photos`. Verificado: um
`findUnique` em `staffUser` não devolve `data` nem `photo`. A relação `StaffUser.photo` existe só
para o Prisma montar a chave estrangeira; **nunca use `include: { photo: true }`**. Para saber se
a pessoa tem foto (e montar a URL com versão), consulte `staff_photos` selecionando só
`staff_id` e `updated_at`, sem `data`.

### 4D.3 Índices

A chave primária basta; **nenhum índice novo**. As consultas reais são todas por `staff_id`:

| Consulta | Índice |
| --- | --- |
| Ler a foto de uma pessoa (rota da foto) | PK `staff_id` |
| Enviar ou trocar (`upsert` por `staff_id`) | PK `staff_id` |
| Remover a foto da pessoa | PK `staff_id` |
| Quais pessoas da lista da Equipe têm foto e qual a versão | PK, com `WHERE staff_id IN (...)` e `SELECT staff_id, updated_at` (uma consulta só, sem N+1; são poucas contas) |
| FK para `staff_users.id` | A própria PK serve ao InnoDB, sem índice extra |

Nenhuma consulta filtra por `mime_type`, `byte_size` ou `updated_at`. Não houve medição com
`EXPLAIN`: a tabela terá pouquíssimas linhas (uma por conta da equipe).

### 4D.4 Retenção (rascunho para a política de retenção; revisão jurídica pendente)

A foto é dado pessoal (imagem do rosto de um funcionário). Guarda-se só a versão 256x256 já
reduzida pelo navegador, sem metadados (nada de EXIF nem localização). Some em dois casos:

| Quando | Quem apaga |
| --- | --- |
| A pessoa remove a própria foto em "Minha conta" | Aplicação (`DELETE` por `staff_id`) |
| A proprietária **desativa** a conta (`staff_users.disabled_at`) | Aplicação, na mesma transação da desativação. O backend-developer implementa; **o banco não faz isso sozinho** |

A conta é desativada, não apagada (seção 4C.5), então o `ON DELETE CASCADE` **não** é o mecanismo
de retenção: só garante que nunca fique foto órfã se uma conta for removida por fora da
aplicação (script de manutenção, por exemplo). Foi escolhido `CASCADE` e não `RESTRICT` porque a
foto não é registro de histórico (diferente de consulta, lançamento e auditoria, que são
`RESTRICT`): sem a conta ela não tem sentido, assim como sessões e códigos de recuperação. Reativar
a conta (convite novo) não traz a foto de volta; a pessoa envia outra.

### 4D.5 Tamanho esperado

O navegador entrega 256x256 em WebP ou JPEG, em geral de 10 a 40 KB, e o backend recusa acima de
100 KB. A tabela tem no máximo uma linha por conta da equipe (a clínica tem a proprietária e
a recepção: poucas contas). No pior caso, algumas dezenas de contas x 100 KB = poucos MB, sem
efeito sobre o tamanho do banco, o backup ou o `max_allowed_packet` (padrão do MariaDB do XAMPP é
de 1 MB ou mais). Foi conferido, no banco de testes, que 100 KB (102400 bytes) de dados gravam e
voltam idênticos.

### 4D.6 O que muda no Postgres (Supabase)

O schema só usa recursos que o Prisma mapeia nos dois bancos, mas **dois pontos pedem ajuste** na
etapa de migração:

| Item | MySQL/MariaDB (hoje) | Postgres |
| --- | --- | --- |
| `data Bytes @db.MediumBlob` | `MEDIUMBLOB` | Remover `@db.MediumBlob` (o atributo de tipo nativo é do MySQL e não vale com `provider = "postgresql"`). `Bytes` sem atributo vira `bytea`, sem limite prático |
| `updatedAt ... @db.DateTime(3)` | `DATETIME(3)` | Trocar por `@db.Timestamp(3)` (ou `@db.Timestamptz(3)`), como nas demais tabelas; vale para o projeto inteiro, não só para esta |
| `staffId @db.Char(36)` | `CHAR(36)` | `@db.Char(36)` existe no Postgres; ou `@db.Uuid` se todas as chaves forem convertidas juntas |
| `Bytes` no cliente | `Buffer` / `Uint8Array` | O mesmo no Prisma; o código do backend não muda |
| `ON DELETE CASCADE` | igual | igual |

No Postgres, `bytea` de até 100 KB fica "inline" ou em TOAST automaticamente, sem tratamento
especial. Se a foto passar para o armazenamento de objetos do Supabase (Storage) no futuro, a
tabela vira só um ponteiro (caminho do arquivo e versão); essa troca é decisão à parte e não foi
feita agora.

Como o schema inteiro precisa de ajustes de provedor nessa migração, o histórico de migrations
(inclusive `staff_photos`) será refeito de uma vez para o Postgres, não adaptado à mão.

### 4D.7 Reverter (se for preciso)

O inverso é `DROP TABLE staff_photos` (a chave estrangeira cai junto). **Destrutivo**: apaga as
fotos enviadas, que não existem em outro lugar. Exige confirmação explícita, e a alternativa
preferida é corrigir para a frente com uma migration nova. Não foi testada (não houve
necessidade).

### 4D.8 Verificações feitas em 2026-11-30

- **Feitas, no MariaDB 10.4.32**: `prisma validate`; `migrate dev` (sem drift); `migrate deploy`
  no banco de testes; `migrate status` dos dois bancos "up to date".
- **Feitas, numa transação descartada no banco de testes** (nenhuma linha ficou): gravar e ler
  100 KB idênticos; `upsert` mantém uma linha por pessoa; `findUnique` de `staffUser` não traz o
  binário; apagar a conta apaga a foto (`CASCADE`); foto de conta inexistente é recusada pela FK.
- **Pendentes**: aplicar e testar no MySQL 8 (não há servidor aqui); `GRANT` de produção, como
  em todo `CREATE TABLE` (seção 4C.6): `SELECT, INSERT, UPDATE, DELETE` em `staff_photos` para
  `brilhant_app`.

## 4E. Ampliação de 2026-12-07: permissões por pessoa, gasto fixo, regiões do rosto e anamnese

Especificação: [painel-administrativo.md](painel-administrativo.md), seção 17 (17.7 é o modelo).
Migration: `backend/prisma/migrations/20261207120000_ampliacao_painel_2026_12_07`, aplicada nos
bancos de desenvolvimento e de testes. **Só aditiva** (conferida no arquivo): `CREATE TABLE` (6),
`ADD COLUMN` nula ou com padrão (3), um índice único, chaves estrangeiras novas e o `INSERT` de
preenchimento das liberações. Nenhum `DROP`, `UPDATE`, `DELETE`, `RENAME` ou `MODIFY`; nenhuma coluna
existente mudou de tipo ou nome. O código anterior continua válido contra o schema novo. Rode
`npm run db:generate` depois de aplicar.

O SQL foi gerado por `prisma migrate diff --from-migrations ... --to-schema ... --script` (o
`migrate dev` não roda sem terminal interativo) e o `INSERT` de preenchimento foi acrescentado à
mão ao arquivo. O aviso do Prisma sobre a chave única nova em `finance_entries` ("se houver valores
duplicados, vai falhar") não se aplica: as duas colunas são novas e nulas em todas as linhas
existentes.

### 4E.1 Colunas novas em tabelas existentes

| Tabela | Coluna | Tipo | Observações |
| --- | --- | --- | --- |
| `appointments` | `face_regions_deferred` | `BOOLEAN` NOT NULL, padrão `false` | "Prefiro decidir na consulta". Verdadeiro e regiões escolhidas são excludentes (regra do service) |
| `finance_entries` | `fixed_expense_id` | `CHAR(36)` NULL, FK para `fixed_expenses.id`, `RESTRICT` | Nulo nos lançamentos manuais e nos ganhos |
| `finance_entries` | `fixed_month` | `DATE` NULL | Dia 1 do mês a que o lançamento gerado pertence (data local, sem fuso) |

Restrição nova: único `(fixed_expense_id, fixed_month)` em `finance_entries`. É a garantia do banco
de que um gasto fixo gera **um** lançamento por mês, mesmo com duas abas gerando ao mesmo tempo (a
segunda recebe `P2002`, tratado como "já existe"). Os lançamentos manuais e os ganhos têm as duas
colunas nulas e, no MySQL e no MariaDB, nulos não colidem. As duas colunas andam juntas: o service
grava as duas ou nenhuma (sem `CHECK`, regra da seção 2). Uma linha com `fixed_expense_id` e
`fixed_month` nulo escaparia da unicidade; só o service de geração grava esses campos.

### 4E.2 Tabelas novas

| Tabela | Chave | Colunas | Chaves estrangeiras (`ON DELETE`) |
| --- | --- | --- | --- |
| `staff_permission_grants` | PK `(staff_user_id, permission)` | `permission VARCHAR(40)`, `created_at` | `staff_user_id` → `staff_users` (`CASCADE`) |
| `fixed_expenses` | PK `id` | `category VARCHAR(40)`, `description VARCHAR(140)` NULL, `amount_cents INT`, `day_of_month TINYINT UNSIGNED`, `start_month DATE`, `end_month DATE` NULL, `marketing BOOLEAN` padrão `false`, `created_by_staff_id`, `created_at`, `updated_at` | `created_by_staff_id` → `staff_users` (`RESTRICT`) |
| `service_face_regions` | PK `(service_id, region_key)` | `region_key VARCHAR(32)`, `price_cents INT` NULL, `created_at`, `updated_at` | `service_id` → `services` (`CASCADE`) |
| `appointment_face_regions` | PK `(appointment_id, region_key)` | `region_key VARCHAR(32)`, `price_cents INT` NULL (cópia do preço do pedido) | `appointment_id` → `appointments` (`CASCADE`) |
| `anamnesis_templates` | PK `id` | `builtin_key VARCHAR(40)` NULL único, `title VARCHAR(80)`, `questions TEXT`, `version INT` padrão 1, `active BOOLEAN` padrão `true`, `reviewed_at` NULL, `reviewed_by_staff_id` NULL, `created_by_staff_id` NULL, `created_at`, `updated_at` | `reviewed_by_staff_id` e `created_by_staff_id` → `staff_users` (`RESTRICT`) |
| `anamnesis_records` | PK `id` (sem padrão: o backend gera antes de cifrar, o id entra no AAD) | `appointment_id`, `template_id`, `template_title VARCHAR(80)`, `content_enc MEDIUMTEXT`, `version INT` padrão 1, `created_by_staff_id`, `created_at`, `edited_by_staff_id` NULL, `edited_at` NULL | `appointment_id` → `appointments` (`RESTRICT`), `template_id` → `anamnesis_templates` (`RESTRICT`), `created_by_staff_id` e `edited_by_staff_id` → `staff_users` (`RESTRICT`) |

Decisões de tipo:

- **`permission` e `region_key` são texto, não `ENUM`**, como `audit_logs.action` e
  `staff_photos.mime_type`: a lista fechada fica no código (permissões em `staff.permissions.js`,
  catálogo das 11 regiões em `faceRegions.catalog.js`). Liberar uma permissão nova ou acrescentar
  uma região não exige migration. Uma linha com valor fora da lista é ignorada pelo código.
- **`questions` em `TEXT`** (até 64 KB): o modelo inteiro em JSON tem limite de 60.000 bytes na
  API. Testado no banco de testes: 60.000 bytes gravam e voltam inteiros. Sem tipo `JSON`.
- **`content_enc` em `MEDIUMTEXT`** (até 16 MB): é a ficha inteira cifrada e codificada
  (`<kid>.v1.<iv>.<cifra>.<tag>`), maior que o JSON original. Com o corpo de até 128 kB da API, o
  `TEXT` caberia, mas o cifrado cresce com a codificação e `MEDIUMTEXT` não custa nada a mais
  quando o valor é pequeno. Testado: 200.000 caracteres gravam e voltam. Só esta coluna usa
  `MEDIUMTEXT`.
- **`day_of_month` em `TINYINT UNSIGNED`**: 1 a 31 é conferido no service e no Zod. O MariaDB do
  XAMPP está sem modo estrito (seção 2): um valor fora da faixa não é recusado pelo banco.
- **Meses em `DATE`** (dia 1), pelo mesmo motivo de `occurred_on`: o mês de um gasto não é um
  instante. O backend usa `new Date("AAAA-MM-01T00:00:00.000Z")` e lê `toISOString().slice(0, 7)`.
  Testado: `fixed_month` volta `2026-12-01T00:00:00.000Z`.
- **`builtin_key` único e anulável**: os modelos prontos (`odontologia`, `harmonizacao-facial`) têm
  chave e são gravados pelo seed de forma idempotente; os personalizados têm `NULL`, e nulos não
  colidem. Testado: dois personalizados convivem; duas chaves iguais dão `P2002`.

`onDelete`: liberações e regiões saem junto com a conta, o procedimento ou a consulta (`CASCADE`:
são parte delas; consultas não se apagam, só se anonimizam). O lançamento gerado aponta para o gasto
fixo com `RESTRICT`: o service apaga os lançamentos antes do gasto (a ação "Apagar gasto fixo", em
transação). A ficha de anamnese aponta para consulta, modelo e equipe com `RESTRICT`: **dado de
saúde nunca some por efeito colateral**, nem ao apagar a consulta, o modelo ou a conta (verificado
no banco de testes: os três `DELETE` são recusados). As referências à equipe são `RESTRICT`, como
nas demais tabelas (a conta é desativada, não apagada, seção 4C.5).

### 4E.3 Preenchimento feito pela migration

Para cada conta de `staff_users` com `role = 'RECEPTION'` que já existia, a migration insere as seis
liberações padrão: `requests.review`, `offsite.create`, `outcome.mark`, `blocks.manage`,
`stock.manage` e `indicators.view` (seis `INSERT ... SELECT` em SQL padrão). As duas de anamnese
(`anamnesis.view` e `anamnesis.fill`) ficam desligadas e `offsite.withdraw` não é gravada (vem junto
com `offsite.create`, por regra do código). A conta da proprietária não ganha linha (ela ignora a
tabela). Contas criadas depois recebem as seis na transação do convite (backend).
**Os modelos prontos de anamnese não entram pela migration**: o `prisma/seed.js` os grava (o texto
ainda será revisado pela Brunna). O schema os comporta: `builtin_key`, `questions` em `TEXT`,
`reviewed_at` nulo (= provisório) e `active = true`.

### 4E.4 Consultas reais e índices

Nenhum índice além dos abaixo: as tabelas novas são pequenas e as consultas entram por chave.
Conferido em `information_schema.statistics` nos dois bancos (iguais).

| Consulta | Índice |
| --- | --- |
| Liberações da pessoa, a cada requisição (junto com a sessão) | PK `(staff_user_id, permission)` (a PK também serve à chave estrangeira) |
| Meses já gerados dos gastos fixos (uma consulta por pares gasto-mês) e o `INSERT` sem duplicar | Único `(fixed_expense_id, fixed_month)`; o prefixo também serve à chave estrangeira de `finance_entries` (sem índice extra) |
| Lançamentos do mês, fixo e variável nos totais | `finance_entries (occurred_on)` (existe) |
| Gastos fixos do cadastro e do mês | Tabela com poucas linhas; leitura inteira, sem índice |
| Regiões ligadas de um procedimento (site e painel) | PK `(service_id, region_key)` |
| Regiões das consultas de uma lista (agenda, histórico), com `WHERE appointment_id IN (...)`, uma consulta por lista | PK `(appointment_id, region_key)` |
| Fichas de uma consulta; criar sem duplicar | Único `(appointment_id, template_id)` (serve também à chave estrangeira da consulta) |
| Fichas de um modelo | Índice `(template_id)` (serve também à chave estrangeira) |
| Modelo pronto pela chave (seed idempotente) | Único `builtin_key` |
| Fichas anteriores do mesmo paciente (por `patient_id` ou por telefone e nome da consulta, 20 mais novas) | Nenhum índice novo: parte de `appointments` (índices existentes) e das fichas pela chave da consulta. Reavaliar com `EXPLAIN` quando houver volume |
| Chaves estrangeiras para `staff_users` | O InnoDB cria o índice de cada uma (visível como `*_fkey`); nenhuma consulta filtra por elas |

Não houve medição com `EXPLAIN`: as tabelas começam vazias. Os índices vêm das chaves e das
unicidades que as regras exigem.

### 4E.5 Concorrência

A unicidade no banco é a proteção das duas operações que podem correr em paralelo:

- **Gerar o mesmo mês de um gasto fixo duas vezes** (duas abas): `UNIQUE (fixed_expense_id,
  fixed_month)`. O backend trava o gasto (`FOR UPDATE`), confere de novo, insere e trata o `P2002`
  como "já existe". **Não** usar `createMany({ skipDuplicates })`: no MySQL vira `INSERT IGNORE` e
  engole outros erros.
- **Criar duas fichas do mesmo modelo na mesma consulta**: `UNIQUE (appointment_id, template_id)`.
  Uma recebe 201, a outra recebe `P2002` (409 `ANAMNESIS_EXISTS` na API).
- A reserva do horário não muda (seção 4A.4).

### 4E.6 Retenção (rascunho para a política de retenção; revisão jurídica pendente)

| Dado | Regra |
| --- | --- |
| `staff_permission_grants` | Guardadas enquanto a conta existe. Desativar ou redefinir acesso **não** apaga (a pessoa reativada volta com as liberações que tinha) |
| `fixed_expenses` e lançamentos gerados | Registro financeiro interno; mesma regra de `finance_entries` (seção 4C.5). Só "Apagar gasto fixo" (cadastro por engano) apaga, com auditoria |
| `service_face_regions` | Configuração; vive com o procedimento |
| `appointment_face_regions` | Vive com a consulta. A anonimização da consulta (apagar nome e telefone) não toca nas regiões (não identificam a pessoa) |
| `anamnesis_templates` | Sem exclusão (as fichas apontam para o modelo): só ocultar e mostrar |
| `anamnesis_records` | **Dado de saúde (LGPD, art. 5º, II, e art. 11).** Nada é apagado automaticamente até a clínica decidir o prazo e a base legal (D24, D25). A anonimização da consulta **não** anonimiza a ficha (texto livre pode identificar a pessoa); a eliminação é decidida caso a caso, e, se for decidida, a linha é apagada inteira (a auditoria guarda só ids). O conteúdo está cifrado no banco: o texto das respostas não aparece num dump sem a `ANAMNESIS_KEY`, que tem cópia separada da do banco |

Em claro, nas fichas: ids, datas, autores, versão e o título do modelo (para listar sem decifrar;
por isso o editor avisa para não escrever dados de pacientes no título). O cifrado e a chave são do
backend; este documento só registra o que o banco guarda.

### 4E.7 Testes: ordem de limpeza

`resetDb()` (`backend/test/helpers.js`) passou a apagar as tabelas novas, na ordem das chaves
(`RESTRICT` antes do pai): `anamnesis_records` → `anamnesis_templates` → ... →
`finance_entries` → `fixed_expenses` → ... → `appointment_face_regions` → `appointments` → ... →
`service_face_regions` → `services` → ... → `staff_permission_grants` → `staff_users`. As regiões e as
liberações são `CASCADE` e ficam explícitas só para a ordem não depender disso. Quem escrever teste
com dados nessas tabelas e apagar à mão deve respeitar a mesma ordem.

### 4E.8 Usuários de banco

Todo `CREATE TABLE` pede `GRANT` em produção (seção 4C.6): `SELECT, INSERT, UPDATE, DELETE` para
`brilhant_app` em `staff_permission_grants`, `fixed_expenses`, `service_face_regions`,
`appointment_face_regions`, `anamnesis_templates` e `anamnesis_records`. **Pendente** (produção
ainda não existe).

### 4E.9 O que muda no Postgres (Supabase)

Além do que a seção 4D.6 já lista (tipos nativos do MySQL e `DateTime(3)`):

| Item | MySQL/MariaDB (hoje) | Postgres |
| --- | --- | --- |
| `contentEnc ... @db.MediumText` | `MEDIUMTEXT` | Remover `@db.MediumText` (vale `@db.Text` ou nada; `text` não tem limite prático) |
| `dayOfMonth ... @db.UnsignedTinyInt` | `TINYINT UNSIGNED` | Sem tipo sem sinal: usar `@db.SmallInt` (1 a 31 continua conferido no service) |
| `@db.Date` (`start_month`, `end_month`, `fixed_month`) | `DATE` | `date`, igual |
| `UNIQUE (fixed_expense_id, fixed_month)` com nulos | Nulos não colidem | Também não colidem (por padrão, `NULLS DISTINCT`); o comportamento é o mesmo |
| `INSERT ... SELECT` do preenchimento | SQL padrão | Igual; o histórico será refeito de uma vez para o Postgres, como diz a seção 4D.6 |

### 4E.10 Reverter (se for preciso)

O inverso é `DROP TABLE` das seis tabelas, `DROP FOREIGN KEY`/`DROP INDEX`/`DROP COLUMN` das três
colunas e do índice único em `finance_entries`/`appointments`. **Destrutivo**: apaga liberações,
gastos fixos, regiões e, principalmente, **fichas de anamnese (dado de saúde sem outra cópia)**.
Exige confirmação explícita e cópia de segurança antes; a alternativa preferida é corrigir para a
frente com migration nova. Não foi testado (não houve necessidade).

### 4E.11 Verificações feitas em 2026-12-07

- **Feitas, no MariaDB 10.4.32**: `prisma validate`; `migrate deploy` nos bancos de
  desenvolvimento e de testes; `migrate status` dos dois "up to date"; `migrate diff` entre cada
  banco e o `schema.prisma` ("No difference detected"); `db:generate`.
- **Preenchimento**: no desenvolvimento, 1 conta de recepção recebeu as 6 liberações; no teste, 2
  contas receberam 6 cada (12 linhas). A proprietária não recebeu linha.
- **Feitas, no banco de testes, com um teste descartável** (apagado depois): gravar um grafo
  completo em todas as tabelas novas e apagá-lo com `resetDb()` sem erro de chave estrangeira;
  liberação repetida, mês de gasto fixo repetido, chave de modelo pronto repetida e segunda ficha do
  mesmo modelo na mesma consulta dão `P2002`; lançamentos manuais (nulos) repetidos convivem;
  apagar o gasto fixo com lançamento, a consulta com ficha, o modelo com ficha e a conta com ficha
  são recusados (`RESTRICT`); `questions` com 60.000 bytes e `content_enc` com 200.000 caracteres
  gravam e voltam inteiros; `fixed_month` volta `2026-12-01T00:00:00.000Z`.
- **Pendentes**: aplicar e testar no MySQL 8 (não há servidor aqui); `GRANT` de produção.

## 4F. Estoque com quantidade (2026-12-13)

Especificação: [painel-administrativo.md](painel-administrativo.md), seção 18 (18.2 é o modelo).
Substitui o estoque mínimo da seção 4C (que só guardava "acabou" e "reposto"). Migration:
`backend/prisma/migrations/20261214120000_estoque_com_quantidade`, aplicada nos bancos de
desenvolvimento e de testes. **Só aditiva** (conferida no arquivo): `ADD COLUMN` nula ou com padrão
(10), um `MODIFY` do enum que **só acrescenta** valores no fim, um `CREATE TABLE`, um índice único e
chaves estrangeiras. Nenhum `DROP`, `UPDATE`, `DELETE` ou `RENAME`; nenhuma coluna existente mudou
de nome ou de tipo. Os produtos e movimentos que já existiam ficaram intactos (conferido: 3
produtos e 8 movimentos antes e depois no desenvolvimento).

SQL gerado por `prisma migrate diff` (o `migrate dev` não roda sem terminal), com um cabeçalho de
comentário acrescentado ao arquivo.

### 4F.1 Colunas novas

`stock_items` (produto):

| Coluna | Tipo | Observações |
| --- | --- | --- |
| `quantity` | `INT` NOT NULL, padrão 0 | 0 a 99.999, conferido no service. Nunca negativa (o consumo para em 0). O banco não tem `CHECK` (seção 2) nem `UNSIGNED` (o Prisma não tem `Int` sem sinal) |
| `unit` | `VARCHAR(16)` NOT NULL, padrão `'unidade'` | Código de uma lista fechada de 8 no código (unidade, frasco, ampola, seringa, caixa, pacote, tubo, par), **não** `ENUM` (outra unidade não exige migration) |
| `unit_price_cents` | `INT` NULL | **Dinheiro**: só quem tem `finance.view` lê (seção 18.4). Nulo = sem valor |
| `quantity_known` | `BOOLEAN` NOT NULL, padrão `false` | `false` = o produto veio do estoque antigo e a quantidade 0 é só o padrão ("Conferir quantidade" na tela). A primeira reposição ou correção liga; o produto novo já nasce com `true` |

`stock_events` (movimento), todas nulas nos registros antigos:

| Coluna | Tipo | Observações |
| --- | --- | --- |
| `quantity_delta` | `INT` NULL | +N reposição (e a quantidade inicial), -N consumo, ±N correção |
| `balance_after` | `INT` NULL | Quantidade do produto logo depois do movimento |
| `shortfall` | `INT` NULL | Consumo: quanto faltou (nulo = nada faltou) |
| `reason` | `VARCHAR(16)` NULL | Correção: `COUNT`, `LOSS`, `DISCARD` ou `OTHER` (lista fechada no código, não `ENUM`) |
| `appointment_id` | `CHAR(36)` NULL, FK para `appointments.id`, `RESTRICT` | Consumo: a consulta. **Nunca** devolvida pela API do estoque |
| `service_id` | `CHAR(36)` NULL, FK para `services.id`, `RESTRICT` | Consumo: o procedimento (o histórico mostra o nome sem ler a consulta) |

O enum `stock_events.kind` ganhou `INITIAL`, `CONSUMPTION` e `CORRECTION`, **no fim** (a ordem e os
valores `RAN_OUT` e `RESTOCKED` não mudam). Acrescentar ao fim não reescreve a tabela no MariaDB.
Os `RAN_OUT` e `RESTOCKED` antigos continuam como histórico e no giro do mês (`RESTOCKED` conta
reposições, antigas e novas); como não têm quantidade, não aparecem no histórico de movimentos.

### 4F.2 Tabela nova `service_stock_usages` (usos: quanto cada procedimento consome)

| Coluna | Tipo | Observações |
| --- | --- | --- |
| `service_id` | `CHAR(36)` | PK composta com `stock_item_id`; FK para `services.id`, `ON DELETE CASCADE` |
| `stock_item_id` | `CHAR(36)` | FK para `stock_items.id`, `ON DELETE CASCADE` |
| `per_appointment` | `INT` NOT NULL | 1 a 999 por atendimento, conferido no service |
| `created_at`, `updated_at` | `DATETIME(3)` | UTC |

`CASCADE`: o uso é parte do procedimento e do produto, e some com qualquer um dos dois (o produto só
é apagado de verdade quando não tem movimento algum fora o `INITIAL`, seção 18.3). Consumo e
movimento apontam para consulta e procedimento com `RESTRICT`, como as demais referências.

### 4F.3 O que impede descontar duas vezes

`UNIQUE (appointment_id, stock_item_id)` em `stock_events`: no máximo um movimento por produto e
consulta. Só o consumo preenche `appointment_id`; os outros tipos de movimento têm `NULL`, e nulos
não colidem no MySQL nem no MariaDB (testado: vários `INITIAL`, `CORRECTION` e `RESTOCKED` do mesmo
produto convivem). A segunda tentativa de consumir o mesmo produto pela mesma consulta dá `P2002`.
É a segunda barreira: a primeira é o `UPDATE` condicional do estado da consulta, que deixa passar
uma só conclusão. Ao **reabrir** a consulta, o service apaga os movimentos de consumo dela (devolve
a quantidade); concluir de novo consome outra vez, e a chave volta a permitir porque a linha antiga
foi apagada.

A quantidade em si é protegida pelo service (travas `SELECT ... FOR UPDATE` dos produtos em ordem
crescente de id, na mesma transação da conclusão); o banco não tem como impedir um saldo negativo
sozinho, por isso nenhum código deve gravar `quantity` sem passar pelo repositório do estoque.

### 4F.4 Índices e consultas

Nenhum índice novo além dos abaixo (conferido em `information_schema.statistics`, iguais nos dois
bancos).

| Consulta | Índice |
| --- | --- |
| Lista de produtos | Tabela pequena; leitura inteira, `stock_items_name_key` ordena por nome |
| Histórico do produto (30 mais recentes, `WHERE stock_item_id = ? AND quantity_delta IS NOT NULL ORDER BY occurred_at DESC`) | `stock_events (stock_item_id, occurred_at)` (existe) |
| `hasMovements` (existe algum movimento fora o `INITIAL`) | O mesmo índice, por `stock_item_id` |
| Giro do mês (`RESTOCKED` por mês) | `stock_events (kind, occurred_at)` (existe) |
| Consumos de uma consulta (devolver ao reabrir) | Único `(appointment_id, stock_item_id)`; o prefixo `appointment_id` também serve à chave estrangeira |
| Usos de um procedimento (calcular o consumo ao concluir) | PK `(service_id, stock_item_id)` |
| "Usado em" de um produto | `service_stock_usages (stock_item_id)` |
| FK `stock_events.service_id` | O InnoDB cria o índice (`stock_events_service_id_fkey`); nenhuma consulta filtra por ele |

Sem medição com `EXPLAIN`: as tabelas têm dezenas de linhas.

### 4F.5 Retenção e privacidade

O movimento de consumo guarda o **id da consulta**, não dados do paciente, e a API do estoque nunca o
devolve (nem nome, telefone ou id de paciente: a seção 18.4 exige varredura de chaves). Quem lê o
banco consegue, porém, ligar o movimento à consulta e, por ela, ao paciente: é o mesmo acesso que já
existe à tabela de consultas, sem dado novo. A anonimização de uma consulta (seção 4C.5) não mexe no
movimento. Os movimentos de estoque seguem a regra do estoque (seção 4C.5): sem exclusão
automática. `unit_price_cents` é dinheiro interno (a recepção não recebe).

### 4F.6 Testes: ordem de limpeza

`resetDb()` apaga `stock_events` (já antes das consultas e dos procedimentos, por causa das chaves
`RESTRICT`), depois `service_stock_usages` (explícito, mesmo sendo `CASCADE`), depois `stock_items`.

### 4F.7 O que muda no Postgres (Supabase)

| Item | MySQL/MariaDB (hoje) | Postgres |
| --- | --- | --- |
| Enum `StockEventKind` com valores acrescentados | `MODIFY ... ENUM(...)` | `ALTER TYPE ... ADD VALUE` (não roda dentro de transação em versões antigas); o histórico será refeito de uma vez, seção 4D.6 |
| `UNIQUE (appointment_id, stock_item_id)` com nulos | Nulos não colidem | Também não colidem (`NULLS DISTINCT`, o padrão) |

### 4F.8 Reverter (se for preciso)

Seria `DROP TABLE service_stock_usages`, `DROP FOREIGN KEY`/`DROP INDEX`/`DROP COLUMN` nas colunas
novas e voltar o enum. **Destrutivo**: apaga as quantidades, os valores unitários, os usos e o
histórico de consumo, que não existem em outro lugar, e a volta do enum falha se houver linhas com
os valores novos. Exige confirmação explícita e cópia de segurança; a alternativa preferida é
corrigir para a frente. Não foi testado.

### 4F.9 Verificações feitas em 2026-12-14

- **Feitas, no MariaDB 10.4.32**: `prisma validate`; `migrate deploy` nos dois bancos; `migrate
  status` dos dois "up to date"; `migrate diff` entre cada banco e o `schema.prisma` ("No
  difference detected"); `db:generate`.
- **Produtos e movimentos existentes** (desenvolvimento): 3 produtos, todos com `quantity = 0`,
  `unit = 'unidade'`, sem valor e `quantity_known = false`; 8 movimentos (1 `RAN_OUT`, 7
  `RESTOCKED`), todos com as colunas novas nulas.
- **Feitas, no banco de testes, com um teste descartável** (apagado depois): padrões de um produto
  criado só com nome; gravar movimento `RAN_OUT` sem quantidade e os tipos novos; consumo repetido
  do mesmo produto na mesma consulta dá `P2002`, e outro produto na mesma consulta é aceito;
  apagar a consulta ou o procedimento com consumo é recusado (`RESTRICT`); uso repetido dá `P2002`;
  apagar o produto apaga os usos (`CASCADE`); `resetDb()` limpa tudo sem erro de chave estrangeira.
  Também passou `src/modules/stock/stock.remove.test.js` (23 testes).
- **Pendentes**: aplicar e testar no MySQL 8; `GRANT` de produção em `service_stock_usages`
  (`SELECT, INSERT, UPDATE, DELETE` para `brilhant_app`, seção 4C.6).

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
