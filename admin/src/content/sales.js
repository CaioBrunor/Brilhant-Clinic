/*
 * Textos de Vendas (docs/design-painel-administrativo.md, seção 14). Frases curtas, em português
 * simples. É registro interno: nunca "pago" nem "cobrança" (CLAUDE.md, 3.6). Sem percentual, sem
 * "melhor" ou "pior", sem previsão: só o que o painel sabe.
 */
const plural = (count, singular, pluralForm) => `${count} ${count === 1 ? singular : pluralForm}`

export const salesContent = {
  pageTitle: 'Vendas',
  through: (day) => `Mês em andamento: valores até ${day}.`,
  missing: (count) =>
    `${plural(count, 'consulta concluída', 'consultas concluídas')} sem valor informado: a receita pode estar incompleta.`,
  missingLink: 'Informar no Financeiro',
  totalsHidden: 'Totais do mês',
  loading: 'Carregando as vendas do mês',
  failed: 'Não foi possível carregar as vendas.',
  offline: 'Sem conexão. As vendas voltam quando a conexão voltar.',
  retry: 'Tentar novamente',
  emptyPage: (monthTitle) => `Nenhum lançamento em ${monthTitle}.`,
  emptyChart: 'Nenhum lançamento neste mês.',
  emptyChartUntilToday: 'Nenhum lançamento até hoje neste mês.',
  laterEntries:
    'Há lançamentos com data depois de hoje: eles entram nos totais, mas não no gráfico do dia a dia.',
  goFinance: 'Ir para o Financeiro',
  showTable: 'Ver os números em tabela',
  // Texto só para leitor de tela: diz de qual gráfico é a tabela (os quatro botões se chamam igual).
  showTableOf: (chartName) => `: ${chartName}`,
  showAll: (count) => `Mostrar todos (${count})`,
  showFewer: 'Mostrar menos',
  noCategory: 'Sem categoria',
  marketing: 'Divulgação',
  byAside: 'Ganhos por fora',
  consultations: (count) => plural(count, 'consulta', 'consultas'),
  entries: (count) => plural(count, 'lançamento', 'lançamentos'),
  yes: 'Sim',
  no: 'Não',

  totals: {
    revenue: { title: 'Receita', phrase: 'Tudo o que entrou no mês.' },
    expense: {
      title: 'Gastos',
      phrase: 'Tudo o que saiu no mês.',
      fixed: 'Gastos fixos',
      variable: 'Gastos variáveis',
    },
    profit: {
      title: 'Lucro',
      phrase: 'Receita menos gastos.',
      loss: 'Prejuízo: os gastos passaram da receita.',
    },
    more: (amount, monthName) => `${amount} a mais do que em ${monthName}.`,
    less: (amount, monthName) => `${amount} a menos do que em ${monthName}.`,
    same: (monthName) => `Igual a ${monthName}.`,
    partial: (day) => `Mês em andamento, até ${day}.`,
    partialUndated: 'Mês em andamento.',
    previous: (monthName, amount) => `Em ${monthName}: ${amount}`,
    previousPartial: (monthName, amount) => `Em ${monthName}, mês inteiro: ${amount}`,
  },

  series: {
    revenue: 'Receita',
    expense: 'Gastos',
    profit: 'Lucro',
  },

  // As três legendas com leitura e os rótulos de cada gráfico.
  cumulative: {
    title: 'Receita, gastos e lucro, dia a dia',
    subtitle: (lastDay, monthName) => `Soma dos lançamentos de 1 a ${lastDay} de ${monthName}. Valores em reais.`,
    readoutHeading: (day) => `${day}, acumulado até este dia`,
    areaLabel:
      'Gráfico de linhas: receita, gastos e lucro acumulados dia a dia. Use as setas para ver cada dia.',
    announce: (dayText, revenue, expense, profit) =>
      `${dayText}: receita ${revenue}, gastos ${expense}, lucro ${profit}.`,
    summary: (day, revenue, expense, profit, wentNegative) =>
      `Em ${day}, o acumulado do mês é: receita ${revenue}, gastos ${expense} e lucro ${profit}.${
        wentNegative ? ' O lucro ficou abaixo de zero em parte do mês.' : ''
      }`,
    tableCaption: 'Receita, gastos e lucro acumulados em cada dia do mês',
    tableLabel: 'Tabela do acumulado dia a dia',
    dayColumn: 'Dia',
  },

  months: {
    title: 'Últimos 6 meses',
    subtitle: (range, partialDay) =>
      `Receita, gastos e lucro de ${range}. Valores em reais.${partialDay ? ` O último mês vai só até ${partialDay}.` : ''}`,
    areaLabel: 'Gráfico de colunas: receita, gastos e lucro por mês. Use as setas para ver cada mês.',
    announce: (monthText, revenue, expense, profit) =>
      `${monthText}: receita ${revenue}, gastos ${expense}, lucro ${profit}.`,
    summary: (range, monthName, partialDay, revenue, expense, profit) =>
      `Seis meses, de ${range}. Em ${monthName}${partialDay ? ` (até ${partialDay})` : ''}: receita ${revenue}, gastos ${expense}, lucro ${profit}. Todos os meses estão na tabela.`,
    partialTitle: (monthTitle, day) => `${monthTitle} (até ${day})`,
    tableCaption: 'Receita, gastos e lucro de cada um dos seis meses',
    tableLabel: 'Tabela dos últimos seis meses',
    monthColumn: 'Mês',
  },

  byService: {
    title: 'Receita por procedimento',
    subtitle: (monthTitle) =>
      `O que cada procedimento rendeu em ${monthTitle}. Ganhos por fora são os que não vêm de consultas.`,
    summary: (monthTitle, top, aside) =>
      `Receita de ${monthTitle} por procedimento.${top ? ` A maior é ${top.name}, ${top.value}.` : ''}${
        aside ? ` Ganhos por fora: ${aside}.` : ''
      }`,
    tableCaption: 'Receita de cada procedimento no mês',
    tableLabel: 'Tabela da receita por procedimento',
    nameColumn: 'Procedimento',
    countColumn: 'Consultas',
    valueColumn: 'Receita',
    listLabel: 'Receita por procedimento',
  },

  byCategory: {
    title: 'Gastos por categoria',
    subtitle: (monthTitle) => `Os gastos lançados em ${monthTitle}, do maior para o menor.`,
    summary: (monthTitle, top) =>
      `Gastos de ${monthTitle} por categoria.${top ? ` A maior é ${top.name}, ${top.value}.` : ''}`,
    tableCaption: 'Gasto de cada categoria no mês',
    tableLabel: 'Tabela dos gastos por categoria',
    nameColumn: 'Categoria',
    marketingColumn: 'Divulgação',
    fixedColumn: 'Fixo',
    variableColumn: 'Variável',
    countColumn: 'Lançamentos',
    valueColumn: 'Gasto',
    listLabel: 'Gastos por categoria',
  },
}
