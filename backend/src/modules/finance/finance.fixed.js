import { addDays, monthBounds, previousMonthOf } from "../../utils/clinicTime.js";

// Contas puras do gasto fixo (docs/painel-administrativo.md, 17.3). Meses sao texto "AAAA-MM"; as
// colunas DATE (start_month, end_month, fixed_month) guardam o dia 1 do mes, em UTC, sem fuso.

export const monthToDate = (month) => new Date(`${month}-01T00:00:00Z`);
export const dateToMonth = (date) => date.toISOString().slice(0, 7);

export function nextMonthOf(month) {
  return monthBounds(month).next.slice(0, 7);
}

// Soma `count` meses (negativo = para tras).
export function addMonths(month, count) {
  let result = month;
  for (let step = 0; step < Math.abs(count); step += 1) {
    result = count > 0 ? nextMonthOf(result) : previousMonthOf(result);
  }
  return result;
}

// Os meses de `first` ate `last`, inclusive; vazio se `last` vem antes.
export function monthsBetween(first, last) {
  const months = [];
  for (let month = first; month <= last; month = nextMonthOf(month)) months.push(month);
  return months;
}

// Data de vencimento no mes: o dia pedido, limitado ao ultimo dia (31 em fevereiro cai em 28 ou 29,
// 31 em abril cai em 30). Devolve "AAAA-MM-DD".
export function dueDateIn(month, dayOfMonth) {
  const lastDay = Number(addDays(monthBounds(month).next, -1).slice(8));
  return `${month}-${String(Math.min(dayOfMonth, lastDay)).padStart(2, "0")}`;
}

// Meses que o gasto deve ter ate `currentMonth`: de startMonth ate o menor entre endMonth e o mes
// atual. Mes futuro nunca e gerado: o mes entra quando chega.
export function dueMonths({ startMonth, endMonth }, currentMonth) {
  const last = endMonth !== null && endMonth < currentMonth ? endMonth : currentMonth;
  return monthsBetween(startMonth, last);
}

// Gasto fixo encerrado: o ultimo mes dele ja passou.
export const isEnded = (endMonth, currentMonth) => endMonth !== null && endMonth < currentMonth;
