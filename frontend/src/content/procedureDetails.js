/*
 * Conteúdo da página de cada procedimento (`/procedimentos/<slug>`).
 *
 * Textos PROVISÓRIOS: descrição geral e educativa, sem indicação clínica, preço, prazo,
 * número de sessões, garantia ou promessa de resultado. Precisam de revisão da clínica (e,
 * por serem publicidade em saúde, de conferência com o Código de Ética Odontológica e as
 * normas do CFO) antes da publicação. Onde a técnica pode variar, o texto diz "conforme o
 * caso" ou "definido na avaliação"; nada aqui afirma equipamento, marca ou material da clínica.
 * Em "Facetas", "em geral de cerâmica" também fica para a clínica conferir.
 *
 * Cada item tem dois campos:
 * - `summary`: um parágrafo curto (3 a 5 frases, de 50 a 80 palavras) que diz o que é o
 *   procedimento, para que serve em termos gerais e como é feito.
 * - `steps`: o passo a passo resumido, com exatamente 4 etapas `{ title, text }`, mostradas em
 *   quadros estreitos, numerados e ligados por setas, embaixo do resumo. A primeira etapa é
 *   sempre "Avaliação". Limites, porque o quadro é estreito: `title` com 1 ou 2 palavras, até
 *   14 caracteres no total e nenhuma palavra com mais de 12 letras; `text` com um fragmento de
 *   frase, de 4 a 7 palavras, até 40 caracteres e nenhuma palavra com mais de 12 letras,
 *   começando por substantivo e sem ponto final. Só descreve o caminho em linhas gerais, sem
 *   técnica, duração, número de sessões, material ou resultado.
 *
 * Os slugs e os nomes ficam em procedures.js; as descrições curtas de lá valem para os cards.
 * A imagem de cada procedimento (procedures.js) será trocada no futuro; foto real de paciente só
 * com autorização escrita e fora do cache da PWA (pasta `public/images/resultados/`).
 */
export const procedureDetails = {
  'design-de-sorriso': {
    summary:
      'O design de sorriso é um planejamento digital, feito antes de qualquer procedimento. O profissional analisa a forma, o tamanho e a posição dos dentes junto com o rosto, os lábios e as gengivas. Essa análise vira um desenho que você vê e discute com ele. Assim, você conhece as possibilidades antes de decidir, e a avaliação define se algum tratamento é indicado.',
    steps: [
      { title: 'Avaliação', text: 'Conversa sobre o que você deseja' },
      { title: 'Planejamento', text: 'Análise digital dos dentes e do rosto' },
      { title: 'Apresentação', text: 'Desenho do plano discutido com você' },
      { title: 'Decisão', text: 'Escolha conjunta, se houver indicação' },
    ],
  },

  facetas: {
    summary:
      'Facetas são lâminas finas, em geral de cerâmica, aplicadas sobre a face frontal dos dentes, a parte que aparece quando você sorri. Elas podem mudar a forma e a cor do sorriso. Cada faceta é planejada para um dente, em relação ao rosto e ao conjunto do sorriso. Conforme o caso, o profissional prepara os dentes, fixa as facetas e confere o encaixe. A avaliação define o material e se as facetas são uma opção para você.',
    steps: [
      { title: 'Avaliação', text: 'Análise dos dentes e do sorriso' },
      { title: 'Planejamento', text: 'Forma e cor planejadas para cada faceta' },
      { title: 'Aplicação', text: 'Preparo, se preciso, e fixação' },
      { title: 'Ajustes', text: 'Conferência do encaixe e orientações' },
    ],
  },

  'facetas-em-resina': {
    summary:
      'A faceta em resina é feita com resina composta, um material moldável, disponível em diferentes tons. Conforme o caso, o profissional prepara a superfície do dente e modela a resina direto sobre ele, na forma planejada. No fim, faz o acabamento e confere a mordida, ou seja, como os dentes se encontram ao fechar a boca. A avaliação define se essa opção é indicada para você e em quais dentes.',
    steps: [
      { title: 'Avaliação', text: 'Análise dos dentes e do sorriso' },
      { title: 'Planejamento', text: 'Plano da forma e escolha do tom' },
      { title: 'Modelagem', text: 'Resina modelada sobre o dente' },
      { title: 'Finalização', text: 'Acabamento e conferência da mordida' },
    ],
  },

  'clareamento-dental': {
    summary:
      'O clareamento dental busca clarear a cor dos dentes com produtos específicos, usados sob supervisão do profissional. Esses produtos atuam sobre os pigmentos, as substâncias que dão cor e manchas ao dente. Antes, o profissional avalia a saúde dos dentes e das gengivas para saber se o clareamento é uma opção. Conforme o caso, ele define o produto e a forma de aplicação, e depois acompanha a resposta dos dentes.',
    steps: [
      { title: 'Avaliação', text: 'Análise da saúde de dentes e gengivas' },
      { title: 'Planejamento', text: 'Escolha do produto e da aplicação' },
      { title: 'Aplicação', text: 'Uso do produto sob supervisão' },
      { title: 'Cuidados', text: 'Observação da resposta e orientações' },
    ],
  },

  botox: {
    summary:
      'Botox é como muitas pessoas chamam a toxina botulínica, uma proteína de origem biológica usada em medicina e em estética. Aplicada em pontos específicos do rosto, ela diminui a intensidade da contração dos músculos tratados. Em geral, o objetivo é suavizar linhas de expressão, as marcas que a contração repetida de alguns músculos forma na pele. Na avaliação, o profissional habilitado pergunta sobre a sua saúde e define se o procedimento é indicado, onde e quanto aplicar.',
    steps: [
      { title: 'Avaliação', text: 'Conversa sobre sua saúde e objetivos' },
      { title: 'Planejamento', text: 'Definição de onde e quanto aplicar' },
      { title: 'Aplicação', text: 'Toxina aplicada em pontos do rosto' },
      { title: 'Orientações', text: 'Cuidados a seguir após o procedimento' },
    ],
  },

  'bioestimulador-de-colageno': {
    summary:
      'Colágeno é uma proteína que ajuda a dar sustentação e firmeza à pele. O corpo produz colágeno continuamente, e essa produção costuma diminuir com o passar dos anos. O bioestimulador é uma substância aplicada para estimular a própria pele a produzir mais colágeno. Na avaliação, o profissional habilitado define se o procedimento é indicado, qual substância usar e em quais regiões aplicar.',
    steps: [
      { title: 'Avaliação', text: 'Conversa sobre sua saúde e objetivos' },
      { title: 'Planejamento', text: 'Escolha da substância e das regiões' },
      { title: 'Aplicação', text: 'Substância aplicada nas regiões' },
      { title: 'Orientações', text: 'Cuidados a seguir após o procedimento' },
    ],
  },

  rinomodelacao: {
    summary:
      'A rinomodelação busca remodelar o contorno do nariz sem cirurgia, com a aplicação de um preenchedor. O preenchedor é uma substância usada para preencher e dar forma a contornos do rosto. Ele é aplicado em pontos específicos do nariz, escolhidos conforme o caso. Na avaliação, o profissional habilitado analisa o nariz junto com o rosto e define se o procedimento é indicado.',
    steps: [
      { title: 'Avaliação', text: 'Análise do nariz junto com o rosto' },
      { title: 'Planejamento', text: 'Definição dos pontos do nariz a tratar' },
      { title: 'Aplicação', text: 'Preenchedor aplicado nesses pontos' },
      { title: 'Orientações', text: 'Cuidados a seguir após o procedimento' },
    ],
  },

  'bigode-chines': {
    summary:
      'Bigode chinês é o nome popular do sulco que desce das laterais do nariz até os cantos da boca. Ele pode ser mais ou menos evidente em cada pessoa, conforme o rosto, a pele e a idade. O tratamento faz parte da harmonização facial, que olha para o rosto como um conjunto. Na avaliação, o profissional habilitado define se há indicação e escolhe a abordagem conforme o seu caso.',
    steps: [
      { title: 'Avaliação', text: 'Conversa e análise do rosto' },
      { title: 'Planejamento', text: 'Escolha da abordagem para o seu caso' },
      { title: 'Realização', text: 'Tratamento com a abordagem escolhida' },
      { title: 'Orientações', text: 'Cuidados a seguir após o procedimento' },
    ],
  },
}
