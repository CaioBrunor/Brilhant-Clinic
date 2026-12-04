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
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
