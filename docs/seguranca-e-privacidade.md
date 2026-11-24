# Segurança e privacidade

Desenho de autenticação da fase 2 (cadastro, login, sessão e logout), revisado pelo agente de
segurança em 2026-11-17, **antes** da implementação. As regras gerais estão nas seções 8 e 9 do
[CLAUDE.md](../.claude/CLAUDE.md). Este documento não substitui revisão jurídica.

**Atualização de 2026-11-20:** "Lembre de mim" (sessão de até 30 dias) e "Esqueci minha senha"
(código de 6 dígitos por e-mail) entraram por decisão do usuário. O desenho delas está nas
seções 2, 3 e 5 e foi feito pelo desenvolvedor backend; **ainda não passou por revisão
independente de segurança**, e a seção 7 lista o que pedir a ela.

## 1. Decisões adotadas

| Assunto | Decisão |
| --- | --- |
| Credencial de login | **E-mail e senha.** O telefone é contato obrigatório (WhatsApp), não é login e não é único. |
| Sessão | No servidor. Token opaco no cookie; no banco, só o SHA-256 do token. Sem "lembre de mim": 5 h, cookie de sessão. Com "lembre de mim": até 30 dias (2026-11-20). |
| Cadastro | Resposta **neutra** e sem login automático, para não revelar quem já tem conta (alternativa B, seção 4). |
| Recuperação de senha | Código de 6 dígitos enviado por e-mail (Nodemailer + SMTP), a partir de 2026-11-20. Sem SMTP configurado, a API responde 503 e não finge que enviou (seção 5). |
| CSRF | `SameSite=Lax` + checagem de `Origin` + `Content-Type: application/json` obrigatório. Sem token anti-CSRF por enquanto. |
| CORS | Desligado: frontend e API na mesma origem (proxy do Vite no desenvolvimento). |

### Por que o login é só por e-mail

O usuário deixou a escolha para o critério de segurança e privacidade.

1. **Recuperação.** A recuperação por e-mail não depende de provedor pago. Por telefone, dependeria de SMS ou WhatsApp, que ainda não foram aprovados.
2. **Riscos do número.** As operadoras reaproveitam números de celular, e o SMS está sujeito à troca de chip (*SIM swap*).
3. **Números compartilhados.** Se o telefone tivesse de ser único, familiares que dividem um número não poderiam ter conta.
4. **Formatos diferentes.** O mesmo número chega em formatos diferentes (`83988081231`, `+55 83 98808-1231`). Cada formato viraria uma chave de login diferente.
5. **Varredura.** O espaço de telefones (DDD 83 + 9 dígitos) é pequeno e fácil de varrer. Isso facilitaria descobrir quem é paciente da clínica.

Para reduzir o atrito no formulário, o campo usa `type="email"`, `autocomplete="username"` e a
senha `autocomplete="current-password"`.

## 2. Parâmetros

| Item | Valor |
| --- | --- |
| bcrypt | Custo 12 (alvo de 250 a 500 ms no servidor de produção; medir lá). Nos testes, custo 4 por variável de ambiente. Usar a API assíncrona. |
| Senha | De 10 caracteres a 72 **bytes** em UTF-8 (`Buffer.byteLength`), sem regras de composição. Acima de 72 bytes, rejeitar com mensagem clara, sem truncar e sem pré-hash. Rejeitar byte NUL e senha igual ao e-mail, ao nome ou ao telefone. |
| Token de sessão | `crypto.randomBytes(32)` em base64url. No banco, SHA-256 em hex (64 caracteres, único). O token puro nunca é gravado nem registrado. |
| Cookie | Nome `__Host-sid` em produção (exige `Secure`, `Path=/` e nenhum `Domain`). Em desenvolvimento (`http://localhost`), `sid`. Atributos: `HttpOnly`, `SameSite=Lax`, `Path=/`; `Secure` em produção. **Sem "lembre de mim": cookie de sessão, sem `Max-Age` nem `Expires`** (acaba ao fechar o navegador). **Com "lembre de mim": `Max-Age=2592000` (30 dias).** |
| Login: campo `remember` | Booleano opcional, padrão `false`. Texto, número ou `null` dão 422. A resposta do login é a mesma nos dois casos. |
| Expiração absoluta | Sem "lembre de mim": 5 h (requisito). Com: 30 dias. O servidor decide pelo `expires_at`, não pelo cookie. |
| Expiração por inatividade | Sem "lembre de mim": 1 h para pacientes. **Com "lembre de mim": não se aplica** (`sessions.remember = true`). `last_seen_at` é atualizado no máximo a cada 5 min. Para o painel administrativo (fase 4), 30 min e sem "lembre de mim". |
| Sessões por usuário | No máximo 5, lembradas ou não. Ao criar a sexta, apagar a mais antiga. |
| Bloqueio por identificador | 5 falhas numa janela de 15 min bloqueiam por 15 min. Zera no login correto e na troca de senha por recuperação. |
| Identificador do bloqueio | `HMAC-SHA256(AUTH_HMAC_KEY, e-mail normalizado)`, em hex. Não usar SHA-256 puro: e-mails podem ser revertidos por dicionário. |
| Limite por IP | Login: 20 falhas por 15 min. Cadastro: 10 por hora. Pedido de código de recuperação: 10 por hora. Confirmação do código: 20 por 15 min. `/api` em geral: 300 por 15 min. |
| Recuperação de senha: código | 6 dígitos (`crypto.randomInt`), válido por 15 min, uso único, um ativo por usuário (pedir de novo substitui o anterior), 5 tentativas erradas por código (na 5ª ele é apagado). No banco, só `HMAC-SHA256(AUTH_HMAC_KEY, "<userId>:<código>")`; comparação com `timingSafeEqual`. |
| Recuperação de senha: limite por e-mail | 3 pedidos por hora por identificador (`HMAC-SHA256` com uma chave derivada da `AUTH_HMAC_KEY`, não o mesmo identificador do login), contando também e-mails sem conta. Estouro: 429 `TOO_MANY_ATTEMPTS` com `Retry-After`. |
| E-mail (SMTP) | Nodemailer. Tempos limite de 10 s (DNS, conexão, saudação e socket). Porta com STARTTLS exige TLS: sem ele, a conexão é recusada antes de enviar a senha do SMTP (conferido à mão contra um servidor falso sem STARTTLS). Variáveis `SMTP_*` e `MAIL_FROM`, tudo ou nada, nunca registradas. |
| Corpo JSON | `express.json({ limit: '10kb', strict: true })`. Outro `Content-Type` em requisição com corpo responde 415. |
| Campos | Nome até 100 caracteres, e-mail até 254, telefone em E.164 (`+55...`). Schemas Zod com `.strict()`. |
| Cache | `Cache-Control: no-store` em todas as respostas de `/api`. |
| HSTS | `max-age=15552000`, sem `preload` nem `includeSubDomains`. A implementação o liga sempre que `NODE_ENV=production`: o HTTPS precisa estar confirmado antes do primeiro deploy (aceito na revisão de 2026-11-17). |
| Retenção técnica | Sessões vencidas apagadas pela rotina de hora em hora (o corte por inatividade só vale para as sem "lembre de mim"). Contadores de tentativa sem atividade há mais de 1 h também (no máximo cerca de 2 h na prática; um bloqueio ativo nunca é apagado). Códigos de recuperação vencidos também. Mais curto que as 24 h previstas, aceito na revisão. |
| Códigos 429 | `TOO_MANY_ATTEMPTS` (bloqueio do identificador, igual para e-mail com e sem conta) e `TOO_MANY_REQUESTS` (limite por IP), com a mesma mensagem. O código só diz qual controle disparou; não revela se a conta existe. |

## 3. Regras de implementação

### Sessão

- Token novo a cada login. A sessão do cookie anterior, se houver, é apagada (contra fixação de sessão).
- A sessão lembrada **não é renovada**: o `expires_at` de 30 dias é fixo desde o login. Para continuar depois disso, só entrando de novo.
- "Lembre de mim" é escolha da pessoa, por login; o servidor não o liga sozinho.
- Logout por `POST`. Ele apaga a linha da sessão, limpa o cookie com os mesmos atributos e é idempotente.
- Nenhuma rota que altera estado usa `GET`.
- A recuperação de senha revoga **todas** as sessões do usuário (lembradas ou não) e não cria sessão nova. A troca de senha estando logado (fase 3) revogará as outras.
- No frontend, o usuário autenticado fica só em memória (contexto React). Nada em `localStorage`
  ou `sessionStorage`.
- Endpoints da fase 2:
  - `POST /api/auth/register`
  - `POST /api/auth/login`
  - `POST /api/auth/logout`
  - `GET /api/auth/me`
- Recuperação de senha (2026-11-20), sem login e com a checagem de `Origin`:
  - `POST /api/auth/password-reset/request`
  - `POST /api/auth/password-reset/confirm`

### CSRF e origem

- Em `POST`, `PUT`, `PATCH` e `DELETE`, o `Origin` precisa ser igual a `APP_ORIGIN`.
- Sem `Origin`, o pedido só passa se `Sec-Fetch-Site` for `same-origin` ou `none`. Sem nenhum dos dois, a resposta é 403.
- A mesma regra vale para o login (protege contra *login CSRF*).
- O token anti-CSRF deve ser reavaliado se a API for para outro domínio ou subdomínio, e no painel administrativo da fase 4.

### Tentativas de login

- A tabela `login_attempts` guarda contadores por identificador, e não um registro de cada tentativa. Ela também guarda o limite de pedidos de recuperação de senha, com outro identificador (chave derivada), para um não interferir no outro.
- A atualização é atômica (upsert com incremento), para que tentativas paralelas não driblem o limite.
- **Qualquer** identificador é contado, inclusive e-mails sem conta. Assim o bloqueio não revela quem tem cadastro.
- Durante o bloqueio, até a senha correta é recusada, com 429, `Retry-After` e a mesma mensagem.
- Quando o e-mail não existe, o servidor roda `bcrypt.compare` contra um hash fictício gerado na inicialização, com o mesmo custo. Assim o tempo de resposta fica parecido.
- Mensagens únicas:
  - "E-mail ou senha incorretos." (401)
  - "Muitas tentativas. Tente novamente mais tarde." (429)
- O limite por IP usa `express-rate-limit`, com `standardHeaders: 'draft-7'` e `legacyHeaders: false`.
  - Os valores são folgados por causa do CGNAT das operadoras móveis, em que muitos pacientes compartilham o mesmo IP.
  - Em memória, o contador zera ao reiniciar o servidor. O contador que persiste é o do banco.

### Erros, cabeçalhos e logs

- Helmet com o padrão. Nas respostas da API, CSP `default-src 'none'; frame-ancestors 'none'`.
- Sem `X-Powered-By`.
- Um tratador central responde `{ "error": { "code", "message" } }`, com `details` só em erro de validação.
  - Erros do Zod mostram o campo e a regra, nunca o valor enviado.
  - Stack trace, erros do Prisma e SQL ficam só no log do servidor.
  - Rotas inexistentes em `/api` respondem em JSON.
  - Sucesso responde `{ "data": ... }`.
- O papel do usuário nunca vem do corpo da requisição: todo cadastro cria paciente. Campos extras são rejeitados pelo `.strict()`.
- O banco é acessado só por consultas parametrizadas do Prisma. Sem `$queryRawUnsafe`.
- Logs com método, rota, status, duração e `requestId`; o `userId` opaco é permitido.
  - Nunca entram no log: corpo, cookie, e-mail, telefone, senha ou token.
  - O IP também fica fora do log por enquanto, até a revisão jurídica do Marco Civil (seção 6).
- `trust proxy` não é definido no desenvolvimento. Em produção, recebe o número exato de saltos do proxy, nunca `true`.

## 4. Cadastro sem revelar contas existentes

Ainda não há provedor de e-mail, então não dá para confirmar o endereço. Por isso o cadastro
segue a **alternativa B**: todo cadastro com dados válidos recebe a mesma resposta, "Cadastro
recebido. Entre com seu e-mail e senha.", e nenhum cookie.

- **E-mail novo:** cria a conta.
- **E-mail existente:** não faz nada.
- Nos dois casos o servidor calcula o bcrypt, para que o tempo de resposta fique parecido.
- O cadastro tem limite por IP.

Alternativas descartadas:

- **Responder "e-mail já cadastrado":** revela quem é paciente da clínica.
- **Entrar automaticamente após o cadastro:** o cookie só seria emitido para e-mail novo, o que revela a mesma informação.
- **CAPTCHA:** depende de fornecedor externo e não elimina o vazamento.

Riscos que ficam:

- **Alguém se cadastrar com o e-mail de outra pessoa.** O dono do e-mail não consegue se cadastrar e não sabe o motivo. `email_verified_at` fica nulo até existir verificação (fase 6). A clínica precisa de um procedimento para resolver esses casos.
- **Telefone de outra pessoa.** O telefone não é verificado, então um lembrete poderia ir para a pessoa errada. Nenhuma mensagem automática deve ser enviada antes de existir opt-in verificado no WhatsApp. `phone_verified_at` fica nulo até lá.
- **Experiência confusa** para quem já tem conta e tenta se cadastrar de novo.

## 5. Recuperação de senha

Desde 2026-11-20, por código de 6 dígitos enviado por e-mail (decisão do usuário; motivos do
Nodemailer em [decisoes-tecnicas.md](decisoes-tecnicas.md), item 24).

### Fluxo

1. `POST /api/auth/password-reset/request` com `{ email }`. Resposta **202** idêntica com e sem conta:
   "Se houver uma conta com este e-mail, enviamos um código de 6 dígitos. Ele vale por 15 minutos."
2. O e-mail chega com o código. A pessoa digita o código e a senha nova.
3. `POST /api/auth/password-reset/confirm` com `{ email, code, password }`. Sucesso: 200, "Senha alterada. Entre com a nova senha." A pessoa entra de novo; **nenhuma sessão nem cookie** é criado.

### Códigos de resposta

| Situação | Resposta |
| --- | --- |
| Corpo inválido (e-mail sem formato, código que não tem 6 dígitos, senha fora das regras do cadastro, campo extra) | 422 `VALIDATION_ERROR`, com o campo em `details` |
| Pedido sem SMTP configurado | 503 `MAIL_UNAVAILABLE`, igual para qualquer e-mail |
| Mais de 3 pedidos por hora para o mesmo e-mail | 429 `TOO_MANY_ATTEMPTS` + `Retry-After` |
| Limite por IP (10 pedidos por hora; 20 confirmações por 15 min) | 429 `TOO_MANY_REQUESTS` + `Retry-After` |
| Código errado, vencido, já usado, sem pedido ou e-mail sem conta | 400 `INVALID_RESET_CODE`, mesma resposta para todos |
| Código certo, mas senha igual ao e-mail, ao nome ou ao telefone | 422 no campo `password`. O código **não** é consumido, e a tentativa é devolvida |

### Regras de implementação

- **Resposta que não revela a conta.** O pedido é contado por identificador mesmo sem conta, e a resposta sai **antes** de gerar, gravar e enviar o código: o tempo de resposta não depende de a conta existir. Isso roda depois da resposta (`utils/background.js`); falha de gravação ou de envio vai para o log só com nome e código do erro, sem e-mail, código ou mensagem do erro. O servidor espera essas tarefas terminarem ao encerrar.
- **Código.** Só o `HMAC-SHA256(chave derivada da AUTH_HMAC_KEY, "<userId>:<código>")` fica no banco (`password_reset_codes`), nunca o código, nem em log. Amarrado ao usuário: o código de uma conta não serve em outra. A chave é derivada só para isso (separação de domínio, como o contador de pedidos).
- **Tentativas.** Cada confirmação gasta uma tentativa **antes** de comparar (atômico, como o login): palpites paralelos não passam de 5 por código. A 5ª errada apaga o código. Pedir de novo devolve as 5 tentativas.
- **Uso único.** Quem consome o código é o `DELETE` do hash certo dentro da transação; de duas requisições paralelas com o código certo, só uma vence e a outra recebe 400.
- **Senha nova conferida só depois do código.** Responder 422 antes revelaria que a conta existe.
- **Mesmo custo para conta inexistente.** A confirmação roda as mesmas consultas contra um "usuário" nulo e compara contra um hash fixo.
- **Sucesso, numa transação.** Grava o novo hash (bcrypt, custo do ambiente), marca o e-mail como verificado (`email_verified_at`), apaga **todas** as sessões do usuário, apaga o código e zera o bloqueio de login daquele identificador.
- **O e-mail** não tem links, não leva o nome e diz que o código vale 15 min, é de uso único e pode ser ignorado se a pessoa não pediu.
- **Sem SMTP, sem simulação.** Se nenhuma variável `SMTP_*`/`MAIL_FROM` estiver definida (inclusive em produção), o pedido responde 503 e nada é gravado. A confirmação não depende do SMTP.

### Riscos aceitos

- **Adivinhar o código.** São 1.000.000 de códigos. Por e-mail, no máximo 3 pedidos por hora x 5 tentativas = 15 palpites por hora (chance de acerto de cerca de 0,0015% por hora, 0,036% por dia). Variar o IP não ajuda o atacante: o limite é por e-mail. O risco cairia com confirmação por link de token longo.
- **Bloqueio de pedidos por terceiros.** Quem conhece o e-mail de um paciente pode gastar os 3 pedidos por hora dele e impedir uma recuperação legítima por até 1 h. Mesma natureza do bloqueio do login (seção 7). A clínica orienta a esperar.
- **Volume de e-mails.** O mesmo atacante pode fazer a clínica enviar até 3 e-mails por hora ao paciente (e 10 por hora por IP). O limite reduz, não elimina.
- **Conta de e-mail comprometida.** Quem lê o e-mail do paciente troca a senha, como em qualquer recuperação por e-mail.
- **E-mail em claro entre servidores.** O STARTTLS só protege o trecho até o provedor SMTP. Por isso o código vale pouco tempo e é de uso único.
- **Provedor SMTP** passa a tratar o endereço de e-mail e o código em nome da clínica (operador, a formalizar; seção 7).

## 6. LGPD no cadastro

- **Base legal provável dos dados da conta** (nome, e-mail, telefone e hash da senha): execução de contrato ou procedimentos preliminares a pedido do titular (art. 7º, V). Não usar consentimento como base do cadastro.
- **Base dos limites de tentativa:** legítimo interesse (art. 7º, IX).
- **As duas bases dependem de validação jurídica.**
- **Aviso no formulário:** texto curto com os dados coletados, a finalidade, a retenção e o canal do titular, mais o link para a Política de Privacidade (rascunho pendente, fase 6). A ciência do aviso não é tratada como consentimento.
- **Marketing:** não existe hoje. Se vier a existir, será uma opção separada, desmarcada, com registro de data, texto e versão.
- **Coleta mínima:** sem endereço, por decisão do usuário. O telefone se justifica pelo contato via WhatsApp.
- **Recuperação de senha:** guarda só o hash do código (15 min) e o contador de pedidos por e-mail (hash, até 1 h). Pelo e-mail passam o endereço do paciente e o código, nada mais. Base provável: execução de contrato (art. 7º, V) e segurança da conta, a validar.
- **"Lembre de mim":** a sessão fica até 30 dias no aparelho. Em computador compartilhado, a pessoa não deve marcar. Desde 2026-11-23 (pedido do usuário, por recomendação das revisões), o login mostra abaixo da caixa "Mantém você conectado por até 30 dias neste aparelho. Não use em computador compartilhado.", ligado a ela por `aria-describedby`. A Política de Privacidade deve citar esse cookie de 30 dias.

## 6.1 Fotos de pessoas reais no site (2026-11-19)

- **Antes e depois** (`IMG_0378`): foto de paciente, dado pessoal sensível (saúde). Publicada
  com autorização escrita da paciente, segundo o usuário; o termo assinado fica com a clínica.
  O CFO também tem regras para antes e depois: a profissional deve conferir antes da
  publicação.
- **Login**: foto da profissional, com a concordância dela. **Cadastro** (desde 2026-11-20):
  outra foto dela, inteira (`brunna-register`), enviada pelo usuário; a concordância dela
  precisa cobrir esta foto também. Nela aparecem frascos com a marca de um medicamento
  (toxina botulínica); segundo o usuário (2026-11-23), a profissional tem autorização para
  esse uso.
- As duas foram gravadas de novo sem metadados (EXIF, software, localização). A original do
  caso veio do Instagram, sem localização.
- Fora do pré-cache do service worker: a foto da paciente só chega ao aparelho de quem abre a
  seção "Sobre".
- A foto da profissional passou pelo Adobe (conta do usuário) para o recorte. A do caso não
  saiu do computador. **Pendente (usuário):** apagar `brilhant-clinic/brunna-login.jpg` do
  Creative Cloud, inclusive da lixeira, e registrar a data. A concordância dela deve ficar por
  escrito (uma mensagem basta).
- Os originais ficam fora do Git (`.gitignore`): `frontend/assets-source/antes-depois/` e
  `frontend/assets-source/login/`. A clínica guarda os originais com o termo de autorização.
- O termo da paciente precisa cobrir a finalidade exata (publicação no site), o prazo e a
  revogação: foto de tratamento é dado de saúde (LGPD, art. 11). A foto veio do Instagram:
  confirmar que a autoria é da clínica ou da profissional. As regras do CFO para antes e depois
  ficam para a profissional conferir antes da publicação.
- **Se a paciente revogar:** apagar `frontend/public/images/antes-e-depois/`, voltar o
  comparador para imagens demonstrativas (com a etiqueta) e o aviso em `content/landing.js`,
  gerar o build e publicar. As fotos ficam fora do cache do service worker (pré-cache e cache
  de imagens), então somem dos aparelhos com o cache comum do navegador.

## 7. Pendências

**Riscos aceitos nesta fase**

- **Bloqueio de conta por terceiros.** Quem conhece o e-mail de um paciente consegue bloquear o
  login dele por 15 min, repetindo 5 tentativas erradas. É consequência de contar falhas por
  identificador sem revelar se a conta existe. A clínica deve saber orientar o paciente
  (esperar o bloqueio passar) e, se o abuso se repetir, investigar pelos registros técnicos.
- **Limite por IP em memória.** Some ao reiniciar o servidor e não funciona com várias instâncias.
- **Sessão de 30 dias roubada.** Quem copiar o cookie de uma sessão lembrada (aparelho de terceiros, malware) fica com acesso por até 30 dias, sem corte por inatividade. Mitigações: `HttpOnly`, `SameSite=Lax`, `Secure` e `__Host-` em produção, logout que apaga a linha, recuperação de senha que apaga todas as sessões e o limite de 5 sessões. Ainda não há tela "sair de todos os aparelhos".
- **Recuperação de senha:** os riscos da seção 5 (adivinhar o código, bloqueio de pedidos por terceiros, volume de e-mails).

**Decisões do usuário ou da clínica**

- Procedimento de redefinição manual de senha e quem o executa.
- Conta SMTP da clínica (provedor, remetente `MAIL_FROM` e domínio com SPF, DKIM e DMARC). O código já usa SMTP genérico; falta a clínica fornecer a conta. A verificação de e-mail do cadastro (fase 6) pode usar a mesma.
- Se 30 dias sem corte por inatividade é aceitável para a clínica (decisão do usuário em 2026-11-20; confirmar com a clínica).

**Revisões de código e de segurança de 2026-11-20** ("lembre de mim" e recuperação de senha).
Nada bloqueou. Corrigido na mesma rodada: e-mail marcado como verificado quando a recuperação
dá certo (prova de posse; ajuda quando outra pessoa criou a conta com aquele e-mail), chave
derivada própria para o HMAC do código, TLS 1.2 mínimo e sem acesso a arquivo ou URL no
Nodemailer. Ficou para antes da produção:

- E-mail "sua senha foi alterada" ao concluir a recuperação (sem links; "se não foi você, fale com a clínica").
- Medir em homologação o tempo da confirmação: com código ativo, a resposta 400 saiu cerca de 0,8 ms mais lenta (escrita no banco). Se persistir, impor um tempo mínimo nas respostas `INVALID_RESET_CODE`.
- Alerta no evento `password_reset_delivery_failed`: a API responde 202 mesmo se o SMTP falhar.
- Teto global de e-mails por hora (vários IPs e e-mails conhecidos poderiam gastar a cota do provedor).
- Teto diário de confirmações erradas por e-mail ou código mais longo: a força bruta é cumulativa (cerca de 1% em 30 dias contra um alvo insistente).
- Corrida entre login com a senha antiga e a redefinição: `createSession` pode reler o hash da senha sob o `FOR UPDATE` e abortar se mudou.
- Fase 4: ignorar `remember` em contas administrativas; "sair de todos os aparelhos".
- Telefone de conta recuperada: revisar ou confirmar antes de ativar lembretes automáticos por WhatsApp.
- Assunto do e-mail: avaliar um assunto neutro ("Seu código de verificação"), porque cita a clínica na tela de bloqueio.
- Riscos aceitos novos: cinco confirmações erradas de um terceiro apagam o código pendente do paciente (mesma natureza do bloqueio de pedidos).
- Hospedagem e proxy de produção: `trust proxy`, HTTPS, HSTS, CSP e armazenamento compartilhado do limite por IP.
- Perfis do painel administrativo (item 3 de [requisitos.md](requisitos.md)).
- MFA para o painel administrativo.

**Revisão jurídica obrigatória**

- Base legal de cada finalidade. O agendamento de procedimento odontológico ou estético pode implicar dado de saúde (art. 11).
- Menores de 18 anos (art. 14).
- Guarda de registros de acesso. O Marco Civil (art. 15) pode exigir 6 meses, o que conflita com a minimização.
- Política de Privacidade, Termos de Uso, canal e prazos do titular.
- Dados do controlador e do encarregado. Não inventar CNPJ nem DPO.
- Contratos com fornecedores (hospedagem, e-mail e WhatsApp).

## 8. Lista de verificação (code review e QA)

**Situação em 2026-11-17.** A implementação da fase 2 passou por revisão de código e de
segurança, e as correções pedidas foram feitas. A mais grave: variações do e-mail com acento
ou caractere invisível contornavam o bloqueio por identificador e chegavam a autenticar,
porque o banco compara sem acento. Agora o login valida o formato e exige igualdade exata.

Os itens abaixo estão cobertos por testes automatizados do backend (136 na época; hoje 324) e do frontend, e por
um fluxo real de ponta a ponta no navegador. O service worker foi conferido com a API real:
nenhuma URL de `/api` no Cache Storage, com e sem sessão.

**Situação em 2026-11-20.** "Lembre de mim" e a recuperação de senha por e-mail têm testes
automatizados no backend (Vitest + Supertest, 324 no total, sem SMTP real: remetente falso),
que cobrem os itens marcados abaixo. Os testes foram conferidos por mutação: 15 quebras de
propósito (uso único, 5ª tentativa, limite atômico, sessões não apagadas, `Max-Age`, log com a
mensagem do erro etc.) fizeram ao menos um teste falhar. Também foi conferido à mão que o
Nodemailer recusa um servidor sem STARTTLS (sem enviar a senha) e estoura o tempo limite em
10 s. **Não verificados:** entrega de e-mail de verdade (falta conta SMTP), o servidor
encerrando com e-mail pendente (Windows), revisão independente de segurança desta parte e a
equivalência de tempo da confirmação entre conta existente e inexistente (só se igualaram as
consultas, sem medição).

Ainda não verificados:

- Equivalência de tempo entre e-mail existente e inexistente. A verificação foi indireta: o bcrypt roda sempre, com hash fictício de mesmo custo.
- HTTPS, proxy e TLS do banco em produção. Hoje só há testes de configuração e o modo produção simulado.
- Encerramento gracioso do servidor, que não dá para exercitar no Windows.
- Leitor de tela real.

- [ ] bcrypt custo 12. Nenhum log ou resposta contém senha ou hash.
- [ ] Senha de 10 a 72 bytes. Com acentos ou emoji acima do limite, ela é rejeitada com mensagem clara. Senha com NUL também é rejeitada.
- [ ] O token sai de `crypto.randomBytes(32)`. No banco só existe o SHA-256.
- [ ] Cookie `HttpOnly`, `SameSite=Lax`, `Path=/`. Sem "lembre de mim": sem `Max-Age` nem `Expires`. Com: `Max-Age=2592000`. Em produção, `Secure` e `__Host-`, sem `Domain`.
- [ ] Sessão rejeitada após 5 h absolutas e após 1 h sem uso (testar com relógio simulado).
- [ ] Sessão lembrada: sobrevive a mais de 1 h sem uso, expira em 30 dias, e `remember` que não é booleano dá 422.
- [ ] A limpeza e a poda do login só aplicam o corte por inatividade às sessões sem "lembre de mim".
- [ ] O login gera token novo e apaga a sessão anterior. O logout apaga a linha e limpa o cookie. O token antigo passa a dar 401.
- [ ] Quando o usuário criar a sexta sessão, a mais antiga é apagada.
- [ ] São rejeitados (403 ou 415):
  - POST com `Origin` de fora;
  - POST sem `Origin` e sem `Sec-Fetch-Site`;
  - POST com `Content-Type` diferente de JSON.
- [ ] Nenhuma rota `GET` altera estado.
- [ ] 5 senhas erradas bloqueiam o identificador por 15 min. A senha correta é recusada durante o bloqueio. O contador zera no sucesso.
- [ ] Resposta, código HTTP e tempo equivalentes para e-mail existente e inexistente, tanto errando a senha quanto bloqueado.
- [ ] Tentativas paralelas não ultrapassam o limite.
- [ ] Cadastro com e-mail novo e com e-mail existente: resposta idêntica, sem cookie, com tempo parecido.
- [ ] Campo extra no cadastro (`role`, `isAdmin`) é rejeitado.
- [ ] Limites por IP ativos. Corpo acima de 10 kB é rejeitado.
- [ ] Respostas com `no-store` e cabeçalhos do helmet. Sem `X-Powered-By`. Sem CORS.
- [ ] Um erro forçado devolve JSON genérico, sem stack trace, SQL ou erro do Prisma.
- [ ] Logs sem corpo, e-mail, telefone, cookie, token ou IP.
- [ ] `.env` fora do Git. `.env.example` sem segredos.
- [ ] `npm audit` sem vulnerabilidade alta ou crítica alcançável.
- [ ] O formulário de cadastro tem o aviso de privacidade.
- [ ] A rotina de limpeza de sessões e contadores existe e foi testada.
- [ ] Service worker (fase 5): nada de `/api` nem página autenticada em cache.
- [ ] Usuário A não lê nem altera dados do usuário B (IDOR), conferido a cada rota nova.
- [ ] Recuperação de senha, pedido: 202 idêntico com e sem conta; e-mail só quando há conta; resposta não espera o envio; 503 sem SMTP; 422 para e-mail inválido; limites por IP (10 por hora) e por e-mail (3 por hora, contando e-mail sem conta).
- [ ] Recuperação de senha, código: só o HMAC no banco; validade de 15 min; uso único (requisições paralelas: uma vence); a 5ª tentativa errada apaga o código; pedir de novo substitui o anterior; o código de uma conta não serve em outra.
- [ ] Recuperação de senha, confirmação: 400 idêntico para código errado, vencido, usado, sem pedido e e-mail sem conta; senha igual aos dados só dá 422 com o código certo (e sem consumi-lo); sucesso apaga todas as sessões, o código e o bloqueio de login, e não cria cookie.
- [ ] Falha de envio de e-mail vai para o log só com nome e código do erro (sem e-mail, código ou mensagem).
- [ ] Variáveis `SMTP_*` em `.env`, nunca no Git. Mensagens de erro de configuração não mostram valores. Na porta com STARTTLS, o servidor recusa seguir sem TLS.
