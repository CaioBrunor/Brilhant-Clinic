/*
 * Textos dos Indicadores (docs/painel-administrativo.md, 6.2; docs/design-painel-administrativo.md,
 * 6.11 e 7.8). Cada indicador é um número grande e uma frase curta, em português simples, que diz o
 * que o número significa e de onde veio, com os números da conta. Sigla só entre parênteses, depois
 * do nome em português. Nunca um zero inventado: sem base, o número é "—" e a frase diz por quê.
 * Sem seta, sem cor de "bom" ou "ruim", sem gráfico.
 */
const plural = (count, singular, pluralForm) => `${count} ${count === 1 ? singular : pluralForm}`

export const indicatorsContent = {
  pageTitle: 'Indicadores',
  loadingGroup: (group) => `Carregando os indicadores: ${group}`,
  retry: 'Tentar novamente',
  groups: { financial: 'Financeiros', operational: 'Operacionais', commercial: 'Comerciais' },
  failed: {
    financial: 'Não foi possível carregar os indicadores financeiros.',
    operational: 'Não foi possível carregar os indicadores.',
  },
  commercialNote: 'Contam só as consultas registradas no sistema.',
  noData: 'Sem dado',
  previous: (monthName, text) => `Em ${monthName}: ${text}`,
  showAll: (count) => `Mostrar todos (${count})`,
  showFewer: 'Mostrar menos',
  cards: {
    revenue: {
      title: 'Receita',
      phrase: 'Tudo o que entrou no mês: consultas e outros ganhos lançados.',
      missing: (count) =>
        `${plural(count, 'consulta realizada ainda sem valor', 'consultas realizadas ainda sem valor')}: a receita pode estar incompleta.`,
    },
    expenses: {
      title: 'Gastos',
      phrase: 'Tudo o que saiu no mês, pelos gastos lançados.',
      none: 'Sem gastos lançados no mês.',
      fixed: 'Gastos fixos',
      variable: 'Gastos variáveis',
    },
    profit: {
      title: 'Lucro',
      phrase: 'Receita menos gastos.',
      loss: 'Prejuízo: os gastos passaram da receita.',
    },
    roi: {
      title: 'Retorno sobre os gastos (ROI)',
      phrase: (perReal) => `Para cada R$ 1 gasto no mês, sobraram ${perReal} de lucro (lucro ÷ gastos).`,
      loss: (perReal) => `Para cada R$ 1 gasto no mês, o resultado foi de ${perReal} (prejuízo).`,
      none: 'Sem gastos lançados no mês.',
      fixed: 'Gastos fixos',
      variable: 'Gastos variáveis',
    },
    attendances: {
      title: 'Atendimentos realizados',
      phrase: 'Consultas marcadas como realizadas no mês.',
    },
    absenteeism: {
      title: 'Faltas (absenteísmo)',
      phrase: (noShow, expected) =>
        `${plural(noShow, 'falta', 'faltas')} em ${plural(expected, 'consulta', 'consultas')} que ${expected === 1 ? 'deveria' : 'deveriam'} ter acontecido.`,
      withoutOutcome: (count) =>
        `${plural(count, 'consulta ainda sem resultado não entra', 'consultas ainda sem resultado não entram')} na conta.`,
      none: 'Nenhuma consulta com resultado no mês.',
    },
    cancellations: {
      title: 'Cancelamentos',
      phrase: (byPatient, byClinic) => `Consultas canceladas no mês: ${byPatient} pelo paciente, ${byClinic} pela clínica.`,
    },
    stockTurnover: {
      title: 'Giro de estoque',
      phrase: 'Quantas vezes os produtos do estoque foram repostos no mês.',
      times: (count) => plural(count, 'vez', 'vezes'),
    },
    nps: {
      title: 'Recomendação dos pacientes (NPS)',
      phrase: (responses, promoters, detractors) =>
        `De ${plural(responses, 'resposta', 'respostas')}, ${promoters} dariam nota 9 ou 10 e ${detractors} dariam de 0 a 6. O número é a porcentagem do primeiro grupo menos a do segundo.`,
      open: (responses) =>
        `${plural(responses, 'resposta', 'respostas')} até agora. A nota aparece quando o mês terminar.`,
      few: (responses) => `Poucas respostas no mês (${responses}). A nota aparece a partir de 5.`,
    },
    returnRate: {
      title: 'Taxa de retorno',
      phrase: (returning, attended) => {
        if (attended === 1) {
          return returning === 1
            ? 'O paciente atendido no mês já tinha sido atendido antes.'
            : 'O paciente atendido no mês ainda não tinha sido atendido antes.'
        }

        return `${returning} dos ${attended} pacientes atendidos no mês já tinham sido atendidos antes.`
      },
      newPatients: (count) => `Pacientes novos no mês: ${count}.`,
      none: 'Nenhum paciente atendido no mês.',
    },
    cac: {
      title: 'Custo por paciente novo (CAC)',
      phrase: (marketing, newPatients) =>
        `${marketing} em divulgação ÷ ${plural(newPatients, 'paciente novo', 'pacientes novos')}.`,
      noNewPatients: 'Sem pacientes novos no mês.',
      noMarketing: 'Nenhum gasto com divulgação lançado no mês.',
    },
  },
}
