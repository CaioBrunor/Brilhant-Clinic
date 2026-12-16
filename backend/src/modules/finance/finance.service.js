import { addDays, clinicDateOf, clinicLocalToUtc, monthBounds } from "../../utils/clinicTime.js";
import { AppError } from "../../utils/errors.js";
import { validationError } from "../../utils/validate.js";
import { toAppointmentView } from "../agenda/agenda.dto.js";
import * as agenda from "../agenda/agenda.repository.js";
import { evaluateTransition } from "../appointments/appointmentStatus.js";
import { recordAudit } from "../audit/audit.service.js";
import { countMissingIncome } from "../indicators/indicators.repository.js";
import { consumeForAppointment } from "../stock/stock.consumption.js";
import { period } from "../indicators/indicators.service.js";
import { buildDashboard, monthWindow } from "./finance.dashboard.js";
import { toFinanceEntry } from "./finance.dto.js";
import { ensureFixedExpenses } from "./finance.fixed.service.js";
import { buildSuggestion } from "./finance.suggestion.js";
import { ENTRIES_PAGE_SIZE, MESSAGES, MISSING_INCOME_PAGE_SIZE } from "./finance.policy.js";
import * as repository from "./finance.repository.js";
import { encodeCursor } from "./finance.validator.js";

const asDate = (text) => new Date(`${text}T00:00:00Z`); // coluna DATE: sem fuso
const dateText = (date) => date.toISOString().slice(0, 10);
const entryNotFound = () => new AppError(404, "NOT_FOUND", MESSAGES.entryNotFound);
const appointmentNotFound = () => new AppError(404, "NOT_FOUND", MESSAGES.appointmentNotFound);

// ---- Dashboard de vendas ----

// Numeros da pagina "Vendas" (so a proprietaria). Sem `month`, vale o mes atual da clinica; mes
// futuro e 422, como o mes fora do formato. `throughDate` e hoje no mes atual, ou o ultimo dia do mes.
export async function getDashboard({ month, now }) {
  const today = clinicDateOf(now);
  const currentMonth = today.slice(0, 7);
  const target = month ?? currentMonth;
  if (target > currentMonth) throw validationError("month", MESSAGES.futureMonth);

  const { next } = monthBounds(target);
  const { from, to, firstDate, nextDate } = period(target);
  const throughDate = target === currentMonth ? today : addDays(next, -1);

  // Os meses devidos dos gastos fixos entram antes de ler (17.3).
  await ensureFixedExpenses(now);
  const [rows, missingIncomeCount] = await Promise.all([
    repository.loadDashboardRows({ windowFirst: asDate(`${monthWindow(target)[0]}-01`), first: firstDate, next: nextDate }),
    countMissingIncome({ from, to }),
  ]);
  return buildDashboard({ month: target, throughDate, ...rows, missingIncomeCount });
}

// ---- Lancamentos ----

export async function listEntries({ month, kind, expenseType, cursor, now }) {
  await ensureFixedExpenses(now);
  const { first, next } = monthBounds(month);
  const rows = await repository.findEntries({
    first: asDate(first),
    next: asDate(next),
    kind,
    expenseType,
    after: cursor ? { date: asDate(cursor.position), id: cursor.id } : null,
    take: ENTRIES_PAGE_SIZE + 1,
  });
  const page = rows.slice(0, ENTRIES_PAGE_SIZE);
  const last = page[page.length - 1];
  return {
    entries: page.map(toFinanceEntry),
    nextCursor: rows.length > ENTRIES_PAGE_SIZE ? encodeCursor(dateText(last.occurredOn), last.id) : null,
  };
}

export async function listCategories({ now }) {
  await ensureFixedExpenses(now);
  return { categories: await repository.listCategories() };
}

export function createEntry({ staff, input, now }) {
  return agenda.runTransaction(async (tx) => {
    const row = await repository.createEntry(tx, {
      kind: input.kind,
      amountCents: input.amountCents,
      occurredOn: asDate(input.occurredOn),
      category: input.category,
      description: input.description ?? null,
      marketing: input.marketing ?? false,
      createdByStaffId: staff.id,
      createdAt: now,
      updatedAt: now,
    });
    await recordAudit(tx, {
      action: "finance.entry_created",
      actorStaffId: staff.id,
      entityId: row.id,
      details: { kind: row.kind, marketing: row.marketing },
      now,
    });
    return { entry: toFinanceEntry(row) };
  });
}

// Edicao parcial. Ganho ligado a uma consulta nao se edita por aqui (409): so pelo valor da
// consulta ou reabrindo a consulta.
export function updateEntry({ staff, id, patch, now }) {
  return agenda.runTransaction(async (tx) => {
    const current = await repository.findEntry(tx, id);
    if (!current) throw entryNotFound();
    // Lancamento gerado por gasto fixo: nao se corrige (so pelo "Editar gasto fixo").
    if (current.fixedExpenseId) throw new AppError(409, "FIXED_EXPENSE_ENTRY", MESSAGES.fixedEntry);
    if (current.appointmentId) throw new AppError(409, "LINKED_TO_APPOINTMENT", MESSAGES.linkedEntry);

    const kind = patch.kind ?? current.kind;
    const marketing = patch.marketing ?? current.marketing;
    if (marketing && kind !== "EXPENSE") throw validationError("marketing", MESSAGES.marketingOnlyExpense);

    const data = { updatedAt: now };
    for (const field of ["kind", "amountCents", "category", "description", "marketing"]) {
      if (patch[field] !== undefined) data[field] = patch[field];
    }
    if (patch.occurredOn !== undefined) data.occurredOn = asDate(patch.occurredOn);

    const row = await repository.updateEntry(tx, id, data);
    await recordAudit(tx, {
      action: "finance.entry_updated",
      actorStaffId: staff.id,
      entityId: id,
      details: { fields: Object.keys(patch) },
      now,
    });
    return { entry: toFinanceEntry(row) };
  });
}

export async function deleteEntry({ staff, id, now }) {
  await agenda.runTransaction(async (tx) => {
    const current = await repository.findEntry(tx, id);
    if (!current) throw entryNotFound();
    if (current.fixedExpenseId) throw new AppError(409, "FIXED_EXPENSE_ENTRY", MESSAGES.fixedEntry);
    if (current.appointmentId) throw new AppError(409, "LINKED_TO_APPOINTMENT", MESSAGES.linkedEntry);
    if (!(await repository.deleteEntry(tx, id))) throw entryNotFound();
    await recordAudit(tx, {
      action: "finance.entry_deleted",
      actorStaffId: staff.id,
      entityId: id,
      details: { kind: current.kind },
      now,
    });
  });
}

// ---- Valor da consulta ----

// Sugestao do valor (17.4): soma dos precos copiados das regioes da consulta; sem regiao com preco, o
// preco cadastrado do procedimento; senao null (o campo vem vazio, sem valor provisorio).
export async function getIncome({ id }) {
  const source = await repository.findSuggestionSource(repository.defaultDb, id);
  if (!source.found) throw appointmentNotFound();
  const entry = await repository.findEntryOfAppointment(repository.defaultDb, id);
  const { suggestedAmountCents, suggestion } = buildSuggestion({
    regions: source.regions,
    servicePriceCents: source.servicePriceCents,
  });
  return {
    appointmentId: id,
    entry: entry ? toFinanceEntry(entry) : null,
    suggestedAmountCents,
    suggestion,
  };
}

// Detalhes de auditoria do consumo (so numeros): omitidos quando a consulta nao consumiu nada.
const stockDetails = (consumed) =>
  consumed && consumed.stockItems > 0
    ? { stockItems: consumed.stockItems, stockShortfall: consumed.stockShortfall }
    : {};

const TRANSITION_MESSAGES = {
  INVALID_TRANSITION: MESSAGES.invalidTransition,
  OUTCOME_TOO_EARLY: MESSAGES.outcomeTooEarly,
};

// Informa o valor recebido. Numa transacao so, com a consulta travada:
//  - CONFIRMED depois do inicio: conclui (COMPLETED) e grava o ganho ligado;
//  - COMPLETED: cria ou corrige o ganho (idempotente: repetir da o mesmo resultado, e um ganho
//    por consulta mesmo com dois pedidos ao mesmo tempo);
//  - qualquer outro estado: 409 INVALID_TRANSITION; antes do inicio: 409 OUTCOME_TOO_EARLY.
export async function putIncome({ staff, id, input, now }) {
  // So quando a consulta e concluida AGORA (estava CONFIRMED): corrigir o valor de uma consulta ja
  // concluida nao consome o estoque de novo.
  let consumed = null;
  const result = await agenda.runTransaction(async (tx) => {
    if (!(await repository.lockAppointment(tx, id))) throw appointmentNotFound();
    const current = await agenda.findAppointment(tx, id);

    const from = current.status;
    if (current.status === "CONFIRMED") {
      const outcome = evaluateTransition("complete", current, now);
      if (!outcome.ok) throw new AppError(409, outcome.code, TRANSITION_MESSAGES[outcome.code]);
      const changed = await agenda.updateStatus(tx, { id, from: "CONFIRMED", data: { status: "COMPLETED" } });
      if (changed === 0) throw new AppError(409, "INVALID_TRANSITION", MESSAGES.invalidTransition);
      // Estoque: desconta os usos do procedimento na MESMA transacao, com a consulta ja travada.
      consumed = await consumeForAppointment(tx, {
        appointmentId: id,
        serviceId: current.service.id,
        staffId: staff.id,
        now,
      });
      await recordAudit(tx, {
        action: "appointment.completed",
        actorStaffId: staff.id,
        entityId: id,
        details: { from: "CONFIRMED", to: "COMPLETED", ...stockDetails(consumed) },
        now,
      });
    } else if (current.status !== "COMPLETED") {
      throw new AppError(409, "INVALID_TRANSITION", MESSAGES.invalidTransition);
    }

    const existing = await repository.findEntryOfAppointment(tx, id);
    // Padrao da data: a da propria consulta (dia local); ao corrigir, a que ja estava.
    const occurredOn = input.occurredOn
      ? asDate(input.occurredOn)
      : (existing?.occurredOn ?? asDate(clinicDateOf(current.startsAt)));

    const entry = existing
      ? await repository.updateEntry(tx, existing.id, { amountCents: input.amountCents, occurredOn, updatedAt: now })
      : await repository.createEntry(tx, {
          kind: "INCOME",
          amountCents: input.amountCents,
          occurredOn,
          category: null,
          description: null,
          marketing: false,
          appointmentId: id,
          createdByStaffId: staff.id,
          createdAt: now,
          updatedAt: now,
        });

    await recordAudit(tx, {
      action: "finance.income_reported",
      actorStaffId: staff.id,
      entityId: id,
      details: { from, to: "COMPLETED", corrected: Boolean(existing), ...stockDetails(consumed) },
      now,
    });
    return { appointment: await agenda.findAppointment(tx, id), entry };
  });

  return {
    appointment: toAppointmentView(result.appointment, staff, now),
    entry: toFinanceEntry(result.entry),
    // Avisos de produto que acabou (sem dinheiro); so quando a consulta foi concluida agora.
    ...(consumed ? { stockAlerts: consumed.stockAlerts } : {}),
  };
}

// Consultas realizadas sem valor informado, no formato da agenda, paginadas (50). `month` (opcional)
// filtra pelo inicio da consulta no mes local; sem ele, todas as pendentes.
export async function listMissingIncome({ staff, month, cursor, now }) {
  let range = {};
  if (month) {
    const { first, next } = monthBounds(month);
    range = { from: clinicLocalToUtc(first, 0), to: clinicLocalToUtc(next, 0) };
  }
  const rows = await repository.findMissingIncome({
    ...range,
    after: cursor ? { startsAt: new Date(cursor.position), id: cursor.id } : null,
    take: MISSING_INCOME_PAGE_SIZE + 1,
  });
  const page = rows.slice(0, MISSING_INCOME_PAGE_SIZE);
  const last = page[page.length - 1];
  return {
    appointments: page.map((row) => toAppointmentView(row, staff, now)),
    nextCursor: rows.length > MISSING_INCOME_PAGE_SIZE ? encodeCursor(last.startsAt.toISOString(), last.id) : null,
  };
}
