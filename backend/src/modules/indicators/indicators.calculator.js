// Calculadora PURA dos indicadores do mes (docs/painel-administrativo.md, secao 6.2): recebe os
// totais ja agregados pelo banco e o relogio, e devolve o que a API entrega. Nao toca o banco e
// nunca recebe uma lista de pacientes nem de notas: so totais.

// NPS so aparece com 5 respostas ou mais e so de mes ENCERRADO (D15): com o mes aberto, quem olhasse
// a tela antes e depois da resposta de um paciente deduziria a nota dele pela diferenca.
export const NPS_MIN_RESPONSES = 5;

// Arredonda para inteiro sem devolver -0.
const round = (value) => Math.round(value) || 0;
const percentOf = (part, whole) => (whole > 0 ? round((part * 100) / whole) : null);

// raw (um mes, so os totais):
//   completedByProfessional [{ professionalId, name, count }], completed, noShow, withoutOutcome,
//   cancelledByPatient, cancelledByClinic, restocksByItem [{ itemId, name, restocks }],
//   ratings { responses, promoters, detractors }, patients { attended, returning }
// monthEnd: instante em que o mes termina (00:00 local do mes seguinte). Devolve o formato O da
// secao 8.6, sem NENHUM campo de dinheiro.
export function computeOperational(raw, { monthEnd, now }) {
  const expected = raw.completed + raw.noShow;
  const restocks = raw.restocksByItem.reduce((sum, item) => sum + item.restocks, 0);
  const { responses, promoters, detractors } = raw.ratings;

  const closed = monthEnd.getTime() <= now.getTime();
  const showScore = closed && responses >= NPS_MIN_RESPONSES;

  return {
    attendances: {
      total: raw.completed,
      byProfessional: raw.completedByProfessional.map(({ professionalId, name, count }) => ({
        professionalId,
        name,
        count,
      })),
    },
    absenteeism: {
      noShow: raw.noShow,
      expected,
      percent: percentOf(raw.noShow, expected),
      withoutOutcome: raw.withoutOutcome,
    },
    cancellations: { byPatient: raw.cancelledByPatient, byClinic: raw.cancelledByClinic },
    stockTurnover: {
      restocks,
      byItem: raw.restocksByItem.map(({ itemId, name, restocks: count }) => ({ itemId, name, restocks: count })),
    },
    nps: {
      responses,
      score: showScore ? round(((promoters - detractors) * 100) / responses) : null,
      promoters: showScore ? promoters : null,
      detractors: showScore ? detractors : null,
    },
    returnRate: {
      attendedPatients: raw.patients.attended,
      returningPatients: raw.patients.returning,
      percent: percentOf(raw.patients.returning, raw.patients.attended),
    },
  };
}

// raw: incomeCents (ganhos do mes), expenseCents (todos os gastos), fixedExpenseCents (os gerados
// por gasto fixo; o resto e variavel), marketingCents (gastos de divulgacao, fixos ou nao), missingIncomeCount (realizadas sem valor), patients { attended, returning }.
// Formato F da secao 8.5. So a proprietaria recebe (finance.view).
export function computeFinancial(raw) {
  const profitCents = raw.incomeCents - raw.expenseCents;
  // Paciente novo = primeira consulta realizada na clinica dentro do mes (atendidos - os que voltaram).
  const newPatients = raw.patients.attended - raw.patients.returning;

  return {
    revenueCents: raw.incomeCents,
    missingIncomeCount: raw.missingIncomeCount,
    expenseCents: raw.expenseCents,
    fixedExpenseCents: raw.fixedExpenseCents,
    variableExpenseCents: raw.expenseCents - raw.fixedExpenseCents,
    profitCents,
    // Lucro x 100 / gastos: 150 = "R$ 1,50 de lucro para cada R$ 1 gasto". Sem gastos, nao ha conta.
    roiCentsPerReal: raw.expenseCents > 0 ? round((profitCents * 100) / raw.expenseCents) : null,
    marketingCents: raw.marketingCents,
    newPatients,
    cacCents: newPatients > 0 ? round(raw.marketingCents / newPatients) : null,
  };
}
