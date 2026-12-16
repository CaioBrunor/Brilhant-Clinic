import { CLINIC_TIME_ZONE } from "../../config/scheduling.policy.js";
import { clinicLocalToUtc, monthBounds, previousMonthOf } from "../../utils/clinicTime.js";
import { ensureFixedExpenses } from "../finance/finance.fixed.service.js";
import { computeFinancial, computeOperational } from "./indicators.calculator.js";
import * as repository from "./indicators.repository.js";

// O mes pedido e o anterior, pelo MESMO calculo (comparacao so com o mes anterior). Os limites do
// mes sao locais da clinica, convertidos com clinicLocalToUtc: uma consulta as 22:00 de 30/11 em
// Fortaleza (01:00 UTC de 01/12) conta em novembro.
export function period(month) {
  const { first, next } = monthBounds(month);
  return {
    from: clinicLocalToUtc(first, 0),
    to: clinicLocalToUtc(next, 0),
    firstDate: new Date(`${first}T00:00:00Z`),
    nextDate: new Date(`${next}T00:00:00Z`),
  };
}

// Indicadores SEM dinheiro (indicators.view): atendimentos, faltas, cancelamentos, giro de
// estoque, NPS e taxa de retorno. A proprietaria e a recepcao recebem a mesma coisa.
export async function getIndicators({ month, now }) {
  const previousMonth = previousMonthOf(month);
  const [current, previous] = await Promise.all(
    [month, previousMonth].map(async (value) => {
      const { from, to } = period(value);
      const totals = await repository.loadOperationalTotals({ from, to, now });
      return computeOperational(totals, { monthEnd: to, now });
    }),
  );
  return { month, previousMonth, timeZone: CLINIC_TIME_ZONE, current, previous };
}

// Indicadores COM dinheiro (finance.view: so a proprietaria): receita, gastos, lucro, ROI e CAC.
export async function getFinanceIndicators({ month, now }) {
  // Os meses devidos dos gastos fixos entram antes de ler (17.3); /indicators (sem dinheiro) nao chama.
  await ensureFixedExpenses(now);
  const previousMonth = previousMonthOf(month);
  const [current, previous] = await Promise.all(
    [month, previousMonth].map(async (value) => computeFinancial(await repository.loadFinancialTotals(period(value)))),
  );
  return { month, previousMonth, timeZone: CLINIC_TIME_ZONE, current, previous };
}
