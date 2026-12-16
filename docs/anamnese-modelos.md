# Modelos prontos de anamnese

> **Rascunho para revisão da Brunna Emanuelly (CRO-PB 11782).** Nada aqui foi validado pela
> clínica. As perguntas coletam informação; não são diagnóstico, não são indicação de
> procedimento e não decidem se um tratamento pode ou não ser feito. Ajuste ao seu protocolo
> antes de usar com pacientes. Enquanto não houver revisão, os dois modelos ficam
> **provisórios**.

Data do rascunho: 2026-12-07. Os modelos prontos vêm fixos no sistema; a Brunna pode usá-los
como estão ou duplicar e editar.

## Como ler

- Tipos: `SIM_NAO`, `SIM_NAO_DETALHE`, `TEXTO_CURTO`, `TEXTO_LONGO`, `ESCOLHA_UNICA`,
  `MULTIPLA_ESCOLHA`.
- Em `SIM_NAO_DETALHE`, o campo de detalhe aparece quando a resposta é "Sim"; a coluna mostra o rótulo dele.
- Nas perguntas de múltipla escolha de condições de saúde, a opção "Nenhuma" existe para
  que a resposta seja sempre explícita.
- A pergunta sobre gestação e amamentação tem "Não se aplica" para não pressupor nada sobre o paciente.
- A linha de assinatura, a data e o nome do paciente são do layout de impressão, não são perguntas.
- Nenhuma pergunta pede CPF, endereço ou outro dado que não sirva ao atendimento.

## Aviso de privacidade para o formulário do painel

> Estas respostas são informações de saúde. Ficam guardadas com acesso restrito e são usadas só para o atendimento.

(113 caracteres.)

---

## Modelo 1: Odontologia (`odontologia`)

20 perguntas.

| # | Pergunta | Tipo | Opções ou rótulo do detalhe | Obrigatória |
|---|----------|------|-----------------------------|-------------|
| 1 | Está em tratamento médico no momento? | SIM_NAO_DETALHE | Detalhe: "Qual tratamento?" | Sim |
| 2 | Você tem ou já teve alguma destas condições? | MULTIPLA_ESCOLHA | Diabetes; Pressão alta; Problema no coração; Problema no fígado; Problema nos rins; Problema na tireoide; Problema de coagulação ou sangramento fácil; Outra; Nenhuma | Sim |
| 3 | Se marcou "Outra", qual condição? | TEXTO_CURTO | (sem opções) | Não |
| 4 | Usa algum medicamento, inclusive de uso contínuo? | SIM_NAO_DETALHE | Detalhe: "Quais?" | Sim |
| 5 | Usa medicamento para afinar o sangue ou para os ossos (osteoporose)? | SIM_NAO_DETALHE | Detalhe: "Qual?" | Sim |
| 6 | Tem alergia a medicamento, anestésico, látex ou outro material? | SIM_NAO_DETALHE | Detalhe: "A quê?" | Sim |
| 7 | Já teve reação ou desmaio ao receber anestesia em tratamento odontológico? | SIM_NAO_DETALHE | Detalhe: "O que aconteceu?" | Sim |
| 8 | Está grávida ou amamentando? | MULTIPLA_ESCOLHA | Grávida; Amamentando; Não se aplica | Sim |
| 9 | Já fez alguma cirurgia? | SIM_NAO_DETALHE | Detalhe: "Qual e quando?" | Sim |
| 10 | Já teve sangramento excessivo ou demora para cicatrizar depois de cirurgia ou extração de dente? | SIM_NAO_DETALHE | Detalhe: "O que aconteceu?" | Sim |
| 11 | Sente dor nos dentes, na gengiva ou na mandíbula? | SIM_NAO_DETALHE | Detalhe: "Onde e desde quando?" | Sim |
| 12 | Sua gengiva sangra ao escovar os dentes ou passar fio dental? | ESCOLHA_UNICA | Nunca; Às vezes; Com frequência; Não sei | Sim |
| 13 | Sente sensibilidade a frio, calor ou doce? | SIM_NAO_DETALHE | Detalhe: "Em quais situações?" | Não |
| 14 | Costuma ranger ou apertar os dentes, ou acorda com dor no rosto? | ESCOLHA_UNICA | Não; Sim, ao dormir; Sim, durante o dia; Sim, nos dois momentos; Não sei | Não |
| 15 | Já fez algum tratamento estético nos dentes, como clareamento ou facetas? | SIM_NAO_DETALHE | Detalhe: "Qual e quando?" | Não |
| 16 | Quantas vezes por dia você escova os dentes? | ESCOLHA_UNICA | Menos de 1 vez; 1 vez; 2 vezes; 3 vezes ou mais | Não |
| 17 | Você fuma (cigarro comum, eletrônico ou outro)? | ESCOLHA_UNICA | Não fumo; Fumo; Já fumei e parei | Sim |
| 18 | Qual é o principal motivo da sua consulta? | TEXTO_LONGO | (sem opções) | Sim |
| 19 | O que você espera do tratamento? | TEXTO_LONGO | (sem opções) | Não |
| 20 | Há mais alguma informação sobre sua saúde que gostaria de nos contar? | TEXTO_LONGO | (sem opções) | Não |

---

## Modelo 2: Harmonização facial (`harmonizacao-facial`)

18 perguntas.

| # | Pergunta | Tipo | Opções ou rótulo do detalhe | Obrigatória |
|---|----------|------|-----------------------------|-------------|
| 1 | Está em tratamento médico no momento? | SIM_NAO_DETALHE | Detalhe: "Qual tratamento?" | Sim |
| 2 | Você tem ou já teve alguma destas condições? | MULTIPLA_ESCOLHA | Diabetes; Pressão alta; Problema no coração; Problema no fígado ou nos rins; Problema na tireoide; Doença autoimune (como lúpus ou artrite reumatoide); Doença dos nervos ou dos músculos (como miastenia); Problema de coagulação ou sangramento fácil; Herpes labial frequente; Outra; Nenhuma | Sim |
| 3 | Se marcou "Outra", qual condição? | TEXTO_CURTO | (sem opções) | Não |
| 4 | Usa algum medicamento, inclusive de uso contínuo? | SIM_NAO_DETALHE | Detalhe: "Quais?" | Sim |
| 5 | Usa com frequência aspirina, anti-inflamatório ou medicamento para afinar o sangue? | SIM_NAO_DETALHE | Detalhe: "Qual?" | Sim |
| 6 | Tem alergia a medicamento, anestésico, látex ou outra substância? | SIM_NAO_DETALHE | Detalhe: "A quê?" | Sim |
| 7 | Já teve alguma reação a procedimento estético ou a produto aplicado no rosto? | SIM_NAO_DETALHE | Detalhe: "O que aconteceu?" | Sim |
| 8 | Está grávida ou amamentando? | MULTIPLA_ESCOLHA | Grávida; Amamentando; Não se aplica | Sim |
| 9 | Tem tendência a cicatriz elevada (queloide) ou demora para cicatrizar? | SIM_NAO_DETALHE | Detalhe: "O que aconteceu?" | Sim |
| 10 | Há hoje alguma ferida, infecção ou lesão na pele do rosto, como acne inflamada ou herpes? | SIM_NAO_DETALHE | Detalhe: "Onde?" | Sim |
| 11 | Já fez procedimento estético no rosto, como botox, preenchimento, bioestimulador ou fios? | SIM_NAO_DETALHE | Detalhe: "Quais, quando e onde?" | Sim |
| 12 | Já fez cirurgia plástica no rosto ou no nariz? | SIM_NAO_DETALHE | Detalhe: "Qual e quando?" | Sim |
| 13 | Você fuma (cigarro comum, eletrônico ou outro)? | ESCOLHA_UNICA | Não fumo; Fumo; Já fumei e parei | Sim |
| 14 | Usa protetor solar no rosto? | ESCOLHA_UNICA | Todos os dias; Às vezes; Raramente ou nunca | Não |
| 15 | Quais regiões do rosto você gostaria de tratar? | MULTIPLA_ESCOLHA | Testa; Entre as sobrancelhas; Ao redor dos olhos; Nariz; Bochechas; Sulcos ao lado do nariz e da boca (bigode chinês); Lábios; Queixo; Contorno do rosto e mandíbula; Ainda não sei | Sim |
| 16 | O que mais incomoda você hoje no seu rosto ou no seu sorriso? | TEXTO_LONGO | (sem opções) | Sim |
| 17 | O que você espera do tratamento? | TEXTO_LONGO | (sem opções) | Não |
| 18 | Há mais alguma informação sobre sua saúde que gostaria de nos contar? | TEXTO_LONGO | (sem opções) | Não |

---

## Pontos para a Brunna revisar com atenção

1. **Listas de condições** (pergunta 2 dos dois modelos): são perguntas de triagem usuais, escolhidas
   por mim sem validação clínica. Inclua, retire ou troque o que o seu protocolo exige.
2. **Medicamentos que afinam o sangue ou agem nos ossos** (odontologia, 5) e **anti-inflamatórios**
   (harmonização, 5): só perguntam; o sistema não conclui nada a partir da resposta.
3. **Gestação e amamentação:** confirme se quer perguntar a todos os pacientes, como está
   ("Não se aplica" cobre quem não se enquadra).
4. **Obrigatoriedade:** marquei como obrigatórias as perguntas de saúde e de alergia, e como
   opcionais as de hábito leve e de expectativa. Ajuste ao seu fluxo.
5. **Harmonização, pergunta 15:** a lista de regiões usa o nome dos procedimentos que o site já cita.
   Revise a nomenclatura.
6. **Dados de saúde são sensíveis (LGPD):** o texto de privacidade acima e a base legal do
   tratamento dessas respostas precisam entrar na Política de Privacidade revisada por
   profissional qualificado. Prazo de guarda da ficha: pendente de definição da clínica.
7. **Pendente da clínica:** dados do cabeçalho de impressão (nome da clínica, CRO e demais
   identificações a constar) e se a ficha impressa terá termo de ciência além da assinatura.

---

## JSON para o seed do backend

Idêntico à lista acima. Para tipos diferentes de `SIM_NAO_DETALHE`, `detailLabel` é `null`; para
tipos sem opções, `options` é `[]`.

```json
{
  "templates": [
    {
      "key": "odontologia",
      "title": "Odontologia",
      "questions": [
        { "label": "Está em tratamento médico no momento?", "type": "SIM_NAO_DETALHE", "detailLabel": "Qual tratamento?", "options": [], "required": true },
        { "label": "Você tem ou já teve alguma destas condições?", "type": "MULTIPLA_ESCOLHA", "detailLabel": null, "options": ["Diabetes", "Pressão alta", "Problema no coração", "Problema no fígado", "Problema nos rins", "Problema na tireoide", "Problema de coagulação ou sangramento fácil", "Outra", "Nenhuma"], "required": true },
        { "label": "Se marcou \"Outra\", qual condição?", "type": "TEXTO_CURTO", "detailLabel": null, "options": [], "required": false },
        { "label": "Usa algum medicamento, inclusive de uso contínuo?", "type": "SIM_NAO_DETALHE", "detailLabel": "Quais?", "options": [], "required": true },
        { "label": "Usa medicamento para afinar o sangue ou para os ossos (osteoporose)?", "type": "SIM_NAO_DETALHE", "detailLabel": "Qual?", "options": [], "required": true },
        { "label": "Tem alergia a medicamento, anestésico, látex ou outro material?", "type": "SIM_NAO_DETALHE", "detailLabel": "A quê?", "options": [], "required": true },
        { "label": "Já teve reação ou desmaio ao receber anestesia em tratamento odontológico?", "type": "SIM_NAO_DETALHE", "detailLabel": "O que aconteceu?", "options": [], "required": true },
        { "label": "Está grávida ou amamentando?", "type": "MULTIPLA_ESCOLHA", "detailLabel": null, "options": ["Grávida", "Amamentando", "Não se aplica"], "required": true },
        { "label": "Já fez alguma cirurgia?", "type": "SIM_NAO_DETALHE", "detailLabel": "Qual e quando?", "options": [], "required": true },
        { "label": "Já teve sangramento excessivo ou demora para cicatrizar depois de cirurgia ou extração de dente?", "type": "SIM_NAO_DETALHE", "detailLabel": "O que aconteceu?", "options": [], "required": true },
        { "label": "Sente dor nos dentes, na gengiva ou na mandíbula?", "type": "SIM_NAO_DETALHE", "detailLabel": "Onde e desde quando?", "options": [], "required": true },
        { "label": "Sua gengiva sangra ao escovar os dentes ou passar fio dental?", "type": "ESCOLHA_UNICA", "detailLabel": null, "options": ["Nunca", "Às vezes", "Com frequência", "Não sei"], "required": true },
        { "label": "Sente sensibilidade a frio, calor ou doce?", "type": "SIM_NAO_DETALHE", "detailLabel": "Em quais situações?", "options": [], "required": false },
        { "label": "Costuma ranger ou apertar os dentes, ou acorda com dor no rosto?", "type": "ESCOLHA_UNICA", "detailLabel": null, "options": ["Não", "Sim, ao dormir", "Sim, durante o dia", "Sim, nos dois momentos", "Não sei"], "required": false },
        { "label": "Já fez algum tratamento estético nos dentes, como clareamento ou facetas?", "type": "SIM_NAO_DETALHE", "detailLabel": "Qual e quando?", "options": [], "required": false },
        { "label": "Quantas vezes por dia você escova os dentes?", "type": "ESCOLHA_UNICA", "detailLabel": null, "options": ["Menos de 1 vez", "1 vez", "2 vezes", "3 vezes ou mais"], "required": false },
        { "label": "Você fuma (cigarro comum, eletrônico ou outro)?", "type": "ESCOLHA_UNICA", "detailLabel": null, "options": ["Não fumo", "Fumo", "Já fumei e parei"], "required": true },
        { "label": "Qual é o principal motivo da sua consulta?", "type": "TEXTO_LONGO", "detailLabel": null, "options": [], "required": true },
        { "label": "O que você espera do tratamento?", "type": "TEXTO_LONGO", "detailLabel": null, "options": [], "required": false },
        { "label": "Há mais alguma informação sobre sua saúde que gostaria de nos contar?", "type": "TEXTO_LONGO", "detailLabel": null, "options": [], "required": false }
      ]
    },
    {
      "key": "harmonizacao-facial",
      "title": "Harmonização facial",
      "questions": [
        { "label": "Está em tratamento médico no momento?", "type": "SIM_NAO_DETALHE", "detailLabel": "Qual tratamento?", "options": [], "required": true },
        { "label": "Você tem ou já teve alguma destas condições?", "type": "MULTIPLA_ESCOLHA", "detailLabel": null, "options": ["Diabetes", "Pressão alta", "Problema no coração", "Problema no fígado ou nos rins", "Problema na tireoide", "Doença autoimune (como lúpus ou artrite reumatoide)", "Doença dos nervos ou dos músculos (como miastenia)", "Problema de coagulação ou sangramento fácil", "Herpes labial frequente", "Outra", "Nenhuma"], "required": true },
        { "label": "Se marcou \"Outra\", qual condição?", "type": "TEXTO_CURTO", "detailLabel": null, "options": [], "required": false },
        { "label": "Usa algum medicamento, inclusive de uso contínuo?", "type": "SIM_NAO_DETALHE", "detailLabel": "Quais?", "options": [], "required": true },
        { "label": "Usa com frequência aspirina, anti-inflamatório ou medicamento para afinar o sangue?", "type": "SIM_NAO_DETALHE", "detailLabel": "Qual?", "options": [], "required": true },
        { "label": "Tem alergia a medicamento, anestésico, látex ou outra substância?", "type": "SIM_NAO_DETALHE", "detailLabel": "A quê?", "options": [], "required": true },
        { "label": "Já teve alguma reação a procedimento estético ou a produto aplicado no rosto?", "type": "SIM_NAO_DETALHE", "detailLabel": "O que aconteceu?", "options": [], "required": true },
        { "label": "Está grávida ou amamentando?", "type": "MULTIPLA_ESCOLHA", "detailLabel": null, "options": ["Grávida", "Amamentando", "Não se aplica"], "required": true },
        { "label": "Tem tendência a cicatriz elevada (queloide) ou demora para cicatrizar?", "type": "SIM_NAO_DETALHE", "detailLabel": "O que aconteceu?", "options": [], "required": true },
        { "label": "Há hoje alguma ferida, infecção ou lesão na pele do rosto, como acne inflamada ou herpes?", "type": "SIM_NAO_DETALHE", "detailLabel": "Onde?", "options": [], "required": true },
        { "label": "Já fez procedimento estético no rosto, como botox, preenchimento, bioestimulador ou fios?", "type": "SIM_NAO_DETALHE", "detailLabel": "Quais, quando e onde?", "options": [], "required": true },
        { "label": "Já fez cirurgia plástica no rosto ou no nariz?", "type": "SIM_NAO_DETALHE", "detailLabel": "Qual e quando?", "options": [], "required": true },
        { "label": "Você fuma (cigarro comum, eletrônico ou outro)?", "type": "ESCOLHA_UNICA", "detailLabel": null, "options": ["Não fumo", "Fumo", "Já fumei e parei"], "required": true },
        { "label": "Usa protetor solar no rosto?", "type": "ESCOLHA_UNICA", "detailLabel": null, "options": ["Todos os dias", "Às vezes", "Raramente ou nunca"], "required": false },
        { "label": "Quais regiões do rosto você gostaria de tratar?", "type": "MULTIPLA_ESCOLHA", "detailLabel": null, "options": ["Testa", "Entre as sobrancelhas", "Ao redor dos olhos", "Nariz", "Bochechas", "Sulcos ao lado do nariz e da boca (bigode chinês)", "Lábios", "Queixo", "Contorno do rosto e mandíbula", "Ainda não sei"], "required": true },
        { "label": "O que mais incomoda você hoje no seu rosto ou no seu sorriso?", "type": "TEXTO_LONGO", "detailLabel": null, "options": [], "required": true },
        { "label": "O que você espera do tratamento?", "type": "TEXTO_LONGO", "detailLabel": null, "options": [], "required": false },
        { "label": "Há mais alguma informação sobre sua saúde que gostaria de nos contar?", "type": "TEXTO_LONGO", "detailLabel": null, "options": [], "required": false }
      ]
    }
  ]
}
```
