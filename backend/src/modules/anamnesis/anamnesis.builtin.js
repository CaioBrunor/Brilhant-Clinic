// Modelos prontos de anamnese (seed). Texto: docs/anamnese-modelos.md (rascunho para revisao da Brunna;
// ate ela marcar "Revisei" os modelos ficam PROVISORIOS). Aqui o JSON do documento e as marcas de
// formulario de docs/painel-administrativo.md, 17.5: a pergunta 3 aparece so se "Outra" foi marcada
// na 2, e "Nenhuma", "Nao se aplica" e "Ainda nao sei" sao opcoes exclusivas. Sem logica clinica.
// Puro (sem banco nem ambiente): o seed e os testes importam daqui.

const RAW = [
  {
    "key": "odontologia",
    "title": "Odontologia",
    "questions": [
      {
        "label": "Está em tratamento médico no momento?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "Qual tratamento?",
        "options": [],
        "required": true
      },
      {
        "label": "Você tem ou já teve alguma destas condições?",
        "type": "MULTIPLA_ESCOLHA",
        "detailLabel": null,
        "options": [
          "Diabetes",
          "Pressão alta",
          "Problema no coração",
          "Problema no fígado",
          "Problema nos rins",
          "Problema na tireoide",
          "Problema de coagulação ou sangramento fácil",
          "Outra",
          "Nenhuma"
        ],
        "required": true
      },
      {
        "label": "Se marcou \"Outra\", qual condição?",
        "type": "TEXTO_CURTO",
        "detailLabel": null,
        "options": [],
        "required": false
      },
      {
        "label": "Usa algum medicamento, inclusive de uso contínuo?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "Quais?",
        "options": [],
        "required": true
      },
      {
        "label": "Usa medicamento para afinar o sangue ou para os ossos (osteoporose)?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "Qual?",
        "options": [],
        "required": true
      },
      {
        "label": "Tem alergia a medicamento, anestésico, látex ou outro material?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "A quê?",
        "options": [],
        "required": true
      },
      {
        "label": "Já teve reação ou desmaio ao receber anestesia em tratamento odontológico?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "O que aconteceu?",
        "options": [],
        "required": true
      },
      {
        "label": "Está grávida ou amamentando?",
        "type": "MULTIPLA_ESCOLHA",
        "detailLabel": null,
        "options": [
          "Grávida",
          "Amamentando",
          "Não se aplica"
        ],
        "required": true
      },
      {
        "label": "Já fez alguma cirurgia?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "Qual e quando?",
        "options": [],
        "required": true
      },
      {
        "label": "Já teve sangramento excessivo ou demora para cicatrizar depois de cirurgia ou extração de dente?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "O que aconteceu?",
        "options": [],
        "required": true
      },
      {
        "label": "Sente dor nos dentes, na gengiva ou na mandíbula?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "Onde e desde quando?",
        "options": [],
        "required": true
      },
      {
        "label": "Sua gengiva sangra ao escovar os dentes ou passar fio dental?",
        "type": "ESCOLHA_UNICA",
        "detailLabel": null,
        "options": [
          "Nunca",
          "Às vezes",
          "Com frequência",
          "Não sei"
        ],
        "required": true
      },
      {
        "label": "Sente sensibilidade a frio, calor ou doce?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "Em quais situações?",
        "options": [],
        "required": false
      },
      {
        "label": "Costuma ranger ou apertar os dentes, ou acorda com dor no rosto?",
        "type": "ESCOLHA_UNICA",
        "detailLabel": null,
        "options": [
          "Não",
          "Sim, ao dormir",
          "Sim, durante o dia",
          "Sim, nos dois momentos",
          "Não sei"
        ],
        "required": false
      },
      {
        "label": "Já fez algum tratamento estético nos dentes, como clareamento ou facetas?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "Qual e quando?",
        "options": [],
        "required": false
      },
      {
        "label": "Quantas vezes por dia você escova os dentes?",
        "type": "ESCOLHA_UNICA",
        "detailLabel": null,
        "options": [
          "Menos de 1 vez",
          "1 vez",
          "2 vezes",
          "3 vezes ou mais"
        ],
        "required": false
      },
      {
        "label": "Você fuma (cigarro comum, eletrônico ou outro)?",
        "type": "ESCOLHA_UNICA",
        "detailLabel": null,
        "options": [
          "Não fumo",
          "Fumo",
          "Já fumei e parei"
        ],
        "required": true
      },
      {
        "label": "Qual é o principal motivo da sua consulta?",
        "type": "TEXTO_LONGO",
        "detailLabel": null,
        "options": [],
        "required": true
      },
      {
        "label": "O que você espera do tratamento?",
        "type": "TEXTO_LONGO",
        "detailLabel": null,
        "options": [],
        "required": false
      },
      {
        "label": "Há mais alguma informação sobre sua saúde que gostaria de nos contar?",
        "type": "TEXTO_LONGO",
        "detailLabel": null,
        "options": [],
        "required": false
      }
    ]
  },
  {
    "key": "harmonizacao-facial",
    "title": "Harmonização facial",
    "questions": [
      {
        "label": "Está em tratamento médico no momento?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "Qual tratamento?",
        "options": [],
        "required": true
      },
      {
        "label": "Você tem ou já teve alguma destas condições?",
        "type": "MULTIPLA_ESCOLHA",
        "detailLabel": null,
        "options": [
          "Diabetes",
          "Pressão alta",
          "Problema no coração",
          "Problema no fígado ou nos rins",
          "Problema na tireoide",
          "Doença autoimune (como lúpus ou artrite reumatoide)",
          "Doença dos nervos ou dos músculos (como miastenia)",
          "Problema de coagulação ou sangramento fácil",
          "Herpes labial frequente",
          "Outra",
          "Nenhuma"
        ],
        "required": true
      },
      {
        "label": "Se marcou \"Outra\", qual condição?",
        "type": "TEXTO_CURTO",
        "detailLabel": null,
        "options": [],
        "required": false
      },
      {
        "label": "Usa algum medicamento, inclusive de uso contínuo?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "Quais?",
        "options": [],
        "required": true
      },
      {
        "label": "Usa com frequência aspirina, anti-inflamatório ou medicamento para afinar o sangue?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "Qual?",
        "options": [],
        "required": true
      },
      {
        "label": "Tem alergia a medicamento, anestésico, látex ou outra substância?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "A quê?",
        "options": [],
        "required": true
      },
      {
        "label": "Já teve alguma reação a procedimento estético ou a produto aplicado no rosto?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "O que aconteceu?",
        "options": [],
        "required": true
      },
      {
        "label": "Está grávida ou amamentando?",
        "type": "MULTIPLA_ESCOLHA",
        "detailLabel": null,
        "options": [
          "Grávida",
          "Amamentando",
          "Não se aplica"
        ],
        "required": true
      },
      {
        "label": "Tem tendência a cicatriz elevada (queloide) ou demora para cicatrizar?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "O que aconteceu?",
        "options": [],
        "required": true
      },
      {
        "label": "Há hoje alguma ferida, infecção ou lesão na pele do rosto, como acne inflamada ou herpes?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "Onde?",
        "options": [],
        "required": true
      },
      {
        "label": "Já fez procedimento estético no rosto, como botox, preenchimento, bioestimulador ou fios?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "Quais, quando e onde?",
        "options": [],
        "required": true
      },
      {
        "label": "Já fez cirurgia plástica no rosto ou no nariz?",
        "type": "SIM_NAO_DETALHE",
        "detailLabel": "Qual e quando?",
        "options": [],
        "required": true
      },
      {
        "label": "Você fuma (cigarro comum, eletrônico ou outro)?",
        "type": "ESCOLHA_UNICA",
        "detailLabel": null,
        "options": [
          "Não fumo",
          "Fumo",
          "Já fumei e parei"
        ],
        "required": true
      },
      {
        "label": "Usa protetor solar no rosto?",
        "type": "ESCOLHA_UNICA",
        "detailLabel": null,
        "options": [
          "Todos os dias",
          "Às vezes",
          "Raramente ou nunca"
        ],
        "required": false
      },
      {
        "label": "Quais regiões do rosto você gostaria de tratar?",
        "type": "MULTIPLA_ESCOLHA",
        "detailLabel": null,
        "options": [
          "Testa",
          "Entre as sobrancelhas",
          "Ao redor dos olhos",
          "Nariz",
          "Bochechas",
          "Sulcos ao lado do nariz e da boca (bigode chinês)",
          "Lábios",
          "Queixo",
          "Contorno do rosto e mandíbula",
          "Ainda não sei"
        ],
        "required": true
      },
      {
        "label": "O que mais incomoda você hoje no seu rosto ou no seu sorriso?",
        "type": "TEXTO_LONGO",
        "detailLabel": null,
        "options": [],
        "required": true
      },
      {
        "label": "O que você espera do tratamento?",
        "type": "TEXTO_LONGO",
        "detailLabel": null,
        "options": [],
        "required": false
      },
      {
        "label": "Há mais alguma informação sobre sua saúde que gostaria de nos contar?",
        "type": "TEXTO_LONGO",
        "detailLabel": null,
        "options": [],
        "required": false
      }
    ]
  }
];

// Opcoes que excluem as outras (so em MULTIPLA_ESCOLHA), por modelo e posicao (base 1) da pergunta.
const EXCLUSIVE = {
  odontologia: { 2: ["Nenhuma"], 8: ["Não se aplica"] },
  "harmonizacao-facial": { 2: ["Nenhuma"], 8: ["Não se aplica"], 15: ["Ainda não sei"] },
};

// Pergunta 3 depende da opcao "Outra" da pergunta 2, nos dois modelos.
const CONDITIONAL_ON_OTHER = { position: 3, sourcePosition: 2, option: "Outra" };

function toQuestions(template) {
  const exclusive = EXCLUSIVE[template.key] ?? {};
  return template.questions.map((question, index) => {
    const position = index + 1;
    const marked = exclusive[position] ?? [];
    const options = question.options.map((label) => ({ label, exclusive: marked.includes(label) }));

    let showWhen = null;
    if (position === CONDITIONAL_ON_OTHER.position) {
      const source = template.questions[CONDITIONAL_ON_OTHER.sourcePosition - 1];
      showWhen = { optionIndex: source.options.indexOf(CONDITIONAL_ON_OTHER.option) };
    }
    return {
      label: question.label,
      type: question.type,
      detailLabel: question.detailLabel ?? null,
      required: question.required,
      options,
      showWhen,
    };
  });
}

export const BUILTIN_TEMPLATES = Object.freeze(
  RAW.map((template) => Object.freeze({ builtinKey: template.key, title: template.title, questions: toQuestions(template) })),
);
