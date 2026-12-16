# CLAUDE.md --- Brilhant Clinic

> Instruções centrais para o Claude Code trabalhar neste projeto. Leia
> este arquivo antes de planejar ou modificar o código. Em caso de
> conflito entre uma instrução e o comportamento atual do projeto,
> inspecione os arquivos, explique o conflito e peça confirmação antes
> de fazer uma mudança estrutural.

------------------------------------------------------------------------

## 1. Visão geral do projeto

A **Brilhant Clinic** será uma plataforma web de apresentação
institucional e agendamento de consultas para uma clínica odontológica e
de harmonização facial.

O sistema deverá oferecer: - Landing page para apresentar a clínica, sua
equipe e seus procedimentos. - Área de agendamento online. - Área
autenticada para pacientes acompanharem seus agendamentos. - Painel
administrativo para gerenciar profissionais, disponibilidade e
consultas. - Integração com WhatsApp para contato e comunicações
relacionadas aos agendamentos. - Experiência instalável como
**Progressive Web App (PWA)**.

### Objetivos

1.  Atrair e informar potenciais pacientes.
2.  Apresentar os procedimentos odontológicos e de harmonização facial.
3.  Permitir que pacientes encontrem horários e solicitem/agendem
    consultas.
4.  Facilitar o gerenciamento da agenda pela clínica.
5.  Oferecer uma experiência rápida, acessível, responsiva e segura.

### Público-alvo

Pacientes, clientes e pessoas interessadas nos serviços odontológicos e
estéticos oferecidos pela clínica.

### Princípios do projeto

-   Priorizar simplicidade, clareza, manutenção e segurança.
-   Não implementar funcionalidades que não tenham sido solicitadas ou
    aprovadas.
-   Não inventar informações institucionais, profissionais, preços,
    resultados clínicos ou dados legais.
-   Quando houver requisito ambíguo ou contraditório, registrar a dúvida
    e solicitar decisão antes de implementar a parte afetada.
-   Construir primeiro uma base visual consistente; imagens finais e
    materiais ainda não fornecidos deverão usar placeholders claramente
    identificados.

------------------------------------------------------------------------

## 2. Identidade visual e experiência

### Paleta principal

-   Marrom mocha: `#5B4632`
-   Âmbar queimado: `#C8792C`
-   Dourado champagne: `#F4D9A0`
-   Verde esmeralda para horários selecionados/confirmados conforme o
    estado definido: `#2ecc71`
-   Cinza para horários ocupados/indisponíveis: `#808080`

Utilize as cores com equilíbrio e contraste adequado. Não aplique todas
as cores em excesso. O marrom deve sustentar a identidade visual; âmbar
e champagne devem funcionar como acentos.

### Direção visual

-   Aparência sofisticada, elegante, acolhedora e contemporânea.
-   Referência de interação e acabamento inspirada em interfaces Apple,
    sem copiar marcas, telas ou elementos proprietários.
-   Cards podem utilizar efeito de vidro/canelado (*fluted glass*) de
    forma sutil, desde que a legibilidade e o desempenho não sejam
    prejudicados.
-   Manter consistência de tipografia, espaçamentos, bordas, sombras,
    ícones e estados interativos.
-   Evitar aparência genérica de template.
-   Criar um design system com tokens CSS para cores, tipografia,
    espaçamento, raios, sombras e breakpoints.
-   Manter HTML/JSX e CSS separados. Não utilizar Tailwind CSS.

### Referências visuais fornecidas pelo usuário

O usuário mencionou arquivos de referência como `exemplo1`,
`inspiraçãomulher.jpg` e `ayeshainspiracao.webp`. Antes de implementar a
arte final: 1. Verifique se esses arquivos estão disponíveis no projeto.
2. Analise composição, enquadramento, posição, iluminação e estilo. 3.
Não alegue ter analisado imagens que não estejam acessíveis. 4. Não
substitua imagens fornecidas sem autorização. 5. Respeite direitos
autorais e licenças. Não copie uma fotografia protegida; produza ou
utilize uma imagem original/licenciada que siga a direção visual
aprovada.

### Hero da landing page

-   O título principal deve ser: **"Brilhant Clinic"** (decisão do
    usuário em 2026-11-17).
-   O texto secundário deve ser: **"Sua jornada rumo ao sorriso perfeito
    começa aqui"** (decisão do usuário em 2026-11-17).
-   Hero e cabeçalho seguem o `exemplo1` com fidelidade (fontes,
    cabeçalho, feixes de luz e composição), com a figura de IA no lugar
    da figura do exemplo. O hero não tem painel de informações nem botão
    de pausa. Única diferença no cabeçalho: a logo fica na ponta esquerda
    (decisão do usuário em 2026-11-17), só o emblema, sem o nome ao lado
    (2026-11-18); o menu de tela cheia também mostra só o emblema
    (2026-11-30); o rodapé não tem logo. O ícone da aba é o emblema com
    fundo transparente.
-   CTA: **"Agendar Consulta"**, acompanhado de ícone de calendário em
    dourado champagne.
-   O botão deve seguir o formato visual da referência `exemplo1`, se
    ela estiver disponível.
-   A imagem desejada é uma figura feminina dourada, com vestido longo,
    mãos para trás, sorriso evidente e iluminação em feixes vindos de
    cima. O enquadramento deve mostrar a parte superior do corpo, acima
    da cintura, conforme a referência de pose indicada pelo usuário.
-   A figura deve ser uma criação original ou imagem licenciada. Não
    afirmar que representa uma pessoa específica nem reproduzir
    exatamente a aparência de uma pessoa real sem autorização.

### Seção "Sobre a clínica"

Utilizar como texto-base:

"A Brilhant Clinic nasceu da missão de unir odontologia de alta
performance e harmonização facial em um único espaço que respira
sofisticação, tecnologia e cuidado humano.

Nossa equipe multidisciplinar --- cirurgiões-dentistas e especialistas
em harmonização --- trabalha de forma integrada para entregar
transformações reais e duradouras, sempre respeitando a essência e a
naturalidade de cada rosto."

É permitido aprimorar a redação sem alterar o sentido, inventar
credenciais ou prometer resultados.

### Comparador de antes e depois

-   Criar um componente interativo de comparação com divisor arrastável
    horizontalmente.
-   O divisor deve iniciar no centro do rosto/imagem.
-   Permitir arrastar para a direita e para a esquerda, além de oferecer
    controle por teclado quando aplicável.
-   Utilizar imagens demonstrativas/placeholders até que o usuário
    forneça imagens autorizadas.
-   Não fabricar resultados clínicos, depoimentos ou imagens de "antes e
    depois" que possam induzir o público ao erro.
-   Só publicar imagens reais de pacientes com autorização válida e
    observância das regras profissionais aplicáveis.
-   Formato "régua" (decisão do usuário em 2026-12-14; especificação em
    `docs/design-system.md`): nada sobre o rosto; o fio vira uma agulha
    numa régua sem números embaixo da foto; "Antes" e "Depois" em Bodoni
    grande, fora da foto, tocáveis; varredura única ao entrar na tela.
    Saíram as pílulas, a alça redonda e as duas linhas de baixo (a dica de
    arrastar e o aviso). No lugar do aviso fica só o selo "Caso real,
    autorizado"; a frase completa vai para leitor de tela.

### Seção de procedimentos

Separar visualmente em duas categorias:

**Procedimentos odontológicos** - Design de sorriso (planejamento
digital do sorriso antes do procedimento, considerando rosto e
dentes). - Facetas. - Facetas em resina. - Clareamento dental.
(Periodontia saiu em 2026-11-18, decisão do usuário: a profissional não
realiza.)

**Harmonização facial** - Botox (toxina botulínica). - Bioestimulador de
colágeno. - Rinomodelação. - Tratamento do bigode chinês.

Não apresentar procedimentos como garantidos, nem inventar preços,
indicações clínicas, resultados ou qualificações profissionais. A
nomenclatura e a descrição final devem ser revisadas pela clínica.

Decisão do usuário em 2026-11-30: os itens precisam parecer clicáveis.
Tocar uma vez abre o card; tocar de novo no mesmo item abre a página do
procedimento (`/procedimentos/<slug>`). Desde 2026-12-01 (decisão do
usuário), a página só tem a categoria, o nome, um resumo curto e direto
logo abaixo do nome, um passo a passo de 4 quadros pequenos ligados por
setas embaixo do resumo (incluído no mesmo dia, a pedido do usuário) e a
imagem do procedimento. Saíram "O que é", as etapas longas de "Como é
feito", o espaço de resultados, a nota "Cada caso é único…" e o botão
"Agendar Consulta". A imagem será trocada no futuro;
foto real de paciente só com autorização.

### Contato

Exibir: - WhatsApp: `83 98808-1231`. - Endereço informado: Rua João
Florentino de Carvalho, 117, José Pinheiro, Campina Grande - PB,
58407-370. - Horário (decisão do usuário em 2026-11-18, o mesmo da agenda
da profissional Brunna Emanuelly): segunda a sexta, das 09h às 12h e das
14h às 19h; sábado, das 09h às 13h. - Botão para abrir conversa no
WhatsApp. - Botão "Como chegar na clínica".

Confirmar os dados antes da publicação. Não inventar links, perfis ou
informações de contato.

------------------------------------------------------------------------

## 3. Escopo funcional

### 3.1 Landing page

A landing page deve conter: 1. Hero com título, texto, CTA e imagem
principal. 2. Seção "Sobre a clínica". 3. Comparador interativo de antes
e depois, com conteúdo autorizado. 4. Seção de procedimentos, separada
entre odontologia e harmonização facial. 5. Seção de contato com
WhatsApp, endereço, horário e botão de rota.

Evitar alongar desnecessariamente a landing page. Priorizar hierarquia
visual e navegação clara.

### 3.2 Cadastro e autenticação

O sistema deverá ter: - Login com e-mail e senha. - Cadastro de
paciente. - Limite de tentativas de login e bloqueio temporário após
excesso de tentativas. - Sessão com duração máxima inicial de 5 horas,
sujeita a validação de segurança; com "Lembre de mim" marcado no login,
até 30 dias (decisão do usuário em 2026-11-20). - Recuperação de senha
por código enviado ao e-mail, via SMTP (Nodemailer), decisão do usuário
em 2026-11-20. - Logout e invalidação da sessão. - Proteção das rotas
privadas.

**Campos e decisão de cadastro (decididos em 2026-11-17):** nome,
e-mail, telefone e senha, todos obrigatórios, sem endereço. O login é
só por e-mail e senha; o telefone é contato (WhatsApp), não é credencial
e não é único. O desenho de segurança do cadastro e do login está em
`docs/seguranca-e-privacidade.md`.

Não coletar dados além dos necessários para a finalidade do serviço.

### 3.3 Área do paciente

Após autenticação, disponibilizar: - Agendar. - Minha Agenda. - Perfil
do usuário. - Histórico de agendamentos. - Informações e contato da
clínica.

A navegação pode utilizar uma barra lateral (*sidebar*) em telas maiores
e uma navegação apropriada para dispositivos móveis.

### 3.4 Fluxo de agendamento

O fluxo solicitado é: 1. Paciente escolhe a data. 2. Paciente escolhe o
serviço/procedimento. 3. O sistema apresenta o profissional, quando
aplicável, e os horários disponíveis para a data e serviço selecionados.
4. Exibir um card com valor e duração média do procedimento, somente
quando esses dados forem fornecidos e aprovados pela clínica. 5. Exibir
o botão "Agendar" quando os campos obrigatórios estiverem preenchidos e
houver disponibilidade. 6. O paciente seleciona um horário. 7. O backend
valida novamente a disponibilidade e registra o agendamento. 8. A
interface apresenta o resultado da operação e as orientações seguintes.

O usuário pediu uma apresentação do profissional com foto e banner da
clínica. Em 2026-11-24 o usuário enviou a foto (`BRUNNA-AGENDAMENTO.jpg`)
e o banner (`Banner-brunna.jpg`) reais da profissional, com a
autorização dela; eles substituem os placeholders do card. Os registros
CRO-PB 11782 e PB-EPAO-1329 aparecem no card (2026-11-23).

**Rosto com preço por região (decisão do usuário em 2026-12-07).** No
agendamento do site, depois de escolher um procedimento em que a
proprietária ligou o rosto (por exemplo, Botox), aparece um rosto
desenhado com regiões clicáveis (testa, nariz, boca etc.). O paciente
escolhe uma ou mais regiões e vê o preço de cada uma e o total; as
regiões vão junto com o pedido. As regiões de cada procedimento e seus
preços são cadastrados pela proprietária no painel; sem preço, a tela
mostra "a confirmar com a clínica". O sistema não liga regiões por
conta própria nem inventa preços. Ao concluir a consulta, o valor
sugerido passa a ser a soma das regiões escolhidas. Layout (decisão do
usuário em 2026-12-13): os três cartões de cima (Dia, Procedimento,
Horário) têm sempre a mesma altura, mesmo com espaço vazio, e não mudam
de tamanho ao trocar de procedimento; a região fica numa faixa deitada
embaixo deles, com o rosto à esquerda e as regiões em colunas, uma
embaixo da outra; no rosto, a região escolhida fica só marrom, sem
símbolo por cima.

**Regras essenciais de agenda** - Nunca mostrar um horário ocupado como
disponível. - Não permitir dois agendamentos para o mesmo profissional
no mesmo intervalo. - Considerar a duração do procedimento ao calcular
conflitos. - Respeitar horários de funcionamento, intervalos, bloqueios
e indisponibilidades configurados pelo profissional/administrador. - Se
não houver horários no dia selecionado, informar claramente que não há
disponibilidade e sugerir outras datas. - Não marcar um dia sem horários
como disponível. - A disponibilidade exibida no frontend é informativa;
o backend é a fonte definitiva. - Confirmar o agendamento no banco com
operação transacional e proteção contra concorrência. - Não permitir
agendamento sem conexão com o servidor. - Definir e documentar os
estados do agendamento (por exemplo: solicitado, confirmado, cancelado e
concluído) antes de implementar automações.

### 3.5 Painel administrativo

O painel deve permitir, conforme permissões: - Visualizar agenda e
agendamentos. - Cadastrar/editar profissionais e serviços. - Definir
horários de atendimento. - Bloquear um dia inteiro. - Bloquear períodos
ou horários específicos. - Consultar dados de contato necessários ao
atendimento. - Gerenciar cancelamentos e alterações.

**Decidido pelo usuário em 2026-11-24** (especificação em
`docs/painel-administrativo.md`): - O painel é um app separado do site,
com endereço e login próprios. O site não tem login de administrador nem
link para o painel, e as contas da equipe não são contas de paciente. -
Dois perfis: **proprietária** (Brunna Emanuelly), com acesso a tudo, e
**recepção**, com opções limitadas. - Login do painel com senha e código
de um app autenticador (segundo fator). - A recepção vê a agenda e os
contatos dos pacientes, confirma ou recusa pedidos do site, marca
comparecimento e falta e bloqueia dias e horários. Também registra
agendamentos feitos por fora, que só valem depois da aprovação da
proprietária. - Só a proprietária vê dinheiro: receita, gastos, ganhos
por fora, lucro e os indicadores que dependem de valor (ROI e CAC). A
recepção não recebe esses dados nem pela API; ela vê só os indicadores
sem dinheiro (atendimentos, absenteísmo, NPS, retorno, estoque). - Ao marcar uma consulta como bem-sucedida, a proprietária
informa o valor recebido (vem preenchido com o preço do procedimento, se
houver). Consultas mal-sucedidas saem da contagem. - Ganhos e gastos por
fora entram no dashboard. É registro interno, não cobrança (seção 3.6).

**Decidido pelo usuário em 2026-12-07** (especificação em
`docs/painel-administrativo.md`): - **Permissões por pessoa:** a
proprietária liga e desliga, para cada pessoa da recepção, o que a
recepção já pode fazer (pedidos, consultas por fora, comparecimento,
bloqueios, estoque, indicadores sem dinheiro, anamnese). Dinheiro,
equipe, auditoria e configurações continuam só da proprietária; não há
como liberá-los. - **Gastos fixos e variáveis:** o gasto fixo (ex.:
aluguel) é cadastrado uma vez, com valor e dia do mês, e entra sozinho
em cada mês até a proprietária encerrá-lo; o variável é lançado a cada
vez. O dashboard mostra os dois totais separados. - **Anamnese:** a
proprietária cria fichas personalizadas (ela escreve as perguntas) e
há modelos prontos (fixos) para revisar e usar. A ficha é preenchida
no painel, a partir da consulta, com o paciente presente. Só a
proprietária vê as respostas, salvo se liberar para alguém da recepção
pelas permissões. Respostas guardadas cifradas. Impressão em branco
(para preencher à mão) ou preenchida, com o emblema da Brilhant no
canto superior esquerdo e linha de assinatura. - **Estoque:** revisão
de usabilidade (2026-12-07, `docs/design-painel-administrativo.md`,
7.9.1): "Adicionar produto" e "Remover" à vista; remover apaga o
produto sem registros e guarda o que já teve, com "Restaurar".

**Estoque com quantidade (decisão do usuário em 2026-12-13; substitui o
estoque mínimo "só Acabou/Reposto"):** ao adicionar um produto,
informa-se nome, valor e quantidade que ainda resta. "Reposto" pede a
quantidade que chegou. Cada procedimento pode consumir produtos do
estoque; quando a consulta é concluída, a quantidade é descontada
sozinha (ex.: 50 frascos de ácido hialurônico, um preenchimento
labial, ficam 49). O botão "Acabou" sai: o produto fica em falta
quando a quantidade chega a zero. O valor do produto é dinheiro e
segue a regra acima: só a proprietária vê e informa; a recepção vê
nome e quantidade.

### 3.6 Pagamentos

-   Não implementar gateway de pagamento.
-   Pagamento será tratado diretamente com a clínica, presencialmente ou
    pelo WhatsApp.
-   Não coletar nem armazenar dados de cartão.
-   Não apresentar pagamento como concluído dentro do sistema.
-   Não confundir confirmação do agendamento com confirmação do
    pagamento.

### 3.7 WhatsApp e notificações

O WhatsApp será um canal de contato e poderá ser utilizado para
confirmações, lembretes, alterações e cancelamentos, conforme a
integração aprovada. - Utilizar a WhatsApp Business Platform/API oficial
ou fornecedor autorizado. - Não simular envio de mensagens se a
integração ainda não estiver configurada. - Manter credenciais no
backend, em variáveis de ambiente. - Respeitar opt-in, finalidade e
regras aplicáveis às mensagens. - Registrar falhas de envio sem expor
dados pessoais em logs. - Confirmação pelo WhatsApp, com webhook
(decisão do usuário em 2026-12-04; detalhes em `docs/requisitos.md`):
quando o paciente pede um horário, o número da clínica pergunta ao
paciente se confirma ("Não" cancela o pedido) e manda o pedido à
Brunna, no número pessoal dela (só no `backend/.env`), com
"Confirmar" e "Recusar". Confirmado, por ela ou pelo painel, o
paciente recebe "confirmado para o dia X às Y". Recusado, o pedido
fica recusado, o horário é liberado e o paciente recebe o aviso com a
justificativa escrita pela Brunna. O webhook também recebe o
resultado de cada envio e o pedido para não receber mais mensagens,
confere a assinatura de cada chamada e não registra dados pessoais. -
Web Push é uma
funcionalidade separada e opcional, com consentimento e suporte do
navegador.

------------------------------------------------------------------------

## 4. Stack tecnológica

Utilizar a stack abaixo, salvo decisão técnica justificada e aprovada.

### Frontend

-   React.js
-   Vite
-   JavaScript
-   HTML5 / JSX
-   CSS3
-   React Router
-   Lucide React
-   React Hook Form

### Backend

-   Node.js
-   Express.js
-   API REST

### Banco de dados

-   MySQL
-   Prisma ORM

### PWA

-   Vite PWA Plugin
-   Web App Manifest
-   Service Worker
-   Workbox para estratégias de cache, quando necessário

### Segurança e validação

-   bcrypt para hash de senhas.
-   Zod para validação de dados.
-   Autenticação baseada em sessão segura ou tokens protegidos por
    cookie, após decisão técnica documentada.
-   Cookies `HttpOnly`, `Secure` em HTTPS e `SameSite` apropriado.

### Testes

-   Vitest para testes compatíveis com o frontend e módulos JavaScript.
-   Supertest para testes HTTP do backend.
-   Utilizar ferramentas adicionais somente quando justificadas.

### Ferramentas

-   Visual Studio Code
-   Git e GitHub
-   npm

### Regras de dependências

-   Não instalar bibliotecas sem necessidade.
-   Antes de adicionar uma dependência, explicar sua finalidade e
    avaliar alternativas já existentes.
-   Não trocar a stack por preferência pessoal do agente.
-   Não usar Tailwind CSS.
-   Não introduzir TypeScript sem autorização explícita.
-   Não adicionar IA ou streaming de IA: não fazem parte do escopo
    atual.

------------------------------------------------------------------------

## 5. Arquitetura e organização do código

### Padrão arquitetural

Adotar uma aplicação Full Stack com **monólito modular no backend** e
separação entre frontend, backend e persistência.

Não utilizar microsserviços nesta fase. Evitar complexidade distribuída
sem necessidade real.

### Estrutura inicial esperada

``` text
brilhant-clinic/
├── frontend/
│   ├── public/
│   │   ├── icons/
│   │   └── images/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── contexts/
│   │   ├── styles/
│   │   └── utils/
│   ├── vite.config.js
│   └── package.json
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── patients/
│   │   │   ├── professionals/
│   │   │   ├── services/
│   │   │   ├── appointments/
│   │   │   ├── availability/
│   │   │   └── notifications/
│   │   ├── middlewares/
│   │   ├── database/
│   │   ├── routes/
│   │   ├── utils/
│   │   └── app.js
│   ├── prisma/
│   │   └── schema.prisma
│   └── package.json
│
├── docs/
├── .claude/
│   ├── agents/
│   ├── rules/
│   └── skills/
├── .gitignore
├── .env.example
├── CLAUDE.md
└── README.md
```

A estrutura é uma referência inicial, não uma obrigação de criar todas
as pastas vazias. Criar diretórios conforme forem necessários.

### Organização dos módulos do backend

Quando o módulo exigir, utilizar: - `*.routes.js`: definição de
endpoints. - `*.controller.js`: recebe requisições HTTP e monta
respostas. - `*.service.js`: regras de negócio. - `*.repository.js`:
acesso e consultas ao banco. - `*.validator.js`: validação de entrada.

Não criar camadas vazias ou abstrações artificiais. Em módulos simples,
manter a organização proporcional à complexidade.

### Regras de arquitetura

-   Não misturar regras de negócio com controllers.
-   Não acessar o banco diretamente pelo frontend.
-   Evitar acesso direto ao Prisma nos controllers.
-   Manter baixo acoplamento entre módulos.
-   Centralizar tratamento de erros.
-   Padronizar respostas da API.
-   Validar dados no frontend para usabilidade e no backend para
    segurança.
-   Manter segredos fora do repositório.
-   Usar migrations para mudanças no banco.
-   Documentar decisões arquiteturais relevantes.
-   Não alterar a estrutura geral sem analisar o impacto e explicar a
    necessidade.

------------------------------------------------------------------------

## 6. Banco de dados e integridade

Utilizar MySQL com Prisma ORM.

O modelo de dados deverá ser planejado antes de implementar
funcionalidades dependentes dele. Considerar, conforme os requisitos
aprovados: - Usuários e credenciais. - Pacientes e seus dados de
contato. - Profissionais. - Serviços/procedimentos e duração. -
Disponibilidade e bloqueios de agenda. - Agendamentos e seus estados. -
Preferências/consentimentos necessários. - Registros técnicos de
auditoria, sem excesso de dados pessoais.

### Regras

-   Definir chaves primárias e estrangeiras.
-   Aplicar restrições e índices conforme as consultas reais.
-   Preservar integridade referencial.
-   Usar migrations versionadas.
-   Não criar triggers, views ou procedures por padrão; avaliar se são
    realmente necessárias e documentar sua finalidade.
-   Evitar consultas N+1.
-   Selecionar apenas colunas necessárias.
-   Utilizar transações para operações críticas.
-   Prevenir reservas simultâneas conflitantes no banco e na lógica de
    negócio.
-   Armazenar datas e horários de forma consistente, considerando o fuso
    horário `America/Fortaleza` na apresentação e nas regras da clínica.

------------------------------------------------------------------------

## 7. PWA --- Progressive Web App

A aplicação deverá ser instalável em dispositivos compatíveis e oferecer
experiência semelhante à de um aplicativo.

### Requisitos

-   Configurar Web App Manifest.
-   Configurar Service Worker por meio do Vite PWA Plugin.
-   Criar ícones adequados para diferentes resoluções.
-   Configurar nome, nome curto, cores e modo de exibição da aplicação.
-   Criar experiência de abertura apropriada, respeitando as capacidades
    do navegador.
-   Implementar fallback informativo quando estiver offline.
-   Informar claramente a perda e o restabelecimento da conexão.
-   Atualizar a aplicação de forma controlada quando houver nova versão.
-   Garantir responsividade em celulares, tablets e desktops.

### Offline e cache

-   O sistema funciona prioritariamente online.
-   Não permitir criar, confirmar, cancelar ou alterar agendamentos sem
    comunicação com o servidor.
-   Não armazenar dados pessoais ou sensíveis de pacientes em cache
    público.
-   Não armazenar senhas, tokens ou conteúdo autenticado em cache
    compartilhado.
-   Não armazenar respostas privadas da API em cache público.
-   Definir estratégias de cache por tipo de recurso, com foco em
    arquivos estáticos públicos.
-   Não prometer que todas as funcionalidades estarão disponíveis
    offline.
-   Não comprometer a integridade dos agendamentos durante períodos sem
    conexão.

### Notificações

Solicitar permissão de notificações somente após explicar o benefício e
quando a funcionalidade estiver pronta. Não pedir permissão
automaticamente ao abrir o site.

------------------------------------------------------------------------

## 8. Segurança

Segurança deve ser considerada desde o início, não adicionada somente ao
final.

### Autenticação e sessão

-   Armazenar senhas somente como hashes seguros, usando bcrypt com
    configuração adequada.
-   Nunca salvar senha em texto puro.
-   Não guardar tokens de autenticação no `localStorage`.
-   Preferir cookie de sessão/token com `HttpOnly`, `Secure` em produção
    HTTPS e `SameSite` adequado.
-   Proteger operações contra CSRF quando aplicável ao modelo de
    autenticação.
-   Implementar expiração de sessão de até 5 horas como requisito
    inicial, reavaliando o prazo conforme risco e necessidade. Exceção
    (decisão do usuário em 2026-11-20): com "Lembre de mim" marcado, até
    30 dias; desmarcado (padrão), a sessão acaba ao fechar o navegador.
-   Invalidar a sessão no logout.
-   Aplicar limite de tentativas de login, atraso progressivo ou
    bloqueio temporário e mensagens que não revelem se uma conta existe.
-   Implementar autorização no backend em cada operação protegida;
    esconder um botão no frontend não é controle de acesso.
-   Definir perfis e permissões antes de abrir o painel para múltiplos
    funcionários.

### Proteções

-   Validar e normalizar entradas no backend.
-   Prevenir SQL Injection, XSS, CSRF, IDOR e controle de acesso
    inadequado.
-   Aplicar rate limiting em autenticação e endpoints sensíveis.
-   Configurar CORS de forma restrita.
-   Utilizar HTTPS em produção.
-   Não expor stack traces, segredos ou detalhes internos em respostas
    públicas.
-   Não registrar senhas, tokens, dados de saúde ou informações pessoais
    desnecessárias nos logs.
-   Manter dependências atualizadas e verificar vulnerabilidades.
-   Guardar segredos em variáveis de ambiente ou gerenciador apropriado.
-   Manter `.env` fora do Git e fornecer somente `.env.example` sem
    segredos.

### Testes de segurança

-   Testar somente ambientes locais ou de homologação sob autorização.
-   Não executar ataques contra sistemas de terceiros ou produção sem
    autorização explícita e escopo definido.
-   Registrar vulnerabilidade, impacto, evidência segura e recomendação
    de correção.
-   Não extrair, divulgar ou manter dados reais de pacientes durante
    testes.

------------------------------------------------------------------------

## 9. Privacidade e LGPD

O sistema deverá ser desenvolvido considerando a Lei Geral de Proteção
de Dados (LGPD). O uso de ferramentas técnicas não garante, por si só,
conformidade jurídica.

### Privacidade desde a concepção

-   Coletar somente dados necessários para finalidades informadas.
-   Explicar de forma clara quais dados são coletados, por que e por
    quanto tempo.
-   Definir a base legal apropriada para cada finalidade com orientação
    do responsável pela clínica.
-   Não tratar consentimento como base legal universal.
-   Separar consentimento para marketing de comunicações necessárias ao
    serviço.
-   Oferecer canal para solicitações dos titulares, incluindo acesso e
    correção e, quando aplicável, eliminação.
-   Definir política de retenção e descarte por categoria de dado.
-   Restringir acesso por função e necessidade.
-   Avaliar fornecedores que tratem dados em nome da clínica e
    formalizar responsabilidades contratuais.
-   Não coletar informações clínicas ou dados de saúde se não forem
    necessários ao escopo de agendamento.
-   Reconhecer que dados de saúde são dados pessoais sensíveis e exigem
    cuidados específicos.
-   Exceção decidida pelo usuário em 2026-12-07: a anamnese (seção 3.5)
    coleta dados de saúde, só no painel, só para o atendimento. Acesso
    restrito à proprietária (ou a quem ela liberar), respostas cifradas
    no banco, leitura registrada na auditoria, nada em log nem em cache
    do service worker. Base legal e prazo de guarda do prontuário ficam
    pendentes de orientação da clínica.

### Documentos e mecanismos a preparar

Criar rascunhos para revisão jurídica e institucional de: - Política de
Privacidade. - Termos de Uso. - Aviso e política de cookies, se houver
cookies não essenciais. - Formulário/canal para solicitações de
titulares. - Registro de consentimentos, quando aplicável. - Política de
retenção de dados. - Informações sobre o canal de contato para
privacidade.

### Cookies e rastreamento

-   Não carregar scripts de publicidade ou rastreamento não essencial
    antes da escolha válida do usuário, quando exigido.
-   Disponibilizar opções claras para aceitar e recusar cookies não
    essenciais.
-   Não dificultar a recusa.
-   Não instalar ferramentas de analytics ou marketing sem avaliar
    necessidade, base legal e consentimento aplicável.
-   Não ativar marketing por padrão.
-   Incluir mecanismo de descadastro em comunicações de marketing por
    e-mail, caso esse canal venha a ser utilizado.

### Dados legais

Não inventar CNPJ, razão social, nome de encarregado, registros
profissionais ou outras informações legais. Utilizar campos pendentes
até que a clínica forneça os dados. O documento final deve ser revisado
por profissional qualificado.

------------------------------------------------------------------------

## 10. Acessibilidade

-   Utilizar HTML semântico.
-   Incluir texto alternativo útil nas imagens (`alt`).
-   Garantir navegação por teclado.
-   Manter foco visível.
-   Usar rótulos associados aos campos.
-   Garantir contraste adequado.
-   Não comunicar estados somente por cor.
-   Respeitar `prefers-reduced-motion`.
-   Fornecer mensagens de erro compreensíveis.
-   Garantir que diálogos e menus possam ser utilizados por teclado e
    tecnologias assistivas.
-   Testar os principais fluxos sem mouse.

------------------------------------------------------------------------

## 11. Desempenho e qualidade

Otimizar com base em medição, evitando complexidade prematura.

### Prioridades iniciais

-   Imagens responsivas e otimizadas em WebP ou AVIF quando apropriado.
-   Lazy loading para imagens fora da área inicial.
-   Divisão de código por rota/página.
-   Evitar dependências não utilizadas.
-   Evitar chamadas duplicadas à API.
-   Executar requisições independentes em paralelo.
-   Utilizar debounce em busca/autocomplete quando necessário.
-   Exibir skeletons em carregamentos apropriados.
-   Evitar renderizações desnecessárias.
-   Implementar paginação em listas extensas.
-   Otimizar consultas e criar índices com base nos padrões reais de
    acesso.
-   Configurar compressão e cache HTTP para arquivos estáticos no
    servidor/hospedagem.
-   Definir timeout e tratamento de falhas para APIs externas.
-   Testar em dispositivos móveis e redes lentas.
-   Monitorar métricas reais de carregamento.

### Recursos avançados

CDN, filas em segundo plano, balanceamento de carga, múltiplas
instâncias, OpenTelemetry e virtualização de listas devem ser
introduzidos somente quando houver necessidade comprovada. Não
implementar streaming de IA, pois não faz parte do escopo atual.

Não inventar comandos de hospedagem, infraestrutura ou build. Primeiro
inspecionar o ambiente e os scripts existentes.

------------------------------------------------------------------------

## 12. Padrões de código

-   Escrever código legível e simples.
-   Utilizar nomes descritivos para variáveis, funções e componentes.
-   Evitar duplicação.
-   Criar componentes reutilizáveis quando houver benefício real.
-   Priorizar soluções simples e eficientes.
-   Evitar abstrações desnecessárias.
-   Separar responsabilidades.
-   Manter consistência com os padrões já adotados no repositório.
-   Comentar decisões complexas, não cada linha.
-   Tratar erros explicitamente.
-   Não deixar código morto, imports não utilizados ou logs de
    depuração.
-   Não esconder erros com `catch` vazio ou valores silenciosos.

### CSS

-   Manter CSS separado dos componentes JSX.
-   Utilizar arquivos CSS específicos para componentes/páginas quando
    fizer sentido.
-   Manter tokens e estilos globais em local próprio.
-   Evitar estilos inline, exceto quando houver justificativa técnica.
-   Evitar misturar estilos globais com estilos específicos.
-   Não utilizar Tailwind CSS.

------------------------------------------------------------------------

## 13. Testes e critérios de conclusão

Antes de considerar uma tarefa concluída: 1. Entender o requisito e os
critérios de aceitação. 2. Inspecionar os arquivos relacionados. 3.
Planejar mudanças relevantes. 4. Implementar dentro do escopo. 5.
Executar testes adequados. 6. Verificar build e erros de console quando
aplicável. 7. Conferir responsividade e acessibilidade nos fluxos
afetados. 8. Revisar segurança e privacidade quando houver dados
pessoais ou autenticação. 9. Informar arquivos criados/alterados, testes
executados e limitações restantes.

### Testes prioritários

-   Cadastro, login, logout e expiração de sessão.
-   Limite de tentativas de login.
-   Autorização de rotas e operações.
-   Consulta de disponibilidade.
-   Bloqueio de dias e horários.
-   Prevenção de agendamentos simultâneos.
-   Cancelamento e atualização da agenda.
-   Comportamento offline da PWA.
-   Responsividade e navegação por teclado.
-   Consentimento e preferências de cookies, caso implementados.

Não afirmar que um teste passou se ele não foi executado. Diferenciar
teste automatizado, teste manual e análise estática.

------------------------------------------------------------------------

## 14. Fluxo de trabalho do Claude Code

Para cada solicitação: 1. Ler este arquivo e as regras relevantes. 2.
Inspecionar a estrutura e o estado atual do projeto antes de editar. 3.
Identificar dependências e possíveis impactos. 4. Para tarefas
complexas, apresentar um plano curto antes de implementar. 5. Consultar
agentes e Skills pertinentes, se estiverem disponíveis. 6. Implementar a
menor mudança coerente com o requisito. 7. Executar verificações e
testes. 8. Revisar o resultado. 9. Resumir o que foi feito, o que foi
testado e o que ficou pendente.

### Limites de atuação

-   Não remover funcionalidades sem autorização.
-   Não modificar arquivos fora do escopo sem explicar a necessidade.
-   Não substituir imagens ou textos fornecidos sem autorização.
-   Não instalar dependências sem justificativa.
-   Não executar migrations destrutivas, apagar dados ou alterar
    ambientes compartilhados sem confirmação explícita.
-   Não publicar em produção nem enviar mensagens reais a pacientes sem
    autorização.
-   Se faltar informação essencial, perguntar antes de tomar uma decisão
    irreversível.

------------------------------------------------------------------------

## 15. Agentes especializados e Skills

O projeto poderá utilizar agentes especializados do Claude Code. A
existência de uma função neste documento não significa que o agente ou a
Skill já estejam instalados: verificar os recursos disponíveis antes de
utilizá-los.

### Papéis sugeridos

-   **UI/UX Designer:** identidade visual, design system,
    responsividade, acessibilidade e componentes.
-   **Frontend Developer:** React, rotas, formulários, integração com
    API e PWA.
-   **Backend Developer:** Express, API REST, autenticação e regras de
    negócio.
-   **Database Engineer:** modelagem MySQL, Prisma, migrations,
    integridade e desempenho.
-   **Security Engineer:** modelagem de ameaças, revisão de segurança,
    privacidade e recomendações LGPD.
-   **Content Writer:** textos institucionais, descrições de
    procedimentos e microcopy, sem inventar alegações clínicas.
-   **QA Tester:** testes funcionais, regressão, acessibilidade e
    cenários de falha.
-   **Security Tester/Pentester:** testes autorizados em ambiente
    controlado, com escopo definido.
-   **Code Reviewer:** revisão independente das alterações, arquitetura,
    qualidade, segurança e testes.

### Regras de orquestração

-   O agente principal coordena o trabalho e mantém a visão geral do
    projeto.
-   Acionar somente agentes relevantes à tarefa.
-   Definir claramente objetivo, contexto, arquivos permitidos,
    entregáveis e critérios de aceitação para cada agente.
-   Evitar que agentes diferentes editem simultaneamente os mesmos
    arquivos.
-   Agentes devem comunicar descobertas, decisões, arquivos alterados e
    testes executados.
-   O Code Reviewer deve revisar alterações importantes antes de serem
    consideradas concluídas.
-   O Security Engineer deve avaliar riscos; o Security Tester só
    executa testes dentro do escopo autorizado.
-   O agente principal integra os resultados e resolve divergências,
    solicitando decisão do usuário quando necessário.

### Skills

-   Antes de uma tarefa especializada, verificar se existe uma Skill
    adequada.
-   Utilizar a Skill correta quando estiver instalada e for pertinente.
-   Não inventar nomes, caminhos ou capacidades de Skills.
-   Se nenhuma Skill adequada estiver disponível, trabalhar com as
    instruções e documentação existentes e informar essa limitação.
-   Não instalar Skills ou ferramentas externas sem autorização.
-   Não presumir que um agente específico pode usar um modelo
    específico. Respeitar os modelos e permissões realmente disponíveis
    no ambiente.
-   Não delegar toda a responsabilidade: o agente principal continua
    responsável pela integração e pela resposta final.

------------------------------------------------------------------------

## 16. Comandos do projeto

Os comandos abaixo valem para o frontend e devem ser executados dentro
da pasta `frontend/`. O backend ainda não existe. Confirmar os scripts
reais nos `package.json` antes de executá-los.

Instalação:

``` bash
npm install
```

Desenvolvimento:

``` bash
npm run dev
```

Build:

``` bash
npm run build
```

Lint:

``` bash
npm run lint
```

Testes:

``` bash
npm test
```

Um único arquivo de teste:

``` bash
npx vitest run src/utils/contact.test.js
```

Se frontend e backend tiverem instalações e scripts separados,
documentar os comandos corretos no README.

------------------------------------------------------------------------

## 17. Documentação e decisões pendentes

Manter a documentação atualizada em `docs/`, conforme o projeto
evoluir: - `requisitos.md` - `arquitetura.md` - `banco-de-dados.md` -
`design-system.md` - `seguranca-e-privacidade.md` -
`decisoes-tecnicas.md`

### Decisões que precisam ser confirmadas com a clínica

1.  Quais campos serão obrigatórios no cadastro e se o endereço será
    realmente necessário.
2.  Se o paciente poderá agendar sem criar conta ou se o login será
    obrigatório.
3.  (Decidido em 2026-11-24: proprietária e recepção, com permissões
    diferentes; ver a seção 3.5.) Se somente a proprietária terá acesso
    administrativo ou se haverá perfis para outros funcionários.
4.  (Em 2026-11-19: durações de 1 h, clareamento a confirmar. Em
    2026-11-24, por decisão do usuário, os preços inventados saíram:
    sem preço cadastrado no banco, a tela mostra "a confirmar com a
    clínica", e nenhum texto fala em valor fictício ou provisório.) Quais
    são os preços e durações oficiais de cada procedimento.
5.  (Decidido em 2026-11-18: só Brunna Emanuelly, em todos os serviços; ver docs/requisitos.md.) Quais profissionais realizarão cada serviço e quais são seus
    horários.
6.  Qual provedor/API oficial será utilizado para WhatsApp e quais
    mensagens serão enviadas.
7.  Quais dados legais da empresa e canais de privacidade serão
    publicados.
8.  (Em 2026-11-19: a foto IMG_0378 do antes e depois foi autorizada
    por escrito pela paciente, segundo o usuário; a foto do login é da
    profissional, com a concordância dela. Em 2026-11-20 e 2026-11-24:
    fotos do cadastro e do agendamento e o banner, também da
    profissional e autorizados por ela, segundo o usuário.) Quais
    imagens de referência e imagens de pacientes estão autorizadas para
    uso.
9.  Qual política de cancelamento, reagendamento e confirmação será
    adotada.

Não preencher essas lacunas com suposições. Registrar as decisões
aprovadas na documentação e atualizar este arquivo quando necessário.
