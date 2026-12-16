# Requisitos e andamento

Os requisitos completos estão em [.claude/CLAUDE.md](../.claude/CLAUDE.md). Este documento
acompanha o que já foi entregue e o que depende de decisão.

## Fases

| Fase | Entrega                                                             | Situação  |
| ---- | ------------------------------------------------------------------- | --------- |
| 1    | Base do frontend, design system e landing page                      | Concluída |
| 2    | Backend (Express), banco (MySQL + Prisma), cadastro e login         | Concluída em 2026-11-17, com revisões de código e de segurança |
| 3    | Fluxo de agendamento e área do paciente                             | Concluída em 2026-11-18, com revisões de código e de segurança e teste de ponta a ponta; a clínica só vê os pedidos com a fase 4 |
| 4    | Painel administrativo (agenda, bloqueios, aprovações e financeiro)  | Em andamento desde 2026-11-24 ([painel-administrativo.md](painel-administrativo.md)) |
| 5    | PWA completa: service worker, aviso offline, atualização controlada | Concluída em 2026-11-17; falta testar a instalação em Android e iOS |
| 6    | WhatsApp (envio e webhook), documentos de privacidade (LGPD) e revisão de segurança | A fazer   |

## Fase 1: o que foi entregue

- Landing page com o conteúdo da seção 3.1 do CLAUDE.md: hero, sobre a clínica (com o
  comparador de antes e depois), procedimentos e contato.
- Design system em tokens CSS (ver [design-system.md](design-system.md)).
- Logo da clínica no cabeçalho (à esquerda) e nos ícones do site e da PWA. O rodapé não tem logo.
- Hero e cabeçalho no estilo do `exemplo1`, com a figura dourada gerada por IA. O cabelo e a
  figura se movem junto dos feixes de luz, e nada se move com "reduzir movimento" ligado.
- Procedimentos num card único que alterna, com imagens ilustrativas geradas por IA.
- Cards de contato com brilho dourado e animações de rolagem na página.
- Manifesto da PWA. O site já pode ser instalado, mas ainda não funciona offline.
- Rota `/agendar` provisória, que encaminha o paciente ao WhatsApp até o agendamento online
  existir.
- Testes automatizados do conteúdo obrigatório, do comparador, do menu e dos links de contato.

## Itens provisórios na landing page

Tudo o que está abaixo precisa ser trocado ou aprovado antes da publicação.

| Item                                         | Onde                                                    |
| -------------------------------------------- | ------------------------------------------------------- |
| Descrições dos procedimentos                 | `frontend/src/content/procedures.js`                    |
| Resumo e passo a passo de 4 etapas da página de cada procedimento | `frontend/src/content/procedureDetails.js` |
| Imagens dos procedimentos (geradas por IA)   | `frontend/public/images/procedimentos/`                 |
| **Preços dos procedimentos** (sem inventar valor: sem `priceCents`, o agendamento mostra "a confirmar com a clínica") | banco (`priceCents`); cadastrar os preços reais quando a clínica informar |
| `crossorigin="use-credentials"` no link do manifesto (só serve ao teste de instalação pelo ngrok) | `frontend/index.html` (retirar) |
| Duração do clareamento ("a confirmar com a clínica"; na agenda, 1 h provisória) | `frontend/src/content/pendingDurations.js` e banco (`durationMinutes`) |
| Foto da profissional e banner da clínica no agendamento | `frontend/src/components/ProfessionalCard/` |
| Textos de venda da landing page              | `frontend/src/content/landing.js`                       |
| Página `/agendar`                            | `frontend/src/pages/Scheduling/SchedulingPage.jsx`      |

A foto e o banner da profissional no agendamento já são reais (2026-11-24) e não levam etiqueta.

## Decisões tomadas

| Data       | Decisão                                                                         |
| ---------- | ------------------------------------------------------------------------------- |
| 2026-11-16 | **Login obrigatório para agendar.** O paciente precisa ter conta e estar autenticado para marcar consulta (item 2 da seção 17 do CLAUDE.md). |
| 2026-11-16 | **Imagem do hero gerada por IA**, como criação original, a pedido do usuário. Detalhes em [decisoes-tecnicas.md](decisoes-tecnicas.md), item 11. |
| 2026-11-16 | **Feixes de luz do hero animados**, a pedido do usuário, com botão de pausa. O botão foi removido em 2026-11-17. |
| 2026-11-16 | **Logo no cabeçalho e nos ícones da PWA**, fora do rodapé. Substituída em 2026-11-17: o cabeçalho segue o `exemplo1`, sem logo, e a logo foi para o rodapé. |
| 2026-11-17 | **Banco de desenvolvimento: MariaDB 10.4 do XAMPP**, escolhido pelo usuário no lugar do MySQL. Detalhes e cuidados em [decisoes-tecnicas.md](decisoes-tecnicas.md), item 12. |
| 2026-11-17 | **Movimento fluido da mulher e do cabelo**, junto dos raios de luz do hero, a pedido do usuário. |
| 2026-11-17 | **Novos textos do hero.** Título "Brilhant Clinic"; texto secundário "Sua jornada rumo ao sorriso perfeito começa aqui". Substituem os textos que estavam na seção 2 do CLAUDE.md. |
| 2026-11-17 | **Hero e cabeçalho iguais ao `exemplo1`**: fontes, cabeçalho, feixes de luz e composição, com a figura de IA no lugar da figura do exemplo. Como no exemplo, o cabeçalho não tem logo. |
| 2026-11-17 | **Painel de informações e botão de pausa removidos do hero**, a pedido do usuário. Sem o botão, a animação contínua deixa de atender ao critério 2.2.2 da WCAG (pausar, parar ou ocultar). Quem ativa "reduzir movimento" no sistema continua vendo tudo parado. |
| 2026-11-17 | **Antes e depois dentro de "Sobre a clínica"**: comparador à esquerda, texto à direita, com textos de venda sem promessa de resultado (`frontend/src/content/landing.js`). |
| 2026-11-17 | **Procedimentos num card único que alterna**, a partir do componente "connoisseur-stack-interactor" enviado pelo usuário, com imagens ilustrativas geradas por IA ([decisoes-tecnicas.md](decisoes-tecnicas.md), itens 14 e 15). A seção não tem botão de agendar: agendar fica só no cabeçalho e no hero. |
| 2026-11-17 | **Cards com brilho dourado** (componente "spotlight-card" enviado pelo usuário) em Procedimentos e Contato. |
| 2026-11-17 | **Animações de rolagem** na landing page, a pedido do usuário. Substituem a regra de uma única animação de entrada ([decisoes-tecnicas.md](decisoes-tecnicas.md), item 8). |
| 2026-11-17 | **Vestido original mantido** na figura do hero. A versão com vestido de noiva foi descartada. |
| 2026-11-17 | **Campos obrigatórios do cadastro**: nome, e-mail, número de telefone e senha. Sem endereço. |
| 2026-11-17 | ~~**Login com e-mail ou número de telefone.**~~ Substituída no mesmo dia pela decisão "Login só por e-mail e senha" (abaixo): o "número de usuário" era um erro de digitação do usuário. |
| 2026-11-17 | **Projeto movido para `C:\Users\Caio Bruno\Downloads`**, autorizado pelo usuário ([decisoes-tecnicas.md](decisoes-tecnicas.md), item 10). |
| 2026-11-17 | **Logo no cabeçalho, fora do rodapé.** Decisão do usuário. A logo fica na ponta esquerda do cabeçalho; o restante do `exemplo1` não muda. |
| 2026-11-17 | **Login só por e-mail e senha.** O usuário deixou a escolha para o critério de segurança e privacidade. O telefone continua obrigatório como contato (WhatsApp), sem ser login nem único. Motivos em [seguranca-e-privacidade.md](seguranca-e-privacidade.md), seção 1. |
| 2026-11-17 | **Cadastro com resposta neutra e sem login automático**, senha de 10 caracteres ou mais e, na fase 2, sem recuperação automática de senha (a tela orienta o contato pelo WhatsApp). Recomendações da revisão de segurança, para não revelar quem é paciente da clínica ([seguranca-e-privacidade.md](seguranca-e-privacidade.md), seções 4 e 5). |
| 2026-11-17 | **Procedimentos com letra cheia e card fixo na rolagem**, a pedido do usuário. Os nomes inativos deixam de ser vazados; no desktop, o card acompanha a rolagem pela lista e cabe inteiro em telas de notebook. |
| 2026-11-17 | **Feixes de luz do hero atenuados** (cerca de 20% nos miolos dos feixes e na luz que passa sobre a figura), a pedido do usuário, para não ofuscar a figura. |
| 2026-11-18 | **Hero e procedimentos otimizados**, a pedido do usuário (o hero travava). Raios e figura do hero andam num só laço, a ~30 quadros por segundo, e o WebGL é preparado depois da abertura (o movimento da figura passa a começar cerca de 3 s depois de a página abrir). O card de procedimentos perdeu a sombra sob a imagem e o desfoque de fundo, que quase não apareciam. O usuário testou e aprovou o resultado no mesmo dia. Medições em [decisoes-tecnicas.md](decisoes-tecnicas.md), item 17. |
| 2026-11-18 | **Profissional e horário da agenda.** A única profissional é Brunna Emanuelly, que realiza todos os procedimentos. Atende de segunda a sexta, das 09h às 12h e das 14h às 19h, e aos sábados, das 09h às 13h. O horário de Contato passou a ser esse. |
| 2026-11-18 | **Duração provisória de 1 hora** para todos os procedimentos, com horários oferecidos de hora em hora. O paciente não vê a duração. Os preços ficam em aberto: no agendamento aparecem só os nomes dos procedimentos. |
| 2026-11-18 | **Pedido de agendamento nasce "solicitado"** e a clínica confirma depois, pelo WhatsApp (o painel da clínica é a fase 4). |
| 2026-11-18 | **Cancelamento pelo paciente** pelo site até 24 h antes do horário; depois disso, só pelo WhatsApp. |
| 2026-11-18 | **Botões em vidro** (inspirados no Liquid Glass da Apple), a pedido do usuário. O botão "Conversar no WhatsApp" de Contato passou a ser igual ao "Como chegar na clínica": vidro claro que fica dourado ao passar o mouse. Ver [design-system.md](design-system.md), Botão. |
| 2026-11-18 | **Hero com menos luz sobre a figura e o braço inteiro**, a pedido do usuário. Feixes mais fracos e enfraquecidos atrás da cabeça e do tronco, sem a luz por cima da figura; o antebraço aparece quase inteiro (a imagem de origem termina no punho). Também deixou o hero mais leve. Ver [decisoes-tecnicas.md](decisoes-tecnicas.md), item 18. |
| 2026-11-18 | **Miniatura do hero com rosto de escultura dourada**, a pedido do usuário: as frases ao lado ("Sofisticação, tecnologia e cuidado humano" e "A essência e a naturalidade de cada rosto") falam da estética do rosto. |
| 2026-11-18 | **WhatsApp fora do cabeçalho**, a pedido do usuário: fica só em Contato. Sem ícone de login no topo: o login acontece pelo "Agendar Consulta", que exige conta. |
| 2026-11-18 | **Login e cadastro redesenhados** a partir do componente "sign-in" enviado pelo usuário, e **luz que segue o mouse** a partir do "spotlight-cursor". Ver [decisoes-tecnicas.md](decisoes-tecnicas.md), item 19. |
| 2026-11-18 | **Periodontia removida** dos procedimentos (site, agenda e banco), a pedido do usuário: a profissional não realiza. |
| 2026-11-18 | **Botões no estilo "shiny"** (componente "shiny-cta" enviado pelo usuário), no lugar do vidro: pílula espresso com um brilho dourado que corre pela borda, reflexo interno e brilho de baixo no hover. Vale para todos os botões do site. Ver [decisoes-tecnicas.md](decisoes-tecnicas.md), item 20. |
| 2026-11-19 | **Hero: frase no lugar da miniatura.** A miniatura de rosto de escultura saiu (o usuário a achou sem relação) e entrou a frase "Sorriso e rosto pensados juntos", escolhida por ele, entre as outras duas. |
| 2026-11-19 | **Duração e valor no agendamento.** Ao escolher o procedimento, o paciente vê a duração média e o valor. A agenda já bloqueava as horas de cada procedimento pela duração dele; faltavam os dados e a exibição. Os valores fictícios com etiqueta, que o usuário havia pedido, saíram em 2026-11-24 (ver a decisão 4, abaixo). |
| 2026-11-19 | **Fotos reais:** antes e depois de paciente (`IMG_0378`, com autorização escrita da paciente, segundo o usuário) no "Sobre a clínica", e foto da profissional, irmã do usuário (com a concordância dela), no login. |
| 2026-11-19 | **Celular:** a figura do hero fica abaixo do botão "Agendar Consulta" (antes passava por baixo dele), e os procedimentos viram acordeão: o card abre logo abaixo do item tocado, entre os nomes. Pedido do usuário. No desktop nada muda. |
| 2026-11-19 | **Figura do hero com a mão** e **miniatura própria** para "A essência e a naturalidade de cada rosto", a pedido do usuário. A figura não mudou (mesmos pixels, mesmo lugar); só ganhou a mão. A miniatura deixou de reaproveitar a imagem do Botox. Ver [decisoes-tecnicas.md](decisoes-tecnicas.md), item 21. |
| 2026-11-23 | **Registros profissionais da Brunna Emanuelly** no card dela, na área de agendamento: CRO-PB 11782 e PB-EPAO-1329 (informados pelo usuário). E **aviso no "Lembre de mim"** ("Mantém você conectado por até 30 dias neste aparelho. Não use em computador compartilhado."), a pedido do usuário. Segundo ele, a profissional tem autorização para a foto do cadastro, inclusive para os frascos de toxina botulínica que aparecem nela. |
| 2026-11-20 | **"Lembre de mim" e "Esqueci minha senha"** no login, a pedido do usuário. Marcado, a sessão dura até 30 dias no aparelho; desmarcado (padrão), acaba ao fechar o navegador, com o limite de 5 h e 1 h sem uso. A recuperação manda um código de 6 dígitos ao e-mail, por SMTP (Nodemailer), e substitui o contato pelo WhatsApp; sem SMTP configurado, a tela avisa que está indisponível e aí oferece o WhatsApp. Ver [seguranca-e-privacidade.md](seguranca-e-privacidade.md). |
| 2026-11-20 | **Telas de acesso compactas**, para caber sem rolar: no cadastro, telefone e senha lado a lado e o aviso de privacidade num accordion fechado ("Política de privacidade", a partir do "interactive accordion" enviado pelo usuário, sem o número). O painel da foto brilha como os outros cards, e o cadastro usa outra foto da profissional, inteira e sem recorte (`brunna-register.jpg`, enviada pelo usuário). |
| 2026-11-18 | **Cabeçalho só com o emblema**, sem o nome "Brilhant Clinic" ao lado, e **ícone da aba transparente**, com o emblema inteiro como no cabeçalho (antes era a letra "B" sobre um quadrado creme). Pedido do usuário. O menu de tela cheia continuou com emblema e nome até 2026-11-30 (ver abaixo); os ícones de instalação da PWA continuam sobre o creme da logo. |
| 2026-11-24 | **Painel administrativo separado do site**, com endereço e login próprios (senha e código de app autenticador). Perfis: proprietária (Brunna, tudo) e recepção (agenda e contatos, confirmar ou recusar pedidos do site, comparecimento e falta, bloqueios e agendamentos feitos por fora, que dependem da aprovação da proprietária). Só a proprietária vê dinheiro: receita, ganhos e gastos por fora, lucro, ROI e CAC; a recepção vê só os indicadores sem dinheiro. Ao concluir uma consulta, ela informa o valor recebido. Ver [painel-administrativo.md](painel-administrativo.md). |
| 2026-11-24 | **Indicadores do painel**, simples e só os necessários, em três grupos (financeiros, operacionais e comerciais): NPS do paciente (nota de 0 a 10), absenteísmo, taxa de retorno, atendimentos por profissional, ROI, giro de estoque e CAC. O tempo médio de espera ficou de fora, por decisão do usuário. Os que dependem de dinheiro só a proprietária vê. |
| 2026-11-30 | **Landing mais clara no celular**, a pedido do usuário (achou a ordem incoerente). Em "Sobre a clínica" o texto vem antes do antes e depois, e a legenda fica logo embaixo do comparador: "Arraste o divisor para ver as duas imagens. Caso real publicado com autorização da paciente. O resultado varia de pessoa para pessoa." Uma linha fina separa Sobre de Procedimentos e outra separa Procedimentos de Contato. No desktop o comparador continua à esquerda, agora com a legenda embaixo. |
| 2026-11-30 | **Procedimentos com cara de clicáveis e página própria**, a pedido do usuário (quem testou o site não percebeu que dava para tocar). Tocar uma vez abre o card, como antes; tocar de novo no mesmo procedimento abre `/procedimentos/<slug>`, com "O que é", "Como é feito", um espaço de resultados e o botão "Agendar Consulta". O card também ganha um link para a página. Os resultados só mostram fotos de pacientes com autorização escrita; sem elas, a página avisa que as imagens ainda não foram publicadas. |
| 2026-11-30 | **Menu de tela cheia só com o emblema**, sem o nome "Brilhant Clinic", igual ao cabeçalho. Pedido do usuário. |
| 2026-12-01 | **Página do procedimento enxuta**, a pedido do usuário: os textos longos cansavam o paciente. A página fica com a categoria e o nome no alto, um resumo curto logo abaixo e a imagem ao lado. Saem "O que é", o passo a passo de "Como é feito", o espaço de resultados, a nota "Cada caso é único…" e o botão "Agendar Consulta". A imagem do procedimento será trocada no futuro; foto real de paciente só com autorização escrita. Substitui parte da decisão anterior. No mesmo dia, o usuário pediu um passo a passo bem resumido embaixo do resumo: 4 quadros numerados, ligados por setas (1 → 2 → 3 → 4), cada um com um título curto e uma frase. |
| 2026-12-04 | **Confirmação de pedidos pelo WhatsApp, com webhook (fase 6)**, a pedido do usuário. Quem envia é o número oficial da clínica (83 98808-1231). Quando o paciente pede um horário no site: (1) o paciente recebe a pergunta se confirma o pedido: "Sim" mantém, "Não" cancela e libera o horário, e sem resposta nada muda; (2) a Brunna recebe, no número pessoal dela (guardado no `backend/.env`, fora do repositório), o pedido com "Confirmar" e "Recusar". Confirmado pela Brunna no WhatsApp ou por qualquer pessoa no painel, o paciente recebe "agendamento confirmado para o dia X às Y". Recusado pela Brunna, o pedido fica `DECLINED`, o horário volta a ficar livre e o paciente recebe a mensagem de que o horário não pôde ser confirmado e de que pode escolher outro no site, com a justificativa que a Brunna escrever, para o paciente não ficar sem explicação. O webhook também recebe o resultado de cada envio (para registrar falhas) e o pedido do paciente para não receber mais mensagens. Pontos em aberto: pendência 6. |

## Decisões pendentes da clínica

As primeiras vêm da seção 17 do CLAUDE.md (a numeração de lá foi mantida). Nenhuma foi
preenchida com suposição.

1. ~~Campos obrigatórios do cadastro e se o endereço é necessário.~~ Decidido em 2026-11-17
   (ver a tabela de decisões tomadas).
3. ~~Se só a proprietária acessa o painel ou se haverá perfis para a equipe.~~ Decidido em
   2026-11-24: proprietária e recepção (ver a tabela de decisões tomadas e
   [painel-administrativo.md](painel-administrativo.md)).
4. Preços e durações oficiais de cada procedimento. Em 2026-11-18: preços ainda em aberto; durações provisórias de 1 hora. Em 2026-11-19: Facetas e Botox, 1 hora (informado pela profissional); os outros, 1 hora por enquanto; o clareamento deve levar cerca de 3 horas, a confirmar com a Brunna (até lá, 1 hora na agenda e "a confirmar" na tela). Preços: em 2026-11-24 o usuário decidiu que não há valor inventado na tela; sem `priceCents` no banco, o agendamento mostra "a confirmar com a clínica", até a clínica informar.
5. ~~Quais profissionais realizam cada serviço e em quais horários.~~ Decidido em 2026-11-18 (ver a tabela de decisões tomadas).
6. Provedor oficial do WhatsApp e quais mensagens serão enviadas. Em 2026-12-04 o usuário decidiu o fluxo de confirmação pelo WhatsApp, com webhook (ver a tabela de decisões tomadas). Falta decidir, na especificação da fase 6: o provedor, que precisa oferecer webhook e botões; se o número da clínica pode continuar no aplicativo do WhatsApp junto com a API (conferir com o provedor); o texto das mensagens, que a Meta precisa aprovar como modelos; o aviso ao paciente de que receberá mensagens no WhatsApp (a Meta exige consentimento prévio); se o "Não" do paciente vale a menos de 24 h da consulta, já que pelo site o cancelamento só vai até 24 h antes; se a justificativa da recusa também existe no "Recusar" do painel e aparece em Minha Agenda; e a revisão de segurança da confirmação pelo WhatsApp, que não passa pelo segundo fator do painel: cada botão vale só para o seu pedido, só o número da Brunna confirma ou recusa, pedido já resolvido não muda e tudo vai para a auditoria.
7. Dados legais da empresa e canal de privacidade a publicar.
8. ~~Quais imagens de pacientes estão autorizadas para uso no antes e depois.~~ Em 2026-11-19 o usuário confirmou que a paciente da foto `IMG_0378` autorizou por escrito o uso no site. Guardar o termo assinado com a clínica.
9. Política de cancelamento, reagendamento e confirmação. Em 2026-11-18: a clínica confirma cada pedido e o paciente cancela pelo site até 24 h antes. Falta definir o reagendamento e o que fazer com quem falta.

Surgiram durante o projeto:

10. ~~**Servidor de banco de dados.**~~ Decidido em 2026-11-17: MariaDB do XAMPP no
    desenvolvimento (ver a tabela de decisões tomadas).
11. **Revisão dos textos de procedimentos.** As descrições atuais são definições gerais,
    escritas sem indicação clínica nem promessa de resultado.
12. **Texto "transformações reais e duradouras".** Faz parte do texto-base da seção Sobre e foi
    mantido como fornecido. Vale a clínica confirmar se a frase está de acordo com as regras de
    publicidade do conselho profissional, que restringem promessa de resultado.
13. **Identificação profissional.** Confirmar com a clínica se o site precisa exibir o nome e o
    número de registro (CRO) do responsável técnico, como é comum na publicidade odontológica.
    O rodapé já tem o lugar reservado para esses dados.
14. **Confirmação dos dados de contato.** WhatsApp, endereço e horário foram usados como
    informados e precisam ser confirmados antes da publicação.
15. **Domínio do site.** Necessário para a imagem de compartilhamento (og:image) e para a
    publicação.
16. **Conta de envio de e-mail (SMTP).** A recuperação de senha já está pronta e só envia
    depois de configurar `SMTP_*` e `MAIL_FROM` no `backend/.env` (Gmail da clínica com senha
    de app, Brevo, Resend ou e-mail do domínio). Até lá, a tela avisa que está indisponível e
    oferece o WhatsApp. A verificação de e-mail do cadastro continua pendente.
17. **Procedimento de redefinição manual de senha.** Quem na equipe faz e como confirma a
    identidade do paciente, sem nunca ver nem escolher a senha.
18. **Cadastro de menores de 18 anos.** Precisa de orientação jurídica (LGPD, art. 14).
19. **Banco de produção.** A recomendação é um MySQL 8 gerenciado, escolhido junto com a
    hospedagem (o MariaDB 10.4 do XAMPP é só para desenvolvimento). O usuário perguntou sobre o
    Supabase em 2026-11-17: ele usa Postgres e traria login próprio e mais um fornecedor
    tratando dados de pacientes. Trocar exige aprovação, porque muda a stack, e fica mais caro
    depois da fase 3.
20. **Parâmetros provisórios da agenda.** Até a clínica confirmar: agendamento até 60 dias à
    frente, com pelo menos 2 horas de antecedência, e no máximo 2 consultas futuras ativas por
    paciente (impede que uma conta lote a agenda, já que o cadastro é aberto).
21. **Pedido sem confirmação.** Hoje um pedido "solicitado" ocupa o horário até a clínica agir.
    A revisão de segurança recomenda um prazo para ele expirar sozinho (contas falsas podem
    segurar horários) e, mais adiante, verificar o telefone ou o e-mail antes de agendar.
22. **Exclusão de dados (LGPD).** Quem tem agendamento não pode ser apagado (o histórico é
    preservado). Falta definir com orientação jurídica a retenção do histórico e dos registros
    de acesso e o procedimento de anonimização.
