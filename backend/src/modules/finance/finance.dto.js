// Mapeador explicito do lancamento (secao 8.1). O dinheiro so existe nas rotas /finance.
// occurredOn e uma data LOCAL da clinica (coluna DATE): sai como "AAAA-MM-DD", sem fuso.
export const dateOnly = (date) => date.toISOString().slice(0, 10);

export function toFinanceEntry(row) {
  const appointment = row.appointment;
  return {
    id: row.id,
    kind: row.kind,
    amountCents: row.amountCents,
    occurredOn: dateOnly(row.occurredOn),
    category: row.category,
    description: row.description,
    marketing: row.marketing,
    appointment: appointment
      ? {
          id: appointment.id,
          startsAt: appointment.startsAt.toISOString(),
          serviceName: appointment.service.name,
          patientName: appointment.patient?.name ?? appointment.guestName ?? null,
        }
      : null,
    // Lancamento gerado por um gasto fixo (nao se corrige nem se apaga; leva a "Editar gasto fixo").
    fixedExpense: row.fixedExpense ? { id: row.fixedExpense.id, dayOfMonth: row.fixedExpense.dayOfMonth } : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// Gasto fixo (17.8). `startMonth` e `endMonth` saem como "AAAA-MM"; `ended` = o fim ja passou;
// `generatedMonths` = quantos lancamentos o gasto ja gerou.
export function toFixedExpense(row, currentMonth) {
  const endMonth = row.endMonth ? row.endMonth.toISOString().slice(0, 7) : null;
  return {
    id: row.id,
    category: row.category,
    description: row.description,
    amountCents: row.amountCents,
    dayOfMonth: row.dayOfMonth,
    startMonth: row.startMonth.toISOString().slice(0, 7),
    endMonth,
    marketing: row.marketing,
    ended: endMonth !== null && endMonth < currentMonth,
    generatedMonths: row._count.entries,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
